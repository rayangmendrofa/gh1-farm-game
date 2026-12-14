# Debugging GH-1 Farm

This guide is for finding out why the game does something wrong: in the browser, in the Python simulation, or in
the PLC program. For how the pieces fit together, read [ARCHITECTURE.md](ARCHITECTURE.md) first; for the test
suite, see [TESTING.md](TESTING.md).

## 1. The pieces you are debugging

| Piece | Where it runs | Files |
|---|---|---|
| The page (drawing, input, menus, sound) | Browser main thread, plain classic scripts sharing globals | `site/index.html`, `site/i18n.js`, `site/ui.js`, `site/app.js` and the other `site/*.js` |
| The simulation | A Web Worker running Pyodide (Python in WebAssembly) | `site/worker.js`, plus copies of `farmsim/*.py` and `plc/greenhouse.st` in `site/py/` |
| The PLC program | Inside the simulation: `farmsim/stvm.py` interprets `plc/greenhouse.st`, one copy per greenhouse | `plc/greenhouse.st`, `farmsim/stvm.py`, `farmsim/softplc.py` |
| Offline cache | A service worker | `site/sw.js` |

`site/py/` and `site/i18n/` are **generated** (and git-ignored). After changing any Python file, the ST program
or a translation, rebuild them:

```bash
python tools/build_site.py        # on Windows: py tools/build_site.py
```

To play a local copy, serve `site/` over HTTP (a worker cannot start from `file://`):

```bash
python -m http.server 8000 --directory site     # then open http://localhost:8000
```

## 2. Browser devtools

### Console (the page)

Open devtools (F12) and pick the **Console** tab. The page's top-level `let`/`const` names are reachable from the
console even though they are not `window` properties:

| Name | What it is |
|---|---|
| `S` | The latest simulation state the worker sent (about 10 times a second). `null` until the game has started. |
| `META` | Static game data from `meta()` in `farmsim/progress.py` (crops, upgrades, items, story...). |
| `worker` | The `Worker` running `worker.js`. |
| `send(msg)` | Posts a command to the worker, the same way the buttons do. |
| `I18N` | The language module (`I18N.lang`, `I18N.t`, ...). |
| `UI` | The layout module (`UI.mode`, `UI.pane("farm")`, ...). |

Errors the page catches on purpose are logged to the console with a short prefix, for example `decor` (an error),
or `stage`, `stage step`, `fanfare` or `cinema then` (warnings). One broken drawing or scene step is skipped instead of stopping the game.

### The worker context

The simulation lives in a separate JavaScript context. In Chrome or Edge, use the context drop-down at the top of
the Console (it says `top` by default) and choose `worker.js`. In Firefox, open the worker from the
**Debugger** tab's thread list. In that context:

| Name | What it is |
|---|---|
| `py` | The Pyodide instance: `py.runPython("...")` runs Python in the game's interpreter. |
| `farm` | The live `farmsim.progress.Farm` object (a Pyodide proxy). |
| `speed` | Scans per 50 ms of wall time, or `"max"`. |

Examples (worker context):

```js
JSON.parse(farm.state()).farm.coins          // the same data the page gets as S
py.runPython("import farmsim.i18n as i; i.LANG")   // which language the sim loaded
```

### Network

The **Network** tab shows the boot sequence. In order, you should see:

1. the page's own scripts and `i18n/ui.<lang>.js` (not for English);
2. `worker.js`, then `pyodide.js` and the Pyodide runtime from `cdn.jsdelivr.net/pyodide/v0.27.2/`;
3. `py/files.txt`, then every file it lists (`py/farmsim/*.py`, `py/plc/greenhouse.st`);
4. `py/i18n/<lang>.json` (not for English);
5. later, `music/<track>.ogg` or `.m4a`, only after a tap and only if music is on (see [MUSIC.md](MUSIC.md)).

A red 404 on `py/files.txt` or a `py/...` file means `tools/build_site.py` was not run.

## 3. Service worker and stale files

`site/sw.js` caches the game so it plays offline:

* The game's own files (same origin) are **network first**: when online you get the server's copy, and the cache is
  only used when the network fails. A page cached by the browser's HTTP cache can still be old.
* Pyodide and the Google font come from versioned URLs and are **cache first**: once fetched they are never asked for
  again. A new Pyodide version needs a new URL in `site/worker.js`.
