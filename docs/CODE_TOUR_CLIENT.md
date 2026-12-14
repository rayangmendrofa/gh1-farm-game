# Code tour: the browser client (`site/`)

This is a file-by-file guide to the GH-1 Farm browser game in `site/`. It is written for someone opening the code for the first time. For the plant and PLC model behind the game, see [CODE_TOUR_SIM.md](CODE_TOUR_SIM.md) and the [functional design spec](FDS.md). For how the page and the worker fit together, see [ARCHITECTURE.md](ARCHITECTURE.md); for layout modes and windows, see [UI_SYSTEM.md](UI_SYSTEM.md).

Line numbers are approximate. They are only a guide for where to start reading, and they drift as the code changes.

## The big picture

The game is a static web page with no build step for the JavaScript. It has three parts:

| Part | Runs in | What it does |
|---|---|---|
| `index.html` plus about 20 classic `<script>` files | the page (main thread) | Draws the farm and village on a `<canvas>`, the HUD, windows, cutscenes and mini-games. Handles input, sound and music. |
| `worker.js` | a Web Worker | Loads Pyodide (Python in WebAssembly), copies in `farmsim/` and `plc/greenhouse.st`, then runs the farm simulation, which includes the real Structured Text PLC program. |
| `sw.js` | a service worker | Offline cache, so the game can be installed as an app. |

The page and the worker only talk through `postMessage`. The page sends commands such as `{cmd: "harvest", house, zone}`. The worker sends back the farm state about 10 times a second, a save about every 5 seconds, and a reply to each command.

### Generated folders (do not edit)

