# GH-1 Farm: player guide

This guide is for people who want to **play** GH-1 Farm. It explains the screen, the controls, the menus and the main things to do. It does not give away the story.

- **Play now:** <https://gelastinta.com/projects/gh1-greenhouse/play/>
- **How the game is built:** see [ARCHITECTURE.md](ARCHITECTURE.md).
- **The greenhouse design the game is based on:** [FDS.md](FDS.md) and [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Contents

1. [What the game is](#what-the-game-is)
2. [Starting the game](#starting-the-game)
3. [Controls](#controls)
4. [The screen](#the-screen)
5. [Menus](#menus)
6. [Planting and harvesting](#planting-and-harvesting)
7. [The greenhouse and its PLC cabinet](#the-greenhouse-and-its-plc-cabinet)
8. [When something breaks](#when-something-breaks)
9. [Seasons, weather and days](#seasons-weather-and-days)
10. [Animals, mushrooms and the shed](#animals-mushrooms-and-the-shed)
11. [Story and neighbours](#story-and-neighbours)
12. [Money, xp and levels](#money-xp-and-levels)
13. [Settings: language, sound and music](#settings-language-sound-and-music)
14. [Saving](#saving)
15. [Phones, tablets and foldables](#phones-tablets-and-foldables)
16. [Installing it as an app](#installing-it-as-an-app)
17. [Tips](#tips)

---

## What the game is

GH-1 Farm is a pixel-art farming game that runs in your web browser. You inherit a farm on Hulayo, a made-up tropical island. You grow crops, keep animals, make friends in the village and slowly turn the place into a farm that runs itself.

The farm's heart is **GH-1**, a greenhouse. Its watering, feeding and climate are run by a **real PLC program**: `plc/greenhouse.st`, written in IEC 61131-3 Structured Text. That same file is the control program of a real-world greenhouse design. In the game it runs unchanged, scan by scan, inside your browser, against a physics model of the greenhouse. You can open the PLC cabinet and watch the lines of code it is running.

The game's **More → About** window sums it up:

| | |
|---|---|
| **Real** | The PLC program runs unmodified in an IEC 61131-3 interpreter, one copy for each greenhouse. |
| **Model** | The weather, air, crop water use, pump and drippers, and nutrient and pH chemistry are a physics model. The PLC only sees it through its sensors. |
| **Upgrades** | Shade net, pad-and-fan cooling, fogging and light-sum watering are functions the PLC always has. Until you buy the hardware, their set points are "parked" where they never act. |
| **Game** | Crops, animals, land, coins, levels, items, problems and achievements are added for the game, on a fast clock. |

## Starting the game

1. Open the game page. The first visit downloads about 10 MB (Python in the browser, the PLC program and the plant model). After that it is cached and works offline.
2. While it loads, the boot screen shows a progress bar and a farming tip. On your **first** visit you can also pick a language there.
3. A short opening plays, then you are on the farm. The farmer (your guide) walks you through your first harvest.

You start small: the homestead, GH-1 with **two beds**, a wrench and a multimeter, a few spare parts, and **three packets of kangkung seed** (kangkung is a fast leafy crop, the first one in the crop tree).

If you ever want the tour again, use **More → Show me around**.

## Controls

### Keyboard and mouse

| Action | Keys / mouse |
|---|---|
| Walk | `W` `A` `S` `D` or the arrow keys |
| Run | Hold `Shift` while walking |
| Use the thing in front of you | `E` or `Space` |
| Walk to a place and use it | Click it. The farmer finds a way round buildings, fences and water. |
| Pick a seed or item from the bar | `1` to `8` |
| Look around the map | Scroll with the mouse wheel or touchpad, or drag the map |
| Zoom | `Ctrl` + mouse wheel, or `+` / `-` while the farm has focus. Also **More → Zoom in / Zoom out** and the buttons in the **Map** window. |
| Close the top window | `Escape` |
| Go on in a story scene or title card | `Space` or `Enter` |

When you stand next to something useful, a label with an `E` key appears above the farmer, telling you what `E` will do (for example *Harvest*, *Water by hand*, *Open the PLC cabinet*).

### Touch (phones and tablets)

On a touch screen a thumb pad appears:

| Control | What it does |
|---|---|
| **Stick** (left side) | Push to walk. Push all the way to the edge to run. You can also put your thumb down on the left part of the farm and the stick comes to it. |
| **USE** button (right side) | Does the action shown in its label, like `E` on a keyboard. |
| **Tap the farm** | Walk there, and use what you tapped. |
| **Drag** | Look around. |
| **Pinch** | Zoom in and out. |
| **Hotbar** | Tap a box to pick that seed or item. |
| **Back button** (Android) | Closes the top window. |

If you plug a mouse into a tablet, or touch the screen of a laptop, the controls switch over by themselves.

## The screen

### Top bar (HUD)

From left to right:

| Item | Meaning |
|---|---|
| Clock | The farm's time of day. |
| **YEAR · DAY** | The date in the farm year. |
| Coins | Your money. |
| **LV** and bar | Your level and progress to the next one. |
| Boost chips | Boosts that are running, with the hours left. |
| Calendar chip | Today's weather, the season and its day, and a ★ on a festival. Tap it for the calendar. |
| Speed buttons | Pause, 1× real time, 5×, 20×, and **Max** (as fast as your device can). The moon button skips to the next morning. On all but the widest screens a single quick-speed button takes their place and cycles pause → 20× → max. |
| Sound | Turns all sound on or off. |
| ⟲ | On some phones: play full screen in landscape. |

Under it is a row of **place buttons**: Map, Home, GH-1 (and later GH-2, GH-3), and your pens (Coop, Barn, Meadow, Pond, Grove). A red dot means something needs attention there; a green dot means something is ready to collect or harvest. Next to them are today's news chips: the forecast, a crop that **sells high** (▲) or is **cheap** (▼) today, and the buyer's order.

A small line also shows your total kg harvested, harvests, crops lost and how fast the simulation is running.

### Goals box

A small box on the left lists your current goals: the notebook page you are on and how much of it is done, villagers whose story is ready, a village project you can fund, the buyer's order and a neighbour's request. Tap a row to open the right window. Tap the box's header to fold it away.

### Bottom of the screen

- **Speech box:** the farmer and other characters talk here, with their portrait. Buttons: **Next ▸**, **Hide**, and **Chat ▸** when a villager is next to you.
- **Seed info:** when a seed is picked, its price, packets left, comfort range and the varieties you can choose.
- **Hotbar:** eight boxes for seeds and items. **All ▸** opens a window with every seed, every item and the basket; whatever you pick there goes on the bar.
- **Menu bar (dock):** Farm, Story, Market, Map, Trees, More.

## Menus

The six dock buttons open full-window menus. Inside a menu, a strip of tabs at the top lets you jump to the other menus (also Neighbours, Mushrooms, Calendar, Orders and the Village bus).

| Menu | What's inside |
|---|---|
| **Farm** (Farm book) | Your level and farmhouse, the "farmhouse road" of all ten house stages, **Upgrades**, **Machines and hands**, the fish-pond and petting-zoo ventures, **Vehicles**, **Expand** (new beds and greenhouses), **Achievements**, and the **New farm** button. |
| **Story** | Tabs: **Notebook** (your grandfather's notebook, one chapter at a time), **People** (each villager's own story), **Village** (village projects you can fund), **Margins**, **Keepsakes** and **Letters**. |
| **Market** | Tabs: **Seeds**, **Sell** (the basket), **Boosts**, **Tools & parts**, **Ranch** (feed, medicine, timber), **Cosmetics** (farmer outfit, greenhouse paint, path, decorations). |
| **Map** | The nine plots of your farm. Owned plots, plots for sale (with price and level) and plots out of reach. Tap one to buy it or jump there. A map of the coast is below. |
| **Trees** | The **Crop tree** (harvest a crop to open the ones below it) and the **Upgrade tree** (tools are the roots). Click a node to buy or build it. |
| **More** | Language, game speed and *Next morning*, calendar, trees, orders, show/hide the farmer, random problems on/off, install app, About, zoom, sound, music volume, *Show me around*, and *New farm*. |

Debug cheats exist for testing and are intentionally undocumented.

## Planting and harvesting

1. **Buy seed.** Market → Seeds. One packet plants one bed. Seed prices move each day: dear when a crop is in demand, cheap in a glut.
2. **Pick the seed** on the hotbar (keys `1`-`8`, or tap). The seed info line shows its varieties; pick one (each has its own days to harvest and kg per m²).
3. **Plant.** Walk to an empty bed and press `E` / USE, or click the bed and choose *Plant … here*.
4. **Wait.** The PLC waters and feeds the beds by itself. Click a bed to see its growth, health, stress and the temperature and EC it likes.
5. **Harvest** when the bed is ripe: `E` on the bed, or the **Harvest** button in its window. Crops sell for coins right away.

Things that can go wrong in a bed:

| Problem | What to do |
|---|---|
| **Dry bed** | Walk up and *Water by hand* with the can, or look at why the PLC is not watering. |
| **Pests** | *Spray neem oil* (buy it in Market → Tools & parts). |
| **Dead crop** | Health ran out. *Clear the dead crop* and try a crop that suits the greenhouse better. |

Crop tips:

- **One feed line serves all four beds** of a greenhouse, so planting sets the mean of the crops' needs. Beds with similar crops do better.
- **In-season crops grow faster.** The calendar lists them.
- Some crops need an upgrade before they open (for example cooling or fogging). The Trees window shows what each one needs.
- Five **heirloom** crops (marked ✦) open only through villagers' stories.

## The greenhouse and its PLC cabinet

GH-1 is a real control system in miniature. Walk up to its parts and press `E`, or click them, to open their panels:

| Part | Panel shows | You can change |
|---|---|---|
| **Feed tank** | EC and pH now and set, tank level, dosing outputs A, B and acid | EC and pH set points, or apply the **Crop recipe** |
| **Pump P-201** | Irrigation step, bed, flow, pressure, light since the last watering, cycles and water today | *Irrigate now*, Stop, Start; how much sunlight before watering, and the longest gap between waterings |
| **Climate (roof)** | Air inside and outside, roof vent, fans, shade net, climate mode | Vent, pad-and-fan, humidity, shade-net and fog set points |
| **Bed** | Crop, growth, health, last water | Shot size for that bed |
| **Stock jugs** | | *Refill* jug A, jug B or the acid jug (needs fertilizer or acid) |

A set point for hardware you have not bought shows as *not installed*, with the upgrade that unlocks it.

### The PLC cabinet

Walk to the cabinet and choose **Open the PLC cabinet**. Inside:

- **Pushbuttons:** START, STOP, RESET, Abort and *Irrigate now*.
- **Irrigation mode:** AUTO or **MAN**. In MAN you switch the refill valve, pump, return valve and bed valves yourself. The PLC still checks every interlock, and tells you what is blocked and why. MAN is only allowed when irrigation is idle or in fault: press STOP, then Abort, then MAN.
- **Inputs and outputs:** a light for every digital input and output.
- **Live logic:** the lines of `greenhouse.st` that are running right now, with a note on what this step of the irrigation sequence does.
- **Alarms, diagnosis and practice:** opens the alarm list and practice tools (below).

### Alarms and practice

The **Alarms, diagnosis and practice** window shows:

- **Alarms**, active or cleared, with **Reset alarms**.
- **Last diagnosis:** symptoms, how to confirm, cause and fix of the last fault you diagnosed.
- **Practice:** *Hide a random fault here*, and a switch for *Random problems* on or off.
- **Repair jobs:** play any of the seven repair mini-games for practice. Nothing is used up.
- **Break something:** inject a specific fault yourself, or **Fix all**. Faults marked `·` raise no alarm: you have to find them from the numbers.

## When something breaks

Now and then a fault appears in a greenhouse. You might see it in the field (a tripped pump, a puddle, a dry pad, a cut cable) or only in the numbers. Big builds also hit a **roadblock** first: a planted fault you must find before the build goes through.

### 1. Diagnose

Press **Investigate ▸** in a panel (or **Diagnose ▸**). The greenhouse opens as a live schematic. Tap a part and check it the way a technician would: look, listen, feel, multimeter, hand meters, a bucket test, a test run, the PLC I/O or a trend. Every reading goes into your **Notebook**.

When you think you know, choose **That's it: diagnose**:

1. *Which part failed?*
2. *What failed?* (how it failed)
3. *Which clues prove it?* Tick up to three. The right evidence earns a little more.

A sharp diagnosis with few checks earns a bonus. If you are stuck, you can ask Kak Yuni for a hint, or **Call the technician** for 100 coins: they fix it and tell you what it was.

### 2. Repair

A found fault stays broken until it is repaired. Each repair needs **tools** (bought once, for example the pipe wrench, multimeter, ladder) and **parts** (used up, for example a pipe kit, dripper kit, fertilizer, acid, calibration kit, sensor cable). Missing items are listed, with a shortcut to the Market. You can also **Hire the technician** for 250 coins.

Repairing it yourself plays a short mini-game. Winning fixes it (parts are only used then), and a clean, quick fix earns bonus xp.

| Mini-game | How to play |
|---|---|
| **Patch the leak** | Tighten the clamp (tap, `Space` or `E`) only when the pressure needle is in the green. |
| **Unclog the drippers** | Poke every blocked dripper before its plant wilts. Don't poke the ones that drip. |
| **Reset the overload** | Probe the three phases, find the loose one, then isolate, tighten, reset, restore power and start, in that order. |
| **Splice the cable** | Join each core to the same colour on the other side. |
| **Calibrate the sensor** | Turn the trim knob until the PLC's needle sits on the reference meter, and hold it. |
| **Mix the stock** | Hold to pour, let go to stop. Land the strength in the band; it keeps rising a little after you stop. |
| **Free it up** | Work a stuck vent or valve back and forth in rhythm (left and right halves, or `←` `→`). |

## Seasons, weather and days

- **The farm year is 28 days**: four seasons of seven days. Dry season, *Pancaroba: rains coming*, Wet season, and *Pancaroba: rains ending*.
- **Weather** each morning comes from the season's odds: clear, cloudy, rain or storm. **You cannot change it.** The calendar shows a forecast for today and the next three days.
- **Events:** heatwaves (4 °C hotter outside), droughts in the dry season (the well refills slowly, and the PLC sees it in the tank level), and floods when wet-season storms muddy the pens.
- **Festivals** fall on fixed days and are marked ★ on the calendar:

| Festival | Effect |
|---|---|
| Hari Sowaya | Crops sell for 50 % more. |
| Hari Ulayang | Kite day: 300 coins for every farm flying a scarecrow or a flag. |
| Hari Sowuli | Every crop grows 30 % faster. |
| Pekan Talewu | Eggs, milk, wool, truffles, fish and mangoes sell for double. |
| Malam Sinaru | A 300-coin gift for the new year. |

- **Days and nights:** in the evening, go inside the farmhouse and sleep in your bed, or press the moon button to skip to the next morning. Each morning brings new prices, maybe a buyer's order or a travelling merchant.

## Animals, mushrooms and the shed

- **Pens:** buy the plots next to your land on the Map to add a chicken coop and pig sty, a cow barn, a sheep meadow, a fish pond and a mango grove. Animals need **feed**, a **clean pen** and a **vet kit** when they fall sick. Walk up to fill the feeder, muck out, collect, and pet them once a day. Heat halves production.
- **The basket:** eggs, truffles, milk, wool, fish and mangoes go into the basket. Sell them in Market → Sell, deliver them to the buyer, or give them as presents.
- **Mushroom house:** from level 5 you can build a *kumbung* on the homestead and grow mushrooms from baglogs. Keep the air humid and fresh, and pick them before they spoil.
- **Machines and hands** (Farm book): machines that take over chores, and later people you can hire for a daily wage. When every area runs by itself, the farm is *hands off*.
- **Your farmhouse:** walk through the door. You can decorate it (buy, place and move furniture, change walls and floor), sleep, cook and more. The house grows as you level up.

## Story and neighbours

### The notebook

You came to the island to sell your late grandfather's farm, and found his notebook instead. The **Story → Notebook** tab shows the chapter you are on and its goal. When the goal is met, the page turns, a scene plays and a letter often follows. The story has choices along the way. After the ending, the farm keeps running and you can keep playing.

### Neighbours

Three neighbours on the farm road, **Bu Sari**, **Pak Darto** and **Kak Yuni**, drop by the yard most mornings. In the village there are many more people.

- **Chat** once a day.
- **Give a present** from the basket, once a day. Everyone has favourites (shown with ♥).
- **Do something together** once a day: each villager has their own small mini-game.
- **Help with requests:** a harvest or basket items by a certain day, for coins.
- **Ask about** things: *About you*, *Village news* and *Farm advice*.

Every **3 friendship points is a heart** (10 hearts at most). At 2, 5 and 8 hearts the three farm-road neighbours build something on your homestead. Village people give you something special at 3 and 6 hearts.

Each villager also has a **story of their own in four parts**, which open at 2, 5, 8 and 10 hearts. A gold **!** over someone's head means their next part is ready: walk up and talk. Each part asks for something (coins, parts, basket goods, a crop or an upgrade) and gives rewards back, sometimes rare seed.

### Getting around

- **The village:** follow the signpost at the west end of the farm road (*Walk to the village*), or take the village bus. The sign *YOUR FARM >* in the village takes you home.
- **Indoors:** walk through any door. Most buildings in the village can be entered.
- **Vehicles:** later you can buy a motorbike (three times walking speed) and a car. The car opens day trips to the town of Gawalo from the east signpost or the Farm book: visit Nenek, sell the whole basket at the big market, or buy seed in bulk from the wholesaler.

## Money, xp and levels

- **Coins** come from harvests, the basket, orders, requests, festivals, repairs and stories. You spend them on seed, land, beds, greenhouses, upgrades, tools, parts, animals and looks.
- **xp** comes from what you sell (worth in coins), plus village projects, friends and the notebook. A crop's first harvest counts double.
- There are **ten levels**. Each level rebuilds your farmhouse, from a bamboo hut to a grand joglo homestead, and levels 2 to 10 each bring a cosmetic gift.
- **Growing the farm:** build up to four beds in a greenhouse and up to three greenhouses (GH-1, GH-2, GH-3). Each new greenhouse runs its own copy of the same PLC program.
- **Achievements** are listed in the Farm book.

## Settings: language, sound and music

All of these are in **More**.

| Setting | How |
|---|---|
| **Language** | Under *LANGUAGE · BAHASA · WIKA*: English, Bahasa Indonesia, Bahasa Melayu or Filipino. The game asks to confirm, then restarts in that language. Your farm is kept. |
| **Sound** | *Sound: on / off* (also the speaker button in the top bar). Sound effects are made live in the browser. |
| **Music** | *Music* slider, 0-100 %. There is a day track, a night track and two story tracks. At 0 % the music is not downloaded. |
| **Speed** | Pause, 1×, 5×, 20×, Max, and *Next morning*. |
| **Farmer** | *Hide farmer* / *Show farmer* folds the speech box away. |
| **Problems** | *Problems: on / off* turns random greenhouse problems on or off. |

## Saving

- The game **saves by itself**, every few seconds, in your browser's local storage. There is no account and nothing is sent to a server.
- Your farm lives in **that browser on that device**. Another browser, another device or a private window starts a new farm. Clearing site data deletes it.
- If a save cannot be read, the game keeps it aside as `gh1-farm-broken` and starts a new farm.
- **New farm** (Farm book or More) wipes the farm in this browser and starts again. It asks first.

## Phones, tablets and foldables

The game is a full-screen app on any screen size.

- **Phones** play best **sideways (landscape)**. The menu then moves to a rail down the right edge and the farm gets the full height. If you hold the phone upright, a tip asks you to turn it. You can choose **Keep playing upright**, and the tip does not come back.
- On Android, **Play in landscape** (or the ⟲ button) goes full screen and locks the screen sideways. On iPhone, turn the phone by hand.
- On phones, windows open as sheets, and the speech box is a card in the middle of the screen above the farmer. Tap it to go on or close it.
- **Tablets** and near-square screens can play upright or sideways.
- **Foldables and dual-screen phones:** when the screen is split by a hinge, the farm goes in one half and the menus in the other.
- Sliding strips (the hotbar, menu tabs, place buttons) scroll by dragging or with the mouse wheel.

## Installing it as an app

You can add the game to your home screen. It then opens full screen like an app and plays without a connection after the first visit. **More → Install app** shows the steps for your device, and an **Install the app** button where the browser supports it.

| Device | Steps |
|---|---|
| **Android (Chrome)** | Tap ⋮ at the top right, then *Install app* or *Add to Home screen*, then *Install*. |
| **iPhone and iPad (Safari)** | Tap the Share button, scroll down, tap *Add to Home Screen*, then *Add*. In another app's browser, open the page in Safari first. |
| **Computer (Chrome or Edge)** | Click the install icon at the right of the address bar, or open the browser menu and choose *Install*. |

## Tips

- **Read the panels.** The PLC tells you *why* something is not running ("blocked: …"). That is usually the fastest way to the cause.
- **Plant crops with similar needs together**: one feed line serves a whole greenhouse.
- **Check the forecast** before you plant something that hates heat or rain.
- **Keep spare parts.** A fault you have found can only be repaired with the right tools and parts.
- **Practise first.** The PLC cabinet lets you hide a fault on purpose, and play every repair mini-game for free.
- **Visit people every day.** A chat, a present and an activity each day add up to hearts quickly.
- **Use the Goals box.** It always shows what the story wants next.
