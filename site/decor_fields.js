// Decorations: the fields: meadow and grove. Original pixel art drawn in code, registered with Decor (decor.js).
// Items, anchor rects, layers and palette hints: the art brief (decor/brief.md in the session scratchpad).
// Pattern:
//   Decor.add("decor:<id>", "under" | "over" | "light", (t, x0, y0, w, h, e) => { R(x0 + 12, y0 + 40, 6, 4, "#7a5530"); }, {solid: [[12, 40, 6, 4]]});
// x0, y0 = the place's frame (pens: PEN_RECT; greenhouses: 0, 0 with the house at 70, 42, 238 x 150). e = Decor.env() + extras.
"use strict";
(() => {
  const SH = "#0b1a10", WIND = e => Math.min(1, e.wind / 8);
  const shade = (x, y, w, h, a) => { g.globalAlpha = a; R(x, y, w, h, SH); g.globalAlpha = 1; };
  const dk = c => mix(c, "#1d232a", 0.35);                                  // soaked by the rain
  const treeAt = (i, x0, y0) => [x0 + 40 + (i % 3) * 110, y0 + 50 + Math.floor(i / 3) * 90];
  const swayOf = (x, t) => Math.round(Math.sin(t / 900 + x * 0.05) * Math.min(1, S.weather.wind / 8));   // as tree() in app.js sways

  // ======================================================================== MEADOW (pid "pasture")

  // ---- wildflower patches: clumps of yellow, purple and cream along the bottom lane, with bees by day
  const FLW = [], FCOL = ["#f2c14e", "#c58be0", "#f1ecd8"], FMID = ["#c8642a", "#f2c14e", "#f2a03a"];
  for (let i = 0; i < 7; i++) FLW.push([170 + i * 13 + Math.round((hash(i * 7.3 + 60) - 0.5) * 5), 156 + (i % 2) * 10 + Math.round((hash(i * 3.1 + 61) - 0.5) * 5)]);
  const FHEAD = [[-3, -4, 0], [1, -6, 0], [3, -3, 1], [-1, -2, 0]];         // head offsets in a clump; the last flag picks the accent colour
  const FVIS = {dry: [0, 1, 3, 4, 6], to_wet: [0, 1, 2, 3, 4, 6], to_dry: [0, 1, 2, 3, 4, 6], wet: [0, 1, 2, 3, 4, 5, 6]};
  const PALE = {}; for (const c of [...FCOL, ...FMID]) PALE[c] = mix(c, "#e8e0c8", 0.35);
  const BUD = {}; for (const c of FCOL) BUD[c] = mix(c, "#3e7a32", 0.35);
  Decor.add("decor:meadow_flowers", "under", (t, x0, y0, w, h, e) => {
    const vis = FVIS[e.season] || FVIS.wet, dry = e.season === "dry", lf = dry ? "#7a9a48" : "#4f9a3a", lf2 = dry ? "#5a7a38" : "#3e7a32";
    for (const i of vis) {
      const cx = x0 + FLW[i][0], cy = y0 + FLW[i][1], col = FCOL[i % 3], acc = FCOL[(i + 1) % 3];
      R(cx - 4, cy, 3, 1, lf); R(cx + 2, cy - 1, 3, 1, lf); R(cx - 1, cy + 1, 3, 1, lf2);       // leaves at the foot
      for (let k = 0; k < 4; k++) {
        const [ox, oy, a] = FHEAD[k], nod = Math.round(Math.sin(t / 650 + i * 1.9 + k) * Math.min(1.2, e.wind / 6));
        const hx = cx + ox + nod, hy = cy + oy, c = a ? acc : col;
        R(cx + ox, hy + 2, 1, -oy - 1, lf2);                                                      // the stem
        if (e.night) R(hx, hy, 1, 2, BUD[c]);                                                     // closed for the night
        else { const cc = dry ? PALE[c] : c; R(hx - 1, hy, 3, 1, cc); R(hx, hy - 1, 1, 3, cc); R(hx, hy, 1, 1, dry ? PALE[FMID[a ? (i + 1) % 3 : i % 3]] : FMID[a ? (i + 1) % 3 : i % 3]); }
      }
    }
    if (e.dl > 0.5 && !e.rain) for (let b = 0; b < (dry ? 2 : 3); b++) {                       // bees, flower to flower
      const ph = t / (5200 + b * 900) + b * 0.41, k = Math.floor(ph), q = ph - k, u = Math.min(1, q / 0.25), s = u * u * (3 - 2 * u);
      const A = FLW[vis[(k + b * 2) % vis.length]], B = FLW[vis[(k + b * 2 + 1) % vis.length]];
      const bx = x0 + A[0] + (B[0] - A[0]) * s + Math.sin(t / 170 + b) * 2, by = y0 + A[1] + (B[1] - A[1]) * s - 7 - Math.sin(u * Math.PI) * 6 + Math.cos(t / 130 + b) * 1.5;
      g.globalAlpha = 0.75; R(bx, by, 2, 1, "#f2c14e"); R(bx + 1, by, 1, 1, "#1d232a");
      g.globalAlpha = 0.5; R(bx, by - 1 - Math.floor(t / 50 + b) % 2, 2, 1, "#ffffff"); g.globalAlpha = 1;
    }
  });

  // ---- the lead ewe's bell: a brass bell on a red collar under her chin
  const BELL = {b: "#f2c14e", s: "#fff4c0", c: "#b5402f", k: "#8a6a20"}, BELL_DIM = {};
  for (const k in BELL) BELL_DIM[k] = mix(BELL[k], "#101830", 0.4);
  Decor.add("decor:meadow_bell", "over", (t, x0, y0, w, h, e) => {
    if (!e.pen || !e.pen.n) return;
    const a = Decor.herd("pasture")[0];
    if (!a) return;
    const lie = a.lie || 0, hd = a.head || 0, by = Math.round(-12 + lie * 5), hx = 13 + hd * 2, hy = Math.round((by - 3) * (1 - hd) - 4 * hd);
    const walk = a.act === "walk", sw = walk ? Math.round(Math.sin((a.ph || 0) * 2)) : 0, P = a.act === "sleep" ? BELL_DIM : BELL;
    const X = Math.round(a.x + a.dir * (hx - 4)), Y = Math.round(a.y + hy + 3);
    R(X - 1, Y - 4, 2, 4, P.c);                                                                  // the collar
    R(X - 1 + sw, Y, 3, 3, P.b); R(X - 1 + sw, Y, 1, 1, P.s); R(X + sw, Y + 3, 1, 1, P.k);        // the bell and its clapper
    if (walk && t % 1000 < 170) { g.globalAlpha = 0.75; R(X + 3, Y - 2, 3, 1, "#fff4c0"); R(X + 4, Y - 3, 1, 3, "#fff4c0"); g.globalAlpha = 1; }   // ting
  });

  // ---- a layang-layang on a stake in the top fence; it climbs with the wind and lies folded when calm or wet
  function kite(cx, cy, s, light, body, cross, tilt) {                       // a diamond kite, s = half its width; the bow sits high
    const top = s, bot = Math.round(s * 1.5);
    for (let r = -top; r <= bot; r++) {
      const hw = r < 0 ? Math.round(s * (top + r) / top) : Math.round(s * (bot - r) / bot), sk = Math.round(tilt * r / bot);
      R(cx - hw + sk, cy + r, hw, 1, light); R(cx + sk, cy + r, hw + 1, 1, body);
      R(cx + sk, cy + r, 1, 1, cross);                                                           // the spine
    }
    R(cx - s, cy, 2 * s + 1, 1, cross);                                                          // the bow
    R(cx - s - 1, cy, 1, 2, cross); R(cx + s + 1, cy, 1, 2, cross);                              // tassels
    return [cx + Math.round(tilt), cy + bot];                                                    // where the tail ties on
  }
  function tail(t, x, y, side, n, k) {
    for (let j = 1; j <= n; j++) {
      const px = x - side * j * 0.9 + Math.sin(t / 220 - j * 0.8 + k) * j * 0.3, py = y + j * 2 - 1;
      R(px, py, 1, 2, j % 2 ? "#f2c14e" : "#e0574b");
      if (j % 3 === 0) R(px - 1, py, 3, 1, "#f1ecd8");                       // a paper bow
    }
  }
  function string(sx, sy, kx, ky, sag) {
    const dx = kx - sx, dy = ky - sy, n = Math.max(8, Math.round(Math.hypot(dx, dy)));
    g.globalAlpha = 0.7;
    for (let k = 1; k < n; k++) { const p = k / n; R(sx + dx * p, sy + dy * p + sag * 4 * p * (1 - p), 1, 1, "#e8e0c8"); }
    g.globalAlpha = 1;
  }
  const KITE_WET = {l: dk("#f07a68"), b: dk("#e0574b"), c: dk("#f2c14e")};
  Decor.add("decor:meadow_kite", "over", (t, x0, y0, w, h, e) => {
    const sx = x0 + 152, sy = y0 + 3;
    R(sx - 1, y0 + 2, 2, 10, "#7a5530"); R(sx - 1, y0 + 2, 1, 10, "#a8865a"); R(sx - 2, y0 + 5, 4, 2, "#c9a36a");   // the stake and its reel
    if (e.wind < 2.5 || e.rain) {                                            // folded on the grass by the stake
      const P = e.rain ? KITE_WET : null, cx = x0 + 165, cy = y0 + 14;
      for (let c = -5; c <= 7; c++) { const hh = c < 0 ? Math.round(3 * (5 + c) / 5) : Math.round(3 * (7 - c) / 7); R(cx + c, cy - hh, 1, 2 * hh + 1, P ? (c < 0 ? P.l : P.b) : (c < 0 ? "#f07a68" : "#e0574b")); }
      R(cx - 5, cy, 13, 1, P ? P.c : "#f2c14e"); R(cx, cy - 3, 1, 7, P ? P.c : "#f2c14e");
      for (let j = 1; j < 6; j++) R(cx + 7 + j * 2, cy + Math.round(Math.sin(j * 1.3) * 2), 2, 1, j % 2 ? (P ? P.c : "#f2c14e") : (P ? P.b : "#e0574b"));
      g.globalAlpha = 0.7; R(sx + 1, y0 + 10, 6, 1, "#e8e0c8"); R(sx + 6, y0 + 11, 1, 2, "#e8e0c8"); g.globalAlpha = 1;
      return;
    }
    const lift = Math.min(1, (e.wind - 2) / 8), side = Math.cos(e.wind_dir * Math.PI / 180), gust = e.storm ? Math.sin(t / 130) * 2 : 0;
    const two = e.festival === "kites";
    const kx = Math.round(x0 + 156 + side * (12 + 30 * lift) + Math.sin(t / 900) * (1.5 + e.wind * 0.25) + gust), ky = Math.round(y0 + 2 - lift * 10 + Math.sin(t / 1300) * 1.5);
    if (two) {                                                               // Hari Ulayang: a second, smaller kite
      const k2x = Math.round(Math.max(x0 + 106, Math.min(x0 + 234, kx - 34 + Math.sin(t / 1100 + 2) * 3))), k2y = ky + 7 + Math.round(Math.sin(t / 1000 + 1));
      string(sx, sy, k2x, k2y, 4 - lift * 2);
      const [t2x, t2y] = kite(k2x, k2y, 4, "#7ab8f0", "#3a7ac8", "#f1ecd8", Math.sin(t / 700 + 1) * 1.5);
      tail(t, t2x, t2y, side, 6, 2);
    }
    string(sx, sy, kx, ky, 3 - lift * 2);
    const [tx, ty] = kite(kx, ky, 5, "#f07a68", "#e0574b", "#f2c14e", Math.sin(t / 800) * 1.5);
    tail(t, tx, ty, side, 8, 0);
  });

  // ---- a stargazing mat: pandan weave, a rolled pillow, a kettle; fireflies and now and then a shooting star at night
  let MAT = null;
  const matSprite = () => MAT || (MAT = paintOn(canvas2(30, 16), () => {
    R(0, 0, 30, 16, "#c9a36a");
    for (let j = 0; j < 16; j += 2) for (let i = (j % 4) ? 0 : 2; i < 30; i += 4) R(i, j, 2, 2, "#a8865a");
    R(0, 0, 30, 1, "#dcc078"); R(0, 15, 30, 1, "#8a6a3a");
    for (let j = 1; j < 15; j += 3) { R(0, j, 1, 1, "#8a6a3a"); R(29, j + 1, 1, 1, "#8a6a3a"); }
  }));
  Decor.add("decor:meadow_mat", "under", (t, x0, y0, w, h, e) => {
    const x = x0 + 180, y = y0 + 118;
    if (e.rain) {                                                            // rolled up and tied
      shade(x + 3, y + 3, 8, 14, 0.3);
      R(x + 1, y + 1, 7, 14, "#a8865a"); R(x + 1, y + 1, 2, 14, "#c9a36a"); R(x + 6, y + 1, 2, 14, "#8a6a3a");
      R(x + 2, y + 1, 5, 2, "#dcc078"); R(x + 4, y + 1, 1, 1, "#8a6a3a");
      R(x + 1, y + 5, 7, 1, "#8a3a5a"); R(x + 1, y + 11, 7, 1, "#8a3a5a");                        // two cords
      return;
    }
    shade(x + 2, y + 2, 30, 16, 0.25);
    g.drawImage(matSprite(), x, y);
    R(x + 2, y + 2, 5, 12, "#f1ecd8"); R(x + 2, y + 2, 5, 1, "#ffffff"); R(x + 6, y + 3, 1, 11, "#d8d0b8");   // the rolled pillow
    R(x + 2, y + 5, 5, 1, "#c8553d"); R(x + 2, y + 10, 5, 1, "#c8553d");
    R(x + 22, y + 6, 6, 5, "#3ab0a5"); R(x + 22, y + 6, 6, 1, "#7ad0c8"); R(x + 23, y + 5, 4, 1, "#2b8f86");   // the kettle
    R(x + 24, y + 4, 2, 1, "#1d232a"); R(x + 28, y + 7, 2, 1, "#3ab0a5"); R(x + 21, y + 7, 1, 3, "#2b8f86");
    R(x + 18, y + 10, 2, 3, "#bfe3ff"); R(x + 18, y + 10, 2, 1, "#f1ecd8");                       // a glass
  });
  Decor.add("decor:meadow_mat", "light", (t, x0, y0, w, h, e) => {
    if (!e.night || e.rain) return;
    const cx = x0 + 195, cy = y0 + 112;
    for (let f = 0; f < 8; f++) {                                            // fireflies gather over the mat
      if (Math.sin(t / 260 + f * 2.1) < -0.3) continue;
      e.glow(cx + Math.sin(t / 1100 + f * 1.7) * 17 + Math.sin(t / 430 + f) * 3, cy + Math.cos(t / 900 + f * 2.3) * 9 - (f % 3) * 3, 2, "#d8ff60", 0.5);
    }
    const ph = t % 17000;
    if (ph < 700) {                                                          // a shooting star over the meadow
      const q = ph / 700, hx = x0 + 70 + q * 130, hy = y0 + 18 + q * 22;
      for (let k = 0; k < 10; k++) e.glow(hx - k * 1.6, hy - k * 0.27, 0, "#fff4c0", (1 - k / 10) * 0.7 * (1 - q * 0.6));
      e.glow(hx, hy, 1, "#ffffff", 0.6 * (1 - q * 0.5));
    }
  });

  // ---- a ketapang (sea-almond): tiered canopy, a tyre swing; red leaves before the rains
  const KET = {};
  function ketCanopy(season) {                                               // cached per season: flat shelves of leaves, stacked, lit from the top-left
    if (KET[season]) return KET[season];
    const red = season === "to_dry", c = canvas2(64, 52), ox = 32;
    paintOn(c, () => {
      const tiers = [[33, 28, 8], [22, 22, 6], [13, 15, 5], [6, 8, 3]];
      tiers.forEach(([cy, rx, ry], ti) => {
        ell(ox + 1, cy + 2, rx + 1, ry + 1, "#1e3f20");                      // the shelf's shadow side
        ell(ox, cy, rx, ry, "#2f6e2c");
        const n = Math.max(3, Math.round(rx / 2.6));
        for (let k = 0; k < n; k++) {                                        // a scalloped front rim of leaf tips
          const a = Math.PI * (k + 0.5) / n, px = Math.round(ox - Math.cos(a) * rx * 0.9), py = Math.round(cy + Math.sin(a) * ry * 0.9);
          disc(px, py + 1, 2, "#1e3f20"); disc(px, py, 2, k < n / 2 ? "#3e8f3a" : "#2f6e2c");
        }
        ell(ox - 2, cy - 1, rx * 0.7, ry * 0.55, "#3e8f3a");                  // the lit top of the shelf
        ell(ox - Math.round(rx * 0.35), cy - Math.round(ry * 0.45), Math.max(2, rx * 0.25), 1.2, "#4fa84a");
        for (let k = 0; k < rx; k++) {                                       // flecks: light up top-left, dark underneath
          const a = hash(k + ti * 31) * 6.283, d = hash(k * 1.7 + ti) * 0.85, px = ox + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d;
          R(px, py, 1, 1, px - ox + (py - cy) * 2 < 0 ? "#7cc86a" : "#2f6e2c");
        }
        if (red) for (let k = 0; k < rx * 0.7; k++) {                       // leaves gone red and orange before the rains
          const a = Math.PI * hash(k * 2.3 + ti * 11), px = ox - Math.cos(a) * rx * (0.55 + 0.4 * hash(k + ti * 3)), py = cy + Math.sin(a) * ry * 0.8 - 1;
          R(px, py, k % 3 ? 2 : 1, k % 3 ? 1 : 2, k % 2 ? "#e8782a" : "#c8553d");
        }
      });
    });
    return (KET[season] = c);
  }
  Decor.add("decor:meadow_ketapang", "under", (t, x0, y0, w, h, e) => {
    if (e.dl > 0.05) {                                                       // the shade, darkest at noon, turning with the sun
      const sun = Math.max(0, Math.min(1, (e.m - 360) / 720)), noon = Math.sin(sun * Math.PI);
      g.globalAlpha = (0.12 + 0.18 * noon) * e.dl; ell(x0 + 272 + (sun - 0.5) * 16, y0 + 116, 25, 7, SH); g.globalAlpha = 1;
    }
    const tx = x0 + 266, wind = Math.min(2, 0.6 + e.wind / 6), sw = Math.sin(t / 1300) * wind;
    R(tx - 4, y0 + 134, 4, 3, "#7a5530"); R(tx + 8, y0 + 134, 4, 3, "#5a3e28"); R(tx - 7, y0 + 136, 3, 2, "#7a5530"); R(tx + 11, y0 + 136, 3, 2, "#5a3e28");   // buttress roots
    R(tx, y0 + 106, 8, 31, "#7a5530"); R(tx, y0 + 106, 2, 31, "#a8865a"); R(tx + 6, y0 + 106, 2, 31, "#5a3e28");             // the trunk
    for (let k = 0; k < 4; k++) R(tx + 2 + (k % 2) * 2, y0 + 112 + k * 6, 2, 1, "#5a3e28");
    R(tx - 14, y0 + 104, 15, 3, "#7a5530"); R(tx - 14, y0 + 104, 15, 1, "#a8865a");                                           // the swing branch
    const bx = Math.round(x0 + 258 + sw), by = y0 + 126;                                                                        // the tyre swing
    for (let j = 0; j < 18; j++) { const q = j / 18; R(x0 + 254 + (bx - 4 - (x0 + 254)) * q, y0 + 107 + j, 1, 1, "#c9a36a"); R(x0 + 262 + (bx + 4 - (x0 + 262)) * q, y0 + 107 + j, 1, 1, "#c9a36a"); }
    shade(bx - 5, by + 7, 11, 2, 0.25 * e.dl);
    ell(bx, by, 5, 4, "#2a2a30"); ell(bx, by, 2.4, 1.6, "#5e9446"); R(bx - 4, by - 3, 3, 1, "#4a4a58"); R(bx - 5, by - 1, 1, 2, "#4a4a58");
  });
  Decor.add("decor:meadow_ketapang", "over", (t, x0, y0, w, h, e) => {
    g.drawImage(ketCanopy(e.season), x0 + 238 + swayOf(x0 + 270, t), y0 + 68);
    if (e.season === "to_dry") for (let k = 0; k < 3; k++) {                 // a few red leaves drifting down
      const q = (t / 5200 + k / 3) % 1, lx = x0 + 250 + hash(k + 3) * 40 + Math.sin(q * 9 + k) * 4 + q * e.wind * 0.8, ly = y0 + 104 + q * 34;
      g.globalAlpha = Math.min(1, (1 - q) * 3); R(lx, ly, 2, 1, k % 2 ? "#e8782a" : "#c8553d"); g.globalAlpha = 1;
    }
  });

  // ======================================================================== GROVE (pid "orchard")

  // ---- mangoes for passers-by: a basket by the gate, and a little sign
  const MANGO = [[2, 3], [7, 3], [12, 3], [4, 1], [9, 1], [6, -1], [11, 0]];
  Decor.add("decor:grove_basket", "under", (t, x0, y0, w, h, e) => {
    const x = x0 + 124, y = y0 + 164, pen = e.pen || {};
    shade(x + 2, y + 11, 15, 3, 0.3);
    R(x - 13, y + 8, 2, 6, "#7a5530"); R(x - 22, y + 1, 20, 8, "#e8d9a8"); R(x - 22, y + 1, 20, 1, "#fff4d0");                // the sign
    text("AMBIL", x - 21, y + 7, "#8a2a22", 4);
    let n = pen.ready ? 7 : Math.min(6, Math.ceil((pen.stock || 0) / 2));
    const ph = (t + 7000) % 40000, day = e.dl > 0.4;
    if (day && ph < 5000 && n > 0) n--;                                      // someone took one
    R(x + 1, y + 4, 14, 2, "#7a5530");                                       // the inside of the far rim
    for (let k = 0; k < n; k++) {
      const [mx, my] = MANGO[k];
      R(x + mx, y + my, 3, 3, "#f2a03a"); R(x + mx, y + my, 1, 1, "#ffc26a"); R(x + mx + 2, y + my + 1, 1, 2, "#e0574b");
      if (k === n - 1) R(x + mx + 1, y + my - 1, 2, 1, "#4f9a3a");
    }
    R(x, y + 5, 16, 2, "#a8865a"); R(x + 1, y + 5, 14, 1, "#dcc078");        // the rim
    R(x + 1, y + 7, 14, 5, "#c9a36a"); R(x + 2, y + 12, 12, 1, "#a8865a");   // the woven body
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) R(x + 1 + i * 2 + (j % 2), y + 7 + j * 2, 1, 1, "#a8865a");
    if (day && ph < 900) { g.globalAlpha = 0.75; sparkle(t, x + 8, y + 1, 1); g.globalAlpha = 1; }
  });

  // ---- a log hive hung from the second tree; bees work the canopies by day
  Decor.add("decor:grove_hive", "over", (t, x0, y0, w, h, e) => {
    const pen = e.pen || {};
    if ((pen.n || 0) < 2) return;
    const s = swayOf(x0 + 150, t), sw = s + Math.round(Math.sin(t / 1100) * Math.min(1.5, e.wind / 6)), x = x0 + 166 + sw, y = y0 + 55;
    R(x0 + 170 + s, y0 + 48, 1, 4, "#c9a36a"); R(x + 4, y - 3, 1, 3, "#c9a36a");                                             // the rope
    shade(x + 3, y + 15, 8, 2, 0.25 * e.dl);
    R(x, y, 9, 12, "#7a5530"); R(x, y, 2, 12, "#a8865a"); R(x + 7, y, 2, 12, "#5a3e28");
    R(x + 3, y + 1, 1, 10, "#5a3e28"); R(x + 5, y + 2, 1, 8, "#5a3e28");                                                      // bark
    R(x + 1, y - 1, 7, 2, "#c9a36a"); R(x + 3, y - 1, 3, 1, "#a8865a");                                                       // the cut end
    R(x - 1, y + 4, 11, 1, "#c9a36a");                                                                                        // a rope band
    R(x + 3, y + 7, 2, 2, "#1d232a");                                                                                         // the way in
    if (e.night || e.rain || e.dl < 0.4) return;
    const nb = e.season === "dry" ? 8 : e.season === "wet" ? 4 : 6, hx = x + 4, hy = y + 8;
    g.globalAlpha = 0.75;
    for (let b = 0; b < nb; b++) {
      const q = (t / (3000 + b * 370) + b * 0.37) % 1, u = q < 0.5 ? q * 2 : 2 - q * 2;
      const [tx, ty] = treeAt((b * 2 + 1) % pen.n, x0, y0), cx = tx + Math.cos(b * 2.3) * 10, cy = ty + Math.sin(b * 2.3) * 8;
      const bx = hx + (cx - hx) * u + Math.sin(q * 18.8 + b) * 3, by = hy + (cy - hy) * u + Math.cos(q * 15.7 + b) * 2 - Math.sin(u * Math.PI) * 6;
      R(bx, by, 2, 1, "#f2c14e"); R(bx + 1, by, 1, 1, "#1d232a");
    }
    g.globalAlpha = 1;
  }, {});

  // ---- a sarong hammock from the fourth tree to a post
  const STRIPE = ["#3a7ac8", "#3a7ac8", "#e0574b", "#f1ecd8"], STRIPE_WET = STRIPE.map(dk), STRIPE_LO = STRIPE.map(c => mix(c, "#000000", 0.28)), STRIPE_LO_WET = STRIPE_LO.map(dk);
  Decor.add("decor:grove_hammock", "over", (t, x0, y0, w, h, e) => {
    const pen = e.pen || {}, tree = (pen.n || 0) >= 4, wet = e.rain;
    const ax = x0 + (tree ? 50 : 42), ay = y0 + 141, bx = x0 + 100, by = y0 + 141, xa = x0 + 58, xb = x0 + 92;
    if (!tree) { R(x0 + 40, y0 + 136, 3, 14, "#7a5530"); R(x0 + 40, y0 + 136, 1, 14, "#a8865a"); }
    R(bx - 1, y0 + 138, 3, 12, "#7a5530"); R(bx - 1, y0 + 138, 1, 12, "#a8865a"); R(bx - 2, y0 + 137, 5, 2, "#5a3e28");     // the post
    shade(xa + 2, y0 + 153, xb - xa - 2, 2, 0.25 * e.dl);
    const sag = wet ? 7 : 5, sway = Math.sin(t / 1500) * Math.min(2, 0.5 + e.wind / 6), yAt = u => y0 + 143 + u * 2 + sag * 4 * u * (1 - u) + sway * 4 * u * (1 - u);
    const ya = yAt(0), yb = yAt(1);
    for (let k = 0; k <= 8; k++) { const q = k / 8; R(ax + (xa - ax) * q, ay + (ya - ay) * q, 1, 1, "#c9a36a"); R(xb + (bx - xb) * q, yb + (by - yb) * q, 1, 1, "#c9a36a"); }   // ropes
    const S1 = wet ? STRIPE_WET : STRIPE, S2 = wet ? STRIPE_LO_WET : STRIPE_LO;
    for (let c = xa; c <= xb; c++) {
      const u = (c - xa) / (xb - xa), th = 2 + Math.round(4 * Math.sin(u * Math.PI)), y = Math.round(yAt(u)) - Math.floor(th / 2), band = Math.floor((c - xa) / 3) % 4;
      R(c, y, 1, th, S1[band]); R(c, y + th - 1, 1, 1, S2[band]);
    }
    const ym = Math.round(yAt(0.5));
    if (!wet && e.dl > 0.4) { disc(x0 + 75, ym - 1, 3, "#dcc078"); R(x0 + 74, ym - 3, 3, 2, "#c8a860"); R(x0 + 74, ym - 2, 3, 1, "#8a3a5a"); R(x0 + 73, ym - 2, 1, 1, "#f1ecd8"); }   // a straw hat
    if (wet) { g.globalAlpha = 0.75; for (let k = 0; k < 3; k++) { const q = (t / 600 + k / 3) % 1; R(x0 + 66 + k * 9, ym + 3 + q * 7, 1, 2, "#bfe3ff"); } g.globalAlpha = 1; }
  }, {solid: [[98, 142, 4, 6]]});

  // ---- an owl box on a pole; a barn owl peeks by day and hunts over the grove at night
  const owlHome = (e, t) => !e.night || e.rain || Math.floor(t / 25000) % 4 === 0;     // at night she rests now and then
  function owlFace(x, y, open, blink) {
    R(x - 2, y - 2, 5, 4, "#e8d8b0"); R(x - 2, y - 2, 5, 1, "#c8a060"); R(x, y + 1, 1, 1, "#c8a060");
    if (open && !blink) { R(x - 1, y - 1, 1, 1, "#1d232a"); R(x + 1, y - 1, 1, 1, "#1d232a"); }
    else { R(x - 1, y - 1, 1, 1, "#8a6a3a"); R(x + 1, y - 1, 1, 1, "#8a6a3a"); }
  }
  Decor.add("decor:grove_owl", "under", (t, x0, y0, w, h, e) => {
    const x = x0 + 206, y = y0 + 84;
    shade(x - 3, y + 36, 9, 2, 0.3);
    R(x - 1, y + 12, 2, 26, "#7a5530"); R(x - 1, y + 12, 1, 26, "#a8865a");                                                   // the pole
    R(x - 5, y + 2, 10, 12, "#a8865a"); R(x - 5, y + 2, 1, 12, "#c9a36a"); R(x + 4, y + 2, 1, 12, "#8a6a3a"); R(x - 5, y + 9, 10, 1, "#8a6a3a");
    R(x - 6, y, 12, 3, "#7a5530"); R(x - 6, y, 12, 1, "#a8865a");                                                             // the roof
    R(x - 1, y + 4, 3, 5, "#1d232a"); R(x - 2, y + 5, 5, 3, "#1d232a"); R(x - 1, y + 10, 3, 1, "#5a3e28");                                                          // the hole and the perch
    const dusk = !e.night && e.dl < 0.75 && e.m > 15 * 60, home = owlHome(e, t);
    if (e.night && home) owlFace(x, y + 6, true, ((t + 400) % 3800) < 140);
    else if (dusk) owlFace(x, y + 6, true, ((t + 400) % 3800) < 140);
    else if (!e.night && t % 14000 < 3800) owlFace(x, y + 6, (t % 14000) > 2600 && (t % 14000) < 3000, false);   // sleepy, one look round
  });
  Decor.add("decor:grove_owl", "over", (t, x0, y0, w, h, e) => {
    if (!e.night || owlHome(e, t)) return;
    const a = t / 7000, cx = Math.round(x0 + 152 + Math.cos(a) * 96), cy = Math.round(y0 + 94 + Math.sin(a) * 46 + Math.sin(a * 3) * 6);
    const flap = (t % 3000) < 900 ? Math.floor(t / 220) % 2 : 0;
    if (flap) { R(cx - 7, cy - 3, 6, 2, "#c8a060"); R(cx + 2, cy - 3, 6, 2, "#c8a060"); R(cx - 7, cy - 3, 2, 1, "#e8d8b0"); R(cx + 6, cy - 3, 2, 1, "#e8d8b0"); }
    else { R(cx - 9, cy - 1, 8, 2, "#c8a060"); R(cx + 2, cy - 1, 8, 2, "#c8a060"); R(cx - 9, cy, 3, 1, "#e8d8b0"); R(cx + 7, cy, 3, 1, "#e8d8b0"); }
    R(cx - 1, cy - 2, 3, 6, "#c8a060"); R(cx - 1, cy + 3, 3, 1, "#e8d8b0");                                                  // the body and tail
    R(cx - 1, cy - 4, 3, 2, "#e8d8b0");                                                                                       // the pale head
  });
  Decor.add("decor:grove_owl", "light", (t, x0, y0, w, h, e) => {
    const dusk = !e.night && e.m > 15 * 60;
    if (!(dusk || (e.night && owlHome(e, t))) || ((t + 400) % 3800) < 140) return;
    const x = x0 + 206, y = y0 + 89;
    e.glow(x - 1, y, 0, "#fff4c0", 0.6); e.glow(x + 1, y, 0, "#fff4c0", 0.6); e.glow(x, y, 3, "#ffe27a", 0.1);
  });

  // ---- a lantern in every tree, lit after dark; Kawöla pouches beside them on Malam Sinaru
  const LXY = [0, 0, 0];
  function lanternAt(i, t, x0, y0) {
    const [tx, ty] = treeAt(i, x0, y0), sw = swayOf(tx, t), ps = Math.round(Math.sin(t / 700 + i * 1.3) * Math.min(1.5, S.weather.wind / 7));
    LXY[0] = tx + 8 + sw + ps; LXY[1] = ty; LXY[2] = tx + 11 + sw;
    return LXY;
  }
  Decor.add("decor:grove_lanterns", "over", (t, x0, y0, w, h, e) => {
    const n = Math.min(6, (e.pen && e.pen.n) || 0), lit = e.night;
    for (let i = 0; i < n; i++) {
      const [lx, ly, hx] = lanternAt(i, t, x0, y0);
      R(hx, ly - 2, 1, 2, "#3a2a20"); R(lx + 2, ly - 1, 2, 1, "#3a2a20");
      R(lx, ly, 6, 1, "#5a3e28"); R(lx, ly + 8, 6, 1, "#5a3e28");                                                            // caps
      R(lx, ly + 1, 6, 7, lit ? "#ffe27a" : "#f1ecd8"); R(lx, ly + 1, 1, 7, lit ? "#fff4c0" : "#ffffff"); R(lx + 5, ly + 1, 1, 7, lit ? "#f2a03a" : "#d8d0b8");
      R(lx + 2, ly + 1, 1, 7, lit ? "#f2c14e" : "#e0d8c0");                                                                   // a rib
      if (lit) R(lx + 2, ly + 3, 2, 3, "#fff4c0");
      R(lx + 2, ly + 9, 2, 2, "#e0574b");                                                                                     // the tassel
      if (e.lampNight) { R(lx + 8, ly, 1, 2, "#3a2a20"); R(lx + 7, ly + 2, 3, 4, "#c9a36a"); R(lx + 8, ly + 3, 1, 2, "#a8865a"); }   // a Kawöla pouch
    }
  });
  Decor.add("decor:grove_lanterns", "light", (t, x0, y0, w, h, e) => {
    if (!e.night) return;
    const n = Math.min(6, (e.pen && e.pen.n) || 0);
    for (let i = 0; i < n; i++) {
      const [lx, ly] = lanternAt(i, t, x0, y0);
      e.glow(lx + 3, ly + 4, 10, "#ffcf6a", 0.28 * (0.88 + 0.12 * hash(Math.floor(t / 110) + i * 7)));
    }
  });

  // ---- a watch hut on stilts in the top lane: thatch, a mat, a kettle on a clay stove, a pelita at night
  Decor.add("decor:grove_hut", "over", (t, x0, y0, w, h, e) => {
    const x = x0 + 64, y = y0 + 5;                                          // a little below the top fence, so the roof clears its rail
    shade(x + 4, y + 27, 62, 6, 0.3);
    R(x + 2, y + 21, 3, 11, "#5a3e28"); R(x + 2, y + 21, 1, 11, "#7a5530"); R(x + 59, y + 21, 3, 11, "#5a3e28"); R(x + 59, y + 21, 1, 11, "#7a5530");   // stilts
    R(x + 36, y + 22, 1, 10, "#c8b060"); R(x + 41, y + 22, 1, 10, "#c8b060");                                                 // a bamboo ladder
    for (let k = y + 24; k < y + 32; k += 3) R(x + 37, k, 4, 1, "#8a7a3a");
    R(x, y + 14, 64, 7, "#b08a5a"); for (let k = 5; k < 64; k += 6) R(x + k, y + 14, 1, 6, "#8a6a3a");                       // the floor
    R(x, y + 20, 64, 2, "#7a5530");
    R(x + 2, y + 11, 60, 3, e.night ? "#5a3a1e" : "#3a2418");                                                                 // the shade under the eaves
    R(x + 3, y + 11, 2, 4, "#5a3e28"); R(x + 59, y + 11, 2, 4, "#5a3e28");                                                    // corner posts
    R(x + 10, y + 15, 22, 5, "#c9a36a"); for (let k = 0; k < 11; k++) R(x + 10 + k * 2, y + 15 + (k % 2) * 2, 1, 1, "#a8865a");   // the mat
    const cook = e.m >= 17 * 60 && e.m < 19 * 60;
    R(x + 48, y + 15, 7, 5, "#a8663a"); R(x + 48, y + 15, 7, 1, "#c8885a"); R(x + 50, y + 18, 3, 2, cook ? "#f2a03a" : "#3a2418");   // a clay stove
    R(x + 40, y + 16, 5, 4, "#3a3438"); R(x + 41, y + 15, 3, 1, "#5a5258"); R(x + 45, y + 17, 2, 1, "#3a3438");               // the kettle
    R(x + 26, y + 17, 3, 2, "#5d6672"); R(x + 27, y + 15, 1, 2, e.night ? "#fff4c0" : "#9aa5af");                             // the pelita
    thatch(x - 1, y, 66, 10);                                                                                                 // the roof, overhanging
    R(x - 1, y, 66, 1, "#dcc078");
    if (cook) for (let k = 0; k < 4; k++) {                                                                                   // supper smoke
      const q = (t / 2400 + k / 4) % 1;
      g.globalAlpha = 0.35 * (1 - q); disc(x + 51 + Math.sin(q * 6 + k) * 2 + q * e.wind * 0.6, y + 11 - q * 20, 1 + Math.round(q * 2), "#c8c8c0"); g.globalAlpha = 1;
    }
    if (e.rain) { g.globalAlpha = 0.75; for (let k = 0; k < 6; k++) { const q = (t / 500 + hash(k)) % 1; R(x + 2 + k * 12, y + 12 + q * 14, 1, 2, "#bfe3ff"); } g.globalAlpha = 1; }   // the fringe drips
  }, {solid: [[66, 25, 4, 10], [122, 25, 4, 10]]});
  Decor.add("decor:grove_hut", "light", (t, x0, y0, w, h, e) => {
    if (!e.night) return;
    e.glow(x0 + 91, y0 + 21, 12, "#ffd88a", 0.3 * (0.9 + 0.1 * hash(Math.floor(t / 130))));
  });
})();
