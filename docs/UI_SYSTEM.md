# GH-1 Farm: the UI system (v12)

This document describes how the game's interface adapts to the screen: the four layout modes, the `window.UI`
API in `site/ui.js`, the design tokens, the shared window component, how pixel art is scaled, and the fixes for
phones, tablets and foldables.

For how the page, the worker and the simulation fit together, see [ARCHITECTURE.md](ARCHITECTURE.md).

## Principles

- **One place knows the screen.** `site/ui.js` measures the screen and publishes the result as `window.UI`, as
  attributes and classes on `<html>` and `<body>`, and as CSS custom properties. Other scripts ask `UI`; they do
  not invent their own breakpoints.
- **Modes by capability, not device name.** The layout depends on the viewport's size and orientation, not on
  whether the device is "a phone" or "a tablet".
- **One token set.** Colours, sizes, frames and z-index values live in `:root` in `site/index.html`.
- **One window chrome.** Every window uses the same `.win` classes.
- **Crisp pixels.** Pixel art is drawn at a whole number of device pixels per art pixel whenever it fits.

## The four layout modes

| Mode | `id` | Media query (`UI.MQ[id]` holds the same string) | Typical screens |
|---|---|---|---|
| Compact landscape | `cl` | `(orientation: landscape) and (max-height: 540px)` | Phones held sideways, short desktop windows |
| Compact portrait | `cp` | `(orientation: portrait) and (max-width: 600px)` | Phones held upright, narrow split views |
| Medium | `md` | `(orientation: landscape) and (max-width: 1023px) and (min-height: 541px), (orientation: portrait) and (min-width: 601px) and (max-width: 1023px)` | Tablets upright, small laptop windows, foldables opened upright |
| Expanded | `xl` | `(min-width: 1024px) and (min-height: 541px)` | Desktops, tablets in landscape, large foldables opened |

The modes do not overlap. `ui.js` checks them in the order `cl`, `cp`, `md`, `xl`; if none matches (which should
not happen), it falls back to comparing `innerWidth` and `innerHeight` against the same limits.

### What each mode looks like

| Mode | Layout highlights (from the CSS in `index.html`) |
|---|---|
| `xl` | Everything scales with `--ui` (see below). The speed buttons (`#speeds`) are shown instead of the one-button `#quickSpeed` |
| `md` | The stats line is hidden and the HUD stays on one row. Below 820 px wide the logo and the day chip are hidden too |
| `cl` | The menu dock becomes a rail down the right edge (`--rail: calc(68px + var(--sar))`); the HUD is one row left of it |
| `cp` | Playable upright. The HUD is compact, the places row scrolls, the dock and the seed bar span the width, side panels open as bottom sheets, full-size windows fill the screen with a one-row header |

### How the mode reaches CSS and JS

- **`<html data-mode="cl|cp|md|xl">`** is set by `ui.js` as soon as it loads (in `<head>`) and updated whenever
  the mode changes.
- **Static CSS** in `index.html` uses the media queries above.
- **CSS injected by scripts** (for example in `games.js`, `diagnose.js` and `talk.js`) uses
  `html[data-mode=cl]`-style selectors instead of its own breakpoints:

  ```css
  html[data-mode=cl] #mg .mgwin { width: calc(var(--ui-w) - 16px) }
  ```

- **JavaScript** reads `UI.mode` or `UI.is("cp")` and listens with `UI.on("layout", fn)`.

### Modifiers that combine with any mode

