// Decorations: the water: pond and greenhouses. Original pixel art drawn in code, registered with Decor (decor.js).
// Items, anchor rects, layers and palette hints: the art brief (decor/brief.md in the session scratchpad).
// Pattern:
//   Decor.add("decor:<id>", "under" | "over" | "light", (t, x0, y0, w, h, e) => { R(x0 + 12, y0 + 40, 6, 4, "#7a5530"); }, {solid: [[12, 40, 6, 4]]});
// x0, y0 = the place's frame (pens: PEN_RECT; greenhouses: 0, 0 with the house at 70, 42, 238 x 150). e = Decor.env() + extras.
"use strict";
(() => {                                // wrapped, so these names never meet the other artists' files
  const SH = "#0b1a10", BAMBOO = "#c8b060", NODE = "#8a7a3a", FOAM = "#d8f0ff";
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const ring = (x, y, r, a, c = FOAM, n = 14) => {      // a ripple ring on the water, as the fish make them
    g.globalAlpha = a;
    for (let k = 0; k < n; k++) { const q = k / n * 6.2832; R(x + Math.cos(q) * r, y + Math.sin(q) * r * 0.6, 1, 1, c); }
    g.globalAlpha = 1;
  };

  // ============================================================== the pond (frame 8, 10, 304, 188; water at 16, 22, 272 x 146)

  // ---- lotus patch: pads in the top-left shallows, three flowers that open with the sun, a frog that hops pad to pad.
  // Drawn in "over" (like the game's own lily pads, after the fish) so the fish swim under the pads, not across them.
  const PADS = [[34, 40, 5], [46, 33, 4], [59, 45, 7], [72, 35, 5], [38, 52, 4], [70, 52, 5], [81, 44, 3], [51, 54, 3]];
  const LOTUS = [[45, 31], [73, 33], [37, 50]], FROG_PADS = [2, 0, 5, 3], PP = {x: 0, y: 0};
  const padAt = (k, t, x0, y0) => { const p = PADS[k]; PP.x = x0 + p[0] + Math.round(Math.sin(t / 4200 + k)); PP.y = y0 + p[1] + Math.round(Math.cos(t / 5300 + k * 2) * 0.6); return PP; };
  function lotusFlower(x, y, o) {
    g.globalAlpha = 0.22; R(x - 1, y + 2, 5, 2, SH); g.globalAlpha = 1;
    if (o > 0.66) {                                   // open: pink petals round a gold heart
      R(x - 2, y - 1, 5, 3, "#ff9fb0"); R(x - 1, y - 2, 3, 5, "#ff9fb0");
      R(x - 1, y - 1, 2, 2, "#ffd0dc"); R(x + 2, y, 1, 2, "#e88fb0"); R(x, y + 2, 2, 1, "#e88fb0");
      R(x, y, 1, 1, "#f2c14e");
    } else if (o > 0.25) {                            // half open: a tulip of petals
      R(x - 1, y - 2, 3, 4, "#ff9fb0"); R(x - 1, y - 2, 1, 3, "#ffd0dc"); R(x + 1, y, 1, 2, "#e88fb0"); R(x, y - 1, 1, 1, "#f2c14e");
    } else {                                          // closed for the night: a pointed bud
      R(x, y - 2, 2, 4, "#e88fb0"); R(x, y - 2, 1, 3, "#ff9fb0"); R(x, y - 3, 1, 1, "#ffd0dc");
    }
  }
  function frog(x, y, jump) {
    if (!jump) R(x, y + 1, 6, 4, "#1e3f20");                                               // its shade on the pad
    if (jump) { R(x + 1, y + 4, 1, 3, "#5a8a2a"); R(x + 3, y + 4, 1, 3, "#5a8a2a"); }      // legs stretched behind
    else { R(x - 2, y + 2, 2, 3, "#5a8a2a"); R(x + 5, y + 2, 2, 3, "#5a8a2a"); }         // folded at the sides
    R(x, y, 5, 4, "#a8d84a"); R(x, y - 1, 2, 1, "#a8d84a"); R(x + 3, y - 1, 2, 1, "#a8d84a");
    R(x, y - 1, 1, 1, "#f2c14e"); R(x + 4, y - 1, 1, 1, "#f2c14e"); R(x, y, 1, 1, "#14141a"); R(x + 4, y, 1, 1, "#14141a");
    R(x + 2, y + 1, 1, 2, "#e0f08a"); R(x + 1, y + 3, 3, 1, "#6a9a3a");
  }
  Decor.add("decor:pond_lotus", "over", (t, x0, y0, w, h, e) => {
    for (let k = 0; k < PADS.length; k++) {
      const p = padAt(k, t, x0, y0), r = PADS[k][2];
      disc(p.x, p.y, r, "#2f6e2c"); disc(p.x, p.y, r - 1, "#3e8a3a"); disc(p.x - 1, p.y - 1, Math.max(1, r - 2), "#4fa84a");
      R(p.x, p.y - r, 1, r, "#2f6e2c"); R(p.x + 1, p.y - r, 1, Math.max(1, r - 2), "#3d84c4");   // the notch, cut to the water
      R(p.x - r + 2, p.y - 1, 2, 1, "#7cc86a");
    }
    const o = clamp01((e.dl - 0.25) / 0.5) * (e.rain ? 0.6 : 1);
    for (let k = 0; k < LOTUS.length; k++) lotusFlower(x0 + LOTUS[k][0], y0 + LOTUS[k][1] + Math.round(Math.sin(t / 1800 + k * 2) * 0.5), o);
    const cyc = 20000, i = Math.floor(t / cyc), ph = t % cyc, N = FROG_PADS.length;   // the frog: sits, then hops to the next pad
    const a = padAt(FROG_PADS[i % N], t, x0, y0), ax = a.x, ay = a.y;
    const b = padAt(FROG_PADS[(i + 1) % N], t, x0, y0), bx = b.x, by = b.y;
    if (ph > cyc - 600) {
      const u = (ph - (cyc - 600)) / 600, fx = ax + (bx - ax) * u, fy = ay + (by - ay) * u, lift = Math.sin(u * Math.PI) * 7;
      g.globalAlpha = 0.25; R(fx - 2, fy + 2, 5, 2, SH); g.globalAlpha = 1;
      frog(fx - 2, fy - 2 - lift, true);
    } else {
      frog(ax - 2, ay - 2, false);
      if (ph < 1400) { const q = ph / 1400; ring(ax, ay + 1, 3 + q * 8, 0.7 * (1 - q)); }    // the splash of landing
    }
  });

  // ---- bamboo spout: a split pipe on crossed stakes on the left bank, pouring into the pond at (20, 72)
  Decor.add("decor:pond_spout", "over", (t, x0, y0, w, h, e) => {
    const X = x0, Y = y0 + 56, wet = e.rain;
    g.globalAlpha = 0.25; R(X + 1, Y + 20, 13, 2, SH); g.globalAlpha = 1;
    for (let j = 0; j < 13; j++) { R(X + 10 - j * 0.62, Y + 20 - j, 2, 1, "#7a5530"); R(X + 2 + j * 0.62, Y + 20 - j, 2, 1, j > 9 ? "#c9a36a" : "#a8865a"); }   // crossed stakes
    for (let i = 0; i <= 18; i++) {                   // the split bamboo, tilted down to the pond, water in its channel
      const py = Y + 5 + Math.round(i * 3 / 18);
      R(X + i, py, 1, 3, i === 5 || i === 12 ? NODE : BAMBOO);
      R(X + i, py + 1, 1, 1, i === 5 || i === 12 ? NODE : "#7fc0ee");
    }
    R(X, Y + 5, 18, 1, "#dcc078");
    g.globalAlpha = 0.75;
    for (let k = 0; k < 3; k++) { const i = (t / 70 + k * 6) % 18; R(X + i, Y + 6 + Math.round(i * 3 / 18), 1, 1, "#ffffff"); }
    const sw = wet ? 2 : 1;                           // the stream, doubled in the rain
    R(X + 19, Y + 9, sw, 2, "#bfe3ff"); R(X + 19 + (wet ? 1 : 0), Y + 11, sw, 5, "#bfe3ff");
    for (let k = 0; k < 2 + sw; k++) R(X + 19 + (k % sw), Y + 9 + ((t / 45 + k * 2.3) % 7), 1, 1, "#ffffff");
    g.globalAlpha = 1;
    for (let k = 0; k < (wet ? 3 : 2); k++) { const q = (t / 900 + k / (wet ? 3 : 2)) % 1; ring(X + 20, Y + 17, 1.5 + q * (wet ? 7 : 5), 0.65 * (1 - q)); }
    g.globalAlpha = 0.7;
    for (let k = 0; k < (wet ? 6 : 3); k++) R(X + 17 + hash(k + Math.floor(t / 140)) * 7, Y + 15 + hash(k + 5 + Math.floor(t / 140)) * 3, 1, 1, FOAM);
    g.globalAlpha = 1;
  });

  // ---- Folowi bench: a plank bench on the top bank, a tray with water and coffee for whoever sits down
  Decor.add("decor:pond_bench", "under", (t, x0, y0, w, h, e) => {
    const X = x0 + 40, Y = y0, wet = e.rain, wood = wet ? "#8a6a48" : "#b08a5a", dark = wet ? "#5a4430" : "#8a6a3a";
    g.globalAlpha = 0.25; R(X + 2, Y + 13, 38, 2, SH); g.globalAlpha = 1;
    R(X + 2, Y + 1, 3, 12, "#5a3e28"); R(X + 35, Y + 1, 3, 12, "#5a3e28");          // back posts down to the legs
    R(X, Y + 1, 40, 3, dark); R(X, Y + 1, 40, 1, wood);                              // backrest
    R(X, Y + 5, 40, 5, wood); R(X, Y + 7, 40, 1, dark); R(X, Y + 5, 40, 1, mix(wood, "#ffffff", 0.18));   // seat planks
    R(X, Y + 10, 40, 1, "#7a5530");
    R(X + 3, Y + 11, 2, 3, "#5a3e28"); R(X + 35, Y + 11, 2, 3, "#5a3e28");
    if (wet) { g.globalAlpha = 0.35; R(X + 4, Y + 6, 10, 1, "#bfe3ff"); R(X + 22, Y + 8, 8, 1, "#bfe3ff"); g.globalAlpha = 1; return; }
    R(X + 23, Y + 6, 13, 4, "#a8865a"); R(X + 23, Y + 9, 13, 1, "#7a5530");          // the tray
    R(X + 25, Y + 3, 3, 5, "#bfe3ff"); R(X + 25, Y + 5, 3, 3, "#7fc0ee"); R(X + 25, Y + 3, 1, 4, "#ffffff");   // a glass of water
    R(X + 30, Y + 4, 4, 4, "#f1ecd8"); R(X + 31, Y + 4, 2, 1, "#5a3e28"); R(X + 34, Y + 5, 1, 2, "#f1ecd8");  // a cup of coffee
    if (e.dl > 0.3) {                                 // steam curls up from the coffee
      for (let k = 0; k < 2; k++) {
        const q = (t / 1700 + k / 2) % 1;
        g.globalAlpha = 0.4 * (1 - q); R(X + 31 + Math.sin(q * 6 + k * 3) * 1.5, Y + 2 - q * 8, 1, 2, "#f8f2e0");
      }
      g.globalAlpha = 1;
    }
  }, {solid: [[40, 6, 40, 8]]});

  // ---- egret perch: a bamboo stake in the shallows; an egret in the morning and late afternoon, a dragonfly the rest of the day
  const NECK_IDLE = [[3, -11], [4, -12], [4, -13], [3, -14], [3, -15], [4, -16]];
  Decor.add("decor:pond_egret", "over", (t, x0, y0, w, h, e) => {
    const S0 = x0 + 252, yT = y0 + 128, yB = y0 + 146, m = e.m;
    ring(S0, yB, 3 + Math.sin(t / 700), 0.35);
    g.globalAlpha = 0.2; R(S0, yB - 1, 5, 2, SH); g.globalAlpha = 1;
    R(S0 - 1, yT, 2, yB - yT, BAMBOO); R(S0 - 1, yT, 1, yB - yT, "#dcc078");
    R(S0 - 1, yT, 2, 1, NODE); R(S0 - 1, yT + 6, 2, 1, NODE); R(S0 - 1, yT + 12, 2, 1, NODE);
    if (e.rain) return;
    const bird = (m >= 360 && m < 600) || (m >= 960 && m < 1080);
    if (bird) {
      const W = "#f8f2e0", SHD = "#d8d0c0", cyc = t % 12000;
      g.globalAlpha = 0.2; ell(S0 + 3, yB + 2, 6, 1.4, SH); g.globalAlpha = 1;
      R(S0, yT - 6, 1, 6, "#3a2a20");                                   // on one leg
      R(S0 - 6, yT - 8, 3, 2, "#e8e0d0");                               // tail plumes
      ell(S0, yT - 9, 4.5, 2.5, W); R(S0 - 3, yT - 7, 7, 1, SHD); R(S0 - 2, yT - 11, 4, 1, "#ffffff"); R(S0 - 3, yT - 9, 5, 1, "#e8e0d0");
      if (cyc < 1500) {                                                 // preening: the head buried in the back
        const nib = Math.floor(t / 180) % 2;
        R(S0 + 3, yT - 11, 1, 1, W); R(S0 + 2, yT - 12, 1, 1, W); R(S0, yT - 13, 3, 2, W);
        R(S0 - 2 + nib, yT - 11, 2, 1, "#f2c14e");
      } else if (cyc > 6000 && cyc < 6900) {                            // a stab at a fish
        for (let j = 0; j < 7; j++) R(S0 + 3 + j, yT - 10 + j * 1.2, 1, 2, W);
        R(S0 + 9, yT - 2, 3, 2, W); R(S0 + 10, yT - 2, 1, 1, "#14141a"); R(S0 + 11, yT, 1, 3, "#f2c14e");
      } else {                                                          // standing tall, the head bobbing now and then
        const bob = Math.floor(t / 3200) % 3 === 0 ? 1 : 0;
        for (const [dx, dy] of NECK_IDLE) R(S0 + dx, yT + dy + (dy < -13 ? bob : 0), 1, 1, W);
        R(S0 + 4, yT - 18 + bob, 3, 2, W); R(S0 + 5, yT - 18 + bob, 1, 1, "#14141a"); R(S0 + 7, yT - 17 + bob, 3, 1, "#f2c14e");
      }
      if (cyc > 6800 && cyc < 8200) { const q = (cyc - 6800) / 1400; ring(S0 + 11, yT + 4, 2 + q * 8, 0.7 * (1 - q)); }
    } else if (e.dl > 0.3) {                                            // a red dragonfly rests on the empty stake
      const flick = Math.floor(t / 90) % 2 && t % 3000 < 400 ? 1 : 0;
      R(S0 - 5, yT - 1, 7, 1, "#e0574b"); R(S0 + 2, yT - 2, 2, 2, "#b5402f"); R(S0 - 5, yT - 1, 2, 1, "#8a2a22");   // a red darter
      g.globalAlpha = 0.7;
      R(S0 - 2, yT - 3 - flick, 2, 2, "#e8f4ff"); R(S0, yT - 3 - flick, 2, 2, "#e8f4ff");
      R(S0 - 2, yT + 1 + flick, 2, 2, "#e8f4ff"); R(S0, yT + 1 + flick, 2, 2, "#e8f4ff");
      g.globalAlpha = 1;
    }
  });

  // ---- floating lamps: coconut-shell lamps on slow loops (never through the jetty and hut column); twelve on Malam Sinaru
  const LAMPS = [[60, 72, 22, 9, 1, 0], [122, 112, 26, 11, -0.8, 1.3], [150, 50, 22, 8, 0.7, 2.5], [262, 84, 12, 22, -0.9, 0.7], [95, 146, 24, 7, 0.6, 4],
    [40, 104, 10, 14, 0.9, 1], [160, 140, 12, 9, -0.7, 2], [268, 40, 10, 5, 0.8, 3], [128, 82, 30, 9, -0.6, 5], [205, 62, 12, 10, 0.9, 0.4],
    [112, 34, 14, 5, -0.8, 2.2], [214, 98, 10, 7, 0.7, 3.3]];
  const LP = {x: 0, y: 0};
  const lampAt = (k, t, x0, y0) => { const L = LAMPS[k], a = t / 9000 * L[4] + L[5];
    LP.x = Math.round(x0 + L[0] + Math.cos(a) * L[2]); LP.y = Math.round(y0 + L[1] + Math.sin(a) * L[3] + Math.sin(t / 700 + k) * 0.5); return LP; };
  const lampsLit = e => e.night || e.lampNight && e.dl < 0.6;
  Decor.add("decor:pond_lamps", "over", (t, x0, y0, w, h, e) => {
    const n = e.lampNight ? LAMPS.length : 5, lit = lampsLit(e);
    for (let k = 0; k < n; k++) {
      const p = lampAt(k, t, x0, y0), x = p.x, y = p.y, fl = hash(k + Math.floor(t / 110)) > 0.5 ? 1 : 0;
      g.globalAlpha = 0.25; ell(x + 1, y + 2, 4, 1.4, SH); g.globalAlpha = 1;
      if (lit) { g.globalAlpha = 0.35; R(x, y + 3, 1, 5 + fl, "#ffe27a"); R(x - 1, y + 4, 3, 1, "#ffe27a"); R(x - 1, y + 7, 3, 1, "#ffcf6a"); g.globalAlpha = 1; }   // its streak on the water
      R(x - 3, y + 1, 7, 1, "#7a5530"); R(x - 2, y + 2, 5, 1, "#5a3e28");             // the half shell
      R(x - 2, y - 1, 5, 1, "#f1ecd8"); R(x - 3, y, 7, 1, "#f1ecd8");                  // its white flesh rim
      R(x - 2, y, 5, 1, lit ? "#e8a040" : "#6b4a20");                                  // the oil
      if (lit) { R(x, y - 3 - fl, 1, 2 + fl, "#ffe27a"); R(x, y - 1, 1, 1, "#fff4c0"); R(x - 1, y - 2, 1, 1, "#f2a03a"); }
      else R(x, y - 1, 1, 1, "#3a2418");              // the wick, unlit by day
    }
  });
  Decor.add("decor:pond_lamps", "light", (t, x0, y0, w, h, e) => {
    if (!lampsLit(e)) return;
    const n = e.lampNight ? LAMPS.length : 5;
    for (let k = 0; k < n; k++) { const p = lampAt(k, t, x0, y0); e.glow(p.x, p.y - 2, 7 + (hash(k + Math.floor(t / 110)) > 0.5 ? 1 : 0), "#ffcf6a", 0.3 + 0.06 * Math.sin(t / 230 + k)); }
  });

  // ---- bamboo water wheel: a kincir on two posts at the top-right bank; it turns, lifts water, and churns foam where it dips
  let WHEEL = null;
  function wheelFrames() {                // 8 frames of the turning wheel, drawn once (the spokes repeat every 45 degrees)
    if (WHEEL) return WHEEL;
    WHEEL = [];
    for (let f = 0; f < 8; f++) WHEEL.push(paintOn(canvas2(34, 34), () => {
      const c = 17, off = f / 8 * Math.PI / 4;
      for (let s = 0; s < 8; s++) {
        const a = off + s * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
        for (let r = 3; r < 12; r += 1) R(c + ca * r - 0.5, c + sa * r - 0.5, 2, 2, "#a8865a");
      }
      for (let y = -14; y < 14; y++) for (let x = -14; x < 14; x++) {     // the rim, lit from the top-left
        const d = Math.hypot(x + 0.5, y + 0.5);
        if (d >= 11 && d < 13.4) R(c + x, c + y, 1, 1, x + y < -6 ? "#a8865a" : x + y > 6 ? "#5a3e28" : "#7a5530");
      }
      for (let s = 0; s < 8; s++) {                                        // bamboo scoops on the rim
        const a = off + s * Math.PI / 4 + 0.2, sx = c + Math.cos(a) * 14.2, sy = c + Math.sin(a) * 14.2;
        R(sx - 1.5, sy - 1.5, 3, 3, BAMBOO); R(sx - 0.5, sy - 0.5, 1, 1, NODE);
      }
      disc(c, c, 3, "#5a3e28"); R(c - 1, c - 1, 2, 2, "#a8865a");
    }));
    return WHEEL;
  }
  Decor.add("decor:pond_wheel", "over", (t, x0, y0, w, h, e) => {
    const cx = x0 + 246, cy = y0 + 20, fr = wheelFrames()[Math.floor(t / (e.rain ? 90 : 160)) % 8];
    g.globalAlpha = 0.25; R(x0 + 230, y0 + 31, 34, 3, SH); g.globalAlpha = 1;
    R(x0 + 230, y0 + 4, 5, 28, "#5a3e28"); R(x0 + 257, y0 + 4, 5, 28, "#5a3e28");     // posts, set in the pond bed
    R(x0 + 230, y0 + 4, 1, 28, "#7a5530"); R(x0 + 257, y0 + 4, 1, 28, "#7a5530");
    R(x0 + 229, y0 + 18, 34, 3, "#3a2418"); R(x0 + 229, y0 + 18, 34, 1, "#7a5530");    // the axle beam
    g.drawImage(fr, cx - 17, cy - 17);
    R(cx - 1, cy - 1, 3, 3, "#3a2418"); R(cx - 1, cy - 1, 1, 1, "#c9a36a");          // the hub pin
    g.globalAlpha = 0.45; R(x0 + 231, y0 + 31, 30, 6, "#3d84c4"); g.globalAlpha = 1;   // the part under water
    g.globalAlpha = 0.75;                             // the lifted water spills back down the far side
    for (let k = 0; k < 4; k++) { const q = (t / 520 + k / 4) % 1; R(cx + 11 + q * 3, cy - 9 + q * 22, 1, 2, "#bfe3ff"); }
    g.globalAlpha = 0.7;                              // churned foam where the scoops dip
    for (let k = 0; k < (e.rain ? 9 : 6); k++) R(cx - 9 + hash(k + Math.floor(t / 130)) * 20, cy + 12 + hash(k + 7 + Math.floor(t / 130)) * 4, 2, 1, FOAM);
    g.globalAlpha = 1;
    { const q = (t / 1100) % 1; ring(cx + 4, cy + 14, 3 + q * 9, 0.55 * (1 - q)); }
    if (!e.frozen && typeof tone === "function" && Math.random() < frameDt / 30) tone({f: 190, f2: 140, type: "triangle", dur: 0.2, vol: 0.01});   // a soft creak, rarely
  }, {solid: [[230, 6, 6, 14], [256, 6, 6, 14]]});

  // ============================================================== the greenhouses (gh-local: 0, 0; the house at 70, 42, 238 x 150)

  // ---- orchid rack: a narrow bamboo screen outside the right wall, moon orchids in husk pots; the fans make them flutter
  const POTS = [62, 82, 102, 122, 142], POT_FAN = [0, 0, 1, 1, 2];
  Decor.add("decor:gh_orchids", "over", (t, x0, y0, w, h, e) => {
    const fans = e.house && e.house.field && e.house.field.fans || null;
    R(310, 52, 9, 112, "#6e5e38");                                                 // a weathered split-bamboo screen
    for (let y = 54; y < 164; y += 3) R(312, y, 5, 1, "#5e4e2c");
    R(310, 52, 2, 112, BAMBOO); R(317, 52, 2, 112, "#a8945a"); R(310, 52, 1, 112, "#dcc078");   // its two poles
    for (let y = 60; y < 164; y += 20) { R(310, y, 2, 1, NODE); R(317, y, 2, 1, NODE); }
    R(309, 51, 11, 2, BAMBOO);
    for (let k = 0; k < POTS.length; k++) {
      const y = POTS[k], fan = fans && fans[POT_FAN[k]], sp = fan ? 140 : 900;
      const sw = Math.round(Math.sin(t / sp + k * 1.9) * (fan ? 1 : 0.7)), sw2 = Math.round(Math.sin(t / sp + k * 1.9 + 1.2) * (fan ? 1.2 : 0.6));
      R(312, y + 2, 3, 3, "#3e8f3a"); R(315, y + 3, 3, 3, "#2f6e2c"); R(312, y + 2, 2, 1, "#4fa84a");   // broad leaves hanging over the rim
      R(312, y - 1, 5, 4, "#a8784a"); R(312, y - 1, 5, 1, "#c9a36a"); R(313, y + 1, 1, 1, "#7a5530"); R(315, y, 1, 1, "#7a5530");   // a coconut-husk pot
      R(316, y - 3, 1, 2, "#4f9a3a"); R(315 + sw, y - 5, 2, 1, "#4f9a3a");         // the arching stem
      R(313 + sw, y - 6, 3, 2, "#f8f2e0"); R(314 + sw, y - 5, 1, 1, "#c58be0");    // moon orchids nod on it
      R(316 + sw2, y - 7, 3, 2, "#f8f2e0"); R(317 + sw2, y - 6, 1, 1, "#c58be0");
    }
  });

  // ---- rain barrel: fed by a downspout from the eave; it fills in the rain and slowly empties on dry days
  Decor.add("decor:gh_barrel", "under", (t, x0, y0, w, h, e) => {
    const m = Decor.mem("gh_barrel" + e.hi);
    if (m.level == null) m.level = 0.35;
    if (!e.frozen) m.level = clamp01(m.level + (e.rain ? 0.02 : -0.002) * frameDt);
    const lv = m.level, full = lv > 0.97, X = 285, Y = 199;
    g.globalAlpha = 0.28; ell(X + 10, Y + 17, 11, 2.5, SH); g.globalAlpha = 1;
    if (full) { g.globalAlpha = 0.5; ell(X + 8, Y + 18, 9, 2, "#3d84c4"); g.globalAlpha = 1; ring(X + 8, Y + 18, 3 + (t / 120 % 6), 0.5); }   // the overflow puddle
    R(X, Y + 3, 16, 13, "#8a6a3a");                                                // staves
    for (let x = 2; x < 16; x += 3) R(X + x, Y + 3, 1, 13, "#6b4f2a");
    R(X, Y + 3, 2, 13, "#a8865a"); R(X + 14, Y + 3, 2, 13, "#6b4f2a");
    R(X, Y + 6, 16, 1, "#5d6672"); R(X, Y + 12, 16, 1, "#5d6672"); R(X, Y + 6, 3, 1, "#9aa5af"); R(X, Y + 12, 3, 1, "#9aa5af");   // hoops
    ell(X + 7.5, Y + 2, 8, 2.5, "#6b4f2a"); ell(X + 7.5, Y + 2, 6.5, 1.5, "#2a1c10");   // the open top
    if (lv > 0.04) {
      ell(X + 7.5, Y + 2, 6.5 * (0.55 + 0.45 * lv), 1.5, mix("#1f4a70", "#3d84c4", lv));
      R(X + 4, Y + 1, 3, 1, mix("#3d84c4", "#bfe3ff", lv));
    }
    R(X + 14, Y - 9, 2, 12, "#9aa5af"); R(X + 14, Y - 9, 1, 12, "#c3c9ce"); R(X + 12, Y + 1, 4, 2, "#9aa5af");   // the downspout from the eave
    if (e.rain) { g.globalAlpha = 0.75; for (let k = 0; k < 2; k++) R(X + 15, Y - 8 + (t / 40 + k * 5) % 10, 1, 2, "#bfe3ff"); R(X + 11, Y + 2 + (t / 60) % 2, 1, 1, "#bfe3ff"); g.globalAlpha = 1; }
    if (full) { g.globalAlpha = 0.7; R(X + 3, Y + 4, 1, 12, "#7fc0ee"); R(X + 3, Y + 5 + (t / 50) % 10, 1, 2, "#ffffff"); g.globalAlpha = 1; }
  }, {solid: [[285, 202, 16, 13]]});

  // ---- greenhouse cat: a ginger stray asleep on the top strip by day; at night only her eyes, by the tank
  const CAT_PAL = {O: "#e8963c", D: "#b8561e", L: "#f8b868", W: "#f1ecd8", K: "#6a2a10", N: "#e88fb0"};
  const CAT_SLEEP = ["..........DD..DD.", "...LLLLL..OLLLLO.", "..LODOODOLOOOOOOO", ".OOODOODOOOKKOKKO", ".OOOOOOOOOOOONOOO",
    ".OOOOOOOOOOWWWWO.", "..DDDDDDDDDDDDD.."];
  const CAT_GROOM = ["...........D...D.", "...........OD.DO.", "...LLLLL...OOOOO.", "..LODOODO..OKOKO.", ".OOOOOOOOOOOONWW.",
    ".OOOOOOOOOOOO.WW.", ".OOOOOOOOOOWW....", "..DDDDDDDDDDDD..."];
  const CAT_STRETCH = ["................D..D", "..LLLLLLLLL.....OLLO", ".OODOODOODOO...OOOOO", "DOOOOOOOOOOOOOOOKOOK", ".OOOOOOOOOOOOOOOONOO",
    "..OO......OOWWWWWWW."];
  function paintMap(map, x, y, pal) {     // a little sprite map, painted as runs of one colour
    for (let r = 0; r < map.length; r++) {
      const row = map[r];
      for (let c = 0; c < row.length;) {
        const ch = row[c]; let c2 = c + 1;
        while (c2 < row.length && row[c2] === ch) c2++;
        if (ch !== ".") R(x + c, y + r, c2 - c, 1, pal[ch]);
        c = c2;
      }
    }
  }
  Decor.add("decor:gh_cat", "over", (t, x0, y0, w, h, e) => {
    if (e.rain) return;
    if (e.dl > 0.5) {
      const X = 103, Y = 29, cyc = t % 30000;
      g.globalAlpha = 0.25; ell(X + 9, Y + 8, 10, 1.6, SH); g.globalAlpha = 1;
      if (cyc < 2600) paintMap(CAT_STRETCH, X - 2, Y + 2, CAT_PAL);                  // a long stretch, front paws out
      else if (cyc > 15000 && cyc < 17500) {                                         // up for a wash, a paw at the face
        paintMap(CAT_GROOM, X, Y, CAT_PAL);
        if (Math.floor(t / 220) % 2) R(X + 14, Y + 3, 2, 1, CAT_PAL.W);
      } else {                                                                       // curled up asleep, breathing; the tail tip flicks, an ear twitches
        paintMap(CAT_SLEEP, X, Y + 1, CAT_PAL);
        if (Math.sin(t / 900) > 0) R(X + 4, Y + 1, 3, 1, CAT_PAL.L);
        if (t % 5200 < 220) R(X + 10, Y, 1, 1, CAT_PAL.D);
        R(X + (Math.sin(t / 650) > 0 ? 1 : 0), Y + 7 + (Math.sin(t / 650) > 0 ? 0 : -1), 2, 1, CAT_PAL.D);
      }
    } else if (e.dl < 0.3) {                             // night: only two eyes in the dark by the tank, blinking, glancing about
      if (t % 4300 < 160) return;
      const look = Math.floor(t / 2600) % 3 === 1 ? 1 : 0;
      R(32 + look, 51, 1, 1, "#d8ff60"); R(35 + look, 51, 1, 1, "#d8ff60");
    }
  });
  Decor.add("decor:gh_cat", "light", (t, x0, y0, w, h, e) => {
    if (e.rain || e.dl >= 0.3 || t % 4300 < 160) return;
    const look = Math.floor(t / 2600) % 3 === 1 ? 1 : 0;
    e.glow(32 + look, 51, 1, "#d8ff60", 0.3); e.glow(35 + look, 51, 1, "#d8ff60", 0.3);
  });

  // ---- string lights: two sagging strings, along the front eave and the ridge; warm bulbs after dark, a slow chase
  const BULB = ["#ffe27a", "#ff9f6a", "#fff4c0"];
  const STRINGS = [[72, 306, 185, 3, 39], [78, 302, 43, 2, 37.33]];     // x from, x to, y, sag, span
  const sagY = (S, x) => { const u = ((x - S[0]) % S[4]) / S[4]; return S[2] + S[3] * Math.sin(u * Math.PI); };
  const lightsOn = e => e.night || e.dl < 0.25;
  Decor.add("decor:gh_lights", "over", (t, x0, y0, w, h, e) => {
    const on = lightsOn(e), chase = Math.floor(t / 420);
    for (let s = 0; s < 2; s++) {
      const S = STRINGS[s];
      for (let x = S[0], run = S[0], y = Math.round(sagY(S, x)); x <= S[1] + 1; x++) {          // the wire, in runs of one height
        const ny = x > S[1] ? -1 : Math.round(sagY(S, x));
        if (ny !== y) { R(run, y, x - run, 1, "#3a2a20"); run = x; y = ny; }
      }
      for (let k = 0, x = S[0] + 3; x < S[1] - 1; x += 6, k++) {
        const y = Math.round(sagY(S, x)) + 1;
        if (!on) { R(x, y, 2, 2, "#c3c9ce"); R(x, y, 1, 1, "#f4f6f8"); R(x + 1, y + 1, 1, 1, "#9aa5af"); continue; }
        const dim = (k + chase) % 7 === 0;
        R(x, y, 2, 2, dim ? mix(BULB[k % 3], "#5d6672", 0.55) : BULB[k % 3]); if (!dim) R(x, y, 1, 1, "#ffffff");
      }
    }
  });
  Decor.add("decor:gh_lights", "light", (t, x0, y0, w, h, e) => {
    if (!lightsOn(e)) return;
    const chase = Math.floor(t / 420);
    for (let s = 0; s < 2; s++) {
      const S = STRINGS[s];
      for (let k = 0, x = S[0] + 3; x < S[1] - 1; x += 6, k++) if (k % 2 === 0 && (k + chase) % 7 !== 0) e.glow(x + 1, Math.round(sagY(S, x)) + 2, 4, BULB[k % 3], 0.25);
    }
  });

  // ---- carved name-board: a dark plank on two posts on the top strip, carved border, the house name and its year
  Decor.add("decor:gh_board", "over", (t, x0, y0, w, h, e) => {
    const X = 212, Y = 12, hi = e.hi || 0, name = (META && META.house_names && META.house_names[hi]) || "GH-" + (hi + 1);
    const plaque = hi === 0 && S.farm.style.decor.includes("decor:door_names");   // GH-1's door plaque sits under the right post:
    const rp = plaque ? 5 : 11;                                                   // the post stands on it, the shadow stops short
    g.globalAlpha = 0.25; R(X + 4, Y + 25, plaque ? 33 : 78, 2, SH); g.globalAlpha = 1;
    R(X + 8, Y + 15, 3, 11, "#5a3e28"); R(X + 73, Y + 15, 3, rp, "#5a3e28"); R(X + 8, Y + 15, 1, 11, "#7a5530"); R(X + 73, Y + 15, 1, rp, "#7a5530");
    R(X, Y, 84, 16, "#5a3e28"); R(X, Y + 15, 84, 1, "#3a2418"); R(X, Y, 84, 1, "#7a5530");
    R(X + 2, Y + 2, 80, 1, "#c9a36a"); R(X + 2, Y + 13, 80, 1, "#c9a36a"); R(X + 2, Y + 2, 1, 12, "#c9a36a"); R(X + 81, Y + 2, 1, 12, "#c9a36a");
    for (let cx = X + 6; cx <= X + 78; cx += 72) { R(cx - 1, Y + 6, 3, 4, "#c9a36a"); R(cx, Y + 5, 1, 6, "#c9a36a"); R(cx, Y + 7, 1, 2, "#3a2418"); }   // carved diamonds
    for (let x = X + 10; x < X + 75; x += 4) R(x, Y + 4, 2, 1, "#8a6a3a");        // a row of chisel cuts above the words
    text(name + " · " + (2026 + hi), X + 10, Y + 12, "#f1ecd8", 7);
    if (e.festival) {                                     // a sprig of flowers tucked in at the corner
      R(X + 76, Y - 1, 5, 2, "#3e8f3a"); R(X + 78, Y - 2, 2, 2, "#e0574b"); R(X + 81, Y, 2, 2, "#f2c14e"); R(X + 75, Y + 1, 2, 2, "#f1ecd8");
    }
    if (e.night) {                                        // a gecko hunts a moth along the top of the board
      const u = (Math.sin(t / 2600) + 1) / 2, gx = Math.round(X + 8 + u * 64), dir = Math.cos(t / 2600) >= 0 ? 1 : -1, step = Math.floor(t / 120) % 2;
      R(gx - 2 * dir, Y + 3, 5, 1, "#c8c8a0"); R(gx + 3 * dir, Y + 3, 1, 1, "#e0e0b8");
      R(gx - 5 * dir, Y + 3, 3, 1, "#a8a888");
      R(gx + dir * (step ? 1 : 2), Y + 2, 1, 1, "#a8a888"); R(gx - dir * (step ? 1 : 2), Y + 4, 1, 1, "#a8a888");
      g.globalAlpha = 0.75; R(gx + 7 * dir + Math.round(Math.sin(t / 90) * 1.5), Y - 3 + Math.round(Math.cos(t / 130) * 1.5), 1, 1, "#f8f2e0"); g.globalAlpha = 1;
    }
  });
})();