* The cache is named by `CACHE` (currently `"gh1-farm-v12"`). On `activate`, every cache with another name is deleted.
* `SHELL` lists the files fetched up front at install time. A new script file must be added there.

When you suspect an old file:

1. Devtools, **Application** tab, **Service workers**: tick **Update on reload**, or press **Unregister**.
2. **Application**, **Cache storage**: right-click `gh1-farm-v12` and delete it. This leaves your save alone.
3. Reload with the cache bypassed (Ctrl+Shift+R).

Avoid **Clear site data** unless you have backed up your save (section 7): it also wipes `localStorage`.

When you ship a change, bump `CACHE` in `site/sw.js` (for example `gh1-farm-v12` to `gh1-farm-v13`) so installed
copies drop the old cache.

## 4. Pyodide load failures

While loading, the boot screen shows the worker's progress (`#loadmsg`): "Loading Python (Pyodide)…", then
"Loading the PLC program and the plant model…", then "Compiling greenhouse.st…". If the worker's `boot()` throws,
the page shows **"Could not start: ..."** with the error text.

| Stuck at / message | Likely cause | Check |
|---|---|---|
| "Loading Python (Pyodide)…" forever, or "Could not start" mentioning `importScripts` or a network error | `cdn.jsdelivr.net` blocked or unreachable (offline on a first visit, a firewall, an ad blocker) | Network tab: the `pyodide.js` request |
| "Could not start" right after the PLC step, or a 404 for `py/...` | `site/py/` missing or stale | Run `python tools/build_site.py` |
| "Could not start" with a Python traceback | An import-time error in a `farmsim` module | Reproduce headless: `python -c "from farmsim.progress import Farm, meta"` |
| Nothing happens on a `file://` URL | Workers and the service worker need HTTP | Serve with `python -m http.server` |

If the language catalog `py/i18n/<lang>.json` cannot be fetched, the worker does not fail: it posts
`lang-fallback`, the sim runs in English, and the page shows a toast that the story stays in English while offline.

## 5. Python exceptions from the worker

There are three paths, depending on where the exception happens:

| Where | What the worker does | What you see |
|---|---|---|
| A command (`farm.command`) raising `KeyError`, `ValueError`, `TypeError` or `IndexError` | `Farm.command` catches it and replies `{"ok": false, "error": "..."}` | A toast with the error text. This is also how normal refusals ("this bed is not built yet") arrive. |
| A command raising any other exception | Not caught | An uncaught `PythonError` with the full traceback in the **worker** console. The page gets no reply. |
| A simulation tick (`farm.run`) | `loop()` catches it and posts `{status: "sim.error", detail}` with the **last 200 characters** of the error; the clock keeps going | Only the hidden `#loadmsg` text changes, so watch for it (below). |
| A broken save while starting | `newFarm()` posts `save.broken`, starts a fresh farm | The old save is kept in `localStorage` as `gh1-farm-broken`, and a toast says so. |

To see every status message from the worker, run this once in the page console:

```js
worker.addEventListener("message", e => { if (e.data.status || e.data.error) console.log(e.data); });
```

For a full traceback of a tick error, switch to the worker context and run one tick by hand: `farm.run(1)`.
Better still, reproduce it headless with the save (section 8), where you get normal Python tracebacks and can use a
debugger.

## 6. Inspecting state

`S` is the parsed result of `Farm.state()` (`farmsim/progress.py`). Useful fields:

| Field | Meaning |
|---|---|
| `S.clock`, `S.clock_min`, `S.day`, `S.sim_s` | Time of day as text and in minutes, day number, simulated seconds |
| `S.weather` | Weather of the first greenhouse (`look`, `rain`, `wind`, ...) |
| `S.houses[i]` | One greenhouse: its PLC and plant state, `zones` (beds, with `locked`), `faults`, `parked` setpoints |
| `S.farm` | The game layer: `coins`, `xp`, `level`, `seeds`, `items`, `machines`, `staff`, `events`, ... |
| `S.achieved` | The speed actually reached over the last ~2 s (added by `worker.js`) |

To send a command from the console, use the same message shape the buttons use. `Farm._command` in
`farmsim/progress.py` lists every `cmd` it accepts. For example:

```js
send({cmd: "plant", house: 0, zone: 0, crop: "kangkung"})   // the reply arrives as a toast, or as a planted bed
send({cmd: "speed", value: 5})                              // handled by worker.js itself
```

