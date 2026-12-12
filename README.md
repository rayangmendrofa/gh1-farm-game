# GH-1 Tropical Greenhouse — PLC control system

[![tests](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

A PLC project for a 1 000 m² tropical lowland greenhouse:
- **drip irrigation** in four zones;
- **fertigation**: inline A/B nutrient and acid dosing on EC and pH;
- **climate control**: roof vents, shade net, fogging, and pad-and-fan cooling with weather overrides.

The program is **IEC 61131-3 Structured Text** for **OpenPLC v4**, integrated over **Modbus TCP**. A virtual plant replaces the hardware, so the whole system runs and is tested on a laptop. The plant models the weather, greenhouse air, crop, hydraulics and water chemistry. An **ISA-101 style web HMI** shows it running. **154 automated tests** cover the project: 135 check every functional, safety, diagnostic and HMI requirement, the field faults, the generated documents and the browser demo, and 19 more test the Structured Text interpreter. The program also runs on **OpenPLC Runtime v4**, where FAT part B passes 7/7.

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
Hulayo is an invented island inspired by Nias, North Sumatra. Its places, customs, festivals and legends are fictional. Everyday island words are Li Niha.

`site/` is a static web page: an original pixel-art greenhouse where you plant crops (7 crops, 12 varieties, each with its own growth speed and needs), harvest them, change the weather, inject faults or take the troubleshooting challenge.
- **Real:** the unmodified `greenhouse.st` runs in the ST interpreter in a web worker (Pyodide), scan by scan, against the plant model, at up to about 25× real time.
- **Recipes:** planting sets the PLC set points from the crops' recipes.
- **Game layer:** crop growth, health and harvest are added for the page, with an accelerated crop clock (one simulated minute of daylight = one growing day).
- **One farm, seen from above:** the game fills the screen with a top-down map of nine plots joined by dirt roads. You start with the homestead and GH-1 and buy the plots next to your land, so the farm grows north, south, east and west. Drag (or pinch and scroll) to look around; the Map menu jumps anywhere. Building plays in place: a new bed is tilled, a new greenhouse goes up post by post.
- **Play the farmer:** you walk the GelasTinta farmer round the farm (WASD or the arrow keys, Shift to run; a thumb stick on phones; or click or tap where to go, and the farmer finds a way round buildings, fences and water). Walk up to a thing and press E (or the action button) to use it by hand: harvest, plant the picked seed, water a dry bed with the can, spray pests, fill feeders, collect eggs and milk, pet the animals once a day (+10 health), muck out, net the catfish, pick mangoes, refill the stock jugs, deliver orders, and sleep at the farmhouse door at night.
- **The PLC on site:** open the PLC cabinet to press START, STOP, RESET and Abort, switch irrigation to MAN and drive the pump and valves yourself (the PLC still enforces every interlock), watch the digital inputs and outputs, and read the lines of `greenhouse.st` that are running in the current step. With the multimeter, the tank, jugs, pump, valves, beds and sensors show what is really there next to what the PLC reads; during a fault these field notes go into the diagnosis, and a fault you have found is repaired on the spot with the wrench.
- **Story:** you came from Jakarta to sell your late grandfather's farm, and found his notebook instead. Its last page: a farm that runs itself, kept by good people, so the family can come home to rest. The *Story* window keeps your place: each page of the notebook is a chapter with a goal (first harvests and a friend in the village, light-sum watering, new land, friendships, the harvest robot and a second greenhouse, and three people who promise to keep the farm), and finishing one plays a scene and brings a letter from Nenek Aminah in Gawalo. The last chapter asks for a farm that runs itself and the car; then you choose when to drive to Toyawa airport, which plays the ending. The farm runs on afterwards: keep playing, and Pak Halawa sends a report every week. Every villager also has a story of their own in four parts, at 2, 5, 8 and 10 hearts: a gold *!* over their head means they're ready, and each part asks for something (coins, parts, basket goods, a crop grown or an upgrade built) and gives coins, items and keepsakes back. Six people join the coast for it: Pak Ndruru the postman, Pendeta Lase at the church, Pak Imam Zalukhu at the harbour mosque, Bu Guru Ernita at the school, dr. Rina at the clinic, and Pak Budi from a city resort company, who wants your land. Pak Jeremi, on the hill farm, is a retired radio DJ from Medan who adores Si Gajah, the oversized secondhand tractor that fits nowhere on his land.
- **Neighbours:** Bu Sari, Pak Darto and Mbak Yuni drop by the yard most mornings. Walk up to chat once a day, give them a present from the basket (each has favourites) and help with their requests (a harvest or basket items, by a day) for coins. Every 3 points is a heart, and at 2, 5 and 8 hearts each one builds something on the homestead, from a bamboo bench and bee boxes to a rice barn and a weather mast, and brings a present of parts or coins.
- **The village:** walk east off the farm road (or take the bus) into a stretch of Hulayo's north coast: the sea to the north and west, Talewu harbour in its bay, Molaö with its Löwatö (the promise stack), old name-stones and market, and the rice paddies at Fanuwö. Eleven people live there or nearby, each with a favourite spot: the village elder, an old couple with their visiting grandkids, a fisherman and his son, a ranching family, a city merchant and a market trader, three farmers (Bu Sari, Pak Darto and Pak Jeremi, a loud retired DJ with a tractor far too big for his lanes), Yuni the electrician and Pak Halawa the bus driver. Talk, give presents and do something together once a day, each a small mini-game of its own (plant rice, go fishing, help with the milking, fly a kite, ride the post round, sing in the choir, mend nets, answer logic gates in class, weigh babies at the posyandu, pour kopi); at 3 and 6 hearts the villagers give you something special. The shops, workshop, ranch, bus stops and landmarks all work, and the Map window shows the whole coast.
- **Indoors:** walk through any door. Your farmhouse is yours to furnish: move, buy and put away about 50 pieces (beds, a mosquito-net bed, sofas, a kitchen counter, a fridge, a water dispenser, a TV, a cat, a songbird, an aquarium, a sewing machine, rugs, family photos, clocks and windows), and pick the walls and floor; the house grows with your level. Sleep in your own bed, cook at the stove, water the plants and play the guitar. Every neighbour's house has its own room (the elder's carved omo hada, Ama Dodo's nets and cool box, Pak Jeremi's never-lit fireplace) where the family is at home at night and in the rain. Pasar Molaö's hall has its stall-holders; Toko Hendra, Bengkel Yuni and the Zebua barn have counters, racks, benches and cows; and everything in a room does something plausible (sit down, switch on the radio, pet the cow, pound rice, ring the gong). Rooms are lived in: gas tanks and galon water by the kitchen, shoes by the door, brooms, buckets, laundry and school bags, worn floors, straw in the barn and oil in the workshop, a gecko on the wall, ceiling fans and dust in the sunbeams. Windows show the real sky and the rain, and the clocks keep the game's time.
- **More village:** Gereja Molaö (the church), SD Molaö (the school) and its football pitch, Warung Kopi, the Puskesmas clinic, Masjid Talewu by the harbour (with its bedug drum, mihrab and Friday prayers), Taman Molaö (the park, with a monument of a kid hopping off a stone stack, a fountain, swings, a slide, a banyan and a bakso cart), seven more houses, Pak Jeremi's greenhouse and Bu Sari's rice barn, all of which you can enter. The neighbours' fields and paddies grow through the season like yours, and Bu Sari's ducks weed the rice. The river has reeds, lily pads and a current; the tar roads have kerbs, centre lines and zebra crossings; the bus keeps to its lane. The Map shows your own farm on the coast, drawn like the village, in its forest clearing east of Molaö.
- **Animals and fish:** cows (Bali cattle and black-and-white), the island's black pigs and pink ones, sheep and kampung hens with a rooster are drawn from parts: they step in a real gait, lower their heads to graze, chew the cud, swish their tails, flick their ears, blink, lie down to rest and sleep, flock, turn to watch you, and pigs come out of the wallow muddy. Hens peck, scratch and dust-bathe. The pond's carp and tilapia school, dart and rise, crowd the feeder at feeding time, and share the pond with lily pads and a dragonfly.
- **The main road:** the lane at the end of your front path is a tarmac road with passing motorbikes, an angkot and a banana pickup. West it leads to Molaö, east to Gawalo.
- **Full-window menus:** the farm book, market, trees, map, neighbours, calendar, orders and more open over the whole screen as picture cards, with tabs to jump between them.
- **Settings in the scene:** the feed tank, the pump, the roof and the cabinet also open that equipment's panel: live readings, set points, and the diagnosis when something is wrong.
- **Progress (`farmsim/progress.py`):**
  - Harvests sell for coins and count as xp. 35 crops: kangkung, amaranth, pak choi, chili, tomato, long bean, eggplant, bell pepper, cucumber, melon, lettuce, strawberry and shallot, plus long crops that take weeks and pay more per day: rice (aerobic, on drip lines), sweet corn, ginger, cassava and sugarcane, and a sixth row of the crop tree: sweet potato, okra, bitter gourd, watermelon, pineapple, pumpkin and patchouli (the island's essential-oil crop), and a seventh and eighth row: lemongrass, torch ginger, papaya, dragon fruit, banana, coffee, cocoa, durian, vanilla and Hulayo red rice.
  - Seasons and calendar: a 28-day farm year in Indonesia's four seasons (dry, the change to wet, wet, the change back). Each morning's weather comes from the season's odds, using the weather model's own afternoon showers and storms, so it can't be set by hand; a three-day forecast and the calendar show what is coming. In-season crops grow 20 % faster. Festivals fall on fixed days: Hari Sowaya (full-basket day), Hari Ulayang (kite day), Hari Sowuli (planting day), Pekan Talewu (the harbour fair) and Malam Sinaru (lamp night).
  - Crop tree: kangkung is the root; chili → tomato, cucumber → melon (needs light-sum watering), lettuce → strawberry (need cooling and fogging). A crop opens when its parent has been harvested and the level and any upgrade it needs are there.
  - Upgrade tree: tools are the roots. Multimeter → light-sum watering → harvest robot; ladder → shade net → clear film and pad-and-fan cooling (also needs the wrench) → fogging and the cold room. The tree button shows both trees.
  - You start with a bare greenhouse and two beds, and build up to four beds per greenhouse and three greenhouses.
  - Each new greenhouse runs its own copy of the same `greenhouse.st`: scaling out with no change to the program.
  - Upgrades: light-sum watering, shade net, pad-and-fan cooling and fogging are PLC functions that are always in the program. Until the hardware is bought, their set points are parked where they never act. Clear cover film, a harvest robot and a cold room are game boosts.
  - Items: compost tea, grow lamps, a bee hive and market day give short boosts.
  - Problems: now and then a fault appears in one greenhouse, visible in the field (a tripped pump, a puddle, a dry pad, a cut sensor cable) or, later, only in the numbers. Diagnose it on the equipment's panel. Big builds hit a roadblock first: a planted fault you must diagnose before the build goes through.
  - Repairs: a correct diagnosis finds the fault, but it stays broken until it is repaired with the right tools (bought once: pipe wrench, multimeter, ladder) and parts (used up: pipe kit, dripper kit, fertilizer, acid, calibration kit, sensor cable), or until you hire the technician. Each repair is a short mini-game that suits the job (`site/games.js`): patch a leak in time with the pressure gauge, unclog drippers before the plants wilt, probe and reset a motor overload in the safe order, splice a sensor cable colour to colour, calibrate a sensor against the reference meter, mix stock to strength without overshooting, and work a stuck vent or valve free. Winning repairs it (the parts are used only then); a clean, quick fix earns bonus xp; all seven can be practised from the PLC cabinet. Builds and upgrades need tools and parts too.
  - Market: boosts, tools and parts, and cosmetics (the guide's outfit, greenhouse paint, the path, and decorations: a scarecrow, a guard dog, a windmill, a fountain, ducks on the pond, festival bunting, flags, flowers and night lanterns).
  - Dynamic days: market news (one crop sells high, one is cheap), buyers' trucks wanting crops, eggs or milk, a travelling merchant with a discounted cosmetic, drought days in the dry season (the well refills slowly, which the PLC sees in the tank level), floods when the wet season storms (muddy pens), pests on the beds, birds at ripe fruit unless the scarecrow is out, and monitor lizards raiding the coop at night unless the guard dog is out.
  - Animals (`farmsim/ranch.py`): a chicken coop and a pig sty, a cow barn, a sheep meadow, a fish pond and a mango grove, each on its own plot. Animals need feed, a clean pen and a vet kit when they fall sick (trees need fertilizer, weeding and neem oil); fed, clean, healthy animals give eggs, truffles, milk, wool, catfish or mangoes, and heat (the weather model's outside air) halves it. Manure becomes compost tea for the crops. What the animals make goes into a basket to sell at the market (prices double at Pekan Talewu, the harbour fair) or to deliver to a buyer.
  - Ten levels, and the farmhouse grows with each: a bamboo hut, a hut with a porch, a wooden house, a limasan house, a brick house, a kitchen wing, a second storey, a pendopo for guests, an estate with solar panels and a garage, and at level 10 a grand joglo homestead. Every level from 2 to 10 also brings a cosmetic as a gift.
  - There are 57 achievements. Progress is saved in the visitor's browser.
- **Phones and install:** the page is a full-screen app with a bottom menu bar (farm book, market, map, trees, more) and panels as bottom sheets on phones. Held sideways, the menu moves to a rail down the right edge and the farm gets the full height; phones play in landscape only: held upright they show a turn-sideways screen (on Android a button goes full screen and locks it sideways), while tablets may choose to stay upright. On phones the speech box is a card in the middle of the screen, just above the farmer, and notices stack under it; tap either to go on or close it. The sliding strips (seeds, menu tabs) scroll by drag or mouse wheel, fade at the edges that hide more, and every scrollbar is in the game's colours. It is installable (web app manifest and a service worker), and after the first visit it plays offline; the page explains how to add it to the home screen on Android, iPhone and desktop.
- **Seed packets:** each bed you plant uses a packet bought in the market's Seeds tab. Seed prices move each day: dear when the crop is in demand, cheap in a glut. Five heirloom crops (red rice, coffee, cocoa, vanilla and durian) open only through villagers' stories, and their seed costs half as much again unless you're Koh Hendra's partner. Old saves get three packets of every open crop. Also new: a sprinkler line, seed coating, a drying rack for coffee, cocoa and vanilla, and new outfits, paints and garden decor.
- **Machines and hired hands** (`farmsim/machines.py`): early on you do every chore by hand. The Farm book's *Machines and hands* page sells a machine for each chore: a pest boom sprayer, float valves on the stock tanks, an auto-seeder, auto-feeders, an egg belt and milking machine, a manure scraper, a mushroom harvest trolley and a pickup truck that sells the basket every evening. Machines use supplies from the shed and say when they run out. Once their stories end in a promise, Mbak Yuni (technician), Ita (ranch hand) and Pak Halawa (farm manager) can be hired for a daily wage: Yuni finds and fixes faults, Ita runs the pens, and Pak Halawa restocks the shed and sells the harvest. When every area runs by itself the farm is *hands off*.
- **The empang and the petting zoo** (`farmsim/endeavours.py`): after Ama Dodo's story, enlarge the fish pond with a jetty (fish from it yourself once a day in the catfish mini-game), then open a fishing hut where anglers pay every morning. A petting zoo at the cow barn draws paying visitors, and Bu Guru Ernita's class on a school trip once a season. Visitor numbers follow the season, the weather, weekends, festivals and how clean the pond or barn is; Pak Budi pays half once he's your partner.
- **Vehicles and Gawalo** (`farmsim/vehicles.py`): a motorbike (after Pak Halawa's riding lessons) triples your speed outdoors; the car opens day trips to Gawalo from the Farm book or the east signpost: Nenek once a season, the big market (25 % more for the whole basket, once a day) and the seed wholesaler (packs of 10 at 30 % off). The children, Ina Yasokhi and Ita have their own things to say.
- **Cheats:** the More menu has a cheat box. The cheats are named after island dishes; finding them is up to you. A farm that has used one is marked as such in its save.
- **Mushrooms** (`farmsim/mushroom.py`): from level 2, a *kumbung* (a bamboo mushroom house with a thick thatch) in the top corner of the homestead. Buy baglogs of oyster, wood ear, straw mushroom (after a rice harvest), shiitake (needs the evaporative cooler) or lion's mane. Each bag runs a spawn run, then fruits in flushes with a rest between, and then it is spent. The air inside follows the weather outside: misting raises the humidity (and cools a little), and pins only grow above each species' humidity. Stale air grows leggy, lighter mushrooms, and a dirty or soaking house lets green mould in, which spreads along the rack. Ready mushrooms drop spores, then rot, if you don't pick them. Spent bags go on the compost (four make a sack of fertilizer). Upgrades: two more racks, a humidistat that mists by itself, a fresh-air fan and an evaporative cooler.
- **Screens:** two illustrated 320×180 scenes, the GH-1 farm and Molaö village, painted in code and alive (smoke, hens, the bus on its round, a kid hopping off the Löwatö step, boats and surf). They follow the game's clock and rain: dawn, day, dusk with lit windows, night with grow lights and a lighthouse beam. The boot screen shows them with a progress bar that follows the real boot steps and a farming tip; walking between the farm and the village shows the place you're walking into; level-ups, new seasons, festivals and each new day get a short title card.
- **The seed bar** holds 8 boxes (keys 1–8); **All ▸** opens a window with every seed, item and the basket, and whatever you pick there goes on the bar.
- **The forest** is mixed species seen from above (broadleaf, evergreen, flowering trees, palms) on a ragged verge, and both maps carry on past their edges, so no window size finds a border.
- **Talking:** every conversation plays in the speech box with the speaker's own portrait, drawn on the same grid and in the same style as the GelasTinta farmer's (their own hat, scarf, hair and details, and a face for each mood; they blink, and their mouth moves as the words type out); *Chat* opens their window for presents, favours and outings, and for three things to ask about (*About you*, *Village news* and *Farm advice*, three answers each, with a face to match); a neighbour's household (Ina Yasokhi and the grandkids, Little Dodo, Ita) appears beside them. Signs and labels in the world are drawn in a pixel font, so they stay sharp at every zoom. The box tidies itself: a neighbour's line closes when you walk away, and a farm alert (an alarm, a fault, bugs, sick animals, mould, heat or thirst) closes once it's sorted. At the homestead a stone path runs from the door to the road, a lane comes in from the west road to the truck's bay, and the kitchen garden has a picket fence.
- **Look and sound:** every building, prop and pen gets the same finish as the GelasTinta farmer (a 1-pixel dark outline, a lit top-left edge and a shaded bottom-right), and the village is scattered with coconut palms, bushes, flowers and rocks. The village lives on its own clock: the orange bus keeps a timetable between its stops (and honks as it passes), ojek motorbikes run the coast road, villagers walk the lanes (fewer at dusk, under umbrellas in the rain), everyone heads indoors when it rains, sails tack along the coast, surf runs up the beach harder in the wind, palms sway with the wind, kitchens smoke at mealtimes, and there are butterflies and dragonflies by day and fireflies by the river at night; a cached, textured ground (grass, dirt roads, a shaded forest ring) keeps zoomed-out views fast; shingled roofs, rippling pond water, five-tone trees and 16-bit icons (8-bit art scaled with Scale2x, then shaded and outlined); cloud shadows that drift with the day's wind and change shape; animals that walk, eat at the feeder, graze, rest, wallow, beg when the feeder is empty and sleep in the shelter at night; sounds made in the browser (no audio files): clicks, coins, harvests, building, alarms, thunder, rain and wind, birds by day, crickets at night, and the animals' calls, with a mute button.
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
