// GH-1 farm: the troubleshooting window. When something breaks, the greenhouse opens as a live schematic of 28
// parts: tap one, check it the way a technician would (look, listen, feel, multimeter, hand meters, bucket test,
// test run, PLC I/O, trend), and every reading goes into a notebook the sim keeps (and saves). Then name the part
// and how it failed. The scene is drawn from S.houses[h] at rAF while open: a static layer drawn once per layout,
// a moving layer that allocates nothing per frame, text at most 4 times a second.
// Shared helpers ($, S, META, send, esc, fx, toast, sfx, tone, Games, openPop, closePop, mtab, nameOf) come from app.js.
"use strict";
const Diagnose = (() => {
  const L = (s, v) => I18N.t(s, v);                                        // the i18n helper (i18n.js is the first script)
  const clueText = c => c.text;                                            // the sim writes it in the page language (a save read in another is checked again)
  const LAND = {W: 256, H: 144, r: {
    vent: [76, 7, 40, 11], net: [122, 4, 60, 10], fog: [188, 25, 30, 15], wx: [232, 2, 20, 42],
    pad: [2, 46, 14, 40], sbox: [92, 48, 24, 16], at502: [122, 48, 20, 14], fans: [236, 48, 18, 38],
    xv201: [2, 90, 16, 12], t201: [20, 86, 28, 44], xv301: [52, 92, 16, 12], p201: [52, 114, 22, 16],
    strainer: [78, 116, 14, 12], pt201: [96, 104, 12, 10], ft201: [110, 104, 14, 10],
    z1: [130, 86, 18, 22], z2: [150, 86, 18, 22], z3: [170, 86, 18, 22], z4: [190, 86, 18, 22],
    main: [128, 110, 84, 8], ft402: [204, 120, 18, 10],
    tka: [96, 132, 10, 11], tkb: [116, 132, 10, 11], tkac: [136, 132, 10, 11], dosing: [14, 132, 18, 10],   // jugs 20 apart: >= 36 px taps
    ait301: [56, 133, 16, 10], ph: [76, 133, 16, 10], cab: [226, 90, 28, 52]},
    pipes: [["sup", [0, 96, 2, 96]], ["sup", [18, 96, 26, 96, 26, 86]], ["dis", [42, 130, 42, 136, 50, 136, 50, 122, 52, 122]],
      ["dis", [74, 122, 78, 122]], ["dis", [92, 122, 96, 122, 96, 114, 102, 114]], ["dis", [108, 109, 110, 109]],
      ["dis", [124, 109, 126, 109, 126, 114, 212, 114]], ["ret", [63, 114, 63, 104]], ["ret", [60, 92, 60, 82, 40, 82, 40, 86]],
      ["dose", [42, 137, 32, 137]], ["drain", [130, 125, 204, 125]]],
    lat: [[139, 114, 139, 108], [159, 114, 159, 108], [179, 114, 179, 108], [199, 114, 199, 108]],
    house: [70, 20, 236, 2, 252, 20], floor: 86, nozzle: [86, 22, 186, 22]};
  const PORT = {W: 144, H: 208, r: {
    vent: [30, 7, 36, 10], net: [70, 4, 46, 8], wx: [122, 2, 20, 40], fog: [86, 26, 28, 14],
    pad: [2, 22, 12, 36], sbox: [26, 30, 22, 14], at502: [54, 30, 18, 12], fans: [124, 46, 18, 26],
    xv201: [2, 72, 14, 10], t201: [18, 68, 26, 42], xv301: [48, 70, 14, 10], p201: [48, 96, 20, 14],
    strainer: [72, 98, 14, 12], pt201: [90, 90, 12, 10], ft201: [106, 90, 14, 10],
    z1: [6, 118, 30, 16], z2: [40, 118, 30, 16], z3: [74, 118, 30, 16], z4: [108, 118, 30, 16],
    main: [6, 138, 132, 7], ft402: [116, 150, 24, 10],
    tka: [62, 158, 10, 12], tkb: [82, 158, 10, 12], tkac: [102, 158, 10, 12], dosing: [3, 156, 17, 11],   // jugs 20 apart: >= 36 px taps
    ait301: [23, 156, 16, 11], ph: [42, 156, 16, 11], cab: [4, 178, 136, 28]},
    pipes: [["sup", [0, 77, 2, 77]], ["sup", [16, 77, 24, 77, 24, 68]], ["dis", [40, 110, 40, 116, 46, 116, 46, 103, 48, 103]],
      ["dis", [68, 103, 72, 103]], ["dis", [86, 103, 92, 103, 92, 100]], ["dis", [102, 95, 106, 95]],
      ["dis", [120, 95, 140, 95, 140, 141, 6, 141]], ["ret", [58, 96, 58, 80]], ["ret", [55, 70, 55, 62, 38, 62, 38, 68]],
      ["dose", [20, 161, 23, 161]], ["drain", [6, 148, 128, 148, 128, 150]]],
    lat: [[21, 141, 21, 134], [55, 141, 55, 134], [89, 141, 89, 134], [123, 141, 123, 134]],
    house: [14, 20, 70, 2, 120, 20], floor: 64, nozzle: [20, 22, 118, 22]};
  const ORDER = ["vent", "net", "fog", "wx", "pad", "sbox", "at502", "fans", "xv201", "t201", "xv301", "p201", "strainer",
                 "pt201", "ft201", "main", "z1", "z2", "z3", "z4", "ft402", "tka", "tkb", "tkac", "dosing", "ait301", "ph", "cab"];
  const bed = n => L("Bed {n}", {n: I18N.num(n)});
  const SHORT = {vent: L("Vent"), net: L("Net"), fog: L("Fog"), wx: L("Mast"), pad: L("Pad"), sbox: "TT/MT", at502: "CO2", fans: L("Fans"),
                 xv201: "XV-201", t201: "T-201", xv301: "XV-301", p201: "P-201", strainer: L("Strainer"), pt201: "PT", ft201: "FT",
                 main: L("Main line"), z1: bed(1), z2: bed(2), z3: bed(3), z4: bed(4), ft402: "FT-402", tka: "A", tkb: "B",
                 tkac: L("Acid"), dosing: L("Dosing"), ait301: "EC", ph: "pH", cab: "PLC"};
  // the words painted on the schematic (tags and PLC stay as they are)
  const LBL = {climate: L("CLIMATE"), water: L("WATER · FEED"), main: L("MAIN LINE"), mast: L("MAST"), vent: L("VENT"), net: L("NET"), fans: L("FANS"), pad: L("PAD")};
  const ALARM_ASM = {A00: "cab", A01: "cab", A02: "t201", A03: "xv201", A04: "p201", A05: "strainer", A06: "main", A07: "ait301",
    A08: "ph", A09: "ph", A10: "dosing", A11: "tka", A12: "tkb", A13: "tkac", A14: "dosing", A15: "dosing", A16: "dosing",
    A20: "t201", A21: "ft201", A22: "pt201", A23: "ait301", A24: "ph", A25: "ph", A26: "ph", A27: "ft402", A28: "ft402",
    A29: "wx", A30: "wx", A31: "wx", A32: "sbox", A33: "sbox", A34: "at502", A35: "vent", A36: "vent", A37: "net", A38: "vent",
    A39: "net", A40: "fans", A41: "fans", A42: "fans", A43: "pad", A44: "pad", A45: "fog"};
  const FLAGC = {ok: "#6cc37a", odd: "#f2c14e", bad: "#e0574b"};
  // the checking methods as pixel icons (no emoji: they differ, or are missing, from phone to phone)
  Object.assign(ICON, {
    eye: ["........", "..wwww..", ".wwbbww.", "wwbkkbww", "wwbkkbww", ".wwbbww.", "..wwww..", "........"],
    ear: ["..nnnn..", ".nwwwwn.", "nwwnnwwn", "nwn..nwn", ".n..nwn.", "...nwn..", "..nwn...", "..nn...."],
    hand: ["...w....", ".w.w.w..", ".w.w.w.w", ".wwwww.w", ".wwwwwww", ".wwwwww.", "..wwww..", "..wwww.."],
    gauge: ["..dddd..", ".dwwwwd.", "dwlwwrwd", "dwwwrwwd", "dwwkwwwd", "dwwwwwwd", ".dddddd.", "........"],
    bucket: ["..dddd..", ".d....d.", "gggggggg", ".gbbbbg.", ".gbbbbg.", ".gbbbbg.", "..gggg..", "........"],
    trend: ["w.......", "w.....l.", "w....l..", "w.l.l...", "wl.l....", "w.......", "wwwwwwww", "........"],
    plc: ["dddddddd", "dkkkkkkd", "dklklkld", "dkkkkkkd", "dkykykyd", "dkkkkkkd", "dddddddd", "........"],
    warn: ["...yy...", "...yy...", "..ykky..", "..ykky..", ".yykkyy.", ".yyyyyy.", "yyykkyyy", "yyyyyyyy"],
  });
  const MICON = {look: "eye", listen: "ear", feel: "hand", meter: "multimeter", gauge: "gauge", bucket: "bucket", test: "play", plc: "plc", trend: "trend"};
  const micon = how => MICON[how] ? ico(MICON[how]) : "";
  const UPNAME = {net: L("Shade net"), cool: L("Pad-and-fan cooling"), fog: L("Fogging")};
  const PARK = {net: "SP_SCREEN_RAD", cool: "SP_COOL_T", fog: "SP_VPD_FOG"};

  // one window like every other (.win + .winHead), placed in the UI pane and the safe area; sizes from the shared tokens
  const css = `#dg{position:fixed;inset:0;z-index:var(--z-game);background:var(--shade)}#dg[hidden]{display:none}
    #dg .dgwin{position:absolute;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;
      width:min(calc(var(--win-dg) * var(--ui)), calc(var(--ui-w) - 8px));height:min(var(--vh), calc(var(--ui-h) - 8px));
      top:calc(var(--ui-t) + (var(--ui-h) - min(var(--vh), calc(var(--ui-h) - 8px))) / 2);
      left:calc(var(--ui-l) + (var(--ui-w) - min(calc(var(--win-dg) * var(--ui)), calc(var(--ui-w) - 8px))) / 2)}
    #dg .dghead{min-width:0}#dg .dghead .winTitle{flex:0 1 auto}#dg .dghead .winMeta{margin-left:0}
    #dg .dgstrip{flex:1 1 0;min-width:0;font-size:var(--fs-sm);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#ff9f93}
    #dg .dgstrip.calm{color:var(--muted)}#dg .dgn{font-size:var(--fs-sm);white-space:nowrap}
    #dg .dghead .winX{margin-left:auto}#dg .dgn:empty{display:none}
    #dg.port .dghead{flex-wrap:wrap;row-gap:4px}#dg.port .dgstrip{order:5;flex-basis:100%}
    #dg .dgmain{flex:1 1 auto;min-height:0;display:grid;gap:8px 10px;padding:8px 12px 12px;grid-template:"scene side" minmax(0,1fr) / auto minmax(0,1fr)}
    #dg.port .dgmain{grid-template:"scene" auto "side" minmax(0,1fr) / minmax(0,1fr)}#dg.port .dgscene{align-items:flex-start}
    #dg .dgscene{grid-area:scene;display:flex;align-items:center;justify-content:center;min-height:0;min-width:0}
    #dg canvas{display:block;touch-action:none;cursor:pointer;box-shadow:0 0 0 3px var(--edge),0 0 0 5px var(--hi);background:#0b0d18;margin:5px}
    #dg canvas:focus-visible{outline:3px solid var(--gold);outline-offset:5px}
    #dg .dgside{grid-area:side;display:flex;flex-direction:column;min-height:0;min-width:0;gap:6px}
    #dg .dgchips{display:flex;flex-wrap:nowrap;gap:4px;overflow-x:auto;min-width:0;flex:none;padding:2px 2px 5px;scrollbar-width:none;touch-action:pan-x}
    #dg .dgchips::-webkit-scrollbar{display:none}
    #dg .dgchips .btn{flex:none;min-width:40px;padding:2px 8px}
    #dg .dgchips .btn[aria-pressed=true]{background:var(--gold-d)}#dg .dgchips .btn.lock{opacity:.5}
    #dg .dgchips .btn i{display:inline-block;width:8px;height:8px;margin-left:4px;vertical-align:middle;box-shadow:0 0 0 1px var(--edge)}
    #dg .dgpanel{flex:1 1 auto;overflow:auto;overscroll-behavior:contain;min-height:0;background:var(--win2);box-shadow:var(--frame-inset);padding:6px 8px;font-size:var(--fs-sm);line-height:1.3}
    #dg .dgpanel h4{margin:2px 0 4px;color:var(--gold);font-size:var(--fs-md);display:flex;align-items:center;gap:6px;justify-content:space-between}
    #dg .dgpanel .btn{min-height:var(--tap)}#dg .dgpanel h4 .btn,#dg .dgpanel .btn.sm{min-height:var(--tap-sm);padding:2px 8px}#dg .dgpanel h4 .btn{min-width:var(--tap-sm);justify-content:center;flex:none}
    #dg .dgpanel img{width:16px;height:16px;image-rendering:pixelated;vertical-align:-3px;flex:none}
    #dg .dgbtns{display:flex;gap:6px;flex:none}#dg .dgbtns .btn{flex:1 1 0;min-width:0;min-height:var(--tap);font-size:var(--fs-sm);padding:4px 6px;justify-content:center;text-align:center;flex-direction:column;gap:0;line-height:1.15;overflow-wrap:anywhere}
    #dg small,#dg .dgbtns .btn small{font-size:var(--fs-xs)}#dg .quit{margin-top:14px;justify-content:flex-end}
    #dg .meth{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:5px;margin:4px 0}
    #dg .meth .btn{min-height:max(44px, var(--tap));font-size:var(--fs-sm);padding:2px 4px;text-align:left;display:flex;align-items:center;gap:4px;position:relative}
    #dg .meth .btn small{display:block;font-size:var(--fs-xs);color:var(--muted)}#dg .meth .btn em{position:absolute;right:4px;top:4px;width:8px;height:8px}
    #dg .live{font-size:var(--fs-sm);color:var(--muted);margin-bottom:2px}
    #dg .clue{display:flex;gap:6px;align-items:flex-start;padding:4px 2px;border-bottom:1px solid #ffffff14;cursor:pointer;min-height:max(36px, var(--tap-sm))}
    #dg .clue.new{animation:dgNew 1.2s steps(6)}@keyframes dgNew{0%{background:#f2c14e55}100%{background:none}}
    #dg .clue i{flex:none;width:10px;height:10px;margin-top:4px;box-shadow:0 0 0 2px var(--edge)}#dg .clue.pend i{background:transparent!important;box-shadow:inset 0 0 0 2px var(--muted)}
    #dg .clue b{color:var(--gold);font-weight:400}#dg .clue span{flex:1;min-width:0}
    #dg .res{margin:6px 0;padding:6px;background:var(--win);box-shadow:var(--frame-inset)}
    #dg .yuni{display:flex;gap:6px;align-items:flex-start;background:#2d3566;padding:6px;margin-bottom:6px;box-shadow:var(--frame-inset)}
    #dg .yuni img{width:36px;height:36px;image-rendering:pixelated;flex:none}
    #dg .pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:5px}#dg .pick .btn{min-height:max(44px, var(--tap));font-size:var(--fs-sm);text-align:left}
    #dg .pick .btn.on{background:var(--gold-d)}#dg .pick .btn i{display:inline-block;width:8px;height:8px;margin-right:3px;flex:none}
    #dg .chain{display:grid;grid-template-columns:1fr auto 1fr auto 1fr;gap:3px;align-items:center;font-size:var(--fs-xs);margin:6px 0}
    #dg .chain div{background:var(--win);padding:4px;box-shadow:var(--frame-inset);min-height:44px}#dg .chain span{color:var(--gold)}
    #dg .stars{color:var(--gold);font-size:var(--fs-xl);letter-spacing:2px}#dg .small{font-size:var(--fs-xs);color:var(--muted)}
    #dg.port .chain{grid-template-columns:1fr}#dg.port .chain span{text-align:center}
    html[data-mode=cl] #dg,html[data-mode=cp] #dg{--fs-title:16px}
    html[data-mode=cl] #dg .dgmain{padding:6px 10px 10px;gap:6px 8px}
    html[data-mode=cl] #dg .dgpanel{font-size:var(--fs-xs)}html[data-mode=cl] #dg .dgpanel h4{font-size:var(--fs-sm)}`;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
  document.body.insertAdjacentHTML("beforeend", `<div id="dg" hidden role="dialog" aria-modal="true" aria-labelledby="dgTitle" tabindex="-1"><div class="win dgwin">
    <div class="winHead dghead"><b id="dgTitle" class="winTitle">${esc(L("PROBLEM"))}</b><span class="dgn chip winMeta" id="dgN"></span><span class="dgstrip calm" id="dgStrip" aria-live="polite"></span>
      <button class="btn icon winX" id="dgX" aria-label="${esc(L("Close"))}">✕</button></div>
    <div class="dgmain"><div class="dgscene"><canvas id="dgCv" tabindex="0" aria-label="${esc(L("The greenhouse: tap a part to inspect it"))}"></canvas></div>
    <div class="dgside"><div class="dgchips" id="dgChips" role="toolbar" aria-label="${esc(L("Parts"))}"></div>
      <div class="dgpanel" id="dgPanel"></div>
      <div class="dgbtns"><button class="btn" id="dgYuni">${esc(L("Ask Kak Yuni"))}</button><button class="btn" id="dgNotes">${esc(L("Notebook"))}</button><button class="btn go" id="dgGo">${esc(L("Diagnose ▸")).replace(/ ▸/, "\u00a0▸")}</button></div></div></div>
  </div></div>`);
  const box = $("dg"), cv = $("dgCv"), x = cv.getContext("2d");
  const stat = document.createElement("canvas"), sx = stat.getContext("2d");

  // ---------------------------------------------------------------- state of the window
  let H = 0, open = false, lay = LAND, k = 2, dpr = 1, statKey = "", raf = 0, last = 0, txtT = 0;
  let sel = null, view = "notes", pick = null, result = null, yuniLine = null, pulse = null, pulseT = 0, freshId = null;
  let hits = [];                                  // [asm, x, y, w, h] in logical px, padded to >= 40 CSS px
  // caches filled from the state (10 Hz at most), read by the frame loop
  const C = {flow: 0, pump: false, ret: false, sup: false, drip: [0, 0, 0, 0], leak: false, spray: false, level: 0, jugs: [1, 1, 1],
             vent: 0, net: 0, fans: [false, false, false], pad: 0, fog: false, wind: 0, night: false, dose: [false, false, false],
             test: "", testLeft: 0, lvlPrev: -1, lvlT: 0, rising: false};
  const ALARMED = {}, PIP = {}, LOCK = {};
  ORDER.forEach(a => { ALARMED[a] = false; PIP[a] = ""; LOCK[a] = false; });
  let DI = [], DO = [];                           // tag lists, cached once
  const DASH = [3, 3], DASH0 = [], SEL = [2, 2];
  const PART = new Float32Array(24 * 4);          // spray particles: x, y, vy, life
  let rot = 0, fanRot = 0, cup = 0, dashOff = 0, dripT = 0;

  const hs = () => S.houses[H];
  const ch = () => hs().challenge;
  const installed = a => { const need = (META.diag.asm[a] || {}).needs; return !need || !hs().parked.includes(PARK[need]); };

  // ---------------------------------------------------------------- layout and the static layer
  function fit() {
    if (!open) return;
    const pane = UI.pane("ui");                   // a dual-screen phone: the window lives in one pane
    const port = UI.is("cp") || pane.h > pane.w * 1.25;
    box.classList.toggle("port", port);
    lay = port ? PORT : LAND;
    const main = box.querySelector(".dgmain"), cs = getComputedStyle(main), n = v => parseFloat(v) || 0;
    const win = box.querySelector(".dgwin"), headH = box.querySelector(".dghead").offsetHeight, padV = n(cs.paddingTop) + n(cs.paddingBottom);
    const iw = main.clientWidth - n(cs.paddingLeft) - n(cs.paddingRight) - 10;      // 10: the canvas frame (5 px each side)
    const ih = pane.h - 8 - headH - padV - 10;                                        // from the full pane: the window may be shorter now
    const gap = n(cs.rowGap) || 8, cgap = n(cs.columnGap) || 8;
    let f;
    if (port) {                                   // the picture on top, as big as leaves room for the chips, the buttons and 3 lines
      const tapSm = n(getComputedStyle(document.documentElement).getPropertyValue("--tap-sm")) || 28;
      const chipsH = Math.max($("dgChips").offsetHeight, tapSm + 7), btnsH = Math.max(box.querySelector(".dgbtns").offsetHeight, tapSm + 4);
      const P = getComputedStyle($("dgPanel")), lh = n(P.lineHeight) || n(P.fontSize) * 1.3 || 18;
      const minPanel = chipsH + btnsH + lh * 4 + n(P.paddingTop) + n(P.paddingBottom) + 12;   // the notebook gets what it needs, the picture the rest
      f = UI.pixelFit(lay.W, lay.H, iw, ih - minPanel - gap);
      main.style.gridTemplateColumns = "";
    } else {                                      // the picture on the left, the notebook column beside it
      const side = Math.max(220, Math.min(300, iw * 0.28));          // the notebook column's least width; it gets what the picture leaves
      f = UI.pixelFit(lay.W, lay.H, iw - side - cgap, ih);
      main.style.gridTemplateColumns = `${f.w + 10}px minmax(${Math.round(side)}px,1fr)`;
    }
    if (!(f.k > 0)) f = {k: 1, w: lay.W, h: lay.H};
    const s = f.k;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    k = s;
    cv.style.width = f.w + "px"; cv.style.height = f.h + "px";
    const bw = Math.round(lay.W * s * dpr), bh = Math.round(lay.H * s * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; stat.width = bw; stat.height = bh; statKey = ""; }
    const pad = 40 / s;
    hits = ORDER.map(a => { const [rx, ry, rw, rh] = lay.r[a], w = Math.max(rw, pad), h = Math.max(rh, pad);
      return [a, rx + rw / 2 - w / 2, ry + rh / 2 - h / 2, w, h]; });
    drawStatic();
  }
  function lockKey() { return ORDER.map(a => (LOCK[a] = !installed(a)) ? 1 : 0).join("") + (lay === PORT ? "p" : "l") + cv.width; }
  const rr = (c, a, b, w, h, col) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
  function panel(c, a, b, w, h, col) { rr(c, a, b, w, h, "#070914"); rr(c, a + 0.5, b + 0.5, w - 1, h - 1, col); rr(c, a + 0.5, b + 0.5, w - 1, 0.6, "#ffffff30"); }
  function label(c, t, a, b, col = "#f1ecd8", size = 4.2, al = "center", maxW = 0) {
    size = Math.max(size, 9 / k);                 // legible on a phone: at least 9 CSS px, 8 when squeezed into its box
    c.font = `${size}px "Pixelify Sans", ui-monospace, monospace`; c.textAlign = al; c.textBaseline = "top";
    if (maxW) { const w = c.measureText(t).width; if (w > maxW) { size = Math.max(8 / k, size * maxW / w); c.font = `${size}px "Pixelify Sans", ui-monospace, monospace`; } }
    c.fillStyle = "#070914"; c.fillText(t, a + 0.35, b + 0.35); c.fillStyle = col; c.fillText(t, a, b);
  }
  function drawStatic() {
    const key = lockKey();
    if (key === statKey) return;
    statKey = key;
    const c = sx, L2 = lay, R = L2.r, sc = k * dpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, stat.width, stat.height); c.setTransform(sc, 0, 0, sc, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, L2.H); g.addColorStop(0, "#16203f"); g.addColorStop(1, "#0d1222"); c.fillStyle = g; c.fillRect(0, 0, L2.W, L2.H);
    rr(c, 0, L2.floor, L2.W, L2.H - L2.floor, "#1a1a20");                       // the plant room floor
    c.strokeStyle = "#3d4680"; c.lineWidth = 1; c.beginPath();                    // the greenhouse frame
    const hv = L2.house; c.moveTo(hv[0], hv[1] + 24); c.lineTo(hv[0], hv[1]); c.lineTo(hv[2], hv[3]); c.lineTo(hv[4], hv[5]); c.lineTo(hv[4], hv[5] + 24); c.stroke();
    c.strokeStyle = "#2a3160"; c.beginPath(); c.moveTo(L2.nozzle[0], L2.nozzle[1]); c.lineTo(L2.nozzle[2], L2.nozzle[3]); c.stroke();
    label(c, LBL.climate, 3, 2, "#7f88c0", 4, "left"); label(c, LBL.water, L2 === LAND ? 78 : 3, L2.floor + 1, "#7f88c0", 4, "left");
    for (const [kind, pts] of L2.pipes) {                                         // pipes: a dark edge, then the pipe
      c.lineCap = "square"; c.lineJoin = "miter";
      for (const [w, col] of [[3.2, "#05060d"], [2, kind === "dose" ? "#7a5a9a" : kind === "drain" ? "#4b5160" : "#5d6f8a"]]) {
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke();
      }
    }
    for (const l of L2.lat) { c.strokeStyle = "#05060d"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke();
      c.strokeStyle = "#4f7a5a"; c.lineWidth = 1.2; c.stroke(); }
    for (const a of ORDER) {
      const [rx, ry, rw, rh] = R[a];
      if (LOCK[a]) {                                                              // not bought: a ghost with a lock
        c.setLineDash([2, 2]); c.strokeStyle = "#6a6f90"; c.lineWidth = 0.6; c.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1); c.setLineDash(DASH0);
        lockGlyph(c, rx + rw / 2, ry + rh / 2); continue;
      }
      body(c, a, rx, ry, rw, rh);
    }
  }
  function lockGlyph(c, cx, cy) {                // a small pixel padlock, the same size on every phone
    const u = Math.max(0.5, 1.5 / k);
    c.fillStyle = "#070914"; c.fillRect(cx - 3.5 * u, cy - 1.5 * u, 7 * u, 6 * u); c.fillRect(cx - 2.5 * u, cy - 5 * u, 5 * u, 4 * u);
    c.fillStyle = "#9aa0c4"; c.fillRect(cx - 3 * u, cy - u, 6 * u, 5 * u);
    c.fillRect(cx - 2 * u, cy - 4.5 * u, u, 3.5 * u); c.fillRect(cx + u, cy - 4.5 * u, u, 3.5 * u); c.fillRect(cx - 2 * u, cy - 4.5 * u, 4 * u, u);
    c.fillStyle = "#070914"; c.fillRect(cx - 0.5 * u, cy + 0.5 * u, u, 2 * u);
  }
  function body(c, a, rx, ry, rw, rh) {                                          // each part's look, drawn once
    const z = a[0] === "z" && a.length === 2;
    if (z) { rr(c, rx, ry + rh - 8, rw, 8, "#4a3424"); rr(c, rx, ry + rh - 8, rw, 1, "#6b4c33");
      for (let i = 0; i < 3; i++) { const px = rx + 3 + i * (rw - 6) / 2; rr(c, px - 1.5, ry + 3, 3, rh - 11, "#3f8a4c"); rr(c, px - 3, ry + 5, 6, 3, "#58b06a"); }
      rr(c, rx, ry + rh - 2, rw, 1.2, "#2f5a3a"); label(c, SHORT[a], rx + rw / 2, ry - 0.6, "#c8f0cf", 4.6, "center", rw + 1); return; }
    if (a === "t201") { panel(c, rx, ry, rw, rh, "#2b3954"); rr(c, rx + rw - 5, ry + 3, 2.5, rh - 6, "#0b0d18"); label(c, "T-201", rx + rw / 2 - 2, ry + 2, "#f1ecd8", 4.8, "center", rw - 7); return; }
    if (a === "main") { label(c, LBL.main, rx + rw / 2, ry + rh - 1.5, "#9aa0c4", 3.6); return; }
    if (a === "cab") { panel(c, rx, ry, rw, rh, "#4c566e"); rr(c, rx + 2, ry + 2, rw - 4, 7, "#0b1a10"); label(c, "PLC", rx + rw / 2, ry + rh - 6, "#f1ecd8", 4); return; }
    if (a === "wx") { rr(c, rx + rw / 2 - 0.6, ry + 8, 1.2, rh - 8, "#9aa0c4"); rr(c, rx + 3, ry + 18, rw - 6, 4, "#d8dce6"); label(c, LBL.mast, rx + rw / 2, ry + rh - 5, "#9aa0c4", 3.6); return; }
    if (a === "vent" || a === "net") { label(c, a === "vent" ? LBL.vent : LBL.net, rx + rw / 2, ry + rh + 0.5, "#9aa0c4", 3.6); return; }
    if (a === "fans") { panel(c, rx, ry, rw, rh, "#353d5e"); label(c, LBL.fans, rx + rw / 2, ry + rh + 0.5, "#9aa0c4", 3.6); return; }
    if (a === "pad") { panel(c, rx, ry, rw, rh, "#5b4a33"); label(c, LBL.pad, rx + rw / 2, ry + rh + 0.5, "#9aa0c4", 3.6); return; }
    if (a === "tka" || a === "tkb" || a === "tkac") { panel(c, rx, ry, rw, rh, "#2b3954"); label(c, SHORT[a], rx + rw / 2, ry - 5, "#c9b6ff", 4.2, "center", rw + 2); return; }
    const col = {p201: "#3f6db0", xv201: "#606a7e", xv301: "#606a7e", strainer: "#6a6450", pt201: "#45506a", ft201: "#45506a",
                 ft402: "#45506a", dosing: "#5d4a80", ait301: "#3d5a52", ph: "#3d5a52", sbox: "#e6e6e0", at502: "#3d5a52", fog: "#3c5a7a"}[a] || "#45506a";
    panel(c, rx, ry, rw, rh, col);
    if (a === "p201") { label(c, "P-201", rx + rw / 2, ry - 5, "#f1ecd8", 4.4); return; }   // the rotor fills the box
    label(c, SHORT[a], rx + rw / 2, ry + rh / 2 - 2.4, a === "sbox" ? "#1c2140" : "#f1ecd8", 4.6, "center", rw - 1.5);
  }

  // ---------------------------------------------------------------- the moving layer (no allocation in here)
  function frame(t) {
    if (!open) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const t0 = performance.now();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(stat, 0, 0);
    const sc = k * dpr; x.setTransform(sc, 0, 0, sc, 0, 0);
    const R = lay.r;
    dashOff -= dt * (8 + Math.min(30, C.flow / 60));
    rot += dt * (C.pump ? 14 : 0); fanRot += dt * 16; cup += dt * (0.5 + C.wind * 0.6); dripT += dt;
    // water in the pipes
    x.lineWidth = 1; x.setLineDash(DASH);
    for (let i = 0; i < lay.pipes.length; i++) {
      const p = lay.pipes[i], kind = p[0], pts = p[1];
      const on = kind === "dis" ? C.flow > 30 : kind === "ret" ? C.ret : kind === "sup" ? C.sup : kind === "dose" ? (C.dose[0] || C.dose[1] || C.dose[2]) : false;
      if (!on) continue;
      x.strokeStyle = kind === "dose" ? "#d6b6ff" : "#8fd3ff"; x.lineDashOffset = dashOff;
      x.beginPath(); x.moveTo(pts[0], pts[1]); for (let j = 2; j < pts.length; j += 2) x.lineTo(pts[j], pts[j + 1]); x.stroke();
    }
    for (let z = 0; z < 4; z++) if (C.drip[z] > 30) {
      const l = lay.lat[z]; x.strokeStyle = "#8fd3ff"; x.lineDashOffset = dashOff; x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke();
    }
    x.setLineDash(DASH0);
    // tank, jugs
    let r = R.t201;
    const lv = Math.max(0, Math.min(1, C.level / 100)), th = (r[3] - 6) * lv;
    x.fillStyle = "#3b7fc4"; x.fillRect(r[0] + 2, r[1] + r[3] - 3 - th, r[2] - 9, th);
    x.fillStyle = "#6fb6ff"; x.fillRect(r[0] + r[2] - 5, r[1] + r[3] - 3 - th, 2.5, th);
    if (C.rising) { x.fillStyle = "#cfefff"; x.fillRect(r[0] + 6, r[1] + 1, 1, 2 + (dripT * 10 % 4)); }
    const JA = ["tka", "tkb", "tkac"], JC = ["#c94f4f", "#4f7fc9", "#d7d27a"];
    for (let i = 0; i < 3; i++) { r = R[JA[i]]; const f = Math.max(0, Math.min(1, C.jugs[i])), h2 = (r[3] - 2) * f; x.fillStyle = JC[i]; x.fillRect(r[0] + 1, r[1] + r[3] - 1 - h2, r[2] - 2, h2); }
    // pump rotor
    r = R.p201; let cx = r[0] + r[2] - 6, cy = r[1] + r[3] / 2;
    x.fillStyle = "#0b0d18"; x.beginPath(); x.arc(cx, cy, 4, 0, 6.2832); x.fill();
    x.strokeStyle = C.pump ? "#9fe8ff" : "#6a7390"; x.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const a = rot + i * 2.094; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 3.4, cy + Math.sin(a) * 3.4); x.stroke(); }
    // dosing pumps: three lamps
    r = R.dosing; for (let i = 0; i < 3; i++) { x.fillStyle = C.dose[i] ? JC[i] : "#2a2f45"; x.fillRect(r[0] + 2 + i * 4.5, r[1] + r[3] - 3, 3, 2); }
    // beds: drips, the bed 4 puddle
    for (let z = 0; z < 4; z++) {
      r = R["z" + (z + 1)];
      if (C.drip[z] > 30) {
        const per = 1.6 * 1250 / Math.max(200, C.drip[z]);
        for (let i = 0; i < 3; i++) { const ph = ((dripT + i * 0.37) % per) / per, dx = r[0] + 3 + i * (r[2] - 6) / 2;
          x.fillStyle = "#9fdcff"; x.fillRect(dx - 0.5, r[1] + r[3] - 8 + ph * 5, 1, 1.4); }
      }
      if (z === 3 && C.leak) { x.fillStyle = "#3b7fc480"; x.beginPath(); x.ellipse(r[0] + r[2] - 3, r[1] + r[3] - 1, 6 + Math.sin(dripT * 3), 2, 0, 0, 6.2832); x.fill(); }
    }
    // spray from a burst main
    if (C.spray) {
      r = R.main; const bx = r[0] + r[2] * 0.4, by = r[1] + 2;
      x.fillStyle = "#bfe8ff";
      for (let i = 0; i < 24; i++) {
        const o = i * 4; PART[o + 3] -= dt;
        if (PART[o + 3] <= 0) { PART[o] = bx + (Math.random() - 0.5) * 3; PART[o + 1] = by; PART[o + 2] = -10 - Math.random() * 14; PART[o + 3] = 0.4 + Math.random() * 0.5; }
        PART[o + 2] += 40 * dt; PART[o] += (i % 2 ? 6 : -6) * dt; PART[o + 1] += PART[o + 2] * dt;
        x.fillRect(PART[o], PART[o + 1], 1, 1);
      }
    }
    // vent lid, net, fog, pad, fans, sensor box fan, anemometer
    if (!LOCK.vent) { r = R.vent; const ang = -C.vent / 100 * 0.7;
      x.strokeStyle = "#cfd6ff"; x.lineWidth = 1.4; x.beginPath(); x.moveTo(r[0], r[1] + r[3]); x.lineTo(r[0] + Math.cos(ang) * r[2], r[1] + r[3] + Math.sin(ang) * r[2]); x.stroke(); }
    if (!LOCK.net) { r = R.net; x.fillStyle = "#26302299"; x.fillRect(r[0], r[1] + 2, r[2] * C.net / 100, r[3] - 4); x.fillStyle = "#6b8f5a"; x.fillRect(r[0] + r[2] * C.net / 100 - 1, r[1] + 1, 1.5, r[3] - 2); }
    if (!LOCK.fog && C.fog) { x.fillStyle = "#e6f6ff90"; const n = lay.nozzle; for (let i = 0; i < 8; i++) { const fx2 = n[0] + (n[2] - n[0]) * (i + 0.5) / 8; x.fillRect(fx2, n[1] + 1 + ((dripT * 6 + i) % 4), 1, 1); } }
    if (!LOCK.pad) { r = R.pad; x.fillStyle = C.pad > 0.5 ? "#4a8ac0" : "#8a6a3a"; x.globalAlpha = 0.35 + 0.5 * C.pad; x.fillRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4); x.globalAlpha = 1; }
    if (!LOCK.fans) { r = R.fans; for (let i = 0; i < 3; i++) { cx = r[0] + r[2] / 2; cy = r[1] + 6 + i * (r[3] - 12) / 2;
      x.fillStyle = "#0b0d18"; x.beginPath(); x.arc(cx, cy, 5, 0, 6.2832); x.fill();
      x.strokeStyle = C.fans[i] ? "#cfd6ff" : "#555c7a"; x.lineWidth = 1.2; const a0 = C.fans[i] ? fanRot * (1 + i * 0.13) : 0.4;
      for (let j = 0; j < 3; j++) { const a = a0 + j * 2.094; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4); x.stroke(); } } }
    r = R.sbox; x.strokeStyle = "#1c2140"; x.lineWidth = 0.8; cx = r[0] + r[2] - 4; cy = r[1] + 4;
    x.beginPath(); x.moveTo(cx - Math.cos(fanRot) * 2.5, cy - Math.sin(fanRot) * 2.5); x.lineTo(cx + Math.cos(fanRot) * 2.5, cy + Math.sin(fanRot) * 2.5); x.stroke();
    r = R.wx; cx = r[0] + r[2] / 2; cy = r[1] + 6; x.strokeStyle = "#f1ecd8"; x.lineWidth = 0.8;
    for (let j = 0; j < 3; j++) { const a = cup + j * 2.094; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 1.6); x.stroke(); }
    // the PLC cabinet: DI green, DO amber, one LED each
    r = R.cab;
    const pl = hs().plc, cols = lay === PORT ? 24 : 6, sp = lay === PORT ? 5.4 : 4;
    for (let i = 0; i < DI.length; i++) { x.fillStyle = pl.inputs[DI[i]] ? "#57e06a" : "#163a1c"; x.fillRect(r[0] + 3 + (i % cols) * sp, r[1] + 11 + Math.floor(i / cols) * 3, 2, 2); }
    const oy = r[1] + 11 + Math.ceil(DI.length / cols) * 3 + 1;
    for (let i = 0; i < DO.length; i++) { const tg = DO[i], on = pl.outputs[tg];
      x.fillStyle = tg === "LAMP_RED" ? (on ? "#ff4a3a" : "#3a1410") : tg === "LAMP_GREEN" ? (on ? "#4aff6a" : "#103a14") : on ? "#ffb23a" : "#3a2a10";
      x.fillRect(r[0] + 3 + (i % cols) * sp, oy + Math.floor(i / cols) * 3, 2, 2); }
    // what the PLC points at, what you've found, what you picked
    const pul = 0.5 + 0.5 * Math.sin(t / 180);
    for (let i = 0; i < ORDER.length; i++) {
      const a = ORDER[i]; r = R[a];
      if (ALARMED[a]) { x.strokeStyle = "#ff5a4a"; x.globalAlpha = 0.35 + 0.65 * pul; x.lineWidth = 1; x.strokeRect(r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2); x.globalAlpha = 1; }
      if (PIP[a]) { x.fillStyle = "#070914"; x.fillRect(r[0] + r[2] - 3.5, r[1] - 1.5, 5, 5); x.fillStyle = FLAGC[PIP[a]]; x.fillRect(r[0] + r[2] - 3, r[1] - 1, 4, 4); }
      if (C.test === a) { x.strokeStyle = "#8fd3ff"; x.lineWidth = 1.2; x.beginPath(); x.arc(r[0] + r[2] / 2, r[1] + r[3] / 2, Math.max(r[2], r[3]) / 2 + 3, -1.5708, -1.5708 + 6.2832 * C.testLeft / 20); x.stroke(); }
    }
    if (pulse && t - pulseT < 6000) { r = R[pulse]; x.strokeStyle = "#f2c14e"; x.globalAlpha = pul; x.lineWidth = 1.4; x.strokeRect(r[0] - 2.5, r[1] - 2.5, r[2] + 5, r[3] + 5); x.globalAlpha = 1; }
    if (sel) { r = R[sel]; x.strokeStyle = "#f2c14e"; x.lineWidth = 0.8; x.setLineDash(SEL); x.lineDashOffset = t / 120; x.strokeRect(r[0] - 1.5, r[1] - 1.5, r[2] + 3, r[3] + 3); x.setLineDash(DASH0); }
    if (C.night) { x.fillStyle = "#04061a"; x.globalAlpha = 0.28; x.fillRect(0, 0, lay.W, lay.H); x.globalAlpha = 1; }
    if (t - txtT > 250) { txtT = t; text(); }
    api.frameMs = api.frameMs * 0.95 + (performance.now() - t0) * 0.05;
  }
  let stripKey = "", nKey = "";
  function text() {                              // the HMI line and the counter, only when they change
    const al = hs().plc.alarms.filter(a => a.active);
    let s;
    if (al.length) { const a = al[Math.floor(performance.now() / 2500) % al.length]; s = `${a.tag} ${a.text}`; }
    else s = `${hs().plc.step_name} · ${hs().plc.clim} · ${L("no active alarm")}`;
    if (s !== stripKey) { stripKey = s; const el = $("dgStrip"); el.textContent = s; el.classList.toggle("calm", !al.length); }
    const c = ch(), n = c && c.active ? L("Checks {n}", {n: I18N.num(c.n)}) + (C.test ? ` · ▸ ${C.testLeft}s` : "") : "";
    if (n !== nKey) { nKey = n; $("dgN").textContent = n; $("dgN").hidden = !n; }
  }

  // ---------------------------------------------------------------- from the state
  function onState() {
    if (!open || !S) return;
    const h = hs(), f = h.field, c = h.challenge;
    if (!DI.length) { DI = Object.keys(h.plc.inputs); DO = Object.keys(h.plc.outputs); }
    C.flow = f.meter.flow; C.pump = f.pump; C.ret = h.plc.outputs.XV301 || f.passing; C.spray = f.spray; C.leak = f.leaking[3];
    for (let z = 0; z < 4; z++) C.drip[z] = f.drip[z];
    for (let i = 0; i < 3; i++) { C.jugs[i] = f.jugs[i]; C.fans[i] = f.fans[i]; }
    C.dose[0] = h.plc.inputs.P311_FB; C.dose[1] = h.plc.inputs.P312_FB; C.dose[2] = h.plc.inputs.P313_FB;
    const now = performance.now();
    if (C.lvlPrev < 0 || now - C.lvlT > 1500) { C.rising = C.lvlPrev >= 0 && f.meter.level > C.lvlPrev + 0.05; C.lvlPrev = f.meter.level; C.lvlT = now; }
    C.sup = h.plc.outputs.XV201 && C.rising;
    C.level = f.meter.level; C.vent = f.vent; C.net = f.net; C.pad = f.pad_wet; C.fog = f.fog; C.wind = S.weather.wind;
    C.night = S.clock_min < 360 || S.clock_min > 1110;
    C.test = c.testing || ""; C.testLeft = c.test_left || 0;
    for (const a of ORDER) ALARMED[a] = false;
    for (const a of h.plc.alarms) if (a.active && ALARM_ASM[a.tag]) ALARMED[ALARM_ASM[a.tag]] = true;
    if (h.plc.alarms.some(a => a.active && (a.tag === "A17" || a.tag === "A18"))) for (const o of c.options || []) if (o.asm[0] === "z" && o.alarm) ALARMED[o.asm] = true;
    for (const a of ORDER) PIP[a] = "";
    const rank = {ok: 0, odd: 1, bad: 2};
    for (const cl of c.clues || []) if (!cl.pending && (!PIP[cl.asm] || rank[cl.flag] > rank[PIP[cl.asm]])) PIP[cl.asm] = cl.flag;
    drawStatic();
    render();
  }

  // ---------------------------------------------------------------- the side panel
  const yuniImg = () => { try { return Portrait.has("yuni") ? Portrait.url("yuni", "thinking") : ""; } catch { return ""; } };
  const dot = f => `<i style="background:${FLAGC[f] || "transparent"}"></i>`;
  function chips() {
    const key = JSON.stringify([ORDER.map(a => LOCK[a] ? 1 : 0), PIP, sel]);
    if (!changedKey("chips", key)) return;
    $("dgChips").innerHTML = ORDER.map(a => `<button class="btn sm ${LOCK[a] ? "lock" : ""}" data-asm="${a}" aria-pressed="${sel === a}" aria-label="${esc(META.diag.asm[a].name)}">${esc(SHORT[a])}${PIP[a] ? dot(PIP[a]) : ""}</button>`).join("");
  }
  const KEYS = {};
  const changedKey = (n, key) => { if (KEYS[n] === key) return false; KEYS[n] = key; return true; };
  function render() {
    if (!open || !S) return;
    chips();
    const c = ch(), tr = S.farm.trouble, live = c.active && tr && tr.house === H;
    const rung = c.rung || 0;
    const yh = `Kak Yuni <small>${"●".repeat(rung)}${"○".repeat(3 - rung)}</small>`;
    if ($("dgYuni").innerHTML !== yh) $("dgYuni").innerHTML = yh;
    $("dgYuni").disabled = !live; $("dgGo").disabled = !live || !(c.options || []).length; $("dgNotes").disabled = view === "notes" && !result;
    $("dgGo").title = $("dgGo").disabled && live ? L("Check a part first: Diagnose names a part a check or an alarm points at.") : "";
    $("dgNotes").textContent = c.clues && c.clues.length ? L("Notebook ({n})", {n: I18N.num(c.n)}) : L("Notebook");
    if (!live && !result) $("dgTitle").textContent = S.farm.repairs.some(q => q.house === H) ? L("TO REPAIR · {h}", {h: META.house_names[H]}) : L("ALL QUIET IN {h}", {h: META.house_names[H]});
    else if (tr) $("dgTitle").textContent = `${{roadblock: L("ROADBLOCK"), problem: L("PROBLEM"), practice: L("PRACTICE")}[tr.kind]} · ${META.house_names[H]}`;
    let html = "", key;
    if (result) { key = "res" + JSON.stringify([result, S.farm.repairs.length]); html = resultHtml(); }
    else if (view === "sheet" && sel) { key = JSON.stringify(["sheet", sel, c.clues && c.clues.filter(q => q.asm === sel), c.testing, live, sheetVals(sel), S.farm.tools, c.lend, yuniLine]); html = sheetHtml(sel, live); }
    else if (view === "pick" && live) { key = JSON.stringify(["pick", pick, c.options, c.clues && c.clues.length]); html = pickHtml(); }
    else { key = JSON.stringify(["notes", c.clues, yuniLine, live, tr && tr.kind, freshId, live ? 0 : S.farm.repairs]); html = notesHtml(live); }
    const P = $("dgPanel");
    if (P.dataset.key !== key) { P.dataset.key = key; P.innerHTML = html; }
  }
  function yuniBox() { return yuniLine ? `<div class="yuni"><img src="${yuniImg()}" alt=""><div><b>KAK YUNI</b><br>${esc(yuniLine)}</div></div>` : ""; }
  function notesHtml(live) {
    const c = ch();
    if (!live) {                                  // found but not repaired yet: the repair is still offered here
      const reps = S.farm.repairs.filter(q => q.house === H);
      if (reps.length) return `<h4>${esc(L("Found: still to repair"))}</h4>${reps.map(q => `<div class="res">${esc(typeof FT !== "undefined" && FT[q.fault] ? FT[q.fault].title : q.fault)}
        <div class="row" style="margin-top:4px">${q.missing.length ? `<button class="btn" data-dg="market">${esc(L("Get {x} at the market", {x: q.missing.map(nameOf).join(", ")}))}</button>`
          : `<button class="btn go" data-dg="repair" data-fault="${esc(q.fault)}">${esc(L("Repair now"))}</button>`}</div></div>`).join("")}`;
      return `<h4>${esc(L("Nothing to find here"))}</h4><div class="small">${esc(L("No problem is running in this greenhouse. The scene still shows it live: watch the water move."))}</div>`;
    }
    const rows = (c.clues || []).slice().reverse().map(q => `<div class="clue ${q.pending ? "pend" : ""} ${q.id === freshId ? "new" : ""}" data-clue="${q.asm}">${dot(q.flag)}
      <span><b>${micon(q.how)} ${esc(META.diag.asm[q.asm].name)} · ${esc(META.diag.methods[q.how])}</b><br>${esc(clueText(q))}</span></div>`).join("");
    const kind = S.farm.trouble.kind;
    return `${yuniBox()}<h4>${esc(L("NOTEBOOK"))}<span class="small">${esc(L("{n} checks", {n: I18N.num(c.n)}))}</span></h4>${rows ||
      `<div class="small">${esc(L("Tap a part in the picture (or a button above) and check it. Red outlines are where the PLC's alarms point. What you find is written here. Once a check or an alarm points at a part, Diagnose ▸ lets you name it."))}</div>`}
      <div class="row quit"><button class="btn sm" data-dg="quit">${esc(kind === "problem" ? L("Call the technician (−{n})", {n: I18N.num(META.callout_fee)}) : L("Give up"))}</button></div>`;
  }
  function sheetVals(a) {
    const h = hs(), p = h.plc, f = h.field, o = p.outputs, i = p.inputs;
    const on = v => v ? L("on") : L("off");
    const lvl = L("level {v} %", {v: fx(p.level, 0)});
    return {xv201: `DO ${on(o.XV201)} · ${lvl}`, t201: `${lvl} · LSL ${on(i.LSL201_OK)}`,
      p201: `DO ${on(o.P201)} · FB ${on(i.P201_FB)} · ${fx(p.flow, 0)} L/h`, strainer: `${fx(p.press, 2)} bar · ${fx(p.flow, 0)} L/h`,
      pt201: `${fx(p.press, 2)} bar`, ft201: `${fx(p.flow, 0)} L/h`, main: `${fx(p.flow, 0)} L/h · ${fx(p.press, 2)} bar`, xv301: `DO ${on(o.XV301)}`,
      z1: `DO ${on(o.XV401)} · ${L("ref {v} L/h", {v: h.sp.SP_FLOW_Z1})}`, z2: `DO ${on(o.XV402)} · ${L("ref {v} L/h", {v: h.sp.SP_FLOW_Z2})}`,
      z3: `DO ${on(o.XV403)} · ${L("ref {v} L/h", {v: h.sp.SP_FLOW_Z3})}`, z4: `DO ${on(o.XV404)} · ${L("ref {v} L/h", {v: h.sp.SP_FLOW_Z4})}`,
      ft402: L("drain today {v} L", {v: fx(p.drain, 0)}), tka: `LSL-311 ${on(i.LSL311_OK)}`, tkb: `LSL-312 ${on(i.LSL312_OK)}`, tkac: `LSL-313 ${on(i.LSL313_OK)}`,
      dosing: `A ${fx(p.dose[0], 0)} % · B ${fx(p.dose[1], 0)} % · ${L("acid {v} %", {v: fx(p.dose[2], 0)})}`, ait301: `EC ${fx(p.ec, 2)} · ${L("set {v}", {v: fx(h.sp.SP_EC, 2)})}`,
      ph: `pH ${fx(p.ph, 2)} · ${L("set {v}", {v: fx(h.sp.SP_PH, 2)})}`, sbox: `${fx(p.t_in)} °C · ${fx(p.rh, 0)} %`, at502: `${fx(p.co2, 0)} ppm`,
      vent: `${fx(p.vent, 0)} % · M511 ${on(i.M511_OK)}`, net: `${p.net} · M521 ${on(i.M521_OK)}`, fans: L("stage {n}", {n: p.fan_stage}),
      pad: `P531 ${on(o.P531)} · LSL-531 ${on(i.LSL531_OK)}`, fog: `P541 ${on(o.P541)} · FB ${on(i.P541_FB)}`,
      wx: `${fx(S.weather.t_out)} °C · ${fx(S.weather.wind)} m/s · RAIN_DRY ${on(i.RAIN_DRY)}`, cab: `${p.step_name} · ${p.clim}`}[a] || "";
  }
  function sheetHtml(a, live) {
    const D = META.diag, A = D.asm[a], c = ch();
    if (LOCK[a]) return `<h4>${esc(A.name)}<button class="btn sm" data-dg="back">◂</button></h4><div class="small">${ico("lock")} ${esc(L("Not installed: {u} in the Farm book.", {u: UPNAME[A.needs] || A.needs}))}</div>`;
    const mine = {};
    for (const q of c.clues || []) if (q.asm === a) mine[q.how] = q;
    const tools = S.farm.tools;
    const btn = how => {
      const need = D.tools[how], ladder = how === "look" && D.ladder.includes(a) && !tools.includes("ladder");
      const lent = need === "hand_meters" && c.lend && !tools.includes(need);
      const locked = need && !tools.includes(need) && !lent;
      const sub = how === "test" ? (c.testing === a ? `${c.test_left}s…` : L("20 s in MAN")) : locked ? (nameOf(need) === D.methods[how] ? L("at the market") : nameOf(need)) : lent ? L("Kak Yuni's") : ladder ? L("from the ground") : "";
      const q = mine[how];
      return `<button class="btn" data-how="${how}" ${!live || locked || (how === "test" && c.testing) ? "disabled" : ""}>${micon(how)} <span>${esc(D.methods[how])}${sub ? `<small>${locked ? ico("lock") + " " : ""}${esc(sub)}</small>` : ""}</span>${q ? `<em style="background:${q.pending ? "#9aa0c4" : FLAGC[q.flag]}"></em>` : ""}</button>`;
    };
    const found = A.methods.filter(m => mine[m]).map(m => `<div class="clue ${mine[m].pending ? "pend" : ""} ${mine[m].id === freshId ? "new" : ""}">${dot(mine[m].flag)}<span><b>${esc(D.methods[m])}</b> ${esc(clueText(mine[m]))}</span></div>`).join("");
    return `${yuniBox()}<h4>${esc(A.name)}<button class="btn sm" data-dg="back" aria-label="${esc(L("Back to the notebook"))}">◂ ${esc(L("Notebook"))}</button></h4>
      <div class="live">${esc(sheetVals(a))}</div><div class="meth">${A.methods.map(btn).join("")}</div>${found}`;
  }
  function pickHtml() {
    const c = ch(), opts = c.options || [], P = pick || (pick = {step: 1});
    const bestFlag = a => { let f = ""; for (const q of c.clues) if (q.asm === a && !q.pending && (!f || q.flag === "bad" || (q.flag === "odd" && f === "ok"))) f = q.flag; return f; };
    if (P.step === 1) return `<h4>${esc(L("Which part failed?"))}<button class="btn sm" data-dg="back">◂</button></h4>
      <div class="small">${esc(L("Only parts your checks or an alarm point at."))}</div>
      <div class="pick">${opts.map(o => `<button class="btn" data-pick="${o.asm}">${bestFlag(o.asm) ? dot(bestFlag(o.asm)) : o.alarm ? ico("warn") + " " : ""}${esc(o.name)}</button>`).join("")}</div>`;
    const o = opts.find(q => q.asm === P.asm);
    if (!o) { pick = {step: 1}; return pickHtml(); }
    if (P.step === 2) return `<h4>${esc(L("{part}: what failed?", {part: o.name}))}<button class="btn sm" data-dg="pickback">◂</button></h4>
      <div class="pick">${o.modes.map(([id, lab]) => `<button class="btn" data-mode="${id}">${esc(lab)}</button>`).join("")}</div>`;
    const rows = c.clues.filter(q => !q.pending).map(q => `<button class="btn ${P.ev.includes(q.id) ? "on" : ""}" data-ev="${q.id}">${dot(q.flag)}${esc(META.diag.methods[q.how])} · ${esc(SHORT[q.asm])}</button>`).join("");
    return `<h4>${esc(L("Which clues prove it?"))}<button class="btn sm" data-dg="pickback">◂</button></h4>
      <div class="small">${esc(o.name)}: <b>${esc(o.modes.find(m => m[0] === P.mode)[1])}</b>. ${esc(L("Tick up to three (optional): the right evidence earns a little more."))}</div>
      <div class="pick" style="margin:6px 0">${rows || `<span class="small">${esc(L("No checks yet."))}</span>`}</div>
      <button class="btn go" data-dg="confirm" style="width:100%;min-height:44px">${esc(L("That's it: diagnose"))}</button>`;
  }
  function resultHtml() {
    const r = result, sc = r.score, ok = r.correct, why = r.why || [];
    const rep = S.farm.repairs.find(q => q.house === H && q.fault === r.fault);
    const proved = sc && ok ? (r.clues || []).filter(q => sc.your_clues.includes(q.id)) : [];
    const acts = `<div class="row" style="margin:6px 0">${ok && rep ? (rep.missing.length ? `<button class="btn" data-dg="market">${esc(L("Get {x} at the market", {x: rep.missing.map(nameOf).join(", ")}))}</button>`
        : `<button class="btn go" data-dg="repair">${esc(L("Repair now"))}</button>`) : ""}<button class="btn" data-dg="close">${esc(L("Close"))}</button></div>`;
    const gave = r.answered === "(gave up)";
    const head = ok ? `${ico("check")} ${esc(r.asm_name)}: ${esc(r.mode)}` : `${gave ? "" : "✘ "}${esc(gave ? L("Called off.") : L("Not it."))} ${esc(L("It was {part}: {mode}", {part: r.asm_name, mode: r.mode}))}`;
    return `<h4><span>${head}</span></h4>${sc && ok ? `<div class="stars" aria-label="${esc(L("{n} stars", {n: I18N.num(sc.stars)}))}">${"★".repeat(sc.stars)}${"☆".repeat(3 - sc.stars)}</div>` : ""}
      ${r.bonus ? `<div>${esc(L("+{n} coins sleuth bonus", {n: I18N.num(r.bonus)}))}</div>` : r.xp ? `<div>+${r.xp} xp</div>` : ""}
      ${!ok && r.kind === "problem" ? `<div class="small">${esc(L("The technician came and fixed it (−{n}).", {n: I18N.num(META.callout_fee)}))}</div>` : ""}
      ${acts}
      <div class="chain"><div><b>${esc(L("Cause"))}</b><br>${esc(why[0] || "")}</div><span>▸</span><div><b>${esc(L("Mechanism"))}</b><br>${esc(why[1] || "")}</div><span>▸</span><div><b>${esc(L("Symptom"))}</b><br>${esc(why[2] || "")}</div></div>
      ${proved.length ? `<div><b>${esc(L("Your clues that proved it"))}</b>${proved.map(q => `<div class="clue">${dot(q.flag)}<span>${esc(clueText(q))}</span></div>`).join("")}</div>` : ""}
      ${sc && sc.missed.length ? `<div class="small" style="margin-top:4px"><b>${esc(L("Other checks that would have shown it:"))}</b> ${sc.missed.map(m => esc(m.text)).join(" · ")}</div>` : ""}
      ${sc ? `<div class="small">${esc(L("Checks {n} · a pro needs {p}", {n: I18N.num(sc.n), p: I18N.num(sc.par)}))}${r.hints ? ` · ${esc(L("hints {n}", {n: I18N.num(r.hints)}))}` : ""}</div>` : ""}
`;
  }

  // ---------------------------------------------------------------- input
  function choose(a, focusHow) {
    sel = a; view = "sheet"; pick = null; result = null;   // leaving the result card: the repair stays in the notebook
    if (LOCK[a]) toast(L("{n}: not installed yet", {n: META.diag.asm[a].name}));
    else sfx.click();
    render();
    if (focusHow) { const b = $("dgPanel").querySelector(`[data-how="${focusHow}"]`); if (b) b.focus(); }
  }
  function at(e) { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * lay.W, (e.clientY - b.top) / b.height * lay.H]; }
  cv.addEventListener("pointerdown", e => {
    const [px, py] = at(e);
    let best = null, bd = 1e9;
    for (const [a, hx, hy, hw, hh] of hits) if (px >= hx && px <= hx + hw && py >= hy && py <= hy + hh) {
      const [rx, ry, rw, rh] = lay.r[a], d = Math.hypot(px - rx - rw / 2, py - ry - rh / 2);
      if (d < bd) { bd = d; best = a; }
    }
    if (best) choose(best);
  });
  $("dgChips").addEventListener("click", e => { const b = e.target.closest("[data-asm]"); if (b) choose(b.dataset.asm); });
  $("dgPanel").addEventListener("click", e => {
    const t = e.target.closest("button,[data-clue]");
    if (!t) return;
    const d = t.dataset, c = ch();
    if (d.how) {
      if (d.how === "test") { send({cmd: "challenge", action: "inspect", asm: sel, how: "test", house: H}); return; }
      send({cmd: "challenge", action: "inspect", asm: sel, how: d.how, house: H});
    } else if (d.clue) choose(d.clue);
    else if (d.pick) { pick = {step: 2, asm: d.pick}; sel = d.pick; render(); }
    else if (d.mode) { pick = {...pick, step: 3, mode: d.mode, ev: []}; render(); }
    else if (d.ev) { const ev = pick.ev, i = ev.indexOf(d.ev); if (i >= 0) ev.splice(i, 1); else if (ev.length < 3) ev.push(d.ev); render(); }
    else if (d.dg === "confirm") send({cmd: "challenge", action: "answer", asm: pick.asm, mode: pick.mode, evidence: pick.ev, house: H});
    else if (d.dg === "pickback") { pick = pick.step === 3 ? {step: 2, asm: pick.asm} : {step: 1}; render(); }
    else if (d.dg === "back") { view = "notes"; sel = null; render(); }
    else if (d.dg === "quit") {
      if (S.farm.trouble.kind === "problem" && !confirm(L("Call the technician? It costs {n} coins and you learn what it was.", {n: I18N.num(META.callout_fee)}))) return;
      send({cmd: "challenge", action: "quit", house: H});
    }
    else if (d.dg === "repair") { const f = d.fault || result.fault; close(); Games.play(f, H); }
    else if (d.dg === "market") { close(); mtab = "tools"; openPop("market"); }
    else if (d.dg === "close") close();
  });
  $("dgYuni").onclick = () => {
    const c = ch();
    if ((c.rung || 0) >= 3) { yuniLine = L("That's all I can tell you. If you're stuck, I can come and fix it, but it costs the call-out."); view = "notes"; render(); return; }
    send({cmd: "challenge", action: "hint", house: H});
  };
  $("dgNotes").onclick = () => { view = "notes"; sel = null; pick = null; result = null; render(); };
  $("dgGo").onclick = () => { view = "pick"; pick = {step: 1}; render(); };
  $("dgX").onclick = () => close();
  box.addEventListener("click", e => { if (e.target === box) close(); });    // a tap on the dim round the window
  const relayout = () => { if (open) fit(); };   // the panel keeps its scroll and its focus
  addEventListener("resize", relayout);
  UI.on("layout", relayout);
  slider($("dgChips"));                             // drag, wheel and edge fades, as on the other strips (app.js)
  const back = () => { if (result || view === "notes") close(); else { view = "notes"; sel = null; pick = null; render(); } };   // Escape / Android back: one step
  addEventListener("keydown", e => {                // while the window is open its keys stay here, not with the farmer
    if (!open) return;
    if (e.key === "Escape") back();                 // (the window stack in ui.js normally gets Escape first and calls back())
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const i = ORDER.indexOf(sel), n = (i + (e.key === "ArrowRight" ? 1 : -1) + ORDER.length) % ORDER.length;
      choose(ORDER[i < 0 ? 0 : n]); const b = $("dgChips").querySelector(`[data-asm="${ORDER[i < 0 ? 0 : n]}"]`); if (b) b.scrollIntoView({block: "nearest", inline: "nearest"});
    } else if ((e.key === "Enter" || e.key === " " || e.key === "e") && e.target === cv && sel) choose(sel);
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  // ---------------------------------------------------------------- replies from the sim
  function reply(c, r) {
    if (c.cmd !== "challenge" || !r) return;
    if (!r.ok) return;
    if (c.action === "inspect" && r.clue) {
      freshId = r.clue.id;
      const f = r.clue.flag;
      if (r.clue.pending) sfx.click();
      else tone({f: f === "ok" ? 880 : f === "odd" ? 620 : 330, f2: f === "bad" ? 220 : undefined, type: "square", dur: 0.09, vol: 0.05});
      if (open) render();
    } else if (r.testing) { sfx.click(); }
    else if (r.hint) {
      yuniLine = r.hint.text;
      if (r.hint.asm) { pulse = r.hint.asm; pulseT = performance.now(); }
      if (open) { if (r.hint.rung === 2 && r.hint.how) choose(r.hint.asm, r.hint.how); else { view = "notes"; render(); } }
    } else if (r.close) {
      yuniLine = L("Right part. Look again at how it failed: the second try counts a bit less.");
      tone({f: 660, f2: 520, type: "triangle", dur: 0.2, vol: 0.06}); view = "notes"; pick = null; render();
    } else if (r.result) {
      result = {...r.result, kind: (S.farm.trouble || {}).kind || "problem"}; yuniLine = null; pick = null;
      if (r.result.correct) sfx.fanfare(); else sfx.buzz && sfx.buzz();
      if (!open) { if (c.house == null) { result = null; return; } openWin(c.house); }   // given up on a panel: no window pops open
      else render();
    }
  }

  function openWin(h, asm) {
    H = h; open = true; box.hidden = false; last = 0;
    if (typeof closePop === "function") closePop();
    fit(); onState();
    if (asm) choose(asm); else render();
    fit();                                          // again, now the chips and the buttons have their real height
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    UI.layer.push("dg", {el: box, close: back, focus: cv});
    cv.focus({preventScroll: true});
  }
  function close() {
    open = false; box.hidden = true; cancelAnimationFrame(raf); result = null; view = "notes"; sel = null; pick = null; pulse = null;
    UI.layer.pop("dg");
    if (window.Notify) Notify.refresh();
  }
  const api = {
    open(h, asm) {
      const tr = S && S.farm.trouble;
      if (h == null) h = tr ? tr.house : 0;
      if (!tr || tr.house !== h) result = null;
      if (tr && tr.house !== h) h = tr.house;      // the problem is in another greenhouse: go there
      yuniLine = null; view = "notes";
      openWin(h, asm);
    },
    close, isOpen: () => open, onState, reply, frameMs: 0,
    _hit: () => { const b = cv.getBoundingClientRect(); return hits.map(([a, hx, hy, w, h]) => ({asm: a, x: b.left + hx * k, y: b.top + hy * k, w: w * k, h: h * k})); },
    _state: () => ({sel, view, pick, result, rot, dashOff, k, lay: lay === PORT ? "port" : "land"}),
  };
  return api;
})();
window.Diagnose = Diagnose;              // a top-level const is not a window property; the other scripts look for window.Diagnose
