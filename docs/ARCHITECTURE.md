# GH-1 Farm: architecture

This document explains how the GH-1 Farm browser game fits together: what loads when the page opens, where the
simulation runs, how the page and the simulation talk, and how saving, offline play, music and translations work.

For the responsive layout and the window system, see [UI_SYSTEM.md](UI_SYSTEM.md). For the control system that
the game runs (the PLC program and its plant), see [FDS.md](FDS.md) and [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## The big picture

The game is a static web page. There is no game server. Two threads run in the browser:

- **The page** (main thread) draws the farm on a canvas, shows the windows and menus, plays sound and music, and
  keeps the save in `localStorage`.
- **The worker** (`site/worker.js`, a Web Worker) runs Python in the browser with [Pyodide](https://pyodide.org).
  Python runs the farm simulation (`farmsim/`), and that simulation runs the real IEC 61131-3 Structured Text
  program `plc/greenhouse.st` scan by scan against a model of the greenhouse.

```
 Browser tab
 +--------------------------------------------------------------+      +--------------------------------------+
 | Page (main thread)                                           |      | Worker (site/worker.js)              |
 |                                                              |      |                                      |
 |  index.html  <head>: i18n.js -> i18n/ui.<lang>.js -> ui.js   |      |  Pyodide (from cdn.jsdelivr.net)     |
 |              <body>: app.js, decor*.js, village.js, ...      |      |   /gh1/farmsim/*.py  (from site/py)  |
 |                                                              |      |   /gh1/plc/greenhouse.st             |
 |  app.js  --- send({cmd: ...}) ---------------- postMessage ------>  |   farmsim.progress.Farm              |
 |          <-- {state} every ~100 ms ------------ postMessage ------  |     run(n) / command(json)           |
 |          <-- {save} every ~5 s, {reply}, {status}, {meta} ------  |     state() / save()                 |
 |                                                              |      |        |                             |
 |  localStorage: gh1-farm (the save), gh1-lang, gh1-music ...  |      |        v  one Demo per greenhouse    |
 +-------------------------------+------------------------------+      |   webdemo.Demo -> bench.Bench        |
                                 |                                     |     tick(): inputs -> vm.scan()      |
                                 | fetch                               |             -> outputs -> plant.step |
                                 v                                     |   stvm.STMachine  <->  plant.Plant   |
                    site/sw.js (service worker, cache "gh1-farm-v12")  +--------------------------------------+
                    network first for the game's files, cache when offline;
                    cache first for Pyodide and the font
```

## Repository layout

| Path | What it holds |
|---|---|
| `site/` | The browser client: `index.html`, plain classic scripts that share globals, `worker.js`, `sw.js`, `manifest.webmanifest`, `img/`, `music/` |
| `site/py/` | A build output: a copy of the Python package and `plc/greenhouse.st` for the worker, plus `files.txt` and `i18n/<lang>.json` |
| `site/i18n/` | A build output: `ui.<lang>.js`, the client string catalogs |
| `farmsim/` | The Python farm simulation, including the ST interpreter (`stvm.py`) and the plant model (`plant.py`) |
| `plc/greenhouse.st` | The PLC program, unchanged from the PLC engineering project |
| `i18n/` | Translator files: `i18n/<lang>/<chunk>.json`, plus `dnt.txt` and `glossary.md` |
| `tools/` | `build_site.py`, the i18n tools, and simulation helpers (`simulate_day.py`, `tune_dosing.py`, `gen_troubleshooting.py`) |
| `tests/` | pytest tests for the simulation, the PLC program, the game layer and the translations |

## How the page boots

`site/index.html` loads its scripts in a fixed order. They are classic scripts (no modules, no bundler), so each
one can use the globals the earlier ones defined.

1. **In `<head>`: `i18n.js`.** It is the first script on the page. It picks the language (the saved choice in
   `localStorage` key `gh1-lang`, otherwise a guess from `navigator.languages`), sets `<html lang>`, and, for any
   language other than English, writes a blocking `<script src="i18n/ui.<lang>.js">`. That file sets
   `self.UI_CAT`, so the catalog is in place before any other script runs. It defines the globals `I18N`, `t` and
   `tn`.
2. **In `<head>`: `ui.js`.** It defines `window.UI`: layout modes, safe areas, dual-screen panes, the window stack
   (Escape and Android back) and the pixel-scaling rule. It loads early so every later script can use it. See
   [UI_SYSTEM.md](UI_SYSTEM.md).
3. **The body markup**, then an inline `<script>I18N.apply(document)</script>`, which translates every element
   marked `data-t` (its text) or `data-t-attr` (the listed attributes).
4. **The game scripts**, in this order: `app.js`, `decor.js`, `decor_farmyard.js`, `decor_water.js`,
   `decor_fields.js`, `village.js`, `interiors.js`, `player.js`, `portraits.js`, `scenes.js`, `screens.js`,
   `cinema.js`, `games.js`, `diagnose.js`, `helpgames.js`, `talk.js`, `stage.js`, `notify.js`, `fanfare.js`.

`app.js` is the core of the client. Near its top it starts the worker:

```js
const worker = new Worker("worker.js", {name: I18N.lang});
const send = m => worker.postMessage(m);
```

The worker's `name` carries the language, so the worker knows which simulation catalog to load. Near the end of
`app.js` the page registers the service worker (`navigator.serviceWorker.register("sw.js")`, not on `file:`)
and sends the saved farm: `send({cmd: "init", save: store.get("gh1-farm")})`.

While the worker starts, the page shows the `#loading` screen. The worker reports progress as status codes, and
the page turns each code into words in its own language (`statusText` in `app.js`).

## The worker and Pyodide

`site/worker.js` does this when it starts (`boot()`):

| Step | Status sent | What happens |
|---|---|---|
| 1 | `boot.py` | `importScripts` loads Pyodide v0.27.2 from `cdn.jsdelivr.net`, then `loadPyodide()` |
| 2 | `boot.plc` | Reads `py/files.txt` and writes every listed file into Pyodide's file system under `/gh1/` |
| 3 | `boot.st` | Puts `/gh1` on `sys.path`. For a language other than English, fetches `py/i18n/<lang>.json` and calls `farmsim.i18n.load(lang, catalog)` |
| 4 | | `from farmsim.progress import Farm, meta`, creates the farm, posts `{meta}` (static game data), then starts the loop |

If the language catalog cannot be fetched (for example offline), the worker posts `lang-fallback` and the
simulation runs in English. If the save cannot be loaded, the worker posts `save.broken` with the old save, starts
a new farm, and the page keeps the old save under `gh1-farm-broken`.

### Where the Python files come from

The worker does not read `farmsim/` directly. `tools/build_site.py` copies the files the browser needs into
`site/py/`:

```
python tools/build_site.py
```

It copies the modules in its `FILES` list (and every `farmsim/cuts_*.py`) plus `plc/greenhouse.st`, writes
`site/py/files.txt` (the list the worker reads), and then runs `tools/i18n_build.py` to rebuild the catalogs.
Modules that are not in `FILES` (for example `softplc.py`, `modbus.py`, `hmi.py`) are not shipped to the browser.

**Rule:** after changing any Python file or `plc/greenhouse.st`, run `tools/build_site.py`, or the browser keeps
running the old copy.

Because `farmsim/bench.py` finds the program as `ST_FILE = <package>/../plc/greenhouse.st`, the copy at
`/gh1/plc/greenhouse.st` is found the same way inside Pyodide.

## Page to worker: commands

The page sends plain objects with `postMessage`. Every message has a `cmd` field.

The worker handles four commands itself:

| `cmd` | Effect |
|---|---|
| `init` | `{cmd: "init", save}`: the save to load. It can arrive before Python is ready |
| `speed` | `{cmd: "speed", value}`: scans per 50 ms of wall time (`0` pauses, `20` is the default), or `"max"` |
| `save_now` | Replies with `{save, saved_now: true}` at once. Used before a language switch reloads the page |
| `new_farm` | Throws the farm away and starts a new one |

Every other message is turned into JSON and passed to `Farm.command(json)` in `farmsim/progress.py`. The worker
posts back `{reply, cmd}`, where `reply` is `{"ok": true, ...}` or `{"ok": false, "error": "..."}`. The page shows
`reply.error` as a toast.

Examples of game commands sent by `app.js`:

```js
send({cmd: "harvest", house: h, zone: z});
send({cmd: "setpoint", house: h, name: "SP_EC", value: 2.5});
send({cmd: "sell", product: "egg", n: "all"});
```

`Farm._command` handles the farm-wide commands (`build`, `buy`, `use`, `sell`, `story`, `animals`, `shroom` and
others). Commands about one greenhouse (`plant`, `water`, `refill`, `hmi`, `setpoint` and others) carry a `house`
index and are passed on to that greenhouse's `Demo.command` in `farmsim/webdemo.py`.

## Worker to page: state and events

The worker sends these messages; `worker.onmessage` in `app.js` handles them.

| Field | When | Content |
|---|---|---|
| `status` | During boot, and on errors | A code: `boot.py`, `boot.plc`, `boot.st`, `save.broken`, `sim.error`, `lang-fallback` |
| `error` | Boot failed | The error text, shown on the loading screen |
| `meta` | Once, after boot | The output of `meta()`: crops, plots, prices and other static data |
| `state` | At most every 100 ms | The output of `Farm.state()`, plus `achieved` (the measured speed) |
| `save` | Every 5 s, and after `save_now` / `new_farm` | The output of `Farm.save()` |
| `reply` + `cmd` | After each game command | The command's answer and the command it answers |

The state is a full snapshot, not a diff. It holds the clock (`clock`, `clock_min`, `day`, `sim_s`), the weather,
one entry per greenhouse in `houses` (from `Demo.state()`: PLC step, zones, devices, set points and more), and a
large `farm` object (coins, level, shop, animals, story, friends and so on). `farm.events` is a list of things
that happened since the last snapshot (harvests, losses, finished boosts); `Farm.state()` empties it after each
call.

## The simulation tick

The worker's `loop()` runs about every 50 ms of wall time:

- At a numeric speed `n`, it calls `farm.run(n)`: `n` PLC scans of 50 ms each. Speed 20 is therefore 20 times
  real time.
- At `"max"`, it calls `farm.run(20)` again and again for up to 40 ms.
- An exception in one tick is reported as `sim.error` and the loop carries on.

One call to `Farm.run(n)` does this:

1. For each greenhouse (`self.houses`, one `webdemo.Demo` each), set the lamp and growth boosts, then call
   `Demo.run(n)`.
2. `Demo.run` calls `Bench.tick()` once per scan. Once per simulated second it samples flows and pressures for
   troubleshooting; once per simulated minute (`TICKS_PER_MIN = 1200` scans) it records a trend row and grows
   each bed's crop (`Bed.step_minute`).
3. Back in `Farm.run`: expire boosts, count lost beds, run the animals (`ranch.py`) and the mushroom house
   (`mushroom.py`) once per simulated minute, and handle a new day (weather, market, visitors).

### How the PLC program runs against the plant

Each greenhouse is its own copy of the real control program. `Demo.__init__` builds:

```python
Bench(vm=STMachine(ST_FILE.read_text(encoding="utf-8"), strict=False), clock=clock, scenario=scenario)
```

| Module | Role |
|---|---|
| `farmsim/stvm.py` | `STMachine`: a Structured Text interpreter. It parses `plc/greenhouse.st` and runs the `PROGRAM` one scan at a time with `scan()`. Variables can be read and written by name or by IEC address (`vm["%IX100.0"]`). `strict=False` skips the run-time type checks, which is much faster |
| `farmsim/plant.py` | `Plant`: the process model (weather, greenhouse air, substrate water, hydraulics, EC/pH chemistry, actuators). Pure Python, no I/O |
| `farmsim/tags.py` | The single source of truth for the PLC interface: the I/O tag lists (`DI_TAGS`, `DO_TAGS`, `AI_TAGS`, `AO_TAGS`), the address helpers `di_addr` / `do_addr`, the HMI command bits, the set points (`SETPOINTS`), alarms and status decoding |
| `farmsim/bench.py` | `Bench`: wires the VM to the plant in-process, using the same addresses OpenPLC uses for the remote I/O device |

`Bench.tick()` is one PLC scan plus one plant step of the same length:

```python
def tick(self):
    self._sync_inputs()      # plant.discrete_inputs() and input_registers() -> %IX / %IW addresses in the VM
    self.vm.scan()           # one scan of greenhouse.st
    self._sync_outputs()     # %QX / %QW addresses -> plant.write_outputs(coils, refs)
    self.plant.step(self.dt)
```

The step length `dt` comes from the program itself: `greenhouse.st` ends with a `CONFIGURATION` whose task runs
at `INTERVAL := T#50ms`, and the VM reads it as `cycle_ms`. PLC and plant advance together in virtual time, so
every timer and control loop behaves at 20 times speed exactly as it would in real time.

`farmsim/softplc.py` runs the same program as a soft PLC with Modbus TCP (`SoftPLC` for real time, `FastPLC` for
fast-forward). The browser does not use it; it is part of the package for the desktop tools and tests.

### The game layer on top

`farmsim/progress.py` (`Farm`) adds everything that is a game rather than a control system: coins, levels,
greenhouses and beds to build, upgrades, items, animals, mushrooms, neighbours, the story and the troubleshooting
problems. Upgrades that are PLC functions (shade net, pad-and-fan, fogging, light-sum watering) are already in
the program; until the player buys the hardware, `Farm._hardware` parks their set points where they never act.

Problems are hidden faults in one greenhouse (from `farmsim/faults.py`). The player finds them from the
equipment's panels and the diagnose window (`site/diagnose.js`, backed by `farmsim/diagnose.py`).

## Saving and progress

- The save is a JSON string produced by `Farm.save()` (it carries a version field `"v": 2`) and read back by
  `Farm._load`. The worker posts it every 5 seconds, and the page stores it in `localStorage` under `gh1-farm`.
- On the next visit the page sends it with `{cmd: "init", save}` and the worker builds `Farm('07:00', save=...)`.
- A save that fails to load is never lost: it is stored under `gh1-farm-broken`.
- Before a language switch, `I18N.flush` sends `save_now` and waits (up to 1.5 s) for the fresh save before the
  page reloads.
- The page also keeps small client-side settings in `localStorage`, for example `gh1-lang`, `gh1-sound`,
  `gh1-music`, `gh1-bar` (the seed bar), `gh1-qt` (the goals list), `gh1-tut2` (the tutorial step), `gh1-seen`
  (notifications seen) and `gh1-rottip` (the landscape tip was shown).

## Offline support: the service worker

`site/sw.js` makes the game work offline after the first visit.

- **Cache name:** `const CACHE = "gh1-farm-v12"`. On `activate`, every other cache is deleted. Change this
  version when you ship a new release, so players' offline copies do not keep old files.
- **Install:** pre-caches the `SHELL` list: the page, `i18n.js`, `ui.js`, the four `i18n/ui.<lang>.js` files,
  every game script, `worker.js`, the manifest and two images. A file added to the page must also be added here.
- **Pyodide and the font** (URLs matching `cdn.jsdelivr.net/pyodide/v<version>/` and `fonts.googleapis.com` /
  `fonts.gstatic.com`): cache first, because these versioned URLs never change.
- **The game's own files** (same origin): network first, so an online player always gets the latest files. Only
  responses with **status 200** are written to the cache. Partial responses (206, which browsers use for audio
  range requests) cannot be cached and are skipped. When the network fails, the cached copy is served, or
  `index.html` as a last resort.

The `site/py/` files and the music are not in `SHELL`; they are cached the first time they are fetched.

## Music and sound

Sound effects are synthesised with the Web Audio API in `app.js` (`audio()`, the `SND` object). Music is four
looping tracks in `site/music/` (`day`, `night`, `story_good`, `story_sad`), each as `.ogg` and `.m4a`; their
origin is recorded in `site/music/PROVENANCE.md`.

- `musicTrack()` picks the track: `day` or `night` by the simulated clock (night from 18:30 to 06:00), and during
  a story scene `story_good`, switching to `story_sad` once a sad line comes up.
- `musicTick()` runs every second and crossfades to the wanted track (about 3 s) through a gain node per track.
  Music is quiet in a background tab.
- `.ogg` (Opus) is used where the browser supports it, otherwise `.m4a` (older Safari).
- Nothing is downloaded while music is off. With music on, only the track that is wanted is fetched.
- iOS only lets audio play after a tap, so a `pointerdown` handler starts the wanted track silently once.
- The volume is the music slider (`#musicVol`, drawn by `app.js` in one of the menu windows), stored as `gh1-music` (0 to 100, default 60). Sound on or
  off is `gh1-sound`.

## Translations (i18n)

English is the source language. Indonesian (`id`), Malay (`ms`) and Filipino (`fil`) are offered in the language
picker. Thai (`th`) is wired in (a locale, a font stack and an empty `ui.th.js` catalog, as there is no
`i18n/th/` yet) but is hidden from the picker, and a Thai browser starts in English.

There are two sides, translated separately:

| Side | Strings | Catalog loaded | How code uses it |
|---|---|---|---|
| Client | Text in `site/*.js` and `index.html` | `site/i18n/ui.<lang>.js` sets `self.UI_CAT`, keyed by the English text | `t("Harvest {n} times", {n})`, `tn(one, other, n)`, and `data-t` / `data-t-attr` in HTML |
| Simulation | Text the Python produces (crop names, story, messages) | `site/py/i18n/<lang>.json`, keyed by the first 12 hex digits of the English text's SHA-1 | `farmsim/i18n.py`: `tr("...", key=value)`, `trn(...)`, `L("...")`, and `localize("module.TABLE", TABLE)` for data tables |

How the simulation side works: the worker calls `farmsim.i18n.load(lang, catalog)` **before** it imports
`farmsim.progress`. Data tables are translated once, where they are defined, by lines such as
`ITEMS = localize("progress.ITEMS", ITEMS)`. `farmsim/i18n_schema.py` says which parts of each table are text.
So `meta()`, `state()` and every error message already arrive in the player's language, and the page shows them
as they are. In English (and in the tests) `localize` and `tr` change nothing.

Switching language (`I18N.pick`) saves the farm, stores the new code in `gh1-lang` and reloads the page, so both
the page and the worker start again in the new language.

The translation pipeline:

| Tool | Job |
|---|---|
| `tools/i18n_extract.py` | Collects every translatable string into `i18n/en/<chunk>.json` and merges new strings into `i18n/<lang>/*.json` |
| `tools/i18n_check.py` | Checks coverage, placeholders, markup, do-not-translate terms, forbidden words, length budgets and the pixel font's characters |
| `tools/i18n_build.py` | Builds `site/py/i18n/<lang>.json` (simulation chunks) and `site/i18n/ui.<lang>.js` (client chunks `U1` to `U4`). Stale entries and entries that fail the checks are left out, so the game shows English instead |

`tools/build_site.py` runs `i18n_build` at the end, so one command refreshes both the Python copy and the
catalogs.

## Running it locally

The worker fetches files, so the page must be served over HTTP, not opened as a `file:` URL. For example:

```
python tools/build_site.py
python -m http.server 8000 --directory site
```

Then open `http://localhost:8000/`. The loading screen warns that the first visit downloads about 10 MB, most of it Pyodide from the CDN.

A note on testing: debug cheats exist for testing and are intentionally undocumented.
