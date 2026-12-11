// Illustrated scenes of the farm and of Lotu village for the loading and travel screens: 320 x 180 pixel art, all drawn in code.
// Each scene is built from cached layers (finished with the same outline and edge light as the game) plus a live layer:
// clouds, smoke, people, animals, water and lights. The time of day and the rain follow the game.
const Scenes = (() => {
  const W = 320, H = 180;
  // ---------------------------------------------------------------- the pixel kit
  const P = (x, y, c) => R(x, y, 1, 1, c);
  function poly(pts, c) {               // a crisp filled polygon: every pixel whose centre is inside
    let y0 = 1e9, y1 = -1e9;
    for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.ceil(xs[k] - 0.5), b = Math.floor(xs[k + 1] - 0.5); if (b >= a) R(a, y, b - a + 1, 1, c); }
    }
  }
  function ell(cx, cy, rx, ry, c) {     // a filled ellipse
    if (ry < 0.5) { R(cx - rx, cy, rx * 2 + 1, 1, c); return; }
    for (let y = -Math.round(ry); y <= Math.round(ry); y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))); R(cx - w, cy + y, w * 2 + 1, 1, c); }
  }
  function line(x0, y0, x1, y1, c) {    // Bresenham
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (let n = 0; n < 2000; n++) { P(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  const dith = (x, y, w, h, c, ph = 0) => { for (let j = 0; j < h; j++) for (let i = (j + ph) & 1; i < w; i += 2) P(x + i, y + j, c); };
  const layer = fn => paintOn(canvas2(W, H), fn);
  const finished = fn => gelasPass(layer(fn));                  // outlined and edge-lit like the rest of the game
  const sprite = (w, h, fn) => gelasPass(paintOn(canvas2(w, h), fn));
  const rnd = (i) => hash(i * 12.9898 + 4.1);
  const FONT = {A: "010101111101101", B: "110101110101110", E: "111100110100111", G: "011100101101011", H: "101101111101101", I: "111010010010111",
                K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
                R: "110101110101101", S: "011100010001110", T: "111010010010010", U: "101101101101111", 1: "010110010010111", "-": "000000111000000", " ": "000000000000000"};
  function word(s, x, y, c) { for (const ch of s) { const f = FONT[ch] || FONT[" "]; for (let i = 0; i < 15; i++) if (f[i] === "1") P(x + i % 3, y + Math.floor(i / 3), c); x += 4; } }

  // ---------------------------------------------------------------- skies, light and weather
  const MODES = {
    dawn:  {sky: ["#25276a", "#352e72", "#553a7c", "#83467a", "#b6586a", "#de7650", "#f19a4c", "#f7c070", "#fadb98"], cloud: ["#ffe6cc", "#f6b89c", "#c8869a"], tint: ["#ff8a5a", 0.16], sun: [250, 48]},
    day:   {sky: ["#3a72c0", "#4580c8", "#528ed0", "#619cd8", "#72aade", "#86bae6", "#9cc8ec", "#b4d8f2", "#cce6f6"], cloud: ["#ffffff", "#e6eef8", "#bccbe0"], tint: null, sun: [64, 26]},
    dusk:  {sky: ["#1b1d4c", "#2c2464", "#4c2c6c", "#7a346a", "#ac4460", "#d4604a", "#ea8040", "#f2a24c", "#f6c070"], cloud: ["#ffc8a0", "#e08a7a", "#7a4a72"], tint: ["#ff6a3a", 0.2], sun: [50, 72]},
    night: {sky: ["#05071a", "#080b22", "#0b102a", "#0e1532", "#111a3a", "#141f42", "#18244a", "#1c2a52", "#20305a"], cloud: ["#3c4670", "#2c3458", "#1e2444"], tint: ["#08102e", 0.58], sun: [262, 30]},
  };
  function modeNow() {                  // what the game's clock says
    if (!window.S || !S.clock_min) return "dawn";
    const h = S.clock_min / 60;
    return h >= 5 && h < 7 ? "dawn" : h >= 7 && h < 17 ? "day" : h >= 17 && h < 19 ? "dusk" : "night";
  }
  const skyCache = {};
  function sky(mode, horizon) {         // banded and checker-dithered, cached per mode
    const k = mode + horizon;
    if (!skyCache[k]) skyCache[k] = paintOn(canvas2(W, horizon), () => {
      const b = MODES[mode].sky, n = b.length;
      for (let y = 0; y < horizon; y++) {
        const q = y / horizon * (n - 1), i = Math.floor(q), f = q - i;
        R(0, y, W, 1, b[i]);
        if (f > 0.5 && i + 1 < n) for (let x = y & 1; x < W; x += 2) P(x, y, b[i + 1]);
        if (f > 0.8 && i + 1 < n) R(0, y, W, 1, b[i + 1]);
      }
      if (mode === "night") for (let i = 0; i < 90; i++) P(rnd(i) * W, rnd(i + 99) * horizon * 0.85, i % 7 ? "#8a94c0" : "#e8ecff");
    });
    g.drawImage(skyCache[k], 0, 0);
  }
  const cloudCache = {};
  function cloud(mode, k) {              // three-tone puffs: lit tops, soft middles, a flat shaded base
    const key = mode + k;
    if (!cloudCache[key]) {
      const [hi, mid, lo] = MODES[mode].cloud, w = 34 + (k % 3) * 12;
      cloudCache[key] = paintOn(canvas2(w + 8, 20), () => {
        const puffs = [[w * 0.25, 11, w * 0.2], [w * 0.5, 8, w * 0.25], [w * 0.75, 11, w * 0.18], [w * 0.4, 12, w * 0.22], [w * 0.62, 12, w * 0.2]];
        for (const [x, y, r] of puffs) ell(x + 4, y + 1, r, r * 0.55, lo);
        for (const [x, y, r] of puffs) ell(x + 4, y - 1, r * 0.92, r * 0.5, mid);
        for (const [x, y, r] of puffs) ell(x + 3, y - 2, r * 0.6, r * 0.3, hi);
        R(4 + w * 0.1, 15, w * 0.8, 1, lo);
      });
    }
    return cloudCache[key];
  }
  function heavens(t, mode, horizon, rain) {
    sky(mode, horizon);
    const [sx, sy0] = MODES[mode].sun, sy = mode === "dawn" ? sy0 - Math.min(1, t / 9000) * 18 : sy0;
    if (mode === "night") {                                         // a crescent moon and twinkling stars
      g.globalAlpha = 0.15; ell(sx, sy, 14, 14, "#c8d4ff"); g.globalAlpha = 1;
      ell(sx, sy, 8, 8, "#f1ecd8"); ell(sx + 4, sy - 2, 7, 7, MODES.night.sky[1]);
      for (let i = 0; i < 14; i++) if (Math.sin(t / 400 + i * 7) > 0.6) P(rnd(i + 5) * W, rnd(i + 55) * horizon * 0.7, "#ffffff");
    } else if (!rain) {
      g.globalAlpha = 0.18; ell(sx, sy, 22, 22, "#fff4c0"); g.globalAlpha = 0.3; ell(sx, sy, 14, 14, "#fff4c0"); g.globalAlpha = 1;
      ell(sx, sy, 9, 9, mode === "day" ? "#fff6d8" : "#ffd27a"); ell(sx - 1, sy - 1, 6, 6, "#fffbea");
    }
    const n = rain ? 7 : 4;
    for (let k = 0; k < n; k++) {
      const c = cloud(rain ? (mode === "night" ? "night" : "dusk") : mode, k), sp = 4 + k * 1.7;
      const x = ((t / 1000 * sp + k * 97) % (W + c.width)) - c.width, y = 6 + (k * 23) % (horizon * 0.55);
      g.drawImage(c, Math.round(x), Math.round(y));
    }
    if (rain) { g.globalAlpha = 0.35; R(0, 0, W, horizon, "#3a4258"); g.globalAlpha = 1; }
  }
  function birds(t, y0, n = 4) {
    for (let k = 0; k < n; k++) {
      const x = ((t / 30 + k * 19) % (W + 60)) - 30 + (k % 2) * 6, y = y0 + k * 3 + Math.sin(t / 500 + k) * 2, up = Math.floor(t / 160 + k) & 1;
      P(x, y + up, "#2a2238"); P(x + 1, y + 1, "#2a2238"); P(x + 2, y + 1 - up * 0, "#2a2238"); P(x + 3, y + 1, "#2a2238"); P(x + 4, y + up, "#2a2238");
    }
  }
  function rainfall(t) {
    g.globalAlpha = 0.55;
    for (let i = 0; i < 160; i++) { const x = (rnd(i) * (W + 60) + t / 6) % (W + 60) - 30, y = (rnd(i + 300) * H + t / 2.2 * (0.8 + rnd(i) * 0.4)) % H; line(x, y, x - 2, y + 6, "#a8c4e8"); }
    g.globalAlpha = 1;
  }
  const glow = (x, y, r, c, a = 0.3) => { g.globalAlpha = a * 0.5; ell(x, y, r * 1.6, r * 1.6, c); g.globalAlpha = a; ell(x, y, r, r, c); g.globalAlpha = 1; };
  function palmCrown(seed, r) {          // a coconut crown: shaded fronds with leaflets, coconuts at the heart
    return sprite(r * 2 + 12, r + 16, () => {
      const cx = r + 6, cy = 8;
      for (let f = 0; f < 9; f++) {
        const a = Math.PI + (f / 8) * Math.PI + (rnd(seed + f) - 0.5) * 0.25, len = r * (0.75 + rnd(seed * 3 + f) * 0.3);
        for (let s = 0; s < len; s++) {
          const q = s / len, x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s * 0.45 + q * q * r * 0.55;
          const col = f % 2 ? (q < 0.5 ? "#2f7a32" : "#3e8f3a") : (q < 0.5 ? "#3e8f3a" : "#5aa84a");
          R(x, y, 2, 2, col);
          if (s % 3 === 0 && q > 0.15) { R(x, y + 2, 1, 2 + q * 3, f % 2 ? "#2f6b2a" : "#3e8f3a"); R(x + 1, y + 1, 1, 2 + q * 2, "#6cc37a"); }
        }
      }
      ell(cx, cy + 1, 4, 3, "#2f6b2a"); ell(cx - 2, cy + 3, 2, 2, "#7a5020"); ell(cx + 2, cy + 3, 2, 2, "#8a6028"); ell(cx, cy + 4, 2, 2, "#6b4518");
    });
  }
  function trunk(x0, y0, x1, y1, bend, wide) {   // a ringed palm trunk curving between two points
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const q = i / n, x = x0 + (x1 - x0) * q + Math.sin(q * Math.PI) * bend, y = y0 + (y1 - y0) * q, w = Math.max(2, Math.round(wide * (1 - q * 0.45)));
      R(x - w / 2, y, w, 1, i % 5 === 0 ? "#6b4f2a" : "#8a6a3a"); R(x - w / 2, y, 1, 1, i % 5 === 0 ? "#7a5a30" : "#a8864a");
    }
  }
  function tint(o, mode, rain) {         // the light: warm at dawn and dusk, deep blue at night, grey in rain
    const x = o.getContext("2d"), tn = MODES[mode].tint;
    x.globalCompositeOperation = "source-atop";
    if (tn) { x.globalAlpha = tn[1]; x.fillStyle = tn[0]; x.fillRect(0, 0, W, H); }
    if (rain) { x.globalAlpha = 0.22; x.fillStyle = "#3a4458"; x.fillRect(0, 0, W, H); }
    x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
  }
  const hen = (x, y, t, k) => {          // a pecking hen
    const peck = Math.sin(t / 300 + k * 2) > 0.6, f = k % 2 ? -1 : 1;
    ell(x, y, 3, 2, "#f4f0e6"); R(x - 3 * f, y - 2, 2, 2, "#f4f0e6"); R(x - 1, y - 1, 3, 1, "#d8d0c0");
    const hx = x + 3 * f, hy = y - (peck ? -1 : 3);
    R(hx - 1, hy, 2, 2, "#f4f0e6"); P(hx, hy - 1, "#e0402a"); P(hx + f, hy + 1, "#f2a03a"); P(hx, hy, "#1d232a");
    P(x - 1, y + 2, "#f2a03a"); P(x + 1, y + 2, "#f2a03a");
  };
  const flutter = (x, y, t, c) => { const up = Math.floor(t / 110) & 1; R(x - 2, y - up, 2, 2 - up, c); R(x + 1, y - up, 2, 2 - up, c); P(x, y, "#2a2238"); P(x, y + 1, "#2a2238"); };
  const walker = (o, x, y, dir, t, spd = 1) => g.drawImage(Farmer.sprite(o, dir, "walk", Math.floor(t / (140 / spd)) % 4, ""), Math.round(x - 16), Math.round(y - 32));

  // ================================================================ THE FARM
  function farm() {
    const back = layer(() => {
      // far mountains in the haze, then the green hills, then the treeline at the edge of the farm
      const far = x => 60 - 10 * Math.sin(x / 37 + 1) - 6 * Math.sin(x / 13 + 2) - 2 * Math.sin(x / 5.3);
      for (let x = 0; x < W; x++) { const y = Math.round(far(x)); R(x, y, 1, 100 - y, "#8aa2cc"); P(x, y, "#a8bee0"); if (far(x + 1) > far(x)) R(x, y, 1, 3, "#7a92c0"); }
      const near = x => 76 - 6 * Math.sin(x / 29) - 4 * Math.sin(x / 11 + 1);
      for (let x = 0; x < W; x++) { const y = Math.round(near(x)); R(x, y, 1, 100 - y, "#5f9a7a"); P(x, y, "#7ab48a"); }
      for (let i = 0; i < 260; i++) { const x = rnd(i) * W, y = near(x) + 2 + rnd(i + 7) * 14; P(x, y, i % 3 ? "#4f8a6a" : "#6aa888"); }
      for (let x = -6, k = 0; x < W + 8; x += 5 + rnd(k) * 4, k++) {
        const r = 5 + rnd(k + 40) * 4, y = 90 - rnd(k + 80) * 4;
        ell(x, y, r, r * 0.85, "#2f6b3a"); ell(x - 1, y - 1, r * 0.8, r * 0.65, "#3e8f3a"); ell(x - 2, y - 3, r * 0.35, r * 0.3, "#5aa84a");
      }
      // the ground: grass with tufts, the yard, the road, the field
      R(0, 92, W, H - 92, "#5aa84a");
      for (let i = 0; i < 700; i++) { const x = rnd(i + 3) * W, y = 94 + rnd(i + 11) * 86; P(x, y, i % 4 ? "#4a9a3e" : "#7cc95a"); if (i % 9 === 0) { P(x, y - 1, "#4a9a3e"); P(x + 1, y - 2, "#6cc37a"); } }
      R(40, 120, 92, 8, "#b8995e"); dith(40, 119, 92, 1, "#b8995e"); dith(40, 128, 92, 1, "#b8995e", 1);   // the yard
      R(78, 128, 9, 8, "#b8995e"); for (let y = 129; y < 136; y += 3) { R(79, y, 3, 2, "#d0c4a4"); R(83, y + 1, 3, 2, "#d0c4a4"); }
      R(0, 136, W, 12, "#b0915e"); R(0, 136, W, 1, "#8a7048"); R(0, 147, W, 1, "#8a7048");                 // the farm road
      R(0, 139, W, 1, "#9a7c4e"); R(0, 144, W, 1, "#9a7c4e");
      for (let i = 0; i < 120; i++) P(rnd(i + 500) * W, 137 + rnd(i + 600) * 10, i % 3 ? "#c8ac7a" : "#8a7048");
      for (let x = 0; x < W; x += 3) { P(x + (x % 2), 135, "#6cc37a"); P(x + 1, 148, "#4a9a3e"); }
      R(0, 150, W, 30, "#6b4a2e");                                                                         // the field: ridged rows
      for (let r = 0; r < 4; r++) { const y = 151 + r * 9; R(0, y, W, 2, "#8a6038"); R(0, y + 2, W, 1, "#7a5530"); R(0, y + 6, W, 1, "#4a3020"); for (let x = 0; x < W; x += 4) P(x + (r % 2) * 2, y + 4, "#5b3b26"); }
      R(0, 148, W, 2, "#4a9a3e");
    });
    const objs = finished(() => {
      // the farmhouse: front gable with an attic window, tiled roof running back, timber frame, porch
      R(48, 98, 56, 22, "#f1e4c4"); poly([[104, 98], [120, 91], [120, 114], [104, 120]], "#d6c49c");
      poly([[48, 98], [104, 98], [76, 74]], "#f1e4c4"); ell(76, 88, 4, 4, "#8a5a2b"); ell(76, 88, 3, 3, "#9fd0f0"); P(75, 87, "#ffffff");
      poly([[76, 70], [120, 94], [126, 90], [92, 64]], "#c8553d");                                            // the roof's long side
      for (let k = 1; k < 8; k++) line(76 + k * 2.2, 70 - k * 0.8, 120 + k * 0.85, 94 - k * 0.6, "#a8432f");
      for (let i = 0; i < 30; i++) P(80 + rnd(i + 70) * 40, 70 + rnd(i + 71) * 22, "#e07a5a");
      poly([[40, 101], [76, 69], [80, 72], [46, 102]], "#9e3b2a"); poly([[76, 69], [112, 101], [106, 102], [74, 72]], "#c8553d");   // barge boards
      line(41, 100, 76, 69, "#e07a5a");
      R(104, 64, 7, 16, "#9e3b2a"); R(103, 63, 9, 2, "#6b2a20"); for (let y = 66; y < 80; y += 3) R(104, y, 7, 1, "#b5503a");          // chimney
      for (const x of [48, 66, 86, 102]) R(x, 98, 2, 22, "#8a5a2b"); R(48, 98, 56, 2, "#8a5a2b"); R(48, 108, 18, 1, "#a8753a"); R(88, 108, 14, 1, "#a8753a");
      for (const x of [53, 90]) { R(x, 102, 11, 11, "#6b4220"); R(x + 1, 103, 9, 9, "#9fd0f0"); R(x + 5, 103, 1, 9, "#6b4220"); R(x + 1, 107, 9, 1, "#6b4220");
        R(x + 1, 103, 2, 9, "#e0574b"); R(x + 8, 103, 2, 9, "#e0574b"); P(x + 3, 104, "#ffffff"); P(x + 4, 105, "#ffffff"); R(x - 1, 113, 13, 2, "#8a5a2b"); }
      R(70, 105, 12, 15, "#6b3a1c"); R(71, 106, 10, 14, "#7a4a24"); R(72, 107, 3, 5, "#8a5a2b"); R(77, 107, 3, 5, "#8a5a2b"); R(72, 114, 3, 5, "#8a5a2b"); R(77, 114, 3, 5, "#8a5a2b"); P(79, 113, "#f2c14e");
      R(68, 120, 16, 3, "#b8ab8a"); R(66, 123, 20, 2, "#a89c7c");
      R(104, 104, 14, 2, "#a8865a"); for (const x of [105, 116]) R(x, 104, 1, 16, "#8a6a3a");                                       // side porch
      for (const [x, c] of [[62, "#e05a9a"], [86, "#f2c14e"]]) { R(x, 117, 5, 4, "#b5532f"); R(x, 117, 5, 1, "#d06a40"); ell(x + 2, 115, 3, 2, "#3e8f3a"); P(x + 1, 114, c); P(x + 3, 113, c); }
      R(48, 119, 72, 2, "#8a6038");
      // the picket fence round the yard, open at the path
      for (let x = 22; x < 132; x += 4) if (x < 76 || x > 88) { R(x, 124, 2, 7, "#f1e4c4"); P(x, 123, "#f1e4c4"); }
      R(22, 126, 54, 1, "#d6c49c"); R(89, 126, 43, 1, "#d6c49c");
      // the water tower: a tank on legs with a sight glass, hoops and a ladder
      for (const x of [128, 144]) R(x, 100, 2, 22, "#6b4f2a"); line(129, 102, 144, 120, "#7a5a30"); line(144, 102, 129, 120, "#7a5a30");
      R(124, 80, 24, 21, "#5a8ac0"); R(124, 80, 24, 2, "#7aa6d6"); R(127, 82, 3, 18, "#8fb8e0"); R(142, 82, 6, 18, "#3f6fa6");
      for (const y of [86, 94]) R(124, y, 24, 1, "#3a6a9a"); poly([[123, 80], [149, 80], [143, 74], [129, 74]], "#4a7ab0"); R(134, 72, 4, 3, "#9aa5af");
      R(137, 84, 2, 14, "#1d3a5a"); R(137, 90, 2, 8, "#5aa9e6"); for (let y = 80; y < 122; y += 3) R(149, y, 3, 1, "#9aa5af"); R(149, 80, 1, 42, "#9aa5af"); R(151, 80, 1, 42, "#9aa5af");
      R(146, 114, 10, 2, "#9aa5af"); R(130, 108, 3, 3, "#c8403a");
      // the greenhouse: a glass gable end with its door, the long glass side running back, vents propped open
      const glass = "#bfe3ff", frame = "#f4f6f8";
      R(154, 116, 44, 7, "#b8b8b0"); poly([[198, 116], [290, 110], [290, 117], [198, 123]], "#a8a8a0");
      R(154, 98, 44, 18, glass); poly([[154, 98], [198, 98], [176, 78]], "#d4ecfb");
      poly([[198, 98], [290, 92], [290, 110], [198, 116]], "#acd6f6"); poly([[176, 78], [198, 98], [290, 92], [268, 72]], "#cae6fa");
      for (let i = 0; i < 18; i++) { const x = 200 + i * 5, y = 114 - i * 0.39; ell(x, y - 2, 2, 2, i % 2 ? "#6cb87a" : "#5aa86a"); P(x - 1, y - 4, "#8fd09a"); }   // the crops inside
      for (let i = 0; i < 8; i++) { const x = 157 + i * 5; ell(x, 112, 2, 2, i % 2 ? "#6cb87a" : "#5aa86a"); }
      for (let x = 154; x <= 198; x += 8) R(x, 98, 1, 18, frame); R(154, 98, 45, 1, frame); R(154, 106, 45, 1, frame);
      line(154, 98, 176, 78, frame); line(198, 98, 176, 78, frame); for (let x = 162; x < 192; x += 8) line(x, 98, x + (176 - x) * 0.4, 98 - (98 - 78) * (1 - Math.abs(x - 176) / 22) * 0.9, frame);
      for (let k = 0; k <= 9; k++) { const x = 198 + k * 10.2, dy = k * 0.67; line(x, 98 - dy, x, 116 - dy, frame); line(x, 98 - dy, x - 22, 78 - dy, frame); }
      line(198, 98, 290, 92, frame); line(198, 107, 290, 101, frame); line(176, 78, 268, 72, frame); line(187, 88, 279, 82, frame);
      R(169, 104, 14, 19, "#9fcfee"); R(169, 104, 14, 1, frame); R(169, 104, 1, 19, frame); R(182, 104, 1, 19, frame); R(175, 104, 1, 19, frame); P(173, 113, "#5a6a8a"); P(177, 113, "#5a6a8a");
      R(170, 100, 12, 3, "#3e8f3a"); word("GH-1", 170, 99, "#f1ecd8");                                                                // its sign
      for (const x of [214, 244]) { poly([[x, 89], [x + 18, 88], [x + 13, 82], [x - 5, 83]], "#8fc4ea"); line(x - 5, 83, x + 13, 82, frame); line(x, 89, x - 5, 83, "#9aa5af"); }
      for (const [x, y] of [[206, 104], [236, 102], [266, 100]]) { line(x, y, x + 6, y - 6, "#ffffff"); line(x + 2, y, x + 8, y - 6, "#e8f6ff"); }
      // the PLC cabinet beside it, the weather mast with its solar panel
      R(292, 98, 16, 24, "#c9ccd4"); R(304, 98, 4, 24, "#9aa0aa"); R(292, 98, 16, 2, "#e4e6ec"); R(299, 100, 1, 22, "#9aa0aa");
      R(294, 107, 8, 5, "#1d2a3a"); R(295, 109, 5, 1, "#6cc37a"); R(294, 115, 4, 3, "#f2c14e"); for (let y = 114; y < 120; y += 2) R(301, y, 5, 1, "#9aa0aa");
      R(288, 102, 4, 2, "#9aa5af"); R(311, 56, 2, 66, "#9aa5af"); R(307, 70, 10, 1, "#7a8590"); poly([[304, 84], [318, 82], [318, 89], [304, 91]], "#2a3a6a");
      for (let x = 306; x < 318; x += 3) line(x, 84 - (x - 304) * 0.14, x, 90 - (x - 304) * 0.14, "#5a7ab0"); line(304, 84, 318, 82, "#9ab4e0");
      R(310, 52, 4, 4, "#e8eef2"); P(311, 51, "#c8403a");
      // a mailbox by the road
      R(122, 130, 2, 8, "#6b4f2a"); R(119, 126, 8, 5, "#3a78b8"); R(119, 126, 8, 1, "#5a9ad8"); R(126, 125, 1, 3, "#e0402a");
    });
    const front = finished(() => {
      // crops along the ridges: lettuce, chilli, tomatoes on stakes, aubergines
      for (let x = 6; x < W; x += 11) {
        ell(x, 151, 4, 2, "#5aa84a"); ell(x, 150, 3, 2, "#8fd06a"); P(x - 1, 149, "#c4ec8a"); P(x + 1, 150, "#c4ec8a");                       // lettuce
        const c = x + 5; ell(c, 159, 4, 3, "#2f7a32"); ell(c - 1, 158, 3, 2, "#3e8f3a"); P(c - 2, 157, "#6cc37a");                     // chilli
        for (const [dx, dy] of [[-2, 160], [1, 159], [3, 161], [0, 162]]) R(c + dx, dy, 1, 2, "#e0402a");
        R(x, 161, 1, 9, "#8a6a3a"); ell(x, 166, 3, 3, "#3e8f3a"); ell(x - 1, 164, 2, 2, "#5aa84a");                                      // tomatoes
        ell(x - 2, 167, 1, 1, "#e0402a"); ell(x + 2, 165, 1, 1, "#e85a3a"); P(x + 2, 164, "#ffb0a0");
        const a = x + 5; ell(a, 177, 4, 2, "#3e8f3a"); R(a - 2, 176, 2, 3, "#6a3a8a"); R(a + 1, 177, 2, 3, "#7a4a9a"); P(a + 1, 177, "#a87ac8");   // aubergines
      }
      // the scarecrow keeping watch
      R(253, 140, 2, 28, "#7a5530"); R(244, 147, 20, 2, "#7a5530"); R(247, 148, 14, 10, "#c8403a"); R(247, 152, 14, 1, "#9e3b2a"); R(253, 148, 2, 10, "#3a78b8");
      ell(254, 143, 4, 4, "#d8c08a"); P(252, 142, "#3a2418"); P(256, 142, "#3a2418"); R(252, 145, 5, 1, "#8a6a3a"); R(246, 138, 17, 2, "#e8c77a"); R(249, 135, 11, 3, "#e8c77a"); R(249, 137, 11, 1, "#c8553d");
      for (const x of [245, 262]) R(x, 149, 2, 2, "#e8c77a");
      // the big palm framing the left, a banana plant on the right
      trunk(20, 180, 30, 62, 6, 7);
      R(296, 128, 4, 52, "#7ab04a"); R(296, 128, 1, 52, "#9ac86a");
      for (const [a, len] of [[-2.5, 26], [-2.0, 30], [-1.2, 24], [-0.5, 28], [-2.9, 20]]) {
        for (let s = 0; s < len; s++) { const q = s / len, x = 298 + Math.cos(a) * s, y = 128 + Math.sin(a) * s + q * q * 10, w = Math.round(4 * Math.sin(q * Math.PI)) + 1;
          R(x - w / 2, y - w / 2, w, w, s % 7 === 3 ? "#4a9a3e" : "#5aa84a"); P(x, y, "#8fd06a"); }
      }
      R(300, 134, 6, 2, "#3a6a2a"); for (let k = 0; k < 4; k++) R(301 + k, 136 + k, 4, 2, k % 2 ? "#c8c040" : "#a8b040");
      for (let i = 0; i < 40; i++) { const x = rnd(i + 900) * W, y = 146 + rnd(i + 950) * 4; P(x, y, "#6cc37a"); P(x + 1, y - 1, "#4a9a3e"); }
    });
    const crown = palmCrown(7, 30);
    const windows = [[54, 103, 9, 9], [91, 103, 9, 9], [73, 86, 6, 5]];
    return {
      horizon: 100,
      title: "GH-1 FARM", sub: "Home: the greenhouse, the PLC and the fields",
      draw(t, mode, rain, o) {
        paintOn(o, () => {
          g.clearRect(0, 0, W, H);
          g.drawImage(back, 0, 0);
          const sm = Math.floor(t / 90);                                                // chimney smoke drifting with the wind
          for (let k = 0; k < 6; k++) { const q = ((t / 2400) + k / 6) % 1; g.globalAlpha = 0.5 * (1 - q); ell(107 + q * 14 + Math.sin(t / 600 + k) * 2, 60 - q * 30, 2 + q * 4, 2 + q * 3, "#e4e6ea"); }
          g.globalAlpha = 1;
          g.drawImage(objs, 0, 0);
          const lit = Math.floor(t / 500) & 1;                                          // the PLC's lights and the spinning anemometer
          P(295, 102, lit ? "#6cc37a" : "#2f6b3a"); P(297, 102, Math.floor(t / 230) % 3 === 0 ? "#f2c14e" : "#7a5a1a"); P(296, 110, lit ? "#8fe09a" : "#6cc37a");
          for (let k = 0; k < 3; k++) { const a = t / 160 + k * 2.09, x = 312 + Math.cos(a) * 5, y = 50 + Math.sin(a) * 1.5; line(312, 50, x, y, "#7a8590"); R(x - 1, y - 1, 2, 2, "#e8eef2"); }
          g.save(); g.beginPath(); g.moveTo(198, 98); g.lineTo(290, 92); g.lineTo(290, 110); g.lineTo(198, 116); g.closePath(); g.clip();   // a glint sweeps the glass
          const gx = ((t / 14) % 420) + 140; g.globalAlpha = 0.45; poly([[gx, 120], [gx + 8, 120], [gx + 30, 86], [gx + 22, 86]], "#ffffff"); g.globalAlpha = 1; g.restore();
          for (let k = 0; k < 4; k++) hen(30 + k * 11 + Math.sin(t / 2000 + k) * 3, 131 + (k % 2), t, k);                 // the hens in the yard
          if (mode !== "night") { const dx = 4 + Math.round(Math.sin(t / 250)); R(108 + 0, 117, 6, 3, "#c0843a"); R(113, 115, 3, 3, "#c0843a"); P(114, 116, "#3a2418"); R(106 - (dx & 1), 116, 2, 1, "#c0843a"); }   // the dog on the porch
          const fx = ((t / 1000 * 26) + 120) % (W + 50) - 25;                                                              // the farmer, off to work
          g.globalAlpha = 0.3; ell(fx, 146, 6, 1, "#2a1c10"); g.globalAlpha = 1; walker("farmer", fx, 146, "right", t);
          g.drawImage(front, 0, 0);
          const sway = Math.sin(t / 900) * 1.5 + Math.sin(t / 330) * 0.5;
          g.drawImage(crown, Math.round(36 - crown.width / 2 + sway), 54);
          if (mode === "day" || mode === "dawn") for (let k = 0; k < 3; k++) flutter(60 + k * 80 + Math.sin(t / 900 + k) * 20, 150 + Math.cos(t / 700 + k * 2) * 6, t + k * 50, ["#f2c14e", "#f1ecd8", "#e88aa8"][k]);
        });
        tint(o, mode, rain);
        paintOn(o, () => {
          if (mode === "night" || mode === "dusk" || rain) {
            for (const [x, y, w, h] of windows) { R(x, y, w, h, "#ffd87a"); glow(x + w / 2, y + h / 2, 7, "#ffd87a", 0.22); }
            g.globalAlpha = mode === "night" ? 0.35 : 0.18; poly([[198, 98], [290, 92], [290, 110], [198, 116]], "#e86ad8"); R(154, 98, 44, 18, "#e86ad8"); g.globalAlpha = 1;   // grow lights
            glow(296, 103, 2, "#6cc37a", 0.5);
          }
          if (mode === "night" && !rain) for (let k = 0; k < 14; k++) { const x = (rnd(k) * W + Math.sin(t / 1300 + k) * 14), y = 150 + rnd(k + 9) * 26 + Math.cos(t / 900 + k) * 5; if (Math.sin(t / 400 + k * 3) > 0) glow(x, y, 1, "#e8ff8a", 0.6); }
        });
      },
      birds: y => y,
    };
  }

  // ================================================================ LOTU VILLAGE
  function village() {
    const back = layer(() => {
      // the sea, an island on the horizon, the headland with its lighthouse
      for (let y = 76; y < 114; y++) { const q = (y - 76) / 38; R(0, y, W, 1, mix("#5a8ac0", "#2c64a4", q)); if (y % 3 === 0) dith(0, y, W, 1, mix("#5a8ac0", "#2c64a4", q + 0.08)); }
      R(0, 76, W, 1, "#a8d0f0");
      poly([[188, 77], [200, 70], [214, 67], [232, 69], [248, 72], [258, 77]], "#5a7aa0"); poly([[200, 72], [214, 68], [228, 70], [214, 72]], "#6a8ab0");
      for (const x of [206, 220, 236]) { R(x, 63, 1, 6, "#4a6a90"); R(x - 3, 62, 7, 1, "#4a6a90"); P(x - 2, 63, "#4a6a90"); P(x + 2, 63, "#4a6a90"); }
      poly([[262, 113], [270, 94], [282, 86], [300, 84], [320, 88], [320, 113]], "#7a8678"); poly([[270, 94], [282, 86], [300, 84], [320, 88], [320, 92], [296, 90], [280, 94]], "#5aa84a");
      for (let i = 0; i < 40; i++) P(266 + rnd(i + 30) * 54, 96 + rnd(i + 31) * 16, i % 2 ? "#6a7668" : "#9aa494");
      // the beach, and the grass of the village above it
      R(0, 108, W, 16, "#e8d4a0"); R(0, 108, W, 3, "#c8b080"); for (let i = 0; i < 160; i++) P(rnd(i + 200) * W, 111 + rnd(i + 201) * 12, i % 3 ? "#d4bc88" : "#f4e4b8");
      R(0, 122, W, H - 122, "#5aa84a"); dith(0, 121, W, 1, "#5aa84a");
      for (let i = 0; i < 600; i++) { const x = rnd(i + 3) * W, y = 124 + rnd(i + 11) * 56; P(x, y, i % 4 ? "#4a9a3e" : "#7cc95a"); }
      // the road through Lotu: tar, kerbs, a dashed line
      R(0, 146, W, 12, "#4a4e56"); R(0, 146, W, 1, "#8a8e96"); R(0, 157, W, 1, "#2e3238"); for (let x = 2; x < W; x += 12) R(x, 151, 6, 1, "#e8e4d0");
      for (let i = 0; i < 80; i++) P(rnd(i + 700) * W, 147 + rnd(i + 701) * 10, "#5a5e66");
      R(0, 158, W, 2, "#b8b4a8"); R(0, 144, W, 2, "#b8b4a8");
    });
    const objs = finished(() => {
      // the jetty, with its posts in the water
      for (let x = 22; x < 96; x += 9) R(x, 104, 2, 10, "#5b3b26");
      R(18, 101, 80, 4, "#a8753a"); for (let x = 20; x < 98; x += 5) R(x, 101, 1, 4, "#8a5a2b"); R(18, 101, 80, 1, "#c8955a");
      // the lighthouse on the headland: red and white bands, the lamp room, a gallery
      const hw = y => 4 + (y - 54) / 34 * 2;
      poly([[291, 88], [303, 88], [301, 54], [293, 54]], "#f1ecd8"); for (let y = 58; y < 86; y += 10) poly([[297 - hw(y), y], [297 + hw(y), y], [297 + hw(y + 5), y + 5], [297 - hw(y + 5), y + 5]], "#c8403a");
      R(299, 54, 2, 34, "#c9c6b8");
      R(289, 52, 16, 2, "#3a3e48"); R(292, 45, 10, 7, "#ffe9a0"); R(294, 45, 1, 7, "#3a3e48"); R(299, 45, 1, 7, "#3a3e48"); poly([[290, 45], [304, 45], [297, 39]], "#c8403a"); R(296, 37, 2, 2, "#3a3e48");
      R(295, 80, 4, 8, "#3a2418");
      // the omo hada: a great house on carved diagonal pillars, its tall roof rising like a ship's prow
      for (let x = 100; x <= 172; x += 9) R(x, 124, 3, 18, "#5b3b26");
      for (let x = 100; x < 172; x += 18) { line(x + 1, 125, x + 19, 141, "#6b4a2e"); line(x + 19, 125, x + 1, 141, "#6b4a2e"); line(x + 2, 125, x + 20, 141, "#7a5a36"); }
      R(96, 140, 82, 3, "#8a8a80");                                                                                                          // stone footings
      poly([[94, 104], [182, 104], [176, 124], [100, 124]], "#7a4a24");
      for (let x = 98; x < 180; x += 4) line(x, 105, x + (x < 138 ? 1 : -1), 123, "#6b3a1c");
      R(97, 110, 83, 3, "#a8753a"); for (let x = 98; x < 178; x += 4) { P(x, 110, "#e8c77a"); P(x + 2, 112, "#e8c77a"); P(x + 1, 111, "#5b3b26"); }   // the carved band
      for (let x = 104; x < 172; x += 6) R(x, 115, 3, 5, "#2a1810");                                                                           // window slats
      poly([[84, 106], [192, 106], [168, 58], [158, 46], [120, 56]], "#5a4430");                                                              // the roof
      for (let k = 0; k < 14; k++) line(86 + k * 2, 105 - k * 3.4, 190 - k * 1.7, 105 - k * 3.4, k % 2 ? "#4a3624" : "#6a5038");
      poly([[84, 106], [120, 56], [126, 56], [96, 106]], "#7a5e3e"); line(84, 106, 120, 56, "#8a6e4a");
      line(120, 56, 158, 46, "#3a2a1a"); line(120, 55, 158, 45, "#3a2a1a"); R(156, 42, 4, 6, "#3a2a1a");
      poly([[132, 76], [148, 74], [150, 90], [130, 92]], "#3a2818"); poly([[130, 74], [150, 71], [148, 75], [132, 78]], "#7a5e3e");          // the roof hatch, propped open
      for (let y = 126; y < 142; y += 3) R(134, y, 8, 1, "#8a6038"); R(133, 124, 1, 18, "#6b4a2e"); R(142, 124, 1, 18, "#6b4a2e");   // the ladder
      // a smaller house on stilts: bamboo walls, a rust-red tin roof, blue shutters
      for (const x of [188, 204, 220]) R(x, 126, 2, 16, "#5b3b26");
      R(186, 110, 38, 17, "#c8a060"); for (let x = 187; x < 224; x += 3) R(x, 110, 1, 17, "#a8803a"); R(186, 118, 38, 1, "#8a6a2a");
      R(192, 114, 8, 7, "#3a5a8a"); R(193, 115, 6, 5, "#2a2018"); R(210, 114, 8, 7, "#3a5a8a"); R(211, 115, 6, 5, "#2a2018");
      poly([[182, 111], [228, 111], [216, 96], [194, 96]], "#b5632f"); for (let x = 186; x < 226; x += 4) line(x, 110, x + (205 - x) * 0.25, 97, "#8a4a24"); R(194, 95, 22, 2, "#8a4a24");
      // Pasar Lotu: three stalls under striped awnings, their tables heaped with fruit, fish and chillies
      const stall = (x, a, b, goods) => {
        R(x, 118, 2, 26, "#6b4f2a"); R(x + 22, 118, 2, 26, "#6b4f2a");
        for (let i = 0; i < 6; i++) R(x - 1 + i * 4.3, 112, 4.3, 6, i % 2 ? b : a);
        for (let i = 0; i < 6; i++) ell(x + 1 + i * 4.3, 118, 2, 1, i % 2 ? b : a);
        R(x - 1, 111, 26, 1, mix(a, "#000000", 0.25));
        R(x, 130, 24, 4, "#a8753a"); R(x, 130, 24, 1, "#c8955a"); R(x + 2, 134, 2, 10, "#8a5a2b"); R(x + 20, 134, 2, 10, "#8a5a2b");
        goods(x);
      };
      stall(232, "#c8403a", "#f1ecd8", x => { for (let i = 0; i < 9; i++) ell(x + 4 + (i % 5) * 4, 129 - Math.floor(i / 5) * 2, 1.5, 1.5, i % 2 ? "#e0402a" : "#f2783a"); R(x + 3, 121, 1, 5, "#5b3b26"); for (let k = 0; k < 4; k++) R(x + 1 + k, 124 + k % 2, 2, 4, "#f2d040"); });
      stall(260, "#3f8f5a", "#f1ecd8", x => { for (let i = 0; i < 4; i++) { ell(x + 6 + i * 4, 128, 3, 1, "#b8c8d8"); P(x + 4 + i * 4, 128, "#5a6a7a"); } R(x + 3, 126, 18, 1, "#7a8a9a"); });
      stall(288, "#e8963c", "#f1ecd8", x => { ell(x + 7, 128, 5, 2, "#a8753a"); for (let i = 0; i < 6; i++) P(x + 4 + i, 127, "#e0402a"); ell(x + 17, 128, 4, 2, "#a8753a"); for (let i = 0; i < 5; i++) P(x + 15 + i, 127, "#6cc37a"); });
      // the hombo batu: the stone-jumping tower, stone on stone with moss in the joints
      poly([[50, 142], [72, 142], [68, 122], [54, 122]], "#9a9a90");
      for (let y = 124; y < 142; y += 4) { line(50 + (142 - y) * 0.18, y, 72 - (142 - y) * 0.18, y, "#6a6a62"); for (let x = 54 + (y % 8 ? 2 : 0); x < 70; x += 5) R(x, y + 1, 1, 3, "#6a6a62"); }
      for (let i = 0; i < 12; i++) P(53 + rnd(i + 800) * 16, 124 + rnd(i + 801) * 18, i % 2 ? "#5aa84a" : "#b8b8ae");
      R(53, 121, 16, 2, "#b8b8ae");
      // a lamp post and the village sign
      R(122, 128, 2, 18, "#3a4466"); R(119, 125, 8, 3, "#1d232a"); R(120, 128, 6, 3, "#e8e4d0");
      R(18, 160, 2, 14, "#6b4f2a"); R(34, 160, 2, 14, "#6b4f2a"); R(14, 152, 26, 10, "#8a5a2b"); R(15, 153, 24, 8, "#c8955a"); word("LOTU", 19, 155, "#3a2418");
    });
    const front = finished(() => {
      // bougainvillea tumbling over the foreground, and palms framing the village
      trunk(8, 180, 16, 70, 5, 6); trunk(312, 180, 298, 76, -6, 6);
      for (let i = 0; i < 26; i++) { const x = 228 + rnd(i + 40) * 50, y = 164 + rnd(i + 41) * 16; ell(x, y, 4, 3, i % 3 ? "#2f7a32" : "#3e8f3a"); }
      for (let i = 0; i < 40; i++) { const x = 228 + rnd(i + 60) * 50, y = 162 + rnd(i + 61) * 16; R(x, y, 2, 2, i % 3 ? "#e05a9a" : "#f08ab8"); }
      for (let i = 0; i < 30; i++) { const x = rnd(i + 90) * 220 + 40, y = 166 + rnd(i + 91) * 12; P(x, y, ["#f2c14e", "#f1ecd8", "#e88aa8"][i % 3]); P(x, y + 1, "#3e8f3a"); }
    });
    const crowns = [palmCrown(3, 26), palmCrown(11, 24)];
    const perahu = (c1, c2) => sprite(46, 22, () => {           // a fishing boat with outriggers and a painted eye
      poly([[2, 13], [44, 13], [38, 19], [8, 19]], c1); R(4, 13, 38, 2, c2); poly([[40, 13], [45, 7], [46, 9], [43, 13]], c1); poly([[6, 13], [1, 8], [0, 10], [3, 13]], c1);
      ell(39, 15, 1, 1, "#ffffff"); P(39, 15, "#1d232a"); R(22, 1, 1, 12, "#5b3b26"); poly([[23, 2], [34, 10], [23, 11]], "#f1ecd8");
      R(6, 10, 36, 1, "#5b3b26"); R(4, 20, 14, 2, "#a8753a"); R(30, 20, 14, 2, "#a8753a"); line(10, 11, 10, 20, "#5b3b26"); line(36, 11, 36, 20, "#5b3b26");
    });
    const boat = perahu("#3a78b8", "#f2c14e");
    const sail = sprite(18, 16, () => { poly([[1, 11], [17, 11], [14, 14], [4, 14]], "#8a5a2b"); R(8, 1, 1, 11, "#5b3b26"); poly([[9, 2], [16, 10], [9, 10]], "#f1ecd8"); poly([[7, 3], [2, 10], [7, 10]], "#f2c14e"); });
    const bus = sprite(66, 26, () => {
      R(2, 4, 62, 16, "#f2a03a"); R(2, 4, 62, 2, "#f6c070"); R(2, 13, 62, 3, "#f1ecd8"); R(2, 18, 62, 2, "#c87820");
      for (let x = 6; x < 54; x += 9) { R(x, 7, 7, 5, "#bfe3ff"); P(x + 1, 8, "#ffffff"); } R(55, 7, 7, 8, "#bfe3ff"); R(56, 8, 2, 2, "#ffffff");
      word("LOTU", 10, 14, "#c8403a"); R(62, 16, 2, 2, "#ffe9a0"); R(2, 16, 2, 2, "#e0402a");
      for (const x of [12, 50]) { ell(x, 21, 4, 4, "#1d232a"); ell(x, 21, 2, 2, "#9aa5af"); }
    });
    const windows = [[104, 115, 64, 5], [193, 115, 6, 5], [211, 115, 6, 5], [292, 45, 10, 7]];
    return {
      horizon: 77,
      title: "LOTU VILLAGE", sub: "The market, the harbour and the stone-jumping tower",
      draw(t, mode, rain, o) {
        paintOn(o, () => {
          g.clearRect(0, 0, W, H);
          g.drawImage(back, 0, 0);
          for (let i = 0; i < 40; i++) {                                                // the sea sparkles and rolls
            const y = 78 + (i * 7) % 30, x = ((rnd(i) * W) + t / (30 + (i % 5) * 8)) % (W + 10) - 5, l = 2 + (y - 76) / 8;
            if (Math.sin(t / 500 + i) > -0.2) R(x, y, l, 1, y < 90 ? "#a8d0f0" : "#7ab4e4");
          }
          for (let k = 0; k < 2; k++) { const x = ((t / 1000 * (3 + k)) + k * 160) % (W + 40) - 20, y = 80 + k * 7 + Math.sin(t / 700 + k) * 0.8; g.drawImage(sail, Math.round(x), Math.round(y)); }
          const sw = (Math.sin(t / 900) + 1) / 2;                                           // the surf runs up the sand and back
          for (let x = 0; x < W; x += 2) { const y = 108 + Math.round(sw * 2 + Math.sin(x / 9 + t / 600)); P(x, y, "#f4fbff"); P(x + 1, y + (x % 4 ? 0 : 1), "#d8ecfa"); }
          g.drawImage(boat, 48, 73 + Math.round(Math.sin(t / 650)));                         // moored in clear water, above the jetty and left of the great house
          g.drawImage(objs, 0, 0);
          for (let x = 24; x < 96; x += 9) if (Math.sin(t / 400 + x) > 0) R(x - 1, 112, 4, 1, "#bfe3ff");
          // the market: Ina Mawar at her stall, shoppers drifting by
          g.drawImage(Farmer.sprite("mawar", "down", "idle", 0, ""), 256, 101);
          walker("walker_b", 214 + Math.sin(t / 3000) * 10, 145, Math.cos(t / 3000) > 0 ? "right" : "left", t);
          walker("walker_c", 282 + Math.sin(t / 2600 + 2) * 12, 144, Math.cos(t / 2600 + 2) > 0 ? "right" : "left", t);
          // the hombo batu: a boy runs, leaps the stone and lands, again and again
          const q = (t % 5200) / 5200, jx = 20 + q * 100, air = jx > 44 && jx < 80, jy = air ? 142 - Math.sin((jx - 44) / 36 * Math.PI) * 30 : 142;
          if (q < 0.95) { g.globalAlpha = 0.3; ell(jx, 142, 5, 1, "#2a1c10"); g.globalAlpha = 1; g.drawImage(Farmer.sprite("rozi", "right", air ? "idle" : "walk", air ? 0 : Math.floor(t / 90) % 4, ""), Math.round(jx - 16), Math.round(jy - 32)); }
          // the bus comes through on its round
          const bq = (t % 14000) / 14000, bx = W + 70 - bq * (W + 160);
          g.drawImage(bus, Math.round(bx), 132 + Math.round(Math.sin(t / 90) * 0.4));
          walker("walker_a", ((t / 1000 * 14) % (W + 40)) - 20, 160, "right", t);
          for (let k = 0; k < 3; k++) hen(150 + k * 12 + Math.sin(t / 1800 + k) * 4, 168 + (k % 2) * 2, t, k);
          g.drawImage(front, 0, 0);
          const sway = k => Math.round(Math.sin(t / 900 + k) * 1.5 + Math.sin(t / 330 + k) * 0.5);
          g.drawImage(crowns[0], 16 - crowns[0].width / 2 + sway(0), 62); g.drawImage(crowns[1], 298 - crowns[1].width / 2 + sway(2), 68);
          // Lina flies her kite over the sea
          const kx = 196 + Math.sin(t / 1100) * 10, ky = 30 + Math.cos(t / 800) * 5;
          for (let i = 0; i <= 20; i++) { const s = i / 20, x = 180 + (kx - 180) * s, y = 166 + (ky + 6 - 166) * s + Math.sin(s * Math.PI) * 10; if (i % 2 === 0) P(x, y, "#f1ecd8"); }
          poly([[kx, ky - 6], [kx + 5, ky], [kx, ky + 7], [kx - 5, ky]], "#e0402a"); poly([[kx, ky - 6], [kx + 5, ky], [kx, ky]], "#f2c14e"); line(kx, ky - 6, kx, ky + 7, "#5b3b26");
          for (let i = 0; i < 8; i++) P(kx + Math.sin(t / 200 + i) * 2, ky + 8 + i * 2, i % 2 ? "#5aa9e6" : "#f1ecd8");
          g.drawImage(Farmer.sprite("lina", "up", "idle", 0, ""), 164, 140);
          if (mode !== "night" && !rain) birds(t, 24, 3);
        });
        tint(o, mode, rain);
        paintOn(o, () => {
          if (mode === "night" || mode === "dusk" || rain) {
            for (const [x, y, w, h] of windows) { R(x, y, w, h, "#ffcf6a"); glow(x + w / 2, y + h / 2, Math.min(9, w / 2 + 4), "#ffd87a", 0.2); }
            R(120, 128, 6, 3, "#fff4c0"); glow(123, 130, 8, "#ffe9a0", 0.3);
            for (const x of [244, 272, 300]) { R(x - 1, 119, 2, 3, "#ffb84a"); glow(x, 121, 4, "#ffb84a", 0.35); }
            const a = t / 900;                                                       // the lighthouse sweeps the bay
            g.globalAlpha = mode === "night" ? 0.18 : 0.1; poly([[297, 48], [297 + Math.cos(a) * 160, 48 + Math.sin(a) * 20 - 10], [297 + Math.cos(a) * 160, 48 + Math.sin(a) * 20 + 10]], "#fff4c0"); g.globalAlpha = 1;
          }
          if (mode === "night") for (let y = 80; y < 108; y += 2) if (Math.sin(t / 300 + y) > 0) R(258 + Math.sin(y + t / 500) * 3, y, 6 - (y - 80) / 8, 1, "#e8e4c0");   // the moon on the water
        });
      },
    };
  }

  // ---------------------------------------------------------------- putting a scene on a canvas
  const built = {}, offscreen = canvas2(W, H);
  function render(cv, which, t, mode = modeNow(), rain = !!(window.S && S.weather && S.weather.rain)) {
    const sc = built[which] || (built[which] = which === "village" ? village() : farm());
    sc.draw(t, mode, rain, offscreen);
    paintOn(cv, () => {
      heavens(t, mode, sc.horizon, rain);
      if (which === "farm" && mode !== "night" && !rain) birds(t, 30);
      g.drawImage(offscreen, 0, 0);
      if (rain) rainfall(t);
    });
    return sc;
  }
  return {W, H, render, modeNow, kit: {poly, ell, line, heavens, birds, glow, palmCrown, trunk}, info: w => w === "village" ? {title: "LOTU VILLAGE", sub: "The market, the harbour and the stone-jumping tower"} : {title: "GH-1 FARM", sub: "Home: the greenhouse, the PLC and the fields"}};
})();