Commands change your farm, and the farm is saved every 5 seconds. Back up first (next section).

Debug cheats exist for testing and are intentionally undocumented.

## 7. Save data

The game keeps everything in `localStorage` on the site's origin. It does not use IndexedDB or cookies.

| Key | Holds | Written by |
|---|---|---|
| `gh1-farm` | The whole farm: the JSON from `Farm.save()`, written every 5 s and before a language switch | `site/app.js` (worker `save` messages) |
| `gh1-farm-broken` | A save that could not be loaded, kept aside | `site/app.js` |
| `gh1-player` | The farmer's position | `site/player.js` |
| `gh1-tut2` | Tutorial step | `site/app.js` |
| `gh1-seen` | Notices already seen (stories, letters, notes) | `site/notify.js` |
| `gh1-bar` | The seed bar layout | `site/app.js` |
| `gh1-qt` | Goals panel folded (`min`) or open (`open`) | `site/app.js` |
| `gh1-lang` | Language code (`en`, `id`, `ms`, `fil`, `th`) | `site/i18n.js` |
| `gh1-sound` | `on` or `off` | `site/app.js` |
| `gh1-music` | Music volume, 0 to 100 | `site/app.js` |
| `gh1-rottip`, `gh1-walk-tip`, `gh1-village-tip` | One-time tips already shown (`1`) | `site/ui.js`, `site/player.js` |

You can see and edit them in devtools: **Application** (Chrome, Edge) or **Storage** (Firefox), **Local storage**.

### Back up a save

In the page console:

```js
copy(localStorage.getItem("gh1-farm"))     // devtools puts the JSON on the clipboard; paste it into a file
```

### Restore a save safely

The running worker writes `gh1-farm` every 5 seconds, so it would overwrite a restored save. Stop it first:

```js
worker.terminate();                                  // no more saves from this tab
localStorage.setItem("gh1-farm", `...paste the JSON here...`);
location.reload();
```

Close any other tab running the game first, since it saves to the same key.

### Reset

* In the game: **More**, **New farm**. This clears `gh1-farm`, `gh1-tut2`, `gh1-seen` and `gh1-player` and starts a new farm.
  Settings (language, sound, music) stay.
* By hand: terminate the worker as above, then remove the keys you want to reset and reload.

## 8. Running the simulation headless

The Python package runs without a browser, which is the fastest way to reproduce a sim bug.

### The game's `Farm`

```python
import json
from farmsim.progress import Farm

f = Farm("07:00")                       # or Farm("07:00", save=json.loads(open("save.json").read()))
f.run(20)                               # 20 PLC scans of 50 ms, the same call the worker makes
s = json.loads(f.state())               # the same dict the page gets as S
print(f.command(json.dumps({"cmd": "plant", "house": 0, "zone": 0, "crop": "kangkung"})))
```

Run it from the repository root. This uses the same code path as the worker, so a save copied from the browser
(section 7) loads here and a tick error shows its full traceback.

### One PLC day on the bench

`tools/simulate_day.py` runs the PLC program and plant model (no game layer) for one day and prints hourly
climate and irrigation figures, climate state changes and alarms:

```bash
python tools/simulate_day.py --scenario clear --start 05:00 --end 19:00 --csv day.csv
```

`--scenario` takes the weather (`clear`, `cloudy`, `rain`, `storm`). `tools/tune_dosing.py` runs a dosing-loop
tuning sweep on the same bench.

### The farmsim command line with the engineering HMI

```bash
python -m farmsim                         # same as "fast": PLC and plant at 20x, HMI on http://127.0.0.1:8080
python -m farmsim fast --clock 10:30 --scenario cloudy --speed 20
python -m farmsim live                    # plant and soft-PLC over separate Modbus TCP links, real time
python -m farmsim plant                   # the plant alone (Modbus remote I/O on :5020); in a second terminal:
python -m farmsim softplc --strict        # the soft-PLC, with run-time IEC type checks in the ST interpreter
```

`hmi` runs the web HMI alone. For `fast` and `live`, `--http` changes the HMI address, `--no-hmi` skips the HMI
and `--no-browser` does not open a browser.

## 9. The PLC side

The irrigation, fertigation and climate behaviour inside each greenhouse is the real Structured Text program
`plc/greenhouse.st`, run scan by scan by `farmsim/stvm.py`. When a greenhouse does something odd (does not water,
doses wrongly, will not cool), treat it as a PLC question:

