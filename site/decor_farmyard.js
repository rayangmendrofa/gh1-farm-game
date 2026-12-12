// Decorations: the farmyard: coop, pig sty, barn. Original pixel art drawn in code, registered with Decor (decor.js).
// Items, anchor rects, layers and palette hints: the art brief (decor/brief.md in the session scratchpad).
// Pattern:
//   Decor.add("decor:<id>", "under" | "over" | "light", (t, x0, y0, w, h, e) => { R(x0 + 12, y0 + 40, 6, 4, "#7a5530"); }, {solid: [[12, 40, 6, 4]]});
// x0, y0 = the place's frame (pens: PEN_RECT; greenhouses: 0, 0 with the house at 70, 42, 238 x 150). e = Decor.env() + extras.
"use strict";
(() => {                               // our own scope: the three art files must not clash on helper names
  const SH = "#0b1a10", BAMBOO = "#c8b060", NODE = "#8a7a3a", INK = "#3a2a20";
  const soft = (a, fn) => { g.globalAlpha = a; fn(); g.globalAlpha = 1; };          // translucent: no GelasTinta outline
  const day = e => e.dl > 0.45 && !e.asleep;

  // one hen, drawn with the farm's own hen (app.js DRAW.hen); the objects are reused so a frame allocates nothing
  const HA = {x: 0, y: 0, dir: 1, v: 0, rooster: false};
  const HS = {t: 0, i: 0, ph: 0, mv: 0, head: 0, lie: 0, mud: 0, dim: false, wool: 0, bob: 0, nod: 0, blink: false, ear: 0, tail: 0, swish: 1, chew: 0, flap: 0, scratch: false};
  function hen(x, y, dir, v, t, lie = 0, head = 0, flap = 0, dim = false) {
    HA.x = x; HA.y = y; HA.dir = dir; HA.v = v;
    HS.t = t; HS.lie = lie; HS.head = head; HS.flap = flap; HS.dim = dim; HS.tail = t / 300 + v * 2;
    HS.blink = dim || ((t + v * 977) % 3400) < 130;
    beast("hen", HA, HS);
  }

  // ------------------------------------------------------------------ the coop
  // an old motorbike tyre full of sand and stove ash; one hen always gets there first
  Decor.add("decor:coop_dustbath", "under", (t, x0, y0, w, h, e) => {
    const cx = x0 + 125, cy = y0 + 156, wet = e.rain;
    soft(0.3, () => ell(cx + 2, cy + 2, 13, 7, SH));
    ell(cx, cy, 13, 7.5, "#2a2a30");
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; R(cx + Math.cos(a) * 11.2, cy + Math.sin(a) * 6.2, 2, 1, "#4a4a58"); }   // tread
    ell(cx, cy, 9, 4.5, wet ? "#a8916a" : "#d8c090");
    for (let k = 0; k < 6; k++) R(cx - 6 + hash(k + 41) * 11, cy - 2 + hash(k + 43) * 4, 2, 1, wet ? "#8a7350" : "#c8b088");   // ash
    if (wet || !day(e)) return;
    const q = (t / 6000) % 1, dusting = q < 0.55, wig = dusting ? Math.round(Math.sin(t / 110)) : 0;
    hen(cx + wig, cy + 4, hash(Math.floor(t / 6000)) > 0.5 ? 1 : -1, 0, t, 1, 0, dusting ? Math.floor(t / 90) % 2 : 0);
    if (dusting) soft(0.35, () => { for (let k = 0; k < 5; k++) { const p = (t / 700 + k / 5) % 1; disc(cx + (hash(k + 7) - 0.5) * 18, cy - 1 - p * 8, 1 + Math.round(p * 2), "#c8b088"); } });
  });

  // bamboo wind chime under the shed's right eave: it sways with the wind and clacks in a storm
  const CHIME_F = [1047, 1175, 1319, 1568], CHIME_L = [8, 11, 10, 7], CHIME_T = [2, 1, 1, 3];
  Decor.add("decor:coop_chime", "under", (t, x0, y0, w, h, e) => {   // under: hens in front of the shed walk over it
    const X = x0 + 48, Y = y0 + 50, a = e.storm ? 3 : Math.min(2, e.wind / 5), sp = e.storm ? 140 : 420;
    R(X + 3, y0 + 42, 7, 1, "#5a3e28"); R(X + 6, y0 + 43, 1, 7, INK);                 // a peg under the eave, the cord
    const ss = Math.round(Math.sin(t / sp + 1.3) * a * 1.4);
    R(X + 6 + Math.round(ss / 2), Y + 1, 1, 9, INK);                                    // the striker's string
    for (let k = 0; k < 4; k++) {                                                     // four tubes on their own strings, lit on the left
      const len = CHIME_L[k], top = Y + 2 + CHIME_T[k], x = X + k * 3 + (k > 1 ? 2 : 0), sw = Math.round(Math.sin(t / sp + k * (e.storm ? 2.4 : 0.8)) * a);
      R(x + 1, Y + 1, 1, top - Y - 1, INK);
      legAt(x, top, len, sw, "#dcc078", NODE, 1); legAt(x + 1, top, len, sw, "#a89048", NODE, 1);
      R(x + Math.round(sw * 3 / (len - 1)), top + 3, 2, 1, NODE);                      // a node
    }
    ell(X + 6, Y, 5, 1.5, "#a8865a"); R(X + 3, Y - 1, 7, 1, "#c9a36a");                // the round top
    R(X + 5 + ss, Y + 9, 3, 2, "#8a6a3a");                                               // the striker
    R(X + 6 + ss, Y + 11, 1, 3, INK); R(X + 5 + ss, Y + 14, 3, 4, "#c8553d"); R(X + 6 + ss, Y + 15, 1, 2, "#e0574b");   // the wind sail
    if (!e.frozen && e.wind > 4 && Math.random() < frameDt / 10) tone({f: CHIME_F[Math.random() * 4 | 0], type: "sine", dur: 0.6, vol: 0.012});
  });

  // Grandpa's old mango ladder, a roost now: a hen hops up a rung by day, two sleep on top at night
  Decor.add("decor:coop_ladder", "under", (t, x0, y0, w, h, e) => {
    const L = x0 + 62, T = y0 + 16;
    soft(0.28, () => R(L + 3, T + 33, 20, 2, SH));
    for (let j = 0; j < 34; j++) { const k = j / 33, c = j === 10 || j === 22 ? NODE : BAMBOO; R(L + 5 - 4 * k, T + j, 2, 1, c); R(L + 15 + 4 * k, T + j, 2, 1, c); }   // rails
    for (let j = 5; j < 34; j += 6) { const k = j / 33; R(L + 7 - 4 * k, T + j, 8 + 8 * k, 1, "#dcc078"); }   // rungs
    if (e.asleep) {                                                                   // roosting, dim, with a "z"
      hen(L + 10, T + 5, 1, 1, t, 0.7, 0, 0, true); hen(L + 12, T + 17, -1, 0, t, 0.7, 0, 0, true);
      const q = (t / 1600) % 1, zx = Math.round(L + 16 + q * 6), zy = Math.round(T - 11 - q * 9), k = q < 0.5 ? 1 : 2;   // drawn in pixels, not deferred text, so it fades
      g.globalAlpha = 1 - q; R(zx, zy, 3 * k, k, "#e8ecff"); R(zx + k, zy + k, k, k, "#e8ecff"); R(zx, zy + 2 * k, 3 * k, k, "#e8ecff"); g.globalAlpha = 1;
      return;
    }
    if (!day(e) || e.rain) return;
    const q = (t / 12000) % 1, gx = L + 11, gy = T + 39, ry = T + 17;               // ground, then a rung, then the ground again
    if (q < 0.45 || q >= 0.9) hen(gx + 5, gy, q < 0.2 ? -1 : 1, 1, t, 0, Math.floor(t / 300) % 4 === 0 ? 1 : 0);
    else if (q < 0.5 || q >= 0.85) {
      const p = q < 0.5 ? (q - 0.45) / 0.05 : 1 - (q - 0.85) / 0.05;
      hen(gx + 5 - p * 5, gy + (ry - gy) * p - Math.sin(p * Math.PI) * 6, 1, 1, t, 0, 0, Math.floor(t / 70) % 2);
    } else hen(gx, ry, (q < 0.68) ? 1 : -1, 1, t);
  });

  // three pandan nest baskets on the right fence; now and then a hen peeps out, and the eggs show
  let BASKET = null;
  const basket = () => BASKET || (BASKET = paintOn(canvas2(13, 9), () => {
    for (let r = 0; r < 9; r++) { const ww = 13 - Math.floor(r * 5 / 8), o = Math.floor((13 - ww) / 2); for (let c = 0; c < ww; c += 2) R(o + c, r, Math.min(2, ww - c), 1, ((c >> 1) + (r >> 1)) % 2 ? "#a8865a" : "#c9a36a"); }
  }));
  Decor.add("decor:coop_baskets", "under", (t, x0, y0, w, h, e) => {
    const peek = Math.floor(hash(Math.floor(t / 7000) + 5) * 3), p = (t % 7000) / 7000;
    const up = !day(e) || p < 0.2 || p > 0.6 ? 0 : Math.round(3 * Math.min(1, (p - 0.2) / 0.05, (0.6 - p) / 0.05));
    for (let k = 0; k < 3; k++) {
      const bx = x0 + 130, by = y0 + 60 + k * 14;
      soft(0.25, () => R(bx + 3, by + 10, 11, 2, SH));
      R(bx + 12, by - 1, 4, 1, "#5a3e28");                                               // tied to the fence
      g.drawImage(basket(), bx, by + 2);
      ell(bx + 6.5, by + 1, 6.5, 2, "#dcc078"); ell(bx + 6.5, by + 1, 5, 1, "#8a6a38");   // rim, straw inside
      if (k === 1 && e.pen.stock >= 1) R(bx + 4, by, 3, 2, "#f8f2e0");
      if (k === 1 && e.pen.stock >= 3) R(bx + 7, by, 3, 2, "#f1ecd8");
      if (k === peek && up) {
        const hy = by + 1 - up;
        disc(bx + 6, hy, 2, "#b8642e"); R(bx + 5, hy - 4, 3, 2, "#e0302a"); R(bx + 8, hy, 2, 1, "#e8a83a"); R(bx + 7, hy - 1, 1, 1, "#14141a");
        R(bx + 1, by + 2, 11, 1, "#c9a36a");                                             // the front lip hides the neck
      }
      if (k === 1 && e.pen.ready) soft(0.75, () => sparkle(t, bx + 6, by, 1));
    }
  });

  // a tin rooster on the shed ridge: it turns to the wind, wobbles in gusts and spins in a storm
  const VANE = ["kk.....rr..", "kkh...kkk..", "khh..kkkkY.", "kkhkhkkk...", ".kkkkkkk...", "..kkkkk....", "....k......"];
  const VANE_C = {k: "#3a3438", h: "#6a6468", r: "#e0302a", Y: "#f2c14e"};
  Decor.add("decor:coop_vane", "over", (t, x0, y0, w, h, e) => {
    const px = x0 + 34, Y = y0 + 2;
    const a = e.storm ? t / 150 : e.wind_dir * Math.PI / 180 + Math.sin(t / 900) * 0.2 + Math.sin(t / 170) * Math.min(1, e.wind / 15) * 0.3;
    const c = Math.cos(a), s = c < 0 ? -1 : 1, W = Math.abs(c) > 0.7 ? 11 : Math.abs(c) > 0.3 ? 7 : 3, x = px - (W >> 1);
    R(px, Y + 12, 1, 11, "#5d6672"); R(px - 2, Y + 22, 5, 2, "#3a3438");               // the pole on its bracket
    R(px - 5, Y + 17, 11, 1, "#5d6672"); R(px, Y + 16, 1, 3, "#5d6672");               // the compass cross
    R(px - 6, Y + 17, 1, 1, "#f2c14e"); R(px + 6, Y + 17, 1, 1, "#f2c14e");
    const L = Math.max(1, Math.round(6 * Math.abs(c)));                                  // the arrow, foreshortened as it turns
    R(px - L, Y + 14, 2 * L + 1, 1, "#3a3438"); R(px + s * L, Y + 13, 1, 3, "#3a3438"); R(px - s * L - (s > 0 ? 1 : 0), Y + 13, 2, 3, "#6a6468");
    for (let r = 0; r < 7; r++) for (let i = 0; i < W; i++) {                           // the rooster, sampled to its width
      const col = Math.floor(i * 11 / W), ch = VANE[r][s > 0 ? col : 10 - col];
      if (ch !== ".") R(x + i, Y + 6 + r, 1, 1, VANE_C[ch]);
    }
    if (e.dl > 0.6 && !e.rain && (t % 4000) < 260) R(px - s, Y + 10, 1, 1, "#fff4c0");   // a sun glint
  });

  // ------------------------------------------------------------------ the pig sty
  // the wallow dug deeper and lined with clay: glossy mud, slow bubbles, a log to rub on
  Decor.add("decor:sty_wallow", "under", (t, x0, y0, w, h, e) => {
    const cx = x0 + 96, cy = y0 + 117, mud = e.rain ? "#3e3a40" : "#4a3020", bub = e.rain ? "#56525a" : "#5e3e2a";
    ell(cx, cy, 23, 19, "#8a6a44"); ell(cx, cy, 20.5, 16.5, "#6b4f2a"); ell(cx, cy + 1, 19.5, 15.5, mud);
    soft(0.35, () => { R(cx - 13, cy - 11, 9, 1, "#c8a888"); R(cx - 15, cy - 10, 3, 1, "#c8a888"); R(cx + 4, cy - 13, 5, 1, "#c8a888"); });   // shine
    R(cx + 5, cy + 5, 12, 5, "#7a5530"); R(cx + 5, cy + 5, 12, 1, "#a8865a"); R(cx + 5, cy + 8, 12, 1, "#5a3e28"); R(cx + 8, cy + 6, 3, 1, "#5a3e28"); R(cx + 13, cy + 7, 2, 1, "#5a3e28");   // the half-sunk log
    ell(cx + 17, cy + 7, 1.5, 2.5, "#c9a36a"); R(cx + 17, cy + 7, 1, 1, "#8a6a3a"); R(cx + 5, cy + 9, 11, 1, mud);
    for (let k = 0; k < 3; k++) {                                                        // bubbles rise and pop
      const P = 3700 + k * 700, ph = t / P + k * 0.37, p = ph % 1, n = Math.floor(ph);
      const bx = cx - 10 + hash(n * 3 + k) * 16, by = cy - 6 + hash(n * 5 + k + 1) * 10;
      if (p < 0.7) { const r = Math.round(p / 0.7 * 2); disc(bx, by, r, bub); if (r > 0) R(bx - 1, by - 1, 1, 1, "#8a6a50"); }
      else if (p < 0.85) soft(0.4, () => { R(bx - 3, by, 1, 1, "#c8a888"); R(bx + 3, by, 1, 1, "#c8a888"); R(bx, by - 2, 1, 1, "#c8a888"); R(bx, by + 2, 1, 1, "#c8a888"); });
    }
    if (e.rain) soft(0.5, () => { for (let k = 0; k < 4; k++) {                          // rain rings
      const ph = t / 1100 + k * 0.25, p = ph % 1, n = Math.floor(ph), rx = cx - 12 + hash(n + k * 7) * 22, ry = cy - 8 + hash(n + k * 7 + 3) * 14, r = 1 + p * 4;
      R(rx - r, ry, 1, 1, "#9ab4c8"); R(rx + r, ry, 1, 1, "#9ab4c8"); R(rx, ry - r * 0.6, 1, 1, "#9ab4c8"); R(rx, ry + r * 0.6, 1, 1, "#9ab4c8"); } });
    else if (e.t_out > 29 && e.dl > 0.3) for (let k = 0; k < 3; k++) { const p = (t / 2600 + k / 3) % 1; g.globalAlpha = 0.16 * (1 - p); disc(cx - 8 + k * 8 + Math.sin(p * 5 + k) * 2, cy - 4 - p * 16, 1 + Math.round(p), "#f1ecd8"); }
  });

  // a coconut stump wrapped in rope; it rocks when a pig has an itch
  Decor.add("decor:sty_post", "under", (t, x0, y0, w, h, e) => {
    const px = x0 + 126, top = y0 + 89, list = Decor.herd("pigs");
    let near = false;
    for (let i = 0; i < list.length; i++) if (Math.abs(list[i].x - (px + 3)) < 20 && Math.abs(list[i].y - (y0 + 109)) < 10) { near = true; break; }
    const rock = near || (t % 15000) < 1000;
    const off = rock ? (Math.floor(t / (near ? 90 : 130)) % 2 ? 1 : -1) * (near && hash(Math.floor(t / 400)) > 0.7 ? 2 : 1) : 0;
    soft(0.3, () => ell(px + 5, y0 + 110, 7, 2, SH));
    R(px - 2, y0 + 107, 10, 3, "#5a3e28"); R(px - 1, y0 + 106, 8, 2, "#7a5530");           // roots
    R(px, y0 + 99, 6, 8, "#7a5530"); R(px, y0 + 101, 6, 1, "#5a3e28"); R(px, y0 + 104, 6, 1, "#5a3e28");
    const o = px + off;
    R(o, top, 6, 11, "#7a5530"); R(o, top + 2, 6, 1, "#5a3e28");
    R(o - 1, top + 4, 8, 6, "#c9a36a"); for (let r = 0; r < 6; r++) R(o - 1 + (r * 3) % 7, top + 4 + r, 2, 1, "#a8865a");   // the rope
    ell(o + 2.5, top, 3.5, 1.5, "#a8865a"); R(o + 2, top, 2, 1, "#5a3e28");                // the cut top
    if (rock) soft(0.7, () => { for (let k = 0; k < 3; k++) { const p = ((t / 600) + k / 3) % 1; R(o - 2 + k * 4, top + 6 + p * 14, 1, 1, "#3a3438"); } });
  });

  // banana-leaf shade on four bamboo poles: its shadow follows the sun, the leaf tips nod, it drips in the rain
  // a leaf is drawn column by column (lit upper half, shaded lower half, midrib, torn edges) and kept as a little picture per tip pose
  const LEAVES = [[3, 4, 26, 4, 0.12, 1, 0], [46, 3, 25, 4, 0.14, -1, 0], [24, 2, 16, 3, 0.05, 1, 0],
                  [1, 12, 27, 5, -0.1, 1, 1], [47, 11, 25, 5, 0.06, -1, 1], [14, 17, 22, 4, -0.06, 1, 1]];
  const LEAF_C = [];
  function leafPic(k, tip) {
    const id = k * 3 + tip + 1;
    if (LEAF_C[id]) return LEAF_C[id];
    const [, , L, W, slope, dir, front] = LEAVES[k], rise = Math.ceil(Math.abs(slope) * L), Hh = 2 * W + rise + 6, oy = W + 2 + (slope < 0 ? rise : 0);
    const c1 = front ? "#5aaa48" : "#4a9a40", c2 = front ? "#468f3c" : "#3a7e36", rib = front ? "#8ad070" : "#6cb85a", edge = front ? "#2f6e2c" : "#285e26";
    return LEAF_C[id] = paintOn(canvas2(L + 1, Hh), () => {
      for (let i = 0; i <= L; i++) {
        const q = i / L, half = Math.max(1, Math.round(W * Math.sin(Math.PI * Math.min(1, 0.08 + q * 1.05)) ** 0.6));
        const x = dir > 0 ? i : L - i, cy = Math.round(oy + slope * i) + (q > 0.72 ? Math.round(tip * (q - 0.72) / 0.28 * 2) : 0);
        const tu = hash(k * 31 + i) > 0.8 ? 1 : 0, tl = hash(k * 17 + i + 5) > 0.82 ? 1 : 0;   // torn strips
        R(x, cy - half - 1 + tu, 1, 1, edge); R(x, cy - half + tu, 1, half - tu, c1);
        R(x, cy + 1, 1, half - tl, c2); R(x, cy + half + 1 - tl, 1, 1, edge);
        if (q > 0.04 && q < 0.96) R(x, cy, 1, 1, rib);
        if (!tu && i % 4 === 2 && half > 2) R(x, cy - half + 1, 1, half - 2, c2);   // a vein
      }
    });
  }
  Decor.add("decor:sty_shade", "over", (t, x0, y0, w, h, e) => {
    const X = x0 + 14, Y = y0 + 128, sun = Math.max(0, Math.min(1, (e.m - 360) / 720)), off = Math.round((sun - 0.5) * 16);
    if (e.dl > 0.05) soft(0.3 * e.dl * (0.45 + 0.55 * Math.sin(sun * Math.PI)), () => { R(X + 4 + off, Y + 17, 42, 13, SH); R(X + 6 + off, Y + 30, 38, 2, SH); });
    R(X + 8, Y + 14, 2, 8, BAMBOO); R(X + 38, Y + 14, 2, 8, BAMBOO);                    // back poles
    R(X + 3, Y + 7, 42, 1, "#8a7a3a");                                                   // the cross-pole under the leaves
    const sw = Math.min(1.5, e.wind / 6);
    for (let k = 0; k < LEAVES.length; k++) {
      const [lx, ly, L, W, slope, dir] = LEAVES[k], tip = Math.max(-1, Math.min(1, Math.round(Math.sin(t / 400 + k * 1.7) * sw)));
      const pic = leafPic(k, tip), oy = W + 2 + (slope < 0 ? Math.ceil(Math.abs(slope) * L) : 0);
      g.drawImage(pic, Math.round(X + lx - (dir < 0 ? L : 0)), Math.round(Y + ly - oy));
    }
    R(X + 2, Y + 15, 2, 18, BAMBOO); R(X + 44, Y + 15, 2, 18, BAMBOO); R(X + 2, Y + 23, 2, 1, NODE); R(X + 44, Y + 23, 2, 1, NODE);   // front poles
    if (e.rain) soft(0.7, () => { for (let k = 3; k < 6; k++) { const [lx, ly, L, , slope, dir] = LEAVES[k], p = (t / 600 + k * 0.31) % 1;
      R(X + lx + dir * L, Y + ly + slope * L + 3 + p * 12, 1, 2, "#bfe3ff"); } });
  });

  // a red transistor radio on the top rail, tuned to Radio Hulayo; notes float up by day
  Decor.add("decor:sty_radio", "over", (t, x0, y0, w, h, e) => {
    const X = x0 + 62, Y = y0 - 3;
    R(X + 13, Y - 4, 1, 4, "#c3c9ce"); R(X + 14, Y - 9, 1, 5, "#cfd3d6"); R(X + 14, Y - 10, 1, 1, "#5d6672");   // the antenna
    R(X + 3, Y - 2, 9, 1, "#8a2a22"); R(X + 3, Y - 1, 1, 1, "#8a2a22"); R(X + 11, Y - 1, 1, 1, "#8a2a22");   // handle
    R(X + 1, Y, 14, 8, "#c8553d"); R(X + 1, Y + 7, 14, 1, "#8a2a22");
    R(X + 2, Y + 2, 6, 5, INK); for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) R(X + 3 + c * 2, Y + 3 + r * 2, 1, 1, "#6b5040");   // grille
    R(X + 9, Y + 2, 5, 2, e.night && !e.asleep ? "#ffe27a" : "#f2c14e"); R(X + 10 + Math.round(Math.sin(t / 5000) * 1.5 + 1.5), Y + 2, 1, 2, "#8a2a22");   // dial
    R(X + 9, Y + 5, 2, 2, "#f1ecd8"); R(X + 12, Y + 5, 2, 2, "#f1ecd8");                  // knobs
    if (e.rain) soft(0.4, () => { R(X, Y - 3, 16, 12, "#d8e8f0"); R(X + 1, Y - 3, 3, 1, "#ffffff"); });   // a plastic bag over it
    if (e.asleep) return;
    for (let k = 0; k < 2; k++) {                                                        // notes
      const p = (t / 2400 + k * 0.5) % 1, nx = X + 5 + k * 4 + Math.round(Math.sin(p * 6 + k) * 2), ny = Y - 6 - p * 9, c = k ? "#f8f2e0" : "#f2c14e";
      g.globalAlpha = 0.75 * (1 - p); R(nx, ny + 3, 2, 2, c); R(nx + 1, ny, 1, 3, c); R(nx + 2, ny, 1, 2, c); g.globalAlpha = 1;
    }
  });

  // a split-bamboo pipe on a forked stick pours into a stone basin on hot afternoons; otherwise it drips
  Decor.add("decor:sty_shower", "under", (t, x0, y0, w, h, e) => {
    const bx = x0 + 21, by = y0 + 119, sx = x0 + 20;
    const run = !e.asleep && (e.t_out > 28 || (e.m >= 720 && e.m < 960));
    soft(0.3, () => ell(bx + 2, by + 2, 9, 6, SH));
    ell(bx, by, 9, 6, "#9a9a90"); ell(bx, by - 1, 7.5, 4.5, "#c0c0b8"); ell(bx, by, 6.5, 3.8, "#3d84c4"); R(bx - 4, by - 2, 3, 1, "#7fc0ee");
    R(x0 + 10, y0 + 100, 2, 14, "#7a5530"); R(x0 + 9, y0 + 97, 1, 3, "#7a5530"); R(x0 + 12, y0 + 98, 1, 3, "#7a5530");   // the forked stick
    R(x0, y0 + 97, 12, 3, BAMBOO); R(x0 + 12, y0 + 98, 9, 3, BAMBOO);                   // the pipe, falling a step
    R(x0, y0 + 98, 12, 1, NODE); R(x0 + 12, y0 + 99, 9, 1, NODE); R(x0 + 6, y0 + 97, 1, 3, NODE); R(x0 + 15, y0 + 98, 1, 3, NODE);
    const ring = (p, n) => soft(0.6 * (1 - p), () => { const r = 1 + p * 5; for (let k = 0; k < n; k++) { const a = k / n * 6.283; R(bx - 1 + Math.cos(a) * r, by + Math.sin(a) * r * 0.55, 1, 1, "#bfe3ff"); } });
    if (run) {
      soft(0.7, () => R(sx - 1, y0 + 101, 2, 16, "#bfe3ff"));
      soft(0.75, () => { for (let k = 0; k < 3; k++) R(sx - 1 + (k % 2), y0 + 101 + ((t / 40 + k * 5) % 15), 1, 2, "#ffffff");
        for (let k = 0; k < 2; k++) { const p = (t / 500 + k / 2) % 1, d = k ? 1 : -1; R(sx + d * (1 + p * 5), by - 2 - Math.sin(p * Math.PI) * 4, 1, 1, "#d8f0ff"); } });
      ring((t / 900) % 1, 10); ring((t / 900 + 0.5) % 1, 10);
      if (e.dl > 0.6 && !e.rain) soft(0.35, () => { for (let k = 0; k < 4; k++) { const p = (t / 1300 + k / 4) % 1; R(sx + 1 + k % 2 * 2 + p * 3, y0 + 112 - p * 8, 1, 1, "#ffffff"); } });   // mist in the sun
    } else {
      const q = (t % 2000) / 2000;
      if (q < 0.35) soft(0.75, () => R(sx - 1, y0 + 101 + q / 0.35 * 15, 1, 2, "#bfe3ff"));
      else if (q < 0.65) ring((q - 0.35) / 0.3, 8);
    }
  });

  // ------------------------------------------------------------------ the barn
  // a dome of rice straw on planks, a pitchfork leaning on it, a sparrow who thinks it's hers
  Decor.add("decor:barn_hay", "under", (t, x0, y0, w, h, e) => {
    const cx = x0 + 25, cy = y0 + 112;
    soft(0.3, () => ell(cx + 3, cy + 10, 16, 4, SH));
    R(x0 + 10, y0 + 120, 30, 4, "#8a6a3a"); R(x0 + 10, y0 + 120, 30, 1, "#b08a5a"); for (let x = 16; x < 40; x += 7) R(x0 + x, y0 + 121, 1, 3, "#6b4f2a");   // planks
    const D = [cx, cy, 15, 11];
    ell(cx, cy, 15, 11, "#a88040"); ell(cx - 2, cy - 2, 14, 10, "#c8a860", D); ell(cx - 6, cy - 6, 6, 3, "#dcc078", D);   // shade, body, sunlit top
    for (let j = -9; j <= 9; j += 2) {                                                   // straw strokes, inside the dome
      const half = 14 * Math.sqrt(1 - (j / 11.5) ** 2);
      for (let i = -half + ((j + 9) % 4 ? 1 : 3); i < half - 2; i += 4) R(cx + i, cy + j, 2, 1, (i + j) % 8 > 3 ? "#dcc078" : "#b08848");
    }
    R(cx - 12, cy + 7, 24, 1, "#b08848");                                               // the skirt
    R(cx, y0 + 97, 1, 5, "#7a5530"); R(cx - 2, y0 + 101, 5, 2, "#b08848");                // the pole through the top, its tie
    if (e.rain) soft(0.45, () => ell(cx, cy, 15, 11, "#6b5a3a", [cx, cy - 9, 18, 10]));   // a wet, dark top
    for (let j = 0; j < 22; j++) R(x0 + 41 - j * 0.3, y0 + 125 - j, 1, 1, "#a8865a");   // the pitchfork
    R(x0 + 33, y0 + 103, 5, 1, "#9aa5af"); for (let k = 0; k < 3; k++) R(x0 + 33 + k * 2, y0 + 99, 1, 4, "#9aa5af");
    const top = y0 + 101;
    if (e.wind > 3) soft(0.75, () => { const s = Math.cos(e.wind_dir * Math.PI / 180) < 0 ? -1 : 1;
      for (let k = 0; k < 3; k++) { const p = (t / 1800 + k / 3) % 1; g.globalAlpha = 0.75 * (1 - p); R(cx + s * p * 26, top + 2 - Math.sin(p * Math.PI) * 5 + p * 7, 2, 1, "#e8c35a"); } });
    if (!day(e) || e.rain) return;
    const seg = Math.floor(t / 1600), q = (t % 1600) / 1600, spot = n => [-6, 0, 6][Math.floor(hash(n + 11) * 3)];
    const a = spot(seg - 1), b = spot(seg), p = Math.min(1, q / 0.2), dx = a + (b - a) * p;
    const sy = cy - 11 * Math.sqrt(1 - (dx / 15) ** 2) - Math.sin(p * Math.PI) * (a !== b ? 3 : 0), peck = q > 0.3 && Math.floor(t / 250) % 3 === 0 ? 1 : 0;
    g.save(); g.translate(Math.round(cx + dx), Math.round(sy)); if (b < a || (a === b && seg % 2)) g.scale(-1, 1);
    R(-2, -3, 4, 3, "#8a6a3a"); R(-2, -3, 3, 1, "#6b4f2a"); R(-3, -4, 1, 2, "#5a3e28");   // a sparrow
    R(1, -5 + peck * 2, 2, 2, "#6b4f2a"); R(3, -4 + peck * 2, 1, 1, "#f2a03a");
    g.restore();
  });

  // the barn's front wall painted by the kids of SD Molao: the sea, the hill, the blue bus, a lamp facing the water.
  // Registered before the swallows' cups and the lantern, so they hang in front of the painting
  Decor.add("decor:barn_mural", "under", (t, x0, y0, w, h, e) => {
    const Y = y0 + 61, bob = Math.floor(t / 900) % 2;
    // left panel, x 12..44: sky, sun, sea, a boat, the lamp on the shore
    R(x0 + 12, Y, 33, 3, "#a6d6f2"); R(x0 + 12, Y + 3, 33, 4, "#3d84c4");
    for (let x = 13; x < 44; x += 5) R(x0 + x + (Math.floor(t / 1200) % 2), Y + 3, 2, 1, "#5aa9e6");
    R(x0 + 26, Y, 3, 2, "#f2c14e");
    R(x0 + 13, Y + 3 + bob, 6, 2, "#8a2a22"); R(x0 + 15, Y + bob, 1, 3, "#f1ecd8"); R(x0 + 16, Y + bob, 2, 2, "#f1ecd8");
    R(x0 + 38, Y + 3, 6, 4, "#d8c090");                                                 // the beach
    const lamp = e.lampNight ? (Math.floor(t / 220) % 2 ? "#fff4c0" : "#f2a03a") : "#ffe27a";
    R(x0 + 41, Y + 1, 1, 3, "#3a3438"); R(x0 + 40, Y, 3, 1, lamp);
    // right panel, x 72..104: the green hill and the blue bus on the road
    R(x0 + 72, Y, 33, 7, "#a6d6f2");
    for (let x = 0; x < 33; x++) { const hh = Math.round(2 + 3 * Math.sin(x / 33 * Math.PI) + Math.sin(x / 4) * 0.6); R(x0 + 72 + x, Y + 5 - hh, 1, hh, "#4fa84a"); }
    R(x0 + 72, Y + 5, 33, 2, "#8a7350");
    const bus = x0 + 88 + ((Math.floor(t / 1500)) % 2);
    R(bus, Y + 2, 9, 3, "#2a4a9a"); for (let k = 0; k < 3; k++) R(bus + 1 + k * 3, Y + 2, 2, 1, "#bfe3ff");
    R(bus + 1, Y + 5, 1, 1, "#1d232a"); R(bus + 6, Y + 5, 1, 1, "#1d232a");
    if (e.lampNight) soft(0.6, () => sparkle(t, x0 + 41, Y, 1));
  });

  // mud cups under the front eave; swallows dart out over the yard by day and are home by dusk
  const CUPS = [20, 34, 82, 96], FLY = [[0, 1], [2, 1], [3, -1]];
  Decor.add("decor:barn_swallows", "over", (t, x0, y0, w, h, e) => {
    const Y = y0 + 60, out = e.dl > 0.3 && !e.asleep && !e.storm;
    const head = cx => { R(x0 + cx - 1, Y - 2, 3, 2, "#1e2a4a"); R(x0 + cx, Y - 1, 1, 1, "#e0574b"); };
    if (!e.storm && !out) for (let k = 0; k < FLY.length; k++) head(CUPS[FLY[k][0]]);
    for (let k = 0; k < FLY.length && out; k++) {
      const [ci, side] = FLY[k], cx = x0 + CUPS[ci], P = 5200 + k * 900, p = (t / P + k * 0.33) % 1;
      if (p < 0.2) { head(CUPS[ci]); continue; }
      const th = (p - 0.2) / 0.8 * 6.283, bx = cx + side * 30 * (1 - Math.cos(th)) + Math.sin(th * 3) * 3;
      const by = Y + 2 + (44 + k * 10) * Math.sin(th / 2) + 9 * Math.sin(th), up = Math.floor(t / 70 + k) % 2;
      R(bx - 1, by, 3, 1, "#1e2a4a"); R(bx, by + 1, 1, 1, "#e0574b");
      R(bx - 3, by + (up ? -1 : 1), 2, 1, "#1e2a4a"); R(bx + 2, by + (up ? -1 : 1), 2, 1, "#1e2a4a");
    }
  });
  Decor.add("decor:barn_swallows", "under", (t, x0, y0) => {     // the cups sit on the wall, so cows walk in front of them
    const Y = y0 + 60;
    for (const c of CUPS) { const cx = x0 + c; R(cx - 3, Y, 6, 2, "#8a7350"); R(cx - 2, Y + 2, 4, 1, "#8a7350"); R(cx - 2, Y, 1, 1, "#a8916a"); R(cx + 1, Y + 1, 1, 1, "#a8916a"); }
  });

  // a coconut-husk brush on a post; it turns when a cow leans in for a scratch
  Decor.add("decor:barn_brush", "under", (t, x0, y0, w, h, e) => {
    const bx = x0 + 136, by = y0 + 103, list = Decor.herd("barn"), M = Decor.mem("barn_brush");
    let near = false;
    for (let i = 0; i < list.length; i++) if (Math.abs(list[i].x - bx) < 26 && Math.abs(list[i].y - (y0 + 122)) < 12) { near = true; break; }
    const idle = hash(Math.floor(t / 5000) + 3) > 0.7, spin = near ? 5 : idle ? 1.5 : 0;
    if (!e.frozen) M.a = ((M.a || 0) + frameDt * spin) % 6.283;
    soft(0.3, () => ell(bx + 3, y0 + 125, 7, 2, SH));
    R(bx - 3, y0 + 123, 7, 2, "#5a3e28"); R(bx - 1, by + 2, 3, 22, "#7a5530"); R(bx, by + 5, 1, 16, "#5a3e28");   // the post
    disc(bx, by, 6, "#a8784a");
    for (let k = 0; k < 12; k++) { const q = M.a + k * 0.5236; R(bx + Math.cos(q) * 6.4, by + Math.sin(q) * 6.4, 1, 1, "#a8784a"); }   // bristly rim
    for (let k = 0; k < 8; k++) { const q = M.a + k * 0.785, r = k % 2 ? 4.5 : 2.5; R(bx + Math.cos(q) * r, by + Math.sin(q) * r, 1, 1, "#c9a36a"); }
    R(bx - 1, by - 1, 2, 2, "#5d6672");
    if (spin) soft(0.75, () => { for (let k = 0; k < 2; k++) { const p = (t / 900 + k / 2) % 1; R(bx - 5 + k * 9 + Math.sin(p * 6) * 2, by + 5 + p * 16, 1, 1, "#c9a36a"); } });
  });

  // a hurricane lamp by the barn door, lit at dusk; moths come from three fields away
  const lanternSway = (t, e) => e.storm ? Math.round(Math.sin(t / 220) * 1.5) : e.wind > 10 ? Math.round(Math.sin(t / 400) * 0.8) : 0;
  Decor.add("decor:barn_lantern", "under", (t, x0, y0, w, h, e) => {
    const X = x0 + 72, Y = y0 + 50, sw = lanternSway(t, e), lit = e.night, s2 = Math.round(sw / 2);
    R(X, Y + 1, 5, 1, "#3a3438"); R(X, Y, 1, 3, "#3a3438"); R(X + 4, Y + 2, 1, 2, "#3a3438");   // the bracket and hook
    R(X + 3 + s2, Y + 4, 3, 1, "#5d6672");                                                // the handle
    R(X + 2 + sw, Y + 5, 5, 2, "#5d6672");                                                // the cap
    R(X + 2 + sw, Y + 7, 5, 4, lit ? "#ffe27a" : "#9aa5af");                               // the glass
    if (lit) R(X + 4 + sw, Y + 8, 1, 2, hash(Math.floor(t / 120)) > 0.5 ? "#f2a03a" : "#fff4c0");
    else { R(X + 3 + sw, Y + 7, 1, 2, "#cfd3d6"); R(X + 4 + sw, Y + 9, 1, 1, INK); }
    R(X + 2 + sw, Y + 7, 1, 4, "#5d6672"); R(X + 6 + sw, Y + 7, 1, 4, "#5d6672");         // the wire guard
    R(X + 1 + sw, Y + 11, 7, 2, "#5d6672"); R(X + 2 + sw, Y + 13, 5, 1, "#3a3438");       // the fuel tank
  });
  Decor.add("decor:barn_lantern", "light", (t, x0, y0, w, h, e) => {
    if (!e.night) return;
    const cx = x0 + 76 + lanternSway(t, e), cy = y0 + 59, f = 0.85 + 0.15 * hash(Math.floor(t / 120));
    e.glow(cx, cy, 14, "#ffcf6a", 0.3 * f * (e.lampNight ? 1.3 : 1));
    for (let k = 0; k < 3; k++) { const q = t / (500 + k * 130) + k * 2.1; e.glow(cx + Math.cos(q) * (6 + k * 2), cy + Math.sin(q * 1.3) * (4 + k), 0, "#fff4c0", 0.45); }
  });

})();
