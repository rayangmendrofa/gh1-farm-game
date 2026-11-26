# GH-1 Tropical Greenhouse — PLC control system

[![tests](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

A PLC project for a 1 000 m² tropical lowland greenhouse:
- **drip irrigation** in four zones;
- **fertigation**: inline A/B nutrient and acid dosing on EC and pH;
- **climate control**: roof vents, shade net, fogging, and pad-and-fan cooling with weather overrides.

The program is **IEC 61131-3 Structured Text** for **OpenPLC v4**, integrated over **Modbus TCP**. A virtual plant replaces the hardware, so the whole system runs and is tested on a laptop. The plant models the weather, greenhouse air, crop, hydraulics and water chemistry. An **ISA-101 style web HMI** shows it running. **143 automated tests** cover the project: 124 check every functional, safety, diagnostic and HMI requirement, the field faults, the generated documents and the browser demo, and 19 more test the Structured Text interpreter. The program also runs on **OpenPLC Runtime v4**, where FAT part B passes 7/7.

It also comes with what a technician needs on site:
- a **15-sheet electrical drawing set**, generated from one data model, so schematics, terminal plans, parts list and the **I/O checkout sheet** always agree;
- a **commissioning procedure**;
- a **troubleshooting guide**;
- a **troubleshooting trainer** in the HMI that hides a field fault for you to diagnose, including faults that raise no alarm at all.

![Web HMI overview at 12:53 on a clear day: zone 1 watering at EC 2.50 / pH 5.80, pad-and-fan cooling at stage 2, shade net deployed](docs/img/hmi-overview.png)

> **Status: all five phases done.** In place:
> - PLC program, plant model, soft-PLC with fast-forward, web HMI and automated FAT;
> - OpenPLC Runtime v4 acceptance, where FAT part B passes 7/7 ([docs/openplc.md](docs/openplc.md));
> - drawings, I/O checkout, commissioning procedure, troubleshooting trainer and [technical report](docs/REPORT.md).
>
> Not yet done: running against physical wiring ([report §9](docs/REPORT.md#9-limitations-what-has-not-been-proven)).

## What it does
- **Irrigation**: cycles start on accumulated solar radiation, or after a maximum interval, inside a day window. Each cycle first pre-mixes the nutrient solution through a return loop until EC and pH are in band. It then waters the zones one by one, metered by a flow transmitter, with open-before-close changeover.
- **Fertigation**: ratio control with feedback trim. Dosing is proportional to the measured water flow and corrected by PI loops with an integration zone. Duplicated pH probes are cross-checked, with a fallback if one fails.
- **Climate**: a state machine runs VENT → COOL-START → PRE-WET → COOL → PAD-DRY. The vents follow the larger of a temperature demand and a humidity demand, limited by rain, wind and storm. Pad-and-fan cooling runs only with the vents closed.
- **Protection**, each with a defined fallback:
  - E-stop;
  - pump dry-run, dead-head and pressure limits;
  - crop-protection limits on EC and pH;
  - actuator travel supervision;
  - motor feedback lock-outs;
  - NAMUR NE 43 signal-fault detection.

Every pump, valve and fan is an instance of a standard device block (`FB_Motor`, `FB_Valve`, `FB_Actuator`). The PLC publishes **why** a device is held off, for example *"F-601 blocked: Vents not closed"*. It also counts starts, running minutes, valve cycles and vent reversals for maintenance.

**One simulated clear day** (05:00–19:00, outside air up to 33 °C, default settings):

| Greenhouse max | Cooling | Irrigation | Water | Drain | EC / pH while watering | Alarms |
|---|---|---|---|---|---|---|
| 32.4 °C (limit 35) | 1 VENT → COOL → VENT round trip | 18 cycles, first at 06:30 | 4.4 m³ | 43.8 % | 2.48–2.50 mS/cm / 5.79–5.82 | none |

## Quick start
Requires Python 3.10+. Nothing else is needed at runtime.

```bash
git clone https://github.com/rayangmendrofa/horticulture-farm-plc.git && cd horticulture-farm-plc
python -m farmsim                       # PLC + plant at 20x real time, HMI opens on http://127.0.0.1:8080
python -m farmsim fast --clock 10:30    # start mid-morning (any HH:MM)
python -m farmsim live                  # plant and soft-PLC over separate Modbus TCP links, real time
```
At 20× a day takes 72 minutes. Use the **Field simulation** panel at the bottom of the page for these:
- change the weather (clear, cloudy, rain, storm);
- jump the clock;
- change the speed (1–40×);
- press the E-stop;
- inject one of 47 field faults (wire breaks, pump trips, a jammed vent, a clogged zone, empty stock tanks, and six that raise no alarm) and watch the PLC react;
- press **Start challenge**: the simulator hides a random fault, and you diagnose it from the HMI with one optional field check.

## The HMI
| Page | Shows |
|---|---|
| **Overview** | Mimic of the water system and greenhouse: tank, pump, dosing skid, analysers, zones, vent, shade net, fog, pad and fans. Weather strip and today's counters |
| **Irrigation** | Step chain, zone volume, radiation sum against the start threshold, zone table with flow diagnostics, daily totals, manual control |
| **Fertigation** | EC and pH against their bands, pH A/B deviation, dosing outputs, stock tanks, why dosing is not permitted, 10-minute trend |
| **Climate** | State chain, inside climate and VPD, weather and the limits it imposes, vent positioner, manual control |
| **Trends** | Temperature, humidity, vent and radiation over 2, 8 or 24 h; EC and pH over 10 min |
| **Alarms** | Active and cleared-but-not-reset alarms with class (trip, lock-out, alarm, warning) |
| **Devices & I/O** | Every device's state, interlock reasons and maintenance counters; all I/O points |
| **Settings** | All 27 setpoints with limits, download to the PLC, and the value the PLC actually holds |

A command button is enabled only when the PLC would accept it. Normal states are grey; colour means something is wrong. If the PLC heartbeat stops, the page dims. Trends run on PLC scan time, so they stay correct in fast-forward.

![Trends from 05:30 to 13:00: humidity venting at dawn, vents fully open by 08:40, then closed for pad-and-fan cooling from 11:07; EC and pH holding their setpoints through each irrigation cycle](docs/img/hmi-trends.png)

## Farm with it in the browser
`site/` is a static web page: an original pixel-art greenhouse where you plant crops (7 crops, 12 varieties, each with its own growth speed and needs), harvest them, change the weather, inject faults or take the troubleshooting challenge.
- **Real:** the unmodified `greenhouse.st` runs in the ST interpreter in a web worker (Pyodide), scan by scan, against the plant model, at up to about 25× real time.
- **Recipes:** planting sets the PLC set points from the crops' recipes.
- **Game layer:** crop growth, health and harvest are added for the page, with an accelerated crop clock (one simulated minute of daylight = one growing day).
- **One farm, seen from above:** the game fills the screen with a top-down map of nine plots joined by dirt roads. You start with the homestead and GH-1 and buy the plots next to your land, so the farm grows north, south, east and west. Drag (or pinch, scroll and use the arrow keys) to look around; the Map menu jumps anywhere. Building plays in place: a new bed is tilled, a new greenhouse goes up post by post.
- **Settings in the scene:** click the feed tank, the pump, the roof or the PLC cabinet to open that equipment's panel: live readings, set points, and the diagnosis when something is wrong.
- **Progress (`farmsim/progress.py`):**
  - Harvests sell for coins and count as xp. 13 crops: kangkung, amaranth, pak choi, chili, tomato, long bean, eggplant, bell pepper, cucumber, melon, lettuce, strawberry and shallot.
  - Seasons and calendar: a 28-day farm year in Indonesia's four seasons (dry, the change to wet, wet, the change back). Each morning's weather comes from the season's odds, using the weather model's own afternoon showers and storms, so it can't be set by hand; a three-day forecast and the calendar show what is coming. In-season crops grow 20 % faster. Festivals fall on fixed days: harvest festival, kite day, planting day, village fair and lantern night.
  - Crop tree: kangkung is the root; chili → tomato, cucumber → melon (needs light-sum watering), lettuce → strawberry (need cooling and fogging). A crop opens when its parent has been harvested and the level and any upgrade it needs are there.
  - Upgrade tree: tools are the roots. Multimeter → light-sum watering → harvest robot; ladder → shade net → clear film and pad-and-fan cooling (also needs the wrench) → fogging and the cold room. The tree button shows both trees.
  - You start with a bare greenhouse and two beds, and build up to four beds per greenhouse and three greenhouses.
  - Each new greenhouse runs its own copy of the same `greenhouse.st`: scaling out with no change to the program.
  - Upgrades: light-sum watering, shade net, pad-and-fan cooling and fogging are PLC functions that are always in the program. Until the hardware is bought, their set points are parked where they never act. Clear cover film, a harvest robot and a cold room are game boosts.
  - Items: compost tea, grow lamps, a bee hive and market day give short boosts.
  - Problems: now and then a fault appears in one greenhouse, visible in the field (a tripped pump, a puddle, a dry pad, a cut sensor cable) or, later, only in the numbers. Diagnose it on the equipment's panel. Big builds hit a roadblock first: a planted fault you must diagnose before the build goes through.
  - Repairs: a correct diagnosis finds the fault, but it stays broken until it is repaired with the right tools (bought once: pipe wrench, multimeter, ladder) and parts (used up: pipe kit, dripper kit, fertilizer, acid, calibration kit, sensor cable), or until you hire the technician. Builds and upgrades need tools and parts too.
  - Market: boosts, tools and parts, and cosmetics (the guide's outfit, greenhouse paint, the path, and decorations: a scarecrow, a guard dog, a windmill, a fountain, ducks on the pond, festival bunting, flags, flowers and night lanterns).
  - Dynamic days: market news (one crop sells high, one is cheap), buyers' trucks wanting crops, eggs or milk, a travelling merchant with a discounted cosmetic, drought days in the dry season (the well refills slowly, which the PLC sees in the tank level), floods when the wet season storms (muddy pens), pests on the beds, birds at ripe fruit unless the scarecrow is out, and monitor lizards raiding the coop at night unless the guard dog is out.
  - Animals (`farmsim/ranch.py`): a chicken coop and a pig sty, a cow barn, a sheep meadow, a fish pond and a mango grove, each on its own plot. Animals need feed, a clean pen and a vet kit when they fall sick (trees need fertilizer, weeding and neem oil); fed, clean, healthy animals give eggs, truffles, milk, wool, catfish or mangoes, and heat (the weather model's outside air) halves it. Manure becomes compost tea for the crops. What the animals make goes into a basket to sell at the market (prices double at the village fair) or to deliver to a buyer.
  - There are 34 achievements. Progress is saved in the visitor's browser.
- **Phones and install:** the page is a full-screen app with a bottom menu bar (farm book, market, map, trees, more) and panels as bottom sheets on phones. It is installable (web app manifest and a service worker), and after the first visit it plays offline; the page explains how to add it to the home screen on Android, iPhone and desktop.
- **Look:** a dithered sky with sunrise and sunset, parallax hills and palms, clouds lit from above, night lighting with lanterns, grow lamps and fireflies, lightning, rain splashes, swaying grass and crops, dripping lines, glass glints, shadows that follow the sun, and harvest bursts.
- **Guide:** the farmer from the GelasTinta character pack walks a new visitor through the first harvest and reacts to alarms, roadblocks and achievements.

```bash
python tools/build_site.py                 # copies farmsim/*.py and plc/greenhouse.st into site/py/
python -m http.server 8000 --directory site    # then open http://localhost:8000
```
To publish, upload the whole `site/` folder (with `site/py/`) to any static host.

## Run the tests
```bash
pip install -e ".[dev]"
pytest -v                               # automated FAT, about 3 min
pytest -v --runslow                     # plus one full simulated day, about 10 min more
FARMSIM_STRICT=1 pytest -v              # the same FAT on the strict VM (run-time IEC type checks)
python tools/check_openplc_compile.py   # STruC++ compile check (FAT OPL-01)
python tools/simulate_day.py            # hourly summary of a simulated day
```
CI does three things:
- runs the FAT on Ubuntu and Windows with Python 3.10 and 3.12;
- runs it again on the strict VM, together with the full day;
- compiles the program with STruC++.

## Architecture
```
 ┌────────────────┐  Modbus TCP   ┌───────────────────────────┐  Modbus TCP    ┌──────────┐
 │ Virtual plant  │◄─────────────►│ PLC: greenhouse.st        │◄──────────────►│ Web HMI  │
 │ remote I/O     │   :5020       │ soft-PLC  ─or─  OpenPLC   │ :5502 / :502   │ :8080    │
 │ + I/O clock    │               │ %IX/%IW100… %QX/%QW100…   │ %MW0–139       │          │
 └────────────────┘               └───────────────────────────┘                └──────────┘
```
The soft-PLC runs the **same** `.st` file that OpenPLC compiles, with OpenPLC's Modbus address map. The plant and HMI therefore work unchanged against a real OpenPLC runtime:

```bash
python -m farmsim hmi --plc <ip>:502 --plant none
```

**On OpenPLC Runtime v4** (Docker on WSL2), the program has passed FAT part B, 7/7. The tests drive the runtime only through its Modbus server, with the plant as its remote I/O:
- **E-stop:** field outputs off 98 ms after the input opened.
- **Plant loss:** a lost plant link trips the PLC in 0.06 s.
- **Irrigation:** a full cycle with EC and pH in band while watering.
- **Vent:** positioned to within 0.4 %.

[docs/openplc.md](docs/openplc.md) has the build and upload route and the results:
- `tools/make_openplc_project.py` generates the Editor project;
- `tools/openplc_runtime.ps1` uploads it (you type the login);
- `tools/fat_openplc.py` runs the tests.

In fast-forward the PLC VM and the plant advance together in virtual time (50 ms scans). Every timer, PI loop and timeout therefore behaves exactly as at 1×.

## Repository
| Path | Contents |
|---|---|
| [`plc/greenhouse.st`](plc/greenhouse.st) | **The PLC program**: `FB_AnalogIn`, `FB_PIControl`, `FB_Motor`, `FB_Valve`, `FB_Actuator`, `PROGRAM Greenhouse`, task configuration |
| `farmsim/plant.py`, `weather.py` | Process model: weather day cycle, greenhouse heat/vapour/CO₂ balance, crop transpiration, pump and dripper hydraulics, carbonate pH chemistry with mixing and dead time, actuators, fault injection |
| `farmsim/plant_server.py` | The plant as a Modbus TCP remote-I/O device, with a 1 s output watchdog |
| `farmsim/softplc.py` | OpenPLC-compatible runtime (50 ms task, Modbus server and remote-I/O master) and the fast-forward runner |
| `farmsim/hmi.py`, `farmsim/web/` | Web HMI: Modbus client, JSON API, single-page operator UI, troubleshooting trainer |
| `farmsim/faults.py` | Fault knowledge base (48 faults): drives the trainer and `docs/TROUBLESHOOTING.md` |
| `farmsim/tags.py` | The PLC ↔ HMI register map, single source of truth |
| `farmsim/stvm.py`, `modbus.py` | IEC 61131-3 Structured Text interpreter (strict and lean modes), and Modbus TCP server and client (standard library) |
| `farmsim/bench.py`, `tests/` | Test bench and the automated FAT |
| `tools/` | STruC++ compile check, OpenPLC Editor project generator, upload script, FAT part B runner, troubleshooting-guide generator, day simulation, dosing-loop tuning sweep |
| `tools/drawings/` | Electrical drawing generator: data model (`gh1_data.py`), sheets, terminal plans, parts list, I/O checkout |

## Documentation
| Document | For |
|---|---|
| [Technical report](docs/REPORT.md) | Design, verification, results, limitations and roadmap, in one read |
| [Scope](docs/SCOPE.md) | What was agreed, and what is out of scope |
| [PRD](docs/PRD.md) | Requirements, each traced to an automated test |
| [FDS](docs/FDS.md) | I/O list, sequences, control loops, cause & effect, alarms, register map, HMI |
| [OpenPLC](docs/openplc.md) | Running on OpenPLC Runtime v4: build, upload, Modbus configuration, FAT part B results |
| [Electrical drawings](docs/drawings/README.md) | 15 sheets: power, feeders, safety circuit, I/O, terminal plans, panel layout, parts list, network ([PDF](docs/drawings/GH1-electrical.pdf)) |
| [I/O checkout](docs/IO_CHECKOUT.md) | Loop-check sheet for every I/O point |
| [Commissioning](docs/COMMISSIONING.md) | Dead checks → power-up → safety → I/O → devices → hydraulics → interlocks → tuning → climate → SAT |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Fault-finding method, alarm reference, 48-fault reference, preventive maintenance |
| [Credits](CREDITS.md) | Software, standards and references this project builds on |

## Licence
[MIT](LICENSE). Third-party software and references are listed in [CREDITS.md](CREDITS.md).

## Safety note
This is an engineering demonstration. The PLC's E-stop handling is a monitoring layer only. Real equipment needs a hardwired, certified safety circuit and a risk assessment. Modbus TCP has no authentication, so keep it on an isolated network.