* [FDS.md](FDS.md) is the functional design: I/O list, control philosophy, sequences, setpoints and alarms. It says
  what the program is supposed to do.
* [TROUBLESHOOTING.md](TROUBLESHOOTING.md) is the field guide: symptom index, alarm reference and one section per
  field fault. It is generated from `farmsim/faults.py` by `tools/gen_troubleshooting.py`.
* In the game, open the PLC cabinet to see the inputs, outputs and the lines of `greenhouse.st` running in the
  current step. Note that setpoints for hardware you have not bought are **parked** where they never act
  (`S.houses[i].parked`).
* The interpreter has its own tests: `python -m pytest tests/test_stvm.py -q`.

The full OpenPLC project, drawings and commissioning documents are in the original repository,
[horticulture-farm-plc](https://github.com/rayangmendrofa/horticulture-farm-plc).

## 10. Testing layouts

`site/ui.js` sorts every screen into one of four layout modes and writes it to `<html data-mode="...">`:

| Mode | Media query |
|---|---|
| `cl` | landscape, height up to 540 px (phones held sideways) |
| `cp` | portrait, width up to 600 px (phones held upright) |
| `md` | tablets and small windows, up to 1023 px wide |
| `xl` | 1024 px wide and 541 px tall or more |

To test them, use device emulation: the **device toolbar** in Chrome and Edge, or **Responsive Design Mode** in
Firefox (Ctrl+Shift+M in all three, with devtools open):

* **Phones:** pick a phone preset and rotate it. Upright on a touch phone, the game shows a one-time "turn
  sideways" tip (remembered in `gh1-rottip`; delete the key to see it again).
* **Foldables:** Chrome's presets include folding phones. An open foldable has a near-square screen, which the
  rotate tip deliberately skips.
* **Dual-screen:** with a dual-screen preset, use the toolbar's dual-screen (span) button. The game reads
  `window.viewport.segments`, or the `horizontal-viewport-segments` / `vertical-viewport-segments` media queries as a
  fallback, puts the farm on one pane and the menus on the other, and adds the classes `dual` and `dual-x` or
  `dual-y` to `<html>`.

Quick checks in the console: `UI.mode`, `document.documentElement.className`, `UI.pane("farm")`, `UI.pane("ui")`.
Emulation turns on touch, so also check `UI.touch`; reload after switching devices so the start-up checks run again.

## 11. Common problems

| Symptom | Cause | Fix |
|---|---|---|
| Stuck on "Loading Python (Pyodide)…" | Pyodide CDN unreachable | Check the network; first play needs to be online |
| "Could not start: ..." | Worker boot failed (missing `site/py/`, import error) | Run `python tools/build_site.py`; reproduce the import headless |
| My code change does not show | Old file from the service worker or HTTP cache | Section 3: Update on reload, delete the cache, hard reload; bump `CACHE` when shipping |
| New script file missing offline | Not in `SHELL` in `site/sw.js` | Add it and bump `CACHE` |
| Python change has no effect | `site/py/` still holds the old copy | Run `python tools/build_site.py` |
| Translation does not show | Catalog not rebuilt, entry empty or `stale`, or it failed a placeholder check | See [I18N.md](I18N.md); run `python tools/i18n_build.py` and read its warnings |
| Story in English, menus translated | `py/i18n/<lang>.json` not fetched (offline) | Go online and reload |
| Toast "Your save could not be read" | `Farm(save=...)` raised | The old save is in `gh1-farm-broken`; load it headless to find out why |
| A button does nothing, no toast | An uncaught Python exception in a command | Worker console: read the traceback |
| Clock runs but something is frozen or odd | A tick error (`sim.error`) | Log worker status messages (section 5) |
| No music | Sound off, volume 0, no tap yet, or the tab is hidden | See [MUSIC.md](MUSIC.md) |
| Restored save is overwritten | The worker saved over it | Call `worker.terminate()` before writing `gh1-farm` |
| Layout wrong on a device | Wrong mode or a missed dual-screen | Check `UI.mode` and the `dual` classes (section 10) |
| Greenhouse does not water or cool | PLC behaviour, an injected fault, or a parked setpoint | Open the PLC cabinet; read FDS.md and TROUBLESHOOTING.md |
