# Testing

GH-1 Farm is tested at two levels: the PLC program and plant model (a factory acceptance test, or
FAT, run against the real `plc/greenhouse.st`), and the game layer on top of it. All tests are
Python and run with pytest. The JavaScript client has no unit tests; it is syntax-checked with Node
and played by hand.

See also: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) for setup, [DEPLOY.md](DEPLOY.md) for releases.

## Running the tests

Install once from the repo root:

```bash
pip install -e ".[dev]"
```

Then:

| Command | What runs |
|---|---|
| `pytest` | Every test except the ones marked `slow` |
| `pytest -v --runslow` | Everything, including the full simulated day (about 10 minutes of CPU) |
| `pytest tests/test_story.py` | One file |
| `pytest tests/test_stvm.py -k <name>` | Tests whose name matches |

pytest settings live in `pyproject.toml` (`[tool.pytest.ini_options]`): tests are in `tests/`, and
both the repo root and `tests/` are on the import path.

## Markers: `slow` and `--runslow`

Long simulations are marked `@pytest.mark.slow`. They are skipped unless you pass `--runslow`
(the option and the skip rule are in `tests/conftest.py`). Today one test is slow:
`test_day01_clear_day_05_to_19` in `tests/test_day.py`.

## Strict mode: `FARMSIM_STRICT=1`

With the environment variable `FARMSIM_STRICT=1`, the Structured Text VM runs with run-time IEC type
checks (`STRICT` in `farmsim/bench.py`, used by `farmsim/softplc.py`). It is slower but catches
type mistakes in `plc/greenhouse.st`. CI runs the whole suite this way too.

```bash
FARMSIM_STRICT=1 pytest -v --runslow          # bash
$env:FARMSIM_STRICT = "1"; pytest -v --runslow   # PowerShell
```

## The test files

Shared fixtures are in `tests/conftest.py`: `make()` builds a `Bench` (the PLC program plus the
plant model, in process) at a given clock and weather scenario, and the `night` and `day` fixtures
give ready-made benches. `tests/fixtures/i18n/` holds a tiny test catalog for the language tests.

### PLC and plant (the FAT)

| File | What it covers |
|---|---|
| `test_stvm.py` | The Structured Text VM itself: language semantics |
| `test_irrigation.py` | Irrigation: start/stop, start rules (radiation sum, max interval, time window), the cycle sequence, shot volumes, pause/resume, tank refill, setpoint limits |
| `test_fertigation.py` | Fertigation: EC/pH dosing while pumping |
| `test_climate.py` | Climate: vents, rain/wind/storm limits, shade net, fogging, pad-and-fan cooling, manual mode with interlocks |
| `test_safety.py` | Safety and protection: E-stop, dry-run and pressure trips, dosing and fan interlocks, motor protection, sensor fault fallbacks |
| `test_devices.py` | Device blocks, diagnostics and maintenance |
| `test_day.py` | One full simulated day, 05:00 to 19:00 (slow) |
| `test_modbus.py` | The Modbus protocol, the soft-PLC and communication failures, over real TCP sockets |
| `test_hmi.py` | The web HMI's HTTP/JSON API against the fast-forward soft-PLC over real Modbus TCP |
| `test_faults.py` | The fault knowledge base, the troubleshooting guide, subtle faults and the HMI trainer; also checks that `docs/TROUBLESHOOTING.md` matches `tools/gen_troubleshooting.py` |
| `test_diagnose.py` | Troubleshooting as an investigation: assemblies, inspect methods, clues, hints and the score |

### The game layer

| File | What it covers |
|---|---|
| `test_webdemo.py` | The browser glue: the real PLC and plant with the crop layer, commands, skipping the night |
| `test_progress.py` | Coins, levels, building, upgrades, market, problems and repairs, saves |
| `test_pacing.py` | Value-based xp and its save migration, village projects, friendship, the gift reserve, the market's hot beds, the day-one watering timer |
| `test_seeds.py` | Seed packets, moving seed prices, heirloom seed from the story |
| `test_seasons.py` | Seasons, weather by season, festivals, the merchant, raids, drought, flood |
| `test_ranch.py` | Pens, feeding, cleaning, sickness, production, compost, the pond |
| `test_machines.py` | Machines and hired hands, up to a hands-off farm |
| `test_ventures.py` | Endeavours: the bigger pond, jetty and fishing hut, and the petting zoo |
| `test_vehicles.py` | The motorbike, the car, the city trip and the ending |
| `test_story.py` | The notebook chapters, each villager's story steps, keepsakes and letters |
| `test_plot.py` | The plot between the notebook's pages, choices, funds, letters, visits, and older saves |
| `test_dialogue.py` | Conversations: villagers' lines, chosen replies and what they remember |
| `test_cutscenes.py` | Cutscene data is valid, each one plays once, and saves keep what you have seen |
| `test_cheats.py` | Debug cheats (they exist for testing and are intentionally undocumented) |

### Languages

| File | What it covers |
|---|---|
| `test_i18n.py` | The catalog machinery (`farmsim/i18n.py`, `farmsim/i18n_schema.py`), the translator tools (`tools/i18n_*.py`), every schema path, and every committed catalog against checks 2 to 5 and 9 of `tools/i18n_check.py` |

## Checking the JavaScript

There is no JavaScript test runner. Before a release, check that every client file parses:

```bash
for f in site/*.js; do node --check "$f" || echo "FAIL $f"; done
```

Node is only needed for this check. After that, build the site and play the parts you changed in a
browser (see [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md#run-the-game-locally)).

## Checking the translations

`tools/i18n_check.py` runs every translation check (coverage, placeholders, markup,
do-not-translate terms, forbidden words, length budgets, the pixel font's character set,
untranslated text, source drift and Thai hygiene). It exits with status 1 on an error.

| Command | Use |
|---|---|
| `py tools/i18n_check.py` | Every language, every chunk |
| `py tools/i18n_check.py --lang id --chunk S2` | One translator file |
| `py tools/i18n_check.py --strict` | For a release: missing, stale or obsolete entries are errors too |
| `py tools/i18n_check.py -v` | List every warning, not only the counts |
| `py tools/i18n_check.py --no-source` | Skip the source scan (check 9) |

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request, with two jobs:

| Job | Runs on | What it does |
|---|---|---|
| `tests` | Ubuntu and Windows, Python 3.10 and 3.12 | `pip install -e ".[dev]"`, then `pytest -v` |
| `strict-and-day` | Ubuntu, Python 3.12 | `pytest -v --runslow` with `FARMSIM_STRICT=1` |

CI does not run `node --check` or `tools/i18n_check.py`, so run those yourself before a release.

## Before you open a pull request

1. `pytest` (and `pytest --runslow` if you touched the PLC program, the plant model or timing).
2. `node --check` on any `site/*.js` you changed.
3. `py tools/i18n_check.py` if you added or changed player-facing text or a translation.
4. `py tools/gen_troubleshooting.py` if you edited `farmsim/faults.py`.
