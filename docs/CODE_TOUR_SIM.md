# Code tour: the simulation (`farmsim/`, `plc/`, `tools/`)

This is a file-by-file guide to the Python side of GH-1 Farm and to the PLC program it runs. For each file it gives
the job, the main classes and functions, who calls it, and the gotchas worth knowing before you change it.

The browser client (`site/`) is not covered here, except where it calls into Python.

## The big picture

```
site/worker.js (Pyodide, in a Web Worker)
  └─ farmsim.progress.Farm          the game: coins, levels, story, villagers, every greenhouse
       ├─ farmsim.webdemo.Demo      one per greenhouse: crops + troubleshooting on top of ...
       │    └─ farmsim.bench.Bench  ... the PLC program wired straight to the plant model
       │         ├─ farmsim.stvm.STMachine   runs plc/greenhouse.st, scan by scan (50 ms)
       │         └─ farmsim.plant.Plant      the virtual greenhouse (physics, faults)
       ├─ ranch.Ranch, mushroom.Kumbung      animal pens and the mushroom house
       └─ data modules: story, dialogue, cutscenes, machines, vehicles, projects, ...
```

Three rules hold the design together:

1. **The PLC code is real.** `plc/greenhouse.st` is the same Structured Text file that goes to the OpenPLC runtime.
   The game never re-implements the control logic. It runs the `.st` file in `farmsim/stvm.py`.
2. **Every greenhouse is its own copy of the program.** `Farm.houses` is a list of `Demo` objects, one per greenhouse.
   Each has its own `STMachine` and its own `Plant`.
3. **Game layers sit on top and never inside.** Crops, animals, mushrooms, the story and so on read the plant and PLC
   state, and change it only through the same doors an operator would use: set points, HMI command bits, the panel
   push-buttons, and fault injection.