| Folder | Made by | Contents |
|---|---|---|
| `site/py/` | `python tools/build_site.py` | Copies of `farmsim/*.py` and `plc/greenhouse.st`, a `files.txt` list that `worker.js` reads, and `py/i18n/<lang>.json` (the simulation's text catalogs) |
| `site/i18n/` | `tools/i18n_build.py` (called by `build_site.py`) | `ui.<lang>.js` for `id`, `ms`, `fil` and `th`. Each one sets `self.UI_CAT`, keyed by the English text |

Both folders are in `.gitignore`. Run `python tools/build_site.py` after changing any Python file or any translation, then serve the folder, for example with `python -m http.server 8000 --directory site`.

## Classic scripts and shared globals: read this first

None of the files is an ES module. `index.html` loads them as plain `<script>` tags, and they share one global scope. This matters in a few ways:

- **A top-level `let` or `const` is global by name, but it is not a property of `window`.** `S` (the latest farm state) is declared as `let S = null` in `app.js`. Every other script can read `S`, but `window.S` is `undefined`. The same applies to `META`, `scene`, `g`, `cam`, `mtab`, `say`, `MUS` and the others.
- **Some modules are copied onto `window` on purpose**, so that other scripts can check whether they exist with `window.X`. These are `Diagnose`, `Fanfare`, `Stage` and `Notify` (top-level `const`, then `window.X = X` at the end of the file), and `Farmer`, `Village`, `Interior` and `Games` (set as `window.X = {...}` from inside a wrapper). `Cinema`, `Scenes`, `Screens`, `Talk`, `Portrait` and `Decor` are plain top-level `const`s.
- **Load order.** `i18n.js` and `ui.js` load in `<head>`. `app.js` loads first in the body, before every other game script. So `app.js` must not call another module while it is loading. It only uses them later, from the animation frame or from worker messages. One example is `scr()` in `app.js`, which falls back to plain loading text if `Screens` is missing. That covers an old cached page that has no `screens.js`.
- **Name clashes are real.** Each file wraps its private helpers in an IIFE (`(() => { ... })()`) or a bare block (`{ ... }`), so names such as `W`, `H`, `P` and `SH` do not collide. Only the names listed below are meant to be shared.
- **`g` is swapped.** `g` is the 2D context that the drawing helpers (`R`, `disc` and others) paint into. `paintOn(canvas, fn)` points `g` at another canvas for the length of `fn`. The art in every file relies on this.
- **`t` is the translation function** (`I18N.t`, made global at the end of `i18n.js`). A few drawing callbacks use `t` as a parameter name for the clock, which hides the global inside them. `talk.js`, for example, calls `I18N.t(...)` directly at one point for this reason.

## Load order in `index.html`

```
<head>: i18n.js, ui.js           (then i18n/ui.<lang>.js is written in by i18n.js)
<body>: I18N.apply(document)
        app.js, decor.js, decor_farmyard.js, decor_water.js, decor_fields.js, village.js,
        interiors.js, player.js, portraits.js, scenes.js, screens.js, cinema.js, games.js,
        diagnose.js, helpgames.js, talk.js, stage.js, notify.js, fanfare.js
```

`app.js` creates the worker and sends `{cmd: "init", save}` when it loads. The rest of the game starts when the first `{state}` message arrives.

---

## `index.html`

**Job:** the page shell. It holds all the CSS, the static HUD markup and the script tags.

- **Lines 1–21:** meta tags, the manifest, the icons, the Pixelify Sans font from Google Fonts, then `i18n.js` and `ui.js`.
- **Lines 22–882:** one inline `<style>` block. It starts with design tokens in `:root` (`--night`, `--leaf`, `--gold` and so on). Then come the layout modes, which are media queries matching `UI.MQ` in `ui.js`, the safe-area variables, the dual-screen (`html.dual-y`) rules and the Thai font rules (`:root:lang(th)`).
- **Lines 884–950:** the static elements. These are the `#farm` canvas, the HUD (`#clock`, `#day`, `#coins`, `#lvl`, `#weather`, `#speeds`, `#soundBtn` and others), the goals block `#qt`, the window `#pop` with `#popNav` and `#popBody`, the footer with the speech box `#guide` (the `#farmer` portrait canvas, `#sayText`, `#sayNext` and the other buttons), `#seedinfo`, `#hotbar` and `#dock`, the touch pad `#pad`, the rotate prompt (`#rotate`, `#rotTip`), the loading screen `#loading` and `#toast`.
- **Lines 951–970:** the script tags.

**Gotchas:**
- Text that should be translated is marked `data-t`. Translated attributes are listed in `data-t-attr`, for example `data-t-attr="aria-label title"`. `tools/i18n_extract.py` collects both, and `I18N.apply()` swaps them in at run time.
- Many overlays are not in the HTML. Each script creates its own: `#mg` (games.js), `#dg` (diagnose.js), `#cine` (cinema.js), `#stage` (stage.js), `#note` (notify.js), `#fanfare` (fanfare.js), and `#trans` and `#tcard` (screens.js). Their CSS is still in `index.html`.

## `i18n.js`

**Job:** choose the language and give every other script its string and number helpers. It is the first script on the page.

**Globals:** `I18N`, `t`, `tn`.

- The language comes from `localStorage["gh1-lang"]`. If nothing is saved, `guess()` reads `navigator.languages`. English is the source language. `id`, `ms` and `fil` are offered. Thai (`th`) is wired in but hidden (its built `ui.th.js` is empty, as there is no `i18n/th/` yet): `guess()` never returns it, and the picker buttons leave it out.
- If the language is not English, it uses `document.write` to add a blocking `<script src="i18n/ui.<lang>.js">`. That script sets `self.UI_CAT` before `app.js` runs.
- `t(s, vars)` looks up the English string and fills `{name}` placeholders. `tn(one, other, n, vars)` handles plurals with `Intl.PluralRules`.
- `I18N.num` and `I18N.dec` format numbers. `I18N.words`, `width` and `wrap` break lines (Thai uses `Intl.Segmenter`). `I18N.clean` turns text into characters the pixel font can draw.
- `I18N.apply(root)` translates `data-t` and `data-t-attr`.
- The picker parts are `bootRow()` (first run, on the loading screen), `moreSection()` (the More window), `pick(code, confirm)` and `ask(text, yes, no)`, which is a small yes/no dialog.
- Switching language reloads the page. Before it reloads, `pick` calls `I18N.flush`, which `app.js` sets so the farm is saved first. `app.js` sends `{cmd: "save_now"}` and waits up to 1.5 s for `saved_now`.

**Depends on:** nothing. It only uses `UI.layer` (for the dialog) and `icoSrc` (for the globe icon) if they exist.

## `ui.js`

**Job:** everything that depends on the screen. It handles layout modes, safe areas, the panes of a dual-screen phone, the sizes of the HUD and footer, the stack of open windows (Escape, Android back, focus, `inert`), the pixel-scaling rule and the "turn your phone sideways" tip.

**Globals:** `window.UI`, built inside an IIFE.

- `UI.mode` is one of `cl` (compact landscape), `cp` (compact portrait), `md` or `xl`. The media queries are in `UI.MQ`. The current mode is also written to `<html data-mode>`.
- `UI.touch`, `UI.isPhone`, `UI.standalone`, `UI.canLock`, `UI.dpr()`, `UI.vh()`.
- `UI.on(evt, fn)` subscribes to events. `app.js` and the overlays listen for `"layout"`.
- `UI.insets()`, `UI.pane("farm" | "ui")`, `UI.farmCentre()` and `UI.pixelFit(...)` deal with geometry.
- `UI.state(name, on)` sets body state classes. `app.js` uses it for `"indoors"`.
- `UI.layer.push(id, {el, close, modal, inert, focus})`, `pop(id)`, `closeTop()`, `top()` and `has(id)` manage the window stack. Every window and overlay registers here, so Escape and the Android back button close the top one.
- `UI.canShowModal()` and `UI.whenFree(fn)` hold back a popup until nothing else is in front.
- CSS variables written by `measure()`: `--ui-l/t/w/h`, `--farm-l/t/w/h`, `--hud-h`, `--foot-h`, `--pad-l/r`, `--qt-max`, `--ui` and others. The CSS in `index.html` reads them.

**Depends on:** the element ids in `index.html`, such as `header.top`, `.bottom`, `#guide`, `#hotbar`, `#dock`, `#qt` and `#pad`.

**Gotcha:** it is loaded in `<head>`, before `<body>` exists, so the DOM work waits for `DOMContentLoaded` (see `start()`).

## `app.js` (about 4,600 lines)

**Job:** the core of the game. It owns the farm state, the worker, the main canvas and the frame loop, all the farm art, sound and music, the speech box and story, the tour, the windows and the HUD.

### Main globals

| Name | Kind | Meaning |
|---|---|---|
| `S` | `let` | The latest farm state from the worker (`null` until the first one). For example `S.farm`, `S.houses`, `S.weather`, `S.clock_min` |
| `META` | `let` | Static game data sent once by the worker (crops, tools, faults, plots, story, talk and more) |
| `scene` | `let` | Where the farmer is: `"farm"`, `"village"`, or `"in:<room>"` |
| `speed` | `let` | Simulation speed: `0`, `1`, `5`, `20` or `"max"` |
| `worker`, `send(m)` | `const` | The Web Worker and `postMessage` |
| `cv`, `g` | `const`, `let` | The `#farm` canvas and the current 2D context (see `paintOn`) |
| `cam`, `VW`, `VH`, `zoomStep` | | The camera and the size of the view in art pixels |
| `pop`, `mtab`, `ttab`, `armed`, `sel` | `let` | The open window, the market and tree tabs, the seed in hand, the selected bed |
| `say` | `const` | The speech box queue: `{queue, cur, t0, shown}` |
| `MUS` | `const` | Music state: volume (saved as `gh1-music`), `<audio>` elements, gain nodes, current track |
| `SND`, `sfx`, `tone`, `hiss` | | Web Audio sound effects, all made in code with no audio files (on/off saved as `gh1-sound`) |
| `store` | `const` | A safe `localStorage` wrapper: `store.get(k)`, `store.set(k, v)` |
| `$`, `esc`, `fx`, `num` | `const` | `getElementById`, HTML escaping, fixed decimals, localized numbers |
| `R`, `mix`, `hash`, `disc`, `text`, `canvas2`, `paintOn`, `gelasDraw` | | Drawing helpers that the other art files use |
| `ico`, `icoSrc`, `ICON`, `ICON_PAL` | | 8x8 pixel icons drawn in code, used as data URLs in the HTML |
| `POPS` | `const` | One function per window type. Each returns `{title, html, key, ...}` |

### Regions

| Lines (approx.) | Region | Main names |
|---|---|---|
| 1–25 | Setup and world geometry | `S`, `META`, `worker`, `send`, `LOT`, `PW`, `PH`, `ROAD`, `WORLD_W`, `HOUSE_PLOTS`, `plotXY`, `ghXY`, `bedXY` |
| 26–133 | Drawing helpers and the pixel font | `R`, `mix`, `hash`, `FONT5`, `FONT3`, `wordImage`, `text`, `BED_Y`, `PRODUCT`, `daylight` |
| 134–401 | Textures, cached layers, ground, trees, roads, traffic | `canvas2`, `gelasPass`, `LAYERS`, `layerFrame`, `gelasDraw`, `paintOn`, `textures`, `scr`, `treeSprite`, `background`, `ground`, `traffic` |
| 402–838 | Clouds, rain, plants, the greenhouse, decor, pests, birds, particles | `cloudShadows`, `rain`, `plantSprite`, `greenhouse`, `decor`, `birdsDraw`, `burst` |
| 839–1263 | Farm animals (drawn from parts), pens, pond, fish, orchard | `BEAST`, `beast`, `herd`, `penArea`, `PEN_RECT`, `pond`, `fishSchool` |
| 1264–1361 | The farmhouse, ten stages, one per level | `farmhouse`, `joglo` |
| 1362–1831 | The mushroom house (kumbung), the homestead, lots, lighting, alerts | `kumbung`, `home`, `yard`, `lighting`, `robot`, `alerts`, `drawLot`, `floatersDraw` |
| 1832–1918 | Camera, the frame loop, canvas fit, zoom | `camAt`, `camTo`, `frame`, `drawPlot`, `fit`, `zoom` |
| 1919–2009 | Looking around and clicking | `toWorld`, `spotAt`, `ghSpot`, drag and touch handling, `plantArmed` |
| 2010–2112 | Sound with the Web Audio API | `SND`, `audio`, `tone`, `hiss`, `sfx`, `ambience`, `setSound` |
| 2113–2176 | Music | `MUS`, `musicTrack`, `musicEl`, `musicTick`, `setMusicVol` |
| 2177–2332 | Pixel icons and the logo | `ICON`, `ICON_PAL`, `iconURL`, `ico`, `icoSrc`, `drawLogo` |
| 2333–2413 | The farmer guide (portraits from `img/`) | `FARMER`, `farmerSheet`, `say`, `mood`, `FAMILY`, `TOPICS` |
| 2414–2708 | Story: Grandpa's notebook and the villagers' stories, the speech box | `playScene`, `storyStart`, `storyChoice`, `guide`, `nextLine`, `guideFrame`, `taleBtn`, `store` |
| 2709–3010 | The first-time tour, tips, game events | `TOUR`, `startTour`, `tutorial`, `tips`, `onEvent` |
| 3011–3087 | Window plumbing and repair panels | `toast`, `notify`, `BIG`, `WIDE`, `openPop`, `closePop`, `diag`, `repairs` |
| 3088–3961 | Picture cards, the island map, every window's content | `card`, `shopCard`, `island`, `POPS` (`bed`, `feed`, `water`, `climate`, `plc`, `farm`, `market`, `pen`, `neighbours`, `story`, `shroom`, `bus`, `calendar`, `merchant`, `install`, `about`, `map`, `land`, `city`, `more`, `order`, `trees`, `lot`) |
| 3962–4203 | Crop tree and upgrade tree (SVG), `renderPop`, and the window's click handler (`data-act` buttons send commands) | `treeSVG`, `cropTree`, `upTree`, `renderPop` |
| 4204–4341 | The goals block `#qt` and the HUD | `questRows`, `renderQuest`, `renderTop` |
| 4342–4480 | The seed bar, keys 1–8, seed info, the static HUD and speed buttons | `renderBar`, `POPS.seeds`, `renderSeedInfo`, `buildStatic`, `setSpeed` |
| 4481–4584 | Install as an app, service worker registration, boot, worker messages | `installApp`, `installSteps`, `statusText`, `I18N.flush`, `worker.onmessage` |

### How a frame and a message flow

- `frame(t)` runs on every `requestAnimationFrame`. It updates `Farmer`, eases the camera, and then draws one of three scenes. Inside a room it calls `Interior.draw`/`front`. In the village it calls `Village.draw`/`front`. Otherwise it draws the farm plots with `drawPlot`. After that come the weather, lighting, floaters and the speech box (`guideFrame`). It skips the world (but keeps the ambient sound) while a staged cutscene or the troubleshooting window covers it.
- `worker.onmessage` reacts to each message type. `status` updates the loading text through `Screens`. `meta` sets `META` and calls `buildStatic()`. `save` writes `localStorage["gh1-farm"]`. `broken` keeps an unreadable save as `gh1-farm-broken`. `state` sets `S` and re-renders the HUD, bar, goals, story and open window. `reply` gives feedback such as toasts, floaters and sounds, and passes the reply on to `Farmer.reply` and `Diagnose.reply`.
- Other scripts add their own windows to `POPS`: `POPS.home` (interiors.js) and `POPS.cabinet` (player.js).

### Gotchas

- Use `t()` or `tn()` with a literal English string for any text the player sees. `tools/i18n_extract.py` finds strings by scanning for those calls.
- Words drawn into the world use the pixel font (`FONT5`, `FONT3`). `tools/i18n_check.py` checks that translations only use characters it can draw.
- `renderPop()` rebuilds the window's HTML only when its `key` changes. Live values are filled into `data-k`, `data-w` and `data-sp` elements on each state update.
- `localStorage` keys used here include `gh1-farm`, `gh1-farm-broken`, `gh1-tut2`, `gh1-qt`, `gh1-bar`, `gh1-sound` and `gh1-music`.
- Debug cheats exist for testing and are intentionally undocumented.

## `worker.js`

**Job:** runs the simulation off the main thread.

- `importScripts` loads Pyodide v0.27.2 from jsDelivr.
- `boot()` reads `py/files.txt`, writes each listed file into Pyodide's file system under `/gh1/`, loads the simulation's catalog `py/i18n/<lang>.json` when the language is not English, then imports `farmsim.progress` (`Farm`, `meta`). It posts `{meta}`.
- `loop()` calls `farm.run(speed)` about every 50 ms. At `"max"` it runs as many 20-scan steps as fit in 40 ms. It posts `{state}` at most every 100 ms (with `achieved`, the measured speed) and `{save}` every 5 s.
- Incoming messages: `speed`, `init` (the save, sent before Python is ready), `save_now`, `new_farm`. Anything else is passed to `farm.command(...)`, and the reply comes back as `{reply, cmd}`.
- Status codes: `boot.py`, `boot.plc`, `boot.st`, `save.broken`, `sim.error`, `lang-fallback`. The page turns these codes into words, so the worker never needs the UI catalog.

**Globals (worker scope only):** `py`, `farm`, `speed`, `LANG` (from `self.name`, which `app.js` sets to `I18N.lang`).

**Gotcha:** one failing tick posts `sim.error` and the loop keeps going, so the clock and the saves do not stop.

## `player.js`

**Job:** the farmer you play. Walking with keys, a thumb stick or a tap, collision, using things by hand, the neighbour who drops by, the PLC cabinet close-up (`POPS.cabinet`), and the trip between the farm and the village.

**Globals:** `window.Farmer` (`update`, `draw`, `overlay`, `tap`, `portrait`, `travel`, `sprite`, `outfit`, `stick`, `sleep`, `act`, `reply`, `notes`, `notesKey`, `reset`, and others).

**Regions:** the sprite (about line 26), what is in the way (235), things you can use (390), moving (592), going out to the road and the village (695), effects (729), the neighbour who drops by (748), controls (888), the PLC cabinet (944), the page talking to it (1009).

**Depends on:** `app.js` (`S`, `META`, `send`, `scene`, `cam`, drawing helpers), `Village`, `Interior`, `Decor.solids()`.

**Gotchas:** it changes the global `scene` when you travel. It saves the position as `gh1-player`, plus `gh1-walk-tip` and `gh1-village-tip`.

## `village.js`

**Job:** the village around the farm (an invented island coast). It covers the land, buildings, people, traffic, boats, things you can use, and the island map shown in the Map window.

**Globals:** `window.Village` (`W`, `H`, `draw`, `front`, `solids`, `blocked`, `things`, `near`, `exitAt`, `lights`, `mapURL`, `mapCanvas`, `PLACES`, `STOPS`, `HOME`, `WHERE`, `spawn`, `people`, `backdrop`, and more).

**Depends on:** helpers from `app.js` (listed in its header comment) and `Farmer`.

**Gotcha:** `Village.backdrop` draws the village without its people. `stage.js` uses it for cutscenes.

## `interiors.js`

**Job:** the inside of buildings. These are your farmhouse (furnish and decorate it), the neighbours' homes, the market hall, workshops, barns, and the public buildings. A room is a back wall, a floor of 16-pixel tiles, and the things on it. It also adds `POPS.home`.

**Globals:** `window.Interior` (`is`, `W`, `H`, `draw`, `front`, `lights`, `solids`, `things`, `near`, `enter`, `exitAt`, `exitTo`, `decorating`, `tapDecor`, `sync`, `bedSide`, `ART`, `sprite`, and more).

**Depends on:** `app.js` helpers (listed in its header), `Farmer`, `Village`.

**Gotcha:** `Interior.audit()` lists items that are out of a room, overlapping, blocking the door, or standing where a person stands. Run it in the console after editing a room plan.

## `decor.js`, `decor_farmyard.js`, `decor_water.js`, `decor_fields.js`

**Job:** decorations the player can buy. The list (id, place, title, cost) lives in `farmsim/decor.py` and reaches the page as `META.decor`. `decor.js` is a small registry. The other three files hold the art: coop, sty and barn; pond and greenhouses; meadow and grove.

**Globals:** `Decor` (`add`, `draw`, `lights`, `solids`, `env`, `mem`, `herd`, `force`, `ids`). The art files add nothing global. Each is wrapped in its own `(() => { ... })()`.

- `Decor.add(id, layer, fn, {solid})` registers a drawing for the `"under"`, `"over"` or `"light"` layer.
- `app.js` calls `Decor.draw(...)` where each place is drawn, and `Decor.lights(...)` in the night light pass. `player.js` asks `Decor.solids()` for ground you cannot walk through.
- `Decor.force = "all"` previews every decoration without buying it (console only).
- `decor.js` also adds the decorations' 8x8 icons to `ICON` and `ICON_PAL`.

**Gotcha:** a decoration that throws is marked bad and skipped, so one broken drawing cannot stop the farm.

## `portraits.js`

**Job:** the neighbours' portraits, drawn in code on the same 76 x 58 grid as the farmer's portrait images, with a face for each mood.

**Globals:** `Portrait` (`has`, `frame`, `url`, `MOODS`).

**Depends on:** `canvas2` from `app.js`.

## `scenes.js` and `screens.js`

**Job:** `scenes.js` paints 320 x 180 pictures of the farm and the village for the loading and travel screens. `screens.js` uses them for the title scene while the PLC boots, the card shown when you walk between the farm and the village, and title cards.

**Globals:** `Scenes` (`render`, `modeNow`, `kit`, `info`) and `Screens` (`start`, `status`, `done`, `card`, `travel`).

**Gotcha:** `screens.js` calls `Screens.start()` as soon as it loads. `app.js` reaches it through `scr()`, which works even when `Screens` is missing.

## `cinema.js`

**Job:** painted story cutscenes. These include the intro, a title card for each story moment over a painted scene, and letterbox bars while a conversation plays in the speech box.

**Globals:** `Cinema` (`intro`, `film`, `moment`, `busy`, `artFit`, `capMin`, `capReset`, `kick`).

**Depends on:** `Scenes.kit`, `say` and `nextLine` from `app.js`, `Talk`, `UI`.

## `stage.js`

**Job:** staged cutscenes. These are short plays acted out by the villagers' sprites over the village, the farm or a room. The scripts are in `farmsim/cutscenes.py` (and `farmsim/cuts_*.py`) and arrive as `META.talk.cuts`. Story scenes with no hand-written staging are staged automatically from their lines. The clock stands still while a scene plays.

**Globals:** `Stage` and `window.Stage` (`play`, `auto`, `talk`, `busy`, `skip`, `cuts`, `run`).

**Gotcha:** it checks its triggers every 500 ms on a `setInterval` (`poll`), not in the frame loop.

## `talk.js`

**Job:** conversations. It decides which line a person says now, offers replies in the speech box, and lets you overhear two neighbours chatting as you walk past. The words are in `farmsim/talkdata.py` and the `talk_*.py` files (as `META.talk`). The farm remembers replies and what you have overheard in `S.farm.talk`.

**Globals:** `Talk` (`line`, `offer`, `show`, `waiting`, `gift`, `overhear`, `holds`, `choice`).

## `notify.js`

**Job:** story notices. It keeps one queue and shows one small card at a time, plus a badge on the Story button that survives a reload. A card waits while something else has the screen.

**Globals:** `Notify` and `window.Notify` (`push`, `drop`, `seen`, `isNew`, `refresh`, `reset`, `go`, `place`, `unread`, `busy`, and more).

**Gotcha:** seen items are stored as `gh1-seen`.

## `fanfare.js`

**Job:** animations for the story's big moments. It shows a villager's story step, a finished notebook page, a small tick when one need is met, and a gold "!" over someone who has a new story. Each one plays before its scene, one at a time, and a tap skips it.

**Globals:** `Fanfare` and `window.Fanfare` (`step`, `chapter`, `open`, `point`, `busy`, and more).

**Gotcha:** the `#fanfare` overlay registers with `UI.layer` as non-modal, so Escape or back skips it.

## `games.js`

**Job:** the repair mini-games. A fault found in a greenhouse is fixed by playing a short game that suits it (patch a leak, unclog drippers, splice a cable, calibrate a sensor, and so on). The repair is only sent to the simulation when you win. It also provides the frame that `helpgames.js` plugs into.

**Globals:** `window.Games` (`play`, `practice`, `kinds`, `open`, `register`, `help`, `solo`, `has`, `kit`, `run`, and `helpKind`, which `helpgames.js` adds).

**Gotcha:** for a fault with no game, `Games.play` sends a plain `repair` command instead.

## `helpgames.js`

**Job:** one helping mini-game for each villager you can spend time with (rice planting, honey, kite, fishing, milking, the bus route, the choir, the classroom logic gates, and others).

**Globals:** none of its own. It registers each game with `Games.register(kind, info, game)` and sets `Games.helpKind` (villager id to game).

**Depends on:** `Games.kit` (drawing context and helpers), so it must load after `games.js`.

## `diagnose.js`

**Job:** the troubleshooting window. A greenhouse opens as a live diagram of its parts. You check each part the way a technician would (look, listen, multimeter, test run, PLC I/O, trend), and the readings go into a notebook that the simulation keeps. Then you name the part and how it failed.

**Globals:** `Diagnose` and `window.Diagnose` (`open(h, asm)`, `close`, `isOpen`, `onState`, `reply`, `frameMs`).

**Depends on:** `$`, `S`, `META`, `send`, `esc`, `fx`, `toast`, `sfx`, `tone`, `Games`, `openPop`, `closePop`, `mtab`, `nameOf` (listed in its header).

**Gotcha:** while `#dg` is open, the farm frame skips drawing the world. The window draws a static layer once per layout and a moving layer that allocates nothing per frame.

## `sw.js`

**Job:** the service worker, for offline play and install.

- `CACHE` is the cache name (currently `"gh1-farm-v12"`). `SHELL` is the list of files cached at install.
- Pyodide and Google Fonts URLs are versioned, so they are served cache-first.
- Same-origin files are fetched network-first and cached. When offline they come from the cache, with `index.html` as the fallback.
- Only `200` responses are cached. Audio range replies (`206`) are not.

**Gotchas:**
- When you add a new script, add it to `SHELL` as well as to `index.html`.
- Bump `CACHE` when you change the shell list, so old caches are deleted on `activate`.
- `app.js` registers `sw.js` except when the page is opened as `file:`.

## `manifest.webmanifest`

**Job:** the web app manifest. It sets the name "GH-1 Farm", `display: standalone`, the dark theme colour `#0f1222`, and the icons `img/icon-192.png`, `img/icon-512.png` and `img/icon-512-maskable.png`. The More window's install section uses it, together with `beforeinstallprompt` in `app.js`.

## `music/`

Four looping tracks, each in two formats: `day`, `night`, `story_good` and `story_sad`, as `.ogg` (Opus) and `.m4a`. `musicBus()` in `app.js` picks `.ogg` when the browser can play Ogg Opus and `.m4a` otherwise (older Safari).

- `musicTrack()` chooses `night` from 18:30 to 06:00 and `day` otherwise. During a story scene it plays `story_good`, or switches to `story_sad` once a sad line comes up.
- Tracks crossfade over about 3 s. They are only downloaded once music is on and a tap has happened, one track per tap, which keeps mobile data use low.
- `music/PROVENANCE.md` records how each track was made.

## `img/`

| Path | Used by |
|---|---|
| `img/farmer/`, `img/mechanic/`, `img/pajama/` | Portraits for the speech box and cards, one PNG per mood (`happy.png`, `wave_hat.png` and so on). Chosen by `farmerSheet()` and `charPic()` in `app.js` from the outfit |
| `img/logo.png` | HUD logo (`drawLogo`), favicon |
| `img/icon-180.png`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png` | Apple touch icon, favicon and app icons (`manifest.webmanifest`) |
| `img/soil.png` | The soil pattern in `app.js` (`soilPat`) |
| `img/sprites/` (`cow.png`, `hen.png`, `pig.png`, `sheep.png`) | No script in `site/` loads these at the moment. The animals are drawn from parts in `app.js` |

Everything else (the farm, the village, rooms, villagers, icons, scenes) is drawn in code.

## Where to start

- **A new window:** add a function to `POPS` in `app.js` that returns `{title, html, key}`. Open it with `openPop(type)`. Handle its buttons with `data-act` in the window's click handler.
- **A new command to the simulation:** call `send({cmd: ...})` from the page, handle it in `farmsim/progress.py` (`Farm.command`), and react to `m.reply` in `worker.onmessage`.
- **New player-facing text:** wrap it in `t()` or `tn()`, then run `tools/i18n_extract.py` and `tools/build_site.py`.
- **A new script file:** add it to `index.html` in the right place in the load order, and to `SHELL` in `sw.js`.
