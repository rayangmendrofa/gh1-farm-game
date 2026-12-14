# GH-1 Farm

[![tests](https://github.com/rayangmendrofa/gh1-farm-game/actions/workflows/ci.yml/badge.svg)](https://github.com/rayangmendrofa/gh1-farm-game/actions/workflows/ci.yml)

GH-1 Farm is a pixel-art farming game that runs in your web browser. You inherit a farm on Hulayo, a made-up
tropical island, grow crops, keep animals, make friends in the village and slowly turn the place into a farm that
runs itself. The twist: the farm's greenhouse, GH-1, is run by a **real PLC program**. The IEC 61131-3 Structured
Text file [`plc/greenhouse.st`](plc/greenhouse.st) runs unchanged, scan by scan, inside your browser, against a
physics model of the greenhouse. You can open the PLC cabinet and watch the lines it is running.

**Play it live: <https://gelastinta.com/projects/gh1-greenhouse/play/>**

## Features

- **A real control program.** Watering, feeding (EC and pH dosing) and climate control come from the same
  Structured Text program as the original PLC engineering project. Each greenhouse you build runs its own copy.
- **Hands-on PLC cabinet.** Press START, STOP and RESET, switch irrigation to manual, watch the I/O, and read the
  ST lines of the current step.
- **Field faults to find and fix.** Diagnose a fault from the readings, then repair it in a short mini-game.
- **A growing farm.** 35 crops, a crop tree and an upgrade tree, up to three greenhouses with four beds each,
  animals, a mushroom house, machines and hired hands, and ten levels.
- **Seasons and weather.** A 28-day farm year in four seasons, with festivals and a weather forecast.
- **A village and a story.** Neighbours with their own stories, presents and mini-games, and your grandfather's
  notebook to follow.
- **Plays anywhere.** Phones (upright or sideways), tablets, foldables and desktop. Installable as an app and playable
  offline after the first visit. Saves in your browser; no account, no game server.

See the [player guide](docs/PLAYER_GUIDE.md) for the controls and how to play.

## How it works

1. The game is a static web page: plain JavaScript in [`site/`](site/), with no bundler and no game server.
2. A Web Worker ([`site/worker.js`](site/worker.js)) loads [Pyodide](https://pyodide.org) and runs the Python farm
   simulation in [`farmsim/`](farmsim/).
3. Inside it, `farmsim/stvm.py` interprets `plc/greenhouse.st` scan by scan against the plant model in
   `farmsim/plant.py`.
4. The page sends JSON commands to `Farm.command` in `farmsim/progress.py` and draws the state it gets back.
5. A service worker ([`site/sw.js`](site/sw.js)) caches the game for offline play.

The whole picture is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quick start

You need Python 3.10 or newer and a modern browser. The game has no runtime Python dependencies.

```bash
git clone https://github.com/rayangmendrofa/gh1-farm-game.git && cd gh1-farm-game

python tools/build_site.py                      # copy farmsim/, plc/ and the translations into site/
python -m http.server 8000 --directory site     # then open http://localhost:8000
```

On Windows you can use `py` instead of `python`. Run `build_site.py` again after any change to `farmsim/`, `plc/`
or `i18n/`: the browser only sees the copies in `site/py/`. The first load downloads Pyodide from a CDN, so you
need an internet connection once. Opening `index.html` straight from disk does not work.

Run the tests:

```bash
pip install -e ".[dev]"
pytest                                    # every test except the slow ones
FARMSIM_STRICT=1 pytest -v --runslow      # strict VM, plus the full simulated day (as in CI)
```

More in the [developer guide](docs/DEVELOPER_GUIDE.md) and [TESTING.md](docs/TESTING.md).

## Repository layout

| Path | What it holds |
|---|---|
| [`site/`](site/) | The browser client: `index.html`, classic scripts that share globals, `worker.js` (Pyodide), `sw.js`, `manifest.webmanifest`, `img/`, `music/` |
| `site/py/`, `site/i18n/` | Build outputs of `tools/build_site.py` (not in git) |
| [`farmsim/`](farmsim/) | The Python farm simulation: the ST interpreter (`stvm.py`), the plant and weather models, and the game layer (`progress.py`, crops, story, talk, ranch, machines, vehicles and more) |
| [`plc/`](plc/) | `greenhouse.st`, the PLC program, and `plant_io_groups.json` |
| [`i18n/`](i18n/) | Translation catalogs (`en/` source, `id/`, `ms/`, `fil/`), `dnt.txt` and `glossary.md` |
| [`tools/`](tools/) | `build_site.py`, the i18n tools (`i18n_extract.py`, `i18n_build.py`, `i18n_check.py`), `simulate_day.py`, `tune_dosing.py`, `gen_troubleshooting.py` |
| [`tests/`](tests/) | The pytest suite: the PLC program and plant model, the game layer and the translations |
| [`docs/`](docs/) | The documentation below |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | CI: tests on Ubuntu and Windows (Python 3.10 and 3.12), plus a strict, slow run |

## Documentation

| Document | For |
|---|---|
| [Player guide](docs/PLAYER_GUIDE.md) | Players: the screen, controls, menus and main activities |
| [Architecture](docs/ARCHITECTURE.md) | How the page, the worker, saving, offline play, music and translations fit together |
| [Developer guide](docs/DEVELOPER_GUIDE.md) | Running the game locally and changing it |
| [Code tour: client](docs/CODE_TOUR_CLIENT.md) | File-by-file guide to `site/` |
| [Code tour: simulation](docs/CODE_TOUR_SIM.md) | File-by-file guide to `farmsim/`, `plc/` and `tools/` |
| [UI system](docs/UI_SYSTEM.md) | Layout modes, the `window.UI` API, design tokens and windows |
| [Testing](docs/TESTING.md) | The test suite and how to run it |
| [Debugging](docs/DEBUGGING.md) | Finding problems in the browser, the simulation or the PLC program |
| [Translations](docs/I18N.md) | How strings are extracted, translated, checked and built |
| [Music](docs/MUSIC.md) | The four music tracks and how they are played and loaded |
| [Deploying](docs/DEPLOY.md) | Building and publishing the static site |
| [FDS](docs/FDS.md) | Functional design of the PLC program (from the PLC project) |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Fault reference, generated from `farmsim/faults.py` (from the PLC project) |
| [Contributing](CONTRIBUTING.md) | How to report bugs and send changes and translations |

## Languages

The game is available in **English**, **Bahasa Indonesia**, **Bahasa Melayu** and **Filipino**. Players switch
language under More. See [docs/I18N.md](docs/I18N.md) to help translate.

## Relationship to the PLC project

GH-1 Farm started inside [horticulture-farm-plc](https://github.com/rayangmendrofa/horticulture-farm-plc), a PLC
engineering project for a tropical greenhouse. This repository was split from it, with its git history, and holds
only the game. The OpenPLC runtime project, the electrical drawings and the commissioning documents stay in the
original repository. `plc/greenhouse.st` is the same program in both.

## Credits

Software, standards and references are listed in [CREDITS.md](CREDITS.md). Where the music came from is recorded
in [site/music/PROVENANCE.md](site/music/PROVENANCE.md).

The in-game guide is the farmer from the GelasTinta character pack. Hulayo is an invented island; its places,
customs, festivals and legends are fictional.

## Licence

[MIT](LICENSE).
