# Developer guide

This guide is for anyone who wants to run GH-1 Farm on their own machine and change it.
For the tests see [TESTING.md](TESTING.md); for publishing see [DEPLOY.md](DEPLOY.md);
for how to send a change see [CONTRIBUTING.md](../CONTRIBUTING.md).

## How the game is put together

| Folder | What it holds |
|---|---|
| `farmsim/` | The farm simulation in Python. `stvm.py` runs the real Structured Text program `plc/greenhouse.st` (and `softplc.py` wraps it as a soft PLC for the desktop tools); the rest is the plant model and the game layer (crops, progress, story, talk, cutscenes, ranch, machines, vehicles and so on). The browser talks to `Farm` in `progress.py`, which runs one `webdemo.Demo` per greenhouse. |
| `plc/greenhouse.st` | The IEC 61131-3 Structured Text PLC program that runs the greenhouse. |
| `site/` | The browser client: `index.html`, plain JavaScript files, a service worker (`sw.js`) and a Web Worker (`worker.js`) that loads Pyodide and runs `farmsim` inside the browser. |
| `i18n/` | Translation catalogs: `en/` (the English source) plus `id/`, `ms/` and `fil/`. Also `dnt.txt` (do-not-translate terms) and `glossary.md`. |
| `tools/` | Build and helper scripts (see below). |
| `tests/` | The pytest suite. |
| `docs/` | `FDS.md` (functional design of the PLC program) and `TROUBLESHOOTING.md` (generated from `farmsim/faults.py`). |

In the browser, `worker.js` loads Pyodide from the jsDelivr CDN, reads `py/files.txt`, copies each listed
file into Pyodide and runs the simulation there. The page and the worker talk with JSON commands
(`Farm.command` in `farmsim/progress.py`, which passes greenhouse commands on to `Demo.command` in
`farmsim/webdemo.py`). See [ARCHITECTURE.md](ARCHITECTURE.md) for the whole picture.

## Prerequisites

- **Python 3.10 or newer** (`requires-python = ">=3.10"` in `pyproject.toml`).
- The package and its dev tools, installed from the repo root:

  ```bash
  pip install -e ".[dev]"
  ```

  The `dev` extra adds `pytest` and `pymodbus` (the Modbus tests need it). The game itself has no
  runtime Python dependencies.
- **Node.js is optional.** It is only used to syntax-check the JavaScript (`node --check site/app.js`).
  There is no npm install, bundler or build step for the JavaScript.
- A modern browser to play.

The commands below use `py` (the Windows Python launcher). On macOS or Linux use `python3` or `python` instead.

## Run the game locally

1. Build the site. This copies the Python package and the PLC program into `site/py/` and builds the
   language files into `site/py/i18n/` and `site/i18n/`:

   ```bash
   py tools/build_site.py
   ```

   Run it again after **any** change to `farmsim/`, `plc/greenhouse.st` or `i18n/`. The browser only
   sees the copies in `site/py/`, not your edited sources. Both `site/py/` and `site/i18n/` are
   generated and listed in `.gitignore`.

2. Serve `site/` with any static web server, for example:

   ```bash
   py -m http.server 8000 --directory site
   ```

   Then open <http://localhost:8000>. Opening `index.html` straight from disk does not work: the
   worker needs `fetch`, and the service worker needs `http://localhost` or HTTPS.

3. The first load downloads Pyodide from the CDN, so you need an internet connection the first time.

### The service worker and stale files

