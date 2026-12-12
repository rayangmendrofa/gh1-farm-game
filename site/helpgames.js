// GH-1 farm: the helping mini-games, one for each villager you can spend time with (see games.js for the frame).
// Each is a short job done side by side with a neighbour: plant rice, take honey, steady a ladder, retell a story,
// fly a kite, catch catfish, milk a cow, start a tractor, sort stock, mind a stall, drive the bus; and for the story folk:
// ride the post round, sing in the choir, mend nets, answer logic gates in class, weigh babies, pour kopi. Original pixel art drawn in code.
"use strict";
{
  const {W, H, ctx: x, r, rnd, shuffle, ring, line, L, D, alpha, oval, shadow, box, bolt, wireV, core, glass, ticks, brackets, tex, seeded, plant, S2,
         status, mistake, win, lose, slips} = Games.kit;
  const INK = "#10131c", PAPER = "#fbf7ea";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fire = k => k === " " || k === "e" || k === "Enter";
  const isL = k => k === "ArrowLeft" || k === "a", isR = k => k === "ArrowRight" || k === "d";
  const SFX = {
    pop: () => tone({f: 700, f2: 1050, type: "square", dur: 0.05, vol: 0.04}),
    plop: () => { tone({f: 380, f2: 140, dur: 0.12, vol: 0.09}); hiss({dur: 0.08, vol: 0.04, filter: ["lowpass", 1400]}); },
    splash: () => hiss({dur: 0.22, vol: 0.06, filter: ["bandpass", 1800], q: 0.6}),
    puff: () => hiss({dur: 0.3, vol: 0.05, filter: ["lowpass", 700], q: 0.7}),
    note: k => tone({f: [392, 440, 523, 587, 659, 784][k % 6], type: "triangle", dur: 0.28, vol: 0.08}),
    coin: () => { tone({f: 988, type: "square", dur: 0.06, vol: 0.04}); tone({f: 1319, type: "square", dur: 0.12, vol: 0.04, at: 0.06}); },
    moo: () => tone({f: 150, f2: 105, type: "sawtooth", dur: 0.6, vol: 0.05, filter: ["lowpass", 600], vib: 5}),
    bang: () => { hiss({dur: 0.35, vol: 0.12, filter: ["lowpass", 500]}); tone({f: 90, f2: 40, type: "square", dur: 0.2, vol: 0.08}); },
    crank: () => tone({f: 70, f2: 55, type: "sawtooth", dur: 0.5, vol: 0.06, filter: ["lowpass", 400], trem: 14}),
    roar: () => tone({f: 55, f2: 80, type: "sawtooth", dur: 1.2, vol: 0.07, filter: ["lowpass", 500], trem: 22}),
    squirt: () => hiss({dur: 0.09, vol: 0.05, filter: ["highpass", 3000]}),
    beat: () => tone({f: 1500, type: "sine", dur: 0.03, vol: 0.02}),
    ding: () => { tone({f: 1175, type: "sine", dur: 0.25, vol: 0.06}); tone({f: 880, type: "sine", dur: 0.35, vol: 0.06, at: 0.18}); },
  };

  // ------------------------------------------------------------------ people, words, bubbles, bars
  const spr = (id, fx, fy, dir = "down", pose = "idle", f = 0, sc = 1, sh = 0.3) => {   // a villager, feet at (fx, fy)
    if (!window.Farmer) return;
    const c = Farmer.sprite(id, dir, pose, f, "");
    if (sh) shadow(fx, fy, 6 * sc, 1.5 * sc, sh);
    const sm = x.imageSmoothingEnabled; x.imageSmoothingEnabled = false;
    x.drawImage(c, Math.round(fx - 15.5 * sc), Math.round(fy - 32 * sc), 32 * sc, 36 * sc);
    x.imageSmoothingEnabled = sm;
  };
  const reflect = (id, fx, wy, dir, pose, f, t, a = 0.3) => {    // a wavy mirror image under the waterline wy (sprite drawn with feet at wy + 2)
    if (!window.Farmer) return;
    const c = Farmer.sprite(id, dir, pose, f, ""), ox = Math.round(fx - 15.5);
    alpha(a, () => { for (let j = 0; j < 27; j++) { const wob = Math.round(Math.sin(t / 240 + j * 0.8) * Math.min(1.5, j / 9)); x.drawImage(c, 0, 30 - j, 32, 1, ox + wob, wy + j, 32, 1); } });
  };
  const FONT = {
    A: ".#./#.#/###/#.#/#.#", B: "##./#.#/##./#.#/##.", C: ".##/#../#../#../.##", D: "##./#.#/#.#/#.#/##.", E: "###/#../##./#../###",
    F: "###/#../##./#../#..", G: ".##/#../#.#/#.#/.##", H: "#.#/#.#/###/#.#/#.#", I: "###/.#./.#./.#./###", J: "..#/..#/..#/#.#/.#.",
    K: "#.#/#.#/##./#.#/#.#", L: "#../#../#../#../###", M: "#...#/##.##/#.#.#/#...#/#...#", N: "#..#/##.#/#.##/#..#/#..#", O: ".#./#.#/#.#/#.#/.#.",
    P: "##./#.#/##./#../#..", Q: ".#./#.#/#.#/##./.##", R: "##./#.#/##./#.#/#.#", S: ".##/#../.#./..#/##.", T: "###/.#./.#./.#./.#.",
    U: "#.#/#.#/#.#/#.#/###", V: "#.#/#.#/#.#/#.#/.#.", W: "#...#/#...#/#.#.#/##.##/#...#", X: "#.#/#.#/.#./#.#/#.#", Y: "#.#/#.#/.#./.#./.#.",
    Z: "###/..#/.#./#../###", 0: "###/#.#/#.#/#.#/###", 1: ".#./##./.#./.#./###", 2: "##./..#/.#./#../###", 3: "##./..#/.#./..#/##.",
    4: "#.#/#.#/###/..#/..#", 5: "###/#../##./..#/##.", 6: ".##/#../###/#.#/###", 7: "###/..#/.#./.#./.#.", 8: "###/#.#/###/#.#/###",
    9: "###/#.#/###/..#/##.", "!": "#/#/#/./#", "?": "##./..#/.#./.../.#.", ".": "./././././#", "'": "#/#/././.", "-": ".../.../###/.../...", "<": "..#/.#./#../.#./..#", ">": "#../.#./..#/.#./#..", "/": "..#/..#/.#./#../#..", ":": "./#/./#/.",
  };
  const GL = {}; for (const k in FONT) GL[k] = FONT[k].split("/");
  const EN = I18N.lang === "en", up = s => (EN ? s : I18N.clean(s)).toUpperCase();
  const spells = s => EN || [...up(s)].every(ch => ch === " " || GL[ch]);
  const SCRIPT = {};
  const SK = 3;                                      // letters the 5-pixel font lacks (Thai): written at 3x, and a game pixel is on when
  function scriptImg(s, col) {                       // 2 of its 9 sub-pixels are, so thin strokes, tone marks, ! and · survive at 7 px
    const k = s + "|" + col; if (SCRIPT[k]) return SCRIPT[k];   // made once per string and colour (only hoisted labels come here)
    const font = `${7 * SK}px ${I18N.SCRIPT_STACK}`, m = canvas2(1, 1).getContext("2d"); m.font = font;
    const w = Math.max(1, Math.ceil(m.measureText(s).width / SK)), big = canvas2(w * SK, 10 * SK), q = big.getContext("2d");
    q.font = font; q.fillStyle = "#000"; q.fillText(s, 0, 7 * SK);
    const a = q.getImageData(0, 0, w * SK, 10 * SK).data, c = canvas2(w, 10), cq = c.getContext("2d");
    cq.fillStyle = col;
    for (let y = 0; y < 10; y++) for (let x0 = 0; x0 < w; x0++) {
      let n = 0;
      for (let j = 0; j < SK; j++) for (let i = 0; i < SK; i++) n += a[((y * SK + j) * w * SK + x0 * SK + i) * 4 + 3] >= 115;
      if (n >= 2) cq.fillRect(x0, y, 1, 1);
    }
    return SCRIPT[k] = c;
  }
  const tw = s => spells(s) ? [...up(s)].reduce((a, ch) => a + (GL[ch] ? GL[ch][0].length : 2) + 1, -1) : scriptImg(s, INK).width;
  const txt = (s, x0, y0, col, sh = null) => {      // a tiny 5-pixel-high font, with an optional drop shadow
    const b = Math.round(y0);
    if (!spells(s)) { for (const pass of sh ? [sh, col] : [col]) { const d = pass === col ? 0 : 1; x.drawImage(scriptImg(s, pass), Math.round(x0) + d, b - 2 + d); } return; }
    for (const pass of sh ? [sh, col] : [col]) {
      let a = Math.round(x0); const d = pass === col ? 0 : 1;
      for (const ch of up(s)) {
        const g = GL[ch]; if (!g) { a += 3; continue; }
        g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === "#") r(a + i + d, b + j + d, 1, 1, pass); });
        a += g[0].length + 1;
      }
    }
  };
  const bubble = (cx, bot, w, h, tx = cx) => {       // a speech bubble whose tail points down at (tx, bot + 2)
    const a = Math.round(cx - w / 2), b = Math.round(bot - h), t0 = Math.round(tx);
    alpha(0.28, () => r(a + 2, b + 2, w, h, "#000000"));
    r(a + 1, b, w - 2, h, INK); r(a, b + 1, w, h - 2, INK);
    r(a + 1, b + 1, w - 2, h - 2, PAPER); r(a + 2, b + 1, w - 4, 1, "#ffffff"); r(a + 1, b + h - 2, w - 2, 1, "#e4dcc4");
    r(t0 - 1, bot - 2, 3, 2, PAPER);
    r(t0 - 2, bot, 1, 1, INK); r(t0 - 1, bot, 3, 1, PAPER); r(t0 + 2, bot, 1, 1, INK);
    r(t0 - 1, bot + 1, 1, 1, INK); r(t0, bot + 1, 1, 1, PAPER); r(t0 + 1, bot + 1, 1, 1, INK); r(t0, bot + 2, 1, 1, INK);
  };
  const bar = (a, b, w, h, f, col, bg = "#1d232a") => {   // a sunken meter
    r(a - 1, b - 1, w + 2, h + 2, INK); r(a, b, w, h, bg); r(a, b, w, 1, D(bg, 0.4));
    const fw = Math.round(w * clamp(f, 0, 1));
    if (fw > 0) { r(a, b, fw, h, col); r(a, b, fw, 1, L(col, 0.5)); if (h > 2) r(a, b + h - 1, fw, 1, D(col, 0.3)); }
  };
  const plate = (a, b, w, h) => { alpha(0.55, () => r(a, b, w, h, "#10131c")); r(a, b, w, 1, "#ffffff22"); };
  const hint = (s, a, b) => { const w = tw(s) + 6; if (!EN) a = Math.max(1, Math.min(a, W - 1 - w)); plate(a, b, w, 9); txt(s, a + 3, b + 2, "#fff4c0", INK); };   // a longer translation stays on the picture
  // the canvas words, looked up once (the language is fixed for a page load)
  const LB = {
    nextRow: t("NEXT ROW"), getReady: t("GET READY"), bees: t("BEES"), tapPuff: t("TAP: PUFF"), holdLift: t("HOLD: LIFT"), wiring: t("WIRING"),
    holdLeft: t("< HOLD LEFT"), holdRight: t("HOLD RIGHT >"), wind: t("WIND"), reelIn: t("HOLD: REEL IN"), catch: t("CATCH"), waitBite: t("WAIT FOR THE BITE..."),
    tapNow: t("TAP NOW!"), moo: t("MOO"), pump: t("PUMP"), key: t("KEY"), tapPump: t("TAP LEFT: PUMP"), tapKey: t("TAP RIGHT: KEY"), city: t("CITY"), local: t("LOCAL"),
    brake: t("HOLD TO BRAKE AT THE SIGN"), flag: t("TAP WHEN A RED FLAG IS IN THE RING"), lane: t("TAP A LINE, OR UP / DOWN"), mend: t("TAP A HOLE TO MEND IT"),
    off: t("OFF"), on: t("ON"), waa: t("WAA"), slide: t("HOLD LEFT / RIGHT TO SLIDE"), pour: t("HOLD TO POUR, STOP BEFORE THE LINE"),
  };
  LB.cityLocal = `< ${LB.city}    ${LB.local} >`;
  const sparkle = (sx, sy, t, col = "#fff4c0") => { const k = Math.floor(t / 90) % 3; r(sx, sy - 1 - k, 1, 3 + k * 2, col); r(sx - 1 - k, sy, 3 + k * 2, 1, col); r(sx, sy, 1, 1, "#ffffff"); };

  // ------------------------------------------------------------------ little pictures: goods, symbols, catfish (16 x 16, outlined, kept)
  const ART = {
    stone(p) { const c = "#9a9e9c";
      p(5, 3, 6, 11, c); p(6, 2, 4, 1, c); p(7, 1, 2, 1, c); p(5, 3, 1, 11, L(c, 0.35)); p(6, 2, 1, 1, L(c, 0.35)); p(7, 1, 1, 1, L(c, 0.45)); p(6, 3, 1, 4, L(c, 0.18));
      p(10, 3, 1, 11, D(c, 0.35)); p(9, 2, 1, 1, D(c, 0.2)); p(7, 6, 1, 3, D(c, 0.3)); p(8, 9, 1, 2, D(c, 0.3)); p(6, 11, 2, 1, "#6a8a3a"); p(9, 5, 1, 1, "#6a8a3a");
      p(2, 14, 12, 1, "#5f8a3a"); p(3, 13, 2, 1, "#7cb04a"); p(11, 13, 2, 1, "#7cb04a"); },
    pig(p, e) { const c = "#c98d7c";
      e(7, 9, 5.5, 3.4, c); e(6, 7.5, 4, 1.4, L(c, 0.3)); e(7, 11, 4.5, 1.3, D(c, 0.2));
      p(11, 6, 3, 5, c); p(11, 6, 3, 1, L(c, 0.3)); p(14, 8, 1, 2, D(c, 0.2)); p(14, 8, 1, 1, "#7a4a3a"); p(11, 5, 2, 1, D(c, 0.35)); p(12, 7, 1, 1, INK);
      for (const a of [4, 6, 9, 11]) p(a, 12, 1, 2, D(c, 0.4)); p(1, 7, 1, 1, D(c, 0.3)); p(2, 8, 1, 1, D(c, 0.3)); },
    necklace(p) { const g = "#e8b830";
      for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10, bx = Math.round(8 + Math.cos(a) * 5.5), by = Math.round(4 + Math.sin(a) * 7); p(bx - 1, by - 1, 2, 2, g); p(bx - 1, by - 1, 1, 1, L(g, 0.6)); }
      p(6, 11, 4, 4, g); p(6, 11, 4, 1, L(g, 0.5)); p(6, 11, 1, 4, L(g, 0.3)); p(9, 12, 1, 3, D(g, 0.35)); p(7, 14, 2, 1, D(g, 0.35)); p(7, 12, 2, 2, "#c8403a"); p(7, 12, 1, 1, "#ff9a8a"); },
    boat(p) { const h = "#c8553d";
      p(8, 1, 1, 10, "#6a4a2a"); for (let j = 0; j < 8; j++) { const w = Math.min(5, 1 + Math.floor(j * 0.75)); p(9, 2 + j, w, 1, j < 2 ? "#fff6e0" : "#f2e8cc"); p(8 + w, 2 + j, 1, 1, "#c9bc98"); }
      p(1, 9, 2, 1, h); p(13, 9, 2, 1, h); p(2, 10, 12, 2, h); p(2, 10, 12, 1, L(h, 0.35)); p(3, 12, 10, 1, D(h, 0.4)); p(4, 11, 8, 1, "#f2c14e");
      p(1, 14, 5, 1, "#4a9ad8"); p(8, 14, 6, 1, "#4a9ad8"); p(3, 13, 3, 1, "#9fd4f5"); },
    house(p, e) { const th = "#7a5a3a", wd = "#b07a4a";
      e(8, 5, 6.5, 4.2, th); p(2, 5, 12, 3, th); p(4, 2, 5, 1, L(th, 0.3)); p(3, 3, 2, 2, L(th, 0.25)); for (let a = 3; a < 14; a += 2) p(a, 6, 1, 2, D(th, 0.25));
      p(1, 8, 14, 1, D(th, 0.35)); p(3, 9, 10, 2, wd); p(3, 9, 10, 1, L(wd, 0.3)); p(7, 9, 2, 1, INK);
      for (const a of [3, 6, 9, 12]) p(a, 11, 1, 4, "#5a3a20"); p(4, 12, 1, 1, "#5a3a20"); p(5, 13, 1, 1, "#5a3a20"); p(10, 12, 1, 1, "#5a3a20"); p(11, 13, 1, 1, "#5a3a20"); p(1, 14, 14, 1, "#6a8a3a"); },
    drum(p, e) { const b = "#a8432f";
      p(3, 5, 10, 8, b); p(3, 5, 2, 8, L(b, 0.25)); p(11, 5, 2, 8, D(b, 0.3)); e(8, 13, 5, 1.6, D(b, 0.35));
      for (let a = 3; a < 13; a++) p(a, 6 + Math.abs(((a - 3) % 4) - 2) * 2, 1, 1, "#efe2c0");
      e(8, 4.5, 5, 1.8, "#efe2c0"); p(5, 4, 3, 1, "#ffffff"); p(10, 5, 2, 1, "#c9bc98"); p(12, 1, 1, 1, "#8a5a2b"); p(13, 2, 1, 1, "#8a5a2b"); p(14, 3, 1, 1, "#8a5a2b"); p(11, 0, 1, 1, "#e8d4a0"); },
    paint(p, e) { const m = "#b4bcc4", b = "#3a6fd8";
      p(4, 2, 8, 1, "#5d6672"); p(3, 3, 1, 2, "#5d6672"); p(12, 3, 1, 2, "#5d6672");
      p(3, 5, 10, 9, m); p(3, 5, 2, 9, L(m, 0.35)); p(11, 5, 2, 9, D(m, 0.3)); p(3, 8, 10, 4, b); p(3, 8, 2, 4, L(b, 0.3)); p(11, 8, 2, 4, D(b, 0.3)); p(6, 9, 4, 2, "#f4f5f7");
      e(8, 5, 5, 1.4, "#8a939c"); p(5, 4, 6, 1, "#d7dde2"); p(5, 5, 1, 3, b); p(9, 5, 1, 2, b); p(12, 5, 1, 4, D(b, 0.2)); },
    radio(p) { const c = "#b8432f";
      for (let k = 0; k < 4; k++) p(11 + k, 4 - k, 1, 1, "#c3c9ce"); p(14, 0, 1, 1, "#ffffff"); p(4, 3, 6, 1, "#3a2a22"); p(4, 4, 1, 1, "#3a2a22"); p(9, 4, 1, 1, "#3a2a22");
      p(1, 5, 14, 9, c); p(1, 5, 14, 1, L(c, 0.4)); p(1, 6, 1, 8, L(c, 0.2)); p(1, 13, 14, 1, D(c, 0.4)); p(14, 6, 1, 7, D(c, 0.25));
      p(2, 7, 6, 5, "#3a2a22"); for (let a = 3; a < 8; a += 2) for (let b = 8; b < 12; b += 2) p(a, b, 1, 1, "#8a6a5a");
      p(9, 7, 5, 3, "#f2e8b0"); p(9, 7, 5, 1, "#fff8d8"); p(11, 7, 1, 3, "#c8403a"); p(9, 11, 2, 2, "#e8ecef"); p(12, 11, 2, 2, "#e8ecef"); p(10, 12, 1, 1, "#8a939c"); p(13, 12, 1, 1, "#8a939c"); },
    tea(p, e) { const c = "#c8403a", g = "#e8b830";
      p(4, 3, 8, 11, c); p(4, 3, 2, 11, L(c, 0.3)); p(10, 3, 2, 11, D(c, 0.3)); p(4, 4, 8, 1, g); p(4, 12, 8, 1, g); p(4, 4, 2, 1, L(g, 0.4)); p(4, 12, 2, 1, L(g, 0.4));
      e(8, 3, 4, 1.3, D(g, 0.15)); p(5, 2, 6, 1, L(g, 0.5)); p(7, 7, 3, 2, "#4f9a3a"); p(6, 8, 1, 1, "#4f9a3a"); p(8, 7, 1, 1, "#a7e8b0"); p(7, 9, 1, 1, "#2f6a2a"); p(6, 10, 4, 1, "#f2e8cc"); },
    fish(p, e) { const c = "#7a9ab8";
      e(7, 8, 5.5, 3, c); e(7, 9.6, 4.5, 1.4, L(c, 0.45)); e(7, 6.4, 4.5, 1.2, D(c, 0.3));
      p(12, 6, 1, 5, c); p(13, 5, 1, 2, c); p(13, 9, 1, 2, c); p(14, 4, 1, 2, D(c, 0.2)); p(14, 10, 1, 2, D(c, 0.2));
      p(3, 7, 1, 1, INK); p(5, 7, 1, 3, D(c, 0.35)); p(7, 4, 3, 1, D(c, 0.3)); p(6, 7, 3, 1, "#e8f4ff"); },
    egg(p, e) { const c = "#f1e4c8";
      p(1, 13, 14, 2, "#a8865a"); p(1, 13, 14, 1, "#c9a36a");
      const one = (cx, cy) => { e(cx, cy, 2.6, 3.3, D(c, 0.25)); e(cx - 0.4, cy - 0.4, 2.2, 2.9, c); p(Math.round(cx) - 2, Math.round(cy) - 2, 1, 2, "#ffffff"); };
      one(8, 6); one(5, 10); one(11, 10); },
    mango(p, e) { e(8, 9, 5, 4.6, "#e8a030"); e(6.5, 9, 3.5, 3.6, "#f2c14e"); e(11, 10.5, 2.4, 2.6, "#d8602f"); p(5, 7, 2, 1, "#fff0a8"); p(5, 8, 1, 1, "#fff0a8");
      p(8, 3, 1, 2, "#6a4a2a"); p(9, 2, 4, 2, "#4f9a3a"); p(10, 2, 2, 1, "#8ad06a"); p(12, 4, 1, 1, "#2f6a2a"); },
    chilli(p) {
      const one = (ox, oy, c) => { for (let k = 0; k < 10; k++) { const cy = oy + Math.round(Math.sin(k / 9 * 2.4) * 3), th = k < 7 ? 2 : 1; p(ox + k, cy, 1, th, c); if (th > 1) { p(ox + k, cy, 1, 1, L(c, 0.4)); p(ox + k, cy + 1, 1, 1, D(c, 0.15)); } } p(ox - 2, oy - 1, 2, 2, "#4f9a3a"); p(ox - 3, oy - 2, 1, 1, "#2f6a2a"); };
      one(4, 3, "#d8302a"); one(4, 8, "#e8432f"); },
    banana(p) { const c = "#f2d040";
      p(1, 5, 2, 6, "#8a6a2a"); p(1, 5, 1, 6, "#a8865a");
      for (let f = 0; f < 3; f++) for (let k = 0; k < 11; k++) { const bx = 3 + k, by = 3 + f * 3 + Math.round(2 - 2 * Math.pow((k - 5) / 5, 2)); p(bx, by, 1, 3, D(c, 0.2)); p(bx, by, 1, 2, c); p(bx, by, 1, 1, L(c, 0.45)); if (k === 10) p(bx, by, 1, 2, "#6a4a2a"); } },
    coconut(p, e) { const c = "#7a4a2a";
      e(8, 9, 5.5, 5, c); e(6.5, 7.5, 3, 2.5, L(c, 0.22)); for (let k = 0; k < 9; k++) p(4 + (k * 5) % 9, 6 + (k * 3) % 7, 1, 1, D(c, 0.35));
      p(6, 6, 1, 1, "#2a1608"); p(8, 6, 1, 1, "#2a1608"); p(7, 8, 1, 1, "#2a1608"); p(5, 5, 1, 1, L(c, 0.55)); p(7, 3, 2, 1, "#5a8a3a"); },
    catfish(p, e) { const c = "#5a5448";
      e(8, 8.5, 6, 2.6, c); e(4, 8.5, 3, 3, c); e(8, 10, 5, 1, "#a89a80"); p(4, 6, 8, 1, D(c, 0.3)); p(6, 5, 7, 1, D(c, 0.15)); p(13, 7, 2, 4, D(c, 0.15)); p(14, 6, 1, 1, D(c, 0.15)); p(14, 11, 1, 1, D(c, 0.15));
      p(5, 7, 5, 1, L(c, 0.3)); p(3, 7, 1, 1, "#e8d8a0"); p(1, 10, 2, 1, "#3a3530"); p(1, 11, 1, 1, "#3a3530"); p(2, 6, 1, 1, "#3a3530"); p(1, 5, 1, 1, "#3a3530"); },
  };
  const ICO = {};
  function icon(name) {
    if (ICO[name]) return ICO[name];
    const c = canvas2(16, 16), q = c.getContext("2d");
    const p = (a, b, w, h, col) => { q.fillStyle = col; q.fillRect(a, b, w, h); };
    const e = (cx, cy, rx, ry, col) => { q.fillStyle = col; q.beginPath(); q.ellipse(cx, cy, rx, ry, 0, 0, 7); q.fill(); };
    ART[name](p, e);
    const d = q.getImageData(0, 0, 16, 16), a = d.data;
    for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0;
    const o = new Uint8ClampedArray(a), on = (i, j) => i >= 0 && j >= 0 && i < 16 && j < 16 && a[(j * 16 + i) * 4 + 3];
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
      const k = (j * 16 + i) * 4;
      if (!a[k + 3] && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) { o[k] = 16; o[k + 1] = 19; o[k + 2] = 28; o[k + 3] = 255; }
    }
    q.putImageData(new ImageData(o, 16, 16), 0, 0);
    return ICO[name] = c;
  }
  const ico = (name, cx, cy) => x.drawImage(icon(name), Math.round(cx - 8), Math.round(cy - 8));

  // ------------------------------------------------------------------ backdrops, painted once in code and kept
  const TXH = {};
  function mk(name, paint, w = W, h = H) {
    if (TXH[name]) return TXH[name];
    const c = canvas2(w, h), q = c.getContext("2d");
    const rn = seeded([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17) >>> 0);
    const R = (a, b, ww, hh, col, al = 1) => { q.globalAlpha = al; q.fillStyle = col; q.fillRect(Math.round(a), Math.round(b), Math.round(ww), Math.round(hh)); q.globalAlpha = 1; };
    const E = (cx, cy, rx, ry, col, al = 1) => { q.globalAlpha = al; q.fillStyle = col; q.beginPath(); q.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 7); q.fill(); q.globalAlpha = 1; };
    const grad = (y0, hh, c0, c1, x0 = 0, ww = w) => { for (let i = 0; i < hh; i++) R(x0, y0 + i, ww, 1, mix(c0, c1, i / Math.max(1, hh - 1))); };
    const noise = (amp, x0 = 0, y0 = 0, ww = w, hh = h) => {
      const d = q.getImageData(x0, y0, ww, hh), a = d.data;
      for (let i = 0; i < ww * hh; i++) { if (!a[i * 4 + 3]) continue; const n = (rn() - 0.5) * amp + (rn() < 0.05 ? (rn() - 0.5) * amp * 1.6 : 0); a[i * 4] += n; a[i * 4 + 1] += n; a[i * 4 + 2] += n * 0.85; }
      q.putImageData(d, x0, y0);
    };
    const blobs = (n, col, al, sz, x0 = 0, y0 = 0, ww = w, hh = h) => { for (let i = 0; i < n; i++) E(x0 + rn() * ww, y0 + rn() * hh, sz * (0.4 + rn()), sz * (0.25 + rn() * 0.5), col, al); };
    const pebbles = (n, col, x0 = 0, y0 = 0, ww = w, hh = h) => { for (let i = 0; i < n; i++) { const a = x0 + rn() * ww | 0, b = y0 + rn() * hh | 0, s = 1 + (rn() * 2 | 0); R(a + 1, b + 1, s + 1, s, "#000000", 0.3); R(a, b, s + 1, s, mix(col, "#000000", rn() * 0.3)); R(a, b, 1, 1, L(col, 0.5)); } };
    const streaks = (n, col, al, x0 = 0, y0 = 0, ww = w, hh = h, len = 24) => { for (let i = 0; i < n; i++) R(x0 + rn() * ww | 0, y0 + rn() * hh | 0, 3 + rn() * len | 0, 1, col, al); };
    const cloud = (cx, cy, s = 1) => {
      for (let k = 0; k < 5; k++) E(cx + (k - 2) * 6 * s, cy - (k % 2) * 2 * s - (k === 2 ? 2 * s : 0), 6 * s, 3.5 * s, "#dbe7f2");
      for (let k = 0; k < 5; k++) E(cx + (k - 2) * 6 * s - 1, cy - (k % 2) * 2 * s - (k === 2 ? 2 * s : 0) - 1, 5 * s, 2.6 * s, "#ffffff");
    };
    const palm = (px, by, hgt, lean, dk = 0) => {      // a coconut palm; dk darkens it towards a dusk silhouette
      const tr = mix("#8a6a4a", "#2a2238", dk), fr = mix("#3f8a3a", "#1d1a2a", dk), fr2 = mix("#2a6a2a", "#15121f", dk), hl = mix("#7cc05a", "#2a2238", dk);
      let tx = px, ty = by;
      for (let j = 0; j < hgt; j++) { tx = px + lean * (j / hgt) * (j / hgt) * 8; ty = by - j; R(tx, ty, 2, 1, j % 3 ? tr : D(tr, 0.25)); R(tx, ty, 1, 1, L(tr, 0.25)); }
      for (let k = 0; k < 8; k++) {
        const an = -Math.PI * (k / 7) + (rn() - 0.5) * 0.25, len = 9 + rn() * 4;
        for (let s2 = 0; s2 < len; s2++) { const fx = tx + Math.cos(an) * s2, fy = ty + Math.sin(an) * s2 * 0.55 + s2 * s2 * 0.045; R(fx, fy, 1, 1, s2 < 3 ? hl : fr); if (s2 % 2) R(fx, fy + 1, 1, 1, fr2); }
      }
      E(tx + 1, ty + 1, 1.6, 1.3, mix("#6a4a1e", "#15121f", dk));
    };
    paint({q, rn, R, E, grad, noise, blobs, pebbles, streaks, cloud, palm, w, h});
    return TXH[name] = c;
  }
  const tile = (c, off) => { const w = c.width, o = -(Math.round(off) % w); for (let a = o; a < W; a += w) x.drawImage(c, a, 0); };

  // ================================================================== 1. rice: plant seedlings on the pegs with Bu Sari
  const paintPaddy = ({R, grad, noise, blobs, streaks, cloud, palm, rn}) => {
    grad(0, 22, "#7db8e6", "#d6eef4"); cloud(40, 8, 0.8); cloud(150, 5, 0.6);
    for (let a = 0; a < W; a++) { const hh = 7 + Math.sin(a / 21) * 3 + Math.sin(a / 8 + 2) * 1.2; R(a, 21 - hh, 1, hh, "#7aa48e"); R(a, 21 - hh, 1, 1, "#9cc4aa"); }
    grad(18, 9, "#86c852", "#4f8a32"); noise(16, 0, 18, W, 9); R(0, 18, W, 1, "#b4e07a"); R(0, 26, W, 1, "#35602a");
    for (let i = 0; i < 50; i++) R(rn() * W, 16 + rn() * 2, 1, 2, "#a8dc6a");
    R(122, 13, 1, 6, "#6a4a2a"); R(133, 13, 1, 6, "#6a4a2a"); R(121, 15, 14, 1, "#8a6a3a");                           // a field hut
    for (let j = 0; j < 5; j++) R(119 + j, 13 - j, 18 - j * 2, 1, j % 2 ? "#c9a36a" : "#b08850");
    palm(22, 19, 15, 1); palm(170, 19, 18, -1); palm(184, 20, 12, 1);
    grad(27, 85, "#a8c8c2", "#5a6644"); noise(8, 0, 27, W, 85);
    blobs(26, "#4a4028", 0.12, 10, 0, 34, W, 78); blobs(14, "#d8ecea", 0.08, 14, 0, 27, W, 26);
    R(0, 27, W, 2, "#2f5a26", 0.4); R(0, 29, W, 2, "#2f5a26", 0.15);
    streaks(70, "#eef8f6", 0.14, 0, 30, W, 80, 16);
  };
  const seedling = (sx, y, lean, t, k) => {
    const sw = Math.sin(t / 650 + k * 0.7) * 0.5, blades = [[-3, 6], [-1, 8], [1, 9], [3, 6], [0, 7]];
    alpha(0.28, () => blades.forEach(([bx, h]) => { for (let j = 1; j < h - 2; j++) r(sx + Math.round((bx + lean) * j / h), y + j, 1, 1, "#2f5a2a"); }));
    blades.forEach(([bx, h], i) => { for (let j = 0; j < h; j++) r(sx + Math.round((bx + lean + sw) * j / h), y - j, 1, 1, j >= h - 2 ? "#a8e07a" : i % 2 ? "#4f9a3a" : "#3f8030"); });
    r(sx - 1, y, 3, 1, "#2f5a2a");
  };
  const peg = (px, y, hot, t) => {
    alpha(hot ? 0.95 : 0.45, () => { x.strokeStyle = hot ? "#fff4c0" : "#e8f6f4"; x.lineWidth = 1; x.beginPath(); x.ellipse(px + 0.5, y + 0.5, hot ? 4.5 : 3.5, 1.4, 0, 0, 7); x.stroke(); });
    alpha(0.3, () => r(px, y + 1, 2, 3, "#e8d49a"));
    r(px, y - 4, 1, 5, "#e8d49a"); r(px + 1, y - 4, 1, 5, "#a8865a"); r(px, y - 5, 2, 1, hot ? "#f2c14e" : "#e0574b");
  };
  const ricerow = (y, t) => {     // the planting string, tied between two bamboo stakes
    for (const sx of [4, 186]) { alpha(0.3, () => r(sx, y + 1, 2, 5, "#2a3a2a")); r(sx, y - 9, 2, 10, "#c9a36a"); r(sx, y - 9, 1, 10, "#f2d9a0"); r(sx + 1, y - 9, 1, 10, "#8a6a3a"); r(sx, y - 9, 2, 1, "#6a4a2a"); }
    for (let a = 6; a < 186; a += 2) r(a, y - 7 + Math.round(Math.sin((a - 6) / 180 * Math.PI) * (1.2 + Math.sin(t / 900 + y) * 0.4)), 2, 1, "#f2ead0");
    alpha(0.2, () => r(6, y + 6, 180, 1, "#f2ead0"));
  };
  const egret = (ex, ey, dir, peck) => {
    const e = Math.round(ex), f = dir;
    alpha(0.22, () => r(e - 2, ey + 1, 6, 4, "#ffffff"));
    r(e - 2, ey - 5, 6, 3, "#f4f5f7"); r(e - 2, ey - 5, 6, 1, "#ffffff"); r(e - 2, ey - 3, 6, 1, "#c9ccd4"); r(f > 0 ? e - 3 : e + 4, ey - 5, 1, 2, "#e0e3ea");
    r(e, ey - 2, 1, 2, "#2a2622"); r(e + 2, ey - 2, 1, 2, "#2a2622");
    const hx = f > 0 ? e + 3 : e - 2;
    if (peck) { r(hx, ey - 4, 1, 3, "#f4f5f7"); r(hx + f, ey - 2, 1, 1, "#f4f5f7"); r(hx + 2 * f, ey - 1, 1, 1, "#e8b830"); }
    else { r(hx, ey - 9, 1, 5, "#f4f5f7"); r(f > 0 ? hx : hx - 1, ey - 10, 2, 1, "#ffffff"); r(f > 0 ? hx + 2 : hx - 3, ey - 10, 2, 1, "#e8b830"); }
  };
  const RICE = {
    init() {
      const rows = [0, 1, 2].map(k => {
        const y = 58 + k * 22, sp = 22 + k * 2, xs = [0, 1, 2, 3, 4, 5].map(i => Math.round(96 + (i - 2.5) * sp));
        return {y, sy: y - 11, spots: xs.map(px => ({x: px, done: false, miss: false, dx: 0})), sari: xs.map(px => ({x: px, done: false}))};
      });
      return {rows, row: 0, mx: 8, v: 30, misses: 0, off: 0, straight: 0, pause: 1.0, plantT: -9, sariT: -9, rip: [], eg: {x: 150, dir: -1, peck: 0}};
    },
    update(s, dt, t) {
      for (const q of s.rip) q.a = (t - q.t) / 900; s.rip = s.rip.filter(q => q.a < 1);
      const e = s.eg; e.peck = Math.max(0, e.peck - dt);
      if (!e.peck && Math.random() < dt * 0.4) e.peck = 0.6; else if (!e.peck) e.x += e.dir * dt * 5;
      if (e.x < 20 || e.x > 176) e.dir *= -1;
      if (s.pause > 0) s.pause -= dt;
      else if (s.row < 3) {
        const R = s.rows[s.row];
        s.mx += s.v * dt;
        for (const p of R.sari) if (!p.done && s.mx + 12 >= p.x) { p.done = true; s.sariT = t; }
        for (const p of R.spots) if (!p.done && !p.miss && s.mx > p.x + 7) {
          p.miss = true; s.misses++;
          if (s.misses >= 4 || s.misses + s.off >= 7) return lose(I18N.t("Too many gaps in the rows. Bu Sari will have to fill them in."));
          mistake(I18N.t("Missed a peg: that leaves a gap in the row."));
        }
        if (s.mx > 184) { s.row++; if (s.row >= 3) return win(); s.mx = 8; s.v += 6; s.pause = 0.8; }
      }
      const n = s.rows.reduce((a, R) => a + R.spots.filter(p => p.done).length, 0);
      status(I18N.t("Row <b>{row} / 3</b> · planted <b>{n} / 18</b> · dead straight {k}", {row: Math.min(3, s.row + 1), n, k: s.straight}));
    },
    press(s, t) {
      if (s.pause > 0 || s.row >= 3) return;
      const R = s.rows[s.row], p = R.spots.filter(q => !q.done && !q.miss).reduce((a, b) => !a || Math.abs(b.x - s.mx) < Math.abs(a.x - s.mx) ? b : a, null);
      s.plantT = t;
      if (p && Math.abs(p.x - s.mx) <= 7) {
        const dx = s.mx - p.x; p.done = true; p.dx = Math.abs(dx) <= 3 ? 0 : Math.sign(dx) * Math.min(3, Math.round(Math.abs(dx) / 2));
        if (!p.dx) s.straight++;
        SFX.plop(); s.rip.push({x: p.x, y: R.y, t, a: 0});
      } else {
        SFX.splash(); s.rip.push({x: Math.round(s.mx), y: R.y, t, a: 0}); s.off++;
        if (s.misses + s.off >= 7) return lose(I18N.t("The rows came out a mess. Bu Sari laughs and replants them."));
        mistake(I18N.t("Off the mark: plant right on the pegs."));
      }
    },
    down(s, px, py, t) { this.press(s, t); },
    key(s, k, t) { if (fire(k)) this.press(s, t); },
    wader(id, fx, fy, crouch, t, mx) {     // someone standing ankle-deep: mirror image, legs cut at the water, rings round the shins
      const pose = crouch ? "crouch" : "walk", dir = crouch ? "down" : "right", f = crouch ? 0 : Math.floor(mx / 5) % 4;
      reflect(id, fx, fy - 1, dir, pose, f, t);
      x.save(); x.beginPath(); x.rect(0, 0, W, fy - 1); x.clip(); spr(id, fx, fy + 1, dir, pose, f, 1, 0); x.restore();
      alpha(0.55, () => { x.strokeStyle = "#e8f6f4"; x.lineWidth = 1; x.beginPath(); x.ellipse(fx + 0.5, fy - 0.5, 5 + Math.sin(t / 300), 1.5, 0, 0, 7); x.stroke(); });
    },
    draw(s, t) {
      x.drawImage(mk("paddy", paintPaddy), 0, 0);
      for (let k = 0; k < 14; k++) { const gx = (hash(k) * W + t / 90 * (0.5 + hash(k + 9))) % W, gy = 30 + hash(k + 3) * 80; if ((t / 400 + k) % 3 < 1.2) r(gx, gy, 2, 1, "#f4fbff"); }
      egret(s.eg.x, 38, s.eg.dir, s.eg.peck > 0);
      const cur = Math.min(2, s.row);
      s.rows.forEach((R, k) => {
        if (k === cur) this.wader("sari", Math.round(s.mx + 12), R.sy - 1, t - s.sariT < 280, t, s.mx + 12);
        for (const p of R.sari) if (p.done) seedling(p.x, R.sy, 0, t, p.x + 3);
        if (k === cur) this.wader("farmer", Math.round(s.mx), R.y - 1, t - s.plantT < 250, t, s.mx);
        ricerow(R.y, t);
        for (const p of R.spots) {
          if (p.done) seedling(p.x + p.dx, R.y, p.dx * 0.8, t, p.x);
          else if (p.miss) { r(p.x - 2, R.y - 1, 5, 1, "#a8865a"); r(p.x - 2, R.y - 1, 1, 1, "#e0574b"); alpha(0.5 + 0.3 * Math.sin(t / 200), () => { r(p.x - 1, R.y - 4, 1, 1, "#ff7a6a"); r(p.x + 1, R.y - 4, 1, 1, "#ff7a6a"); r(p.x, R.y - 3, 1, 1, "#ff7a6a"); r(p.x - 1, R.y - 2, 1, 1, "#ff7a6a"); r(p.x + 1, R.y - 2, 1, 1, "#ff7a6a"); }); }
          else peg(p.x, R.y, k === s.row && s.pause <= 0 && Math.abs(p.x - s.mx) <= 7, t);
        }
        if (k === s.row && s.pause <= 0) { const mx = Math.round(s.mx); alpha(0.35, () => r(mx - 2, R.y + 4, 6, 1, "#000000")); r(mx - 2, R.y + 3, 5, 1, "#f2c14e"); r(mx - 1, R.y + 2, 3, 1, "#f2c14e"); r(mx, R.y + 1, 1, 1, "#fff4c0"); }
      });
      for (const q of s.rip) alpha((1 - q.a) * 0.7, () => { x.strokeStyle = "#e8f6f4"; x.lineWidth = 1; x.beginPath(); x.ellipse(q.x + 0.5, q.y + 0.5, 2 + q.a * 9, 1 + q.a * 3, 0, 0, 7); x.stroke(); });
      if (s.pause > 0 && s.row < 3) hint(s.row ? LB.nextRow : LB.getReady, 70, 4);
    },
  };

  // ================================================================== 2. honey: lift the frames, keep the bees calm with smoke
  const paintGrove = ({R, E, grad, noise, blobs, rn}) => {
    grad(0, 64, "#dcebc0", "#a8c886");
    for (let i = 0; i < 10; i++) R(rn() * W, 18, 2 + rn() * 2, 48, "#8a9a6a", 0.55);
    blobs(40, "#7aa85a", 0.55, 14, 0, 0, W, 36); blobs(30, "#9cc47a", 0.4, 10, 0, 6, W, 30);
    grad(62, 50, "#86b452", "#4a7a2a"); noise(16, 0, 62, W, 50);
    blobs(26, "#3a6a22", 0.22, 9, 0, 66, W, 46); blobs(18, "#b4d47a", 0.18, 7, 0, 64, W, 40); R(0, 62, W, 1, "#a8c870");
    for (let i = 0; i < 90; i++) R(rn() * W, 64 + rn() * 48, 1, 2, rn() < 0.5 ? "#a8d86a" : "#3a6a22");
    for (let i = 0; i < 14; i++) E(rn() * W, 66 + rn() * 44, 4 + rn() * 6, 1.5 + rn(), "#f0f4b0", 0.16);
    for (const [tx, ww] of [[2, 10], [178, 12]]) {
      R(tx, 0, ww, 74, "#5a4030"); R(tx, 0, 2, 74, "#7a5a40"); R(tx + ww - 2, 0, 2, 74, "#3a281c");
      for (let j = 0; j < 30; j++) R(tx + 2 + rn() * (ww - 4), rn() * 70, 1, 2 + rn() * 4, "#3a281c", 0.6);
      E(tx + ww / 2, 74, ww * 0.9, 2.5, "#2a3a1a", 0.4);
    }
    blobs(30, "#24481e", 0.95, 16, -10, -6, W + 20, 22); blobs(26, "#2f5a26", 0.95, 12, -10, -4, W + 20, 22); blobs(30, "#4f8a3a", 0.9, 7, 0, 0, W, 20); blobs(22, "#7cb04a", 0.8, 4, 0, 0, W, 16);
    for (let i = 0; i < 9; i++) { const a = 10 + rn() * 172, b = 14 + rn() * 10; R(a + 1, b - 3, 1, 3, "#4a3020"); E(a + 1, b + 1, 2, 2.6, "#e89a30"); E(a + 0.5, b, 1, 1.4, "#f6d070"); R(a + 2, b + 2, 1, 1, "#c8602a"); }
  };
  const comb = (fx, top, t, seed) => {      // a frame of comb: wooden border, capped and open cells, a few bees
    const wd = "#d8b87a";
    box(fx - 4, top, 38, 3, wd); r(fx, top + 3, 2, 21, D(wd, 0.1)); r(fx + 28, top + 3, 2, 21, D(wd, 0.25)); r(fx, top + 23, 30, 2, D(wd, 0.2));
    r(fx + 2, top + 3, 26, 20, "#8a5a1a");
    for (let j = 0; j < 20; j += 2) for (let i = (j / 2) % 2; i < 25; i += 3) {
      const h = hash(seed + i * 7 + j * 13), c = h < 0.55 ? "#f2d48a" : h < 0.85 ? "#e8a020" : "#c8883a";
      r(fx + 2 + i, top + 3 + j, 2, 2, c); r(fx + 2 + i, top + 3 + j, 1, 1, L(c, 0.35));
      if (h > 0.55 && h < 0.85 && (t / 300 + i + j) % 7 < 1) r(fx + 3 + i, top + 3 + j, 1, 1, "#ffffff");
    }
    for (let k = 0; k < 3; k++) { const bx = fx + 6 + ((t / 90 + k * 37 + seed) % 18), by = top + 7 + k * 5; r(bx, by, 2, 1, "#f2c14e"); r(bx + 1, by, 1, 1, "#2a2216"); }
  };
  const HONEY = {
    init() {
      const bees = []; for (let i = 0; i < 40; i++) bees.push({a: Math.random() * 7, r: 8 + Math.random() * 22, sp: (0.8 + Math.random()) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 7});
      return {ag: 0.2, calm: 0, lift: 0, got: 0, need: 5, lifting: false, cd: 0, stings: 0, smoke: [], bees, fly: -9999, puffT: -9, stingT: -9};
    },
    puff(s, t) {
      if (s.cd > 0) return;
      s.cd = 0.3; s.calm = 2.6; s.ag = Math.max(0, s.ag - 0.22); s.puffT = t; SFX.puff();
      for (let k = 0; k < 7; k++) s.smoke.push({x: 77, y: 70, vx: 22 + Math.random() * 26, vy: -10 - Math.random() * 12, a: 0, r: 2 + Math.random() * 2});
    },
    update(s, dt, t) {
      s.cd -= dt; s.calm = Math.max(0, s.calm - dt);
      if (s.lifting && t - s.fly > 450) { s.lift += dt * 0.5; s.ag += dt * (s.calm > 0 ? 0.12 : 0.6); }
      else s.ag = Math.max(0.08, s.ag - dt * 0.05);
      for (const b of s.bees) b.a += b.sp * dt * (1 + s.ag * 2.5);
      for (const q of s.smoke) { q.a += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.98; q.r += dt * 4; }
      s.smoke = s.smoke.filter(q => q.a < 1.6);
      if (s.ag >= 1) {
        s.stings++; s.stingT = t; s.ag = 0.55; s.lift = Math.max(0, s.lift - 0.4); s.lifting = false;
        if (s.stings >= 3) return lose(I18N.t("Three stings! The bees chased you off. Smoke them before you lift."));
        mistake(I18N.t("Ouch, a sting! Puff some smoke before you lift."));
      }
      if (s.lift >= 1) { s.got++; s.lift = 0; s.fly = t; SFX.coin(); if (s.got >= s.need) return win(); }
      const mood = s.ag < 0.45 ? `<span class="ok">${I18N.t("calm")}</span>` : s.ag < 0.75 ? I18N.t("buzzing") : `<b class="bad">${I18N.t("angry!")}</b>`;
      status(I18N.t("Frames <b>{n} / {of}</b> · bees {mood}", {n: s.got, of: s.need, mood}) + (s.calm > 0 ? " · " + I18N.t("smoked") : ""));
    },
    down(s, px, py, t) { if (px < 90) this.puff(s, t); else s.lifting = true; },
    up(s) { s.lifting = false; },
    key(s, k, t) { if (k === "s" || isL(k)) this.puff(s, t); else if (fire(k) || k === "ArrowUp" || k === "w") s.lifting = true; },
    keyup(s, k) { if (fire(k) || k === "ArrowUp" || k === "w") s.lifting = false; },
    draw(s, t) {
      x.drawImage(mk("grove", paintGrove), 0, 0);
      for (let k = 0; k < 8; k++) { const ph = (t / 5000 + hash(k)) % 1; alpha(0.6 * Math.sin(ph * Math.PI), () => r(20 + hash(k + 1) * 150 + Math.sin(t / 900 + k) * 4, 26 + ph * 50, 1, 1, "#fff8c0")); }
      // Pak Darto and his crate of frames
      spr("darto", 28, 100, "right", t - s.fly < 600 ? "lift" : "idle", 0);
      shadow(53, 102, 12, 2, 0.35);
      for (let k = 0; k < s.got; k++) { const fx = 44 + k * 4; box(fx, 82, 3, 12, "#d8b87a"); r(fx, 84, 3, 6, "#f2d48a"); }
      box(41, 90, 24, 12, "#a8763e"); r(42, 95, 22, 1, D("#a8763e", 0.3)); bolt(44, 93, "#c3c9ce"); bolt(62, 93, "#c3c9ce");
      // the smoker
      const sq = t - s.puffT < 180 ? 2 : 0;
      shadow(78, 96, 9, 2, 0.35);
      box(64 + sq, 80, 7 - sq, 12, "#8a5a32"); for (let k = 0; k < 3; k++) r(65 + sq, 82 + k * 3, 5 - sq, 1, D("#8a5a32", 0.35));
      box(71, 78, 12, 17, "#b4bcc4"); r(72, 79, 2, 15, "#e8ecef"); r(80, 79, 2, 15, "#7d8794"); r(71, 86, 12, 1, "#7d8794");
      box(72, 73, 10, 5, "#9aa5af"); box(75, 69, 4, 4, "#9aa5af"); r(76, 69, 2, 1, "#2a2622");
      oval(77, 93, 1.5, 1, Math.floor(t / 150) % 2 ? "#ff9a3a" : "#e8602a");
      for (let k = 0; k < 3; k++) { const ph = (t / 1600 + k / 3) % 1; alpha(0.3 * (1 - ph), () => oval(77 + Math.sin(ph * 6 + k) * 2, 67 - ph * 14, 1.5 + ph * 2, 1.5 + ph * 2, "#e8ecef")); }
      // the hive on its stand
      shadow(126, 104, 30, 3, 0.4);
      box(103, 92, 4, 12, "#6a4a2a"); box(144, 92, 4, 12, "#6a4a2a"); box(100, 90, 51, 3, "#8a6a3a");
      box(100, 62, 51, 29, "#dfe6ea"); r(101, 63, 1, 27, "#ffffff"); r(100, 76, 51, 1, "#a8b4bc"); r(100, 77, 51, 1, "#f4f8fa");
      oval(106, 70, 2.5, 1.5, "#8a949c"); oval(145, 70, 2.5, 1.5, "#8a949c");
      r(116, 87, 20, 2, "#2a2216"); for (let k = 0; k < 4; k++) { const bx = 117 + ((t / 70 + k * 6) % 18); r(bx, 86, 2, 1, "#f2c14e"); r(bx + 1, 86, 1, 1, "#2a2216"); }
      r(100, 58, 51, 4, "#3a2a1a"); r(100, 58, 51, 1, "#c9d2d8");
      const left = s.need - s.got;
      for (let k = 0; k < left; k++) { const bx = 104 + k * 9; r(bx, 59, 6, 2, "#d8b87a"); r(bx, 59, 6, 1, "#f2dca0"); }
      if (left > 0) { x.save(); x.beginPath(); x.rect(0, 0, W, 60); x.clip(); comb(111, 58 - s.lift * 36, t, s.got * 31); x.restore(); }
      box(84, 100, 16, 3, "#dfe6ea");       // the lid, set down on the grass
      // the frame flying to the crate
      const u = (t - s.fly) / 450;
      if (u >= 0 && u < 1) { const fx = 125 + (52 - 125) * u, fy = 30 + (84 - 30) * u - Math.sin(u * Math.PI) * 18; box(fx - 7, fy - 5, 14, 10, "#d8b87a"); r(fx - 5, fy - 3, 10, 6, "#f2d48a"); }
      spr("farmer", 168, 104, "left", s.lifting ? "lift" : "use", 0);
      for (const q of s.smoke) alpha((1 - q.a / 1.6) * 0.55, () => { oval(q.x, q.y, q.r, q.r * 0.8, "#dfe4e8"); oval(q.x - q.r * 0.3, q.y - q.r * 0.3, q.r * 0.5, q.r * 0.4, "#ffffff"); });
      const n = Math.round(10 + s.ag * 30);
      for (let i = 0; i < n; i++) {
        const b = s.bees[i], angry = s.ag > 0.7 && i % 4 === 0, cx = angry ? 166 : 125, cy = angry ? 80 : 54, R = b.r * (angry ? 0.5 : 1 + s.ag * 0.9);
        const bx = Math.round(cx + Math.cos(b.a) * R), by = Math.round(cy + Math.sin(b.a * 1.3 + b.ph) * R * 0.5 + Math.sin(t / 150 + b.ph));
        r(bx, by, 2, 1, "#f2c14e"); r(bx + (b.sp > 0 ? 1 : 0), by, 1, 1, "#2a2216"); if ((t / 40 + i) % 2 < 1) alpha(0.8, () => r(bx, by - 1, 1, 1, "#ffffff"));
      }
      plate(4, 3, 58, 12); txt(LB.bees, 7, 6, "#fff4c0", INK); bar(26, 7, 32, 3, s.ag, mix("#43a047", "#e0574b", s.ag));
      hint(LB.tapPuff, 52, 104); hint(LB.holdLift, 112, 104);
      if (t - s.stingT < 220) alpha(0.22, () => r(0, 0, W, H, "#e0574b"));
    },
  };

  // ================================================================== 3. ladder: hold it steady while Yuni rewires the street lamp
  const paintStreet = ({R, E, grad, noise, palm, rn}) => {
    grad(0, 40, "#1f2350", "#6a4a7a"); grad(40, 48, "#6a4a7a", "#f0a060");
    for (let i = 0; i < 40; i++) R(rn() * W, rn() * 34, 1, 1, "#ffffff", 0.3 + rn() * 0.6);
    E(30, 12, 4, 4, "#f6f0d0"); E(32, 11, 3.6, 3.6, mix("#1f2350", "#6a4a7a", 11 / 39));
    E(150, 74, 50, 12, "#ffd090", 0.25);
    for (let a = 0; a < W; a++) { const hh = 8 + Math.sin(a / 30) * 4 + Math.sin(a / 11) * 1.5; R(a, 76 - hh, 1, hh, "#3a2c4a"); }
    palm(70, 84, 26, -1, 0.85); palm(186, 84, 30, -1, 0.85);
    const house = (hx, hw, hh) => {
      const base = 84;
      for (let k = 0; k < 4; k++) R(hx + 3 + k * (hw - 6) / 3, base - 8, 2, 8, "#1d1626");
      R(hx, base - 16, hw, 8, "#2a2034"); R(hx, base - 16, hw, 1, "#4a3a52");
      for (let k = 0; k < 2; k++) { const wx = hx + 4 + k * (hw - 12); E(wx + 2, base - 12, 7, 4, "#ffc060", 0.14); R(wx, base - 14, 4, 3, "#ffd070"); R(wx, base - 14, 4, 1, "#fff0b0"); }
      const ry = base - 17;                       // a tall thatched roof sitting on the walls
      for (let j = 0; j < hh + 4; j++) { const f = j / (hh + 4), hw2 = (hw / 2 + 4) * Math.sqrt(1 - f * f * 0.85) * (1 - f * 0.35); R(hx + hw / 2 - hw2, ry - j, hw2 * 2, 1, j % 3 ? "#1d1828" : "#241d30"); }
      R(hx - 4, ry, hw + 8, 2, "#151020"); R(hx + hw / 2 - 1, ry - hh - 6, 2, 3, "#1d1828");
      E(hx + hw / 2 - hw * 0.2, ry - hh * 0.55, hw * 0.18, hh * 0.25, "#4a3a54", 0.5);
    };
    house(4, 34, 14); house(44, 24, 11); house(146, 36, 15);
    grad(84, 4, "#2a3a2a", "#1d2a1d"); for (let i = 0; i < 40; i++) R(rn() * W, 82 + rn() * 3, 1, 2, "#3a4a32");
    grad(88, 24, "#4a4652", "#2e2c36"); noise(10, 0, 88, W, 24);
    R(0, 88, W, 1, "#7a7884"); for (let a = 4; a < W; a += 22) R(a, 104, 12, 1, "#c8c4b8", 0.6);
  };
  const LADDER = {
    init() { return {th: 0, drift: 0.12, target: 0.12, next: 1.8, push: 0, prog: 0, falls: 0, wobT: -9, sparks: []}; },
    update(s, dt, t) {
      if ((s.next -= dt) <= 0) { s.next = 1.1 + Math.random() * 1.1; s.target = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.35); }
      s.drift += (s.target - s.drift) * Math.min(1, dt * 1.5);
      s.th += (0.7 * s.th + s.drift * 0.6 + s.push * 1.0) * dt;
      const a = Math.abs(s.th);
      if (a >= 1) {
        s.falls++; s.th = 0; s.drift = 0; s.target = 0.1; s.prog = Math.max(0, s.prog - 0.12); s.wobT = t;
        if (s.falls >= 3) return lose(I18N.t("Yuni climbed down: the ladder was too wobbly today."));
        mistake(I18N.t("Whoa! The ladder tipped and Yuni grabbed the pole."));
      } else if (a < 0.35) {
        s.prog += dt / 14;
        if (Math.random() < dt * 14) s.sparks.push({x: 0, y: 0, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, a: 0});
      }
      for (const p of s.sparks) { p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
      s.sparks = s.sparks.filter(p => p.a < 0.5);
      if (s.prog >= 1) return win();
      status(I18N.t("Wiring <b>{n} %</b> · {state}", {n: Math.round(s.prog * 100), state: a < 0.35 ? `<span class="ok">${I18N.t("steady")}</span>` : `<b class="bad">${s.th > 0 ? I18N.t("wobbling: lean it left ←") : I18N.t("wobbling: lean it right →")}</b>`}));
    },
    down(s, px) { s.push = px < W / 2 ? -1 : 1; },
    move(s, px) { if (s.push) s.push = px < W / 2 ? -1 : 1; },
    up(s) { s.push = 0; },
    key(s, k) { if (isL(k)) s.push = -1; else if (isR(k)) s.push = 1; },
    keyup(s, k) { if ((isL(k) && s.push < 0) || (isR(k) && s.push > 0)) s.push = 0; },
    draw(s, t) {
      x.drawImage(mk("street", paintStreet), 0, 0);
      for (let k = 0; k < 6; k++) if ((t / 700 + hash(k) * 9) % 3 < 1.6) alpha(0.8, () => r(10 + hash(k + 2) * 170, 80 + hash(k + 5) * 6 + Math.sin(t / 500 + k) * 2, 1, 1, "#d8ff70"));   // fireflies
      const bx = ((t / 40) % 400) - 100, by = 18 + Math.sin(t / 300) * 4, wf = Math.floor(t / 120) % 2;   // a fruit bat
      if (bx > -10 && bx < W + 10) { r(bx, by, 2, 2, "#15121f"); r(bx - 3, by - wf, 3, 1, "#15121f"); r(bx + 2, by - wf, 3, 1, "#15121f"); }
      const lit = s.prog >= 1 || (s.prog > 0.6 && Math.random() < 0.04);
      // the lamp post, its arm and the lamp
      r(110, 18, 5, 82, "#5d6672"); r(110, 18, 1, 82, "#9aa5af"); r(114, 18, 1, 82, "#3a3f46"); box(107, 94, 11, 6, "#4a525c");
      x.strokeStyle = "#5d6672"; x.lineWidth = 3; x.beginPath(); x.moveTo(112.5, 20); x.quadraticCurveTo(112, 9, 96, 11); x.stroke();
      x.strokeStyle = "#9aa5af"; x.lineWidth = 1; x.beginPath(); x.moveTo(111.5, 19); x.quadraticCurveTo(111, 8, 96, 10); x.stroke();
      if (lit) { alpha(0.16, () => { x.fillStyle = "#fff0b0"; x.beginPath(); x.moveTo(86, 15); x.lineTo(98, 15); x.lineTo(130, 104); x.lineTo(52, 104); x.fill(); }); alpha(0.25, () => oval(91, 104, 34, 5, "#fff0b0")); }
      box(84, 9, 15, 5, "#4a525c"); r(86, 14, 11, 2, lit ? "#fff8d8" : "#6a6a78"); if (lit) alpha(0.4, () => oval(91, 15, 9, 4, "#fff4c0"));
      box(107, 26, 11, 9, "#c3c9ce"); r(109, 28, 7, 5, "#1d232a");
      const wired = Math.floor(s.prog * 3.0001);
      ["#8a5a2b", "#3a6fd8", "#26221f"].forEach((c, i) => { const wx = 110 + i * 2; r(wx, 33 - (i < wired ? 5 : 0), 1, i < wired ? 5 : 3, c); if (i >= wired) r(wx, 35, 1, 2, c); });
      // the ladder and Yuni, swaying round the foot
      const wob = Math.abs(s.th) >= 0.35, ang = s.th * 0.2 + (wob ? Math.sin(t / 90) * 0.012 : 0);
      x.save(); x.translate(112, 100); x.rotate(ang);
      for (let y = -6; y > -72; y -= 8) { box(-6, y, 12, 2, "#b4bcc4"); r(-6, y + 2, 12, 1, "#5d6672"); }
      box(-8, -74, 3, 74, "#c9ced4"); r(-8, -74, 1, 74, "#f4f6f8"); box(5, -74, 3, 74, "#c9ced4"); r(5, -74, 1, 74, "#f4f6f8");
      r(-9, -2, 5, 3, INK); r(4, -2, 5, 3, INK);
      spr("yuni", 0, -54, "up", wob ? "lift" : "use", 0, 1, 0);
      x.restore();
      if (!wob) for (const p of s.sparks) r(112 + p.x, 31 + p.y, 1, 1, p.a < 0.2 ? "#ffffff" : "#f2c14e");
      spr("farmer", 112 + s.push * 2, 110, "up", "use", 0);
      // the spirit level and the wiring bar
      box(5, 4, 64, 10, "#e8c35a"); r(6, 5, 62, 1, "#f6dc90"); r(10, 6, 54, 6, "#1d232a");
      r(11, 7, 52, 4, "#9ad06a"); r(11, 7, 52, 1, "#c8f0a0"); alpha(0.45, () => { r(11, 7, 8, 4, "#e0574b"); r(55, 7, 8, 4, "#e0574b"); });
      r(37 - 9, 6, 1, 6, "#2a4a1a"); r(37 + 9, 6, 1, 6, "#2a4a1a");
      const bxp = 37 + clamp(s.th, -1, 1) * 23; oval(bxp, 9, 3, 1.6, "#f4fbf0"); r(bxp - 2, 8, 2, 1, "#ffffff");
      plate(122, 3, 66, 12); txt(LB.wiring, 125, 6, "#fff4c0", INK); bar(152, 7, 32, 3, s.prog, "#f2c14e");
      hint(LB.holdLeft, 4, 101); hint(LB.holdRight, 188 - tw(LB.holdRight) - 6, 101);
      if (t - s.wobT < 220) alpha(0.22, () => r(0, 0, W, H, "#e0574b"));
    },
  };

  // ================================================================== 4. story: Ama Faogöli tells it, you tell it back
  const SYM = ["stone", "pig", "necklace", "boat", "house", "drum"];
  const paintMegalith = ({R, E, grad, noise, cloud, palm, rn}) => {
    grad(0, 56, "#88c0e6", "#f2e8cc"); cloud(60, 10, 0.9); cloud(170, 8, 0.7);
    for (let a = 0; a < W; a++) { const h1 = 12 + Math.sin(a / 26) * 5 + Math.sin(a / 9) * 1.5; R(a, 50 - h1, 1, h1, "#8ab08a"); }
    for (let a = 0; a < W; a++) { const h2 = 6 + Math.sin(a / 17 + 2) * 3; R(a, 54 - h2, 1, h2 + 3, "#5f8f5a"); R(a, 54 - h2, 1, 1, "#7aa872"); }
    palm(98, 52, 24, 1); palm(188, 50, 20, -1);
    R(124, 40, 54, 12, "#6a4428"); R(124, 40, 54, 1, "#8a6040"); for (let k = 0; k < 7; k++) R(126 + k * 8, 52, 3, 8, "#4a2e1a");
    for (let k = 0; k < 5; k++) R(130 + k * 10, 44, 4, 4, "#3a2418");
    E(151, 32, 36, 14, "#5a4632"); R(113, 33, 76, 7, "#5a4632");
    for (let i = 0; i < 80; i++) R(116 + rn() * 70, 20 + rn() * 19, 1, 3, rn() < 0.5 ? "#7a6448" : "#4a3828", 0.8);
    E(140, 25, 14, 5, "#8a7458", 0.45);
    grad(56, 56, "#b4ac9a", "#8a8274");
    for (let row = 0, y = 57; y < H; row++) {
      const hh = 5 + row * 2; let a = -rn() * 10;
      while (a < W) { const ww = 12 + rn() * 14 + row * 3, c = mix("#bab2a0", "#968e7e", rn()); R(a + 1, y + 1, ww - 2, hh - 2, c); R(a + 1, y + 1, ww - 2, 1, L(c, 0.25)); R(a + 1, y + hh - 2, ww - 2, 1, D(c, 0.2)); a += ww; }
      y += hh;
    }
    noise(10, 0, 56, W, 56);
    for (let i = 0; i < 40; i++) R(rn() * W, 58 + rn() * 54, 1, 1, "#6a9a4a");
    for (let row = 0; row < 8; row++) {          // the Löwatö, stone on stone
      const y = 30 + row * 4, a0 = 14 - row * 0.8, a1 = 44 + row * 0.8;
      let a = a0 + (row % 2) * 3; R(a0, y, a1 - a0, 4, "#6a665c");
      while (a < a1) { const bw = Math.min(a1 - a, 5 + rn() * 4), c = mix("#aaa496", "#8a867c", rn()); R(a, y, bw - 1, 3, c); R(a, y, bw - 1, 1, L(c, 0.3)); R(a + bw - 2, y + 1, 1, 2, D(c, 0.25)); a += bw; }
    }
    R(14, 29, 30, 1, "#d0cabc"); R(6, 62, 46, 2, "#000000", 0.25);
    E(58, 63, 5, 2.5, "#8a867c"); E(57, 62, 4, 1.5, "#b4ae9e");
    const behu = (sx, by, hh, ww) => { R(sx + 2, by - 1, ww, 2, "#000000", 0.25); R(sx, by - hh, ww, hh, "#9a968a"); R(sx + 1, by - hh - 1, ww - 2, 1, "#c4beb0"); R(sx, by - hh, 1, hh, "#c4beb0"); R(sx + ww - 1, by - hh, 1, hh, "#6a665c"); R(sx + 1, by - 4, 2, 1, "#6a9a4a"); };
    behu(72, 66, 18, 5); behu(81, 64, 12, 4); behu(184, 70, 14, 5);
    E(171, 74, 9, 3, "#7a766c"); R(164, 70, 14, 4, "#8a867c"); E(171, 70, 9, 2.6, "#aaa496"); E(169, 69.5, 5, 1.2, "#cfc9ba");
  };
  const STORY = {
    init() { const seq = [rnd(6)]; while (seq.length < 3) { const k = rnd(6); if (k !== seq[seq.length - 1]) seq.push(k); } return {seq, len: 3, phase: "wait", tm: 1.2, i: 0, pos: 0, cur: 0, lit: -1, litT: -9, wrong: 0, last: -1, lastT: -9}; },
    update(s, dt, t) {
      if (s.phase === "wait" && (s.tm -= dt) <= 0) { s.phase = "show"; s.i = 0; s.tm = 0; }
      if (s.phase === "show" && (s.tm -= dt) <= 0) {
        if (s.i >= s.len) { s.phase = "input"; s.pos = 0; }
        else { const k = s.seq[s.i++]; s.lit = k; s.litT = t; s.tm = 0.8; SFX.note(k); }
      }
      const word = s.phase === "input" ? I18N.t("your turn: <b>{n} / {of}</b>", {n: s.pos, of: s.len}) : s.phase === "show" ? I18N.t("listen…") : I18N.t("he takes a breath…");
      status(I18N.t("Story <b>{n} / 3</b> · {word}", {n: s.len - 2, word}));
    },
    pick(s, k, t) {
      if (s.phase !== "input") return;
      s.lit = k; s.litT = t; s.last = k; s.lastT = t; s.cur = k;
      if (s.seq[s.pos] === k) {
        SFX.note(k); s.pos++;
        if (s.pos >= s.len) {
          if (s.len >= 5) return win();
          s.len++; let n = rnd(6); while (n === s.seq[s.len - 2]) n = rnd(6); s.seq.push(n);
          s.phase = "wait"; s.tm = 1.0; S2.ok();
        }
      } else {
        s.wrong++;
        if (s.wrong >= 3) return lose(I18N.t("The story got muddled. Ama Faogöli will tell it again another day."));
        mistake(I18N.t("That's not how it went. Listen again…")); s.phase = "wait"; s.tm = 1.2;
      }
    },
    down(s, px, py, t) { const i = Math.floor((px - 5) / 31); if (py > 76 && i >= 0 && i < 6 && px - 5 - i * 31 < 29) this.pick(s, i, t); },
    key(s, k, t) {
      if (k >= "1" && k <= "6") this.pick(s, +k - 1, t);
      else if (isL(k) || k === "ArrowUp") s.cur = (s.cur + 5) % 6; else if (isR(k) || k === "ArrowDown") s.cur = (s.cur + 1) % 6;
      else if (fire(k)) this.pick(s, s.cur, t);
    },
    draw(s, t) {
      x.drawImage(mk("megalith", paintMegalith), 0, 0);
      for (let k = 0; k < 2; k++) { const bx = 60 + Math.sin(t / 1300 + k * 3) * 40 + k * 50, by = 50 + Math.sin(t / 700 + k) * 8, f = Math.floor(t / 110 + k) % 2; r(bx, by, 1, 2, "#3a2a1a"); r(bx - 2, by - f, 2, 2, k ? "#f2c14e" : "#ffffff"); r(bx + 1, by - f, 2, 2, k ? "#f2c14e" : "#ffffff"); }   // butterflies
      const telling = s.phase === "show";
      spr("faogoli", 154, 74, "down", telling && Math.floor(t / 300) % 2 ? "use" : "idle", 0);
      bubble(138, 46, 34, 30, 151);
      if (s.phase === "show" && t - s.litT < 620) ico(SYM[s.lit], 138, 29 + (t - s.litT < 80 ? 1 : 0));
      else if (s.phase === "input") { if (t - s.lastT < 400) ico(SYM[s.last], 138, 29); else txt("?", 137, 25, "#8a7a5a"); }
      else txt("...", 134, 27, "#8a7a5a");
      for (let i = 0; i < s.len; i++) { const done = s.phase === "input" ? i < s.pos : s.phase === "show" ? i < s.i : false; r(138 - s.len * 2 + i * 4, 40, 2, 2, done ? "#c9a14a" : "#d8d0b8"); }
      for (let i = 0; i < 6; i++) {
        const a = 5 + i * 31, b = 81, on = s.lit === i && t - s.litT < (telling ? 560 : 260), c = on ? "#d8c89a" : "#a8a294";
        if (on) alpha(0.4, () => r(a - 2, b - 2, 31, 29, "#f2c14e"));
        shadow(a + 15, b + 26, 15, 2.5, 0.35); box(a, b, 27, 25, c);
        for (let k = 0; k < 10; k++) r(a + 2 + hash(i * 7 + k) * 23, b + 2 + hash(i * 13 + k) * 21, 1, 1, D(c, 0.2));
        r(a + 4, b + 3, 19, 16, D(c, 0.22)); r(a + 4, b + 3, 19, 1, D(c, 0.45)); r(a + 4, b + 18, 19, 1, L(c, 0.25));
        ico(SYM[i], a + 13.5, b + 11);
        txt(String(i + 1), a + 12, b + 20, on ? "#5a4a2a" : "#4a463e");
        if (on) { sparkle(a + 3, b + 3, t); sparkle(a + 24, b + 20, t + 140); }
      }
      if (s.phase === "input") brackets(3 + s.cur * 31, 79, 31, 29, t);
    },
  };

  // ================================================================== 5. kite: keep it in the wind with Ama Yasokhi, Rozi and Lina
  const paintRiver = ({R, grad, noise, blobs, streaks, cloud, palm, rn}) => {
    grad(0, 62, "#5a9ee0", "#d2eaf4"); cloud(30, 20, 1); cloud(110, 34, 0.7); cloud(170, 14, 0.9);
    blobs(40, "#3f6a3a", 1, 7, 0, 54, W, 8); blobs(30, "#5a8a4a", 1, 5, 0, 52, W, 6); blobs(20, "#7aa85a", 0.8, 3, 0, 51, W, 5);
    palm(60, 58, 16, 1); palm(150, 58, 20, -1);
    R(0, 60, W, 4, "#3f6a3a");
    grad(64, 20, "#3f7aaa", "#2a5a88"); noise(6, 0, 64, W, 20); R(0, 64, W, 2, "#2a4a3a", 0.6);
    streaks(40, "#bfe0f4", 0.3, 0, 66, W, 17, 10);
    grad(83, 3, "#b8a070", "#8a7a50");
    grad(85, 27, "#8ac85a", "#5a9a3a"); noise(18, 0, 85, W, 27);
    for (let i = 0; i < 120; i++) R(rn() * W, 85 + rn() * 27, 1, 2, rn() < 0.5 ? "#a8dc6a" : "#4a8a2a");
    for (let i = 0; i < 16; i++) { const a = rn() * W, b = 90 + rn() * 20; R(a, b, 1, 1, rn() < 0.5 ? "#f2d040" : "#ffffff"); R(a, b + 1, 1, 1, "#3a6a22"); }
  };
  const KITE = {
    init() { return {h: 0.45, v: 0, hold: false, fill: 0, bad: 0, gust: 0, gustV: 0, gustT: 3.5, gx: 999, kx: 0, el: 0, inb: false, badT: -9}; },
    band(s) { const c = clamp(0.55 + 0.2 * Math.sin(s.el * 0.45) + 0.08 * Math.sin(s.el * 1.3 + 1) + s.gust, 0.25, 0.8); return [c - 0.13, c + 0.13]; },
    update(s, dt, t) {
      s.el += dt;
      if ((s.gustT -= dt) <= 0) { s.gustT = 3 + Math.random() * 2.5; s.gustV = (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.08); s.gx = -40; s.v += s.gustV * 0.4; }
      s.gust += (s.gustV - s.gust) * Math.min(1, dt * 1.2); s.gustV *= Math.pow(0.6, dt); s.gx += dt * 170;
      s.v += ((s.hold ? 0.3 : -0.24) - s.v) * Math.min(1, dt * 3); s.h += s.v * dt;
      s.kx += (s.gust * 60 - s.kx) * Math.min(1, dt);
      const [lo, hi] = this.band(s); s.inb = s.h >= lo && s.h <= hi;
      s.fill = clamp(s.fill + (s.inb ? dt / 13 : -dt * 0.04), 0, 1);
      if (s.h <= 0.03 || s.h >= 0.97) {
        const low = s.h < 0.5; s.bad++; s.badT = t; s.h = low ? 0.4 : 0.75; s.v = 0;
        if (s.bad >= 3) return lose(I18N.t("The kite took one tumble too many. Try again with a lighter touch."));
        mistake(low ? I18N.t("The kite dipped into the grass! Rozi ran to relaunch it.") : I18N.t("Too high: the line nearly snapped!"));
      }
      if (s.fill >= 1) return win();
      status(I18N.t("Kite in the wind <b>{n} %</b> · {state}", {n: Math.round(s.fill * 100), state: s.inb ? `<span class="ok">${I18N.t("flying high!")}</span>` : s.h < lo ? I18N.t("too low: reel in") : I18N.t("too high: let out line")}));
    },
    down(s) { s.hold = true; }, up(s) { s.hold = false; },
    key(s, k) { if (fire(k) || k === "ArrowUp" || k === "w") s.hold = true; },
    keyup(s, k) { if (fire(k) || k === "ArrowUp" || k === "w") s.hold = false; },
    draw(s, t) {
      x.drawImage(mk("river", paintRiver), 0, 0);
      for (let k = 0; k < 2; k++) { const cx = ((t / (260 + k * 140) + k * 120) % (W + 60)) - 30; alpha(0.7, () => { oval(cx, 44 + k * 6, 9, 2.5, "#ffffff"); oval(cx + 5, 42 + k * 6, 5, 2.5, "#ffffff"); }); }
      for (let k = 0; k < 16; k++) { const gx = (hash(k) * W + t / 40 * (0.6 + hash(k + 5))) % (W + 10) - 5, gy = 67 + hash(k + 2) * 15; if ((t / 300 + k * 1.7) % 4 < 2) r(gx, gy, 2 + (k % 2), 1, "#dff2ff"); }
      for (let k = 0; k < 24; k++) { const rx = 4 + k * 8 + hash(k) * 4, sw = Math.round(Math.sin(t / 500 + k) * 1.2), hh = 5 + hash(k + 1) * 5; r(rx, 84 - hh, 1, hh, "#5a8a3a"); r(rx + sw, 84 - hh - 2, 1, 2, "#8ab85a"); if (k % 3 === 0) r(rx + sw, 84 - hh - 4, 1, 3, "#8a6a3a"); }
      const [lo, hi] = this.band(s), y0 = Math.round(96 - hi * 88), y1 = Math.round(96 - lo * 88);
      alpha(s.inb ? 0.18 : 0.1, () => r(0, y0, W, y1 - y0, "#ffffff"));
      alpha(0.5, () => { for (let a = (t / 20) % 8 - 8; a < W; a += 8) { r(a, y0, 4, 1, "#ffffff"); r(a, y1, 4, 1, "#ffffff"); } });
      for (let k = 0; k < 7; k++) { const sx = (hash(k) * W + t / 6 * (1 + hash(k + 1))) % (W + 30) - 30, sy = y0 + 2 + hash(k + 4) * (y1 - y0 - 4); alpha(0.45, () => r(sx, sy, 8 + hash(k + 7) * 10, 1, "#ffffff")); }
      if (s.gx < W + 40) alpha(0.5, () => { for (let k = 0; k < 5; k++) r(s.gx - k * 9, 20 + k * 13, 24, 1, "#ffffff"); });
      const kx = Math.round(132 + s.kx + Math.sin(t / 700) * 3), ky = Math.round(96 - s.h * 88 + Math.sin(t / 430) * 1.5), hx = 40, hy = 95;
      for (let u = 0; u <= 1; u += 1 / 70) { const px = hx + (kx - hx) * u, py = hy + (ky + 3 - hy) * u + Math.sin(u * Math.PI) * 10; r(px, py, 1, 1, "#f4f0e0"); }
      for (let k = 1; k < 9; k++) { const tx = kx - 1 - k * 2.5, ty = ky + 8 + k * 2.2 + Math.sin(t / 140 - k * 0.8) * 2; r(tx, ty, 1, 1, "#f4f0e0"); if (k % 2 === 0) { r(tx - 1, ty, 3, 1, k % 4 ? "#f2c14e" : "#3a6fd8"); r(tx, ty - 1, 1, 3, k % 4 ? "#f2c14e" : "#3a6fd8"); } }
      const poly = (pts, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.fill(); };
      alpha(0.25, () => poly([kx + 2, ky - 5, kx + 8, ky + 1, kx + 2, ky + 10, kx - 4, ky + 1], "#000000"));
      poly([kx, ky - 8, kx + 7, ky - 1, kx + 7.5, ky + 0.5, kx - 7.5, ky + 0.5, kx - 7, ky - 1], INK); poly([kx - 7.5, ky - 0.5, kx + 7.5, ky - 0.5, kx, ky + 9], INK);
      poly([kx, ky - 7, kx, ky, kx - 6, ky], "#ff8a6a"); poly([kx, ky - 7, kx + 6, ky, kx, ky], "#e0473a");
      poly([kx - 6, ky, kx, ky, kx, ky + 7], "#f2c14e"); poly([kx + 6, ky, kx, ky, kx, ky + 7], "#c99a18");
      r(kx, ky - 7, 1, 15, "#6a4a2a"); r(kx - 6, ky, 13, 1, "#6a4a2a"); r(kx - 3, ky - 4, 1, 1, "#ffd0b8");
      spr("yasokhi", 36, 104, "right", "use", 0);
      const ch = s.inb && Math.floor(t / 280) % 2;
      spr("rozi", 64, 107 - (ch ? 1 : 0), "down", ch ? "lift" : "idle", 0, 0.75);
      spr("lina", 78, 106 - (s.inb && !ch ? 1 : 0), "down", s.inb && !ch ? "lift" : "idle", 0, 0.75);
      if (s.inb && Math.floor(t / 600) % 2) { sparkle(60, 80, t); sparkle(82, 78, t + 200); }
      plate(122, 3, 66, 12); txt(LB.wind, 125, 6, "#fff4c0", INK); bar(144, 7, 40, 3, s.fill, "#7fe08a");
      hint(LB.reelIn, 120, 101);
      if (t - s.badT < 220) alpha(0.2, () => r(0, 0, W, H, "#e0574b"));
    },
  };

  // ================================================================== 6. fishing: strike on the bite, keep the net on the catfish
  const paintBay = ({R, grad, noise, cloud, streaks, rn}) => {
    grad(0, 38, "#64aee6", "#eaf2e4"); cloud(50, 10, 0.9); cloud(150, 18, 0.7);
    for (let a = 0; a < W; a++) { const h1 = 8 + Math.sin(a / 24 + 1) * 4 + Math.sin(a / 7) * 1; R(a, 39 - h1, 1, h1 + 1, "#7aa0b4"); }
    for (let a = 90; a < W; a++) { const h2 = 5 + Math.sin(a / 14) * 2.5; R(a, 40 - h2, 1, h2, "#4f8a7a"); R(a, 40 - h2, 1, 1, "#6aa48a"); }
    for (let i = 0; i < 12; i++) { const a = 100 + rn() * 88; R(a, 37, 2, 2, "#f4f1e6"); R(a, 36, 2, 1, rn() < 0.5 ? "#c8553d" : "#5a5a6a"); }
    grad(40, 72, "#86c4d8", "#1f5f84"); noise(6, 0, 40, W, 72); R(0, 40, W, 1, "#d8f0f4");
    for (let y = 42; y < H; y += 2) streaks(4 + (y - 40) / 10 | 0, "#ffffff", 0.08 + (y - 40) / 600, 0, y, W, 1, 4 + (y - 40) / 6);
    for (let i = 0; i < 30; i++) R(140 + (rn() - 0.5) * 30, 42 + rn() * 30, 2 + rn() * 4, 1, "#fff8e0", 0.5);
    for (let k = 0; k < 6; k++) { const px = 4 + k * 14; R(px, 70, 3, 26, "#5a3e28"); R(px, 70, 1, 26, "#7a5a3a"); R(px, 86, 3, 10, "#1d3a4a", 0.5); R(px - 2, 86, 7, 1, "#d8f0f4", 0.5); }
    R(0, 64, 80, 3, "#a8865a"); for (let a = 0; a < 80; a += 5) { R(a, 64, 4, 1, "#c9a670"); R(a + 4, 64, 1, 3, "#5a3e28"); } R(0, 67, 80, 3, "#6a4a30"); R(0, 70, 80, 1, "#3a281c");
    R(78, 60, 3, 12, "#5a3e28"); R(78, 60, 1, 12, "#7a5a3a"); R(0, 71, 80, 2, "#000000", 0.2);
  };
  const FISH = {
    init() { return {phase: "wait", tm: 1.6 + Math.random() * 1.6, got: 0, esc: 0, zone: 50, zv: 0, f: 72, ft: 72, fsp: 30, prog: 0.3, hold: false, caughtT: -9, biteT: -9, missT: -9, inz: false}; },
    strike(s, t) {
      if (s.phase === "wait") { mistake(I18N.t("Too soon: wait for the float to bob.")); s.tm = 1.4 + Math.random() * 1.5; SFX.splash(); }
      else if (s.phase === "bite") { s.phase = "reel"; s.prog = 0.3; s.zone = 55; s.zv = 0; s.f = 72; s.ft = 40 + Math.random() * 64; S2.ok(); }
    },
    update(s, dt, t) {
      if (s.phase === "wait") { if ((s.tm -= dt) <= 0) { s.phase = "bite"; s.tm = 1.0; s.biteT = t; SFX.plop(); } }
      else if (s.phase === "bite") { if ((s.tm -= dt) <= 0) { s.phase = "wait"; s.tm = 1.5 + Math.random() * 1.5; s.missT = t; } }
      else if (s.phase === "reel") {
        if (Math.abs(s.ft - s.f) < 3 || Math.random() < dt * 0.6) { s.ft = 6 + Math.random() * 132; s.fsp = 18 + Math.random() * 28 + s.got * 8; }
        s.f += Math.sign(s.ft - s.f) * Math.min(Math.abs(s.ft - s.f), s.fsp * dt);
        s.zv = clamp(s.zv + (s.hold ? 130 : -110) * dt, -70, 80); s.zone += s.zv * dt;
        if (s.zone < 0) { s.zone = 0; s.zv = Math.max(0, -s.zv * 0.3); }
        if (s.zone > 110) { s.zone = 110; s.zv = Math.min(0, -s.zv * 0.3); }
        s.inz = s.f >= s.zone && s.f <= s.zone + 34;
        s.prog += s.inz ? dt / 3.2 : -dt / 4;
        if (s.prog >= 1) { s.got++; s.phase = "caught"; s.tm = 1.1; s.caughtT = t; SFX.splash(); S2.ok(); if (s.got >= 2) return win(); }
        else if (s.prog <= 0) {
          s.esc++; s.phase = "wait"; s.tm = 1.8 + Math.random();
          if (s.esc >= 3) return lose(I18N.t("Three catfish got away. Ama Dodo laughs: they're clever ones!"));
          mistake(I18N.t("It wriggled off the hook!"));
        }
      } else if ((s.tm -= dt) <= 0) { s.phase = "wait"; s.tm = 1.4 + Math.random() * 1.4; }
      const say = s.phase === "wait" ? (t - s.missT < 1500 ? I18N.t("It nibbled and swam off. Watch the float…") : I18N.t("Watching the float…")) : s.phase === "bite" ? `<b class="ok">${I18N.t("A bite! Strike now!")}</b>`
                : s.phase === "reel" ? I18N.t("Reel it in: <b>{n} %</b>", {n: Math.round(s.prog * 100)}) + (s.inz ? "" : " · " + I18N.t("keep the net on it!")) : s.phase === "caught" ? `<b class="ok">${I18N.t("Got one!")}</b>` : undefined;
      status(I18N.t("Catfish <b>{n} / 2</b> · {say}", {n: s.got, say}));
    },
    down(s, px, py, t) { s.hold = true; if (s.phase !== "reel") this.strike(s, t); },
    up(s) { s.hold = false; },
    key(s, k, t) { if (fire(k) || k === "ArrowUp" || isR(k)) { s.hold = true; if (s.phase !== "reel") this.strike(s, t); } },
    keyup(s, k) { if (fire(k) || k === "ArrowUp" || isR(k)) s.hold = false; },
    draw(s, t) {
      x.drawImage(mk("bay", paintBay), 0, 0);
      for (let k = 0; k < 18; k++) { const gx = (hash(k) * W + t / 60 * (0.4 + hash(k + 4))) % W, gy = 44 + hash(k + 1) * 66; if ((t / 350 + k * 1.3) % 4 < 1.5) r(gx, gy, 2 + (gy > 80 ? 1 : 0), 1, "#f4fbff"); }
      const by = Math.round(47 + Math.sin(t / 600) * 1), bxp = 150;      // a moored outrigger boat
      alpha(0.25, () => r(bxp - 14, by + 4, 30, 2, "#0f3a50"));
      r(bxp - 12, by, 26, 3, "#c8553d"); r(bxp - 13, by - 1, 2, 1, "#c8553d"); r(bxp + 13, by - 1, 2, 1, "#c8553d"); r(bxp - 12, by, 26, 1, "#e88a6a"); r(bxp - 10, by + 2, 22, 1, "#8a2a1e");
      r(bxp - 8, by - 3, 1, 3, "#5a3e28"); r(bxp + 8, by - 3, 1, 3, "#5a3e28"); r(bxp - 12, by - 3, 26, 1, "#8a6a3a"); r(bxp - 4, by + 4, 12, 1, "#5a3e28");
      r(bxp, by - 16, 1, 14, "#5a3e28"); for (let j = 0; j < 11; j++) r(bxp + 1, by - 15 + j, Math.floor(j * 0.7), 1, j < 3 ? "#ffffff" : "#efe6cc");
      const gb = (t / 25) % 300 - 50; if (gb > -10 && gb < W) { const f = Math.floor(t / 160) % 2; r(gb, 16, 1, 1, "#ffffff"); r(gb - 3, 15 + f, 3, 1, "#e8ecef"); r(gb + 1, 15 + f, 3, 1, "#e8ecef"); }
      for (let k = 0; k < 6; k++) { const ph = (t / 1400 + k / 6) % 1; alpha(0.4 * (1 - ph), () => { x.strokeStyle = "#e8f8ff"; x.lineWidth = 1; x.beginPath(); x.ellipse(5.5 + k * 14, 86.5, 3 + ph * 4, 1 + ph, 0, 0, 7); x.stroke(); }); }
      spr("dodo", 16, 65, "right", s.phase === "caught" ? "lift" : "idle", 0);
      spr("farmer", 40, 65, "right", "use", 0);
      spr("dodo_kid", 64, 67, "right", s.phase === "caught" && Math.floor(t / 200) % 2 ? "lift" : "crouch", 0, 0.75);
      const reel = s.phase === "reel", bend = reel ? 5 + Math.sin(t / 90) * 2 : 0, tipx = 84 - bend * 0.6, tipy = 28 + bend;
      line(44, 57, tipx, tipy, "#6a4a2a", 2); line(44, 56, tipx, tipy - 1, "#a8865a", 1); r(43, 56, 3, 3, "#3a3f46");
      let ex, ey;
      if (reel || s.phase === "caught") { ex = 96 + s.f * 0.55; ey = 80 + Math.sin(t / 70) * 1.5; }
      else { const dip = s.phase === "bite" ? (Math.floor(t / 110) % 2 ? 3 : 1) : 0; ex = 128; ey = 76 + Math.round(Math.sin(t / 500) * 1) + dip; }
      for (let u = 0; u <= 1; u += 1 / 60) r(tipx + (ex - tipx) * u, tipy + (ey - tipy) * u + Math.sin(u * Math.PI) * (reel ? 2 : 7), 1, 1, "#f4f4ee");
      if (reel) {
        for (let k = 0; k < 3; k++) { const ph = (t / 300 + k / 3) % 1; alpha(0.6 * (1 - ph), () => { x.strokeStyle = "#ffffff"; x.lineWidth = 1; x.beginPath(); x.ellipse(ex + 0.5, ey + 1.5, 3 + ph * 8, 1 + ph * 2, 0, 0, 7); x.stroke(); }); }
        r(ex - 3 + Math.round(Math.sin(t / 60) * 2), ey, 6, 2, "#4a4438"); for (let k = 0; k < 4; k++) r(ex + (Math.random() - 0.5) * 10, ey - 1 - Math.random() * 3, 1, 1, "#ffffff");
      } else if (s.phase !== "caught") {
        alpha(0.5, () => { x.strokeStyle = "#e8f8ff"; x.lineWidth = 1; x.beginPath(); x.ellipse(ex + 0.5, ey + 3.5, 4 + Math.sin(t / 400), 1.2, 0, 0, 7); x.stroke(); });
        r(ex - 1, ey - 1, 3, 2, "#e0473a"); r(ex - 1, ey - 1, 1, 1, "#ff9a8a"); r(ex - 1, ey + 1, 3, 2, "#f4f5f7"); r(ex, ey - 3, 1, 2, "#2a2622");
        if (s.phase === "bite") {
          const ph = ((t - s.biteT) / 400) % 1; alpha(1 - ph, () => { x.strokeStyle = "#ffffff"; x.lineWidth = 1; x.beginPath(); x.ellipse(ex + 0.5, ey + 3.5, 3 + ph * 10, 1 + ph * 3, 0, 0, 7); x.stroke(); });
          bubble(ex, ey - 6, 9, 11); txt("!", ex - 0.5, ey - 14, "#e0473a");
        }
      }
      if (s.phase === "caught") { const u = (t - s.caughtT) / 1100, fy = 56 - Math.abs(Math.sin(u * Math.PI * 3)) * 10; ico("catfish", 72, fy); sparkle(66, 44, t); sparkle(80, 48, t + 150); }
      plate(3, 3, 44, 14); txt(LB.catch, 6, 7, "#fff4c0", INK);
      for (let k = 0; k < 2; k++) { if (k < s.got) ico("catfish", 31 + k * 9, 10); else r(28 + k * 9, 9, 6, 2, "#ffffff33"); }
      if (reel) {
        box(18, 91, 156, 16, "#c9a36a"); for (let a = 26; a < 172; a += 24) { r(a, 91, 2, 16, "#a8804a"); r(a, 91, 1, 16, "#e8c890"); }
        r(22, 94, 148, 10, "#1f5a7a"); r(22, 94, 148, 1, "#0f3a50");
        for (let a = (t / 30) % 12; a < 146; a += 12) r(22 + a, 99 + Math.round(Math.sin(a + t / 300)), 4, 1, "#3f84a8");
        const zx = Math.round(24 + s.zone);
        alpha(s.inz ? 0.55 : 0.35, () => r(zx, 94, 34, 10, s.inz ? "#a7e8b0" : "#d8f0f4"));
        for (let a = 0; a < 34; a += 3) for (let b = 0; b < 10; b += 3) r(zx + a + (b % 2), 94 + b, 1, 1, "#ffffff66");
        r(zx, 93, 34, 1, "#fff4c0"); r(zx, 104, 34, 1, "#fff4c0"); r(zx, 93, 1, 12, "#fff4c0"); r(zx + 33, 93, 1, 12, "#fff4c0");
        ico("catfish", 24 + s.f, 99 + Math.round(Math.sin(t / 80)));
        bar(18, 86, 156, 2, s.prog, "#f2c14e");
      } else if (s.phase === "wait") hint(LB.waitBite, 94, 102);
      else if (s.phase === "bite") hint(LB.tapNow, 130, 102);
    },
  };

  // ================================================================== 7. milking: left, right, on the beat, and stop at the line
  const paintBarn = ({q, R, E, grad, noise, rn}) => {
    for (let a = 0; a < W; a += 12) {
      const c = ["#8a5a32", "#7a4e2a", "#946236"][rn() * 3 | 0];
      R(a, 0, 12, 84, c); R(a, 0, 1, 84, L(c, 0.2)); R(a + 11, 0, 1, 84, D(c, 0.45));
      for (let i = 0; i < 6; i++) R(a + 2 + rn() * 8, rn() * 80, 1, 6 + rn() * 14, D(c, 0.2), 0.7);
      R(a + 5, 8, 1, 1, "#3a281c"); R(a + 5, 72, 1, 1, "#3a281c");
    }
    noise(8, 0, 0, W, 84);
    R(0, 0, W, 5, "#4a2e1a"); R(0, 0, W, 1, "#6a4a30"); R(0, 5, W, 1, "#2a1a10");
    R(146, 11, 32, 24, "#3a281c"); grad(13, 20, "#8ac4ea", "#dcefd8", 148, 28); E(158, 31, 10, 3, "#5a9a4a"); E(172, 32, 8, 2, "#4a8a3a");
    R(161, 13, 2, 20, "#5a3a22"); R(148, 22, 28, 2, "#5a3a22"); R(145, 34, 34, 2, "#a8865a"); R(145, 34, 34, 1, "#c9a670");
    q.fillStyle = "#fff4c8"; q.globalAlpha = 0.08; q.beginPath(); q.moveTo(148, 34); q.lineTo(178, 34); q.lineTo(150, 104); q.lineTo(106, 104); q.fill(); q.globalAlpha = 1;
    R(20, 14, 1, 10, "#3a281c"); E(20, 28, 5, 4, "#b8955a"); E(20, 28, 3, 2, "#7a4e2a");                 // a coil of rope on a peg
    grad(84, 28, "#c8a85a", "#9a7a36"); noise(14, 0, 84, W, 28);
    for (let i = 0; i < 220; i++) { const a = rn() * W, b = 84 + rn() * 28, l = 2 + rn() * 4, d = rn() < 0.5 ? 1 : -1; for (let k = 0; k < l; k++) R(a + k, b + k * d * 0.4, 1, 1, ["#e8d080", "#b8943e", "#f2e0a0", "#8a6a2a"][i % 4], 0.8); }
    R(0, 84, W, 1, "#5a3a1e", 0.6);
    R(166, 64, 26, 22, "#d8b860"); R(166, 64, 26, 1, "#f2dc90"); for (let k = 0; k < 30; k++) R(167 + rn() * 24, 65 + rn() * 20, 2, 1, rn() < 0.5 ? "#f2dc90" : "#a8883a");
    R(166, 74, 26, 1, "#7a5a2a"); R(166, 85, 26, 1, "#6a4a20");
  };
  const MILK = {
    P: 0.62,
    init() { return {lv: 0, t0: null, used: {}, shifts: 0, shift: 0, shiftT: -9, sq: -9, side: 0, still: 0, perfT: -9, beatN: -1, spillT: -9, badT: -9}; },
    update(s, dt, t) {
      if (s.t0 == null) s.t0 = t;
      const n = Math.floor(((t - s.t0) / 1000 - 1.2) / this.P);
      if (n > s.beatN && n >= 0) { s.beatN = n; SFX.beat(); }
      s.shift *= Math.pow(0.03, dt); s.still += dt;
      if (s.lv >= 0.8 && s.still > 1.2) return win();
      const next = Math.max(0, Math.ceil(((t - s.t0) / 1000 - 1.2) / this.P - 0.32)) % 2 ? I18N.t("right") : I18N.t("left"), pc = Math.round(s.lv * 100);
      status(s.lv >= 0.8 ? I18N.t("Bucket {v} · that's enough: stop now!", {v: `<b class="ok">${I18N.t("{n} %", {n: pc})}</b>`})
                         : I18N.t("Bucket <b>{n} %</b> · next: <b>{side}</b>", {n: pc, side: next}) + (s.shifts ? " · " + I18N.t("Bunga is restless ({n}/4)", {n: s.shifts}) : ""));
    },
    press(s, side, t) {
      if (s.t0 == null) return;
      s.still = 0;
      const sec = (t - s.t0) / 1000 - 1.2, n = Math.round(sec / this.P), d = Math.abs(sec - n * this.P);
      if (n < 0) return;
      if (d <= 0.21 && !s.used[n] && side === n % 2) {
        s.used[n] = true; s.sq = t; s.side = side; const perfect = d < 0.08; if (perfect) s.perfT = t;
        s.lv += perfect ? 0.065 : 0.052; SFX.squirt();
        if (s.lv > 0.95) { s.lv = 0.72; s.spillT = t; mistake(I18N.t("Too much! It slopped over the top.")); }
      } else {
        s.shifts++; s.shift = side ? 5 : -5; s.shiftT = t; s.badT = t; SFX.moo();
        if (s.shifts >= 4) return lose(I18N.t("Bunga kicked the bucket over! Keep to the beat next time."));
        mistake(side !== n % 2 && d <= 0.21 && !s.used[n] ? I18N.t("Wrong side: Bunga shifted her feet.") : I18N.t("Off the beat: Bunga shifted her feet."));
      }
    },
    down(s, px, py, t) { this.press(s, px < W / 2 ? 0 : 1, t); },
    key(s, k, t) { if (isL(k)) this.press(s, 0, t); else if (isR(k)) this.press(s, 1, t); },
    cow(s, t) {
      const o = Math.round(s.shift), c = "#b8642f", cl = L(c, 0.25), cd = D(c, 0.28), wh = "#f1ece0", hoof = "#2a2216";
      const lift = t - s.shiftT < 700 ? -3 : 0, chew = Math.floor(t / 220) % 2, sw = Math.sin(t / 380) * 4;
      const ear = Math.floor(t / 1700) % 3 === 0 && (t % 1700) < 200 ? -2 : 0;
      shadow(106 + o, 94, 48, 4, 0.35);
      const leg = (lx, near) => {
        const col = near ? c : D(c, 0.35), w2 = near ? wh : D(wh, 0.3), a = lx + o;
        r(a - 1, 58, 9, 36, INK); r(a, 58, 7, 22, col); if (near) r(a, 58, 2, 22, L(c, 0.2)); r(a + 5, 58, 2, 22, D(col, 0.25)); r(a + 1, 74, 5, 2, D(col, 0.2));
        r(a, 80, 7, 10, w2); if (near) r(a, 80, 2, 10, "#ffffff"); r(a, 90, 7, 3, hoof); r(a, 90, 7, 1, "#4a3a2a");
      };
      leg(80, false); leg(140, false);
      for (let k = 0; k < 30; k++) { const tx = 151 + o + Math.round(Math.sin(k / 30 * 1.6) * sw); r(tx - 1, 38 + k, 3, 1, INK); r(tx, 38 + k, 1, 1, k < 4 ? c : cd); }   // the tail swishing
      oval(151 + o + sw * 0.95, 70, 2.5, 3.5, INK); oval(151 + o + sw * 0.95, 70, 1.6, 2.6, "#3a2a1e");
      oval(73 + o, 47, 13, 13, INK);                                                    // neck outline, then the barrel of the body shaded inside its own shape
      oval(108 + o, 50, 43, 17.5, INK);
      x.save(); x.beginPath(); x.ellipse(108 + o, 50, 42, 16.5, 0, 0, 7); x.clip();
      r(60 + o, 30, 100, 40, c); oval(100 + o, 38, 42, 8, cl); oval(94 + o, 36, 26, 3, L(c, 0.4));
      r(60 + o, 59, 100, 10, cd); r(60 + o, 64, 100, 6, D(c, 0.42));
      oval(151 + o, 56, 12, 12, wh); oval(149 + o, 51, 6, 5, "#ffffff"); r(138 + o, 63, 20, 6, D(wh, 0.22));
      r(70 + o, 34, 70, 1, D(c, 0.5));
      x.restore();
      oval(73 + o, 47, 12, 12, c); oval(71 + o, 42, 8, 4, cl);
      const sqL = s.side === 0 && t - s.sq < 140, sqR = s.side === 1 && t - s.sq < 140;
      oval(122 + o, 67, 9.5, 5.5, INK); oval(122 + o, 67, 8.5, 4.6, "#e8a0a0"); oval(120 + o, 65.5, 4, 2, "#f8c8c8");
      for (const [tx, sq] of [[117, sqL], [126, sqR]]) { const h = sq ? 3 : 5; r(tx - 1 + o, 71, 4, h + 1, INK); r(tx + o, 71, 2, h, "#d88888"); r(tx + o, 71, 1, h, "#f0b0b0"); }
      leg(70, true); leg(131, true);
      const hx = 54 + o, hy = 48 + lift;
      r(hx + 5, hy - 7 + ear, 9, 4, INK); r(hx + 6, hy - 6 + ear, 7, 2, cd); r(hx + 7, hy - 6 + ear, 4, 1, "#e8a0a0");
      r(hx + 1, hy - 12, 3, 5, INK); r(hx + 2, hy - 11, 1, 4, "#e8e0c8");
      oval(hx, hy, 11, 9, INK); oval(hx - 8, hy + 6, 7, 5.5, INK);
      oval(hx, hy, 10, 8, c); oval(hx - 2, hy - 3, 6, 3, cl);
      oval(hx - 8, hy + 6 + chew * 0.5, 6, 4.5, "#4a3328"); oval(hx - 9, hy + 4, 3, 1.4, "#6a5040"); r(hx - 12, hy + 5, 1, 1, INK); r(hx - 7, hy + 5, 1, 1, INK);
      r(hx - 2, hy - 2, 2, 2, INK); r(hx - 2, hy - 2, 1, 1, "#ffffff");
      r(hx + 2, hy - 5, 1, 11, "#6a5040"); r(hx - 2, hy + 6, 3, 3, "#c9a14a"); r(hx - 2, hy + 6, 1, 1, "#f6dc90");          // the halter
      if (t - s.shiftT < 900) { bubble(36 + o, 30 + lift, 24, 11, 46 + o); txt(LB.moo, 30 + o, 22 + lift, "#5a3a2a"); }
    },
    draw(s, t) {
      x.drawImage(mk("barn", paintBarn), 0, 0);
      for (let k = 0; k < 10; k++) { const ph = (t / 7000 + hash(k)) % 1; alpha(0.5 * Math.sin(ph * Math.PI), () => r(120 + hash(k + 1) * 50 - ph * 30, 40 + ph * 60, 1, 1, "#fff4c8")); }
      spr("zebua", 178, 88, "left", "idle", 0);
      spr("ita", 24, 98, "right", "use", 0);
      line(29, 85, 53 + Math.round(s.shift), 55, "#b8955a", 1);
      this.cow(s, t);
      // the bucket, and milk in it
      const bc = 122;
      shadow(bc, 102, 12, 2, 0.4);
      for (let y = 84; y < 101; y++) { const hw = 10 - (y - 84) * 0.15; r(bc - hw, y, hw * 2, 1, "#a2acb8"); r(bc - hw, y, 2, 1, "#d7dde2"); r(bc + hw - 3, y, 3, 1, "#6f7a87"); }
      r(bc - 10, 89, 20, 1, "#7f8a97"); r(bc - 10, 96, 20, 1, "#7f8a97");
      oval(bc, 84, 10, 3, "#d7dde2"); oval(bc, 84, 9, 2.2, "#3a3f46");
      if (s.lv > 0.02) oval(bc, 84.5, 9 * Math.min(1, 0.35 + s.lv * 0.65), 2 * Math.min(1, 0.4 + s.lv * 0.6), "#f4f1e6");
      if (t - s.sq < 150) { const tx = s.side ? 126 : 117; line(tx + 0.5, 76, bc + (s.side ? 2 : -2), 84, "#ffffff", 1); for (let k = 0; k < 3; k++) r(bc + (Math.random() - 0.5) * 10, 82 - Math.random() * 3, 1, 1, "#ffffff"); }
      if (t - s.spillT < 600) for (let k = 0; k < 8; k++) r(bc - 12 + k * 3, 86 + ((t - s.spillT) / 40 + k * 3) % 14, 1, 2, "#f4f1e6");
      spr("farmer", 150, 102, "left", t - s.sq < 150 ? "use" : "crouch", 0);
      // the beat: a ring closes on the side to squeeze next
      const sec = (t - (s.t0 || t)) / 1000 - 1.2, nb = Math.max(0, Math.ceil(sec / this.P)), frac = clamp((nb * this.P - sec) / this.P, 0, 1);
      plate(56, 2, 80, 22);
      for (const side of [0, 1]) {
        const cx = side ? 116 : 76, cy = 13, want = nb % 2 === side, good = s.side === side && t - s.sq < 200, bad = t - s.badT < 250;
        const col = good ? "#43a047" : bad && want ? "#e0574b" : want ? "#f2c14e" : "#7d8794";
        oval(cx + 0.5, cy + 1, 8, 8, D(col, 0.5)); oval(cx, cy, 8, 8, col); oval(cx - 2, cy - 3, 3, 2, L(col, 0.5));
        for (let k = 0; k < 4; k++) r(side ? cx - 2 + k : cx + 1 - k, cy - 3 + k, 1, 7 - k * 2, INK);
        if (want) ring(cx, cy, 8 + frac * 12, "#fff4c0", 0, 7, 1);
      }
      r(95, 12, 2, 2, frac > 0.85 ? "#fff4c0" : "#5d6672");
      box(181, 26, 8, 64, "#2a2f36"); r(182, 27, 6, 62, "#1d232a"); const mh = Math.round(62 * clamp(s.lv, 0, 1)); r(182, 89 - mh, 6, mh, "#f4f1e6"); r(182, 89 - mh, 6, 1, "#ffffff");
      for (const v of [0.8, 0.95]) r(179, Math.round(89 - 62 * v), 12, 1, "#f2c14e");
      alpha(0.25, () => r(182, Math.round(89 - 62 * 0.95), 6, Math.round(62 * 0.15), "#f2c14e"));
      oval(185, 21, 2.5, 3, "#f4f1e6"); r(185, 17, 1, 2, "#f4f1e6");
      if (t - s.perfT < 300) sparkle(bc, 78, t);
    },
  };

  // ================================================================== 8. tractor: pump the choke, turn the key in the green, three times
  const paintYard = ({R, grad, noise, blobs, pebbles, cloud, palm, rn}) => {
    grad(0, 60, "#6ab2ea", "#e2f0f2"); cloud(100, 12, 1); cloud(178, 28, 0.7);
    for (let k = 0; k < 4; k++) R(0, 48 + k * 3, W, 3, ["#8ab85a", "#a8c86a", "#6a9a4a", "#9ac060"][k]);
    blobs(14, "#3f6a3a", 1, 5, 0, 44, W, 4); palm(150, 48, 16, 1); palm(176, 50, 12, -1);
    for (let a = 0; a < 58; a++) R(a, 32, 1, 30, ["#8a95a2", "#a2acb8", "#bac3cd", "#a2acb8", "#7f8a97"][a % 5]);
    R(0, 28, 62, 4, "#6a5a4a"); R(0, 28, 62, 1, "#8a7a6a"); R(0, 32, 58, 1, "#4a525e"); R(16, 40, 22, 22, "#2a2622"); R(16, 40, 22, 1, "#4a4440");
    for (let i = 0; i < 6; i++) R(rn() * 56, 34 + rn() * 26, 2, 8, "#8a4a22", 0.2);
    grad(60, 52, "#b8946a", "#8a6a42"); noise(18, 0, 60, W, 52); blobs(20, "#6a4a2a", 0.18, 10, 0, 62, W, 48);
    for (let a = 0; a < W; a++) { R(a, 98 + Math.sin(a / 30) * 2, 1, 3, "#6a4a2a", 0.3); R(a, 106 + Math.sin(a / 30 + 1) * 2, 1, 3, "#6a4a2a", 0.3); }
    pebbles(40, "#a8a090", 0, 62, W, 48);
    for (let i = 0; i < 40; i++) R(rn() * W, 60 + rn() * 4, 1, 2, "#6a9a4a");
  };
  const wheel = (cx, cy, R0, rim, t, spin) => {
    oval(cx, cy, R0, R0, "#1d1f24");
    for (let k = 0; k < (R0 > 15 ? 22 : 12); k++) { const a = spin + k * Math.PI * 2 / (R0 > 15 ? 22 : 12), lx = cx + Math.cos(a) * (R0 - 1), ly = cy + Math.sin(a) * (R0 - 1); r(lx - 1, ly - 1, 3, 3, ly < cy && lx < cx + 4 ? "#4a4d56" : "#2e3138"); }
    oval(cx, cy, R0 * 0.74, R0 * 0.74, "#2a2d34"); oval(cx, cy, rim, rim, "#c99a18"); oval(cx - 0.5, cy - 0.5, rim - 1, rim - 1, "#f2c14e");
    oval(cx, cy, rim * 0.45, rim * 0.45, "#c99a18");
    for (let k = 0; k < 6; k++) { const a = spin + k * 1.047; r(cx + Math.cos(a) * rim * 0.65, cy + Math.sin(a) * rim * 0.65, 1, 1, "#8a6a10"); }
    oval(cx, cy, 1.5, 1.5, "#5a4a10"); ring(cx, cy, R0 - 0.5, "#ffffff", Math.PI * 1.1, Math.PI * 1.45, 1);
  };
  const SAY = {pump: t("PUMP IT!"), flooded: t("FLOODED!"), ooh: t("OOH!"), nearly: t("NEARLY!"), brilliant: t("BRILLIANT!"), blimey: t("BLIMEY!")};
  const TRAC = {
    BANDS: [[0.45, 0.6], [0.58, 0.72], [0.7, 0.82]],
    nv(s, t) { return clamp(s.n + (s.n > 0.08 && !s.run ? 0.045 * Math.sin(t / 140) : 0), 0, 1.05); },     // the needle flutters a little
    init() { return {n: 0.1, stage: 0, bad: 0, pumpT: -9, keyT: -9, puffs: [], shake: 0, run: false, say: SAY.pump, sayT: performance.now() + 2500, bangT: -9, cool: 0}; },
    smoke(s, k, col, big = 1) { for (let i = 0; i < k; i++) s.puffs.push({x: 105 + Math.random() * 3, y: 15, vx: (Math.random() - 0.35) * 20 * big, vy: -12 - Math.random() * 16 * big, r: 2 + Math.random() * 2 * big, a: 0, col}); },
    say(s, w, t) { s.say = w; s.sayT = t; },
    pump(s, t) {
      if (s.run || s.cool > 0) return;
      s.n += 0.08; s.pumpT = t; S2.tick();
      if (s.n > 1) {
        s.n = 0; s.bad++; s.bangT = t; this.smoke(s, 14, "#2a2a2a", 1.6); this.say(s, SAY.flooded, t); SFX.bang();
        if (s.bad >= 4) return lose(I18N.t("The battery's flat. Pak Jeremi says he'll push-start her tomorrow."));
        mistake(I18N.t("Flooded it! Too much choke."));
      }
    },
    crank(s, t) {
      if (s.run || s.cool > 0) return;
      s.keyT = t; const [g0, g1] = this.BANDS[s.stage], v = this.nv(s, t);
      if (v >= g0 && v <= g1) {
        s.stage++; s.shake = 0.6; SFX.crank(); this.smoke(s, 5 + s.stage * 3, "#9aa0a6");
        this.say(s, ["", SAY.ooh, SAY.nearly, SAY.brilliant][s.stage], t); s.n = 0; s.cool = s.stage < 3 ? 1.4 : 0;
        if (s.stage >= 3) { s.run = true; SFX.roar(); return win(); }
      } else {
        s.bad++; s.bangT = t; s.shake = 0.3; SFX.bang(); this.smoke(s, 10, "#3a3a3a", 1.3); this.say(s, SAY.blimey, t);
        const low = v < g0; s.n = Math.max(0, s.n - 0.2);
        if (s.bad >= 4) return lose(I18N.t("The battery's flat. Pak Jeremi says he'll push-start her tomorrow."));
        mistake(low ? I18N.t("Not enough choke yet: it just coughed.") : I18N.t("Too rich: BANG! Turn the key a little sooner."));
      }
    },
    update(s, dt, t) {
      if (!s.run) s.n = Math.max(0, s.n - dt * 0.12);
      if (s.cool > 0) { s.cool -= dt; s.shake = Math.max(s.shake, 0.1); if (Math.random() < dt * 5) this.smoke(s, 1, "#9aa0a6"); }
      s.shake = Math.max(0, s.shake - dt);
      for (const p of s.puffs) { p.a += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 6; p.vy *= 0.98; }
      s.puffs = s.puffs.filter(p => p.a < 2);
      const [g0, g1] = this.BANDS[Math.min(2, s.stage)], v = this.nv(s, t), inb = v >= g0 && v <= g1;
      status(I18N.t("Cranks <b>{n} / 3</b> · {state}", {n: s.stage, state: s.cool > 0 ? I18N.t("she coughs and splutters… wait") : inb ? `<b class="ok">${I18N.t("in the green: turn the key!")}</b>` : s.n < g0 ? I18N.t("pump the choke") : I18N.t("too much: let it settle")}));
    },
    down(s, px, py, t) { if (px < W / 2) this.pump(s, t); else this.crank(s, t); },
    key(s, k, t) { if (k === "ArrowUp" || k === "p" || k === "w" || isL(k)) this.pump(s, t); else if (fire(k) || k === "k" || isR(k)) this.crank(s, t); },
    draw(s, t) {
      x.drawImage(mk("yard", paintYard), 0, 0);
      const chick = (t / 30) % 260 - 30;     // a hen crossing the yard
      if (chick > -10 && chick < W + 10) { const cx = Math.round(W - chick), cy = 108, pk = Math.floor(t / 300) % 3 === 0; r(cx, cy - 4, 5, 4, "#f4f1e6"); r(cx, cy - 4, 5, 1, "#ffffff"); r(cx - 1, cy - 6 + (pk ? 3 : 0), 2, 2, "#f4f1e6"); r(cx - 2, cy - 5 + (pk ? 3 : 0), 1, 1, "#e8b830"); r(cx - 1, cy - 7 + (pk ? 3 : 0), 1, 1, "#e0574b"); r(cx + 5, cy - 5, 1, 2, "#e8e0d0"); r(cx + 1, cy, 1, 1, "#e8b830"); r(cx + 3, cy, 1, 1, "#e8b830"); }
      const run = s.run, j = run ? Math.round(Math.sin(t / 30)) : s.shake > 0 ? Math.round(Math.sin(t / 25) * 1.5) : 0, red = "#d8402f", spin = run ? t / 200 : 0;
      shadow(118, 104, 60, 4, 0.4);
      wheel(148, 80 + j * 0, 26, 12, t, spin);
      x.save(); x.translate(0, j);
      box(126, 18, 4, 40, "#2a2f36"); box(166, 18, 4, 40, "#2a2f36"); box(122, 13, 52, 6, red); r(122, 13, 52, 1, L(red, 0.4));
      alpha(0.35, () => r(130, 19, 36, 24, "#cfe6f2")); alpha(0.5, () => { x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(132, 19); x.lineTo(138, 19); x.lineTo(130, 30); x.lineTo(130, 24); x.fill(); });
      ring(140, 40, 4, "#1d232a", 0, 7, 2); line(140, 44, 146, 54, "#1d232a", 2); box(150, 44, 10, 10, "#2a2622");
      x.lineWidth = 6; x.strokeStyle = D(red, 0.25); x.beginPath(); x.arc(148, 80, 29, Math.PI * 1.02, Math.PI * 1.98); x.stroke();
      x.lineWidth = 4; x.strokeStyle = red; x.beginPath(); x.arc(148, 79, 29, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
      x.lineWidth = 1; x.strokeStyle = L(red, 0.45); x.beginPath(); x.arc(148, 79, 31, Math.PI * 1.15, Math.PI * 1.5); x.stroke();
      r(68, 76, 60, 7, "#2a2f36");
      box(64, 50, 66, 27, red); r(65, 51, 64, 2, L(red, 0.45)); r(65, 53, 1, 22, L(red, 0.2)); r(64, 75, 66, 2, D(red, 0.4));
      for (let k = 0; k < 4; k++) r(100, 56 + k * 4, 22, 1, D(red, 0.35));
      r(68, 66, 56, 2, "#f2c14e"); txt("BIG RED", 70, 58, "#f4f1e6", D(red, 0.45));
      box(58, 52, 8, 24, "#3a3f46"); for (let k = 0; k < 5; k++) r(59, 54 + k * 4, 6, 1, "#9aa5af"); oval(61, 49, 3, 3, "#fff4c0"); r(60, 48, 1, 1, "#ffffff");
      const flap = t - s.keyT < 300 || t - s.bangT < 300 || run;
      box(103, 22, 5, 29, "#3a3f46"); r(104, 22, 1, 29, "#8a939c"); box(102, flap ? 15 : 19, 7, 3, "#2a2f36");
      x.restore();
      wheel(84, 94, 13, 6, t, spin * 2);
      for (const p of s.puffs) alpha((1 - p.a / 2) * 0.75, () => { oval(p.x, p.y, p.r, p.r * 0.85, p.col); oval(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.45, p.r * 0.35, L(p.col, 0.35)); });
      if (t - s.bangT < 250) { alpha(0.5, () => oval(105, 14, 10, 7, "#fff0a0")); for (let k = 0; k < 8; k++) r(105 + (Math.random() - 0.5) * 24, 14 + (Math.random() - 0.5) * 16, 2, 2, k % 2 ? "#ffffff" : "#f2c14e"); }
      const cheer = run || (t - s.sayT < 900 && s.say !== SAY.blimey && s.say !== SAY.flooded && s.say !== SAY.pump);
      spr("jeremy", 28, 104, "right", cheer ? (Math.floor(t / 250) % 2 ? "lift" : "idle") : t - s.bangT < 600 ? "crouch" : "idle", 0);
      if (t < s.sayT + 1800 || run) { const w = tw(s.say) + 8; bubble(Math.max(w / 2 + 2, 28), 72, w, 11, 30); txt(s.say, Math.max(w / 2 + 2, 28) - w / 2 + 4, 64, "#c8403a"); }
      // the dashboard: choke, gauge, key
      box(3, 3, 72, 40, "#2a2f36"); r(5, 5, 68, 36, "#3a414c"); for (const [a, b] of [[6, 6], [71, 6], [6, 39], [71, 39]]) bolt(a, b, "#9aa5af");
      const gx = 25, gy = 24, A = v => Math.PI * (0.8 + 1.4 * v), [g0, g1] = this.BANDS[Math.min(2, s.stage)];
      oval(gx, gy, 15, 15, "#1d232a"); oval(gx, gy, 13.5, 13.5, "#f6f3e8"); ticks(gx, gy, 10, 12.5, 10, A, "#3a3f46");
      ring(gx, gy, 8.5, "#43a047", A(g0), A(g1), 3); ring(gx, gy, 8.5, "#e0574b", A(0.9), A(1), 3);
      const na = A(clamp(this.nv(s, t), 0, 1)); alpha(0.3, () => line(gx + 1, gy + 1, gx + 1 + Math.cos(na) * 11, gy + 1 + Math.sin(na) * 11, "#000000", 2));
      line(gx, gy, gx + Math.cos(na) * 11, gy + Math.sin(na) * 11, "#1d232a", 2); oval(gx, gy, 2, 2, "#c8403a"); glass(gx, gy, 13.5, 0.4);
      for (let k = 0; k < 3; k++) oval(28 + k * 5 - 8, 39, 1.5, 1.5, k < s.stage ? "#7fe08a" : "#1d3a20");
      const pl = t - s.pumpT < 140 ? 4 : 0;
      r(48, 14 + pl, 2, 12 - pl, "#c3c9ce"); box(45, 11 + pl, 8, 4, "#c8403a"); r(46, 12 + pl, 6, 1, "#ff9a8a"); r(45, 26, 8, 2, "#1d232a"); txt(LB.pump, 40, 31, "#f4f1e6");
      oval(67, 20, 5, 5, "#1d232a"); oval(67, 20, 4, 4, "#8a939c"); const ka = t - s.keyT < 250 ? 0.9 : 0;
      x.save(); x.translate(67, 20); x.rotate(ka); box(-1, -7, 3, 9, "#e8c35a"); box(-3, -11, 7, 5, "#e8c35a"); r(-1, -10, 2, 1, "#3a3f46"); x.restore(); txt(LB.key, 62, 31, "#f4f1e6");
      hint(LB.tapPump, 3, 102); hint(LB.tapKey, 128, 102);
    },
  };

  // ================================================================== 9. stock: city goods to the left crate, local goods to the right
  const CITY = ["paint", "radio", "tea"], LOCAL = ["fish", "egg", "mango", "chilli"];
  const GNAME = {paint: t("Paint"), radio: t("A radio"), tea: t("Tea"), fish: t("Fish"), egg: t("Eggs"), mango: t("Mangoes"), chilli: t("Chillies"), banana: t("bananas"), coconut: t("a coconut")};
  const GFRONT = {paint: t("Paint"), radio: t("radio"), tea: t("Tea"), fish: t("Fish"), egg: t("Eggs"), mango: t("Mangoes"), chilli: t("Chillies"), banana: t("bananas"), coconut: t("a coconut")};   // the item at the front of the belt
  const paintShop = ({R, grad, noise, rn}) => {
    grad(0, 74, "#efe4c8", "#ddd0b0"); noise(8, 0, 0, W, 74);
    const goods = ["#c8403a", "#3a6fd8", "#f2c14e", "#4f9a3a", "#e8963c", "#f4f1e6", "#8a5a9a", "#2a2f36"];
    for (const sy of [22, 40, 58]) {
      let a = 6;
      while (a < 186) {
        const ww = 3 + rn() * 5 | 0, hh = 5 + rn() * 9 | 0, c = goods[rn() * goods.length | 0], kind = rn();
        if (kind < 0.35) { R(a, sy - hh, ww, hh, c); R(a, sy - hh, 1, hh, L(c, 0.3)); R(a + ww - 1, sy - hh, 1, hh, D(c, 0.3)); R(a, sy - hh + 2, ww, 1, "#f4f1e6", 0.7); }
        else if (kind < 0.7) { R(a, sy - hh, ww, hh, c); R(a, sy - hh, ww, 1, "#c3c9ce"); R(a, sy - 2, ww, 1, "#c3c9ce"); R(a, sy - hh, 1, hh, L(c, 0.35)); }
        else { R(a + 1, sy - hh, Math.max(1, ww - 2), 2, c); R(a, sy - hh + 2, ww, hh - 2, mix(c, "#cfe6f2", 0.5)); R(a, sy - hh + 2, 1, hh - 2, "#ffffff"); }
        a += ww + (rn() < 0.2 ? 3 : 1);
      }
      R(2, sy, 188, 3, "#8a5a32"); R(2, sy, 188, 1, "#b07a4a"); R(2, sy + 3, 188, 2, "#000000", 0.18);
    }
    R(0, 62, W, 12, "#5f8a76"); R(0, 62, W, 1, "#8ab8a0"); R(0, 73, W, 1, "#3a5a4a");
    let i = 0;
    for (let ty = 74, row = 0; ty < H; ty += 8, row++) for (let tx = (row % 2) * 6 - 6; tx < W; tx += 12, i++) { const c = (i + row) % 2 ? "#d8c8a4" : "#c4ac84"; R(tx, ty, 12, 8, c); R(tx, ty, 12, 1, L(c, 0.25)); R(tx, ty, 1, 8, D(c, 0.15)); }
    noise(10, 0, 74, W, 38);
  };
  const STOCK = {
    init() { return {queue: shuffle([...CITY, "paint", "tea", ...LOCAL, "fish", "mango", "chilli"]), belt: [], fly: [], fall: [], inC: [], inL: [], spawnT: 0.3, v: 22, done: 0, bad: 0, n: 12, badT: -9, okT: -9, gk: {x: 40, d: 1, stop: 0}}; },
    tally(s, ok, msg, t) {
      s.done++;
      if (ok) { s.okT = t; return; }
      s.bad++; s.badT = t;
      if (s.bad >= 4) return lose(I18N.t("Too many mix-ups: Koh Hendra will have to count it all again."));
      mistake(msg);
    },
    sort(s, side, t) {
      const it = s.belt.reduce((a, b) => !a || b.x > a.x ? b : a, null);
      if (!it || it.x < 4) return;
      s.belt.splice(s.belt.indexOf(it), 1);
      const city = CITY.includes(it.k), ok = (side === 0) === city;
      s.fly.push({k: it.k, x0: it.x, x1: side ? 139 : 47, t0: t, ok, side}); s.lastSide = side; SFX.pop();
      this.tally(s, ok, city ? I18N.t("{item}: that's city stock, it goes left.", {item: GNAME[it.k]}) : I18N.t("{item}: that's local stock, it goes right.", {item: GNAME[it.k]}), t);
    },
    update(s, dt, t) {
      if (s.queue.length && (s.spawnT -= dt) <= 0) { s.belt.push({k: s.queue.shift(), x: s.done || s.belt.length ? -10 : 40}); s.spawnT = Math.max(1.05, 1.6 - s.done * 0.05); }
      s.v = 22 + s.done * 1.2;
      for (const it of s.belt) it.x += s.v * dt;
      for (const it of s.belt.filter(q => q.x > 152)) { s.belt.splice(s.belt.indexOf(it), 1); s.fall.push({k: it.k, t0: t}); this.tally(s, false, I18N.t("Dropped one off the end of the belt!"), t); if (s.bad >= 4) return; }
      for (const f of s.fly) if (t - f.t0 >= 400 && !f.landed) { f.landed = true; if (f.ok) (f.side ? s.inL : s.inC).push(f.k); }
      s.fly = s.fly.filter(f => t - f.t0 < (f.ok ? 400 : 900)); s.fall = s.fall.filter(f => t - f.t0 < 900);
      const g = s.gk; if (g.stop > 0) g.stop -= dt; else { g.x += g.d * dt * 9; if (Math.random() < dt * 0.4) g.stop = 1 + Math.random(); if (g.x < 10 || g.x > 180) g.d *= -1; }
      if (s.done >= s.n && !s.fly.length) return win();
      const front = s.belt.reduce((a, b) => !a || b.x > a.x ? b : a, null);
      status(I18N.t("Sorted <b>{n} / {of}</b>", {n: s.done, of: s.n}) + (front && front.x >= 4 ? " · " + I18N.t("front: <b>{item}</b>", {item: GFRONT[front.k]}) : ""));
    },
    down(s, px, py, t) { this.sort(s, px < W / 2 ? 0 : 1, t); },
    key(s, k, t) { if (isL(k)) this.sort(s, 0, t); else if (isR(k)) this.sort(s, 1, t); },
    crate(a, list, c, label, weave) {
      r(a + 2, 80, 58, 5, D(c, 0.55));
      list.slice(-6).forEach((k, i) => ico(k, a + 10 + i * 8, 80 + (i % 2)));
      box(a, 84, 62, 24, c);
      if (weave) for (let y = 86; y < 107; y += 3) for (let xx = a + 2 + (y % 2) * 2; xx < a + 60; xx += 4) r(xx, y, 2, 1, D(c, 0.25));
      else { r(a, 92, 62, 1, D(c, 0.3)); r(a, 100, 62, 1, D(c, 0.3)); bolt(a + 3, 87, "#c3c9ce"); bolt(a + 58, 87, "#c3c9ce"); }
      const w = tw(label); r(a + 31 - w / 2 - 3, 93, w + 6, 9, weave ? "#f4ead2" : "#f4f1e6"); txt(label, a + 31 - w / 2, 95, weave ? "#6a4a2a" : "#2f5a9a");
      alpha(0.35, () => r(a + 2, 108, 60, 2, "#000000"));
    },
    draw(s, t) {
      x.drawImage(mk("shop", paintShop), 0, 0);
      const g = s.gk, gx = Math.round(g.x), gf = g.stop > 0 ? 0 : Math.floor(t / 150) % 2;      // a house gecko on the wall
      r(gx, 6, 6, 2, "#b8a888"); r(g.d > 0 ? gx + 6 : gx - 2, 6, 2, 2, "#b8a888"); r(g.d > 0 ? gx - 3 : gx + 6, 7, 3, 1, "#a89878"); r(gx + 1, 5 - gf, 1, 1, "#a89878"); r(gx + 4, 8 + gf, 1, 1, "#a89878"); r(gx + 1, 8 - gf + 1, 1, 1, "#a89878"); r(gx + 4, 5 + gf - 1, 1, 1, "#a89878");
      box(64, 0, 64, 10, "#c8403a"); r(65, 1, 62, 1, "#ff8a7a"); txt("TOKO HENDRA", 96 - tw("TOKO HENDRA") / 2, 3, "#fff4c0", "#6a1a12");
      spr("hendra", 176, 82, "left", t - s.badT < 600 ? "use" : "idle", 0);
      alpha(0.3, () => r(2, 60, 152, 4, "#000000"));
      for (const lx of [16, 76, 136]) { box(lx, 58, 4, 24, "#5d6672"); alpha(0.3, () => r(lx + 1, 82, 6, 2, "#000000")); }
      box(0, 52, 154, 7, "#7d8794"); r(0, 53, 154, 1, "#b4bdc7");
      for (let a = 4; a < 154; a += 10) bolt(a, 56, "#c3c9ce");
      r(0, 47, 152, 5, "#2a2d33"); r(0, 47, 152, 1, "#4a4f58");
      for (let a = (t / 1000 * s.v) % 6; a < 152; a += 6) r(a, 48, 1, 4, "#3a3e46");
      oval(152, 50, 3.5, 3.5, "#9aa5af"); oval(151.5, 49.5, 2, 2, "#d7dde2");
      const front = s.belt.reduce((a, b) => !a || b.x > a.x ? b : a, null);
      for (const it of s.belt) { shadow(it.x, 47, 6, 1.5, 0.35); ico(it.k, it.x, 40); }
      if (front && front.x >= 4) brackets(Math.round(front.x) - 10, 30, 20, 18, t);
      this.crate(16, s.inC, "#3f6fae", LB.city, false);
      this.crate(110, s.inL, "#c9a36a", LB.local, true);
      for (const f of s.fly) {
        const u = Math.min(1, (t - f.t0) / 400), fx = f.x0 + (f.x1 - f.x0) * u, fy = 40 + (80 - 40) * u - Math.sin(u * Math.PI) * 22;
        if (u < 1) ico(f.k, fx, fy);
        else if (!f.ok) { const v = (t - f.t0 - 400) / 500; alpha(Math.max(0, 1 - v), () => ico(f.k, f.x1 + (f.side ? 20 : -20) * v, 80 - Math.sin(v * Math.PI) * 14 + v * 20)); }
      }
      for (const f of s.fall) { const v = (t - f.t0) / 900; alpha(1 - v, () => ico(f.k, 156 + v * 10, Math.min(104, 44 + v * v * 120))); }
      if (t - s.okT < 300) sparkle(s.lastSide ? 141 : 47, 76, t);
      if (t - s.badT < 250) alpha(0.2, () => r(0, 0, W, H, "#e0574b"));
      hint(LB.cityLocal, 96 - (tw(LB.cityLocal) + 6) / 2, 70);
    },
  };

  // ================================================================== 10. stall: Ina Mawar's stall at Pasar Molaö
  const GOODS = ["mango", "chilli", "banana", "egg", "fish", "coconut"];
  const GWANT = {mango: t("mangoes"), chilli: t("chillies"), banana: t("bananas"), egg: t("eggs"), fish: t("fish"), coconut: t("a coconut")};
  const CUST = ["yuni", "darto", "faogoli", "halawa", "jeremy", "hendra", "ina_yasokhi", "sari", "ita", "lina", "rozi", "zebua", "dodo", "yasokhi"];
  const NM = {ina_yasokhi: "Ina Yasokhi", lina: "Lina", rozi: "Rozi", ita: "Ita", dodo_kid: t("little Dodo")};
  const nm = id => { const n = typeof npcName === "function" ? npcName(id) : id; return n && n !== id ? n : NM[id] || id[0].toUpperCase() + id.slice(1); };
  const paintMarket = ({R, E, grad, noise, blobs, pebbles, rn}) => {
    grad(0, 48, "#a8d4ec", "#e8f0e8");
    const cols = ["#3a6fd8", "#4f9a3a", "#c8403a", "#f2c14e", "#8a5a9a"];
    for (let a = -10; a < W; a += 34 + rn() * 10) {
      const c = cols[rn() * cols.length | 0], ww = 28 + rn() * 8;
      R(a + 1, 29, 1, 20, "#6a4a2a"); R(a + ww - 2, 29, 1, 20, "#6a4a2a"); R(a, 38, ww, 8, "#8a6a4a"); R(a, 38, ww, 1, "#a8865a");
      for (let k = 0; k < 6; k++) E(a + 3 + rn() * (ww - 6), 37, 2, 1.5, cols[rn() * 5 | 0]);
      R(a, 22, ww, 6, c); R(a, 22, ww, 1, L(c, 0.3)); for (let k = 0; k < ww; k += 4) R(a + k, 28, 3, 1, D(c, 0.2));
    }
    for (let i = 0; i < 10; i++) { const a = rn() * W, c = mix(cols[rn() * 5 | 0], "#c8d0d8", 0.5); E(a, 42, 2, 2, "#8a7a6a", 0.8); R(a - 2, 44, 5, 6, c, 0.8); }
    grad(48, 64, "#c4a476", "#9a7a50"); noise(18, 0, 48, W, 64); blobs(18, "#7a5a3a", 0.18, 10, 0, 50, W, 62); pebbles(30, "#b8ac98", 0, 50, W, 62);
    E(30, 109, 14, 2.5, "#6a8aa0", 0.5); E(27, 108, 6, 1, "#c8e0f0", 0.5);
    for (let i = 0; i < 14; i++) R(rn() * W, 50 + rn() * 60, 2, 1, rn() < 0.5 ? "#6a9a3a" : "#e8963c", 0.8);
  };
  const STALL = {
    init() { return {order: shuffle(CUST.slice()), served: 0, lost: 0, need: 6, c: null, cur: 0, fly: [], pickT: -9, last: -1, badT: -9}; },
    next(s) {
      const who = s.order[(s.served + s.lost) % s.order.length], prev = s.c ? s.c.want : -1;
      let want = rnd(6); while (want === prev) want = rnd(6);
      s.c = {who, want, x: -16, state: "in", pat: 1, max: Math.max(5, 7.5 - s.served * 0.4), sc: who === "lina" || who === "rozi" ? 0.75 : 1, mood: 0, outT: 0};
    },
    update(s, dt, t) {
      if (!s.c) this.next(s);
      const c = s.c;
      if (c.state === "in") { c.x += 46 * dt; if (c.x >= 24) { c.x = 24; c.state = "wait"; } }
      else if (c.state === "wait") {
        c.pat -= dt / c.max;
        if (c.pat <= 0) { c.state = "out"; c.mood = -1; c.outT = t; s.lost++; if (s.lost >= 3) return lose(I18N.t("Three customers gave up waiting. Ina Mawar will mind the stall herself.")); mistake(I18N.t("{name} got tired of waiting.", {name: nm(c.who)})); }
      } else if (t - c.outT > 500) { c.x -= 50 * dt; if (c.x < -18) { if (s.served >= s.need) return win(); this.next(s); } }
      s.fly = s.fly.filter(f => t - f.t0 < 450);
      status(I18N.t("Served <b>{n} / {of}</b>", {n: s.served, of: s.need}) + (c.state === "wait" ? " · " + I18N.t("{name} wants <b>{item}</b>", {name: esc(nm(c.who)), item: GWANT[GOODS[c.want]]}) : ""));
    },
    pick(s, k, t) {
      const c = s.c; s.last = k; s.pickT = t; s.cur = k;
      if (!c || c.state !== "wait" || t - s.badT < 450) return;
      if (k === c.want) { s.served++; c.state = "out"; c.mood = 1; c.outT = t; s.fly.push({k, t0: t}); SFX.coin(); }
      else { c.pat -= 0.25; s.badT = t; mistake(I18N.t("Not {item}: they asked for {want}.", {item: GWANT[GOODS[k]], want: GWANT[GOODS[c.want]]})); }
    },
    down(s, px, py, t) { const i = Math.round((px - 58) / 20); if (i >= 0 && i < 6 && Math.abs(px - 58 - i * 20) <= 10 && py > 40 && py < 86) this.pick(s, i, t); },
    key(s, k, t) {
      if (k >= "1" && k <= "6") this.pick(s, +k - 1, t);
      else if (isL(k)) s.cur = (s.cur + 5) % 6; else if (isR(k)) s.cur = (s.cur + 1) % 6;
      else if (fire(k)) this.pick(s, s.cur, t);
    },
    draw(s, t) {
      x.drawImage(mk("market", paintMarket), 0, 0);
      const hen = (t / 45) % 240; { const hx = Math.round(hen < 120 ? 60 + hen * 0.8 : 252 - hen * 0.8), pk = Math.floor(t / 400) % 3 === 0, d = hen < 120 ? 1 : -1;      // a hen pecking about
        r(hx, 104, 5, 4, "#a8562a"); r(hx, 104, 5, 1, "#c8763a"); r(d > 0 ? hx + 4 : hx - 1, 102 + (pk ? 3 : 0), 2, 2, "#a8562a"); r(d > 0 ? hx + 6 : hx - 2, 103 + (pk ? 3 : 0), 1, 1, "#e8b830"); r(d > 0 ? hx + 4 : hx, 101 + (pk ? 3 : 0), 1, 1, "#e0574b"); r(d > 0 ? hx - 1 : hx + 5, 102, 1, 3, "#3a2a1a"); r(hx + 1, 108, 1, 1, "#e8b830"); r(hx + 3, 108, 1, 1, "#e8b830"); }
      spr("mawar", 176, 60, "down", t - s.pickT < 250 ? "use" : "idle", 0);
      for (const px of [44, 188]) { r(px, 10, 3, 80, "#a8865a"); r(px, 10, 1, 80, "#d8b880"); r(px + 2, 10, 1, 80, "#6a4a2a"); }
      // the awning, flapping a little
      for (let a = 36; a < W; a++) {
        const st = Math.floor((a - 36) / 8) % 2, c = st ? "#f4f1e6" : "#3a6fd8", sag = Math.round(Math.sin((a - 36) / 156 * Math.PI) * 2);
        r(a, 4, 1, 12 + sag, c); r(a, 4, 1, 1, L(c, 0.4)); r(a, 14 + sag, 1, 2, D(c, 0.2));
        const sc = Math.round(Math.abs(Math.sin((a - 36) / 8 * Math.PI)) * 2 + Math.sin(t / 300 + a / 10) * 0.6); r(a, 16 + sag, 1, sc, c);
      }
      alpha(0.25, () => r(36, 20, 156, 4, "#000000"));
      box(84, 0, 60, 9, "#c8403a"); txt("PASAR MOLAO", 114 - tw("PASAR MOLAO") / 2, 2, "#fff4c0", "#6a1a12");
      // the table and the trays of produce
      shadow(117, 96, 74, 4, 0.35);
      for (const lx of [50, 182]) box(lx, 80, 4, 14, "#6a4a2a");
      box(44, 54, 146, 9, "#c08a52"); r(45, 55, 144, 1, "#e0aa70");
      r(44, 63, 146, 18, "#8a5a32"); for (let a = 44; a < 190; a += 12) { r(a, 63, 1, 18, "#6a4228"); r(a + 1, 63, 1, 18, "#a8764a"); } r(44, 80, 146, 1, "#4a2e1a");
      for (let i = 0; i < 6; i++) {
        const cx = 58 + i * 20, on = s.last === i && t - s.pickT < 250;
        oval(cx, 59, 10, 3.5, "#8a6a3a"); oval(cx, 58.5, 9, 2.8, "#c9a36a"); for (let k = -7; k < 8; k += 3) r(cx + k, 58, 1, 1, "#a8804a");
        ico(GOODS[i], cx - 2, 53); ico(GOODS[i], cx + 3, 54);
        if (on) alpha(0.5, () => oval(cx, 54, 11, 8, "#fff4c0"));
        r(cx - 3, 66, 7, 8, "#f4ead2"); r(cx - 3, 66, 7, 1, "#ffffff"); txt(String(i + 1), cx - 1, 68, "#6a4a2a");
      }
      if (s.c && s.c.state === "wait") brackets(48 + s.cur * 20, 44, 20, 20, t);
      // the customer
      const c = s.c;
      if (c) {
        const moving = c.state === "in" || (c.state === "out" && t - c.outT > 500), dir = c.state === "out" ? "left" : "right";
        spr(c.who, Math.round(c.x), 102, dir, moving ? "walk" : c.mood > 0 ? "lift" : "idle", moving ? Math.floor(c.x / 5 + 40) % 4 : 0, c.sc);
        if (c.state === "wait") {
          const top = 102 - 26 * c.sc;
          bubble(c.x + 6, top - 2, 26, 24, c.x + 2); ico(GOODS[c.want], c.x + 6, top - 15);
          bar(c.x - 4, top - 6, 20, 2, c.pat, mix("#e0574b", "#43a047", c.pat));
          if (t - s.badT < 300) alpha(0.4, () => r(c.x - 7, top - 26, 26, 24, "#e0574b"));
        } else if (c.mood > 0 && t - c.outT < 900) { sparkle(c.x - 4, 70, t); sparkle(c.x + 8, 66, t + 120); oval(c.x + 2, 72 - (t - c.outT) / 40, 2, 2, "#f2c14e"); }
        else if (c.mood < 0 && t - c.outT < 900) { alpha(0.8, () => { oval(c.x + 2, 68, 6, 3, "#5d6672"); oval(c.x - 1, 67, 3, 2, "#7d8794"); }); r(c.x + 2, 71, 1, 2, "#f2c14e"); }
      }
      for (const f of s.fly) { const u = (t - f.t0) / 450, sx = 58 + f.k * 20, fx = sx + (c.x + 8 - sx) * u, fy = 52 + (80 - 52) * u - Math.sin(u * Math.PI) * 20; ico(GOODS[f.k], fx, fy); }
      plate(3, 3, 30, 12); txt(`${s.served}/${s.need}`, 7, 6, "#fff4c0", INK);
    },
  };

  // ================================================================== 11. route: stop the HULAYO UTARA bus right at each sign
  const STOPS = ["Sinalu", "Fanuwö", "Molaö", "Talewu"];
  const RIDERS = ["ita", "faogoli", "lina", "rozi", "darto", "mawar", "yuni", "zebua", "sari", "ina_yasokhi", "jeremy", "dodo"];
  const paintCoast = ({R, E, grad, noise, cloud, rn}) => {
    grad(0, 44, "#4a9ee6", "#f2e6cc"); E(156, 16, 14, 14, "#fff2c0", 0.3); E(156, 16, 6, 6, "#fff8e0");
    cloud(40, 12, 1); cloud(100, 24, 0.6);
    grad(42, 24, "#3f8ac2", "#6ab8d4"); noise(6, 0, 42, W, 24); R(0, 42, W, 1, "#d8eef4");
    for (let i = 0; i < 40; i++) R(rn() * W, 44 + rn() * 18, 2 + rn() * 5, 1, "#ffffff", 0.25);
  };
  const paintHills = ({R, w}) => {
    for (let a = 0; a < w; a++) { const h1 = Math.max(0, 6 + Math.sin(a / w * Math.PI * 4) * 6 + Math.sin(a / w * Math.PI * 10) * 2); if (h1 > 0.5) { R(a, 43 - h1, 1, h1, "#7aa8bc"); R(a, 43 - h1, 1, 1, "#9ac0cc"); } }
  };
  const paintShore = ({R, E, grad, noise, palm, rn, w}) => {
    grad(60, 12, "#e8d4a0", "#cdb47e", 0, w); noise(10, 0, 60, w, 12); R(0, 60, w, 1, "#ffffff", 0.7); R(0, 61, w, 1, "#b89a6a", 0.5);
    for (let i = 0; i < 7; i++) E(10 + rn() * (w - 20), 69, 7 + rn() * 6, 3, "#3f7a3a");
    R(166, 58, 2, 12, "#6a4a2a"); R(186, 58, 2, 12, "#6a4a2a"); R(164, 62, 26, 7, "#a8865a"); R(164, 62, 26, 1, "#c9a670");
    for (let j = 0; j < 6; j++) R(160 + j, 57 - j, 34 - j * 2, 1, j % 2 ? "#c9a36a" : "#a8804a");
    palm(30, 70, 34, 1); palm(96, 70, 26, -1); palm(136, 71, 38, 1); palm(218, 70, 30, -1);
  };
  const paintRoad = ({R, grad, noise, rn, w}) => {
    grad(70, 5, "#6a9a4a", "#4a7a32", 0, w);
    for (let a = 0; a < w; a += 8) { R(a, 74, 4, 2, "#e8ecef"); R(a + 4, 74, 4, 2, "#2a2f36"); }
    grad(76, 28, "#55545c", "#3c3b44", 0, w); noise(12, 0, 76, w, 28);
    R(0, 89, 16, 1, "#f4f1e6"); R(32, 89, 16, 1, "#f4f1e6");
    R(0, 104, w, 2, "#a8a8b0"); R(0, 104, w, 1, "#d8d8e0");
    grad(106, 6, "#5a9a3a", "#3f7a2a", 0, w); for (let i = 0; i < 20; i++) R(rn() * w, 105 + rn() * 6, 1, 2, "#8ac85a");
  };
  const ROUTE = {
    init() {
      const pool = shuffle(RIDERS.slice());
      return {pos: 0, v: 62, brake: false, dwell: 0, missed: 0, puffs: [], seats: ["ina_yasokhi", null, "darto", null],
              stops: [300, 590, 900, 1200].map((X, i) => ({X, name: STOPS[i], state: "wait", ppl: pool.slice(i * 2, i * 2 + 1 + (i % 2)).map((id, k) => ({id, ox: k ? 12 : -10, gone: false}))}))};
    },
    update(s, dt, t) {
      const st = s.stops.find(q => q.state === "wait");
      if (s.dwell > 0) {
        s.dwell -= dt; s.v = 0;
        const q = s.stops.find(q2 => q2.state === "served" && !q2.left);
        if (q) for (const p of q.ppl) if (!p.gone) { const tx = 96 - (q.X - s.pos); p.ox += Math.sign(tx - p.ox) * Math.min(Math.abs(tx - p.ox), 34 * dt); if (Math.abs(tx - p.ox) < 1) { p.gone = true; const i = s.seats.indexOf(null); if (i >= 0) s.seats[i] = p.id; else s.seats[rnd(4)] = p.id; } }
        if (s.dwell <= 0) { s.brake = false; if (q) q.left = true; if (!st) return win(); }
      } else {
        s.v = s.brake ? Math.max(0, s.v - 78 * dt) : Math.min(62, s.v + 34 * dt);
        s.pos += s.v * dt;
        if (s.v > 5 && Math.random() < dt * 6) s.puffs.push({x: 20, y: 90, a: 0, r: 1.5});
        if (st) {
          const d = st.X - (s.pos + 96);
          if (s.v === 0 && Math.abs(d) <= 40) {
            st.state = "served"; s.dwell = 1.6; SFX.ding();
            if (Math.abs(d) <= 6) S2.ok(); else mistake(d > 0 ? I18N.t("A bit early: they had to walk up to the door.") : I18N.t("A bit late: they had to walk back to the door."));
          } else if (d < -40) {
            st.state = "missed"; s.missed++;
            if (s.missed >= 2) return lose(I18N.t("You drove past two stops. Pak Halawa takes the wheel back, laughing."));
            mistake(I18N.t("You drove past the {stop} stop!", {stop: st.name}));
            if (!s.stops.some(q => q.state === "wait")) return win();
          }
        }
      }
      for (const p of s.puffs) { p.a += dt; p.x -= (s.v * 0.4 + 8) * dt; p.y -= 6 * dt; p.r += dt * 3; }
      s.puffs = s.puffs.filter(p => p.a < 1.2);
      const nx = s.stops.find(q => q.state === "wait");
      status(nx ? I18N.t("Next stop: <b>{stop}</b> · {m} m", {stop: nx.name, m: I18N.num(Math.max(0, Math.round((nx.X - s.pos - 96) / 4)))}) + (s.dwell > 0 ? " · " + I18N.t("passengers boarding") : s.v === 0 ? " · " + I18N.t("let go to drive on") : "") : I18N.t("Last stop!"));
    },
    down(s) { if (s.dwell <= 0) { s.brake = true; } }, up(s) { s.brake = false; },
    key(s, k) { if ((fire(k) || k === "ArrowDown" || k === "s" || k === "b") && s.dwell <= 0) s.brake = true; },
    keyup(s, k) { if (fire(k) || k === "ArrowDown" || k === "s" || k === "b") s.brake = false; },
    pane(wx, wy, ww, id) {
      r(wx - 1, wy - 1, ww + 2, 12, "#9a4a10");
      x.save(); x.beginPath(); x.rect(wx, wy, ww, 10); x.clip();
      r(wx, wy, ww, 10, "#2a3a4a"); if (id) spr(id, wx + ww / 2, wy + 24, "right", "idle", 0, 1, 0);
      alpha(0.3, () => r(wx, wy, ww, 10, "#9ad0e8"));
      alpha(0.4, () => { x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(wx, wy + 6); x.lineTo(wx + 6, wy); x.lineTo(wx + 9, wy); x.lineTo(wx, wy + 9); x.fill(); });
      x.restore();
    },
    bus(s, t) {
      const Y = s.v > 0 ? Math.round(Math.sin(s.pos / 6) * 0.6) : 0, org = "#f08a24", dwell = s.dwell > 0, spin = s.pos / 7;
      shadow(68, 100, 48, 3, 0.4);
      x.save(); x.translate(0, Y);
      r(28, 46, 78, 1, "#5d6672"); for (let a = 30; a < 106; a += 12) r(a, 46, 1, 5, "#5d6672");
      box(32, 39, 12, 8, "#d8c090"); r(36, 39, 1, 8, "#a8905a"); box(47, 41, 15, 6, "#3f6fae"); r(47, 43, 15, 1, "#2a4a7a");
      for (let k = 0; k < 4; k++) { r(66 + k * 2, 40, 2, 7, "#f2d040"); r(66 + k * 2, 40, 1, 7, "#fff0a0"); } r(65, 38, 9, 2, "#6a8a3a");
      box(78, 39, 13, 8, "#a8865a"); r(78, 42, 13, 1, "#6a4a2a"); const hp = Math.floor(t / 500) % 2;
      r(82, 35 + hp, 3, 4, "#f4f5f7"); r(81, 35 + hp, 1, 1, "#e8b830"); r(83, 34 + hp, 1, 1, "#e0574b"); r(82, 36 + hp, 1, 1, INK);
      box(24, 50, 88, 5, "#f4ead2"); r(24, 50, 88, 1, "#ffffff");
      box(22, 54, 92, 36, org); r(22, 54, 92, 1, L(org, 0.45)); r(22, 55, 1, 34, L(org, 0.2)); r(22, 88, 92, 2, D(org, 0.35));
      for (let i = 0; i < 4; i++) this.pane(26 + i * 16, 58, 13, s.seats[i]);
      this.pane(103, 58, 8, "halawa");
      r(112, 56, 2, 16, "#cfe6f2"); r(113, 56, 1, 16, "#ffffff");
      r(22, 70, 92, 3, "#f4ead2"); r(22, 70, 92, 1, "#ffffff");
      txt("HULAYO UTARA", 28, 77, "#fff4e0", D(org, 0.5));
      if (dwell) { r(92, 57, 10, 32, "#2a1a10"); r(93, 84, 8, 4, "#5a4a3a"); r(92, 57, 2, 32, "#9ad0e8"); r(100, 57, 2, 32, "#9ad0e8"); }
      else { box(91, 57, 12, 32, D(org, 0.25)); r(93, 59, 4, 27, "#9ad0e8"); r(98, 59, 4, 27, "#9ad0e8"); alpha(0.5, () => { r(93, 63, 1, 10, "#ffffff"); r(98, 63, 1, 10, "#ffffff"); }); r(97, 59, 1, 27, D(org, 0.4)); }
      r(19, 88, 97, 3, "#9aa5af"); r(19, 88, 97, 1, "#d7dde2");
      r(22, 77, 2, 6, s.brake ? "#ff4a3a" : "#8a2a22"); if (s.brake) alpha(0.35, () => oval(21, 80, 5, 5, "#ff4a3a"));
      r(112, 79, 3, 3, "#fff4c0"); r(18, 89, 3, 2, "#3a3f46");
      x.restore();
      for (const wx of [40, 82]) { oval(wx, 91, 9, 7, "#2a1a10"); oval(wx, 93, 7, 7, "#1d1f24"); oval(wx, 93, 4, 4, "#c3c9ce"); oval(wx - 0.5, 92.5, 3, 3, "#e8ecef");
        for (let k = 0; k < 3; k++) { const a = spin + k * 2.09; r(wx + Math.cos(a) * 2.5, 93 + Math.sin(a) * 2.5, 1, 1, "#5d6672"); } r(wx, 93, 1, 1, "#3a3f46"); }
      r(95, 100, 3, 1, "#f2c14e"); r(96, 99, 1, 1, "#f2c14e");
      for (const p of s.puffs) alpha(0.45 * (1 - p.a / 1.2), () => oval(p.x, p.y, p.r, p.r * 0.8, "#c3c9ce"));
    },
    draw(s, t) {
      x.drawImage(mk("coast", paintCoast), 0, 0);
      for (let k = 0; k < 14; k++) { const gx = (hash(k) * W - s.pos * 0.3 + t / 80) % W, gy = 45 + hash(k + 3) * 14; if ((t / 350 + k * 1.3) % 4 < 1.5) r((gx + W) % W, gy, 2, 1, "#ffffff"); }
      tile(mk("hills", paintHills, 256, H), s.pos * 0.12);
      tile(mk("shore", paintShore, 256, H), s.pos * 0.45);
      tile(mk("road", paintRoad, 64, H), s.pos);
      for (const q of s.stops) {
        const sx = Math.round(q.X - s.pos); if (sx < -40 || sx > W + 40) continue;
        shadow(sx + 1, 76, 4, 1, 0.3); r(sx, 30, 2, 46, "#9aa5af"); r(sx, 30, 1, 46, "#e8ecef");
        box(sx - 7, 20, 16, 11, "#2f6ac0"); r(sx - 6, 21, 14, 1, "#6a9ae8");
        r(sx - 4, 23, 10, 5, "#ffffff"); for (const k of [-3, 0, 3]) r(sx + k, 24, 2, 2, "#2f6ac0"); r(sx - 3, 28, 2, 1, "#ffffff"); r(sx + 3, 28, 2, 1, "#ffffff");
        r(sx - 6, 104, 14, 2, "#f2c14e"); r(sx - 6, 104, 14, 1, "#fff0a0");
      }
      this.bus(s, t);
      for (const q of s.stops) {
        const sx = q.X - s.pos; if (sx < -40 || sx > W + 40) continue;
        for (const p of q.ppl) if (!p.gone) {
          const walking = q.state === "served" && !q.left && s.dwell > 0, wave = q.state === "missed" && Math.floor(t / 250) % 2;
          spr(p.id, Math.round(sx + p.ox), 111, walking ? (96 - sx > p.ox ? "right" : "left") : "down", walking ? "walk" : wave ? "lift" : "idle", Math.floor(t / 140) % 4, p.id === "lina" || p.id === "rozi" ? 0.75 : 1);
        }
      }
      plate(4, 3, 184, 9); r(10, 7, 172, 1, "#f4f1e6");
      s.stops.forEach(q => { const px = 10 + q.X / 1300 * 172; r(px - 1, 5, 3, 5, q.state === "served" ? "#7fe08a" : q.state === "missed" ? "#e0574b" : "#f4f1e6"); });
      const bp = 10 + Math.min(1, (s.pos + 96) / 1300) * 172; r(bp - 2, 5, 5, 4, "#f08a24"); r(bp - 2, 5, 5, 1, "#ffc080");
      if (s.pos < 60) hint(LB.brake, 52, 14);
    },
  };

  // ================================================================== the story folk's chores (update 5)
  // 12. post: ride the round with Pak Ndruru and toss letters into the boxes with a red flag up
  const POST = {
    init() {
      const want = shuffle([1, 1, 1, 1, 1, 1, 1, 0, 0, 0]);
      return {pos: 0, got: 0, need: 6, miss: 0, fly: [], badT: -9, houses: want.map((w, i) => ({X: 170 + i * 84, want: !!w, got: false, col: ["#c8553d", "#3a6fd8", "#4f9a3a", "#e8963c", "#8a5a9a"][i % 5]}))};
    },
    update(s, dt, t) {
      s.pos += 44 * dt;
      for (const h of s.houses) if (h.want && !h.got && !h.gone && h.X + 22 - s.pos < 30) {
        h.gone = true; s.miss++;
        if (s.miss >= 3) return lose(I18N.t("Three houses went without their post. Pak Ndruru sighs and turns the bike round."));
        mistake(I18N.t("You rode past a red flag: someone's letter is still in the bag!"));
      }
      s.fly = s.fly.filter(f => t - f.t0 < 500);
      if (s.got >= s.need) return win();
      if (s.houses[s.houses.length - 1].X + 22 - s.pos < 0) return lose(I18N.t("The round's over and the bag's still heavy. Try again tomorrow."));
      status(I18N.t("Letters delivered <b>{n} / {of}</b> · toss when a box with its {flag} is in the ring", {n: s.got, of: s.need, flag: `<span class="ok">${I18N.t("red flag up")}</span>`}));
    },
    toss(s, t) {
      if (t - s.badT < 300) return;
      const h = s.houses.find(q => Math.abs(q.X + 22 - s.pos - 62) <= 9);
      s.fly.push({t0: t, tx: h ? h.X + 22 - s.pos : 70});
      if (!h) { s.badT = t; return mistake(I18N.t("Into the ditch! Wait until a box is in the ring.")); }
      if (!h.want || h.got) { s.badT = t; s.miss++; if (s.miss >= 3) return lose(I18N.t("Too many letters in the wrong boxes. Pak Ndruru will sort it out himself.")); return mistake(h.got ? I18N.t("They've had their post.") : I18N.t("No flag up: there's nothing for that house.")); }
      h.got = true; s.got++; SFX.pop();
    },
    down(s, px, py, t) { this.toss(s, t); },
    key(s, k, t) { if (fire(k) || isR(k)) this.toss(s, t); },
    draw(s, t) {
      x.drawImage(mk("coast", paintCoast), 0, 0);
      tile(mk("hills", paintHills, 256, H), s.pos * 0.12);
      tile(mk("shore", paintShore, 256, H), s.pos * 0.45);
      tile(mk("road", paintRoad, 64, H), s.pos);
      for (const h of s.houses) {
        const sx = Math.round(h.X - s.pos); if (sx < -40 || sx > W + 10) continue;
        r(sx + 2, 58, 2, 14, "#6a4a2a"); r(sx + 26, 58, 2, 14, "#6a4a2a");                       // a house on stilts
        box(sx, 44, 30, 15, "#d8c090"); r(sx, 44, 30, 1, "#efe0b8"); r(sx + 12, 49, 6, 10, "#6a4a2a"); r(sx + 4, 48, 5, 5, "#2a3a4a"); r(sx + 21, 48, 5, 5, "#2a3a4a");
        for (let j = 0; j < 8; j++) r(sx - 3 + j, 43 - j, 36 - j * 2, 1, j % 2 ? h.col : D(h.col, 0.2));
        const bx = sx + 22; r(bx, 62, 1, 12, "#5d6672"); box(bx - 3, 58, 7, 5, "#3a3f46"); r(bx - 3, 58, 7, 1, "#6a7079");   // the letterbox
        if (h.want && !h.got) { r(bx + 4, 53, 1, 6, "#3a3f46"); r(bx + 5, 53, 3, 2, "#e0473a"); }
        if (h.got) r(bx - 2, 59, 5, 1, "#f4f1e6");
      }
      const ring = 62; alpha(0.5 + 0.3 * Math.sin(t / 150), () => { r(ring - 9, 56, 1, 10, "#fff4c0"); r(ring + 9, 56, 1, 10, "#fff4c0"); r(ring - 9, 56, 3, 1, "#fff4c0"); r(ring + 7, 56, 3, 1, "#fff4c0"); r(ring - 9, 65, 3, 1, "#fff4c0"); r(ring + 7, 65, 3, 1, "#fff4c0"); });
      const by = 96 + (Math.floor(s.pos / 9) % 2);                                                         // the old post motorbike
      for (const wx of [30, 52]) { oval(wx, 98, 5, 5, "#1d1f24"); oval(wx, 98, 2, 2, "#9aa5af"); }
      box(28, by - 8, 26, 5, "#e8963c"); r(28, by - 8, 26, 1, "#ffc080"); box(24, by - 11, 9, 7, "#c8553d"); r(26, by - 10, 5, 1, "#f4f1e6");
      spr("ndruru", 42, by - 3, "right", "idle", 0, 1, 0);
      for (const f of s.fly) { const a = (t - f.t0) / 500, lx = 44 + (f.tx - 44) * a, ly = by - 20 - Math.sin(a * Math.PI) * 18 + a * 4; r(lx - 2, ly - 1, 5, 3, "#f4f1e6"); r(lx - 2, ly - 1, 5, 1, "#c8403a"); }
      if (s.pos < 80) hint(LB.flag, 30, 14);
    },
  };

  // 13. choir: sing the hymn with Pendeta Lase, moving your voice to the line of each note as it reaches you
  const rn3 = () => rnd(3);
  const LANE_Y = [62, 46, 30];                       // low, middle, high
  const paintChurch = ({R, E, grad, noise, rn}) => {
    grad(0, 84, "#f4ead2", "#e2d4b0"); noise(6, 0, 0, W, 84);
    for (const wx of [14, 164]) { R(wx, 10, 14, 30, "#5a4a3a"); E(wx + 7, 10, 7, 7, "#5a4a3a"); R(wx + 1, 10, 12, 29, "#3a6fd8"); E(wx + 7, 10, 6, 6, "#3a6fd8");
      R(wx + 1, 22, 12, 8, "#e8b830", 0.8); R(wx + 1, 30, 12, 9, "#c8403a", 0.7); R(wx + 6, 4, 2, 35, "#2a2238"); R(wx + 1, 22, 12, 1, "#2a2238"); }
    R(94, 2, 4, 14, "#8a5a2b"); R(89, 6, 14, 3, "#8a5a2b");
    grad(84, 28, "#8a5a3a", "#6a4228"); noise(10, 0, 84, W, 28);
    for (let b = 90; b < H; b += 9) R(0, b, W, 1, "#5a3a20", 0.6);
  };
  const CHOIR = {
    init() {
      const notes = []; let ln = 1;
      for (let k = 0; k < 16; k++) { ln = clamp(ln + (rn3() - 1), 0, 2); notes.push({T: 2 + k * 0.8, lane: ln, done: 0}); }
      return {lane: 1, notes, el: 0, sung: 0, missed: 0, flashT: -9};
    },
    update(s, dt, t) {
      s.el += dt;
      for (const n of s.notes) if (!n.done && s.el >= n.T) {
        if (n.lane === s.lane) { n.done = 1; s.sung++; s.flashT = t; SFX.note(n.lane * 2 + (s.sung % 2)); }
        else { n.done = -1; s.missed++; if (s.missed >= 5) return lose(I18N.t("The choir lost the tune. Pendeta Lase laughs: 'Again, from the top.'")); mistake(n.lane > s.lane ? I18N.t("Higher! The note was above you.") : I18N.t("Lower! The note was below you.")); }
      }
      if (s.notes.every(n => n.done)) return win();
      status(I18N.t("Notes sung <b>{n} / {of}</b> · missed {m} of 4 allowed", {n: s.sung, of: s.notes.length, m: s.missed}));
    },
    set(s, ln) { s.lane = clamp(ln, 0, 2); },
    down(s, px, py) { this.set(s, py < 38 ? 2 : py < 54 ? 1 : 0); },
    key(s, k) { if (k === "ArrowUp" || k === "w") this.set(s, s.lane + 1); else if (k === "ArrowDown" || k === "s") this.set(s, s.lane - 1); else if (k >= "1" && k <= "3") this.set(s, 3 - +k); },
    draw(s, t) {
      x.drawImage(mk("church", paintChurch), 0, 0);
      box(34, 20, 124, 52, "#fbf3dc"); r(34, 20, 124, 1, "#ffffff"); r(32, 18, 3, 56, "#8a5a2b"); r(157, 18, 3, 56, "#8a5a2b");   // the hymn scroll
      for (const y of LANE_Y) r(36, y, 120, 1, "#8a7a5a");
      alpha(0.25, () => r(36, LANE_Y[s.lane] - 6, 120, 13, "#e8b830"));
      r(48, 22, 1, 48, "#c8403a");
      for (const n of s.notes) {
        const nx = Math.round(48 + (n.T - s.el) * 46); if (nx < 36 || nx > 154) continue;
        const ny = LANE_Y[n.lane], c = n.done > 0 ? "#4f9a3a" : n.done < 0 ? "#c8403a" : INK;
        oval(nx, ny, 3.5, 2.5, c); r(nx + 3, ny - 12, 1, 12, c);
      }
      oval(48, LANE_Y[s.lane], 4.5, 3.5, "#e8b830"); oval(48, LANE_Y[s.lane], 2.5, 1.8, "#fff4c0");
      if (t - s.flashT < 200) sparkle(54, LANE_Y[s.lane] - 4, t);
      const beat = Math.floor(s.el / 0.4) % 2;
      spr("lase", 176, 106, "down", beat ? "lift" : "idle", 0);
      [["sari", 70], ["mawar", 96], ["ina_yasokhi", 122]].forEach(([id, fx], i) => spr(id, fx, 108 - ((beat + i) % 2), "up", "idle", 0));
      spr("rozi", 18, 108, "up", "idle", 0, 0.75);
      if (s.el < 2) hint(LB.lane, 58, 8);
    },
  };

  // 14. nets: mend the holes in the fishing net with Pak Imam before they tear wide open
  const NETS = {
    SPOT: [[58, 38], [96, 38], [134, 38], [58, 66], [96, 66], [134, 66]],
    init() { return {holes: [0, 0, 0, 0, 0, 0], mended: 0, need: 10, torn: 0, next: 0.6, cur: 1, stitch: [], el: 0}; },
    update(s, dt, t) {
      s.el += dt;
      if ((s.next -= dt) <= 0) { const free = s.holes.map((h, i) => h ? -1 : i).filter(i => i >= 0); if (free.length) s.holes[free[rnd(free.length)]] = 0.05; s.next = Math.max(0.7, 1.7 - s.el * 0.04); }
      for (let i = 0; i < 6; i++) {
        if (!s.holes[i]) continue;
        s.holes[i] += dt / Math.max(2.6, 4.2 - s.el * 0.05);
        if (s.holes[i] < 1) continue;
        s.holes[i] = 0; s.torn++; SFX.splash();
        if (s.torn >= 3) return lose(I18N.t("The net tore three times. Pak Imam smiles: 'Patience is half the knot.' Try again."));
        mistake(I18N.t("A hole tore wide open: the fish swam through!"));
      }
      s.stitch = s.stitch.filter(q => t - q.t0 < 400);
      if (s.mended >= s.need) return win();
      status(I18N.t("Holes mended <b>{n} / {of}</b> · {state}", {n: s.mended, of: s.need, state: s.torn ? I18N.t("{n} torn", {n: s.torn}) : I18N.t("mend them while they're small")}));
    },
    mend(s, i, t) {
      s.cur = i;
      if (!s.holes[i]) return;
      s.holes[i] = 0; s.mended++; s.stitch.push({i, t0: t}); SFX.pop();
    },
    down(s, px, py, t) { let b = -1, bd = 18; this.SPOT.forEach(([a, c], i) => { const d = Math.hypot(px - a, py - c); if (d < bd) { bd = d; b = i; } }); if (b >= 0) this.mend(s, b, t); },
    key(s, k, t) {
      if (isL(k)) s.cur = s.cur % 3 ? s.cur - 1 : s.cur; else if (isR(k)) s.cur = s.cur % 3 < 2 ? s.cur + 1 : s.cur;
      else if (k === "ArrowUp" || k === "w") s.cur = s.cur % 3; else if (k === "ArrowDown" || k === "s") s.cur = s.cur % 3 + 3;
      else if (k >= "1" && k <= "6") this.mend(s, +k - 1, t); else if (fire(k)) this.mend(s, s.cur, t);
    },
    draw(s, t) {
      x.drawImage(mk("bay", paintBay), 0, 0);
      for (const px of [34, 158]) { r(px, 16, 3, 80, "#8a6a4a"); r(px, 16, 1, 80, "#b08a5a"); }
      r(34, 18, 127, 1, "#c9a670");
      const sag = a => Math.sin((a - 36) / 122 * Math.PI) * 3;
      alpha(0.85, () => { for (let a = 38; a < 158; a += 6) for (let b = 22; b < 84; b += 6) { const y0 = b + sag(a); r(a, y0, 1, 1, "#e8dcc0"); r(a + 1, y0 + 1, 1, 1, "#e8dcc0"); r(a + 2, y0 + 2, 1, 1, "#d8c8a0"); r(a + 3, y0 + 1, 1, 1, "#e8dcc0"); r(a + 4, y0, 1, 1, "#e8dcc0"); r(a + 2, y0 + 3, 1, 3, "#d8c8a0"); } });
      this.SPOT.forEach(([a, c], i) => {
        const h = s.holes[i];
        if (h) { const rr = 2 + h * 9, col = h > 0.7 ? "#3a1a10" : "#2a3a4a"; oval(a, c, rr, rr * 0.8, col); for (let k = 0; k < 6; k++) { const an = k * 1.05 + h; r(a + Math.cos(an) * rr, c + Math.sin(an) * rr * 0.8, 1, 2, "#c9b890"); } if (h > 0.7 && Math.floor(t / 150) % 2) ring(a, c, rr + 2, "#e0473a", 0, 7, 1); }
        if (i === s.cur) brackets(a - 10, c - 9, 20, 18, t);
      });
      for (const q of s.stitch) { const [a, c] = this.SPOT[q.i]; for (let k = -3; k <= 3; k += 2) r(a + k, c - 2 + (k % 4 ? 0 : 2), 2, 1, "#f2c14e"); sparkle(a + 5, c - 5, t); }
      spr("zalukhu", 18, 104, "right", Math.floor(t / 300) % 2 ? "use" : "idle", 0);
      if (s.el < 2) hint(LB.mend, 60, 92);
    },
  };

  // 15. class: Bu Guru Ernita's lesson on how machines think: will the gate's lamp light, or not?
  const paintClass = ({R, grad, noise, rn}) => {
    grad(0, 80, "#e8e0c8", "#d8ccb0"); noise(6, 0, 0, W, 80);
    R(14, 6, 164, 62, "#6a4a2a"); R(16, 8, 160, 58, "#2f5a3e"); noise(10, 16, 8, 160, 58);
    for (let i = 0; i < 9; i++) R(20 + rn() * 150, 12 + rn() * 50, 6 + rn() * 12, 1, "#ffffff", 0.06);
    R(14, 67, 164, 2, "#8a6a4a"); R(30, 66, 8, 2, "#f4f1e6"); R(42, 66, 4, 2, "#f2c14e");
    grad(80, 32, "#b08a5a", "#8a6a42"); noise(8, 0, 80, W, 32);
  };
  const GATES = ["AND", "OR", "NOT"];
  const CLASS = {
    init() { const s = {right: 0, need: 8, wrong: 0, q: null, showT: -9, k: 0}; this.next(s); return s; },
    next(s) {
      const g = GATES[s.k < 2 ? s.k : rnd(3)], a = rnd(2), b = rnd(2);
      s.q = {g, a, b, out: g === "AND" ? a & b : g === "OR" ? a | b : 1 - a, left: Math.max(3, 7 - s.k * 0.4), max: Math.max(3, 7 - s.k * 0.4), ans: -1};
      s.k++;
    },
    update(s, dt, t) {
      const q = s.q;
      if (q.ans >= 0) { if (t - s.showT > 900) { if (s.right >= s.need) return win(); this.next(s); } }
      else if ((q.left -= dt) <= 0) this.answer(s, -2, t);
      const v = {n: s.right, of: s.need};
      status(q.g === "NOT" ? I18N.t("Right answers <b>{n} / {of}</b> · <b>NOT</b>: the lamp is the opposite of the switch", v)
           : q.g === "AND" ? I18N.t("Right answers <b>{n} / {of}</b> · <b>AND</b>: lamp on only if both switches are on", v) : I18N.t("Right answers <b>{n} / {of}</b> · <b>OR</b>: lamp on if either switch is on", v));
    },
    answer(s, v, t) {
      const q = s.q; if (q.ans >= 0) return;
      q.ans = v === -2 ? 1 - q.out : v; s.showT = t;
      if (q.ans === q.out) { s.right++; SFX.ding(); return; }
      s.wrong++; if (s.wrong >= 3) return lose(I18N.t("Three wrong in front of the whole class! Bu Ernita gives you homework."));
      mistake(v === -2 ? I18N.t("Too slow: the bell rang!") : q.out ? I18N.t("Not quite: with {gate} the lamp lights.", {gate: q.g}) : I18N.t("Not quite: with {gate} the lamp stays dark.", {gate: q.g}));
    },
    down(s, px, py, t) { this.answer(s, px < W / 2 ? 0 : 1, t); },
    key(s, k, t) { if (isL(k) || k === "0") this.answer(s, 0, t); else if (isR(k) || k === "1") this.answer(s, 1, t); },
    draw(s, t) {
      x.drawImage(mk("class", paintClass), 0, 0);
      const q = s.q, chalk = "#f4f1e6", ins = q.g === "NOT" ? [q.a] : [q.a, q.b];
      ins.forEach((v, i) => { const y = q.g === "NOT" ? 34 : 24 + i * 20;                               // the switches and their wires
        r(30, y - 3, 12, 7, v ? "#f2c14e" : "#5d6672"); r(v ? 36 : 31, y - 2, 5, 5, chalk); txt(v ? "1" : "0", 24, y - 2, chalk);
        r(42, y, q.g === "NOT" ? 30 : 34, 1, chalk); });
      if (q.g === "AND") { r(76, 18, 1, 32, chalk); r(76, 18, 14, 1, chalk); r(76, 49, 14, 1, chalk); for (let k = 0; k <= 48; k++) { const an = -Math.PI / 2 + k / 48 * Math.PI; r(90 + Math.cos(an) * 16, 34 + Math.sin(an) * 15.5, 1, 1, chalk); } }
      else if (q.g === "OR") { for (let k = 0; k <= 48; k++) { const v = k / 48; r(72 + Math.sin(v * Math.PI) * 5, 18 + v * 32, 1, 1, chalk); r(74 + v * 30, 18 + v * v * 16, 1, 1, chalk); r(74 + v * 30, 50 - v * v * 16, 1, 1, chalk); } }
      else { for (let k = 0; k <= 20; k++) { r(72, 22 + k * 1.2, 1, 1, chalk); r(72 + k * 1.2, 22 + k * 0.6, 1, 1, chalk); r(72 + k * 1.2, 46 - k * 0.6, 1, 1, chalk); } ring(99, 34, 3, chalk, 0, 7, 1); }
      txt(q.g, q.g === "NOT" ? 76 : 80, 32, "#f2c14e");
      r(106, 34, 30, 1, chalk);
      const lit = q.ans >= 0 && q.out;
      oval(146, 34, 8, 8, lit ? "#f2c14e" : "#3a4a3e"); ring(146, 34, 8, chalk, 0, 7, 1); if (lit) alpha(0.3, () => oval(146, 34, 14, 14, "#fff4c0"));
      if (q.ans < 0) txt("?", 145, 32, chalk);
      bar(30, 58, 132, 3, q.left / q.max, "#f2c14e");
      for (const [cx, lab, v] of [[50, LB.off, 0], [142, LB.on, 1]]) {                                       // the answer cards
        const pick = q.ans === v; box(cx - 18, 74, 36, 16, pick ? (v === q.out ? "#7fe08a" : "#e0574b") : PAPER); txt(lab, cx - tw(lab) / 2, 80, INK);
      }
      spr("ernita", 176, 106, "left", q.ans >= 0 ? "lift" : "idle", 0);
      spr("lina", 82, 110, "up", "idle", 0, 0.75); spr("rozi", 106, 110, "up", q.ans >= 0 && q.ans === q.out ? "lift" : "idle", 0, 0.75);
    },
  };

  // 16. clinic: weigh the babies at dr. Rina's posyandu on the hanging dacin scale: slide the weight until the beam hangs level
  const paintClinic = ({R, grad, noise, rn}) => {
    grad(0, 84, "#e4f2ec", "#cfe4da"); noise(5, 0, 0, W, 84);
    R(140, 10, 34, 24, "#ffffff"); R(141, 11, 32, 3, "#4f9a3a"); R(152, 17, 10, 12, "#e0473a"); R(149, 20, 16, 6, "#e0473a"); R(150, 16, 14, 1, "#ffffff", 0.5);
    R(10, 12, 26, 34, "#f4f1e6"); for (let b = 16; b < 44; b += 5) R(13, b, 20, 1, "#9ab8c8");
    grad(84, 28, "#c8d4d0", "#a8b8b4"); for (let a = 0; a < W; a += 16) R(a, 84, 1, 28, "#98a8a4");
  };
  const CLINIC = {
    init() { const s = {done: 0, need: 5, miss: 0}; this.next(s); return s; },
    next(s) { Object.assign(s, {m: 0.25 + rnd(60) / 100, w: 0.5, ang: 0, av: 0, still: 0, left: 13, dir: 0}); },
    update(s, dt, t) {
      s.w = clamp(s.w + s.dir * dt * 0.35, 0.05, 0.95);
      const aim = clamp((s.w - s.m) * 1.6, -0.35, 0.35);                    // a steelyard settles at a tilt set by the imbalance
      s.av += ((aim - s.ang) * 14 - s.av * 2.2) * dt; s.ang += s.av * dt;
      s.still = Math.abs(s.w - s.m) < 0.035 && Math.abs(s.ang) < 0.05 && !s.dir ? s.still + dt : 0;
      if (s.still > 1) { s.done++; SFX.ding(); if (s.done >= s.need) return win(); this.next(s); return; }
      if ((s.left -= dt) <= 0) { s.miss++; if (s.miss >= 2) return lose(I18N.t("Two babies cried themselves out of the sling. dr. Rina takes over, gently.")); mistake(I18N.t("The baby started crying: Ibu took her home unweighed.")); this.next(s); }
      status(I18N.t("Babies weighed <b>{n} / {of}</b> · {state}", {n: s.done, of: s.need, state: Math.abs(s.ang) < 0.05 ? I18N.t("level: hold it steady") : s.ang > 0 ? I18N.t("the weight end is down: slide it in (left)") : I18N.t("the baby end is down: slide it out (right)")}));
    },
    down(s, px) { s.dir = px < W / 2 ? -1 : 1; }, up(s) { s.dir = 0; },
    key(s, k) { if (isL(k)) s.dir = -1; else if (isR(k)) s.dir = 1; },
    keyup(s, k) { if (isL(k) || isR(k)) s.dir = 0; },
    draw(s, t) {
      x.drawImage(mk("clinic", paintClinic), 0, 0);
      const px = 76, py = 22, ca = Math.cos(s.ang), sa = Math.sin(s.ang);
      const at = d => [px + d * ca, py + d * sa];
      r(px - 1, 4, 2, 18, "#5d6672"); r(px - 3, 2, 6, 3, "#3a3f46");                                     // the hook from the beam above
      for (let d = -22; d <= 80; d++) { const [a, b] = at(d); r(a, b - 1, 1, 3, "#8a6a4a"); r(a, b - 1, 1, 1, "#b08a5a"); if (d > 0 && d % 10 === 0) r(a, b + 2, 1, 2, INK); }
      const [ha, hb] = at(-20), sw = Math.sin(t / 500) * 1.5;                                             // the sarong sling and the baby
      line(ha, hb, ha - 6 + sw, hb + 26, "#c8b890"); line(ha, hb, ha + 6 + sw, hb + 26, "#c8b890");
      oval(ha + sw, hb + 32, 12, 8, "#c8403a"); for (let k = -10; k < 10; k += 4) r(ha + sw + k, hb + 28, 2, 8, "#e8b830");
      oval(ha + sw, hb + 27, 4.5, 4, "#d8a070"); r(ha + sw - 2, hb + 26, 1, 1, INK); r(ha + sw + 1, hb + 26, 1, 1, INK);
      if (s.left < 4 && Math.floor(t / 200) % 2) { r(ha + sw - 1, hb + 28, 3, 2, INK); txt(LB.waa, ha + sw - 26, hb + 18, "#c8403a"); }
      const [wa, wb] = at(10 + s.w * 70);                                                                 // the sliding weight
      line(wa, wb, wa, wb + 8, "#5d6672"); box(wa - 4, wb + 8, 9, 8, "#3a3f46"); r(wa - 3, wb + 9, 7, 1, "#6a7079");
      const lv = Math.abs(s.ang) < 0.05; r(px - 2, py - 7, 5, 3, lv ? "#7fe08a" : "#e0574b");
      bar(100, 104, 70, 3, s.left / 13, "#7fe08a"); bar(20, 104, 60, 3, s.still, "#f2c14e");
      spr("rina", 176, 100, "left", s.dir ? "use" : "idle", 0);
      if (s.done === 0 && s.left > 9) hint(LB.slide, 52, 90);
    },
  };

  // 17. kopi: pour Pak Budi a glass of kopi to the line; the froth keeps rising a moment after you stop
  const paintWarung = ({R, grad, noise, rn}) => {
    grad(0, 70, "#c9a670", "#a8865a"); for (let a = 0; a < W; a += 6) { R(a, 0, 1, 70, "#8a6a42", 0.6); R(a + 3, 0, 1, 70, "#d8b880", 0.3); }
    R(12, 14, 40, 26, "#f4f1e6"); R(14, 16, 36, 4, "#c8403a"); for (let b = 24; b < 38; b += 4) R(16, b, 30, 1, "#8a7a5a");
    R(140, 20, 40, 3, "#6a4a2a"); for (const a of [144, 156, 168]) { R(a, 10, 8, 10, ["#e8963c", "#4f9a3a", "#c8403a"][(a - 144) / 12]); R(a, 10, 8, 2, "#ffffff", 0.3); }
    grad(70, 42, "#8a5a3a", "#6a4228"); noise(10, 0, 70, W, 42); R(0, 70, W, 2, "#b08a5a");
  };
  const CUPS = [[0.62, 0.78], [0.55, 0.7], [0.7, 0.82], [0.6, 0.72]];
  const KOPI = {
    init() { const s = {cup: 0, need: 4, miss: 0}; this.next(s); return s; },
    next(s) { Object.assign(s, {lvl: 0, froth: 0, pour: false, rest: 0, band: CUPS[s.cup % CUPS.length], served: false}); },
    update(s, dt, t) {
      if (s.served) { if ((s.rest += dt) > 0.9) { s.cup++; if (s.cup >= s.need) return win(); this.next(s); } return; }
      if (s.pour) { s.lvl += dt * 0.3; s.froth = Math.min(0.12, s.froth + dt * 0.1); }
      else if (s.froth > 0) { const d = Math.min(s.froth, dt * 0.07); s.froth -= d; s.lvl += d * 0.9; }
      s.rest = !s.pour && s.froth <= 0 && s.lvl > 0 ? s.rest + dt : 0;
      const [lo, hi] = s.band;
      if (s.lvl > hi) {
        s.miss++; s.served = true; s.rest = 0; SFX.splash();
        if (s.miss >= 2) return lose(I18N.t("Kopi all over Pak Budi's good trousers. Twice. He'll pour his own."));
        mistake(s.lvl >= 1 ? I18N.t("It spilled over the saucer!") : I18N.t("Over the line: Pak Budi likes room for the sugar."));
      } else if (s.rest > 0.6 && s.lvl >= lo) { s.served = true; s.rest = 0; SFX.coin(); }
      status(I18N.t("Glasses poured <b>{n} / {of}</b> · {state}", {n: s.cup, of: s.need, state: s.pour ? I18N.t("pouring…") : s.froth > 0 ? I18N.t("the froth is still rising") : s.lvl < lo ? I18N.t("a bit more") : I18N.t("just right")}));
    },
    down(s) { if (!s.served) s.pour = true; }, up(s) { s.pour = false; },
    key(s, k) { if (fire(k) || k === "ArrowDown" || k === "s") { if (!s.served) s.pour = true; } },
    keyup(s, k) { if (fire(k) || k === "ArrowDown" || k === "s") s.pour = false; },
    draw(s, t) {
      x.drawImage(mk("warung", paintWarung), 0, 0);
      r(56, 89, 80, 3, "#b08a5a"); r(56, 89, 80, 1, "#d8b880"); r(60, 92, 3, 14, "#6a4a2a"); r(129, 92, 3, 14, "#6a4a2a");   // the warung table
      const gx = 84, gt = 52, gh = 32, gw = 20, [lo, hi] = s.band;                                        // the glass
      const lvY = v => gt + gh - Math.min(1, v) * gh;
      alpha(0.35, () => r(gx, gt, gw, gh, "#dff2ff"));
      r(gx + 1, lvY(s.lvl), gw - 2, gt + gh - lvY(s.lvl), "#4a2a14"); r(gx + 1, lvY(s.lvl), gw - 2, 1, "#7a4a2a");
      if (s.froth > 0) r(gx + 1, lvY(s.lvl + s.froth), gw - 2, Math.max(1, lvY(s.lvl) - lvY(s.lvl + s.froth)), "#c9a06a");
      r(gx - 1, gt, 1, gh + 1, "#e8f4ff"); r(gx + gw, gt, 1, gh + 1, "#a8c8d8"); r(gx - 1, gt + gh, gw + 2, 1, "#a8c8d8");
      alpha(0.7, () => { for (let a = gx - 4; a < gx + gw + 4; a += 3) { r(a, lvY(hi), 2, 1, "#f4f1e6"); r(a, lvY(lo), 2, 1, "#f2c14e"); } });
      oval(gx + gw / 2, gt + gh + 3, 18, 3, "#f4f1e6"); oval(gx + gw / 2, gt + gh + 2, 15, 2, "#ffffff");
      if (s.lvl > 1 || (s.served && s.lvl > hi)) for (let k = 0; k < 5; k++) r(gx - 6 + k * 8, gt + gh + 4, 4, 1, "#4a2a14");
      const tilt = s.pour ? 1 : 0, kx = 58, ky = 26 - tilt * 2;                                            // a high pour, for the froth                                          // the kettle
      box(kx, ky, 20, 16, "#9aa5af"); r(kx, ky, 20, 1, "#d7dde2"); r(kx + 6, ky - 3, 8, 3, "#5d6672"); r(kx - 6, ky + 4, 6, 3, "#3a3f46");
      for (let k = 0; k < 8; k++) r(kx + 20 + k, ky + 10 - k * (tilt ? 0.2 : 0.6), 2, 2, "#9aa5af");
      if (s.pour) r(kx + 27, ky + 9, 2, lvY(s.lvl + s.froth) - ky - 9, "#4a2a14");
      if (!s.pour && s.froth > 0) for (let k = 0; k < 3; k++) r(gx + 4 + k * 6, lvY(s.lvl + s.froth) - 2 - ((t / 90 + k) % 3), 2, 2, "#e8d0a0");
      spr("budi", 156, 104, "left", s.served && s.lvl <= hi ? "lift" : "idle", 0);
      spr("farmer", 64, 106, "right", s.pour ? "lift" : "idle", 0);
      if (s.served && s.lvl <= hi) txt("MANTAP!", 136, 56, "#f2c14e", INK);
      if (s.cup === 0 && s.lvl === 0) hint(LB.pour, 22, 92);
    },
  };

  // ------------------------------------------------------------------ plug them into the frame
  const GAMES = {
    rice: [[t("Plant the rice"), t("A marker runs along the row. Plant (tap, Space or E) just as it passes each peg, so the rows come out straight. Bu Sari plants the row beside you."), 40, 22], RICE],
    honey: [[t("Take the honey"), t("Hold to lift a honeycomb frame (hold the hive side, or Space). Lifting stirs the bees: puff the smoker first (tap it, or S / ←) to calm them. Take 5 frames."), 40, 20], HONEY],
    ladder: [[t("Steady the ladder"), t("Hold the ladder for Yuni. When it leans, push the other way (hold the left or right side, or ← / →). Keep the bubble in the middle while she wires the lamp."), 40, 22], LADDER],
    story: [[t("Hear the old story"), t("Ama Faogöli tells a story, one picture at a time. Then tell it back in the same order (tap the stones, or keys 1–6). Each time it grows longer."), 55, 30], STORY],
    kite: [[t("Fly the kite"), t("Hold to reel in and lift the kite (hold, Space or ↑); let go to let out line and lower it. Keep it in the wind band as the gusts move it."), 40, 18], KITE],
    fishing: [[t("Catch catfish"), t("Wait for the float to bob, then strike (tap, Space or E). Then hold to pull the net right, let go to let it drift left: keep the catfish in it. Catch 2."), 55, 28], FISH],
    milking: [[t("Milk the cow"), t("Squeeze in rhythm: left, right, left, right, on the beat (tap the left or right half, or ← / →). Fill the bucket to the line, then stop."), 40, 20], MILK],
    tractor: [[t("Start the tractor"), t("Pump the choke (tap the left half, or ↑) to raise the needle, then turn the key (tap the right half, or Space) while it's in the green. Three good cranks start her. Don't flood it!"), 35, 16], TRAC],
    stock: [[t("Sort the stock"), t("Sort the item at the front of the belt: city goods (paint, radios, tea) to the left crate, local goods (fish, eggs, mangoes, chillies) to the right. Tap a side, or ← / →."), 40, 24], STOCK],
    stall: [[t("Mind the stall"), t("Each customer asks for something. Pick it from the stall (tap the tray, or keys 1–6) before they lose patience. Serve 6 customers."), 50, 30], STALL],
    route: [[t("Drive the bus route"), t("Ride with Pak Halawa. Hold to brake (hold, Space or ↓) and stop with the bus door right at each bus-stop sign. Don't drive past anyone!"), 50, 32], ROUTE],
    post: [[t("Ride the post round"), t("Ride with Pak Ndruru. Toss a letter (tap, Space or →) when a letterbox with its red flag up is inside the ring. No flag, no post!"), 45, 28], POST],
    choir: [[t("Sing with the choir"), t("Notes scroll towards the red line. Move your voice to each note's line before it arrives (tap a line, ↑ / ↓, or keys 1–3)."), 45, 26], CHOIR],
    nets: [[t("Mend the nets"), t("Holes open in Pak Imam's net and grow. Mend each one (tap it, or arrows and Space) before it tears wide open. Mend 10."), 45, 28], NETS],
    class: [[t("Help in the classroom"), t("Bu Guru Ernita draws a logic gate with its switches. Will the lamp light? Answer before the bell (tap OFF or ON, or ← / →). Get 8 right."), 55, 34], CLASS],
    clinic: [[t("Weigh the babies"), t("The posyandu's hanging scale: slide the weight along the beam (hold the left or right side, or ← / →) until the beam hangs level, then hold it still. Weigh 5 babies."), 60, 40], CLINIC],
    kopi: [[t("Pour the kopi"), t("Hold to pour (hold, Space or ↓). The froth keeps rising after you stop, so stop early: land between the yellow and white lines. Pour 4 glasses."), 40, 24], KOPI],
  };
  for (const [kind, [info, game]] of Object.entries(GAMES)) Games.register(kind, info, game);
  const HELP_KIND = {sari: "rice", darto: "honey", yuni: "ladder", faogoli: "story", yasokhi: "kite", dodo: "fishing", zebua: "milking", jeremy: "tractor", hendra: "stock", mawar: "stall", halawa: "route",
    ndruru: "post", lase: "choir", zalukhu: "nets", ernita: "class", rina: "clinic", budi: "kopi"};
  Games.helpKind = HELP_KIND;
}
