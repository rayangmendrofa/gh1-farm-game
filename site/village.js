// The village round the farm: a stretch of north Nias, after the Nias Utara infrastructure map.
// The sea is to the north and west; Lahewa harbour sits in a western bay, Lotu (the district town) in the middle,
// Tuhemberua by the rice paddies on the north-east coast. The main road runs east to the farm.
// Everything here is original pixel art drawn in code. Shared helpers (g, R, disc, mix, hash, text, pat, textures,
// treeSprite, canvas2, paintOn, herd, S, META, send, openPop, toast, guide) come from app.js.
(() => {
  const W = 1600, H = 1120, BGM = 160, CELL = 4;

  // ------------------------------------------------------------------ the land
  const LAND0 = [[W + BGM, 150], [1600, 150], [1530, 135], [1460, 160], [1390, 140], [1320, 110], [1250, 125], [1200, 95], [1150, 118], [1080, 150],
    [1010, 128], [950, 90], [900, 105], [860, 150], [800, 175], [730, 160], [660, 175], [600, 200], [540, 185], [480, 215], [420, 205],
    [360, 245], [300, 265], [250, 250], [200, 285], [160, 330], [130, 390], [150, 450], [120, 510], [140, 570], [190, 610], [240, 625],
    [290, 640], [330, 668], [355, 705], [345, 745], [300, 770], [240, 778], [180, 800], [140, 860], [150, 930], [120, 1000], [160, 1060],
    [190, 1120], [200, H + BGM], [W + BGM, H + BGM]];
  const edge = ([x, y]) => x >= W || y >= H;
  const LAND = [];                                  // a ragged coastline: every sea edge split up and nudged
  LAND0.forEach((a, i) => {
    const b = LAND0[(i + 1) % LAND0.length];
    LAND.push(a);
    if (edge(a) && edge(b)) return;
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14));
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], len = Math.hypot(nx, ny) || 1;
    for (let k = 1; k < n; k++) {
      const q = k / n, d = (hash(i * 31 + k) - 0.5) * 9;
      LAND.push([a[0] + (b[0] - a[0]) * q + nx / len * d, a[1] + (b[1] - a[1]) * q + ny / len * d]);
    }
  });
  const COAST = LAND.filter(p => !edge(p));
  const ISLETS = [[[505, 92], [540, 80], [570, 96], [552, 116], [514, 114]], [[60, 640], [86, 600], [104, 650], [92, 720], [66, 700]]];
  const RIVER = [[825, 790], [805, 700], [770, 620], [790, 540], [745, 470], [725, 390], [700, 300], [690, 230], [680, 168]];
  const ROADS = [
    {w: 18, kind: "tar", pts: [[W + BGM, 830], [1470, 830], [1360, 800], [1250, 770], [1150, 745], [1060, 728], [960, 722], [860, 712], [760, 712], [640, 706], [520, 702], [420, 702], [368, 706]]},
    {w: 14, kind: "tar", pts: [[1250, 770], [1252, 660], [1260, 560], [1268, 460], [1278, 360], [1290, 258]]},     // north to Tuhemberua, east of the terminal
    {w: 12, kind: "dirt", pts: [[1066, 735], [1066, 830], [1058, 920], [1044, 1000], [1034, H + BGM]]},          // south to Afulu, between the market and the toko
    {w: 10, kind: "dirt", pts: [[580, 705], [582, 620], [600, 540], [630, 476]]},                                 // up to the Yasokhi cottage
    {w: 9, kind: "dirt", pts: [[586, 600], [548, 520], [510, 450], [494, 402]]},                                  // and on to Pak Darto's hut
    {w: 10, kind: "dirt", pts: [[560, 704], [560, 800], [560, 880]]},                                             // down to Pak Jeremy's
    {w: 9, kind: "dirt", pts: [[1266, 480], [1232, 478], [1216, 470]]},                                           // Bu Sari's gate
    {w: 9, kind: "dirt", pts: [[1288, 262], [1252, 252], [1240, 244]]},                                           // Tuhemberua lane
  ];
  const FOREST = [
    [[640, 800], [760, 795], [880, 845], [905, 940], [870, 1060], [740, 1100], [660, 1060], [648, 960]],
    [[1300, 480], [1460, 470], [1580, 500], [W + BGM, 490], [W + BGM, 720], [1480, 760], [1380, 730], [1320, 620]],
    [[185, 420], [280, 385], [380, 425], [400, 520], [330, 600], [230, 590], [175, 520]],
    [[820, 200], [900, 180], [985, 230], [965, 320], [885, 360], [812, 300]],
  ];
  const BRIDGE = [788, 694, 36, 26], JETTY = [266, 726, 92, 8];
  const PADDY = [1312, 192, 228, 228], FIELD = [428, 950, 212, 90], PASTURE = [1070, 930, 180, 120];
  const PLAZA = [950, 642, 200, 62], QUAY = [356, 678, 124, 92];

  // ------------------------------------------------------------------ buildings and props: [x, y, w, h]
  const B = {
    elder: [1000, 566, 84, 72], terminal: [1160, 682, 80, 42], market: [946, 750, 96, 44], toko: [1090, 748, 58, 52],
    bengkel: [862, 748, 72, 50], lotu1: [892, 590, 44, 40], lotu2: [1160, 600, 44, 40], lotu3: [1282, 624, 44, 40],
    cottage: [608, 430, 58, 44], dodo: [420, 626, 52, 44], lahewa1: [484, 632, 40, 36], lahewa2: [452, 772, 44, 34], stall: [396, 746, 44, 26],
    sari: [1190, 430, 52, 40], hut: [470, 360, 48, 40], jeremy: [456, 878, 72, 48], shop: [598, 852, 42, 32], tractor: [570, 902, 40, 34],
    ranch: [1084, 846, 48, 40], barn: [1140, 856, 80, 58], sty: [1228, 852, 80, 56], tuhe1: [1196, 178, 40, 32], tuhe2: [1210, 222, 36, 28],
    lighthouse: [206, 296, 14, 20], hombo: [1102, 650, 32, 24], stones: [960, 650, 28, 16],
  };
  const HIVES = [[540, 300], [558, 294], [576, 302], [594, 296]];
  const GROVE = [[436, 284], [604, 270], [448, 330], [620, 330], [530, 262], [580, 350]];
  const LAMPS = [[956, 712], [1146, 712], [856, 742], [1274, 748], [430, 696], [1300, 270], [1076, 744], [586, 696]];
  const STOPS = {                                   // bus stops: where you stand, and where the bus drops you
    lotu: {title: "Lotu terminal", sign: [1150, 733], at: [1200, 752]},
    lahewa: {title: "Lahewa harbour", sign: [432, 684], at: [440, 712]},
    tuhemberua: {title: "Tuhemberua", sign: [1292, 248], at: [1278, 272]},
    farmroad: {title: "Farm road", sign: [1556, 812], at: [1540, 832]},
  };
  const SIGNS = [
    {key: "sign:farm", at: [1586, 810], lines: ["YOUR", "FARM >"], verb: "Walk home to the farm", run: () => Farmer.travel("farm")},
    {key: "sign:south", at: [1054, 1094], lines: ["AFULU", "v"], verb: "Read the sign: Afulu", run: () => toast("The road south runs on to Afulu and the city. It's a long way: the village bus only goes round the north.")},
  ];
  const FENCE = (() => {                            // the Zebua pasture fence, with a gate on the west side
    const [x, y, w, h] = PASTURE;
    return [[x, y, w, 2], [x, y + h - 2, w, 2], [x + w - 2, y, 2, h], [x, y, 2, 40], [x, y + 64, 2, h - 64]];
  })();

  // ------------------------------------------------------------------ the people and where they hang around
  const PEOPLE = [
    {o: "faogoli", id: "faogoli", day: [1080, 692], night: [1042, 650], r: 16},
    {o: "yasokhi", id: "yasokhi", day: [690, 488], night: [640, 486], r: 6},
    {o: "ina_yasokhi", id: "yasokhi", day: [604, 492], night: [626, 486], r: 10},
    {o: "rozi", id: "yasokhi", day: [580, 420], night: null, r: 34, kid: true, kite: true},
    {o: "lina", id: "yasokhi", day: [548, 452], night: null, r: 30, kid: true},
    {o: "dodo", id: "dodo", day: [322, 732], night: [446, 684], r: 12},
    {o: "dodo_kid", id: "dodo", day: [378, 690], night: null, r: 22, kid: true},
    {o: "zebua", id: "zebua", day: [1118, 926], night: [1090, 894], r: 14},
    {o: "ita", id: "zebua", day: [1160, 990], night: null, r: 24},
    {o: "hendra", id: "hendra", day: [1118, 812], night: [1118, 812], r: 8},
    {o: "mawar", id: "mawar", day: [1004, 806], night: null, r: 22},
    {o: "jeremy", id: "jeremy", day: [626, 930], night: [494, 934], r: 16},
    {o: "halawa", id: "halawa", day: [1214, 746], night: [1214, 746], r: 8},
    {o: "sari", id: "sari", day: [1400, 300], night: [1216, 480], r: 22},
    {o: "darto", id: "darto", day: [560, 332], night: [494, 406], r: 16},
    {o: "yuni", id: "yuni", day: [898, 812], night: [898, 812], r: 10},
  ];
  const HOME = {faogoli: "elder", yasokhi: "cottage", dodo: "dodo", zebua: "ranch", hendra: "toko", mawar: "market", jeremy: "jeremy",
                halawa: "terminal", sari: "sari", darto: "hut", yuni: "bengkel"};
  const WHERE = {faogoli: "Lotu, the stone-jumping square", yasokhi: "the cottage by the river", dodo: "Lahewa harbour",
                 zebua: "the ranch south of Lotu", hendra: "his trading post in Lotu", mawar: "Pasar Lotu, the market",
                 jeremy: "the hill farm south-west", halawa: "the Lotu bus terminal", sari: "the paddies at Tuhemberua",
                 darto: "the grove up the hill", yuni: "her workshop in Lotu"};
  const st = PEOPLE.map(p => ({...p, x: p.day[0], y: p.day[1], tx: p.day[0], ty: p.day[1], dir: "down", dist: 0, moving: false, next: 0, shown: true}));

  // ------------------------------------------------------------------ geometry helpers
  function inPoly(poly, x, y) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function segDist(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l));
    return Math.hypot(x - a[0] - q * dx, y - a[1] - q * dy);
  }
  const lineDist = (pts, x, y) => { let d = Infinity; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, y, pts[i], pts[i + 1])); return d; };
  const inR = ([rx, ry, rw, rh], x, y, m = 0) => x >= rx - m && x <= rx + rw + m && y >= ry - m && y <= ry + rh + m;
  const night = () => S.clock_min < 7 * 60 || S.clock_min >= 18 * 60;

  // ------------------------------------------------------------------ the little things: palms on the coast, bushes, flowers, rocks
  const DECOR = (() => {
    const out = [], free = (x, y, m) => inPoly(LAND, x, y) && !FOREST.some(f => inPoly(f, x, y))
      && !ROADS.some(r => lineDist(r.pts, x, y) < r.w / 2 + m) && lineDist(RIVER, x, y) > 12 + m
      && !Object.values(B).some(r => inR(r, x, y, 10 + m)) && ![PADDY, FIELD, PASTURE, PLAZA, QUAY, JETTY, BRIDGE].some(r => inR(r, x, y, 6 + m))
      && ![...GROVE, ...HIVES, ...LAMPS].some(([px, py]) => Math.hypot(px - x, py - y) < 16 + m)
      && !Object.values(STOPS).some(s => Math.hypot(s.sign[0] - x, s.sign[1] - y) < 18) && !SIGNS.some(s => Math.hypot(s.at[0] - x, s.at[1] - y) < 18);
    const sea = (x, y, r) => [[r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dy]) => !inPoly(LAND, x + dx, y + dy));
    for (let i = 0; i < 1800; i++) {
      const x = 8 + hash(i * 3.1 + 1) * (W - 16), y = 8 + hash(i * 5.7 + 2) * (H - 16), k = hash(i * 1.3 + 9);
      if (!free(x, y, 4)) continue;
      const coast = sea(x, y, 34);
      const kind = coast ? (k < 0.55 ? "palm" : k < 0.75 ? "rock" : "tuft") : k < 0.08 ? "palm" : k < 0.32 ? "bush" : k < 0.52 ? "flowers" : k < 0.58 ? "rock" : "tuft";
      if ((kind === "palm" || kind === "bush") && out.some(d => Math.hypot(d[1] - x, d[2] - y) < 14)) continue;
      if (kind === "palm" && (!free(x, y, 16) || Object.values(B).some(r => inR(r, x, y, 26)))) continue;   // crowns stay clear of roads and roofs
      out.push([kind, Math.round(x), Math.round(y), i]);
    }
    return out.sort((a, b) => a[2] - b[2]);
  })();
  function palm(x, y, i) {                          // a coconut palm, leaning a little away from the wind
    const lean = (hash(i) - 0.5) * 10, h = 22 + hash(i + 3) * 8;
    shadow(x - 8 + lean, y - 1, 18, 3);
    for (let k = 0; k < h; k++) { const q = k / h, px = x + lean * q * q; R(px, y - k, 3, 1, k % 4 ? "#9a7a4e" : "#7a5a36"); R(px + 2, y - k, 1, 1, "#6b4f2a"); }
  }
  const PALMS = DECOR.filter(d => d[0] === "palm").map(([, x, y, i]) => ({x: x + (hash(i) - 0.5) * 10 + 1, y: y - (22 + hash(i + 3) * 8), i, foot: y}));
  const CROWNS = [];
  function crown(v) {                               // a palm crown, finished like the rest; it sways live in the wind
    if (CROWNS[v]) return CROWNS[v];
    const c = canvas2(40, 28);
    paintOn(c, () => {
      for (let f = 0; f < 7; f++) {
        const a = f / 7 * Math.PI * 2 + hash(v * 13 + f) * 0.4, len = 10 + hash(v * 7 + f) * 4;
        for (let r = 0; r < len; r++) { const droop = (r / len) * (r / len) * 5; R(20 + Math.cos(a) * r, 12 + Math.sin(a) * r * 0.55 + droop, 2, 2, r < len * 0.5 ? "#3e8f3a" : "#5aa84a"); }
      }
      R(18, 12, 2, 2, "#7a5a20"); R(21, 13, 2, 2, "#8a6a28"); R(19, 14, 2, 2, "#6b4f1a");
    });
    return CROWNS[v] = gelasPass(c);
  }
  function decor() {
    for (const [kind, x, y, i] of DECOR) {
      if (kind === "palm") palm(x, y, i);
      else if (kind === "bush") { shadow(x - 7, y + 2, 15, 3); disc(x, y - 2, 6, "#2f6e2c"); disc(x - 3, y - 3, 4, "#3e8f3a"); disc(x + 3, y - 4, 3, "#4fa84a"); R(x - 2, y - 6, 2, 1, "#7cc86a"); if (hash(i) > 0.6) for (let k = 0; k < 3; k++) R(x - 4 + k * 3, y - 3 + (k % 2) * 2, 1, 1, ["#e0574b", "#f2c14e", "#f1ecd8"][k]); }
      else if (kind === "flowers") for (let k = 0; k < 5; k++) { const fx = x + (hash(i + k) - 0.5) * 12, fy = y + (hash(i + k + 7) - 0.5) * 8; R(fx, fy, 1, 2, "#3e8f3a"); R(fx - 1, fy - 1, 2, 2, ["#f2c14e", "#e0574b", "#c58be0", "#f1ecd8", "#ff9fb0"][(i + k) % 5]); }
      else if (kind === "rock") { const w = 4 + hash(i) * 5 | 0; R(x, y, w, 3, "#8a8a80"); R(x + 1, y - 1, w - 2, 1, "#a8a89e"); R(x + 1, y, 2, 1, "#c0c0b8"); }
      else { R(x, y, 1, 3, "#2f6e2c"); R(x + 2, y - 1, 1, 4, "#3e8f3a"); R(x + 4, y, 1, 3, "#2f6e2c"); }
    }
  }

  // ------------------------------------------------------------------ where you can walk (a 4-pixel grid, like the farm's)
  let MASK = null;
  const GW = W / CELL, GH = H / CELL;
  function mask() {
    if (MASK) return MASK;
    MASK = new Uint8Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = i * CELL + 2, y = j * CELL + 2;
      if (inR(JETTY, x, y)) continue;
      let block = !inPoly(LAND, x, y);
      if (!block && lineDist(RIVER, x, y) < 8 && !inR(BRIDGE, x, y)) block = true;
      if (!block && FOREST.some(f => inPoly(f, x, y)) && !ROADS.some(r => lineDist(r.pts, x, y) < r.w / 2 + 3)) block = true;
      if (block) MASK[j * GW + i] = 1;
    }
    return MASK;
  }
  const blocked = (x, y) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= GW || j >= GH || mask()[j * GW + i] === 1; };
  function solids() {
    const out = Object.entries(B).map(([k, r]) => k === "hombo" || k === "stones" ? r : [r[0], r[1], r[2], r[3]]);
    for (const [x, y] of HIVES) out.push([x, y, 10, 8]);
    for (const [kind, x, y] of DECOR) if (kind === "palm" || kind === "bush") out.push([x - 1, y - 2, 4, 3]);
    for (const [x, y] of GROVE) out.push([x - 2, y + 4, 5, 4]);
    for (const [x, y] of LAMPS) out.push([x - 1, y - 2, 3, 3]);
    for (const s of Object.values(STOPS)) out.push([s.sign[0] - 1, s.sign[1] - 2, 3, 3]);
    for (const s of SIGNS) out.push([s.at[0] - 1, s.at[1] - 2, 3, 3]);
    return out.concat(FENCE);
  }

  // ------------------------------------------------------------------ drawing: the ground, cached once
  let cache = null, cacheKey = "";
  const poly = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
  const stroke = (pts, w, c, dash) => { poly(pts); g.lineWidth = w; g.strokeStyle = c; g.lineJoin = g.lineCap = "round"; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
  function ground() {
    const key = green().join();
    if (cache && key === cacheKey) return cache;
    cacheKey = key;
    const T = textures(), G = green();
    cache = cache || canvas2(W + 2 * BGM, H + 2 * BGM);
    paintOn(cache, () => {
      g.save(); g.translate(BGM, BGM);
      R(-BGM, -BGM, W + 2 * BGM, H + 2 * BGM, "#2b6eae");
      g.globalAlpha = 0.35; g.fillStyle = pat(T.water); g.fillRect(-BGM, -BGM, W + 2 * BGM, H + 2 * BGM); g.globalAlpha = 1;
      for (const isl of ISLETS.concat([COAST])) {                     // shallows round every shore
        const closed = isl !== COAST;
        poly(isl); if (closed) g.closePath(); g.lineJoin = "round";
        g.lineWidth = 44; g.strokeStyle = "#3f8ccc"; g.stroke(); g.lineWidth = 22; g.strokeStyle = "#62aee0"; g.stroke();
      }
      for (const isl of ISLETS) { poly(isl); g.closePath(); g.fillStyle = "#e0cf9a"; g.fill(); g.lineWidth = 0; }
      for (const isl of ISLETS) { const c = isl.reduce((a, p) => [a[0] + p[0] / isl.length, a[1] + p[1] / isl.length], [0, 0]); treeSprite(c[0], c[1], 9); }
      poly(LAND); g.closePath(); g.fillStyle = pat(T.grass); g.fill();
      g.save(); poly(LAND); g.closePath(); g.clip();                  // a sandy beach inside the coastline
      stroke(COAST, 18, "#e2d19c"); stroke(COAST, 6, "#cdb67c");
      for (let i = 0; i < 260; i++) { const p = COAST[i % COAST.length]; R(p[0] + (hash(i) - 0.5) * 10, p[1] + (hash(i + 3) - 0.5) * 10, 1, 1, "#f2e6c0"); }
      g.restore();
      for (let i = 0; i < 160; i++) {                                // gentle hills: darker patches on the slopes
        const x = 160 + hash(i * 3 + 1) * 1400, y = 220 + hash(i * 3 + 2) * 880;
        if (!inPoly(LAND, x, y)) continue;
        g.globalAlpha = 0.1; disc(x, y, 10 + Math.round(hash(i) * 18), G[1]); g.globalAlpha = 1;
      }
      // rice paddies at Tuhemberua, Pak Jeremy's field, the Zebua pasture, the paved squares
      { const [x, y, w, h] = PADDY; R(x, y, w, h, "#8a7a4a");
        for (let py = y + 3; py < y + h - 3; py += 29) for (let px = x + 3; px < x + w - 3; px += 38) {
          R(px, py, 35, 26, "#6aa0b8"); R(px, py, 35, 1, "#4a7a90");
          for (let k = 0; k < 40; k++) R(px + 2 + (k % 8) * 4, py + 3 + Math.floor(k / 8) * 5, 1, 2, k % 3 ? "#7cc242" : "#5aa83a");
        } }
      { const [x, y, w, h] = FIELD; R(x, y, w, h, "#6b4a2e");
        for (let py = y + 4; py < y + h; py += 8) { R(x + 2, py, w - 4, 2, "#5a3c24"); for (let px = x + 6; px < x + w - 6; px += 7) R(px, py - 3, 3, 3, hash(px + py) > 0.3 ? "#5aa83a" : "#86c862"); } }
      { const [x, y, w, h] = PASTURE; g.globalAlpha = 0.5; R(x, y, w, h, G[3]); g.globalAlpha = 1; }
      for (const [x, y, w, h] of [PLAZA, QUAY]) {
        R(x, y, w, h, "#a89a82");
        for (let py = y; py < y + h; py += 6) for (let px = x + (py / 6 % 2) * 4; px < x + w; px += 8) R(px, py, 7, 5, hash(px * 3 + py) > 0.5 ? "#b8aa90" : "#a0927a");
        R(x, y + h - 2, w, 2, "#7a6e5a");
      }
      for (const f of FOREST) {                                       // protected forest on the hills
        g.save(); poly(f); g.closePath(); g.clip(); g.fillStyle = pat(T.forest); g.fillRect(-BGM, -BGM, W + 2 * BGM, H + 2 * BGM); g.restore();
        f.forEach((a, i) => { const b = f[(i + 1) % f.length], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12);
          for (let k = 0; k < n; k++) treeSprite(a[0] + (b[0] - a[0]) * k / n + (hash(i * 7 + k) - 0.5) * 6, a[1] + (b[1] - a[1]) * k / n + (hash(i * 9 + k) - 0.5) * 6, 8 + hash(i + k) * 6, treeKind(i * 13 + k)); });
      }
      stroke(RIVER, 16, "#5a6a3a"); stroke(RIVER, 11, "#3d84c4"); stroke(RIVER, 3, "#6ab0e4");   // the river to the north coast
      for (const r of ROADS) {
        if (r.kind === "tar") { stroke(r.pts, r.w + 3, "#3a3d42"); stroke(r.pts, r.w, "#5d6064"); stroke(r.pts, 1, "#e8e4d0", [6, 7]); }
        else { stroke(r.pts, r.w + 2, "#6b5a3e"); g.save(); g.lineWidth = r.w; poly(r.pts); g.strokeStyle = pat(T.dirt); g.lineCap = g.lineJoin = "round"; g.stroke(); g.restore(); }
      }
      { const [x, y, w, h] = BRIDGE; R(x, y + 2, w, h - 4, "#9a9a90"); R(x, y, w, 2, "#7a7a70"); R(x, y + h - 2, w, 2, "#7a7a70"); for (let k = x + 3; k < x + w; k += 6) R(k, y + h / 2, 3, 1, "#e8e4d0"); }
      { const [x, y, w, h] = JETTY; R(x, y + 2, w, h, "#4a3420"); R(x, y, w, h, "#a8865a"); for (let k = x; k < x + w; k += 4) R(k, y, 1, h, "#7a5530"); for (let k = x + 4; k < x + w; k += 18) R(k, y + h, 2, 4, "#5b3b26"); }
      g.restore();
      const objs = canvas2(W + 2 * BGM, H + 2 * BGM);            // the buildings and props get the GelasTinta outline and shading
      const words = textLater = [];
      try { paintOn(objs, () => { g.translate(BGM, BGM); drawStatic(); }); } finally { textLater = null; }
      g.drawImage(gelasPass(objs), 0, 0);
      for (const [s, x, y, col, size] of words) text(s, x, y, col, size);
    });
    return cache;
  }

  // ------------------------------------------------------------------ buildings (all original pixel art)
  const shadow = (x, y, w, h) => { g.globalAlpha = 0.28; R(x + 3, y + 4, w, h, "#0b1a10"); g.globalAlpha = 1; };
  function omoHada([x, y, w, h], big) {            // a north-Nias house on posts with diagonal braces and a tall thatched roof
    const ph = Math.round(h * 0.26), bh = Math.round(h * 0.24), by = y + h - ph - bh;
    shadow(x, y + h - ph, w, ph);
    for (let px = x + 2; px < x + w - 2; px += big ? 6 : 8) R(px, y + h - ph, 3, ph, "#5b3b26");
    for (let k = 0; k < ph; k += 2) { R(x + 4 + k, y + h - ph + k, 2, 2, "#7a5530"); R(x + w - 6 - k, y + h - ph + k, 2, 2, "#7a5530"); }   // diagonal braces
    R(x - 2, by, w + 4, bh, "#8a5a2b"); R(x - 2, by, w + 4, 2, "#b07a3a");
    for (let k = by + 4; k < by + bh; k += 3) R(x, k, w, 1, "#74491f");
    for (let k = x + 5; k < x + w - 6; k += 8) R(k, by + 5, 5, 4, "#3a2418");                                  // the louvred front windows
    if (big) for (let k = x + 4; k < x + w - 4; k += 5) R(k, by + bh - 4, 3, 2, "#d8b03a");                       // carved trim
    const top = y, rh = by - top + 3;
    for (let i = 0; i < rh; i++) {                                                                              // the steep roof
      const q = i / rh, half = (w / 2 + 6) * (0.35 + 0.65 * q), cxm = x + w / 2;
      R(cxm - half, top + i, half * 2, 1, i % 3 ? "#6b5434" : "#574228");
      R(cxm - half, top + i, 2, 1, "#8a7048");
    }
    R(x + w / 2 - 6, top - 3, 12, 3, "#3a2a18");
    R(x + w / 2 - 7, top + rh * 0.45, 14, 8, "#8a5a2b"); R(x + w / 2 - 5, top + rh * 0.45 + 2, 10, 4, "#2a1a10");   // the lawa-lawa window
    R(x + w / 2 - 4, y + h - ph - 1, 8, ph + 1, "#6b4f2a"); for (let k = 0; k < ph; k += 3) R(x + w / 2 - 4, y + h - ph + k, 8, 1, "#a8865a");   // steps up
  }
  function house([x, y, w, h], wall, roof) {        // a village house: rendered walls and a zinc roof
    shadow(x, y + 8, w, h - 8);
    R(x, y + h * 0.45, w, h * 0.55, wall); R(x, y + h * 0.45, w, 2, mix(wall, "#ffffff", 0.3));
    R(x + w / 2 - 4, y + h - 13, 8, 13, "#6b4f2a"); R(x + 5, y + h - 14, 8, 6, "#3a5a7a"); R(x + w - 13, y + h - 14, 8, 6, "#3a5a7a");
    R(x + 5, y + h - 14, 8, 1, "#bfe3ff"); R(x + w - 13, y + h - 14, 8, 1, "#bfe3ff");
    for (let i = 0; i < h * 0.5; i++) R(x - 3 + i * 0.25, y + i, w + 6 - i * 0.5, 1, i % 2 ? roof : mix(roof, "#ffffff", 0.18));
    R(x - 3, y + h * 0.5 - 1, w + 6, 2, mix(roof, "#000000", 0.3));
  }
  function stalls([x, y, w, h]) {
    shadow(x, y, w, h);
    for (let k = 0; k < 3; k++) {
      const sx = x + k * (w / 3), sw = w / 3 - 3, cols = [["#c8403a", "#f1ecd8"], ["#3e8f5a", "#f1ecd8"], ["#e8963c", "#f1ecd8"]][k];
      R(sx + 1, y + 12, 2, h - 12, "#7a5530"); R(sx + sw - 2, y + 12, 2, h - 12, "#7a5530");
      R(sx, y + h - 16, sw, 10, "#8a5a2b"); R(sx, y + h - 16, sw, 2, "#a8865a");
      for (let i = 0; i < 6; i++) R(sx + 3 + i * 5, y + h - 20, 4, 4, ["#d8432f", "#7cc242", "#e6b43c", "#f1ecd8", "#8a3a5a", "#4fb06a"][(i + k) % 6]);
      for (let i = 0; i < sw; i += 5) R(sx + i, y, 5, 12, cols[(i / 5) % 2]);
      for (let i = 0; i < sw; i += 5) R(sx + i + 1, y + 12, 3, 2, cols[(i / 5) % 2]);
    }
    sign(x + w / 2 - 22, y - 9, "PASAR LOTU", "#2a1c00", "#f2c14e", 44);
  }
  function sign(x, y, s, fg, bg, w) { R(x, y, w, 9, "#3a2418"); R(x + 1, y + 1, w - 2, 7, bg); text(s, x + 3, y + 7, fg, 6); }
  function toko([x, y, w, h]) {
    shadow(x, y, w, h);
    R(x, y + 8, w, h - 8, "#efe4c8"); R(x, y + 8, w, 2, "#fff4dc");
    for (let k = x + 4; k < x + w - 4; k += 10) R(k, y + 14, 6, 6, "#3a5a7a");
    R(x + 4, y + 26, w - 8, h - 26, "#2a2238");
    for (let r = 0; r < 3; r++) for (let k = 0; k < (w - 12) / 5; k++) R(x + 6 + k * 5, y + 29 + r * 7, 4, 4, ["#e0574b", "#f2c14e", "#5aa9e6", "#6cc37a", "#c58be0"][(k + r) % 5]);
    for (let i = 0; i < 6; i++) R(x - 2, y + i, w + 4, 1, i % 2 ? "#b5402f" : "#c8553d");
    sign(x + 3, y + 18, "TOKO HENDRA", "#f1ecd8", "#8a2a22", w - 6);
    R(x + w - 12, y + h - 8, 10, 8, "#a8865a"); R(x + w - 12, y + h - 8, 10, 2, "#c9a55a");
  }
  function bengkel([x, y, w, h]) {
    shadow(x, y, w, h);
    R(x, y + 8, w, h - 8, "#9aa5af"); R(x + 6, y + 18, w - 24, h - 18, "#1d232a");
    R(x + 10, y + 28, 22, 8, "#e0574b"); R(x + 12, y + 36, 4, 4, "#1d232a"); R(x + 26, y + 36, 4, 4, "#1d232a");   // a motorbike in the bay
    for (let i = 0; i < 8; i++) R(x - 2, y + i, w + 4, 1, i % 2 ? "#4a6a9a" : "#5a7ab0");
    sign(x + 4, y + 10, "BENGKEL YUNI", "#2a1c00", "#f2c230", w - 22);
    for (let k = 0; k < 3; k++) { disc(x + w - 9, y + h - 4 - k * 5, 4, "#1d232a"); R(x + w - 10, y + h - 5 - k * 5, 2, 2, "#5d6672"); }
    R(x + w + 4, y - 18, 3, h + 18, "#7a7a70"); R(x + w, y - 16, 11, 2, "#5d6672"); R(x + w + 2, y - 10, 7, 8, "#9aa5af"); R(x + w + 3, y - 9, 5, 1, "#e0574b");   // pole and transformer
  }
  function terminal([x, y, w, h]) {
    shadow(x, y, w, 12);
    R(x, y, w, 10, "#3e8f5a"); for (let k = x; k < x + w; k += 4) R(k, y, 1, 10, "#2c6a42"); R(x, y + 10, w, 2, "#2c6a42");
    for (const k of [x + 2, x + w - 5]) R(k, y + 12, 3, 8, "#9aa5af");
    R(x + 8, y + 16, 26, 3, "#8a5a2b");
    sign(x + w / 2 - 24, y + 1, "TERMINAL LOTU", "#f1ecd8", "#2c6a42", 48);
    R(x + 6, y + 40, w - 12, 2, "#e8e4d0");                                // the bus bay, painted on the tar
  }
  function bus(x, y) {
    shadow(x, y + 4, 66, 14);
    R(x, y, 66, 18, "#e8963c"); R(x, y, 66, 2, "#f2c14e"); R(x, y + 11, 66, 3, "#3e8f5a");
    for (let k = x + 4; k < x + 60; k += 9) R(k, y + 3, 7, 6, "#bfe3ff");
    R(x + 60, y + 3, 5, 7, "#8fc4ec"); text("NIAS UTARA", x + 10, y + 17, "#2a1c00", 5);
    for (const k of [x + 8, x + 50]) { R(k, y + 16, 8, 5, "#1d232a"); R(k + 3, y + 18, 2, 1, "#9aa5af"); }
  }
  function barn([x, y, w, h]) {
    shadow(x, y, w, h);
    R(x, y + 14, w, h - 14, "#b5402f"); for (let k = x + 4; k < x + w; k += 6) R(k, y + 14, 1, h - 14, "#8a2a22");
    for (let i = 0; i < 16; i++) R(x - 3 + i * 0.6, y + i, w + 6 - i * 1.2, 1, i % 2 ? "#5d6672" : "#7a8590");
    R(x + w / 2 - 12, y + h - 24, 24, 24, "#f1ecd8"); R(x + w / 2 - 10, y + h - 22, 20, 22, "#6b3020");
    for (let k = 0; k < 20; k += 2) { R(x + w / 2 - 10 + k, y + h - 22 + k, 2, 2, "#f1ecd8"); R(x + w / 2 + 8 - k, y + h - 22 + k, 2, 2, "#f1ecd8"); }
    R(x + 6, y + 18, 10, 6, "#f2c14e"); R(x + w - 16, y + 18, 10, 6, "#f2c14e");
  }
  function sty([x, y, w, h]) {
    shadow(x, y, w, h);
    R(x, y + 6, w, h - 6, "#6b4a2e"); R(x + 3, y + 16, w - 6, h - 19, "#5a3a20");
    for (let k = 0; k < 6; k++) R(x + 6 + k * 6, y + 22 + (k % 2) * 4, 5, 3, "#4a2e18");                      // mud
    for (let i = 0; i < 8; i++) R(x - 1, y + i, w + 2, 1, i % 2 ? "#a8865a" : "#c9a55a");
    for (let k = x; k < x + w; k += 5) R(k, y + h - 6, 2, 6, "#7a5530"); R(x, y + h - 5, w, 1, "#a8865a");
  }
  function hut([x, y, w, h]) {                      // a bamboo hut with a thatched roof
    shadow(x, y, w, h);
    R(x + 2, y + 16, w - 4, h - 16, "#c9a55a"); for (let k = x + 4; k < x + w - 4; k += 3) R(k, y + 16, 1, h - 16, "#a8865a");
    R(x + w / 2 - 4, y + h - 12, 8, 12, "#5b3b26");
    for (let i = 0; i < 20; i++) R(x - 4 + i * 0.5, y + i, w + 8 - i, 1, i % 3 ? "#9a7a40" : "#7a5a30");
  }
  function cottage([x, y, w, h]) {
    shadow(x, y, w, h);
    R(x, y + 18, w, h - 18, "#b07a3a"); for (let k = y + 20; k < y + h; k += 3) R(x, k, w, 1, "#8a5a2b");
    R(x + 6, y + h - 10, 12, 10, "#5b3b26"); R(x + w - 20, y + h - 18, 12, 7, "#3a5a7a"); R(x + w - 20, y + h - 18, 12, 1, "#bfe3ff");
    R(x - 4, y + h - 2, w + 8, 3, "#8a6a3a");                                                                   // the porch
    for (let i = 0; i < 20; i++) R(x - 4 + i * 0.4, y + i, w + 8 - i * 0.8, 1, i % 2 ? "#a8553a" : "#c8603f");
    R(x + w - 14, y - 4, 5, 10, "#7a3a2a");                                                                     // chimney
  }
  function stoneHouse([x, y, w, h]) {               // Pak Jeremy's house: a grey stone cottage, a long way from home
    shadow(x, y, w, h);
    R(x, y + 18, w, h - 18, "#9a9a90");
    for (let py = y + 18; py < y + h; py += 4) for (let px = x + (py % 8 ? 0 : 3); px < x + w; px += 6) R(px, py, 5, 3, hash(px + py * 3) > 0.5 ? "#a8a89e" : "#8a8a80");
    R(x + w / 2 - 5, y + h - 14, 10, 14, "#2a4a3a"); R(x + 6, y + h - 16, 10, 7, "#3a5a7a"); R(x + w - 16, y + h - 16, 10, 7, "#3a5a7a");
    for (let i = 0; i < 20; i++) R(x - 3 + i * 0.3, y + i, w + 6 - i * 0.6, 1, i % 2 ? "#4a5060" : "#5a6070");
    R(x + 8, y - 6, 6, 12, "#8a8a80"); R(x + w - 14, y - 6, 6, 12, "#8a8a80");
  }
  function farmShop([x, y, w, h]) {
    shadow(x, y, w, h);
    R(x, y + 10, w, h - 10, "#4a6a4a"); R(x + 4, y + 16, w - 8, h - 20, "#2a3a2a");
    for (let k = 0; k < 5; k++) R(x + 6 + k * 6, y + h - 8, 4, 4, ["#e6b43c", "#7cc242", "#d8432f", "#f1ecd8", "#e8963c"][k]);
    for (let i = 0; i < 10; i++) R(x - 2, y + i, w + 4, 1, i % 2 ? "#2a3a2a" : "#3a4a3a");
    sign(x + 1, y + 1, "FARM SHOP", "#f1ecd8", "#2a3a2a", w - 2);
  }
  function tractor([x, y, w, h]) {                  // a tractor far too big for a village lane
    shadow(x - 2, y + 4, w + 4, h - 4);
    R(x + 6, y + 8, w - 10, 14, "#d8432f"); R(x + 6, y + 8, w - 10, 2, "#f07a5a"); R(x + w - 14, y, 12, 14, "#d8432f");
    R(x + w - 12, y + 2, 8, 8, "#bfe3ff"); R(x + 8, y + 4, 2, 6, "#3a3d42");
    disc(x + 10, y + h - 8, 9, "#1d232a"); disc(x + 10, y + h - 8, 4, "#e6b43c"); disc(x + w - 6, y + h - 5, 6, "#1d232a"); disc(x + w - 6, y + h - 5, 2, "#e6b43c");
    for (let k = 0; k < 8; k++) R(x + 10 + Math.cos(k * 0.785) * 8, y + h - 8 + Math.sin(k * 0.785) * 8, 2, 2, "#3a3d42");
  }
  function lighthouse([x, y, w, h]) {
    shadow(x, y + h - 6, w, 6);
    for (let k = 0; k < 30; k++) R(x + 2 + k * 0.05, y + h - 4 - k, w - 4 - k * 0.1, 1, Math.floor(k / 6) % 2 ? "#e0574b" : "#f1ecd8");
    R(x + 1, y + h - 38, w - 2, 6, "#3a3d42"); R(x + 3, y + h - 37, w - 6, 4, "#ffe9a0"); R(x + 2, y + h - 40, w - 4, 2, "#8a2a22");
  }
  function hombo([x, y, w, h]) {                    // the stone-jumping tower: a tall wall of cut stone, with a step in front
    shadow(x, y + h - 6, w, 6);
    for (let r = 0; r < 10; r++) {
      const ry = y + h - 4 - r * 3, inset = r * 0.6;
      for (let k = x + inset; k < x + w - inset; k += 6) R(k, ry, 5, 3, hash(k + r * 13) > 0.5 ? "#9a9a90" : "#86867c");
      R(x + inset, ry, w - 2 * inset, 1, "#b8b8b0");
    }
    R(x + w / 2 - 4, y + h + 1, 8, 3, "#8a8a80"); R(x + w / 2 - 4, y + h + 1, 8, 1, "#b8b8b0");
  }
  function stones([x, y, w, h]) {                   // megaliths: standing stones and a stone seat
    for (const [dx, sh] of [[2, 16], [9, 22], [16, 12]]) { shadow(x + dx, y + h - 3, 5, 3); R(x + dx, y + h - sh, 5, sh, "#8a8a80"); R(x + dx, y + h - sh, 2, sh, "#a8a89e"); R(x + dx, y + h - sh, 5, 1, "#c0c0b8"); }
    R(x + 22, y + h - 5, 8, 4, "#8a8a80"); R(x + 22, y + h - 5, 8, 1, "#b8b8b0");
  }
  function hive(x, y) { shadow(x, y, 10, 8); R(x, y, 10, 8, "#e6b43c"); R(x, y, 10, 2, "#f1ecd8"); R(x, y + 4, 10, 1, "#a8761b"); R(x + 4, y + 6, 3, 2, "#3a2418"); }
  function mango(x, y) { treeSprite(x, y - 4, 12); for (let k = 0; k < 6; k++) R(x - 6 + hash(x + k) * 12, y - 9 + hash(y + k) * 10, 2, 2, "#f39c2c"); }
  function lamp(x, y) { R(x, y - 18, 2, 18, "#3a4466"); R(x - 2, y - 20, 6, 3, "#1d232a"); R(x - 1, y - 17, 4, 2, "#c9c6b8"); }
  function stopSign(x, y) { R(x, y - 16, 2, 16, "#9aa5af"); R(x - 5, y - 20, 12, 8, "#2c6a42"); R(x - 4, y - 19, 10, 6, "#3e8f5a"); text("BUS", x - 4, y - 14, "#f1ecd8", 5); }
  function signPost(x, y, lines) { R(x, y - 14, 2, 14, "#7a5530"); R(x - 12, y - 22, 26, 12, "#a8865a"); R(x - 11, y - 21, 24, 10, "#c9a55a"); lines.forEach((l, i) => text(l, x - 10, y - 15 + i * 5, "#3a2418", 5)); }
  function stall2([x, y, w, h]) {                   // Ama Dodo's fish stall
    shadow(x, y, w, h);
    R(x + 2, y + 10, 2, h - 10, "#7a5530"); R(x + w - 4, y + 10, 2, h - 10, "#7a5530"); R(x, y + h - 10, w, 6, "#8a5a2b");
    for (let k = 0; k < 6; k++) { R(x + 4 + k * 6, y + h - 13, 5, 2, "#c0c8d0"); R(x + 4 + k * 6, y + h - 13, 1, 2, "#8a9aa8"); }
    for (let i = 0; i < w; i += 5) R(x + i, y, 5, 10, (i / 5) % 2 ? "#5aa9e6" : "#f1ecd8");
  }
  function drawStatic() {
    decor();
    omoHada(B.elder, true); omoHada(B.lotu1, false); omoHada(B.tuhe1, false);
    house(B.lotu2, "#e8d9a8", "#7a8590"); house(B.lotu3, "#b8d8e8", "#8a5a3a"); house(B.lahewa1, "#e8c8c8", "#7a8590"); house(B.lahewa2, "#d8e8c8", "#6a7480");
    house(B.tuhe2, "#f0e0b0", "#7a8590"); house(B.dodo, "#9ad0d8", "#5d6672"); house(B.sari, "#e8d9a8", "#8a5a3a"); house(B.ranch, "#f1ecd8", "#b5402f");
    stalls(B.market); toko(B.toko); bengkel(B.bengkel); terminal(B.terminal); barn(B.barn); sty(B.sty); hut(B.hut); cottage(B.cottage);
    stoneHouse(B.jeremy); farmShop(B.shop); tractor(B.tractor); lighthouse(B.lighthouse); hombo(B.hombo); stones(B.stones); stall2(B.stall);
    for (const [x, y] of GROVE) mango(x, y);
    for (const [x, y] of HIVES) hive(x, y);
    mango(690, 444);
    for (const [x, y, w, h] of FENCE) { R(x, y, w, h, "#a8865a"); if (w > h) for (let k = x; k < x + w; k += 8) R(k, y - 3, 2, 6, "#7a5530"); else for (let k = y; k < y + h; k += 8) R(x - 2, k, 6, 2, "#7a5530"); }
    for (const [x, y] of LAMPS) lamp(x, y);
    for (const s of Object.values(STOPS)) stopSign(s.sign[0], s.sign[1]);
    for (const s of SIGNS) signPost(s.at[0], s.at[1], s.lines);
    R(1456, 300, 2, 14, "#7a5530"); R(1452, 304, 10, 2, "#7a5530"); R(1453, 294, 6, 6, "#e6b43c"); R(1452, 299, 8, 2, "#c8403a");   // a scarecrow in the paddies
    text("LOTU", 1000, 560, "#f1ecd8", 8); text("LAHEWA", 372, 618, "#f1ecd8", 8); text("TUHEMBERUA", 1150, 170, "#f1ecd8", 7);
    text("SAMUDERA HINDIA", 560, 60, "#bfe3ff", 9);
  }

  // ------------------------------------------------------------------ what moves
  function boats(t, cx, cy) {
    for (const [bx, by, k] of [[296, 750, 0], [284, 712, 1], [232, 744, 2], [1180, 150, 3], [1240, 158, 4]]) {
      const bob = Math.round(Math.sin(t / 700 + k * 2) * 1), x = bx - cx, y = by - cy + bob;
      if (x < -40 || x > VW + 40 || y < -30 || y > VH + 30) continue;
      g.globalAlpha = 0.3; R(x - 1, y + 4, 26, 2, "#1a4a7a"); g.globalAlpha = 1;
      R(x, y, 24, 4, "#8a5a2b"); R(x + 2, y - 1, 20, 1, "#a8753a"); R(x + 22, y - 2, 3, 3, "#8a5a2b");
      R(x + 4, y + 6, 18, 1, "#f1ecd8"); R(x + 8, y + 4, 1, 3, "#7a5530"); R(x + 18, y + 4, 1, 3, "#7a5530");          // outrigger
      if (k % 2 === 0) { R(x + 11, y - 12, 1, 12, "#5b3b26"); R(x + 12, y - 11, 6, 8, "#f1ecd8"); }
    }
    for (let i = 0; i < 26; i++) {                                     // glints on the sea
      const x = hash(i * 5) * (W + 2 * BGM) - BGM, y = hash(i * 7) * (H + 2 * BGM) - BGM;
      if (x - cx < 0 || x - cx > VW || y - cy < 0 || y - cy > VH || inPoly(LAND, x, y)) continue;
      if (Math.sin(t / 600 + i * 2.3) > 0.6) R(x - cx, y - cy, 3, 1, "#bfe3ff");
    }
  }
  const PENS = {cows: {n: 3, feed: 100, sick: false}, pigs: {n: 2, feed: 100, sick: false}, hens: {n: 4, feed: 100, sick: false}};
  function animals(t, cx, cy) {
    g.save(); g.translate(-cx, -cy);
    herd(t, "v_cows", PENS.cows, "cow", PASTURE[0] + 6, PASTURE[1] + 10, PASTURE[2] - 12, PASTURE[3] - 16);
    herd(t, "v_pigs", PENS.pigs, "pig", B.sty[0] + 2, B.sty[1] + 10, B.sty[2] - 4, B.sty[3] - 12);
    herd(t, "v_hens", PENS.hens, "hen", 1090, 896, 46, 28);
    herd(t, "v_hens2", {n: 3, feed: 100, sick: false}, "hen", 590, 476, 70, 30);
    g.restore();
  }
  const visiting = id => S.farm.today.visitor === id && !night();
  function people(t) {
    const dt = frameDt, n = night() || raining();                     // rain sends everyone indoors (or under the terminal roof)
    for (const p of st) {
      const spot = n ? p.night : p.day;
      p.shown = !!spot && !visiting(p.id);
      if (!p.shown) continue;
      if (p.spot !== spot) { p.spot = spot; p.x = p.tx = spot[0]; p.y = p.ty = spot[1]; }
      const P = Farmer.pos(), near = Math.hypot(P.x - p.x, P.y - p.y) < 36;
      p.moving = false;
      if (near) { const dx = P.x - p.x, dy = P.y - p.y; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); continue; }
      if (performance.now() > p.next) { p.tx = spot[0] + (Math.random() - 0.5) * 2 * p.r; p.ty = spot[1] + (Math.random() - 0.5) * p.r * 0.6; p.next = performance.now() + 2500 + Math.random() * 4500; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      if (d > 0.6) { const s = Math.min(d, (p.kid ? 30 : 18) * dt); p.x += dx / d * s; p.y += dy / d * s; p.dist += s; p.moving = true;
        p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); }
      else if (performance.now() > p.next - 1200) p.dir = "down";
    }
  }
  function drawPerson(p, t, cx, cy) {
    const f = p.moving ? Math.floor(p.dist / 5) % 4 : 0, spr = Farmer.sprite(p.o, p.dir, p.moving ? "walk" : "idle", f);
    const x = Math.round(p.x - cx), y = Math.round(p.y - cy), k = p.kid ? 0.75 : 1;
    if (x < -30 || x > VW + 30 || y < -10 || y > VH + 40) return;
    g.globalAlpha = 0.3; R(x - 5 * k, y - 1, 11 * k, 2, "#0b1a10"); g.globalAlpha = 1;
    g.drawImage(spr, Math.round(x - 16 * k), Math.round(y - 32 * k), Math.round(32 * k), Math.round(36 * k));
    if (p.kite) {                                                      // Rozi's kite, high on the sea breeze
      const kx = x + 34 + Math.sin(t / 900) * 8, ky = y - 64 + Math.cos(t / 700) * 5;
      g.globalAlpha = 0.7; for (let s = 0; s < 1; s += 0.05) R(x + 4 + (kx - x - 4) * s, y - 14 + (ky - y + 14) * s + Math.sin(s * 3.1) * 6, 1, 1, "#f1ecd8"); g.globalAlpha = 1;
      R(kx - 3, ky - 4, 7, 8, "#e0574b"); R(kx, ky - 4, 1, 8, "#f2c14e"); R(kx - 3, ky, 7, 1, "#f2c14e");
      for (let s = 0; s < 4; s++) R(kx + Math.sin(t / 300 + s) * 2, ky + 5 + s * 3, 2, 1, ["#5aa9e6", "#f2c14e"][s % 2]);
    }
    const t0 = S.farm.today, fv = S.farm.favour, family = st.filter(q => q.id === p.id);
    if (family[0] === p && (!t0.talked.includes(p.id) || (fv && fv.who === p.id))) {   // a bubble: they'd like a word
      const by = y - (p.kid ? 30 : 38) + (Math.floor(t / 400) % 2);
      R(x - 4, by, 9, 8, "#070914"); R(x - 3, by + 1, 7, 6, "#f1ecd8"); R(x - 1, by + 8, 3, 2, "#070914");
      R(x, by + 2, 1, 3, "#3a4466"); R(x, by + 6, 1, 1, "#3a4466");
    }
  }
  function draw(t, cx, cy) {
    blitMirrored(ground(), cx + BGM, cy + BGM);                  // the island and the sea carry on past the map's edge
    foam(t, cx, cy); boats(t, cx, cy); sails(t, cx, cy); animals(t, cx, cy); traffic(t, cx, cy); palms(t, cx, cy); critters(t, cx, cy); smoke(t, cx, cy);
    for (const [x, y] of HIVES) if (!night()) for (let k = 0; k < 2; k++) R(x + 5 - cx + Math.sin(t / 200 + x + k * 3) * 7, y - 4 - cy + Math.cos(t / 260 + k) * 4, 1, 1, "#1d232a");
    if (Math.floor(t / 500) % 3 === 0) for (const [x, y] of [[B.cottage[0] + 46, B.cottage[1] - 6], [B.jeremy[0] + 10, B.jeremy[1] - 8]]) { g.globalAlpha = 0.35; disc(x - cx, y - cy - (t / 500 % 3), 3, "#c3c9ce"); g.globalAlpha = 1; }
    people(t); walkers(t);
    const py = Farmer.pos().y;
    for (const p of st.filter(q => q.shown && q.y <= py).sort((a, b) => a.y - b.y)) drawPerson(p, t, cx, cy);
    for (const w of WALK) if (w.on && w.y <= py) drawWalker(w, t, cx, cy);
  }
  function front(t, cx, cy) {                       // people standing in front of the farmer
    const py = Farmer.pos().y;
    for (const p of st.filter(q => q.shown && q.y > py).sort((a, b) => a.y - b.y)) drawPerson(p, t, cx, cy);
    for (const w of WALK) if (w.on && w.y > py) drawWalker(w, t, cx, cy);
  }

  // ------------------------------------------------------------------ the living village: traffic, walkers, boats, the shore, critters, smoke
  const raining = () => !!S.weather.rain;
  const hour = () => S.clock_min / 60;
  const inView = (x, y, cx, cy, m = 40) => x - cx > -m && x - cx < VW + m && y - cy > -m && y - cy < VH + m;
  function along(pts, s) {                          // the point s pixels along a polyline, and which way it heads
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay) || 1;
      if (s <= l || i === pts.length - 1) { const q = Math.max(0, Math.min(1, s / l)); return [ax + (bx - ax) * q, ay + (by - ay) * q, bx - ax, by - ay]; }
      s -= l;
    }
    return [...pts[0], 1, 0];
  }
  const lenOf = pts => pts.slice(1).reduce((L, p, i) => L + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const sprites = {};
  function sprite(key, w, h, paint, flip) {         // small live sprites, painted once, outlined like everything else
    const k = key + (flip ? "<" : ">");
    if (sprites[k]) return sprites[k];
    let c = canvas2(w, h); paintOn(c, paint); c = gelasPass(c);
    if (flip) { const m = canvas2(w, h), x = m.getContext("2d"); x.scale(-1, 1); x.drawImage(c, -w, 0); c = m; }
    return sprites[k] = c;
  }
  // the bus keeps its timetable: Lotu terminal, Lahewa, back, Tuhemberua, back, the farm road, back; at night it sleeps in its bay
  const BAY = [1203, 724], TSTOP = [1200, 757];
  const LEG = {
    west: [BAY, TSTOP, [1150, 745], [1060, 728], [960, 722], [860, 712], [760, 712], [640, 706], [520, 702], [446, 702]],
    north: [BAY, TSTOP, [1250, 770], [1252, 660], [1260, 560], [1268, 460], [1278, 360], [1287, 272]],
    east: [BAY, TSTOP, [1250, 770], [1360, 800], [1470, 830], [1536, 830]],
  };
  const PLAN = [["bay", 20], ["west", 26], ["end", 12], ["-west", 26], ["bay", 18], ["north", 16], ["end", 10], ["-north", 16], ["bay", 14], ["east", 10], ["end", 8], ["-east", 10]];
  const PLAN_T = PLAN.reduce((a, p) => a + p[1], 0);
  let honked = "";
  function busAt(t) {
    if (hour() < 5.5 || hour() >= 21.5) return {x: BAY[0], y: BAY[1], dir: 1, still: true, leg: "bay"};
    let s = (t / 1000) % PLAN_T, i = 0;
    while (s > PLAN[i][1]) s -= PLAN[i++][1];
    const [leg, dur] = PLAN[i], q = s / dur;
    if (leg === "bay") return {x: BAY[0], y: BAY[1], dir: 1, still: true, leg, q};
    if (leg === "end") { const pts = LEG[PLAN[i - 1][0]], e = pts[pts.length - 1], b = pts[pts.length - 2]; return {x: e[0], y: e[1], dir: Math.sign(e[0] - b[0]) || 1, still: true, leg}; }
    const back = leg[0] === "-", pts = LEG[back ? leg.slice(1) : leg], L = lenOf(pts), ease = q < 0.15 ? q * q / 0.3 : q > 0.85 ? 1 - (1 - q) * (1 - q) / 0.3 : q - 0.075;
    const d = Math.max(0, Math.min(1, ease / 0.85)) * L, [x, y, dx] = along(pts, back ? L - d : d);
    return {x, y, dir: (back ? -dx : dx) >= 0 ? 1 : -1, leg};
  }
  function traffic(t, cx, cy) {
    const b = busAt(t), P = Farmer.pos();
    if (!b.still && honked !== b.leg && Math.hypot(P.x - b.x, P.y - b.y) < 160) { honked = b.leg; sfx.honk(); }
    if (b.still) honked = "";
    if (inView(b.x, b.y, cx, cy, 80)) {
      const spr = sprite("bus", 70, 24, () => bus(2, 3), b.dir < 0), x = Math.round(b.x - cx - 35), y = Math.round(b.y - cy - 20 + (b.still ? 0 : Math.round(Math.sin(t / 90)) * 0.5));
      g.drawImage(spr, x, y);
      if (!b.still && Math.floor(t / 120) % 2) { g.globalAlpha = 0.35; disc(b.x - cx - 34 * b.dir, b.y - cy - 4, 2, "#9aa5af"); g.globalAlpha = 1; }
      if (b.still && b.leg !== "bay") for (let k = 0; k < 2; k++) {                      // someone getting on or off
        const sx = b.x - cx + (k ? 10 : -6) * b.dir, sy = b.y - cy + 10;
        g.drawImage(Farmer.sprite(k ? "walker_b" : "walker_a", "up", "walk", Math.floor(t / 160 + k) % 4), Math.round(sx - 16), Math.round(sy - 32));
      }
    }
    if (hour() < 6 || hour() > 21 || S.weather.look === "storm") return;
    const main = ROADS[0].pts, L = lenOf(main);
    for (let k = 0; k < 4; k++) {                    // ojek motorbikes up and down the coast road, keeping left
      const sp = 58 + k * 9, run = (t / 1000 * sp + k * 677) % (2 * L), out = run < L, d = out ? run : 2 * L - run;
      const [x, y, dx] = along(main, d), dir = (out ? dx : -dx) >= 0 ? 1 : -1, oy = dir > 0 ? 4 : -3;
      if (!inView(x, y, cx, cy)) continue;
      const col = ["#c8403a", "#3a78b8", "#2c2f38", "#e6b43c"][k], helm = ["#f2c14e", "#f1ecd8", "#e0574b", "#3f8f5a"][k];
      const spr = sprite("ojek" + k, 16, 14, () => {
        R(2, 10, 4, 4, "#1d232a"); R(11, 10, 4, 4, "#1d232a"); R(3, 11, 2, 2, "#9aa5af"); R(12, 11, 2, 2, "#9aa5af");
        R(4, 8, 9, 3, col); R(11, 6, 3, 3, col); R(13, 5, 2, 2, "#c9c6b8");
        R(6, 3, 4, 5, ["#5aa9e6", "#7a8a5a", "#f1ecd8", "#e0574b"][k]); R(6, 0, 4, 3, helm); R(9, 1, 2, 1, "#2a2d32"); R(9, 6, 3, 1, "#a8704a");
      }, dir < 0);
      g.drawImage(spr, Math.round(x - cx - 8), Math.round(y - cy + oy - 12));
    }
  }
  // villagers out and about: along the lanes and the road, to the market and back; fewer at dusk, umbrellas in the rain
  const ROUTES = [
    [[446, 706], [640, 712], [860, 718], [960, 728], [1040, 738]],
    [[1040, 740], [1150, 752], [1250, 776], [1360, 806]],
    [[1076, 742], [1072, 830], [1062, 920], [1074, 960]],
    [[586, 712], [588, 620], [604, 540], [628, 484]],
    [[1276, 770], [1262, 660], [1270, 560], [1276, 470]],
    [[566, 712], [566, 800], [566, 872]],
    [[980, 700], [1060, 700], [1120, 690], [1060, 670], [980, 676]],
  ];
  const WALK = [["walker_a", 0, 0.1], ["walker_b", 0, 0.6], ["walker_c", 1, 0.3], ["walker_d", 2, 0.5], ["walker_b", 3, 0.2], ["walker_c", 4, 0.7],
                ["walker_a", 5, 0.4], ["walker_d", 6, 0.1]].map(([o, r, s0], i) => ({o, pts: ROUTES[r], L: lenOf(ROUTES[r]), s: s0 * lenOf(ROUTES[r]), v: 1,
                  i, x: 0, y: 0, dir: "down", dist: 0, wait: 0, on: true, brolly: ["#e0574b", "#3a78b8", "#f2c14e", "#3f8f5a"][i % 4]}));
  function walkers(t) {
    const h = hour(), want = h < 5.5 || h >= 21 ? 1 : h >= 18 ? 4 : WALK.length, dt = frameDt, P = Farmer.pos();
    WALK.forEach((w, k) => {
      w.on = k < want;
      if (!w.on) return;
      const near = Math.hypot(P.x - w.x, P.y - w.y) < 24;               // make way for the farmer: stop and look
      if (w.wait > 0 || near) { w.wait -= dt; w.moving = false; if (near) { const dx = P.x - w.x; w.dir = Math.abs(dx) > 4 ? (dx > 0 ? "right" : "left") : "down"; } }
      else {
        w.s += w.v * (raining() ? 22 : 15) * dt; w.moving = true; w.dist += 15 * dt;
        if (w.s >= w.L || w.s <= 0) { w.v = -w.v; w.s = Math.max(0, Math.min(w.L, w.s)); w.wait = 2 + hash(t / 1000 + k) * 5; }
      }
      const [x, y, dx, dy] = along(w.pts, w.s), side = (k % 2 ? 6 : -6);
      const ex = x + (-dy) / (Math.hypot(dx, dy) || 1) * side * Math.sign(w.v), ey = y + dx / (Math.hypot(dx, dy) || 1) * side * Math.sign(w.v);
      w.x = ex; w.y = ey;
      if (w.moving) { const vx = dx * w.v, vy = dy * w.v; w.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? "right" : "left") : (vy > 0 ? "down" : "up"); }
    });
  }
  function drawWalker(w, t, cx, cy) {
    const x = Math.round(w.x - cx), y = Math.round(w.y - cy);
    if (x < -30 || x > VW + 30 || y < -10 || y > VH + 40) return;
    const f = w.moving ? Math.floor(w.dist / 5) % 4 : 0;
    g.globalAlpha = 0.3; R(x - 5, y - 1, 11, 2, "#0b1a10"); g.globalAlpha = 1;
    g.drawImage(Farmer.sprite(w.o, w.dir, w.moving ? "walk" : "idle", f, ""), x - 16, y - 32);
    if (raining()) {                                                     // an umbrella
      R(x, y - 34, 1, 12, "#3a2418");
      for (let r = 0; r < 6; r++) R(x - 9 + r, y - 36 - r * 0.6, 19 - r * 2, 2, r % 2 ? w.brolly : "#f1ecd8");
      R(x - 10, y - 34, 21, 1, "#1d232a");
    }
  }
  // sails out at sea, tacking slowly along the coast
  const SAILS = [[[240, 128], [520, 132], [760, 116], [1120, 100], [1460, 92]], [[40, 420], [26, 640], [30, 860], [60, 1060]], [[150, 1110], [120, 1220], [40, 1260]]];
  function sails(t, cx, cy) {
    SAILS.forEach((pts, k) => {
      const L = lenOf(pts), run = (t / 1000 * (7 + k * 2) + k * 400) % (2 * L), out = run < L, [x, y, dx] = along(pts, out ? run : 2 * L - run);
      if (!inView(x, y, cx, cy)) return;
      const dir = (out ? dx : -dx) >= 0 ? 1 : -1, bob = Math.round(Math.sin(t / 600 + k)), X = Math.round(x - cx), Y = Math.round(y - cy) + bob;
      g.globalAlpha = 0.35; for (let w = 1; w < 4; w++) R(X - dir * (14 + w * 6), Y + 4 + (w % 2), 5, 1, "#e8f4ff"); g.globalAlpha = 1;   // the wake
      g.drawImage(sprite("sail" + k, 30, 26, () => {
        R(3, 19, 24, 4, "#8a5a2b"); R(5, 18, 20, 1, "#a8753a"); R(25, 17, 3, 3, "#8a5a2b"); R(14, 4, 1, 15, "#5b3b26");
        for (let r = 0; r < 13; r++) R(15, 5 + r, 1 + r * 0.7, 1, ["#f1ecd8", "#e0574b", "#f2c14e"][k]); R(7, 23, 18, 1, "#f1ecd8");
      }, dir < 0), X - 15, Y - 22);
    });
  }
  // the surf: foam that runs up the beach and slides back
  const FOAM = COAST.map(([x, y], i) => {
    let nx = 0, ny = 0;
    for (let a = 0; a < 8; a++) { const ax = Math.cos(a * Math.PI / 4), ay = Math.sin(a * Math.PI / 4); if (!inPoly(LAND, x + ax * 8, y + ay * 8)) { nx += ax; ny += ay; } }
    const l = Math.hypot(nx, ny) || 1;
    return [x, y, nx / l, ny / l, i];
  });
  function foam(t, cx, cy) {
    const rough = 1 + Math.min(2, (S.weather.wind || 0) / 8);
    for (const [x, y, nx, ny, i] of FOAM) {
      if (!inView(x, y, cx, cy, 10)) continue;
      const q = (Math.sin(t / (1100 / rough) + i * 0.9) + 1) / 2, d = 2 + q * 5 * rough;
      g.globalAlpha = 0.25 + 0.55 * (1 - q);
      R(x + nx * d - cx - 3, y + ny * d - cy, 6, 1, "#f4fbff"); R(x + nx * (d + 3) - cx - 1, y + ny * (d + 3) - cy, 3, 1, "#d8ecfa");
    }
    g.globalAlpha = 1;
  }
  // fireflies by the river at night; butterflies on the flowers and dragonflies over the paddies by day
  const FLOWERS = DECOR.filter(d => d[0] === "flowers").filter((d, k) => k % 3 === 0);
  function critters(t, cx, cy) {
    const dl = daylight(), wet = raining();
    if (dl < 0.25 && !wet) for (let i = 0; i < 46; i++) {
      const [rx, ry] = along(RIVER, hash(i * 3.3) * lenOf(RIVER)), x = rx + Math.sin(t / 1300 + i) * 22 + (hash(i) - 0.5) * 40, y = ry + Math.cos(t / 1700 + i * 2) * 14;
      if (!inView(x, y, cx, cy) || Math.sin(t / 500 + i * 1.7) < 0.2) continue;
      g.globalAlpha = 0.35; disc(x - cx, y - cy, 3, "#e8ff8a"); g.globalAlpha = 1; R(x - cx, y - cy, 1, 1, "#f8ffc0");
    }
    if (dl > 0.5 && !wet) {
      for (const [, fx, fy, i] of FLOWERS) {
        const x = fx + Math.sin(t / 900 + i) * 10, y = fy - 8 + Math.cos(t / 640 + i * 1.3) * 5;
        if (!inView(x, y, cx, cy)) continue;
        const up = Math.floor(t / 110 + i) % 2, c = ["#f2c14e", "#f1ecd8", "#e88aa8", "#5aa9e6"][i % 4];
        R(x - cx - 2, y - cy - up, 2, 2 - up, c); R(x - cx + 1, y - cy - up, 2, 2 - up, c); R(x - cx, y - cy, 1, 2, "#2a2238");
      }
      const [px, py, pw, ph] = PADDY;
      for (let i = 0; i < 6; i++) {
        const k = Math.floor(t / 1400 + i * 0.37), a = hash(k * 7 + i), b = hash(k * 11 + i), q = (t / 1400 + i * 0.37) % 1;
        const x = px + pw * (a + (hash(k * 13 + i) - a) * Math.min(1, q * 3)), y = py + ph * (b + (hash(k * 17 + i) - b) * Math.min(1, q * 3));
        if (!inView(x, y, cx, cy)) continue;
        R(x - cx - 2, y - cy, 5, 1, "#3a78b8"); R(x - cx - 1, y - cy - 1, 1, 3, "#bfe3ff"); R(x - cx + 1, y - cy - 1, 1, 3, "#bfe3ff");
      }
    }
  }
  // cooking smoke from the kitchens at breakfast, lunch and supper (and the lamps' warm windows do the rest)
  const KITCHENS = ["elder", "lotu1", "lotu2", "lotu3", "cottage", "dodo", "lahewa1", "lahewa2", "sari", "hut", "jeremy", "ranch", "tuhe1", "tuhe2"];
  function smoke(t, cx, cy) {
    const h = hour(), meal = (h >= 5.5 && h < 7.5) || (h >= 11 && h < 12.5) || (h >= 17 && h < 19), wind = (S.weather.wind || 2) / 4;
    for (const [k, key] of KITCHENS.entries()) {
      if (!meal && key !== "cottage" && key !== "jeremy") continue;
      const [x, y, w] = B[key], sx = x + w * 0.3, sy = y + 2;
      if (!inView(sx, sy, cx, cy)) continue;
      for (let p = 0; p < 4; p++) {
        const q = ((t / 2600) + p / 4 + k * 0.13) % 1;
        g.globalAlpha = 0.32 * (1 - q); disc(sx - cx + q * 10 * wind + Math.sin(t / 500 + p) * 1.5, sy - cy - q * 22, 2 + q * 4, "#d4d9dd");
      }
      g.globalAlpha = 1;
    }
  }
  function palms(t, cx, cy) {
    const sway = 0.6 + Math.min(2.4, (S.weather.wind || 0) / 6);
    for (const p of PALMS) {
      if (!inView(p.x, p.y, cx, cy)) continue;
      const off = Math.round(Math.sin(t / 900 + p.i) * sway + Math.sin(t / 340 + p.i * 2) * sway * 0.3);
      g.drawImage(crown(p.i % 6), Math.round(p.x - cx - 20 + off), Math.round(p.y - cy - 12));
    }
  }
  function lights(glow, cx, cy) {
    for (const [x, y] of LAMPS) glow(x - cx, y - 16 - cy, 10, "#ffe9a0", 0.3);
    for (const k of ["elder", "lotu1", "lotu2", "lotu3", "cottage", "dodo", "lahewa1", "lahewa2", "sari", "hut", "jeremy", "ranch", "tuhe1", "tuhe2", "toko"]) {
      const [x, y, w, h] = B[k]; glow(x + w / 2 - cx, y + h * 0.7 - cy, 8, "#ffd88a", 0.22);
    }
    const b = busAt(performance.now()); if (!b.still) glow(b.x + 34 * b.dir - cx, b.y - 10 - cy, 9, "#fff4c0", 0.35);
    const [lx, ly] = [B.lighthouse[0] + 7, B.lighthouse[1] - 15], a = performance.now() / 900;
    glow(lx - cx, ly - cy, 6, "#fff4c0", 0.5);
    for (let r = 8; r < 90; r += 6) glow(lx + Math.cos(a) * r - cx, ly + Math.sin(a) * r * 0.5 - cy, 3 + r / 20, "#fff4c0", 0.12);
  }

  // ------------------------------------------------------------------ things to use
  const talk = (id, face) => () => Farmer.talk(id, face);
  const shop = (tab, why) => () => { if (why) toast(why); mtab = tab; openPop("market"); };
  const lore = s => () => guide(s, "thinking");
  function things() {
    const out = [], add = (key, r, o) => out.push({key, r, ...o});
    for (const p of st) if (p.shown) add(`npc:${p.o}`, [p.x - 7 * (p.kid ? 0.75 : 1), p.y - (p.kid ? 22 : 28), p.kid ? 11 : 14, p.kid ? 22 : 28],
      {verb: p.kid ? `Say hi to ${({rozi: "Rozi", lina: "Lina", dodo_kid: "little Dodo"})[p.o]}` : p.o === "ina_yasokhi" ? "Talk to Ina Yasokhi" : p.o === "ita" ? "Talk to Ita" : `Talk to ${npcName(p.id)}`, run: talk(p.id, p.o)});
    add("b:elder", B.elder, {verb: "Visit the elder's house", run: talk("faogoli")});
    add("b:hombo", B.hombo, {verb: "Try the stone jump", pose: "lift", ms: 900, run: () => { Farmer.hop(); guide("Hombo batu: young men of Nias leap this two-metre stone tower to show they are ready. I cleared... most of it.", "laugh"); }});
    add("b:stones", B.stones, {verb: "Look at the old stones", run: lore("Megaliths: standing stones and a stone seat, raised for feasts of merit long ago. Ama Faogöli knows whose each one is.")});
    add("b:market", B.market, {verb: "Shop at Pasar Lotu", run: shop("sell")});
    add("b:toko", B.toko, {verb: "Visit Toko Hendra", run: () => S.farm.today.merchant ? openPop("merchant") : shop("style", "Koh Hendra: \"Looks for the farm, straight from the city!\"")()});
    add("b:bengkel", B.bengkel, {verb: "Visit Bengkel Yuni", run: shop("tools", "Yuni's workshop: tools and parts")});
    add("b:barn", B.barn, {verb: "Buy feed at the Zebua ranch", run: shop("ranch")});
    add("b:ranch", B.ranch, {verb: "Knock at the Zebua house", run: talk("zebua")});
    add("b:sty", B.sty, {verb: "Look at the pigs", run: lore("The Zebuas' pigs. On Nias a feast isn't a feast without pork: pigs are wealth here.")});
    add("b:stall", B.stall, {verb: "Ama Dodo's fish stall", run: talk("dodo")});
    add("b:dodo", B.dodo, {verb: "Knock at Ama Dodo's house", run: talk("dodo")});
    add("b:jetty", [JETTY[0], JETTY[1], 14, JETTY[3]], {verb: "Look out over the bay", run: lore("Lahewa bay. Past the point it's the open Indian Ocean, all the way to Africa.")});
    add("b:cottage", B.cottage, {verb: "Knock at the Yasokhi cottage", run: talk("yasokhi")});
    add("b:hut", B.hut, {verb: "Visit Pak Darto's hut", run: talk("darto")});
    HIVES.forEach(([x, y], i) => add(`b:hive${i}`, [x, y, 10, 8], {verb: "Watch the bees", run: lore("Pak Darto's bees. They work the wildflowers, the mango blossom and, he says, your farm.")}));
    add("b:jeremy", B.jeremy, {verb: "Knock at Pak Jeremy's house", run: talk("jeremy")});
    add("b:shop", B.shop, {verb: "Browse Pak Jeremy's farm shop", run: talk("jeremy")});
    add("b:tractor", B.tractor, {verb: "Admire the giant tractor", run: lore("Pak Jeremy's tractor. It doesn't fit down the lane, the bridge or the barn. \"Magnificent,\" he says.")});
    add("b:sari", B.sari, {verb: "Knock at Bu Sari's house", run: talk("sari")});
    add("b:paddy", [PADDY[0], PADDY[1] + PADDY[3] - 8, PADDY[2], 8], {verb: "Look over the paddies", run: lore("Bu Sari's rice. Two harvests a year if the rains are kind. The ducks do the weeding.")});
    add("b:bengkelpole", [B.bengkel[0] + B.bengkel[2] + 2, B.bengkel[1] - 10, 9, 10], {verb: "Check the transformer", tool: "meter", pose: "use", ms: 600, run: lore("230 V on every phase. Yuni keeps the village supply in good shape.")});
    add("b:lighthouse", B.lighthouse, {verb: "Climb the lighthouse", run: lore("From the top you can see the whole north coast: Lahewa, Lotu and the paddies at Tuhemberua.")});
    for (const k of ["lotu1", "lotu2", "lotu3", "lahewa1", "lahewa2", "tuhe1", "tuhe2"]) add(`b:${k}`, B[k], {verb: "Knock on the door", run: () => guide(["Nobody home: they're at the market.", "\"Come in for coffee some time!\" a voice calls from inside.", "A dog barks. Then a cat.", "\"We're having lunch, come back later!\""][hash(k.length + k.charCodeAt(0)) * 4 | 0], "thinking")});
    add("b:terminal", B.terminal, {verb: "Take the bus", run: () => openPop("bus", 0, "lotu")});
    for (const [id, s] of Object.entries(STOPS)) add(`stop:${id}`, [s.sign[0] - 6, s.sign[1] - 20, 14, 20], {verb: `Bus stop: ${s.title}`, run: () => openPop("bus", 0, id)});
    for (const s of SIGNS) add(s.key, [s.at[0] - 12, s.at[1] - 22, 26, 22], {verb: s.verb, run: s.run});
    add("b:pasture", [PASTURE[0] + 40, PASTURE[1] + 30, 100, 60], {verb: "Pet a cow", pose: "crouch", ms: 700, run: () => { Farmer.heart(); toast("The cow leans into the scratch. Ita laughs."); }});
    return out;
  }
  const near = id => st.some(p => p.id === id && p.shown && Math.hypot(Farmer.pos().x - p.x, Farmer.pos().y - p.y) < 60);
  const exitAt = (x, y) => x > W - 9 && Math.abs(y - 830) < 14;

  // ------------------------------------------------------------------ the island map for the map window
  let mapCache = null;
  function mapURL() {
    if (mapCache) return mapCache;
    const c = ground(), m = document.createElement("canvas"), k = 0.42;
    m.width = Math.round((W + 2 * 60) * k); m.height = Math.round((H + 2 * 60) * k);
    const x = m.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
    x.drawImage(c, BGM - 60, BGM - 60, W + 120, H + 120, 0, 0, m.width, m.height);
    mapCache = m.toDataURL();
    return mapCache;
  }
  const PLACES = [                                  // labels on the island map: [x, y, label, kind]
    [1040, 600, "Lotu", "town"], [400, 640, "Lahewa harbour", "town"], [1250, 205, "Tuhemberua", "town"], [1430, 396, "Rice paddies", "place"],
    [536, 244, "Pak Darto's grove", "home"], [640, 404, "Yasokhi cottage", "home"], [470, 846, "Pak Jeremy's farm", "home"],
    [1176, 1062, "Zebua ranch", "home"], [1200, 666, "Bus terminal", "place"], [994, 860, "Pasar Lotu", "place"], [212, 300, "Lighthouse", "place"],
    [760, 950, "Protected forest", "wild"], [1460, 610, "Protected forest", "wild"], [600, 90, "Samudera Hindia", "sea"], [160, 760, "Lahewa bay", "sea"],
  ];

  window.Village = {W, H, draw, front, solids, blocked, mask, things, near, exitAt, lights, mapURL, PLACES, STOPS, HOME, WHERE,
                    pad: 60, spawn: [1580, 830], people: () => st, surf: () => { const P = Farmer.pos(); let d = 1e9; for (const [x, y] of COAST) d = Math.min(d, Math.hypot(P.x - x, P.y - y)); return Math.max(0, 1 - d / 260); },
                    penCentre: pid => ({v_cows: [1160, 990], v_pigs: [1268, 880], v_hens: [1113, 910], v_hens2: [625, 491]})[pid] || [0, 0]};
})();