`sw.js` caches the page and its scripts so the game plays offline. The game's own files are fetched
network first, so with the server running you normally see your changes on reload; the cache only
answers when the network fails. If an old file still shows up (for example an old `sw.js` that is
still active), use your browser's developer tools (Application > Service workers >
"Update on reload", or "Bypass for network"), or bump `CACHE` in `sw.js` (see
[Release checklist](#release-checklist)).

### Running the simulation without a browser

The `farmsim` package also runs on its own:

| Command | What it does |
|---|---|
| `py -m farmsim fast` | PLC and plant in virtual time, with a web HMI on http://127.0.0.1:8080 (the default mode) |
| `py -m farmsim live` | Plant and soft-PLC over separate TCP links, in real time, with the web HMI |
| `py tools/simulate_day.py` | Simulates one day and prints hourly climate, irrigation, state changes and alarms (`--scenario`, `--start`, `--end`, `--csv`) |
| `py tools/tune_dosing.py` | A tuning sweep of the EC/pH dosing loop |
| `py -m farmsim.cutscenes` | Checks every cutscene and lists them (pass ids to check only those) |

## Project conventions

### Client code: classic scripts and shared globals

- Every file in `site/` is a **classic script**, loaded with a plain `<script src="...">` tag in
  `site/index.html`. There are no ES modules, no imports and no bundler.
- The scripts share globals. Load order matters: `i18n.js` and `ui.js` come first (`i18n.js` defines
  `I18N`, `t` and `tn`; `ui.js` defines `UI`, the layout and window handling), then `app.js`, then the rest (`decor.js`, `village.js`, `scenes.js`,
  `talk.js`, `stage.js` and so on). A script can only use globals from scripts above it at load time.
- Larger files wrap their state in one global object, for example `const Scenes = (() => { ... })();`
  in `scenes.js`.
- **Adding a new `site/*.js` file** means three edits:
  1. a `<script src="...">` tag in `site/index.html`, in the right order;
  2. its name in the `SHELL` list in `site/sw.js`, so it is cached for offline play;
  3. a bump of `CACHE` in `site/sw.js`.

### Python code: the files the browser gets

`tools/build_site.py` copies only the files named in its `FILES` list (plus `plc/greenhouse.st`)
into `site/py/`, and writes that list to `site/py/files.txt` for the worker.

- **Adding a new `farmsim` module** that the game uses means adding it to `FILES` in
  `tools/build_site.py`. If you forget, the tests still pass (they import from `farmsim/` directly)
  but the browser fails with an import error.
- **Exception:** cutscene modules named `farmsim/cuts_*.py` are found with a glob, so they need no
  entry in `FILES`.
- Modules that are not in `FILES` (for example `modbus.py`, `plant_server.py`, `hmi.py`,
  `softplc.py`) are for the desktop tools and tests only.
- Text the player sees is written in English and wrapped for translation (see
  [Add or change a string](#add-or-change-a-string)).

### Generated files

| File | Made by | When to regenerate |
|---|---|---|
| `site/py/`, `site/py/i18n/*.json`, `site/i18n/ui.*.js` | `py tools/build_site.py` | After any change to `farmsim/`, `plc/` or `i18n/` |
| `i18n/en/*.json`, `i18n/dnt.txt`, new entries in `i18n/<lang>/*.json` | `py tools/i18n_extract.py` | After adding or changing player-facing text |
| `docs/TROUBLESHOOTING.md` | `py tools/gen_troubleshooting.py` | After editing `farmsim/faults.py` (a test checks it is up to date) |

## Common changes

### Add a crop

Crops live in Python, with a few drawing details in the client.

1. `farmsim/crops.py`: add an entry to `CROPS` with `name`, `short` (one word, at most 9 cells),
   `colour`, `recipe`, `comfort` and `variants`. The comment above `CROPS` explains each field.
   The names are picked up for translation by the `crops.CROPS` entry in `farmsim/i18n_schema.py`;
   you do not need to touch the schema.
2. `farmsim/progress.py`: give it a price in `PRICE` and a place in `CROP_TREE`
   (level, parent crop, upgrade needed, row and column in the tree view).
3. `site/app.js`: add its leaf colour to `LEAF` and, if it flowers, a colour to `FLOWER`. If it needs
   its own shape, add a branch in `plantSprite` (see how `dragonfruit` is drawn).
4. Run `py tools/i18n_extract.py`, then `py tools/build_site.py`, and play it.
5. Run the related tests, for example `pytest tests/test_webdemo.py tests/test_seeds.py tests/test_i18n.py`.

### Add a shop item or boost

Boosts are rows of `ITEMS` in `farmsim/progress.py`: `(id, name, description, price, minutes)`.
The name and description are translated through the `progress.ITEMS` schema entry. Short labels go
in `ITEM_SHORT`. The item also needs an icon: icons are pixel grids in `site/app.js`
(for example `ICON.sprinkler = [...]`). Then add the item's effect where the game uses it
(search `farmsim/` for an existing id such as `"sprinkler"` to see the pattern), and cover it in
`tests/test_progress.py` or `tests/test_seeds.py`.

### Add a cutscene

Cutscenes are data. `farmsim/cutscenes.py` documents the whole format at the top of the file
(cast, place, camera, trigger, conditions, points, flag, title and the script steps).

1. Add the cutscene to `CUTS` in one of the writers' modules: `cuts_village.py`,
   `cuts_market_road.py`, `cuts_neighbours_elders.py` or `cuts_faith_outsiders.py`.
   `cuts_example.py` holds three worked examples.
2. To start a **new** group module, name it `farmsim/cuts_<group>.py` and add its name to the tuple
   of group names in `farmsim/cutscenes.py` (the loader only imports names on that list).
   `tools/build_site.py` picks it up by its glob; give it a chunk in `MODULE_CHUNK` in
   `tools/i18n_extract.py` if it should not fall into the default cutscene chunk.
3. Check it: `py -m farmsim.cutscenes <id>` prints any problems; `pytest tests/test_cutscenes.py`
   runs the full validator.
4. The page plays cutscenes in `site/stage.js`.

The illustrated loading and travel screens are a different thing: they are drawn in code in
`site/scenes.js` and shown by `site/screens.js`.

### Add or change a string

All player-facing text is written in English in the source and looked up at run time.

| Where | How to wrap it |
|---|---|
| Python (`farmsim/*.py`) | `tr("Harvest {n} beds", n=n)`, or `trn("{n} bed", "{n} beds", n, n=n)` for counts (from `farmsim.i18n`) |
| Python tables (dicts and tuples of data) | `NAME = localize("module.NAME", NAME)` right under the table, plus an entry in `SCHEMA` in `farmsim/i18n_schema.py` naming which leaves are text |
| JavaScript (`site/*.js`) | `t("Harvest {n} beds", {n})`, or `tn("{n} bed", "{n} beds", n, {n})` |
| HTML (`site/index.html`) | a `data-t` or `data-t-attr` attribute |

Then:

```bash
py tools/i18n_extract.py     # writes i18n/en/*.json and adds the new entries (tr "") to each language
py tools/i18n_check.py       # checks placeholders, markup, do-not-translate terms and more
py tools/build_site.py       # ships the catalogs to site/
```

Untranslated strings show in English, so adding a string never breaks a language. Keep
`{placeholders}` intact: a translation whose placeholders differ from the English is never shipped.
Read the header of `farmsim/i18n_schema.py` before adding a schema path: it lists what must never be
listed (ids, moods, flags, keys and so on).

### Add a language

`LANGS` in `tools/i18n_extract.py` lists the target languages (`id`, `ms`, `fil`, `th`), and
`LANGS` in `site/i18n.js` lists the languages the page knows. Thai is wired in but hidden from the
language menu until it is translated. Start empty files for a language
in that list with `py tools/i18n_extract.py --init <lang>`; a brand-new language code must first be
added to both `LANGS` lists and a few other places. See [I18N.md](I18N.md#8-adding-or-enabling-a-language)
for the full steps.

## Release checklist

Every release that changes anything under `site/` (or anything copied into it) must bump the
service worker cache name, or players keep the old files in their offline cache:

1. In `site/sw.js`, raise the version in `const CACHE = "gh1-farm-v12";` (for example to
   `gh1-farm-v13`). When the cache name changes, the new service worker installs, re-downloads
   everything in `SHELL` and deletes the old caches.
2. If you added a script or asset that must work offline, add it to `SHELL`.
3. `py tools/build_site.py`
4. Run the checks in [TESTING.md](TESTING.md).
5. Deploy as in [DEPLOY.md](DEPLOY.md), then check that the live `sw.js` shows the new version.

Debug cheats exist for testing and are intentionally undocumented.