| Modifier | Where it shows | Use |
|---|---|---|
| Touch | `html.touch` and `body.is-touch`; `UI.touch`; CSS `@media (pointer: coarse)` | Larger tap targets (`--tap: 44px`), slider thumbs, no hotkey digits. `ui.js` updates it live: a touch `pointerdown` turns it on, a mouse turns it off again unless the device's primary pointer is coarse |
| Mouse hover | `@media (hover: hover) and (pointer: fine)` | The only place `:hover` styles live, so a tap never leaves a stuck highlight |
| Dual screen | `html.dual`, `html.dual-x`, `html.dual-y` | See [Dual-screen and foldable devices](#dual-screen-and-foldable-devices) |
| Phone size | `UI.isPhone` (JS only): the shorter screen side is under 600 px | Only for the landscape tip and the landscape button, never for layout |

## The `window.UI` API

`site/ui.js` is an immediately run function that ends with `window.UI = UI`. It is loaded in `<head>` right
after `i18n.js`, so every other script can use it.

### Mode and device

| Member | Type | Meaning |
|---|---|---|
| `UI.MQ` | object | The four media query strings, keyed `cl`, `cp`, `md`, `xl` |
| `UI.mode` | string | The current mode id |
| `UI.is(m)` | function | `true` when `UI.mode === m` |
| `UI.touch` | getter | Touch input is in use (live) |
| `UI.isPhone` | getter | `Math.min(screen.width, screen.height) < 600` |
| `UI.canLock` | getter | Full screen and `screen.orientation.lock` are available (Android, not iOS) |
| `UI.standalone` | getter | Running as an installed app (`display-mode: standalone` or `fullscreen`, or `navigator.standalone` on iOS) |
| `UI.dpr()` | function | `devicePixelRatio`, or 1 |
| `UI.vh()` | function | The visible height: `visualViewport.height`, or `innerHeight` |

### Events

`UI.on(event, fn)` subscribes and returns a function that unsubscribes.

| Event | Fires when | Argument |
|---|---|---|
| `"layout"` | The size, mode, device pixel ratio, touch state or hinge changed | `{mode}` |
| `"boot"` | The loading screen (`#loading`) is gone | none |

`ui.js` re-measures (once per animation frame at most) on window `resize`, `orientationchange`, media query
changes, `visualViewport` resize and scroll, device pixel ratio changes, `segmentschange` on dual-screen devices,
and through a `ResizeObserver` on the HUD, the bottom bar, the speech box, the seed bar, the dock, the goals list
and the thumb pad.

### Geometry

| Member | Returns |
|---|---|
| `UI.insets()` | The safe-area insets `{t, r, b, l}` in CSS pixels, read from the hidden `#uiProbe` element (padded with `env(safe-area-inset-*)`) |
| `UI.pane("ui")` / `UI.pane("farm")` | `{x, y, w, h}`: where windows go, and where the farm shows. On a normal screen both are the safe area; on a dual-screen device they are the two halves |
| `UI.farmCentre()` | `{x, y}`: the centre of the farm view that is not covered by the HUD, the bottom bar or (in `cl`) the menu rail |
| `UI.pixelFit(aw, ah, bw, bh, {minFill})` | The scale for pixel art; see [Canvas scaling](#canvas-scaling) |

### CSS custom properties written by `ui.js`

| Property | Meaning |
|---|---|
| `--ui-l`, `--ui-t`, `--ui-w`, `--ui-h` | The UI pane |
| `--farm-l`, `--farm-t`, `--farm-w`, `--farm-h` | The farm pane |
| `--hinge-a`, `--hinge-b` | Start and end of the hinge on a dual-screen device (0 otherwise) |
| `--vvh` | `UI.vh()` in pixels |
| `--ui` | The interface scale. 1 in every mode except `xl`, where it is `min(W / 1440, H / 900)` rounded down to a quarter, kept between 1 and 1.75 |
| `--hud-h` | The bottom edge of the HUD band (`header.top`) |
| `--foot-h` | The height of the foot band: the seed bar, its hint and the dock (not the `cl` rail) |
| `--pad-l`, `--pad-r`, `--pad-lx`, `--pad-rx` | How far the thumb stick and the USE button reach in from the edges |
| `--qt-max` | How tall the goals list may grow before it meets the speech box, the bars or the pad. Below 120 px the list gets the class `auto-min` |

### Body state classes

Instead of CSS `:has()` (missing on older engines), `ui.js` mirrors what is open as classes on `<body>`. A
`MutationObserver` keeps them in sync.

| Class | On when |
|---|---|
| `is-pop` | The menu window `#pop` is shown |
| `is-pop-big` / `is-pop-side` | `#pop` is a full-size window (`.big`) / a side panel |
| `is-guide` / `is-guide-min` | The speech box `#guide` is open / folded |
| `is-coach` | The tour (`#coach`) is shown |
| `is-mg` / `is-dg` | A mini-game (`#mg`) / the diagnose window (`#dg`) is shown |
| `is-deco` | The decorating bar (`#decoBar`) is shown |
| `is-tip` | The landscape tip (`#rotTip`) is shown |
| `is-fanfare` / `is-note` | The fanfare / a note is shown |
| `is-touch` | Touch input |

Scripts can add their own with `UI.state(name, on)`, which toggles `is-<name>`. `app.js` uses
`UI.state("indoors", ...)`, giving `body.is-indoors`.

### The window stack: Escape, Android back, focus

`UI.layer` keeps a stack of open windows, so closing works the same way everywhere.

| Member | What it does |
|---|---|
| `UI.layer.push(id, options)` | Adds a layer. Options: `el` (the element), `close` (called to close it), `modal` (default `true`), `inert` (`"auto"` or `false`), `opener` (where focus returns), `focus` (an element, a selector, or `false`) |
| `UI.layer.pop(id)` | Removes the layer and gives focus back to its opener, or to the farm canvas `#farm` |
| `UI.layer.closeTop()` | Calls the top layer's `close` |
| `UI.layer.top()`, `UI.layer.has(id)`, `UI.layer.size` | Queries |

How it behaves:

- **Escape** closes the top layer.
- **Android back** closes the top layer too. When a layer opens, `ui.js` pushes one history entry; a `popstate`
  closes the top layer and pushes the guard entry again while layers remain.
- **Focus** moves into the new layer: the `focus` option, else the first `[data-autofocus]`, `.winX` or
  `.skipBtn` inside it.
- **Modal layers** make the rest of the page `inert`, except elements marked `data-live` (and `#toast`, `#note`,
  the probes, scripts and styles). Inert counts are reference-counted, so nested windows release correctly.
- A layer whose element is removed or hidden is popped automatically.

Examples from the code: `app.js` pushes `"pop"`, `diagnose.js` pushes `"dg"`, `games.js` pushes `"mg"`,
`cinema.js` and `stage.js` push non-modal layers whose `close` means "Skip".

### Waiting for a quiet moment

| Member | What it does |
|---|---|
| `UI.canShowModal()` | `true` once booted, while the tab is visible, and while neither the language question (`#langAsk`) nor the landscape tip is shown |
| `UI.whenFree(fn)` | Runs `fn` now if a modal may show, otherwise queues it and retries (on layout changes, visibility changes, and every 250 ms) |

Cutscenes (`cinema.js`, `stage.js`) use `UI.whenFree`, and the fanfare checks `UI.canShowModal()`, so they never
start on top of the loading screen or a question.

## Design tokens

All tokens are in the `:root` block at the top of the `<style>` in `site/index.html`. The comment there says
"nothing else hard-codes these".

| Group | Tokens |
|---|---|
| Colours | `--night`, `--void`, `--win`, `--win2`, `--edge`, `--hi`, `--ink`, `--muted`, `--leaf`, `--leaf-d`, `--gold`, `--gold-d`, `--red`, `--red-d`, `--sky`, `--soil`, `--paper`, `--paper-edge`, `--paper-ink`, `--shade`, `--scrim`, `--head-a`, `--head-b` |
| Safe areas | `--sat`, `--sar`, `--sab`, `--sal` (`env(safe-area-inset-*, 0px)`) |
| Height | `--vh`: `100vh`, or `100dvh` where supported (so mobile toolbars do not hide the bottom bar) |
| Spacing | `--sp-1` 4px, `--sp-2` 8px, `--sp-3` 12px, `--sp-4` 16px, `--sp-5` 24px |
| Type | `--fs-xs` 12px, `--fs-sm` 14px, `--fs-md` 16px, `--fs-lg` 18px, `--fs-xl` 20px, `--fs-2xl` 24px, `--fs-title` 18px, `--fs-input` 16px. In `xl` each one except `--fs-input` is multiplied by `--ui` |
| Frames | `--frame`, `--frame-gold`, `--frame-paper`, `--frame-art`, `--frame-inset` (stacked box-shadows; `--radius` is 0) |
| Tap sizes | `--tap` 34px and `--tap-sm` 28px; 44px and 40px with a coarse pointer |
| Window widths | `--win-big` 1060px, `--win-side` 400px, `--win-game` 720px, `--win-dialog` 440px, `--win-dg` 1180px |
| Layout defaults | `--ui`, `--hud-h`, `--foot-h`, `--qt-max`, `--vvh`, `--pad-*`, `--ui-*`, `--hinge-*`, `--rail` (overwritten by `ui.js` or the mode CSS) |
| Stacking | A z-index scale from `--z-farmui` (2) through `--z-window` (7), `--z-game` (20), `--z-coach` (30), `--z-cine` (46), `--z-tip` (55), `--z-boot` (60) to `--z-lang` (70) |

## The window component

Every window (the menu `#pop`, mini-games, the diagnose window, the language question, the landscape tip) uses
one set of classes, defined once in `index.html`:

| Class | Part |
|---|---|
| `.win` | The window: `--win` background, a 3px dark edge and a 3px highlight ring drawn by `::after` |
| `.win.gold` / `.win.paper` | Variants with a gold ring / a light paper look |
| `.winHead` | The title bar. Sticky at the top, at least `--tap + 15px` tall |
| `.winIcon`, `.winTitle` | A 24px pixel icon, and the gold title (one line, ellipsis) |
| `.winMeta` | Something on the right of the title bar, such as the coin chip |
| `.winX` | The close button, a full tap target |
| `.winNav` | A tab strip under the head; scrolls sideways with hidden scrollbars |
| `.winBody` | The scrolling content; `overscroll-behavior: contain` |
| `.winFoot` | The button row, sticky at the bottom |
| `.skipBtn` | The Skip button of cutscenes |
| `.letterbox` | Cutscene art centred with its Skip bar above and its words below, padded by the safe areas |

The menu window shows how they combine:

```html
<div class="pop win" id="pop" hidden role="dialog" aria-modal="true" aria-labelledby="popTitle" tabindex="-1">
  <div class="poptop winHead"><b id="popTitle" class="winTitle"></b><span class="chip winMeta" id="popCoins"></span>
    <button class="btn icon winX" data-act="close" aria-label="Close" data-t-attr="aria-label">✕</button></div>
  <nav id="popNav" class="winNav" aria-label="Menus" data-t-attr="aria-label"></nav>
  <div id="popBody" class="winBody"></div>
</div>
```

In `cl` and `cp`, a full-size window (`.pop.big`) turns its head into a single grid row: the tab strip, the coins
and the close button, with the title visually hidden unless the window is `.wide`.

## Canvas scaling

Blurry or shimmering pixel art comes from scaling art pixels by a fraction of a device pixel. The game avoids
this in two ways.

### The farm canvas (`fit()` in `app.js`)

The farm fills the screen. `fit()` picks `kd`, the number of **device** pixels per art pixel:

- On the farm: `floor(min(shortSide / 300, longSide / 400))` in device pixels, so the scale is the same upright
  or sideways, and a bigger screen shows more of the farm.
- Inside a room: the largest whole number that fits the room.
- Zoom steps add or remove one device pixel per art pixel (`zoomStep` from -3 to 3); `kd` stays between 1 and
  `8 * ceil(dpr)`.

The canvas gets `ceil(device width / kd)` by `ceil(device height / kd)` art pixels, `imageSmoothingEnabled`
is off, and its CSS size is set so each art pixel covers exactly `kd` device pixels. `fit()` runs on `resize` and
on every `UI.on("layout")`.

### Every other pixel canvas: `UI.pixelFit`

Cutscenes, painted scenes, mini-games, the diagnose scene and the fanfare use the shared rule:

```js
const f = UI.pixelFit(artW, artH, boxW, boxH);   // optional 5th argument: {minFill: 0.8}
canvas.style.width = f.w + "px"; canvas.style.height = f.h + "px";
```

`pixelFit` computes the largest whole number of device pixels per art pixel that fits the box (`kd`). If that
whole-number scale fills at least `minFill` (default 0.8) of the best possible fractional fit, it is used and
`crisp` is `true`. Otherwise (the box is too small for a whole-number scale to look good) it falls back to the
exact fit and `crisp` is `false`. It returns `{k, w, h, crisp, kd}`, where `k` is CSS pixels per art pixel and
`w`, `h` are the rounded CSS size.

Callers size the box from `UI.pane("ui")` and `UI.vh()`, so the art stays inside the UI pane on a dual-screen
device and above the on-screen keyboard or toolbars.

## Dual-screen and foldable devices

On a device with two screens side by side or one above the other (a hinge or fold between them), `ui.js` puts
**the farm on the first screen and the windows on the second**.

How the hinge is found (`readPanes()`):

1. If `window.viewport.segments` reports two segments, their positions give the hinge (`axis` `x` when they sit
   side by side, `y` when stacked).
2. Otherwise the hidden `#uiSegProbe` element is read. CSS in `index.html` pads it with
   `env(viewport-segment-*)` values inside `@media (horizontal-viewport-segments: 2)` or
   `@media (vertical-viewport-segments: 2)`, and sets `--seg` to `x` or `y`.

The result:

- The farm pane is the left (or top) segment, the UI pane the right (or bottom) one. `UI.pane()` and the
  `--farm-*`, `--ui-*` and `--hinge-*` properties describe them.
- `<html>` gets `dual` plus `dual-x` or `dual-y`. CSS rules under `html.dual-x` and `html.dual-y` keep the HUD
  on the farm side and move the windows, the speech box, the bottom bar, cutscenes, the loading screen and the
  landscape tip to the UI side.
- `UI.farmCentre()` centres the farmer in the farm pane.

A foldable opened flat without a reported hinge is a normal screen; its size picks `md` or `xl`.

## The landscape tip (`#rotTip`)

The game is playable upright, but the farm shows more on its side. On phones held upright, a small window
suggests turning the phone, **once**. It replaced an older full-screen "turn your phone" wall: the `#rotate`
element is still in the HTML but is always hidden (CSS `display: none !important`, and `ui.js` hides it).

The tip opens only when all of these hold (`tipWanted()` and `tipCheck()` in `ui.js`):

- It has not been shown before (`localStorage` key `gh1-rottip`), and the game has booted.
- `UI.isPhone`, touch input, and the mode is `cp`.
- The page uses (nearly) the full screen width, so it is not in a split view.
- The screen is clearly long: the long side is at least 1.5 times the short side. Near-square screens (one
  screen of a dual-screen phone, an open foldable) gain nothing by turning.
- Not an installed app already locked to landscape.
- No cutscene, fanfare, tour, language question or other window is open, and the tab is visible.

What it does:

- The window shows a small animated pixel phone (`#rotArt2`), a title and a line of text.
- **Keep playing upright** (`#rotKeep`), tapping outside the box, Escape or Android back close it for good.
- **Play in landscape** (`#rotLand`) is shown only when `UI.canLock` is true. It requests full screen and locks the
  orientation. If that fails, or the button is not offered (iOS), a hint (`#rotHint`) asks the player to turn the
  phone by hand.
- Turning the phone to landscape closes it for good.
- If a cutscene or another window starts, the tip steps aside without being marked as seen, and asks again later.

The HUD also has a landscape button (`#landBtn`), shown by `showLand()` in `app.js` only on a phone with touch,
in the browser (not installed), not in full screen, and where `UI.canLock` is true.

## Platform fixes

| Problem | Fix |
|---|---|
| Notches and rounded corners | `viewport-fit=cover` in the viewport meta; the `--sat/--sar/--sab/--sal` tokens pad every edge element; JS placement uses `UI.insets()` |
| Mobile toolbars change the height | `--vh` uses `100dvh` where supported; `UI.vh()` uses `visualViewport`; `ui.js` re-measures on `visualViewport` resize and scroll |
| iOS zooms into small inputs | Inputs use `--fs-input` (16px) |
| Text inflation | `text-size-adjust: 100%` |
| Pinch zoom and double-tap zoom on the UI | `touch-action: manipulation` on `html`, `touch-action: none` on the farm, pad and game canvases; `ui.js` cancels Safari's `gesturestart` / `gesturechange` and `dblclick` on the bars and windows |
| Pull-to-refresh and scroll chaining | `overscroll-behavior: none` on the page, `contain` in scrolling panels |
| Long-press callouts, text selection, tap flashes, image dragging | `-webkit-touch-callout: none`, `user-select: none`, `-webkit-tap-highlight-color: transparent`, `-webkit-user-drag: none` |
| Hover styles stick after a tap | All `:hover` rules are inside `@media (hover: hover) and (pointer: fine)` |
| `:has()` missing on older engines | Body state classes (see above) |
| Android back leaves the game | The `UI.layer` history guard closes the top window instead |
| Fullscreen and orientation lock are missing on iOS | `UI.canLock`; the buttons that need it are hidden, and a hint is shown instead |
| iOS audio is suspended or "interrupted" | `audio()` in `app.js` resumes the `AudioContext` on every tap and key press, on `visibilitychange` and on `pageshow`; sets `navigator.audioSession.type` where available; music tracks are started silently inside a tap |
| Safari before 18.4 has no Ogg Opus | Music falls back to `.m4a` |
| The pixel font loads late | `html.fontwait` hides the boot text until "Pixelify Sans" is loaded (at most 1.2 s) |
| Installed app (PWA) | `manifest.webmanifest` has `"display": "standalone"` and `"orientation": "any"`; Apple meta tags make it a full-screen home-screen app with a translucent status bar, which is why the safe-area tokens matter |
| Pointer changes on hybrid devices | `UI.touch` follows the last pointer; `player.js` shows or hides the thumb pad on `UI.on("layout")` |