The browser loads the Python through `tools/build_site.py`, which copies a fixed list of files into `site/py/`
(see [tools](#tools)). The worker then calls three things on the `Farm` object:

| Call | What it does |
|---|---|
| `farm.run(n)` | advance `n` PLC scans of 50 ms each, in every greenhouse |
| `farm.state()` | a JSON snapshot for the page to draw |
| `farm.command(json)` | a player action; returns `{"ok": true, ...}` or `{"ok": false, "error": ...}` |

Plus `farm.save()` every 5 s and `meta()` (static tables) once at start-up.

## Contents

- [PLC engine](#plc-engine): `plc/greenhouse.st`, `plc/plant_io_groups.json`, `stvm.py`, `softplc.py`, `tags.py`, `bench.py`
- [Plant and devices](#plant-and-devices): `plant.py`, `weather.py`, `faults.py`, `diagnose.py`
- [Game systems](#game-systems): `webdemo.py`, `crops.py`, `progress.py`, `ranch.py`, `mushroom.py`, `machines.py`,
  `vehicles.py`, `projects.py`, `endeavours.py`, `decor.py`
- [Story, dialogue and cutscenes](#story-dialogue-and-cutscenes): `story.py`, `dialogue.py`, `talkdata.py`,
  `talk_*.py`, `cutscenes.py`, `cuts_*.py`
- [Languages (i18n)](#languages-i18n): `i18n.py`, `i18n_schema.py`
- [Servers and desktop tools](#servers-and-desktop-tools): `__main__.py`, `plant_server.py`, `modbus.py`, `hmi.py`
- [tools/](#tools)
- [Where the tests are](#where-the-tests-are)

---

## PLC engine

### `plc/greenhouse.st`

**Job.** The control program for the GH-1 greenhouse: irrigation, fertigation (EC and pH dosing), climate, alarms,
interlocks and motor supervision. About 2,000 lines of IEC 61131-3 Structured Text. Section numbers in its comments
refer to [FDS.md](FDS.md).

**Layout.**

| Part | What it is |
|---|---|
| `FB_AnalogIn` | scales a 4-20 mA input (raw 0..65535 = 0..20 mA) to engineering units; below 3.6 mA it sets `FAULT` and holds the last good value |
| `FB_PIControl` | PI controller with feedforward, anti-windup and an integration zone (`I_ZONE`); `REVERSE` for acid dosing |
| `FB_Motor`, `FB_Valve`, `FB_Actuator` | device blocks: contactor feedback supervision, valves, reversing actuators with end limits |
| `PROGRAM Greenhouse` | the main program. Its body runs in numbered sections: 1 Clocks, 2 Input conditioning, 3 Time of day, 4 Commands and setpoints, 5 Alarms, 6 Modes, 7 Irrigation, 8 Tank refill, 9 Climate, 10 Interlocks and devices, 11 Dosing loops, 12 Volumes, daily counters, drain, 13 Lamps and HMI status |
| `CONFIGURATION Config0` | `TASK MainTask(INTERVAL := T#50ms ...)` and `PROGRAM Inst0 WITH MainTask : Greenhouse` |

**I/O.** Field I/O is a remote device over Modbus TCP: `%IX100.0..%IX103.0`, `%IW100..%IW115`, `%QX100.0..%QX102.5`,
`%QW100..%QW102`. The HMI interface is `%MW0..%MW139` (FDS section 9).

**Who calls it.** `bench.py` (and through it the game, the tests and the tools) and `softplc.py` load it with
`STMachine`. `tools/build_site.py` copies it into the site. In the PLC engineering repo it is downloaded to OpenPLC.

**Gotchas.**
- The 1 s time base counts scans: `SCANS_PER_S : INT := 20` and `DT_SCAN : REAL := 0.05`. If you change the task
  interval, change both.
- It must still compile on a strict IEC compiler. `stvm.py` is strict on purpose (see below), so the tests catch most
  typing mistakes, but the real check is the OpenPLC build in the original repo.
- `tools/tune_dosing.py` finds constants by the pattern `NAME : REAL := <number>`. Keep that shape for the tuning
  constants it edits.
- The game's upgrades (shade net, pad-and-fan, fogging and so on) are already in the program. Until the player buys
  the hardware, `progress.Farm._hardware` "parks" their set points where they never act. There is no second version
  of the program.

### `plc/plant_io_groups.json`

**Job.** The OpenPLC remote-device I/O group table for the plant (format `openplc-modbus-io-groups`). Four groups:
`PLANT_DI` (function code 2, 32 bits), `PLANT_AI` (4, 16 registers), `PLANT_DO` (15, 24 coils) and `PLANT_AO`
(16, 3 registers), all polled every 50 ms. Inputs are `set-to-zero` on a comms error; outputs `keep-last-value`.

**Who calls it.** No Python in this repo reads it. It is the configuration you give OpenPLC so that it talks to
`farmsim.plant_server`.

**Gotchas.** The lengths match `N_DI, N_IR, N_COILS, N_HR = 32, 16, 24, 3` in `plant_server.py`. Change one and you
must change the other. "Keep last value" on outputs is safe only because the plant's I/O coupler has its own 1 s
watchdog (`WATCHDOG_S` in `plant_server.py`).

### `farmsim/stvm.py`

**Job.** A compact Structured Text virtual machine. It tokenizes, parses and compiles the `.st` source into Python
closures, then runs the `PROGRAM` scan by scan. It supports PROGRAM, FUNCTION_BLOCK and CONFIGURATION; located
variables (`AT %IX/%QX/%IW/%QW/%MW`); the elementary types; IF/CASE/FOR/WHILE/REPEAT/EXIT/RETURN; the standard FBs
`TON TOF TP R_TRIG F_TRIG CTU CTD RS SR`; and standard functions such as `LIMIT`, `SEL`, `MIN`/`MAX`, `TRUNC` and the
`<type>_TO_<type>` conversions.

**Key pieces.**

| Name | Role |
|---|---|
| `tokenize`, `Parser` | source to syntax tree (`Parser.parse_unit`) |
| `POUType` | a compiled PROGRAM or FUNCTION_BLOCK type; `compile_stmt` and `compile_expr` build closures |
| `Instance` | one instance of a program or user FB; `execute()` runs its body |
| `STMachine` | the public entry point |
| `STError` | compile- or run-time error, with the POU name and line |

`STMachine(source, program=None, cycle_ms=None, strict=True)`:
- `vm.scan(n=1)` advances `vm.now` by `cycle_ms` and runs one cycle, `n` times.
- `vm["name"]` or `vm["%IX100.0"]` reads or writes a variable by name or by located address.
- `cycle_ms` comes from the CONFIGURATION task interval when not given.

**Who calls it.** `bench.Bench`, `softplc.SoftPLC`/`FastPLC`, `webdemo.Demo`, `tools/tune_dosing.py`, and
`tests/test_stvm.py`.

**Gotchas.**
- **Strict and lean modes.** `strict=True` checks IEC typing at run time (no implicit REAL/integer or BOOL/integer
  mixing), like a strict compiler. `strict=False` ("lean") skips those checks and is much faster. The browser game
  (`Demo`) always runs lean. `bench.STRICT` follows the `FARMSIM_STRICT=1` environment variable, and CI runs the whole
  test suite again on the strict VM.
- Integer assignments wrap to the type width, as on a real PLC. Values written from outside go through
  `external_coercer`, which is lenient on purpose (Modbus and test-bench values).
- Two variables at the same address is a compile error.
- The class docstring's example names `plc/batch_station.st`, a file from an earlier project. Use
  `plc/greenhouse.st` here.

### `farmsim/softplc.py`

**Job.** A soft-PLC runtime that behaves like OpenPLC: a cyclic task at the CONFIGURATION interval (50 ms) and a
Modbus TCP server using OpenPLC's address map.

| IEC address | Modbus table |
|---|---|
| `%IXa.b` | discrete input `a*8+b` |
| `%QXa.b` | coil `a*8+b` |
| `%IWn` | input register `n` |
| `%QWn` | holding register `n` |
| `%MWn` | holding register `1024+n` |

**Key pieces.** `modbus_location(addr)` maps an address to a table and index. `SoftPLC` is the real-time mode: it
polls the plant as a Modbus master (`SlaveDevice`). `FastPLC` is the fast-forward mode: the VM and plant run in one
process with the bench wiring, `speed` scans per 50 ms task. `main()` is the `softplc` command line.

**Who calls it.** `farmsim/__main__.py` (`live`, `fast`, `softplc`), `tests/test_hmi.py`, `tests/test_modbus.py`.
It is not shipped to the browser.

**Gotchas.** Because the addresses match OpenPLC, the HMI works unchanged against the real runtime. In `FastPLC` the
image lock is held only while copying words in and out, not during the scans.

### `farmsim/tags.py`

**Job.** The single source of truth for the PLC-to-HMI interface (FDS section 9): field tag lists (`DI_TAGS`,
`DO_TAGS`, `AI_TAGS`, `AO_TAGS`), command bits (`CMD_BITS`, `MAN_IRR_BITS`, `MAN_CLIM_BITS`), set points (`SETPOINTS`,
`SP`), the status block from `%MW40` (`STATUS_START`, `STATUS_FIELDS`), alarms (`ALARMS`, `ALARM_TEXT`) and interlock
groups (`ILK_GROUPS`, `ILK_BITS`). `MW_BASE = 1024`.

**Key functions.** `di_addr(i)`, `do_addr(i)`, `decode_status(regs)` (raw `%MW40..` block to an engineering-unit
dict), `ilk_reasons(group, word)`, `mask_words(numbers)`.

**Who calls it.** `bench.py`, `hmi.py`, `webdemo.py`, `progress.py`, `tools/gen_troubleshooting.py`, and the tests.

**Gotchas.** These tables must agree with the variable declarations in `greenhouse.st`. If you move a tag in the ST
file, move it here too. Today there are 25 DI, 22 DO, 16 AI and 3 AO tags and 49 alarms.

### `farmsim/bench.py`

**Job.** The in-process test bench: the ST program in the VM wired straight to the plant model, using the same I/O
mapping as live (DI 0..24 to `%IX100.0..%IX103.0`, IR 0..15 to `%IW100..115`, `%QX100.0..%QX102.5` to coils 0..21,
`%QW100..102` to HR 0..2), but with no sockets. PLC and plant advance together in virtual time, so runs are fast and
deterministic.

**Key pieces.**
- `ST_FILE` is the path to `plc/greenhouse.st`. `STRICT` is read from `FARMSIM_STRICT`.
- `Bench(st_file=ST_FILE, plant=None, *, clock="08:00", scenario="clear", tank_pct=70.0, vm=None, strict=None)`
- `tick()`: copy inputs, one scan, copy outputs, one plant step of the same length.
- `run(seconds)`, `run_until(predicate, timeout, what)` (raises `TimeoutError` with a useful state dump).
- Operator actions: `hmi(*cmds)`, `setpoint(name, value)`, `manual_irr(...)`, `manual_clim(...)`, `press(button)`,
  `fault(name, active=True)`, `weather(**override)`.
- Readouts: `step`, `clim`, `status`, `out(tag)`, `alarm(n)`, `alarm_list()`, `ilk(group)`, `snapshot()`.

**Who calls it.** `webdemo.Demo` (one bench per greenhouse), `softplc.FastPLC`, `tools/simulate_day.py`,
`tools/tune_dosing.py`, and most process tests (`test_irrigation.py`, `test_climate.py`, `test_fertigation.py`,
`test_safety.py`, `test_devices.py`, `test_day.py`).

**Gotchas.** Set `record_every` (seconds) to keep a `history` of snapshots; it is 0 (off) by default.

---

## Plant and devices

### `farmsim/plant.py`

**Job.** The process model of the greenhouse, the "virtual plant". Lumped, uncalibrated models with plausible
dynamics (FDS section 3): air heat, vapour and CO2 balances; substrate water per zone; pump and dripper hydraulics;
EC and pH chemistry with a transport delay and sensor lags; reversing actuators, contactors and the E-stop relay.
Pure Python with no I/O.

**Key pieces.**

| Name | Role |
|---|---|
| `PlantConfig` | constants of the house (for example `transmissivity`, `net_shading`) |
| `Plant` | the model. `step(dt)` advances it; `write_outputs(coils, refs)` takes the PLC outputs; `discrete_inputs()` and `input_registers()` give the PLC inputs |
| `Plant.press_button`, `set_clock`, `set_fault_words`, `fault_words` | panel buttons, clock and fault injection |
| `Plant.field_checks()` | bit n set means `FIELD_CHECKS[n]` looks normal |
| `FAULTS` | the injectable field faults (48 today); `SUBTLE`, `FIELD_CHECKS`, `BUTTONS` |
| `encode_ma` | engineering value to OpenPLC raw count (0..65535 = 0..20 mA) |
| helpers | `es_kpa`, `vapour_gm3`, `rh_from`, `wet_bulb`, `ph_of`, `_Lag`, `_Contactor` |

**Who calls it.** `bench.py`, `plant_server.py`, `__main__.py`, `webdemo.py`, `progress.py`, `faults.py`,
`diagnose.py`, `hmi.py`.

**Gotchas.** The order of `FAULTS` is part of the Modbus interface (fault words in plant-server HR 100..102) and of
saved games. Add new faults at the end. The game reads plant internals directly (for example `p.q_zone`, `p.valve`,
`p.running`, `p.deficit`), so renaming an attribute breaks `webdemo.py` and `diagnose.py`.

### `farmsim/weather.py`

**Job.** Deterministic weather for a tropical lowland site. `SCENARIOS = ("clear", "cloudy", "rain", "storm")`.
`Weather.at(clock_s)` gives a `WeatherState` for a time of day. Gusts and cloud flicker are fixed sums of sines, so
every run is reproducible. Single quantities can be overridden.

**Who calls it.** `plant.py` (each `Plant` owns one), `plant_server.py`, `hmi.py`, `webdemo.py`.

**Gotchas.** `progress.Farm._sky` sets `weather.scenario` and `weather.heat` on every greenhouse so the whole farm
shares one sky.

### `farmsim/faults.py`

**Job.** The fault knowledge base: `FAULT_INFO` has one entry per fault in `plant.FAULTS` (symptoms, causes, checks,
fix). `TRAINER_POOL` is the set used by the desktop HMI's troubleshooting trainer.

**Who calls it.** `hmi.py`, `webdemo.py`, `diagnose.py`, `tools/gen_troubleshooting.py` (which renders
[TROUBLESHOOTING.md](TROUBLESHOOTING.md)).

**Gotchas.** `tests/test_faults.py` checks that `FAULT_INFO` and the generated document cover every fault, so a new
fault needs an entry here and a fresh `python tools/gen_troubleshooting.py`. Panel designations (`-Q`, `-K`, `-F`,
`-K0`, `-A1`) follow the electrical drawings, which live in the original PLC repo, not here.

### `farmsim/diagnose.py`

**Job.** Troubleshooting as an investigation. The greenhouse is split into `ASSEMBLIES` the player can inspect using
`METHODS` (look, listen, feel, multimeter, hand meters, bucket test, test run, PLC I/O, trend). Each reading is
computed from the live plant and PLC, and flagged ok / odd / bad by a physical comparison, not by asking "is this
the fault".

**Key functions.** `reading(...)` (what inspecting an assembly a certain way shows now), `test_clue(...)`,
`options(...)`, `hint(...)` (a three-step hint ladder), `score(...)`, `meta()`. `TOOL_OF` says which tool a method
needs.

**Who calls it.** `webdemo.Demo` (inspections and test runs), `progress.Farm._challenge` (tools, scoring, rewards),
`tests/test_diagnose.py`.

**Gotchas.** Nothing here runs per tick; `Demo` keeps the trend and shot records it reads. Only where the plant has
no physics for a part (a burnt coil, a sheared coupling, deposits on drippers) does a reading look at the fault flag.
`meta()` must never include fault data, because that would give the answers away to the page.

---

## Game systems

### `farmsim/webdemo.py`

**Job.** One greenhouse in the game: a `Bench` running `greenhouse.st` (lean VM), four crop beds, and the
troubleshooting records. Also the house-level commands.

**Key pieces.**
- `Demo(clock="07:00", scenario="clear", seed=None, beds=DEFAULT_BEDS)`. On creation it applies the crop recipe,
  lets the filters settle for 2 s and presses RESET to clear the power-up alarms.
- `run(n)`: `n` scans. Once a simulated second it samples shots; once a simulated minute (`TICKS_PER_MIN = 1200`) it
  writes a trend row and steps every `Bed`.
- `command(json)` handles house actions: `plant`, `harvest`, `hmi`, `setpoint`, `recipe`, `manual`, `water`,
  `refill`, `weather`, `skip_night`, `fault`, `clear_faults` and `challenge` (the troubleshooting challenge).
- `skip_night()` jumps to 05:50 next morning, running through midnight so the PLC's daily counters roll over.
- `apply_recipe()` writes `crops.house_recipe(...)` set points, skipping parked ones (`self.park`).
- `state()`, `meta()`.
- `WEB_FAULTS`: the faults the game can hide (ones whose effect shows within a few minutes).

**Who calls it.** `progress.Farm` (one `Demo` per greenhouse, in `Farm.houses`), `tests/test_webdemo.py`.

**Gotchas.** The trend buffer is a fixed 30 x 12 table, reused with no allocation per tick, because this loop is the
hot path in Pyodide. `Demo` does not know about coins or levels; `Farm` wraps it.

### `farmsim/crops.py`

**Job.** The crop catalogue and growth layer. `CROPS` (35 crops today) gives each crop a `recipe` (what the PLC
should hold), a `comfort` range and variants. `Bed` is one zone's crop: `plant(crop, variant)`, `step_minute(t_in,
rad_in, deficit_l, light_floor, growth)`, `harvest()`, `stage`, `maturity`. `house_recipe(beds)` averages the planted
crops' recipes, because one house has one dosing line and one climate.

**Who calls it.** `webdemo.py`, `progress.py`, tests (`test_progress.py`, `test_seeds.py`, `test_story.py`,
`test_webdemo.py`).

**Gotchas.** `GROW_DAYS_PER_MIN = 1.0`: one simulated minute of full daylight in ideal conditions is one growing day.
This is a game shortcut. `ZONE_M2 = 250.0`.

### `farmsim/progress.py`

**Job.** The game itself, and the largest module (about 3,300 lines). `Farm` holds coins, XP and levels, beds and
greenhouses, upgrades, items, tools and parts, achievements, problems and roadblocks (hidden faults to diagnose),
land, cosmetics and the farmhouse, seasons and festivals, neighbours and friendship, the story, machines and staff,
ventures, vehicles, village projects, and saving and loading. `meta()` returns all static tables for the page.

**Key pieces.**

| Name | Role |
|---|---|
| `Farm(clock="07:00", save=None, seed=None)` | a new farm, or one loaded from a save dict |
| `Farm.run(n)` | runs every house; once a simulated minute steps the ranch and the mushroom house and does auto-harvest; once a day calls `_new_day()`; once an hour runs `_story_tick()` |
| `Farm.command(msg)` / `_command(m)` | dispatches on `m["cmd"]` (for example `build`, `buy`, `sell`, `animals`, `shroom`, `story`, `talk`, `machine`, `vehicle`, `project`, `challenge`); house commands are passed to the right `Demo` via `_call` |
| `Farm.state()` / `Farm.save()` | JSON snapshot and save string (`"v": 2`) |
| `Farm._hardware(house)` | parks set points of hardware not yet bought, restores the rest, applies the recipe |
| `UPGRADES`, `ITEMS`, `TOOLS`, `PARTS`, `ROADBLOCKS`, `LEVELS`, `SEASONS`, `FESTIVALS`, `ACHIEVEMENTS`, `NEIGHBOURS`, `TOWNSFOLK` | the data tables |

`Farm` subclasses `dialogue.Talk`, which adds conversation memory and the `talk` command.

**Who calls it.** `site/worker.js` (`from farmsim.progress import Farm, meta`), and many tests (`test_progress.py`,
`test_pacing.py`, `test_plot.py`, `test_story.py`, `test_seasons.py`, `test_seeds.py`, `test_machines.py`,
`test_vehicles.py`, `test_ventures.py`, `test_ranch.py`).

**Gotchas.**
- GH-1 (`houses[0]`) is the master clock and weather source. Other houses follow it.
- `command()` turns `KeyError`, `ValueError`, `TypeError` and `IndexError` into `{"ok": false, "error": ...}`. Raise
  `ValueError(tr("..."))` for a player-facing refusal, so the message is translated.
- Saves from older versions are migrated on load (for example `migrate_xp`, `_migrate_plot`, `OLD_SAVE_SEEDS`). If you
  change the save shape, keep loading old saves working; the worker falls back to a new farm when loading fails and
  keeps the broken save aside.
- `Farm` uses separate random generators (`rng`, `nrng`, and the mushroom house's own) so that adding dice in one
  system does not change the rolls of another for a fixed seed.
- Debug cheats exist for testing and are intentionally undocumented.

### `farmsim/ranch.py`

**Job.** Animals: `PENS` (coop, pigs, barn, pasture, pond, orchard) and `ANIMALS`. Each `Pen` has feed, cleanliness
and health, stepped once per simulated minute by `Ranch.minute(t_out)`. Heat halves production. Manure becomes compost
tea (`MANURE_PER_TEA`). `Ranch` also has `build`, `ready`, `state`, `save`, `load`.

**Who calls it.** `progress.Farm` (`self.ranch`). `Farm.run` drains `ranch.events` into the farm's events.

### `farmsim/mushroom.py`

**Job.** The kumbung (bamboo mushroom house). Racks of baglogs (`Bag`) run spawn run, fruiting, ready, rest, and on
to spent. `SPECIES` (oyster, woodear, straw, shiitake, lionsmane) each have a temperature band and humidity need;
`UPGRADES` are rack2, rack3, humidistat, fan, cooler. `Kumbung.minute(t_out, rh_out)` steps it; player actions are
`build`, `buy`, `mist`, `air`, `sweep`, `harvest`, `clear`. `BUILD_COST = 4000`, `BUILD_LEVEL = 5`.

**Who calls it.** `progress.Farm` (`self.shroom`), tested through `test_progress.py`.

**Gotchas.** Humidity over 97 % invites mould, and a mouldy bag spreads to its neighbours (`SPREAD_PER_H`). Spent bags
become compost: every `COMPOST_PER_SACK` makes a sack of fertilizer.

### `farmsim/machines.py`

**Job.** Data for the late game, when chores are handed over. `MACHINES` (sprayer, doser, seeder, feeder, collector,
scraper, picker, truck) each take one chore off the farmer using supplies. `STAFF` (three hired hands) each cover a
whole area of `AREAS` (greenhouse, ranch, mushroom, market, repairs) for a daily wage. When every area runs itself the
farm is "hands off". Thresholds such as `LOW_TANK`, `SELL_HOUR`, `RESERVE`, `KEEP`.

**Who calls it.** `progress.Farm` (`machine`, `staff_action`, `coverage`, `_automate`), `test_machines.py`,
`test_pacing.py`. Data only, no functions.

### `farmsim/vehicles.py`

**Job.** Data for the motorbike and the car (`VEHICLES`). The car opens day trips to the city (`city_trip`,
`city_stops` in `progress.py`). Constants: `BIKE_K`, `CITY_MARKET_K`, `WHOLESALE_K`, `WHOLESALE_PACK`, `NENEK_GIFT`,
`NENEK_XP`, `WEEK_DAYS`.

**Who calls it.** `progress.Farm` (`buy_vehicle`, `city_trip`), `test_vehicles.py`, `test_plot.py`.

### `farmsim/projects.py`

**Job.** Village projects the farm's money builds (`PROJECTS`: well, school, church, market, clinic, harbour, road).
Each is funded in three stages; a stage costs coins, needs a farm level, and counts as friendship with its patrons.
`PROJECT_PTS`, `PROJECT_XP_K`, `HARBOUR_FISH_K`.

**Who calls it.** `progress.Farm.project` and `project_lock`; story needs `("projects", n)` and `("project", id, n)`.

### `farmsim/endeavours.py`

**Job.** Visitor businesses (`ENDEAVOURS`: jetty, hut, zoo) that earn each morning by season, weather and day of the
week (`WEEKEND`). A partner can put up part of the cost (`PARTNER`, `PARTNER_SHARE`).

**Who calls it.** `progress.Farm` (`venture`, `venture_cost`, `venture_lock`, `_guests`), `test_ventures.py`,
`test_story.py`.

### `farmsim/decor.py`

**Job.** Cosmetic decorations for the pens, the pond, the greenhouses, the meadow and the grove. `PLACES` (coop, pigs,
barn, pond, gh, pasture, orchard) and `DECOR` (37 entries). `meta()` gives the client the shop headings and each
item's place and line.

**Who calls it.** `progress.py` (imports `DECOR` and `meta as decor_meta`). The drawing is done by `site/decor*.js`,
so a new decoration needs art there too.

---

## Story, dialogue and cutscenes

These modules are mostly data. The farm (`progress.Farm`) runs the rules; the page (`site/`) picks lines and plays the
scenes. Tests check every line and scene.

### `farmsim/story.py`

**Job.** Grandpa's notebook (`CHAPTERS`, seven chapters), each villager's own four-step story (`CHAINS`), keepsakes,
letters, margin notes, plot beats between chapters, the story choices, the ending and life after. Data only.

The module docstring is the reference for the formats: chapter keys (`needs`, `plot`, `plot_if`, `reward`, `scene`,
the turn rules), the `needs` clauses (such as `("level", n)`, `("hearts", who, n)`, `("handsoff",)`), rewards, and
scene lines `(who, mood, text)` or `(who, mood, text, cond)`.

**Who calls it.** `progress.Farm` (`_chapter`, `_step`, `_story_tick`, `_beats`, `_letters`, `_turn_page`, `story`),
`dialogue.flags_known` (reads `STORY_FLAGS`), `test_story.py`, `test_plot.py`, `test_pacing.py`.

**Gotchas.** Chapter "needs" are the pacing gates and the docstring says they are never edited from here; story-only
extras go in `plot` / `plot_if`. Chapter ids and old keepsake ids must not change, because saves store them.

### `farmsim/dialogue.py`

**Job.** What villagers say and what they remember. Defines the condition language (`CLAUSES`: weather, heat, season,
festival, night, morning, hearts, step, chapter, flag, noflag, ended), `MOODS` and `MOOD_ALIAS`, greeting `TIERS`
(0, 2, 6, 9 hearts) and save caps (`MAX_FLAGS`, `MAX_DONE`, `MAX_SEEN`).

**Key pieces.** `holds(when, ctx)`; `flags_known()` (every flag a save may carry); the `Talk` mix-in with
`talk_cmd(action, node, pick)` (choose a reply, mark banter heard, mark a cutscene seen) and `flag(...)`; `meta()`.

**Who calls it.** `progress.Farm` inherits `Talk`; `test_dialogue.py`.

**Gotchas.** The farm checks only the clauses in `SURE` (hearts, step, chapter, flag, noflag, ended). The page checks
all clauses before offering anything; a clause the farm cannot judge counts as holding.

### `farmsim/talkdata.py` and `farmsim/talk_*.py`

**Job.** The villagers' words, split by group so several writers can work at once:

| Module | Group |
|---|---|
| `talk_neighbours.py` | the farm neighbours |
| `talk_elders.py` | the elders |
| `talk_market.py` | the market crowd |
| `talk_road.py` | the road group |
| `talk_faith.py` | the faith group |
| `talk_outsiders.py` | the outsiders |

Each module defines five tables: `POOLS`, `KIDS`, `DISLIKES`, `CHOICES`, `BANTER` (shapes in `dialogue.py`'s
docstring). `talkdata.py` merges them (`GROUPS`, `_merge`) and refuses two groups that write the same key.

**Who calls it.** `dialogue.py` imports the merged tables; the page reads them through `meta()`.

**Gotchas.** Every `talk_*.py` must define all five tables, even if empty (`KIDS: dict = {}`), because `_merge` uses
`getattr`. Each text table is wrapped as `X = localize("talk_<group>.X", X)` right under its literal; `DISLIKES` holds
ids only and is not wrapped. A new group module must be added to `talkdata.GROUPS` and to `FILES` in
`tools/build_site.py`.

### `farmsim/cutscenes.py` and `farmsim/cuts_*.py`

**Job.** Staged cutscenes: short plays the page acts out with the villagers' sprites (`site/stage.js`). The farm only
remembers which were seen, gives their friendship points and sets their flag. The `cutscenes.py` docstring is the
format reference: `who`, `where`, `cam`, `trigger` (`talk:<who>`, `enter:...`, `morning`, `festival`,
`story:...`), `when`, `pts`, `flag`, `title`, `script`, and the script `STEPS` (`cam`, `at`, `walk`, `say`, `wait`,
`prop`, `light`, `title` and others).

| Module | Contents |
|---|---|
| `cuts_example.py` | three reference scenes that set the bar for writers |
| `cuts_neighbours_elders.py` | group A heart events |
| `cuts_market_road.py` | group B heart events, with choice-aware twins |
| `cuts_faith_outsiders.py` | group C heart events |
| `cuts_village.py` | group D: pairs, small crowds, festivals, aftermaths of big choices |

**Key functions.** `CUTS` (merged, 63 today), `flags()`, `staged_story()`, `seconds(c)` (rough running time),
`problems(only=None)` (a validator: `[]` when all cuts are good).

**Who calls it.** `dialogue.py` (`CUTS`, `flags`), `progress.py`, `test_cutscenes.py`.

**Gotchas.**
- The group modules are imported with `importlib` and a missing one is skipped silently. A typo in a module name
  therefore drops its scenes instead of failing; `tools/build_site.py` picks up every `cuts_*.py` by glob.
- "Twin" scenes (two versions, one per player choice) use a `flag` / `noflag` pair so exactly one plays. Keep the
  pair in sync when editing one side.
- Run `problems()` (through `test_cutscenes.py`) after any edit; it checks the cast, places, steps and props.

---

## Languages (i18n)

### `farmsim/i18n.py`

**Job.** Translations for the simulation's text. English is the source; other languages are catalogs
(`{key: text}`, where `key()` is the first 12 hex digits of the SHA-1 of the English). `LANGS = ("en", "id", "ms",
"fil", "th")`; the Thai catalog exists but is hidden in the game.

**Key functions.**

| Function | Use |
|---|---|
| `load(lang, cat)` | switch language; must run before data modules are imported |
| `localize(id, table)` | translate a data table in place where it is defined; in English returns the very same object |
| `tr("text {name}", name=...)` | a runtime message, named placeholders only |
| `trn(one, other, n)` | a counted message |
| `L(text)` | one string in the current language |
| `parse`, `walk` | the path grammar used by the schema |

**Who calls it.** Almost every data module, plus `site/worker.js`, which fetches `py/i18n/<lang>.json` and calls
`farmsim.i18n.load(...)` before `from farmsim.progress import Farm, meta`.

**Gotchas.** Translation happens once, at import time. Importing a data module before `load()` leaves it in English.
Missing or empty entries fall back to English. Tests run in English, where `localize` and `tr` change nothing.

### `farmsim/i18n_schema.py`

**Job.** `SCHEMA` says which leaves of each table are text to translate, keyed `"module.NAME"` (the same id passed to
`localize`). The path grammar (`""`, `key`, `?key`, `*`, `#n`, `[word]`) is in the module docstring.

**Who calls it.** `i18n.localize`, `tools/i18n_extract.py`, `tools/i18n_check.py`, `test_i18n.py`.

**Gotchas.** Never list ids, moods, speaker ids, flags or keys: nothing can tell an id from text when both are
strings, so a wrong path translates an id and breaks the game. A new `localize()` call needs a `SCHEMA` entry, or
`i18n_check.py` reports schema drift.

---

## Servers and desktop tools

These run on a PC with standard-library Python. They are not copied to the browser.

### `farmsim/__main__.py`

**Job.** The command line (`python -m farmsim ...`, or the `farmsim` script from `pyproject.toml`).

| Command | What starts |
|---|---|
| `fast` (default) | `PlantServer(passive=True)` + `FastPLC`, virtual time, `--speed` (default 20) |
| `live` | `PlantServer` + `SoftPLC` over separate TCP links, real time |
| `plant` | `plant_server.main` only |
| `softplc` | `softplc.main` only |
| `hmi` | `hmi.main` only (`--plc <ip>:502` for a real OpenPLC runtime) |

Shared options (`fast`, `live`): `--clock` (default 06:00), `--scenario`, `--plc-port` (5502), `--plant-port` (5020),
`--http` (127.0.0.1:8080), `--no-hmi`, `--no-browser`.

### `farmsim/plant_server.py`

**Job.** The virtual plant as a Modbus TCP remote-I/O device (OpenPLC remote device PLANT): discrete inputs 0..24,
input registers 0..15, coils 0..21, holding registers 0..2. Simulation-only registers for the field-simulation panel:
`HR_FAULTS` (100..102), `HR_BUTTONS` (103), `HR_SCENARIO` (104), `HR_CLOCK` (105), `HR_SPEED` (106), and true values
from input register `IR_TRUTH` (32) on. `SPEEDS = (1, 5, 20, 40)`.

**Key pieces.** `PlantServer(..., passive=False)`: `start`, `stop`, `tick`, `sync`, `publish`; `main()` (`--host`,
`--port` 5020, `--clock`, `--scenario`).

**Gotchas.** I/O coupler watchdog: if no coil write arrives for `WATCHDOG_S` (1 s), all outputs drop, as on real
hardware. In `passive` mode the server has no thread or watchdog; `FastPLC` steps the plant.

### `farmsim/modbus.py`

**Job.** A minimal Modbus TCP server and client using the standard library only. Function codes 01, 02, 03, 04, 05,
06, 15, 16. `ModbusImage` holds the four tables, `process_pdu` executes one request, `ModbusServer` serves an image
(any unit id), `ModbusClient` is a blocking client that reconnects on the next request.

**Who calls it.** `softplc.py`, `plant_server.py`, `hmi.py`, `test_modbus.py` (which also checks interoperability
with `pymodbus`, a dev dependency).

### `farmsim/hmi.py`

**Job.** The desktop web HMI: a Modbus TCP client of the PLC plus a small HTTP/JSON API and a single page
(`farmsim/web/index.html`). Routes: `GET /`, `/api/state`, `/api/meta`; `POST /api/cmd`, `/api/setpoints`,
`/api/manual`, `/api/sim`, `/api/trainer`.

**Key pieces.** `HMIBackend` (polls `%MW`, keeps fast and slow `Trend`s, sends commands, runs the troubleshooting
trainer), `HMIServer`, `make_handler`, `meta()`, `main()` (`--plc` 127.0.0.1:5502, `--plant`, `--http`).

**Gotchas.** The HMI talks to the PLC only through the `%MW` interface in `tags.py`, so it works the same against the
soft-PLC, fast-forward and real OpenPLC. Process time comes from the PLC heartbeat (`%MW40`, scans of 50 ms), so
trends are correct in fast-forward without knowing the speed. The field-simulation panel talks straight to the plant
server; it is a demo tool, not part of the operator HMI. This desktop HMI is separate from the browser game.

---

## tools/

Run from the repo root. Each script puts the repo on `sys.path` itself.

| Script | What it does |
|---|---|
| `build_site.py` | copies the Python files in its `FILES` list (plus every `farmsim/cuts_*.py`) and `plc/greenhouse.st` into `site/py/`, writes `site/py/files.txt` (the worker loads exactly these), then runs `i18n_build.build()`. Run it after any change to `farmsim/` or the `.st` file. |
| `i18n_extract.py` | collects every translatable string (schema leaves, `tr`/`trn`/`L` calls in `farmsim/`, `t`/`tn` calls and `data-t` text in `site/`) into `i18n/en/<chunk>.json`, and merges into each language. `--dry-run`, `--init <lang>`. |
| `i18n_build.py` | turns `i18n/<lang>/*.json` into `site/py/i18n/<lang>.json` (sim) and `site/i18n/ui.<lang>.js` (client). `--src` builds from another folder, such as `tests/fixtures/i18n`; rebuild from the real catalogs afterwards. |
| `i18n_check.py` | checks coverage, placeholders, markup, do-not-translate terms (`i18n/dnt.txt`), forbidden words (`i18n/glossary.md`), length budgets (`tools/i18n_budgets.json`), the pixel-font character set, and schema drift. `--lang`, `--chunk`, `--strict`, `-v`. Exit status 1 on an error. |
| `i18n_budgets.json` | length budgets for short UI strings, read by `i18n_check.py` |
| `simulate_day.py` | one day on the bench, with an hourly summary; `--scenario`, `--start`, `--end`, `--csv` |
| `tune_dosing.py` | a dosing-loop gain sweep: rewrites REAL constants in a copy of the `.st` source and runs one irrigation cycle per gain set |
| `gen_troubleshooting.py` | regenerates [TROUBLESHOOTING.md](TROUBLESHOOTING.md) from `faults.FAULT_INFO` |

**The most common gotcha:** `site/py/` and `site/i18n/` are generated and ignored by git. A new `farmsim` module that
the game needs must also be added to `FILES` in `build_site.py`, or the browser fails to import it. Only `cuts_*.py`
files are picked up automatically.

---

## Where the tests are

| Area | Test files |
|---|---|
| ST virtual machine | `test_stvm.py` |
| PLC behaviour on the bench | `test_irrigation.py`, `test_fertigation.py`, `test_climate.py`, `test_safety.py`, `test_devices.py`, `test_day.py` (slow, `--runslow`) |
| Modbus, soft-PLC, HMI | `test_modbus.py`, `test_hmi.py` |
| Faults and diagnosis | `test_faults.py`, `test_diagnose.py` |
| Game layers | `test_webdemo.py`, `test_progress.py`, `test_pacing.py`, `test_seasons.py`, `test_seeds.py`, `test_ranch.py`, `test_machines.py`, `test_vehicles.py`, `test_ventures.py` |
| Story and talk | `test_story.py`, `test_plot.py`, `test_dialogue.py`, `test_cutscenes.py` |
| Languages | `test_i18n.py` |

CI (`.github/workflows/ci.yml`) runs `pytest` on Ubuntu and Windows with Python 3.10 and 3.12. A second job
(Ubuntu, Python 3.12) runs the whole suite again with `--runslow` and `FARMSIM_STRICT=1` (the strict VM).
