// GH-1 farm page: one scrolling farm world drawn in code (original pixel art), the equipment opens its own
// panel, and a web worker runs the real PLC program for every greenhouse.
"use strict";
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const fx = (v, d = 1) => v == null || isNaN(v) ? "--" : Number(v).toFixed(d);
const num = v => I18N.num(v);                 // grouped the language's way (en 1,234 · id 1.234); i18n.js
const cv = $("farm");
let g = cv.getContext("2d");
let mtab = "seeds", ttab = "crops";
let scene = "farm";                    // "farm" or "village": where the farmer is
let S = null, META = null, speed = 20, armed = null, dragging = null, VW = 320, VH = 200, zoomStep = 0;
let sel = {h: 0, z: 0}, hoverSpot = null, pop = null;
const cam = {x: 0, y: 0, tx: 0, ty: 0};
const robotX = [120, 120, 120], floaters = [], anims = [];
const worker = new Worker("worker.js", {name: I18N.lang});   // the worker loads the sim's catalog for this language
const send = m => worker.postMessage(m);
// the farm map: 3 x 3 plots seen from above with dirt roads between them
const LOT = 320, PW = 320, PH = 208, ROAD = 24, DY = 14;     // greenhouse art sits DY higher inside its plot
const WORLD_W = ROAD + 3 * (PW + ROAD), WORLD_H = ROAD + 3 * (PH + ROAD), EDGE = 60;
const HOUSE_PLOTS = ["gh1", "gh2", "gh3"];
const plotXY = id => { const p = META.plots[id]; return [ROAD + p.col * (PW + ROAD), ROAD + p.row * (PH + ROAD)]; };
const ghXY = h => { const [x, y] = plotXY(HOUSE_PLOTS[h]); return [x, y - DY]; };
const bedXY = (h, z) => { const [x, y] = ghXY(h); return [x + 190, y + BED_Y[z] + 8]; };

// ---------------------------------------------------------------- drawing helpers
const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const mix = (a, b, t) => {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const hash = n => { n = Math.sin(n * 12.9898) * 43758.5453; return n - Math.floor(n); };
let textLater = null;                    // inside a GelasTinta layer, words wait and are written on top, crisp, after the outline pass
// words in the world are pixel letters, drawn like the rest of the art, so they stay sharp at every zoom.
// size 7 and up: 5x7 letters; smaller: 3x5. Each row is one digit (base 32), the bits read left to right.
const FONT5 = {A: "ehhvhhh", B: "uhhuhhu", C: "ehggghe", D: "uhhhhhu", E: "vgguggv", F: "vgguggg", G: "ehgnhhf", H: "hhhvhhh", I: "e44444e", J: "72222ic",
  K: "hikokih", L: "ggggggv", M: "hrllhhh", N: "hhpljhh", O: "ehhhhhe", P: "uhhuggg", Q: "ehhhlid", R: "uhhukih", S: "fgge11u", T: "v444444", U: "hhhhhhe",
  V: "hhhhha4", W: "hhhllla", X: "hha4ahh", Y: "hha4444", Z: "v12348v", 0: "ehjlphe", 1: "4c4444e", 2: "eh1248v", 3: "v2421he", 4: "26aiv22", 5: "vgu11he",
  6: "68guhhe", 7: "v124888", 8: "ehhehhe", 9: "ehhf12c", " ": "0000000", ".": "00000cc", ",": "0000c48", "·": "000cc00", ":": "0cc0cc0", "/": "11248gg",
  "%": "op248j3", "+": "044v440", "-": "000v000", "=": "00v0v00", "!": "4444404", "?": "eh12404", "~": "008l200", "<": "248g842", ">": "8421248",
  "'": "4480000", "(": "2488842", "♪": "6544cso", ")": "8422248", "#": "aavavaa"};
const FONT3 = {A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755", I: "72227", J: "11152", K: "55655",
  L: "44447", M: "57755", N: "65555", O: "25552", P: "65644", Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552", W: "55775",
  X: "55255", Y: "55222", Z: "71247", 0: "75557", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "34757", 7: "71222", 8: "75757",
  9: "75716", " ": "00000", ".": "00002", ",": "00024", "·": "00200", ":": "02020", "/": "11244", "%": "51245", "+": "02720", "-": "00700", "=": "07070",
  "!": "22202", "?": "61202", "~": "00360", "<": "12421", ">": "42124", "'": "22000", "(": "12221", "♪": "32266", ")": "42224", "#": "57575"};
const WORDS = new Map();
function wordImage(s, c, big) {           // one string in one colour, as a little picture (kept, so a sign costs one drawImage)
  const key = s + "|" + c + "|" + big;
  let im = WORDS.get(key);
  if (im) return im;
  const F = big ? FONT5 : FONT3, gw = big ? 5 : 3, gh = big ? 7 : 5, chars = [...String(I18N.lang === "en" ? s : I18N.clean(s)).toUpperCase()];
  if (I18N.lang !== "en" && chars.some(ch => !F[ch] && SCRIPT_CH.test(ch))) im = scriptWord(chars, F, gw, gh, c, big);   // Thai and other letters the font lacks
  if (im) { if (WORDS.size > 600) WORDS.clear(); WORDS.set(key, im); return im; }
  im = canvas2(Math.max(1, chars.length * (gw + 1) - 1), gh);
  const x = im.getContext("2d"); x.fillStyle = c;
  chars.forEach((ch, i) => {
    const rows = F[ch];
    if (!rows) { x.font = `${gh + 2}px monospace`; x.fillText(ch, i * (gw + 1), gh); return; }   // a symbol the font has no letter for
    for (let r = 0; r < gh; r++) { const v = parseInt(rows[r], 32); for (let b = 0; b < gw; b++) if (v >> (gw - 1 - b) & 1) x.fillRect(i * (gw + 1) + b, r, 1, 1); }
  });
  if (WORDS.size > 600) WORDS.clear();
  WORDS.set(key, im);
  return im;
}
// letters the pixel font has no glyph for (Thai): each run is written once at 3x with the system font, then cut to hard
// pixels (alpha 0 or 1) so the edges match the art; the picture keeps k = 3 and is drawn at a third of its size
const SCRIPT_CH = /[\p{L}\p{M}]/u;
function scriptWord(chars, F, gw, gh, c, big) {
  const K = 3, top = Math.ceil(gh * 0.6), bot = Math.ceil(gh * 0.45), font = `${(big ? 9 : 7) * K}px ${I18N.SCRIPT_STACK}`;
  const runs = [];                                       // [glyph char] or [run text, width]
  for (const ch of chars) {
    if (F[ch] || !SCRIPT_CH.test(ch)) runs.push([ch]);
    else if (runs.length && runs[runs.length - 1].length === 2) runs[runs.length - 1][0] += ch;
    else runs.push([ch, 0]);
  }
  const m = canvas2(1, 1).getContext("2d"); m.font = font;
  let w = 0;
  for (const r of runs) { if (r.length === 2) r[1] = Math.ceil(m.measureText(r[0]).width) + K; w += r.length === 2 ? r[1] : (gw + 1) * K; }
  const im = canvas2(Math.max(1, w - K), (top + gh + bot) * K), x = im.getContext("2d");
  x.fillStyle = c; x.font = font; x.textBaseline = "alphabetic";
  let at = 0;
  for (const r of runs) {
    if (r.length === 2) { x.fillText(r[0], at, (top + gh) * K); at += r[1]; continue; }
    const rows = F[r[0]];
    if (rows) for (let y = 0; y < gh; y++) { const v = parseInt(rows[y], 32); for (let b = 0; b < gw; b++) if (v >> (gw - 1 - b) & 1) x.fillRect(at + b * K, (top + y) * K, K, K); }
    else { x.font = `${(gh + 2) * K}px monospace`; x.fillText(r[0], at, (top + gh) * K); x.font = font; }
    at += (gw + 1) * K;
  }
  const d = x.getImageData(0, 0, im.width, im.height), a = d.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] >= 115 ? 255 : 0;
  x.putImageData(d, 0, 0);
  im.k = K; im.top = top; im.bot = bot;                  // rows above and below the pixel letters, at 1x
  return im;
}
const text = (s, x, y, c = "#e8ecef", size = 6) => {
  if (textLater) { const m = g.getTransform(); textLater.push([s, x + m.e, y + m.f, c, size]); return; }
  const im = wordImage(s, c, size >= 7);
  if (im.k) { const h = im.height / im.k; g.drawImage(im, Math.round(x), Math.round(y) - h + 1 + im.bot, im.width / im.k, h); return; }
  g.drawImage(im, Math.round(x), Math.round(y) - im.height + 1);          // y is the baseline, as it was for fillText
};
const BED_Y = [56, 86, 116, 146], BED_X0 = 86, BED_X1 = 292, PATH_Y = 172;
const LEAF = {tomato: "#3e8f3a", chili: "#2f7a34", cucumber: "#3a9a42", melon: "#5aa54a", strawberry: "#3d8f45",
              lettuce: "#93d354", kangkung: "#3fae5a", amaranth: "#8a3a5a", pakchoi: "#7cc84a", longbean: "#3e9a3a",
              eggplant: "#3a7a3a", shallot: "#5aa84a", paprika: "#357a34",
              rice: "#6ab84a", corn: "#4f9a3a", ginger: "#4a9a42", cassava: "#3e8a3a", sugarcane: "#5a9a4a",
              okra: "#4f9a3a", bittergourd: "#3e8f3a", pumpkin: "#4a9a3e", watermelon: "#3f8a3a", sweetpotato: "#5a8a3a", patchouli: "#2f6a32", pineapple: "#5a8a5a",
              lemongrass: "#9ac85a", torchginger: "#3e8a42", papaya: "#4f9a3a", banana: "#5aaa48", dragonfruit: "#5a9a5a",
              red_rice: "#6aa84a", coffee: "#2f6a32", cocoa: "#3a7a3a", vanilla: "#4a8a3a", durian: "#3a7032"};
const FLOWER = {tomato: "#f5d442", chili: "#f4f4f0", cucumber: "#f5d442", melon: "#f5d442", strawberry: "#f4f4f0",
                longbean: "#c8a8e8", eggplant: "#b088d8", paprika: "#f4f4f0",
                okra: "#f6e7a0", bittergourd: "#f5d442", pumpkin: "#f5c442", watermelon: "#f5d442", sweetpotato: "#d8b8f0", patchouli: "#e8d8f0", pineapple: "#c87ab8",
                torchginger: "#e0406a", papaya: "#f6efdc", banana: "#9a3a5a", dragonfruit: "#f6efdc", coffee: "#f6efdc",
                cocoa: "#f2d0d8", vanilla: "#e8e0a0", durian: "#f6efdc"};
const SEASON_SHORT = {dry: t("Dry"), to_wet: t("Rains coming"), wet: t("Wet"), to_dry: t("Rains ending")};
const PRODUCT = {egg: [t("Eggs"), t("eggs")], truffle: [t("Truffles"), t("truffles")], milk: [t("Milk"), "L"], wool: [t("Wool"), t("bundles")],
                 fish: [t("Catfish"), t("fish")], mango: [t("Mangoes"), t("mangoes")],
                 oyster: [t("Oyster mushrooms"), t("packs")], woodear: [t("Wood ear"), t("packs")], straw: [t("Straw mushrooms"), t("packs")],
                 shiitake: [t("Shiitake"), t("packs")], lionsmane: [t("Lion's mane"), t("packs")]};
const orderName = o => o.crop ? shortName(o.crop) : PRODUCT[o.product][0];
const orderUnit = o => o.crop ? "kg" : PRODUCT[o.product][1];
const has = u => S.farm.upgrades.includes(u);

const SKY = {clear: ["#3f7fc8", "#a6d6f2"], cloudy: ["#6f8396", "#c2ccd4"], rain: ["#465462", "#7f8c98"], storm: ["#262e38", "#545e68"]};
let flash = 0;
function daylight() {                  // 0 at night, 1 in full day; twilight ramps
  const m = S.clock_min;
  return m < 330 || m > 1110 ? 0 : Math.min(1, Math.min(m - 330, 1110 - m) / 60);
}
const SEASON_GREEN = {dry: ["#6f8a3c", "#62803a", "#7f9a48", "#9ab05a"], to_wet: ["#5a8240", "#4f7838", "#6a9248", "#86ac5a"],
                      wet: ["#3f7a3a", "#356e32", "#4f8a42", "#6aa858"], to_dry: ["#56803c", "#4b7636", "#669046", "#82a858"]};
const green = () => { const c = SEASON_GREEN[S.farm.calendar.season]; return S.farm.today.drought ? c.map(x => mix(x, "#b8a060", 0.3)) : c; };
// ---------------------------------------------------------------- textures and the ground, drawn once and cached
const canvas2 = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = false; return c; };
// the GelasTinta finish, as on the farmer: a 1-pixel dark outline round every solid shape, a lit top-left edge, a shaded bottom-right
function gelasPass(c) {
  const x = c.getContext("2d", {willReadFrequently: true}), W = c.width, H = c.height, d = x.getImageData(0, 0, W, H), a = d.data;
  const s = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) s[i] = a[i * 4 + 3] > 200;
  for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) {
    const p = i * 4;
    if (s[i]) {
      if (!s[i + W] || !s[i + 1]) { a[p] *= 0.7; a[p + 1] *= 0.7; a[p + 2] *= 0.76; }
      else if (!s[i - W] || !s[i - 1]) { a[p] += (255 - a[p]) * 0.2; a[p + 1] += (255 - a[p + 1]) * 0.2; a[p + 2] += (255 - a[p + 2]) * 0.16; }
    } else if (s[i - 1] || s[i + 1] || s[i - W] || s[i + W]) { a[p] = 26; a[p + 1] = 20; a[p + 2] = 30; a[p + 3] = 255; }
  }
  x.putImageData(d, 0, 0);
  return c;
}
const LAYERS = {};
// The finish costs a full read and write of each layer's pixels. A layer is kept between frames (it is drawn in its own
// pixels, so a moving camera only stamps it somewhere else); a slow device repaints each one less often, oldest first,
// so the camera and the farmer stay smooth. A fast one repaints every layer every frame, as before.
const layerPace = {every: 0, spent: 0, deferred: false, ema: 16.7};
function layerFrame(dtMs) {             // once a frame, before the world is drawn: adapt how often a layer may be repainted
  const P = layerPace;
  P.ema += (Math.min(200, dtMs) - P.ema) * 0.1;
  if (P.ema > 22 && (P.deferred || P.spent > 4)) P.every = Math.min(110, P.every + 6);
  else if (P.ema < 18.5) P.every = Math.max(0, P.every - 2);
  P.spent = 0; P.deferred = false;
}
function gelasDraw(key, w, h, mx, my, fn) {   // draw fn into its own layer (local pixels), finish it, and stamp it where we are
  let L = LAYERS[key];
  if (!L || L.c.width !== w + 2 * mx || L.c.height !== h + 2 * my) {
    const c = document.createElement("canvas"); c.width = w + 2 * mx; c.height = h + 2 * my;
    c.getContext("2d", {willReadFrequently: true}).imageSmoothingEnabled = false;
    L = LAYERS[key] = {c, t: -1e9, words: [], fresh: false};
  }
  const P = layerPace, now = performance.now(), age = now - L.t;
  const due = !L.fresh || (!FROZEN && (age >= P.every && (P.spent < 6 || age > 160)));
  if (!due) { if (!FROZEN && age >= P.every) P.deferred = true; }
  else {
    const dt0 = frameDt;
    if (!FROZEN && L.fresh) frameDt = Math.min(0.1, age / 1000);   // the herd and the fish step by the time since this layer was last painted
    L.c.getContext("2d").clearRect(0, 0, L.c.width, L.c.height);
    const words = textLater = [];
    try { paintOn(L.c, () => { g.save(); g.translate(mx, my); try { fn(); } finally { g.restore(); } }); }
    finally { textLater = null; frameDt = dt0; }
    gelasPass(L.c);
    L.words = words; L.fresh = true; L.t = FROZEN ? -1e9 : now;   // painted for the map (frozen): repaint it live next frame
    P.spent += performance.now() - now;
  }
  g.drawImage(L.c, -mx, -my);
  for (const [s, x, y, col, size] of L.words) text(s, x - mx, y - my, col, size);
}
function paintOn(c, fn) { const old = g; g = c.getContext("2d"); g.imageSmoothingEnabled = false; try { fn(); } finally { g = old; } return c; }
function tile(size, base, layers) {    // a seamless texture: base colour plus layers of speckles that wrap at the edges
  return paintOn(canvas2(size, size), () => {
    R(0, 0, size, size, base);
    for (const [n, w, h, col, seed] of layers) for (let i = 0; i < n; i++) {
      const x = Math.floor(hash(i * 1.7 + seed) * size), y = Math.floor(hash(i * 2.3 + seed + 7) * size), c = Array.isArray(col) ? col[i % col.length] : col;
      for (const [dx, dy] of [[0, 0], [-size, 0], [0, -size], [-size, -size]]) R(x + dx, y + dy, w, h, c);
    }
  });
}
const TEX = {};
function textures() {                  // grass for this season, dirt, forest canopy; rebuilt when the season changes
  const G = green(), key = G.join();
  if (TEX.key === key) return TEX;
  TEX.key = key;
  TEX.grass = tile(32, G[0], [[30, 3, 2, G[1], 1], [26, 2, 3, mix(G[0], G[1], 0.5), 2], [60, 1, 2, G[2], 3], [40, 1, 1, G[3], 4], [6, 1, 1, mix(G[3], "#ffffff", 0.3), 5]]);
  TEX.dirt = tile(32, "#8a7350", [[50, 1, 1, ["#9a8360", "#7a6448"], 11], [24, 2, 1, "#a8916a", 12], [8, 2, 2, "#8a8a80", 13], [8, 1, 1, "#c8c8c0", 14], [10, 2, 1, "#6b5a3e", 15]]);
  const F = 128, forest = canvas2(F, F);                            // a big tile of mixed trees, so the forest doesn't read as a grid
  paintOn(forest, () => {
    R(0, 0, F, F, mix(G[1], "#14301a", 0.62));
    for (let i = 0; i < 70; i++) { const x = hash(i + 301) * F, y = hash(i + 302) * F; R(x, y, 3, 1, mix(G[1], "#14301a", 0.4)); R(x + 1, y - 1, 1, 1, mix(G[2], "#14301a", 0.3)); }   // ferns on the floor
    const all = [];
    for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 6; gx++) {
      const i = gy * 6 + gx, x = (gx + 0.5 + (hash(i + 21) - 0.5) * 0.8) * F / 6, y = (gy + 0.5 + (hash(i + 22) - 0.5) * 0.8) * F / 6;
      for (const dx of [-F, 0, F]) for (const dy of [-F, 0, F]) all.push([x + dx, y + dy, 9 + hash(i + 23) * 7, treeKind(i)]);
    }
    all.sort((p, q) => p[1] - q[1]);                                 // back to front, so lower crowns overlap the ones behind them
    for (const [x, y, r, v] of all) if (x > -24 && x < F + 24 && y > -24 && y < F + 24) treeSprite(x, y, r, v);
  });
  TEX.forest = forest;
  TEX.water = tile(32, "#3d84c4", [[14, 6, 1, "#5aa0d8", 31], [10, 4, 1, "#2f6aa8", 32], [6, 2, 1, "#bfe3ff", 33]]);
  return TEX;
}
const pat = c => g.createPattern(c, "repeat");
const scr = () => typeof Screens !== "undefined" ? Screens :   // a page cached from before screens.js still boots: plain loading text, no pictures
  {card() {}, travel() {}, status(m) { const e = $("loadmsg"); if (e) e.textContent = m; }, done() { $("loading").hidden = true; }};
const TREES = {};
const TREE_PAL = [                     // rim, body, mid, light, fleck; some trees flower
  {c: ["#1e3f20", "#2f5a2a", "#3f7a36", "#5f9e48", "#86c862"]},                                // broadleaf
  {c: ["#14301f", "#21462c", "#2d5c38", "#457a46", "#6aa060"]},                                // dark evergreen
  {c: ["#284a1c", "#40702a", "#588a34", "#78a848", "#a2c866"]},                                // young lime-green
  {c: ["#1e3f20", "#2f5a2a", "#3f7a36", "#5f9e48", "#86c862"], bloom: ["#e86aa0", "#ffc4dc"]},  // pink blossom
  {c: ["#21462c", "#2f5a2a", "#3f7a36", "#5f9e48", "#86c862"], bloom: ["#e8782a", "#ffc26a"]},  // orange flame tree
  {palm: true},
];
const treeKind = i => { const h = hash(i * 3.7 + 11); return h < 0.34 ? 0 : h < 0.62 ? 1 : h < 0.77 ? 2 : h < 0.84 ? 3 : h < 0.9 ? 4 : 5; };
function treeSprite(x, y, r, v = 0) {  // a canopy seen from above: a soft shadow, then lobes each shaded from the top-left, so it reads as leaves, not a ball
  const k = Math.round(r), key = k + ":" + v;
  if (!TREES[key]) {
    const s2 = 2 * k + 12, c = canvas2(s2, s2), o = k + 4, pal = TREE_PAL[v] || TREE_PAL[0];
    paintOn(c, () => {
      g.globalAlpha = 0.3; disc(o + 3, o + 4, k, "#0b1a10"); g.globalAlpha = 1;
      if (pal.palm) {                                                 // a palm from above: fronds with leaflets round a brown heart
        for (let f = 0; f < 8; f++) {
          const a = f / 8 * 6.283 + hash(k + 5) * 6, len = k * (0.85 + hash(f + k) * 0.2);
          for (let s = 1; s < len; s++) {
            const px = o + Math.cos(a) * s, py = o + Math.sin(a) * s, q = s / len;
            R(px, py, 2, 2, q < 0.55 ? "#3e8f3a" : "#5aa84a");
            if (s % 2 === 0 && q > 0.2) { R(px - Math.sin(a) * 2, py + Math.cos(a) * 2, 1, 1, "#2f6b2a"); R(px + Math.sin(a) * 2, py - Math.cos(a) * 2, 1, 1, "#7cc95a"); }
          }
        }
        disc(o, o, 2, "#6b4f2a"); R(o - 1, o - 1, 1, 1, "#a8864a");
        return;
      }
      const [rim, body, mid, light, fleck] = pal.c, n = k > 11 ? 6 : 5, turn = hash(k * 7 + v) * 6.283, lobes = [];
      for (let i = 0; i < n; i++) { const a = turn + i / n * 6.283; lobes.push([o + Math.cos(a) * k * 0.46, o + Math.sin(a) * k * 0.42, k * (0.5 + hash(i + k + v * 3) * 0.14)]); }
      lobes.push([o - 1, o - 1, k * 0.58]);
      lobes.sort((p, q) => p[1] - q[1]);
      for (const [lx, ly, lr] of lobes) disc(Math.round(lx) + 1, Math.round(ly) + 1, Math.round(lr) + 1, rim);   // the outer rim, one shade darker
      for (const [lx, ly, lr] of lobes) {                             // each lobe: a dark crease, its body, a lighter middle, a lit top-left
        const X = Math.round(lx), Y = Math.round(ly), L = Math.round(lr);
        disc(X + 1, Y + 1, L, rim); disc(X, Y, L, body); disc(X - 1, Y - 1, Math.round(L * 0.7), mid);
        disc(X - Math.round(L * 0.35), Y - Math.round(L * 0.4), Math.max(1, Math.round(L * 0.3)), light);
      }
      for (let i = 0; i < k * 2; i++) {                              // light flecks up top, dark specks underneath
        const a = hash(i + k + v * 13) * 6.283, d = hash(i + k * 3 + v) * (k - 2), px = o + Math.cos(a) * d, py = o + Math.sin(a) * d;
        R(px, py, 1, 1, px + py < 2 * o - 2 ? fleck : rim);
      }
      if (pal.bloom) for (let i = 0; i < k * 2; i++) {               // blossom
        const a = hash(i * 5 + k) * 6.283, d = hash(i * 7 + k) * (k - 2), px = o + Math.cos(a) * d, py = o + Math.sin(a) * d;
        R(px, py, 2, 1, pal.bloom[0]); if (px + py < 2 * o) R(px, py - 1, 1, 1, pal.bloom[1]);
      }
    });
    TREES[key] = c;
  }
  g.drawImage(TREES[key], Math.round(x - k - 4), Math.round(y - k - 4));
}
function tree(x, y, r, t) {            // a tree that sways in the wind (orchard)
  const sway = Math.round(Math.sin(t / 900 + x * 0.05) * Math.min(1, S.weather.wind / 8));
  treeSprite(x + sway, y, r);
}
const BGP = 220;                       // the cached ground reaches this far beyond the farm
let bgCanvas = null, bgKey = "";
function background() {                // roads, grass, the forest ring and the wild plots, drawn only when they change
  const key = [green().join(), S.farm.land.join()].join("|");
  if (bgCanvas && key === bgKey) return bgCanvas;
  bgKey = key;
  const W = WORLD_W + 2 * BGP, H = WORLD_H + 2 * BGP, T = textures();
  bgCanvas = bgCanvas || canvas2(W, H);
  paintOn(bgCanvas, () => {
    g.save(); g.translate(BGP, BGP);
    g.fillStyle = pat(T.forest); g.fillRect(-BGP, -BGP, W, H);
    const wood = [];                                                 // loose trees over the tiled canopy, so the forest never repeats
    for (let i = 0; i < 420; i++) {
      const x = -BGP + hash(i + 1201) * W, y = -BGP + hash(i + 1202) * H;
      if (x > -14 && x < WORLD_W + 14 && y > -14 && y < WORLD_H + 14) continue;
      if (x < -BGP + 20 || y < -BGP + 20 || x > W - BGP - 20 || y > H - BGP - 20) continue;   // none cut by the canvas edge, where the tiled forest carries on
      if (Math.abs(y - MAIN_Y) < 26) continue;                                                // nor on the main road
      wood.push([x, y, 9 + hash(i + 1203) * 8, treeKind(i + 400)]);
    }
    for (const [x, y, r, v] of wood.sort((p, q) => p[1] - q[1])) treeSprite(x, y, r, v);
    g.fillStyle = pat(T.grass); g.fillRect(-6, -6, WORLD_W + 12, WORLD_H + 12);
    const edgeAt = (i, out) => { const along = hash(i * 1.3 + 50), side = i % 4;      // a point just outside one of the farm's four sides
      return side === 0 ? [along * WORLD_W, -out] : side === 1 ? [along * WORLD_W, WORLD_H + out] : side === 2 ? [-out, along * WORLD_H] : [WORLD_W + out, along * WORLD_H]; };
    for (let i = 0; i < 300; i++) { const out = 3 + hash(i + 701) * 12, [x, y] = edgeAt(i + 700, out); disc(x, y, Math.round(out * 0.7 + hash(i + 702) * 5), pat(T.grass)); }   // a ragged grass verge bites into the trees
    g.fillStyle = pat(T.dirt);
    for (let k = 0; k < 4; k++) {                                    // dirt roads with worn edges and wheel ruts
      const ry = k * (PH + ROAD), rx = k * (PW + ROAD);
      g.fillRect(0, ry, WORLD_W, ROAD); g.fillRect(rx, 0, ROAD, WORLD_H);
    }
    for (let k = 0; k < 4; k++) {
      const ry = k * (PH + ROAD), rx = k * (PW + ROAD);
      R(0, ry + 7, WORLD_W, 1, "#7a6448"); R(0, ry + ROAD - 8, WORLD_W, 1, "#7a6448");
      R(rx + 7, 0, 1, WORLD_H, "#7a6448"); R(rx + ROAD - 8, 0, 1, WORLD_H, "#7a6448");
      for (let x = 0; x < WORLD_W; x += 3) { R(x, ry - 1 + (hash(x + k) > 0.5 ? 1 : 0), 2, 1, green()[1]); R(x, ry + ROAD - (hash(x + k + 9) > 0.5 ? 1 : 0), 2, 1, green()[1]); }
      for (let y = 0; y < WORLD_H; y += 3) { R(rx - 1 + (hash(y + k) > 0.5 ? 1 : 0), y, 1, 2, green()[1]); R(rx + ROAD - (hash(y + k + 5) > 0.5 ? 1 : 0), y, 1, 2, green()[1]); }
    }
    const edge = [];                                                 // the forest's edge: crowns lean over the verge, bushes and ferns at their feet
    for (let i = 0; i < 230; i++) { const [x, y] = edgeAt(i + 90, 8 + hash(i + 51) * 14); if ((x < 0 || x > WORLD_W) && Math.abs(y - MAIN_Y) < 26) continue; edge.push([x, y, 9 + hash(i + 52) * 7, treeKind(i + 90)]); }
    for (const [x, y, r, v] of edge.sort((p, q) => p[1] - q[1])) treeSprite(x, y, r, v);
    for (let i = 0; i < 160; i++) {
      const [x, y] = edgeAt(i + 1500, 1 + hash(i + 1501) * 5), w = 2 + Math.round(hash(i + 1502) * 2);
      if ((x < 0 || x > WORLD_W) && Math.abs(y - MAIN_Y) < 18) continue;
      if (i % 3) { disc(x, y, w, "#2a5226"); disc(x - 1, y - 1, w - 1, "#3f7a36"); R(x - w + 1, y - w + 1, 2, 1, "#6aa850"); }                     // a bush
      else for (let k = -2; k <= 2; k++) R(x + k * 2, y - Math.abs(k) + 1, 1, 3 - Math.abs(k), k % 2 ? "#4a8a3e" : "#6aa850");                  // a fern
    }
    mainRoad(-BGP, WORLD_W + BGP);
    for (const pid of Object.keys(META.plots)) {
      const [ox, oy] = plotXY(pid), own = S.farm.land.includes(pid);
      g.save(); g.translate(ox, oy);
      if (!own) {                                                     // wild land: bush, trees, rocks, ferns
        g.globalAlpha = 0.5; R(0, 0, PW, PH, mix(green()[1], "#14301a", 0.4)); g.globalAlpha = 1;
        for (let i = 0; i < 14; i++) { const x = hash(i + 60 + pid.length) * PW, y = hash(i + 61 + pid.length) * PH; R(x, y, 10, 6, "#3e6a34"); R(x + 2, y - 2, 6, 2, "#5a8a48"); }
        const wild = [];
        for (let i = 0; i < 28; i++) wild.push([8 + hash(i + pid.length * 9) * (PW - 16), 8 + hash(i + 5 + pid.length * 9) * (PH - 16), 8 + hash(i + 2) * 7, treeKind(i + pid.length * 5)]);
        for (const [x, y, r, v] of wild.sort((p, q) => p[1] - q[1])) treeSprite(x, y, r, v);
        for (let i = 0; i < 10; i++) { const x = hash(i + 40 + pid.length) * PW, y = hash(i + 41) * PH; R(x, y + 1, 7, 4, "#5a5a54"); R(x, y, 7, 4, "#8a8a80"); R(x + 1, y, 4, 1, "#b8b8b0"); }
      } else for (let i = 0; i < 24; i++) {                            // clover and wildflowers on our own land
        const x = hash(i + pid.length * 31) * PW, y = hash(i + 9 + pid.length * 31) * PH;
        R(x, y, 1, 1, ["#f2c14e", "#f1ecd8", "#e88fb0", "#b8d8ff"][i % 4]); if (i % 3 === 0) R(x + 2, y + 1, 1, 1, green()[3]);
      }
      g.restore();
    }
    g.restore();
  });
  return bgCanvas;
}
function ground(t, cx, cy) {
  const bgc = background();
  blitMirrored(bgc, cx + BGP, cy + BGP, () => {                    // past the cached ground the forest tile simply carries on, lined up with it
    g.save(); g.translate(-Math.round(cx), -Math.round(cy)); g.fillStyle = pat(textures().forest); g.fillRect(Math.round(cx), Math.round(cy), VW, VH); g.restore(); });
}
// the main road: the lane in front of the house, tarmac, west to Molaö and east to Gawalo
const MAIN_Y = 2 * (PH + ROAD) + ROAD / 2;          // the lane between the middle and bottom rows
function mainRoad(x0, x1) {
  const y = MAIN_Y, w = x1 - x0;
  R(x0, y - 12, w, 24, "#b8a878"); R(x0, y - 11, w, 22, "#8a8a80"); R(x0, y - 10, w, 20, "#3a3d42"); R(x0, y - 9, w, 18, "#5d6064");
  R(x0, y - 8, w, 1, "#d8d4c4"); R(x0, y + 7, w, 1, "#d8d4c4");                                   // white edge lines
  for (let x = x0; x < x1; x += 2) { const h = hash(x * 0.37); R(x, y - 6 + Math.floor(h * 12), 1, 1, h > 0.5 ? "#666a6e" : "#54575b"); if (hash(x * 1.7) > 0.985) { g.globalAlpha = 0.5; disc(x, y + (hash(x) - 0.5) * 8, 3, "#4a4d52"); g.globalAlpha = 1; } }
  for (let x = Math.ceil(x0 / 20) * 20; x < x1; x += 20) R(x, y - 1, 10, 2, "#e8e4d0");          // centre dashes
  for (let k = 0; k < 4; k++) { const rx = k * (PW + ROAD); if (rx + ROAD > x0 && rx < x1) { R(rx, y - 12, ROAD, 3, "#8a7350"); R(rx, y + 9, ROAD, 3, "#8a7350"); } }   // where the farm lanes meet it
}
// passing traffic on the main road: motorbikes, an angkot, a pickup with bananas; they keep left, so eastbound on the north lane
const TRAFFIC = [{p: 23, o: 0, v: 70, d: 1, k: "bike"}, {p: 31, o: 9, v: 60, d: -1, k: "bike2"}, {p: 47, o: 20, v: 45, d: -1, k: "angkot"}, {p: 61, o: 37, v: 40, d: 1, k: "pickup"}];
function traffic(t, cx, cy) {
  const m = S.clock_min; if (m < 5 * 60 + 30 || m > 21 * 60 + 30) return;
  const s = t / 1000, span = WORLD_W + 2 * EDGE + 120;
  for (const c of TRAFFIC) {
    const q = ((s + c.o) % c.p) * c.v; if (q > span) continue;
    const x = c.d > 0 ? -EDGE - 60 + q : WORLD_W + EDGE + 60 - q, y = MAIN_Y + (c.d > 0 ? -4 : 6), X = Math.round(x - cx), Y = Math.round(y - cy);
    if (X < -40 || X > VW + 40 || Y < -30 || Y > VH + 30) continue;
    g.save(); g.translate(X, Y); if (c.d < 0) g.scale(-1, 1);
    g.globalAlpha = 0.25; R(-12, 0, 24, 2, "#000000"); g.globalAlpha = 1;
    const bob = Math.floor(t / 90) % 2;
    if (c.k.startsWith("bike")) {
      const col = c.k === "bike" ? "#c8302a" : "#2a5aa8";
      disc(-6, -2, 3, "#1d232a"); disc(6, -2, 3, "#1d232a"); R(-6, -3, 1, 1, "#9aa5af"); R(6, -3, 1, 1, "#9aa5af");
      R(-5, -7, 12, 4, col); R(4, -9, 4, 3, col); R(7, -10, 2, 2, "#f2e6a0"); R(-7, -6, 3, 2, "#3a3d42");
      R(-3, -14 - bob, 5, 7, c.k === "bike" ? "#3a78b8" : "#e8963c"); R(-2, -19 - bob, 5, 5, "#e8e4d8"); R(0, -18 - bob, 3, 2, "#1d232a");   // rider and helmet
      R(1, -12 - bob, 5, 2, "#c89a6a");
      if (c.k === "bike2") { R(-8, -16 - bob, 4, 6, "#c8403a"); R(-8, -20 - bob, 4, 4, "#1d232a"); }                             // a passenger
    } else if (c.k === "angkot") {
      disc(-9, -2, 3, "#1d232a"); disc(9, -2, 3, "#1d232a");
      R(-14, -16, 28, 13, "#2f9a8a"); R(-14, -16, 28, 2, "#4fc8b8"); R(-12, -13, 7, 5, "#a8d4f0"); R(-3, -13, 7, 5, "#a8d4f0"); R(6, -13, 6, 5, "#a8d4f0");
      R(-14, -6, 28, 1, "#f2c14e"); R(12, -8, 2, 2, "#f2e6a0"); R(-14, -18, 10, 2, "#c9c6b8");
    } else {
      disc(-8, -2, 3, "#1d232a"); disc(8, -2, 3, "#1d232a");
      R(2, -15, 12, 12, "#e8e4d8"); R(6, -13, 7, 5, "#a8d4f0"); R(-14, -9, 16, 6, "#d8d4c8"); R(-14, -9, 16, 1, "#f4f1e8"); R(13, -6, 1, 2, "#f2e6a0");
      for (let k = 0; k < 5; k++) { R(-13 + k * 3, -13, 3, 4, k % 2 ? "#f2c14e" : "#c8b83a"); R(-12 + k * 3, -14, 1, 1, "#5aa84a"); }   // a load of bananas
    }
    g.restore();
  }
}
function blitMirrored(c, sx, sy, beyond) {   // draw a cached map from (sx, sy); past its edges it carries on (as its mirror image, or as beyond() paints it), so a big window never finds a border
  sx = Math.round(sx); sy = Math.round(sy);
  const W = c.width, H = c.height;
  if (sx >= 0 && sy >= 0 && sx + VW <= W && sy + VH <= H) { g.drawImage(c, sx, sy, VW, VH, 0, 0, VW, VH); return; }
  if (beyond) { beyond(); g.drawImage(c, -sx, -sy); return; }
  for (const fx of [-1, 0, 1]) for (const fy of [-1, 0, 1]) {
    const ox = fx * W - sx, oy = fy * H - sy;
    if (ox >= VW || oy >= VH || ox + W <= 0 || oy + H <= 0) continue;
    g.save(); g.translate(ox + (fx ? W : 0), oy + (fy ? H : 0)); g.scale(fx ? -1 : 1, fy ? -1 : 1); g.drawImage(c, 0, 0); g.restore();
  }
}

// ---------------------------------------------------------------- moving cloud shadows
const CLOUDS = [];
function cloudShapes() {               // four soft cloud shadows: a puffy union of discs with a dithered rim
  for (let k = 0; k < 4; k++) {
    const W = 150 + k * 30, H = 90 + k * 14, c = canvas2(W, H);
    paintOn(c, () => {
      const puffs = 7 + k * 2;
      for (let i = 0; i < puffs; i++) {
        const x = W * (0.2 + 0.6 * hash(i + k * 13)), y = H * (0.3 + 0.4 * hash(i + k * 17)), r = H * (0.18 + 0.16 * hash(i + k * 19));
        disc(x, y, Math.round(r + 4), "#0a1a14");
      }
      const id = g.getImageData(0, 0, W, H), d = id.data;            // dither the rim so the edge is soft but still pixel art
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = (y * W + x) * 4;
        if (!d[i + 3]) continue;
        const edge = !d[i + 3 - 4] || !d[i + 3 + 4] || !d[i + 3 - W * 4] || !d[i + 3 + W * 4];
        const near = !d[i + 3 - 8] || !d[i + 3 + 8] || !d[i + 3 - W * 8] || !d[i + 3 + W * 8];
        if (edge || (near && (x + y) % 2)) d[i + 3] = 0;
      }
      g.putImageData(id, 0, 0);
    });
    CLOUDS.push(c);
  }
}
function cloudShadows(t, cx, cy) {
  const look = S.weather.look, dl = daylight();
  if (dl < 0.05) return;
  if (!CLOUDS.length) cloudShapes();
  if (look === "storm" && hash(Math.floor(t / 90)) > 0.975 && flash <= 0) { flash = 1; sfx.thunder(); }
  const n = {clear: 3, cloudy: 9, rain: 12, storm: 15}[look] || 3, alpha = ({clear: 0.08, cloudy: 0.16, rain: 0.2, storm: 0.26}[look] || 0.1) * dl;
  const day = S.farm.calendar.day, ang = hash(day * 7.1) * 6.283 + Math.sin(t / 90000) * 0.5;       // the day's wind, veering slowly
  const speed = (4 + S.weather.wind * 1.8) / 1000, vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
  const spanX = WORLD_W + 2 * BGP + 300, spanY = WORLD_H + 2 * BGP + 300;
  for (let i = 0; i < n; i++) {
    const c = CLOUDS[i % 4], sc = 0.8 + 0.25 * Math.sin(t / 9000 + i * 1.7) + 0.4 * hash(i + 3);   // clouds swell and shrink
    const w = c.width * sc, h = c.height * sc;
    const x = ((hash(i) * spanX + t * vx) % spanX + spanX) % spanX - BGP - 150 - cx, y = ((hash(i + 1) * spanY + t * vy) % spanY + spanY) % spanY - BGP - 150 - cy;
    if (x > VW || y > VH || x + w < 0 || y + h < 0) continue;
    g.globalAlpha = alpha * (0.75 + 0.25 * Math.sin(t / 5000 + i));
    g.drawImage(c, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  g.globalAlpha = 1;
}
function disc(x, y, r, c) {
  for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); R(x - w, y + dy, 2 * w + 1, 1, c); }
}

function rain(t, cx, cy) {
  if (!S.weather.rain) return;
  const storm = S.weather.look === "storm", slant = storm ? 0.14 : 0.05;
  g.globalAlpha = 0.6;
  for (let i = 0; i < (storm ? 130 : 80) * VW * VH / 64000; i++) {
    const x = (hash(i) * (VW + 20) + t * slant) % (VW + 20) - 10, y = (hash(i + 20) * VH + t * 0.3) % VH;
    R(x, y, 1, storm ? 4 : 3, "#c4dcf2");
  }
  g.globalAlpha = 1;
  if (Math.random() < 0.9) for (let k = 0; k < 3; k++)            // splashes on the ground
    parts.push({x: cx + Math.random() * VW, y: cy + Math.random() * VH, vx: 0, vy: -0.25, life: 10, max: 10, c: "#d8e8f6", gr: 0.05, w: 2});
}

function grass(seed, t) {              // a few tufts on our land that bend with the wind (the rest is in the cached ground)
  const wind = Math.min(2, S.weather.wind / 6), G = green();
  for (let i = 0; i < 40; i++) {
    const x = hash(i + 3 + seed * 500) * PW, y = hash(i + 7 + seed * 500) * PH, bend = Math.round(Math.sin(t / 500 + x / 13) * wind);
    R(x, y, 1, 2, G[2]); R(x + bend, y - 1, 1, 1, G[3]);
  }
}

function windsock(t, h) {
  const w = Math.min(1, S.weather.wind / 15);
  R(56, 22, 1, 18, "#cfd3d6");
  for (let i = 0; i < 4; i++) {
    const len = 2 + 2 * w, y = 22 + i * 0.4 + (1 - w) * i * 1.4 + Math.sin(t / 150 + i) * w;
    R(57 + i * len, y, len + 0.5, 2, i % 2 ? "#f2f2f2" : "#e35a2c");
  }
  R(53, 30, 3, 3, "#5d6672");                                   // wind and rain sensor box
  if (h.field.wires.includes("wind") || h.field.wires.includes("rain")) brokenWire(t, 54, 33);
}
function brokenWire(t, x, y) {       // a cut cable swinging, with a spark now and then
  const sw = Math.round(Math.sin(t / 300) * 2);
  R(x, y, 1, 3, "#1d232a"); R(x + sw, y + 3, 1, 3, "#1d232a");
  if (Math.floor(t / 120) % 7 === 0) { R(x + sw - 1, y + 6, 3, 1, "#ffe27a"); R(x + sw, y + 5, 1, 3, "#ffe27a"); }
}

function plantSprite(x, cy, z, i) {
  const crop = z.crop, m = z.maturity / 100, hp = z.health / 100, seed = hash(i * 7.3 + cy * 3.1);
  if (z.stage === "dead") { R(x - 2, cy - 1, 5, 3, "#6b4a2a"); return; }
  const leaf = mix(LEAF[crop], "#a08a3c", Math.min(1, (1 - hp) * 0.9));
  const dark = mix(leaf, "#0f2a12", 0.35);
  const s = Math.max(1, Math.round(1 + m * 5 + (seed - 0.5)));
  if (z.stage === "seedling") { R(x, cy - 1, 1, 3, leaf); R(x - 1, cy - 1, 1, 1, leaf); R(x + 1, cy - 2, 1, 1, leaf); return; }
  if (crop === "rice") {                                     // tufts of blades; golden drooping panicles when ripe
    const gold = z.stage === "ripe" ? 1 : z.stage === "flowering" ? 0.35 : 0, blade = mix(leaf, "#d8b84a", gold);
    for (let k = -2; k <= 2; k++) R(x + k, cy - s - 1 + Math.abs(k), 1, s + 3 - Math.abs(k), k % 2 ? blade : mix(blade, "#0f2a12", 0.2));
    if (gold) for (let k = -2; k <= 2; k += 2) { R(x + k, cy - s - 2, 1, 2, "#e8c35a"); R(x + k + 1, cy - s - 1, 1, 1, "#c8a03a"); }
    return;
  }
  if (crop === "corn" || crop === "sugarcane") {             // a tall stalk with long leaves; a cob, or banded canes
    const tall = s + 4, col = crop === "corn" ? leaf : "#8a6a8a";
    R(x, cy - tall, 1, tall + 3, mix(col, "#0f2a12", 0.2));
    if (crop === "sugarcane") { R(x + 2, cy - tall + 2, 1, tall + 1, col); for (let k = cy - tall; k < cy + 3; k += 3) { R(x, k, 1, 1, "#d8c8a8"); R(x + 2, k + 1, 1, 1, "#d8c8a8"); } }
    for (let k = 0; k < 3; k++) { const ly = cy - tall + 3 + k * 3, dir = k % 2 ? 1 : -1; R(x + dir, ly, 3 * dir > 0 ? 3 : 1, 1, leaf); R(x + dir * 3, ly + 1, 1, 1, leaf); if (dir < 0) R(x - 3, ly, 3, 1, leaf); }
    if (crop === "corn" && z.stage !== "growing") R(x, cy - tall - 2, 1, 2, "#d8c060");                      // tassel
    if (crop === "corn" && z.stage === "ripe") { R(x + 1, cy - 2, 2, 4, "#f2d04a"); R(x + 1, cy - 3, 2, 1, "#6aa04a"); }
    return;
  }
  if (crop === "ginger" || crop === "cassava") {             // a leafy clump; brown roots show at the base when ripe
    if (crop === "ginger") for (let k = -2; k <= 2; k++) R(x + k, cy - s - 2 + Math.abs(k), 1, s + 2, k % 2 ? leaf : dark);
    else { R(x, cy - s, 1, s + 2, "#8a5a3a"); for (const [dx, dy] of [[-2, -1], [2, -1], [0, -3], [-3, 1], [3, 1]]) { R(x + dx * 1.4 - 1, cy - s + dy + 2, 3, 2, leaf); R(x + dx * 1.4, cy - s + dy + 2, 1, 1, dark); } }
    if (z.stage === "ripe") { R(x - 3, cy + 2, 3, 2, crop === "ginger" ? "#d8a860" : "#a8784a"); R(x + 1, cy + 2, 3, 2, crop === "ginger" ? "#c89850" : "#8a6038"); }
    return;
  }
  if (crop === "okra") {                                     // a stiff stalk with hand-shaped leaves; pods point up when ripe
    const tall = s + 3, red = z.variant && /Red/.test(z.variant);
    R(x, cy - tall, 1, tall + 3, red ? "#8a3a3a" : dark);
    for (let k = 0; k < 3; k++) { const ly = cy - tall + 2 + k * 3, d = k % 2 ? 1 : -1; R(x + (d > 0 ? 1 : -3), ly, 3, 2, leaf); R(x + (d > 0 ? 3 : -3), ly - 1, 1, 1, leaf); R(x + (d > 0 ? 1 : -2), ly + 1, 1, 1, dark); }
    if (z.stage === "flowering") { R(x + 1, cy - tall - 1, 2, 2, FLOWER.okra); R(x + 1, cy - tall, 1, 1, "#8a2a4a"); }
    if (z.stage === "ripe") for (const dx of [-2, 2]) { R(x + dx, cy - tall + 3, 1, 4, red ? "#b5402f" : "#7cc242"); R(x + dx, cy - tall + 3, 1, 1, mix(red ? "#b5402f" : "#7cc242", "#ffffff", 0.4)); }
    return;
  }
  if (crop === "bittergourd") {                              // a vine on a stake; warty fruit hangs when ripe
    R(x, cy - s - 3, 1, 2 * s + 5, "#8a6a3a"); R(x - 3, cy - s - 3, 7, 1, "#8a6a3a");
    for (let k = 0; k < s + 3; k++) { const vx = x - 3 + (k * 5) % 7, vy = cy - s - 2 + k * 2; R(vx, vy, 2, 2, k % 2 ? leaf : dark); R(vx, vy, 1, 1, mix(leaf, "#e9f7c4", 0.3)); }
    if (z.stage === "flowering") R(x + 2, cy - 2, 1, 1, FLOWER.bittergourd);
    if (z.stage === "ripe") for (const dx of [-3, 2]) { R(x + dx, cy - 2, 2, 5, "#5aa83a"); R(x + dx, cy - 1, 1, 1, "#8ad85a"); R(x + dx + 1, cy + 1, 1, 1, "#8ad85a"); }
    return;
  }
  if (crop === "pumpkin" || crop === "watermelon") {         // a sprawling vine of big leaves; a pumpkin or a striped melon
    const rw = s + 2;
    for (let k = 0; k < 6 + rw; k++) {
      const lx = x + (hash(seed * 11 + k) - 0.5) * 2 * rw, ly = cy + (hash(seed * 19 + k) - 0.5) * s;
      R(lx - 2, ly - 1, 4, 3, dark); R(lx - 2, ly - 1, 3, 2, leaf); R(lx - 1, ly - 1, 1, 1, mix(leaf, "#e9f7c4", 0.35));
    }
    if (z.stage === "flowering") for (let k = 0; k < 2; k++) R(x - 2 + k * 4, cy - 1, 2, 1, FLOWER[crop]);
    if (z.stage === "ripe") {
      if (crop === "pumpkin") { R(x - 3, cy - 1, 6, 4, "#e8862c"); R(x - 3, cy - 1, 6, 1, "#f2a85a"); R(x - 1, cy - 1, 1, 4, "#c86a1c"); R(x + 1, cy - 1, 1, 4, "#c86a1c"); R(x, cy - 2, 1, 1, "#5a8a2a"); }
      else { R(x - 4, cy - 1, 7, 4, "#2f7a2f"); for (let k = -3; k < 3; k += 2) R(x + k, cy - 1, 1, 4, "#5aa84a"); R(x - 3, cy - 1, 4, 1, "#7cc86a"); }
    }
    return;
  }
  if (crop === "sweetpotato") {                              // a low carpet of heart-shaped leaves; purple roots when ripe
    for (let k = 0; k < 5 + s; k++) { const lx = x + (hash(seed * 7 + k) - 0.5) * 2 * (s + 1), ly = cy + (hash(seed * 5 + k) - 0.5) * s; R(lx - 1, ly, 3, 2, k % 3 ? leaf : "#7a5a8a"); R(lx, ly + 2, 1, 1, dark); }
    if (z.stage === "flowering") R(x, cy - 1, 1, 1, FLOWER.sweetpotato);
    if (z.stage === "ripe") { R(x - 3, cy + 2, 3, 2, "#9a4a8a"); R(x + 1, cy + 2, 3, 2, "#7a3a6a"); R(x - 3, cy + 2, 1, 1, "#c88ab8"); }
    return;
  }
  if (crop === "patchouli") {                                // a dense, dark, fragrant bush with soft fuzzy leaves
    for (let k = 0; k < 6 + 2 * s; k++) { const lx = x + (hash(seed * 23 + k) - 0.5) * 2 * s, ly = cy - s / 2 + (hash(seed * 29 + k) - 0.5) * 1.6 * s; R(lx - 1, ly - 1, 3, 3, dark); R(lx - 1, ly - 1, 2, 2, leaf); R(lx, ly - 1, 1, 1, "#7aa87a"); }
    if (z.stage === "flowering" || z.stage === "ripe") for (let k = 0; k < 2; k++) R(x - 1 + k * 2, cy - s - 1, 1, 2, FLOWER.patchouli);
    return;
  }
  if (crop === "pineapple") {                                // a rosette of spiky leaves; the fruit rises from the middle
    for (const [dx, h2] of [[-4, 2], [-3, 4], [-1, 5], [1, 5], [3, 4], [4, 2]]) { const hh = Math.max(1, Math.round(h2 * (0.5 + m * 0.6))); R(x + dx, cy - hh + 1, 1, hh + 1, dx % 2 ? leaf : dark); }
    R(x - 4, cy + 1, 9, 1, dark);
    if (z.stage === "flowering") { R(x - 1, cy - 4, 3, 3, FLOWER.pineapple); }
    if (z.stage === "ripe") { R(x - 1, cy - 6, 3, 5, "#e8b83a"); R(x - 1, cy - 6, 1, 5, "#f2d06a"); R(x, cy - 4, 1, 1, "#a8761b"); R(x + 1, cy - 2, 1, 1, "#a8761b"); R(x - 1, cy - 8, 3, 2, "#4a8a3a"); R(x, cy - 9, 1, 1, "#4a8a3a"); }
    return;
  }
  if (crop === "red_rice" || crop === "lemongrass") {        // tufts of blades: red rice droops dark red panicles, lemongrass stands pale
    const ripe = z.stage === "ripe", blade = crop === "red_rice" && ripe ? mix(leaf, "#a8742a", 0.5) : leaf;
    for (let k = -2; k <= 2; k++) R(x + k, cy - s - 1 + Math.abs(k), 1, s + 3 - Math.abs(k), k % 2 ? blade : mix(blade, "#0f2a12", 0.2));
    if (crop === "red_rice" && z.stage !== "growing") for (let k = -2; k <= 2; k += 2) { R(x + k, cy - s - 2, 1, 2, ripe ? "#a8402a" : "#c8a85a"); R(x + k + 1, cy - s - 1, 1, 1, "#6a2a1a"); }
    if (crop === "lemongrass" && ripe) R(x - 2, cy + 1, 5, 2, "#e8e0b0");
    return;
  }
  if (crop === "torchginger") {                              // a ginger clump; the pink torch flower on its own stalk
    for (let k = -2; k <= 2; k++) R(x + k, cy - s - 2 + Math.abs(k), 1, s + 2, k % 2 ? leaf : dark);
    if (z.stage === "flowering" || z.stage === "ripe") { R(x + 3, cy - s, 1, s + 2, "#8a5a3a"); R(x + 2, cy - s - 3, 3, 3, FLOWER.torchginger); R(x + 3, cy - s - 4, 1, 1, "#f28aa8"); }
    return;
  }
  if (crop === "papaya" || crop === "banana") {              // a single trunk under a crown: papayas hang below it, bananas in a bunch
    const tall = s + 4;
    R(x, cy - tall, 2, tall + 3, crop === "papaya" ? "#a8a070" : "#7a8a4a");
    for (const [dx, dy] of [[-4, 0], [3, 0], [-3, -2], [2, -2], [-1, -3]]) R(x + dx, cy - tall + dy, crop === "banana" ? 4 : 3, 2, dx % 2 ? leaf : dark);
    if (z.stage === "ripe" && crop === "papaya") for (const dx of [-1, 2]) { R(x + dx, cy - tall + 3, 2, 3, "#f29a3a"); R(x + dx, cy - tall + 3, 1, 1, "#f8c070"); }
    if (z.stage === "ripe" && crop === "banana") { R(x + 2, cy - tall + 3, 3, 4, "#f2d04a"); R(x + 2, cy - tall + 3, 1, 4, "#c8a830"); }
    if (z.stage === "flowering") R(x + 2, cy - tall + 4, 2, 2, FLOWER[crop]);
    return;
  }
  if (crop === "dragonfruit") {                              // a climbing cactus on a concrete post; pink fruit with green tips
    R(x, cy - s - 3, 2, s + 6, "#9a9a90");
    for (const [dx, dy] of [[-3, -1], [2, -1], [-2, 1], [2, 2]]) R(x + dx, cy - s + dy, 3, 1, dark);
    R(x - 2, cy - s - 3, 6, 2, leaf);
    if (z.stage === "flowering") R(x - 1, cy - s - 5, 3, 2, FLOWER.dragonfruit);
    if (z.stage === "ripe") for (const dx of [-3, 3]) { R(x + dx, cy - s, 2, 3, "#d8306a"); R(x + dx, cy - s - 1, 1, 1, "#6cc37a"); }
    return;
  }
  if (crop === "coffee" || crop === "durian" || crop === "cocoa") {   // a small orchard tree: red cherries, spiky green durians, or pods on the trunk
    const tall = s + 3;
    R(x, cy - tall + 2, 1, tall + 1, "#6b4a2a");
    for (let k = 0; k < 5 + s; k++) { const lx = x + (hash(seed * 31 + k) - 0.5) * 2.2 * s, ly = cy - tall + (hash(seed * 37 + k) - 0.5) * 1.4 * s; R(lx - 1, ly - 1, 3, 2, k % 2 ? leaf : dark); }
    if (z.stage === "flowering") R(x - 1, cy - tall, 1, 1, FLOWER[crop]);
    if (z.stage === "ripe") {
      if (crop === "coffee") for (const [dx, dy] of [[-3, 1], [1, 0], [-1, 3], [2, 3]]) { R(x + dx, cy - tall + dy, 2, 2, "#c8202a"); R(x + dx, cy - tall + dy, 1, 1, "#f06a5a"); }
      if (crop === "durian") { R(x - 3, cy - 1, 3, 3, "#9aa83a"); R(x - 3, cy - 1, 1, 1, "#5a6a1a"); R(x + 1, cy - 2, 3, 3, "#9aa83a"); R(x + 3, cy - 2, 1, 1, "#5a6a1a"); }
      if (crop === "cocoa") { R(x + 1, cy - 2, 2, 3, "#e8862c"); R(x - 2, cy, 2, 3, "#c8742a"); }
    }
    return;
  }
  if (crop === "vanilla") {                                  // a vine climbing a stake; long green pods hang when ripe
    R(x, cy - s - 3, 1, 2 * s + 5, "#8a6a3a");
    for (let k = 0; k < s + 2; k++) R(x - 1 + (k % 2) * 2, cy - s - 2 + k * 2, 2, 1, k % 2 ? leaf : dark);
    if (z.stage === "flowering") R(x + 1, cy - 1, 2, 1, FLOWER.vanilla);
    if (z.stage === "ripe") for (let k = 0; k < 3; k++) R(x - 2 + k * 2, cy - 1, 1, 5, "#5a7a2a");
    return;
  }
  if (crop === "shallot") {                                  // upright green shoots; bulbs show when ripe
    for (let k = -1; k <= 1; k++) R(x + k * 2, cy - s - 1 + Math.abs(k), 1, s + 2, k ? leaf : dark);
    if (z.stage === "ripe") { R(x - 2, cy + 1, 5, 3, "#b0506a"); R(x - 1, cy + 1, 3, 1, "#d88aa0"); }
    return;
  }
  if (crop === "longbean") {                                 // a vine on a stake with long hanging pods
    R(x, cy - s - 3, 1, 2 * s + 5, "#8a6a3a");
    for (let k = 0; k < s + 2; k++) R(x - 2 + (k % 2) * 3, cy - s - 2 + k * 2, 2, 2, k % 2 ? leaf : dark);
    if (z.stage === "flowering") R(x + 1, cy - 2, 1, 1, FLOWER.longbean);
    if (z.stage === "ripe") for (let k = 0; k < 3; k++) R(x - 3 + k * 3, cy - 1, 1, 5, "#7ac84a");
    return;
  }
  if (crop === "lettuce" || crop === "kangkung" || crop === "amaranth" || crop === "pakchoi") {
    R(x - s, cy - s + 1, 2 * s + 1, 2 * s - 1, dark);
    R(x - s + 1, cy - s, 2 * s - 1, 2 * s + 1, dark);
    R(x - s + 1, cy - s + 1, 2 * s - 1, 2 * s - 1, leaf);
    if (crop === "pakchoi") { R(x - 1, cy - s + 1, 3, 2 * s - 1, "#e9f7c4"); }
    if (crop === "amaranth") R(x - 1, cy - 1, 3, 3, "#c43a6a");
    if (crop === "lettuce") R(x - 1, cy - 1, 3, 3, mix(leaf, "#e9f7c4", 0.5));
    else if (crop === "kangkung") { R(x - s, cy, 2 * s + 1, 1, dark); R(x, cy - s, 1, 2 * s + 1, dark); }
    return;
  }
  const wide = crop === "melon" ? 2 : 1, low = crop === "strawberry" ? 0.6 : 1;
  const rw = Math.round(s * wide), rh = Math.max(1, Math.round(s * low));
  const light = mix(leaf, "#e9f7c4", 0.35);
  for (let k = 0; k < 4 + 3 * rw; k++) {                  // a bush of small two-tone leaves
    const lx = x + (hash(seed * 13 + k) - 0.5) * 2 * rw, ly = cy + (hash(seed * 17 + k) - 0.5) * 2 * rh;
    R(lx - 1, ly - 1, 3, 3, dark); R(lx - 1, ly - 1, 2, 2, leaf); R(lx - 1, ly - 1, 1, 1, light);
  }
  if (z.stage === "flowering") for (let k = 0; k < 3; k++) R(x - rw + 1 + hash(seed + k) * 2 * rw, cy - rh + 1 + hash(seed + k + 4) * 2 * rh, 1, 1, FLOWER[crop]);
  if (z.stage === "ripe") {
    const col = META.crops[crop].colour;
    if (crop === "melon") { R(x - 2, cy - 1, 4, 3, col); R(x - 1, cy - 2, 2, 5, col); }
    else if (crop === "eggplant" || crop === "paprika") for (let k = 0; k < 3; k++) {
      const fx2 = x - rw + 1 + hash(seed + k) * (2 * rw - 2), fy = cy - rh + 1 + hash(seed + k + 4) * (2 * rh - 2);
      R(fx2, fy, 2, crop === "eggplant" ? 4 : 3, col); R(fx2, fy - 1, 2, 1, "#2a5a2a");
    }
    else if (crop === "cucumber") for (let k = 0; k < 3; k++) R(x - rw + 1 + hash(seed + k) * 2 * rw, cy - 1 + k, 3, 1, "#1e5d22");
    else for (let k = 0; k < 4; k++) R(x - rw + 1 + hash(seed + k) * (2 * rw - 1), cy - rh + 1 + hash(seed + k + 4) * (2 * rh - 1), crop === "chili" ? 1 : 2, crop === "chili" ? 2 : 1, col);
  }
}

const animOf = (kind, h, z) => anims.find(a => a.kind === kind && a.h === h && (z === undefined || a.z === z));
const prog = (a, t) => Math.min(1, (t - a.t0) / a.dur);

function greenhouse(t, h, hi) {
  const p = h.plc, fd = h.field, cool = has("cool");
  const m = S.clock_min, sunX = (m - 360) / 720, dl = daylight();     // a shadow that follows the sun
  if (dl > 0.2) { g.globalAlpha = 0.28 * dl; R(sunX < 0.5 ? 308 : 62, 46, 8, 148, "#13241a"); R(74, 192, 236, 5, "#13241a"); g.globalAlpha = 1; }
  R(70, 42, 238, 150, PAINT[S.farm.style.paint]);                  // frame in the farm's paint
  if (has("film")) R(70, 42, 238, 1, "#ffffff");                    // the clear film catches the light
  R(72, 44, 234, 146, "#36414a");
  if (cool) {                                                       // pad wall: wet blue, dry tan
    const wet = fd.pad_dry ? 0 : fd.pad_wet;
    R(73, 52, 3, 130, mix("#c9b48a", "#5aa9e6", wet));
    for (let y = 54; y < 180; y += 4) R(73, y, 3, 1, fd.pad_dry ? "#8a6a3a" : mix("#b39c70", "#7fc0ee", wet));
  }
  R(78, 44, 224, 5, "#9aa6b0");                                     // ridge vent opens with its real position
  R(80, 45, 220 * fd.vent / 100, 3, "#1a2026");
  if (fd.vent_stuck) {                                              // motor runs, vent does not move
    R(298, 41, 6, 6, "#5d6672");
    if (Math.floor(t / 90) % 2) { R(303, 39, 2, 2, "#ffe27a"); R(305, 42, 2, 1, "#ff9a3c"); R(301, 38, 1, 2, "#ffe27a"); }
  }
  for (let i = 0; i < 4; i++) {
    const y = BED_Y[i], z = h.zones[i];
    const on = sel.h === hi && sel.z === i, hov = hoverSpot && hoverSpot.type === "bed" && hoverSpot.h === hi && hoverSpot.z === i;
    R(BED_X0 - 2, y - 1, BED_X1 - BED_X0 + 4, 20, on ? "#f2d06b" : hov ? "#8b93c9" : "#2b3238");
    R(78, y + 5, 6, 8, "#1d232a"); text(String(i + 1), 79, y + 11);
    const a = animOf("bed", hi, i);
    if (z.locked && !a) { lockedBed(y, i, hi); continue; }
    const dry = Math.min(1, z.deficit / 160);
    if (soilPat) { g.fillStyle = soilPat; g.fillRect(BED_X0, y, BED_X1 - BED_X0, 18); g.globalAlpha = dry * 0.6; R(BED_X0, y, BED_X1 - BED_X0, 18, "#b89a6a"); g.globalAlpha = 1; }
    else R(BED_X0, y, BED_X1 - BED_X0, 18, mix("#5b3b26", "#9a7b55", dry));
    for (let k = 0; k < 20; k++) R(BED_X0 + hash(k + i * 40) * (BED_X1 - BED_X0), y + hash(k + 3 + i * 40) * 18, 1, 1, "#6e4a31");
    if (a) { tilling(t, y, i, prog(a, t)); continue; }
    R(BED_X0, y + 9, BED_X1 - BED_X0, 1, "#8a949c");                 // drip line
    const drops = Math.round(14 * Math.min(1.4, fd.drip[i] / 1250));
    for (let k = 0; k < drops; k++) {                               // water runs along the line and drips into the soil
      const dx = BED_X0 + ((k * 15 + t * 0.03) % (BED_X1 - BED_X0)), fall = (t / 250 + k * 0.37) % 1;
      R(dx, y + 9, 2, 1, "#7fd0ff"); R(BED_X0 + 6 + k * 14.5, y + 10 + fall * 4, 1, 1, "#9fdcff");
    }
    if (fd.leak[i] || puddles[hi * 4 + i]) puddle(t, y, hi * 4 + i, fd.leak[i], fd.leaking[i]);
    const air = fd.fans.some(Boolean) || fd.vent > 40 ? 1 : 0;        // leaves move in the air flow
    if (z.crop) for (let k = 0; k < 9; k++) {
      const px = BED_X0 + 11 + k * 23, sw = air && z.stage !== "dead" ? Math.round(Math.sin(t / 520 + k * 1.7 + i)) : 0;
      plantSprite(px + sw, y + 9, z, k);
      if (z.stage === "ripe" && hash(k + i * 9 + Math.floor(t / 300)) > 0.93) { R(px + sw, y + 3, 1, 1, "#ffffff"); R(px + sw - 1, y + 4, 3, 1, "#fff6c0"); }
    }
    if (z.pest) pests(t, y, i);
  }
  if (has("fog") && fd.fog) {
    g.globalAlpha = 0.35;
    for (let k = 0; k < 60; k++) R(80 + (hash(k) * 220 + t * 0.01) % 220, 50 + (hash(k + 9) * 120 + Math.sin(t / 500 + k) * 3), 2, 2, "#f4f8fb");
    g.globalAlpha = 1;
  }
  if (cool) [0, 1, 2].forEach(j => {                                // exhaust fans
    const y = 70 + j * 40, on = fd.fans[j], trip = fd.fan_trip[j];
    R(302, y - 5, 6, 11, trip ? "#8a2a22" : "#5b646c");
    const a = on ? Math.floor(t / 60) % 2 : 0;
    R(303, y - 3 + a, 4, 1, "#d7dde2"); R(304 + a, y - 4, 1, 9, "#d7dde2");
    if (trip && Math.floor(t / 400) % 2) R(302, y - 9, 6, 2, "#e0574b");
    if (on) for (let k = 0; k < 4; k++) R(90 + ((k * 55 + t * 0.06) % 200), y + 2, 6, 1, "#7fd0ff80");
  });
  path();
  if (has("robot")) {
    const target = sel.h === hi ? BED_X0 + 40 + sel.z * 40 : BED_X0 + 100 + Math.sin(t / 3000 + hi) * 80;
    robotX[hi] += Math.sign(target - robotX[hi]) * Math.min(Math.abs(target - robotX[hi]), 0.6);
    robot(robotX[hi], PATH_Y + 2, t);
  }
  if (has("net") && fd.net > 3) {                                   // shade net (dither over the house)
    g.globalAlpha = 0.38 * fd.net / 100;
    for (let y = 44; y < 190; y += 2) for (let x = 72 + (y % 4); x < 306; x += 4) R(x, y, 2, 1, "#0d1014");
    g.globalAlpha = 1;
  } else if (has("net")) R(72, 42, 234, 2, "#3a4a3a");             // net rolled up on the ridge
  if (S.farm.boosts.lamp != null) for (let i = 0; i < 4; i++) if (!h.zones[i].locked) {   // grow lamps over each bed
    R(BED_X0 + 4, BED_Y[i] - 3, BED_X1 - BED_X0 - 8, 1, "#c58be0");
    g.globalAlpha = 0.12 + 0.04 * Math.sin(t / 300); R(BED_X0, BED_Y[i] - 2, BED_X1 - BED_X0, 20, "#e070ff"); g.globalAlpha = 1;
  }
  if (p.rh > 92) { g.globalAlpha = 0.18; for (let k = 0; k < 70; k++) R(72 + hash(k) * 234, 44 + hash(k + 4) * 146, 1, 1, "#ffffff"); g.globalAlpha = 1; }   // condensation
  const gl = (t / 7000) % 1;                                        // a glint sweeping across the glass
  if (gl < 0.35) { g.globalAlpha = 0.13; for (let k = 0; k < 150; k += 2) R(70 + gl / 0.35 * 300 - k * 0.6 - 40, 44 + k, 8, 2, "#ffffff"); g.globalAlpha = 1; }
  if (fd.wires.includes("temp")) brokenWire(t, 190, 60);           // the air temperature sensor in the house
  R(188, 56, 5, 4, "#e8ecef");
}

let soilPat = null;
{ const im = new Image(); im.onload = () => { soilPat = g.createPattern(im, "repeat"); }; im.src = "img/soil.png"; }
const PAINT = {white: "#c3c9ce", green: "#4f9a62", red: "#b5402f", blue: "#4a86c8", yellow: "#d8b03a", purple: "#7a4a9a", teal: "#2f9a9a", orange: "#e0802c"};
function path() {
  const st = S.farm.style.path;
  if (st === "brick") {
    R(84, PATH_Y - 3, 212, 14, "#7a3a2a");
    for (let y = 0; y < 14; y += 3) for (let x = (y % 6 ? 0 : 4); x < 212; x += 8) R(84 + x, PATH_Y - 3 + y, 7, 2, "#a8553a");
  } else if (st === "planks") {
    R(84, PATH_Y - 3, 212, 14, "#8a6a3a");
    for (let x = 0; x < 212; x += 6) R(84 + x, PATH_Y - 3, 1, 14, "#6b4f2a");
  } else if (st === "stone") {
    R(84, PATH_Y - 3, 212, 14, green()[0]);
    for (let x = 86; x < 292; x += 11) { R(x, PATH_Y - 1 + (x % 3), 8, 6, "#9a9a90"); R(x + 1, PATH_Y - 1 + (x % 3), 6, 1, "#c0c0b8"); }
  } else R(84, PATH_Y - 3, 212, 14, "#7b8288");
}
const decorAt = (...a) => typeof Decor !== "undefined" && Decor.draw(...a);   // decorations of the pens, pond, grove and greenhouses (decor.js)
function decor(t, hi) {                // cosmetics outside the greenhouse
  const d = S.farm.style.decor, m = S.clock_min, night = m >= 18 * 60 + 30 || m < 6 * 60, mc = S.farm.machines || {};
  if ("sprayer" in mc) {                                            // the boom under the ridge, nozzles that mist when it runs
    R(80, 51, 220, 2, mc.sprayer ? "#c8d0d8" : "#6a737c");
    for (let x = 88; x < 300; x += 18) { R(x, 53, 2, 2, "#e0574b"); if (mc.sprayer && Math.floor(t / 300 + x) % 7 === 0) { g.globalAlpha = 0.35; R(x - 2, 54, 5, 4, "#dfe9f0"); g.globalAlpha = 1; } }
  }
  if ("doser" in mc) { R(300, 184, 5, 8, "#2a5a8a"); R(301, 183, 3, 1, "#f2c14e"); }   // float-valve header by the stock tanks
  if ("seeder" in mc && S.farm.upgrades.includes("robot")) { R(62, 186, 8, 5, "#f2c14e"); R(63, 191, 2, 2, "#3a2418"); R(67, 191, 2, 2, "#3a2418"); }
  if (d.includes("decor:flowers")) for (let x = 72; x < 306; x += 5) {
    R(x, 194, 1, 3, "#3e8f3a"); R(x - 1, 193, 3, 2, ["#f2c14e", "#e0574b", "#c58be0", "#f1ecd8"][(x / 5 + hi) % 4 | 0]);
  }
  if (d.includes("decor:scarecrow")) {
    const x = 54, y = 158, sw = Math.round(Math.sin(t / 700) * 1);
    R(x, y, 1, 30, "#7a5530"); R(x - 7, y + 6, 15, 1, "#7a5530");
    R(x - 3, y - 6, 7, 6, "#e8d9a8"); R(x - 4, y - 7, 9, 2, "#c9a36a"); R(x - 1, y - 4, 1, 1, "#1d232a"); R(x + 1, y - 4, 1, 1, "#1d232a");
    R(x - 3 + sw, y + 1, 7, 9, "#b5402f"); R(x - 7 + sw, y + 5, 4, 2, "#e8d9a8"); R(x + 4 + sw, y + 5, 4, 2, "#e8d9a8");
  }
  if (d.includes("decor:flag")) {
    R(72, 18, 1, 24, "#cfd3d6");
    for (let i = 0; i < 6; i++) R(73 + i * 2, 18 + Math.round(Math.sin(t / 200 + i) * S.weather.wind / 12), 2, 6, i < 3 ? "#f2c14e" : "#3ab0a5");
  }
  if (hi === 0 && d.includes("decor:door_names")) {                // GH-1's plaque: everyone who carried the door with you
    R(250, 32, 44, 9, "#5b3b26"); R(251, 33, 42, 7, "#c9a36a");
    for (let k = 0; k < 6; k++) R(253 + k * 7, 35 + (k % 2) * 2, 5, 1, "#3a2418");
    R(256, 41, 1, 1, "#5d6672"); R(288, 41, 1, 1, "#5d6672");
  }
  if (d.includes("decor:lanterns")) for (const x of [66, 312]) {
    R(x, 176, 1, 18, "#5d6672"); R(x - 1, 173, 3, 4, night ? "#ffe27a" : "#9aa5af");
    if (night) { g.globalAlpha = 0.25; R(x - 6, 168, 13, 14, "#ffe27a"); g.globalAlpha = 1; }
  }
}

function pests(t, y, i) {             // bugs crawling over an infested bed
  for (let b = 0; b < 14; b++) {
    const dir = b % 2 ? 1 : -1, x = BED_X0 + ((hash(b + i * 20) * 206 + dir * t * 0.006) % 206 + 206) % 206;
    R(x, y + 3 + hash(b + 3 + i * 20) * 12 + Math.round(Math.sin(t / 200 + b)), 1, 1, b % 3 ? "#1d232a" : "#c8d84a");
  }
  if (Math.floor(t / 400) % 2) { R(BED_X1 - 8, y + 1, 7, 7, "#8a2a22"); R(BED_X1 - 6, y + 3, 3, 3, "#1d232a"); R(BED_X1 - 7, y + 2, 1, 1, "#1d232a"); R(BED_X1 - 3, y + 2, 1, 1, "#1d232a"); }
}
const flocks = [];
function birdsDraw(t, cx, cy) {            // a flock flies in, pecks, and leaves (or turns back at the scarecrow)
  for (let f = flocks.length - 1; f >= 0; f--) {
    const fl = flocks[f], a = (t - fl.t0) / 1000;
    if (a > 7) { flocks.splice(f, 1); continue; }
    const [gx, gy] = ghXY(fl.h), tx = gx + BED_X0 + 60 + fl.z * 30 - cx, ty = gy + BED_Y[fl.z] + 4 - cy, sx = gx - 40 - cx, sy = gy - 20 - cy;
    for (let b = 0; b < 6; b++) {
      let x, y, peck = false;
      const ox = (b % 3) * 14 + hash(b) * 6, oy = Math.floor(b / 3) * 5;
      if (fl.scared) {
        const q = Math.min(1, a / 2.5), back = Math.max(0, a - 2.5) / 2;
        x = sx + (tx - 120 - sx) * q + ox - back * 60; y = sy + (ty - 20 - sy) * q * (1 - back) - back * 30 + oy;
      } else if (a < 1.5) { x = sx + (tx - sx) * a / 1.5 + ox; y = sy + (ty - sy) * a / 1.5 + oy; }
      else if (a < 5) { x = tx + ox; y = ty + oy - (Math.floor(t / 150 + b) % 3 === 0 ? 1 : 0); peck = true; }
      else { const q = (a - 5) / 2; x = tx + ox + q * 140; y = ty + oy - q * 60; }
      const up = !peck && Math.floor(t / 120 + b) % 2;
      R(x - 1, y - up, 1, 1, "#3a3028"); R(x, y, 2, 1, "#3a3028"); R(x + 2, y - up, 1, 1, "#3a3028");
      if (peck) R(x + 2, y + 1, 1, 1, "#f2a03a");
    }
  }
}
const parts = [];
function burst(x, y, colors, n = 26) {  // harvest: produce and leaves pop out of the bed
  for (let i = 0; i < n; i++) parts.push({x: x + (Math.random() - 0.5) * 120, y, vx: (Math.random() - 0.5) * 1.2, vy: -1 - Math.random() * 1.6,
    life: 50 + Math.random() * 30, max: 80, c: colors[i % colors.length], gr: 0.06, w: 2});
}
function partsDraw(cx, cy) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i];
    q.x += q.vx; q.y += q.vy; q.vy += q.gr; q.life--;
    if (q.life <= 0) { parts.splice(i, 1); continue; }
    g.globalAlpha = Math.min(1, q.life / 15); R(q.x - cx, q.y - cy, q.w || 1, 1, q.c); g.globalAlpha = 1;
  }
  if (parts.length > 600) parts.splice(0, parts.length - 600);
}
function critters(t, lot) {           // butterflies by day, fireflies at night (drawn in the light pass)
  if (daylight() < 0.5 || S.weather.rain) return;
  for (let b = 0; b < 3; b++) {
    const x = 20 + (hash(b + lot * 9) * 280 + t / 90 * (b % 2 ? 1 : -1)) % 290, y = 150 + hash(b + 4 + lot) * 40 + Math.sin(t / 300 + b) * 5;
    if (x > 66 && x < 312 && y < 193) continue;
    const up = Math.floor(t / 130 + b) % 2;
    R(Math.abs(x) - 1, y - up, 1, 1, ["#f2c14e", "#e88fb0", "#9fd0f0"][b]); R(Math.abs(x) + 1, y - up, 1, 1, ["#f2c14e", "#e88fb0", "#9fd0f0"][b]); R(Math.abs(x), y, 1, 1, "#1d232a");
  }
}

// pens on their plots: [plot, x, y, width, height] in plot coordinates
const PEN_RECT = {coop: ["coop", 8, 10, 148, 188], pigs: ["coop", 164, 10, 148, 188], barn: ["barn", 8, 10, 304, 188],
                  pasture: ["pasture", 8, 10, 304, 188], pond: ["pond", 8, 10, 304, 188], orchard: ["orchard", 8, 10, 304, 188]};
const RANCH_PARTS = ["lumber", "grain", "hay", "pellets", "vet_kit", "fertilizer"];
const penCenter = pid => { const [pl, x, y, w, h] = PEN_RECT[pid], [ox, oy] = plotXY(pl); return [ox + x + w / 2, oy + y + h / 2]; };
// ---------------------------------------------------------------- farm animals, drawn from parts so they can step, graze, lie down, blink and swish
const DIMC = "#101830";
const BEAST = {
  cow: [{b: "#b8743a", l: "#d08a4a", d: "#8a5228", rump: "#f1ecd8", sock: "#f1ecd8", head: "#a8662e", muz: "#3a2a20", horn: "#e8dcc0", ear: "#a8662e"},   // Bali cattle: red-brown, white rump and socks
        {b: "#f4f1e8", l: "#ffffff", d: "#c8c4b8", spot: "#26282c", head: "#26282c", muz: "#e8a8a0", horn: "#d8ccb0", ear: "#26282c"},                         // black and white
        {b: "#f4f1e8", l: "#ffffff", d: "#c8c4b8", spot: "#a8622e", head: "#a8622e", muz: "#e8a8a0", horn: "#d8ccb0", ear: "#a8622e"}],                        // brown and white
  pig: [{b: "#3a3438", l: "#5a5258", d: "#26222a", snout: "#5a4a50", ear: "#2a2428"},                                                                           // the island's black pigs
        {b: "#f2b0a8", l: "#ffd0c8", d: "#d08880", snout: "#e89890", ear: "#e09088"},
        {b: "#f2b0a8", l: "#ffd0c8", d: "#d08880", snout: "#e89890", ear: "#3a3438", spot: "#3a3438"}],
  sheep: [{w: "#f1ecdf", l: "#ffffff", d: "#c8c2b0", face: "#e8d8c0", leg: "#3a3438", eye: "#14141a"},
          {w: "#f1ecdf", l: "#ffffff", d: "#c8c2b0", face: "#2a2628", leg: "#2a2628", eye: "#e8d8a0"},
          {w: "#e0d0b0", l: "#f0e4c8", d: "#b8a888", face: "#c8a888", leg: "#5a4a40", eye: "#14141a"}],
  hen: [{b: "#b8642e", l: "#d88a4a", d: "#8a4420", tail: "#3a2a20"},                                                                                           // ayam kampung
        {b: "#f6f2ea", l: "#ffffff", d: "#d0c8b8", tail: "#e8e0d0"},
        {b: "#2a2a30", l: "#4a4a58", d: "#1a1a20", tail: "#1e3a34", neck: "#d8a040"}],
  rooster: [{b: "#c85a28", l: "#e8963c", d: "#8a3a1a", tail: "#1e4a3a", tail2: "#2a6a8a", neck: "#f2b04a"}],
};
const PAL = {};
function palOf(kind, v, dim) {
  const key = kind + v + dim;
  if (!PAL[key]) { const src = BEAST[kind][v % BEAST[kind].length], out = {eye: "#14141a"}; for (const [k, c] of Object.entries({eye: "#14141a", ...src})) out[k] = dim ? mix(c, DIMC, 0.4) : c; PAL[key] = out; }
  return PAL[key];
}
function ell(cx, cy, rx, ry, c, clip) {      // a pixel ellipse, row by row; clip [cx, cy, rx, ry] keeps it inside another one
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    const q = 1 - (y / (ry + 0.5)) ** 2; if (q <= 0) continue;
    let a = cx - rx * Math.sqrt(q), b = cx + rx * Math.sqrt(q);
    if (clip) { const [px, py, prx, pry] = clip, qq = 1 - ((cy + y - py) / (pry + 0.5)) ** 2; if (qq <= 0) continue; a = Math.max(a, px - prx * Math.sqrt(qq)); b = Math.min(b, px + prx * Math.sqrt(qq)); }
    const A = Math.round(a), Bx = Math.round(b); if (Bx > A) R(A, Math.round(cy + y), Bx - A, 1, c);
  }
}
function legAt(x, y, len, sw, c, foot, w = 2) {   // a leg from the body to the ground, its foot swung forward or back
  for (let j = 0; j < len; j++) R(x + sw * j / Math.max(1, len - 1), y + j, w, 1, j === len - 1 && foot ? foot : c);
}
const COW_SPOTS = [[[-7, -2, 4, 3], [4, -3, 4, 2.5], [-1, 3, 3, 2]], [[-9, 1, 3, 4], [2, -4, 5, 2.5], [8, 2, 2.5, 2]], [[-3, -3, 6, 3], [7, 0, 3, 3]]];
const DRAW = {
  cow(P, s, a) {
    const by = Math.round(-17 + s.lie * 7 - s.bob), B = [0, by, 15, 7], sA = Math.sin(s.ph) * 3 * s.mv, folded = s.lie > 0.6, len = Math.round(-by - 5);
    const leg = (x, sw, far) => folded ? R(x - 1, by + 4, 5, 2, P.d) : legAt(x, by + 5, len, sw, far ? P.d : P.sock || P.b, "#2a2420");
    leg(-8, sA, 1); leg(9, -sA, 1);
    for (let j = 0; j < (folded ? 6 : 10); j++) R(-15 - j * 0.15 + Math.sin(s.tail + j * 0.45) * j * 0.22 * s.swish, by - 4 + j, 1, 1, j > 7 ? "#3a2a20" : P.d);
    ell(0, by, 15, 7, P.b); ell(-1, by - 4, 12, 2.2, P.l, B); ell(0, by + 6, 13, 2, P.d, B);
    if (P.rump) ell(-12, by + 1, 4, 5, P.rump, B);
    if (P.spot) for (const [x, y, rx, ry] of COW_SPOTS[s.i % 3]) ell(x, by + y, rx, ry, P.spot, B);
    if (!folded) { ell(-4, by + 7, 2.5, 1.5, "#e8a8a0"); R(-5, by + 8, 1, 1, "#d08880"); R(-3, by + 8, 1, 1, "#d08880"); }
    const hd = s.head, hx = 17 + hd * 3 + s.nod, hy = Math.round((by - 6) * (1 - hd) - 5 * hd);
    ell((12 + hx) / 2, (by - 2 + hy) / 2, 4.5, 4.5, P.b);
    ell(hx, hy, 4.5, 4, P.head); ell(hx - 1, hy - 2, 3, 1.2, mix(P.head, "#ffffff", 0.15));
    ell(hx + 4, hy + 2 + s.chew, 2.5, 2, P.muz); R(hx + 6, hy + 1 + s.chew, 1, 1, mix(P.muz, "#000000", 0.4));
    if (s.blink) R(hx + 1, hy - 1, 2, 1, mix(P.head, "#000000", 0.4)); else { R(hx + 1, hy - 2, 1, 2, P.eye); R(hx + 2, hy - 2, 1, 1, "#ffffff"); }
    R(hx - 5, hy - 3 - s.ear, 3, 2, P.ear); R(hx - 6, hy - 3 - s.ear * 2, 1, 1, P.ear);
    R(hx - 1, hy - 6, 1, 2, P.horn); R(hx + 1, hy - 6, 1, 2, P.horn); R(hx - 1, hy - 7, 1, 1, "#ffffff");
    leg(-12, -sA, 0); leg(6, sA, 0);
  },
  pig(P, s, a) {
    const by = Math.round(-11 + s.lie * 5 - s.bob), B = [0, by, 14, 7], sA = Math.sin(s.ph) * 2 * s.mv, folded = s.lie > 0.6, len = Math.round(-by - 5);
    const leg = (x, sw, far) => folded ? R(x - 1, by + 4, 4, 2, P.d) : legAt(x, by + 5, len, sw, far ? P.d : P.b, "#2a2024");
    leg(-7, sA, 1); leg(8, -sA, 1);
    const w = Math.sin(s.tail) * 1.2;                                     // a curly tail, wagging
    for (const [x, y] of [[0, 0], [-1, -1], [-2, -1], [-3, 0], [-3, 1], [-2, 2]]) R(-14 + x + w * (y + 1) * 0.3, by - 3 + y, 1, 1, P.d);
    ell(0, by, 14, 7, P.b); ell(-1, by - 4, 11, 2, P.l, B); ell(0, by + 5, 12, 2, P.d, B);
    if (P.spot) { ell(-4, by - 1, 5, 4, P.spot, B); ell(7, by + 1, 3, 3, P.spot, B); }
    if (s.mud > 0) { g.globalAlpha = Math.min(1, s.mud) * 0.9; ell(0, by + 4, 14, 3.5, "#5b4026", B); for (let k = 0; k < 6; k++) ell(-10 + k * 4, by + 1 + (k % 2), 1.5, 1.5, "#6b4a2e", B); g.globalAlpha = 1; }
    const hd = s.head, hx = 14 + hd * 2 + s.nod, hy = Math.round((by - 1) * (1 - hd) - 4 * hd);
    ell(hx, hy, 6.5, 5.5, P.b); ell(hx - 1, hy - 3, 4, 1.2, P.l); ell(hx + 1, hy + 4, 4, 1.5, P.d, [hx, hy, 6.5, 5.5]);
    const sn = hd > 0.6 ? Math.round(Math.sin(s.t / 70) * 0.8) : 0;      // rooting: the snout digs
    R(hx + 5, hy - 1 + sn, 3, 4, P.snout); R(hx + 7, hy + sn, 1, 1, P.d); R(hx + 7, hy + 2 + sn, 1, 1, P.d); R(hx + 5, hy + 3 + sn, 2, 1, P.d);
    if (s.blink) R(hx + 1, hy - 2, 2, 1, P.d); else R(hx + 2, hy - 2, 1, 1, P.eye);
    R(hx - 2, hy - 5 - s.ear, 4, 2, P.ear); R(hx, hy - 3 - s.ear, 3, 1, P.ear); R(hx + 2, hy - 2 - s.ear, 1, 1, P.ear);
    leg(-10, -sA, 0); leg(5, sA, 0);
    if (s.mud > 0.3 && !folded) { g.globalAlpha = 0.8; R(-11, -2, 3, 1, "#5b4026"); R(4, -2, 3, 1, "#5b4026"); g.globalAlpha = 1; }
  },
  sheep(P, s, a) {
    const by = Math.round(-12 + s.lie * 5 - s.bob), sA = Math.sin(s.ph) * 2.5 * s.mv, folded = s.lie > 0.6, len = Math.round(-by - 5);
    const leg = (x, sw, far) => folded ? R(x, by + 5, 2, 2, P.leg) : legAt(x, by + 5, len, sw, far ? mix(P.leg, "#000000", 0.3) : P.leg, "#14141a");
    leg(-6, sA, 1); leg(7, -sA, 1);
    ell(-12, by - 1 + Math.sin(s.tail) * 0.8, 2, 2, P.d);
    const fluff = 1 + s.wool * 0.15, B = [0, by, 12.5 * fluff, 7.5 * fluff];
    ell(0, by, 12 * fluff, 7 * fluff, P.w);
    for (let k = 0; k < 14; k++) { const q = k / 14 * Math.PI * 2; ell(Math.cos(q) * 11 * fluff, by + Math.sin(q) * 6 * fluff, 2.5, 2.5, P.w); }
    ell(0, by + 5, 10, 1.6, P.d, B);
    for (let k = 0; k < 6; k++) ell(-9 + k * 3.6, by - 4 - (k % 2), 1.6, 1.2, P.l);
    for (let k = 0; k < 5; k++) R(-7 + k * 3.5, by + (k % 2) * 2, 1, 1, P.d);                              // curls in the fleece
    const hd = s.head, hx = 13 + hd * 2 + s.nod, hy = Math.round((by - 3) * (1 - hd) - 4 * hd);
    ell(hx, hy, 3.5, 3.5, P.face); ell(hx + 2, hy + 1 + s.chew * 0.5, 2, 2, P.face);
    ell(hx - 1, hy - 3, 3, 2, P.w);
    R(hx - 4, hy - 1 + s.ear, 3, 1, P.face); R(hx - 5, hy + s.ear, 1, 1, P.face);
    if (s.blink) R(hx, hy - 1, 2, 1, mix(P.face, "#000000", 0.3)); else R(hx + 1, hy - 1, 1, 1, P.eye);
    R(hx + 4, hy + 1 + s.chew, 1, 1, mix(P.face, "#000000", 0.5));
    leg(-9, -sA, 0); leg(4, sA, 0);
  },
  hen(P, s, a) {
    const by = Math.round(-7 + s.lie * 3 - s.bob), rooster = !!P.tail2, sA = Math.sin(s.ph) * 1.5 * s.mv, kick = s.scratch ? Math.sin(s.t / 70) * 3 : 0;
    if (s.lie < 0.5) { const len = Math.round(-by - 4);                  // yellow legs and toes
      legAt(-1, by + 4, len, sA + Math.min(0, kick), "#d8962a", null, 1); legAt(2, by + 4, len, -sA, "#e8a83a", null, 1);
      R(-2 + sA + Math.min(0, kick), -1, 3, 1, "#d8962a"); R(1 - sA, -1, 3, 1, "#e8a83a"); }
    const tw = Math.sin(s.tail) * 0.6;
    if (rooster) for (let f = 0; f < 3; f++) for (let j = 0; j < 8; j++) R(-5 - j + tw * j * 0.2, by - 3 - f * 2 - Math.sin(j / 7 * Math.PI) * 4 + j * 0.6, 1, 1, f % 2 ? P.tail2 : P.tail);
    else { R(-7 + tw, by - 6, 3, 5, P.tail); R(-8 + tw, by - 8, 2, 4, P.tail); R(-6 + tw, by - 7, 1, 1, mix(P.tail, "#ffffff", 0.2)); }
    ell(0, by, 6, 4.5, P.b); ell(1, by - 3, 4, 1.4, P.l, [0, by, 6, 4.5]);
    if (s.flap) { R(-4, by - 6, 6, 3, P.d); R(-6, by - 8, 4, 2, P.d); R(-5, by - 9, 2, 1, mix(P.d, "#ffffff", 0.2)); }
    else { ell(-1, by, 4, 2.6, P.d, [0, by, 6, 4.5]); R(-4, by + 1, 5, 1, mix(P.d, "#000000", 0.2)); }
    const hd = s.head, hx = 5 + hd * 2 + s.nod, hy = Math.round((by - 5) * (1 - hd) - 3 * hd);
    ell((3 + hx) / 2, (by - 2 + hy) / 2, 2, 2.5, P.neck || P.b);
    ell(hx, hy, 2.6, 2.6, P.neck || P.b);
    if (rooster) { R(hx - 2, hy - 5, 5, 3, "#e0302a"); R(hx - 1, hy - 6, 1, 1, "#e0302a"); R(hx + 1, hy - 6, 1, 1, "#e0302a"); }
    else R(hx - 1, hy - 4, 3, 2, "#e0302a");
    R(hx + 2, hy, 2, 1, "#e8a83a"); R(hx + 1, hy + 2, 1, rooster ? 3 : 2, "#e0302a");
    if (s.blink) R(hx, hy - 1, 1, 1, P.d); else R(hx, hy - 1, 1, 1, P.eye);
  },
};
const BODY_W = {cow: 14, pig: 13, sheep: 12, hen: 5};
function beast(kind, a, st) {           // one animal, facing a.dir, its feet at (a.x, a.y)
  const pk = kind === "hen" && a.rooster ? "rooster" : kind, P = palOf(pk, a.v, st.dim ? 1 : 0);
  g.save(); g.translate(Math.round(a.x), Math.round(a.y));
  g.globalAlpha = 0.25; ell(0, 0, BODY_W[kind] * (1 + st.lie * 0.15), 1.6, "#0b1a10"); g.globalAlpha = 1;
  if (a.dir < 0) g.scale(-1, 1);
  DRAW[kind](P, st, a);
  g.restore();
}
let FROZEN = false;                    // set while the map paints the farm: animals and fish are drawn as they are, not moved
const SPEED = {hen: 22, pig: 9, cow: 7, sheep: 9}, STRIDE = {hen: 3, pig: 4, sheep: 4.5, cow: 6}, ROOM = {hen: 8, pig: 20, sheep: 16, cow: 24};
const AG = {};
function herd(t, pid, pen, kind, x0, y0, w, h) {   // each animal walks, eats, grazes, rests, wallows, and sleeps in the shelter at night
  const list = AG[pid] || (AG[pid] = []);
  while (list.length < pen.n) { const i = list.length;
    list.push({x: x0 + w * (0.25 + 0.5 * Math.random()), y: y0 + h * (0.45 + 0.4 * Math.random()), tx: null, act: "idle", until: 0, dir: Math.random() < 0.5 ? 1 : -1, i,
               v: Math.floor(hash(pid.length * 7 + i * 3.1) * 3), rooster: kind === "hen" && i === 0 && pen.n >= 4, ph: 0, head: 0, lie: 0, mud: 0, sp: 0}); }
  list.length = pen.n;
  const m = S.clock_min, night = m >= 19 * 60 || m < 5 * 60 + 30, hungry = pen.feed <= 15, dt = frameDt;
  const feeder = [x0 + w - 27, y0 + 32], shelter = [x0 + 34, y0 + 66], mud = [x0 + w * 0.65, y0 + h * 0.62];
  const lo = [x0 + 14, y0 + 54], hi = [x0 + w - 14, y0 + h - 14];
  const go = (a, x, y, act, dur, run) => { a.tx = Math.max(lo[0], Math.min(hi[0], x)); a.ty = Math.max(lo[1] - 20, Math.min(hi[1], y)); a.next = act; a.dur = dur; a.act = "walk"; a.run = !!run; };
  const home = PEN_RECT[pid] ? plotXY(PEN_RECT[pid][0]) : [0, 0], here = PEN_RECT[pid] ? scene === "farm" : scene === "village", F = here && Farmer.pos();
  const lead = list[0];
  if (!FROZEN) for (const a of list) {
    if (night) { if (a.next !== "sleep" && a.act !== "sleep") go(a, shelter[0] + (a.i % 4) * 9 - 12, shelter[1] + Math.floor(a.i / 4) * 8, "sleep", 1e9); }
    else if (a.act === "sleep") { a.act = "idle"; a.until = 0; a.next = null; }
    if (pen.sick && a.i === 0 && a.act !== "walk") { a.act = "sick"; a.until = t + 4000; }
    if (a.act !== "walk" && t > a.until && !night) {
      const r = Math.random();
      if (hungry) go(a, feeder[0] + (a.i % 3) * 8 - 8, feeder[1] + 14 + Math.floor(a.i / 3) * 6, "beg", 4000 + Math.random() * 3000, true);
      else if (kind === "pig" && S.weather.t_out > 29 && r < 0.35) go(a, mud[0] + (Math.random() - 0.5) * 20, mud[1] + (Math.random() - 0.5) * 12, "wallow", 6000 + Math.random() * 6000);
      else if (r < 0.22) go(a, feeder[0] + (a.i % 3) * 8 - 8, feeder[1] + 14 + Math.floor(a.i / 3) * 6, "eat", 3000 + Math.random() * 3000);
      else if (r < 0.5) { a.act = kind === "hen" ? (r < 0.36 ? "scratch" : "peck") : kind === "pig" ? "root" : "graze"; a.until = t + 3000 + Math.random() * 4000; }
      else if (r < 0.64) { a.act = kind === "hen" && r < 0.54 ? "dust" : "rest"; a.until = t + 4000 + Math.random() * 5000; }
      else if (kind === "sheep" && a !== lead && r < 0.9) go(a, lead.x + (Math.random() - 0.5) * 40, lead.y + (Math.random() - 0.5) * 24, "graze", 2000 + Math.random() * 2000);   // a flock keeps together
      else go(a, lo[0] + Math.random() * (hi[0] - lo[0]), lo[1] + Math.random() * (hi[1] - lo[1]), "idle", 800 + Math.random() * 1500);
      if (a.act !== "walk" && Math.random() < 0.3) a.dir = -a.dir;                       // look the other way now and then
    }
    let moved = 0;
    if (a.act === "walk") {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), step = SPEED[kind] * (a.run ? (kind === "hen" ? 2 : 1.5) : 1) * dt;
      if (Math.abs(dx) > 0.5) a.dir = Math.sign(dx);
      if (d <= step) { a.x = a.tx; a.y = a.ty; a.act = a.next || "idle"; a.until = t + (a.dur || 1000); a.run = false; if (a.act === "eat" || a.act === "beg") a.dir = 1; moved = d; }
      else { a.x += dx / d * step; a.y += dy / d * step; moved = step; }
    } else if (a.act === "graze" || a.act === "root") {                                  // grazing creeps forward a step at a time
      const step = (Math.floor(t / 900 + a.i) % 3 === 0 ? SPEED[kind] * 0.3 : 0) * dt;
      if (step) { a.x = Math.max(lo[0], Math.min(hi[0], a.x + a.dir * step)); moved = step; if (a.x <= lo[0] || a.x >= hi[0]) a.dir = -a.dir; }
    }
    a.ph += moved / STRIDE[kind] * Math.PI; a.sp = moved / Math.max(dt, 1e-3);
    if (F && a.act === "idle" && Math.hypot(F.x - home[0] - a.x, F.y - home[1] - a.y) < 70) a.dir = F.x - home[0] > a.x ? 1 : -1;   // turns to watch you
    const lieT = ["rest", "sleep", "wallow", "sick", "dust"].includes(a.act) ? 1 : 0;
    a.lie += (lieT - a.lie) * Math.min(1, dt * 2.5);
    const headT = a.act === "eat" || a.act === "graze" || a.act === "root" ? 1 : a.act === "peck" ? (Math.floor(t / 110 + a.i * 3) % 5 < 2 ? 1 : 0.2) : a.act === "scratch" ? 0.7 : a.act === "beg" ? -0.25 : a.act === "sick" ? 0.5 : 0;
    a.head += (headT - a.head) * Math.min(1, dt * (kind === "hen" ? 18 : 5));
    if (kind === "pig") a.mud = a.act === "wallow" ? Math.min(1.2, a.mud + dt * 0.4) : Math.max(0, a.mud - dt * 0.006);
  }
  const STILL = ["eat", "beg", "rest", "sleep", "wallow", "sick", "dust", "walk"];
  if (!night && !FROZEN) for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {   // they keep a little room between them, stepping aside
    const A = list[p], Bq = list[q], dx = Bq.x - A.x, dy = (Bq.y - A.y) * 1.6, d = Math.hypot(dx, dy), room = ROOM[kind];
    if (d > 0.01 && d < room) { const push = (room - d) * 0.5 * Math.min(1, dt * 4), ux = dx / d, uy = dy / d / 1.6;
      for (const [o, sg] of [[A, -1], [Bq, 1]]) if (!STILL.includes(o.act)) { o.x = Math.max(lo[0], Math.min(hi[0], o.x + ux * push * sg)); o.y = Math.max(lo[1] - 20, Math.min(hi[1], o.y + uy * push * sg));
        o.ph += push / STRIDE[kind] * Math.PI; o.sp = Math.max(o.sp, push / Math.max(dt, 1e-3)); if (Math.abs(ux) > 0.3) o.dir = Math.sign(ux * sg); } }
  }
  list.slice().sort((a, b) => a.y - b.y).forEach(a => {
    const sleep = a.act === "sleep", mv = a.sp > 0.5 ? 1 : 0, i = a.i;
    const st = {t, i, ph: a.ph, mv, head: a.head, lie: a.lie, mud: a.mud, dim: sleep || a.act === "sick", wool: kind === "sheep" ? Math.min(1, pen.stock || 0) : 0,
                bob: mv ? Math.round(Math.abs(Math.sin(a.ph)) * (kind === "hen" ? 1 : 0.8)) : 0,
                nod: kind === "hen" && mv ? Math.round(Math.sin(a.ph * 2)) : 0,
                blink: sleep || ((t + i * 977) % 3400) < 130, ear: hash(Math.floor(t / 700) + i * 13) > 0.86 ? 1 : 0,
                tail: t / (kind === "pig" ? 90 : 300) + i * 2, swish: hash(Math.floor(t / 2200) + i * 7) > 0.55 ? 2.5 : 1,
                chew: (kind === "cow" || kind === "sheep") && !sleep && (a.act === "rest" || a.act === "eat") ? Math.floor(t / 210) % 2 : 0,
                flap: kind === "hen" && (a.run || a.act === "dust" || hash(Math.floor(t / 400) + i * 5) > 0.97) ? Math.floor(t / 90) % 2 : 0,
                scratch: kind === "hen" && a.act === "scratch" && Math.floor(t / 600 + i) % 2 === 0};
    beast(kind, a, st);
    const beat = Math.floor(t / 280 + i * 2) % 2;
    if ((a.act === "eat" || a.act === "graze" || a.act === "peck") && beat && hash(i + Math.floor(t / 280)) > 0.6) R(a.x + a.dir * (BODY_W[kind] + 4), a.y - 2, 1, 1, a.act === "eat" ? "#e8c35a" : "#6fa652");
    if (st.scratch || a.act === "root") for (let k = 0; k < 3; k++) { const q = ((t / 300 + k / 3 + i) % 1); R(a.x - a.dir * (st.scratch ? 4 + q * 6 : -(BODY_W[kind] + 6) - q * 4), a.y - 1 - Math.sin(q * Math.PI) * 4, 1, 1, "#6b4f2a"); }
    if (a.act === "dust") { g.globalAlpha = 0.35; for (let k = 0; k < 5; k++) { const q = ((t / 700 + k / 5) % 1); disc(a.x + (hash(k + i) - 0.5) * 12, a.y - 2 - q * 6, 1 + q * 2, "#c8b088"); } g.globalAlpha = 1; }
    if (sleep && i % 2 === 0) { const q = ((t / 1600) + i * 0.3) % 1; g.globalAlpha = 1 - q; text("z", a.x + 4 + q * 6, a.y - 16 - q * 10, "#e8ecff", 6 + Math.round(q * 3)); g.globalAlpha = 1; }
    if (a.act === "beg" && i === 0 && Math.floor(t / 500) % 2) { R(a.x - 3, a.y - 30, 7, 9, "#f1ecd8"); text("?", a.x - 1, a.y - 23, "#8a2a22", 7); }
    if (a.act === "sick") text("~", a.x - 2, a.y - 20, "#8ad84a", 8);
  });
  if (FROZEN) return;
  if (pen.n && !night && Math.random() < frameDt / 9) call(kind, pid);   // now and then an animal calls
  if (kind === "hen" && pen.n && m >= 5 * 60 + 30 && m < 6 * 60 && Math.random() < frameDt / 6) call("rooster", pid);
}
function dirt(x0, y0, w, h, pen, k) { for (let i = 0; i < (100 - pen.clean) / 4; i++) R(x0 + 6 + hash(i + k) * (w - 12), y0 + 30 + hash(i + k + 9) * (h - 40), 2, 1, "#6b4f2a"); }
function fenceBox(x0, y0, w, h) {
  const g0 = x0 + w / 2 - 8, g1 = x0 + w / 2 + 8;              // a gate in the middle of the bottom side
  for (let x = x0; x < x0 + w; x += 6) { R(x, y0, 1, 6, "#a8865a"); if (x < g0 - 1 || x > g1) R(x, y0 + h - 6, 1, 6, "#a8865a"); }
  R(x0, y0 + 2, w, 1, "#c9a36a"); R(x0, y0 + h - 4, g0 - x0, 1, "#c9a36a"); R(g1, y0 + h - 4, x0 + w - g1, 1, "#c9a36a");
  R(g0 - 2, y0 + h - 8, 2, 8, "#7a5530"); R(g1, y0 + h - 8, 2, 8, "#7a5530");
  for (let y = y0; y < y0 + h; y += 6) { R(x0, y, 2, 1, "#a8865a"); R(x0 + w - 2, y, 2, 1, "#a8865a"); }
}
function stakes(x0, y0, w, h, label, cost, level, hov) {   // owned ground, nothing built yet
  for (let x = x0; x < x0 + w; x += 10) { R(x, y0, 4, 1, "#e8d9a8"); R(x, y0 + h - 1, 4, 1, "#e8d9a8"); }
  for (let y = y0; y < y0 + h; y += 10) { R(x0, y, 1, 4, "#e8d9a8"); R(x0 + w - 1, y, 1, 4, "#e8d9a8"); }
  const cx = x0 + w / 2, cy = y0 + h / 2;
  R(cx - 1, cy + 8, 2, 18, "#7a5530"); R(cx - 32, cy - 12, 64, 24, hov ? "#c9a36a" : "#a8865a"); R(cx - 30, cy - 10, 60, 20, "#e8d9a8");
  text(label, cx - 27, cy - 2, "#5b3b26", 7); text(`${num(cost)} LV${level}`, cx - 27, cy + 7, "#8a2a22", 6);
}
const ROOFS = {};
function shingles(roof) {              // a roof-tile texture for one colour: staggered tiles, lit edges, shadowed seams
  if (!ROOFS[roof]) ROOFS[roof] = paintOn(canvas2(8, 8), () => {
    R(0, 0, 8, 8, roof); R(0, 3, 8, 1, mix(roof, "#000000", 0.3)); R(0, 7, 8, 1, mix(roof, "#000000", 0.3));
    R(0, 0, 8, 1, mix(roof, "#ffffff", 0.18)); R(0, 4, 8, 1, mix(roof, "#ffffff", 0.18));
    R(3, 0, 1, 3, mix(roof, "#000000", 0.22)); R(7, 4, 1, 3, mix(roof, "#000000", 0.22));
  });
  return ROOFS[roof];
}
function shed(x, y, w, h, roof, wall) {  // a building seen from above: tiled roof with a ridge, eaves, front wall with planks
  g.globalAlpha = 0.3; R(x + 4, y + 5, w, h, "#0b1a10"); g.globalAlpha = 1;
  R(x, y + h - 8, w, 8, wall);
  for (let k = x + 3; k < x + w; k += 5) R(k, y + h - 8, 1, 8, mix(wall, "#000000", 0.15));
  R(x, y + h - 8, w, 1, mix(wall, "#000000", 0.3));
  g.save(); g.translate(x, y); g.fillStyle = g.createPattern(shingles(roof), "repeat"); g.fillRect(0, 0, w, h - 8); g.restore();
  const ridge = y + Math.round((h - 8) / 2) - 1;
  R(x, ridge, w, 2, mix(roof, "#ffffff", 0.3)); R(x, ridge + 2, w, 1, mix(roof, "#000000", 0.35));
  R(x, y + h - 9, w, 1, mix(roof, "#000000", 0.45)); R(x, y, w, 1, mix(roof, "#ffffff", 0.2));
  R(x, y, 1, h - 8, mix(roof, "#ffffff", 0.15)); R(x + w - 1, y, 1, h - 8, mix(roof, "#000000", 0.3));
}
// the stake sign on an unbuilt pen: one short word per pen (was the title's last word, which is the wrong word in other languages)
const PEN_SIGN = {coop: t("COOP"), pigs: t("STY"), barn: t("BARN"), pasture: t("MEADOW"), pond: t("POND"), orchard: t("GROVE")};
function penArea(t, pid) {
  const [plot, x0, y0, w, h] = PEN_RECT[pid], pen = S.farm.ranch[pid], P = META.pens[pid];
  const hov = hoverSpot && hoverSpot.type === "pen" && hoverSpot.z === pid;
  if (!pen) { stakes(x0, y0, w, h, PEN_SIGN[pid] || P.title.toUpperCase(), P.cost, P.level, hov); return; }
  const dl = (n, k) => { for (let i = 0; i < Math.min(n, 8); i++) k(i); };
  if (pid === "pond") pond(t, x0, y0, w, h, pen);
  else if (pid === "orchard") orchard(t, x0, y0, w, h, pen);
  else {
    R(x0 + 2, y0 + 2, w - 4, h - 4, {coop: "#7a8a4a", pigs: "#7a6a44", barn: "#6a8a46", pasture: "#5e9446"}[pid]);
    if (pid === "pigs") { g.globalAlpha = 0.8; disc(x0 + w * 0.65, y0 + h * 0.62, 18, "#5b4026"); g.globalAlpha = 1; }   // the wallow
    if (pid === "pasture") for (let i = 0; i < 40; i++) R(x0 + 6 + hash(i + 77) * (w - 12), y0 + 30 + hash(i + 78) * (h - 40), 2, 2, "#6fa652");
    dirt(x0, y0, w, h, pen, pid.length * 13);
    if (S.farm.today.flood) { g.globalAlpha = 0.6; for (let k = 0; k < 5; k++) disc(x0 + 20 + hash(k + pid.length) * (w - 40), y0 + 60 + hash(k + 7) * (h - 80), 6 + k % 3 * 3, "#4a7aa8"); g.globalAlpha = 1; }
    if (pid === "coop") { shed(x0 + 8, y0 + 10, 50, 40, "#b5402f", "#c8853a"); R(x0 + 28, y0 + 42, 8, 8, "#3a2418"); raidDraw(t, x0, y0, w, h); }
    if (pid === "pigs") { shed(x0 + 8, y0 + 10, 46, 34, "#8a6a3a", "#a88050"); }
    if (pid === "barn") { shed(x0 + 10, y0 + 10, 96, 58, "#a8322a", "#c8c0a8"); R(x0 + 46, y0 + 56, 24, 12, "#5b3b26"); R(x0 + 57, y0 + 56, 1, 12, "#c8c0a8"); pettingZoo(t, x0, y0, w, h); }
    if (pid === "pasture") { shed(x0 + 10, y0 + 10, 50, 32, "#7a5530", "#a88050"); }
    const fx2 = x0 + w - 44, fy = y0 + 14;                          // feeder: grain, hay or slops
    if (S.farm.machines && "feeder" in S.farm.machines) { R(fx2 + 12, fy - 10, 10, 9, "#8a9aa6"); R(fx2 + 14, fy - 2, 6, 2, "#5d6672"); }   // auto-feeder hopper
    if (S.farm.machines && "scraper" in S.farm.machines) { R(x0 + 6, y0 + h - 10, 14, 3, "#e0a030"); R(x0 + 18, y0 + h - 14, 2, 7, "#5d6672"); }
    if (S.farm.machines && "collector" in S.farm.machines && pid !== "pasture") { R(x0 + 6, y0 + 52, 40, 2, "#3a3a3a"); for (let i = 0; i < 40; i += 6) R(x0 + 6 + (i + t / 200) % 40, y0 + 52, 2, 1, "#7a7a7a"); }
    R(fx2, fy, 34, 8, "#7a5530"); R(fx2 + 1, fy + 1, 32 * pen.feed / 100, 5, pid === "barn" || pid === "pasture" ? "#d8c060" : "#e8c35a");
    if (pid === "coop") dl(Math.floor(pen.stock), i => R(x0 + 12 + (i % 4) * 5, y0 + 60 + Math.floor(i / 4) * 5, 2, 3, "#f8f2e0"));
    if (pid === "barn") dl(Math.floor(pen.stock), i => { R(x0 + 112 + i * 8, y0 + 18, 6, 8, "#c3c9ce"); R(x0 + 113 + i * 8, y0 + 17, 4, 1, "#9aa5af"); });
    if (pid === "pasture") dl(Math.floor(pen.stock), i => disc(x0 + 70 + i * 9, y0 + 24, 3, "#f4f1e8"));
    if (pid === "pigs") dl(Math.floor(pen.stock), i => disc(x0 + 14 + i * 8, y0 + 60, 2, "#5b3f2a"));
    decorAt(pid, "under", t, x0, y0, w, h, {pid, pen});
    herd(t, pid, pen, {coop: "hen", pigs: "pig", barn: "cow", pasture: "sheep"}[pid], x0, y0, w, h);
    fenceBox(x0, y0, w, h);
    decorAt(pid, "over", t, x0, y0, w, h, {pid, pen});
  }
  if (hov) { R(x0, y0 - 2, w, 1, "#f2c14e"); R(x0, y0 + h + 1, w, 1, "#f2c14e"); }
  penBubble(t, x0 + w - 12, y0 + 6, pen);
}
function pond(t, x0, y0, w, h, pen) {
  const water = mix("#3d84c4", "#5a8a3a", (100 - pen.clean) / 100);
  R(x0 + 10, y0 + 16, w - 20, h - 30, "#8a7350"); R(x0 + 12, y0 + 18, w - 24, h - 34, "#a8916a");          // bank and water
  g.save(); g.translate(Math.round(t / 400) % 32, 0); g.fillStyle = pat(textures().water);
  g.fillRect(x0 + 16 - Math.round(t / 400) % 32, y0 + 22, w - 32, h - 42); g.restore();
  g.globalAlpha = (100 - pen.clean) / 140; R(x0 + 16, y0 + 22, w - 32, h - 42, "#5a8a3a"); g.globalAlpha = 1;
  R(x0 + 16, y0 + 22, w - 32, 2, "#2a5a8a");
  for (let k = 0; k < 9; k++) { const rx = x0 + 24 + ((k * 37 + t * 0.01) % (w - 60)); R(rx, y0 + 34 + k * 14, 10, 1, mix(water, "#ffffff", 0.35)); }
  decorAt("pond", "under", t, x0, y0, w, h, {pid: "pond", pen});
  fishSchool(t, x0 + 16, y0 + 22, w - 32, h - 42, pen, [x0 + w - 30, y0 + 26]);
  if (pen.ready && Math.floor(t / 900) % 3 === 0) { const q = (t % 900) / 900; R(x0 + 90 + q * 18, y0 + 90 - Math.sin(q * Math.PI) * 12, 3, 2, "#9aa5af"); }
  for (let k = 0; k < 12; k++) R(x0 + 14 + k * 3, y0 + h - 30 + (k % 2) * 3, 1, 12, "#4f9a3a");                    // reeds
  R(x0 + w - 30, y0 + 8, 2, 14, "#7a5530"); R(x0 + w - 34, y0 + 6, 10, 4, "#c3c9ce"); R(x0 + w - 33, y0 + 7, 8 * pen.feed / 100, 2, "#c89a5a");
  if (pen.sick) text("~", x0 + 60, y0 + 40, "#8ad84a", 9);
  if (S.farm.style.decor.includes("decor:ducks")) for (let k = 0; k < 3; k++) {   // ducks paddling round the pond
    const a = t / 3000 + k * 2.1, dx = x0 + w / 2 + Math.cos(a) * (w * 0.3), dy = y0 + h / 2 + Math.sin(a) * (h * 0.25);
    R(dx - 3, dy - 2, 6, 4, "#f1ecd8"); R(dx + (Math.sin(a) > 0 ? -4 : 2), dy - 4, 3, 3, "#3e8a4a"); R(dx + (Math.sin(a) > 0 ? -5 : 4), dy - 3, 2, 1, "#f2a03a");
  }
  empang(t, x0, y0, w, h);
  decorAt("pond", "over", t, x0, y0, w, h, {pid: "pond", pen});
}
function empang(t, x0, y0, w, h) {     // update 4: the jetty, the fishing hut (a saung on stilts) and its anglers
  const v = S.farm.ventures || [];
  if (!v.includes("jetty")) return;
  const jx = Math.round(x0 + w * 0.62), jy = y0 + h - 70;
  R(jx + 1, jy + 4, 10, 58, "#00000033");
  for (let y = jy; y < y0 + h - 12; y += 3) { R(jx, y, 10, 2, "#b08a5a"); R(jx, y + 2, 10, 1, "#7a5530"); }   // planks
  for (const [px, py] of [[jx - 1, jy], [jx + 9, jy], [jx - 1, jy + 24], [jx + 9, jy + 24]]) R(px, py, 2, 4, "#5a3e28");
  const day = daylight() > 0.3 && S.farm.today.weather !== "storm";
  if (v.includes("hut")) {
    const hx = jx + 16, hy = y0 + h - 52;
    for (const sx of [hx + 1, hx + 22]) R(sx, hy + 14, 2, 18, "#5a3e28");                                       // stilts
    R(hx, hy + 12, 25, 4, "#b08a5a"); R(hx + 2, hy + 4, 21, 9, "#c9a55a"); R(hx + 9, hy + 6, 6, 7, "#3a2418");
    for (let k = 0; k < 6; k++) R(hx - 3 + k, hy + 3 - k, 31 - 2 * k, 1, k % 2 ? "#8a6a3a" : "#a8865a");           // thatch
    R(hx - 2, hy + 20, 18, 6, "#f1ecd8"); text("PANCING", hx - 1, hy + 25, "#3a2418", 4);
    if (day) for (let k = 0; k < 3; k++) {                                                                       // anglers with rods
      const ax = k < 2 ? jx + 2 + k * 5 : x0 + 30, ay = k < 2 ? jy + 6 + k * 18 : y0 + h - 22, bob = Math.sin(t / 500 + k * 2) > 0.85 ? 1 : 0;
      R(ax, ay, 3, 4, ["#c8553d", "#3a7ac8", "#e8c35a"][k]); R(ax, ay - 2, 3, 2, "#d8a070");
      g.strokeStyle = "#e8e0c8"; g.lineWidth = 1; g.beginPath(); g.moveTo(ax + 2, ay); g.lineTo(ax - 8, ay - 10); g.stroke();
      R(ax - 9, ay - 2 + bob, 2, 2, "#e0574b");
    }
  }
}
const W_ZOO = t("ZOO");                 // the ticket booth's sign (pettingZoo's own `t` is the time)
function pettingZoo(t, x0, y0, w, h) { // update 4: a fenced corner of the barn with goats, rabbits, a gate and visitors
  if (!(S.farm.ventures || []).includes("zoo")) return;
  const X = x0 + w - 100, Y = y0 + h - 70, W = 92, H = 62;
  R(X, Y, W, H, "#8ab45a");
  for (let i = 0; i < 18; i++) R(X + 4 + hash(i + 300) * (W - 8), Y + 4 + hash(i + 301) * (H - 8), 2, 1, "#a8c870");
  for (let x = X; x <= X + W; x += 5) { R(x, Y, 2, 4, "#e8d9a8"); R(x, Y + H - 3, 2, 4, "#e8d9a8"); }
  for (let y = Y; y <= Y + H; y += 5) { R(X, y, 2, 4, "#e8d9a8"); R(X + W, y, 2, 4, "#e8d9a8"); }
  R(X - 18, Y + H - 22, 16, 14, "#c8553d"); R(X - 17, Y + H - 18, 14, 9, "#f1ecd8"); R(X - 20, Y + H - 24, 20, 3, "#8a2a22");   // ticket booth
  text(W_ZOO, X - 15, Y + H - 12, "#8a2a22", 5);
  for (let k = 0; k < 3; k++) {                                                                                   // goats
    const a = t / 2600 + k * 2.3, gx = X + 18 + k * 24 + Math.sin(a) * 8, gy = Y + 18 + Math.cos(a * 0.8) * 6 + k * 4, f = Math.cos(a) > 0 ? 1 : -1;
    const c = ["#f1ecd8", "#8a5a3a", "#d8d0c0"][k];
    R(gx - 5, gy, 10, 5, c); R(gx + (f > 0 ? 4 : -7), gy - 3, 4, 4, c); R(gx + (f > 0 ? 5 : -6), gy - 5, 1, 2, "#3a2a20");
    for (const lx of [-4, -1, 2, 4]) R(gx + lx, gy + 5, 1, 3, "#3a2a20");
  }
  for (let k = 0; k < 3; k++) {                                                                                   // rabbits hop
    const hop = Math.abs(Math.sin(t / 260 + k * 1.7)) * 3, rx = X + 14 + ((t / 90 + k * 31) % (W - 24)), ry = Y + H - 16 - hop;
    R(rx, ry, 5, 3, ["#f4f1e8", "#a8866a", "#6a5a50"][k]); R(rx + 3, ry - 3, 1, 3, "#f4f1e8"); R(rx + 4, ry - 3, 1, 3, "#e8c0c0");
  }
  if (daylight() > 0.3 && S.farm.today.weather !== "storm") for (let k = 0; k < 4; k++) {                          // visitors at the fence
    const vx = X + 8 + k * 20 + Math.sin(t / 900 + k) * 3, vy = Y + H + 4;
    R(vx, vy, 4, 6, ["#3a7ac8", "#e0574b", "#f2c14e", "#6cc37a"][k]); R(vx, vy - 3, 4, 3, "#d8a070"); R(vx, vy - 4, 4, 1, "#3a2418");
  }
}
// the pond's fish, seen from above: carp and tilapia that school, wander, dart, rise, and crowd the feeder at feeding time
const FISH_COL = [["#d8782a", "#f2a04a", "#f8d08a"], ["#5a6a70", "#7a8a90", "#a8b8b8"], ["#f1ecd8", "#ffffff", "#e8963c"], ["#c8642a", "#e88a3a", "#f8c070"]];
const FISH = {list: [], rings: [], pellets: []};
function fishSchool(t, X, Y, W, H, pen, feeder) {
  const want = Math.min(18, Math.ceil(pen.n / 2)), L0 = 4 + Math.round(Math.min(1, pen.stock / META.fish_grow_h) * 6), F = FISH.list, dt = frameDt;
  while (F.length < want) { const i = F.length; F.push({x: X + 20 + hash(i * 3.3) * (W - 40), y: Y + 10 + hash(i * 5.1) * (H - 20), a: hash(i) * 6.28, want: hash(i + 1) * 6.28, sp: 10, ph: hash(i + 2) * 6, d: hash(i + 9), c: FISH_COL[i % 7 < 3 ? 0 : i % 7 < 5 ? 1 : i % 7 < 6 ? 2 : 3], next: 0, dart: 0}); }
  F.length = want;
  const m = S.clock_min, night = m >= 19 * 60 || m < 5 * 60 + 30, feeding = pen.feed > 0 && !night && (m % 600 < 45), hungry = pen.feed <= 15;   // a feed every ten game hours
  if (!feeding || !F.length) FISH.pellets.length = 0;
  if (feeding && F.length && !FROZEN && FISH.pellets.length < 10 && Math.random() < dt * 4) FISH.pellets.push({x: feeder[0] - 14 + Math.random() * 20, y: feeder[1] + 4 + Math.random() * 16, t});
  if (!FROZEN) for (const f of F) {
    const cx = X + W / 2, cy = Y + H / 2, now = performance.now();
    if (now > f.next) { f.want = f.a + (Math.random() - 0.5) * 2.4; f.next = now + 1200 + Math.random() * 2500; if (Math.random() < 0.08) f.dart = 1; if (Math.random() < 0.04 && !night) FISH.rings.push({x: f.x, y: f.y, t}); }
    let ax = Math.cos(f.want), ay = Math.sin(f.want), n = 0, hx = 0, hy = 0, sx = 0, sy = 0;
    for (const o of F) { if (o === f) continue; const dx = o.x - f.x, dy = o.y - f.y, d = Math.hypot(dx, dy);
      if (d < 26) { hx += Math.cos(o.a); hy += Math.sin(o.a); n++; } if (d < 7 && d > 0.01) { sx -= dx / d; sy -= dy / d; } }
    if (n) { ax += hx / n * 0.8; ay += hy / n * 0.8; }                                          // swim with the others...
    ax += sx * 1.5; ay += sy * 1.5;                                                              // ...without bumping
    const edge = 14; if (f.x < X + edge || f.x > X + W - edge || f.y < Y + edge * 0.7 || f.y > Y + H - edge * 0.7) { ax += (cx - f.x) / 30; ay += (cy - f.y) / 20; }   // turn back from the banks
    const food = feeding ? FISH.pellets[0] : hungry ? {x: feeder[0] - 6, y: feeder[1] + 12} : null;
    if (food) { const dx = food.x - f.x, dy = food.y - f.y, d = Math.hypot(dx, dy) || 1; ax += dx / d * (feeding ? 2.2 : 0.6); ay += dy / d * (feeding ? 2.2 : 0.6);
      if (feeding && d < 3) { FISH.pellets.shift(); FISH.rings.push({x: f.x, y: f.y, t}); tone && Math.random() < 0.3 && tone({f: 300, f2: 120, type: "sine", dur: 0.05, vol: 0.02}); } }
    const goal = Math.atan2(ay, ax); let da = ((goal - f.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    f.a += Math.max(-3 * dt, Math.min(3 * dt, da)) * (f.dart ? 2 : 1);
    const base = night ? 4 : pen.sick ? 3 : feeding ? 22 : 9, tgt = base * (f.dart ? 3 : 1) * (0.8 + f.d * 0.4);
    f.sp += (tgt - f.sp) * Math.min(1, dt * 3); if (f.dart) f.dart = Math.max(0, f.dart - dt * 1.5);
    f.x = Math.max(X + 4, Math.min(X + W - 4, f.x + Math.cos(f.a) * f.sp * dt)); f.y = Math.max(Y + 4, Math.min(Y + H - 4, f.y + Math.sin(f.a) * f.sp * dt));
    f.ph += dt * (4 + f.sp * 0.6);
  }
  g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
  const murky = 0.45 + pen.clean / 180;
  for (const pass of [0, 1]) for (const f of F) {                       // first the shadows on the bottom, then the fish
    const L = L0 + (f.d > 0.7 ? 1 : 0), ux = Math.cos(f.a), uy = Math.sin(f.a), nx = -uy, ny = ux, deep = night ? 0.6 : pen.sick ? 0 : f.d * 0.7;
    const sh = pass === 0, off = sh ? 2 + deep * 3 : 0;
    g.globalAlpha = sh ? 0.18 * murky : (1 - deep * 0.55) * murky;
    for (let s = 0; s <= L; s++) {
      const q = s / L, wig = Math.sin(f.ph - s * 0.75) * q * q * (1.2 + f.sp / 20), px = f.x - ux * s + nx * wig + off, py = f.y - uy * s + ny * wig + off;
      const half = Math.max(0.5, L * 0.2 * Math.sin(Math.PI * Math.min(1, (s + 1.2) / (L * 0.85))));
      if (s < L) R(px - half, py - half, Math.max(1, half * 2), Math.max(1, half * 2), sh ? "#0b2a3a" : f.c[0]);
      else for (const side of [-1, 1]) { R(px + nx * side * 1.5 - ux, py + ny * side * 1.5 - uy, 1, 1, sh ? "#0b2a3a" : f.c[1]); R(px + nx * side * 2.2 - ux * 2, py + ny * side * 2.2 - uy * 2, 1, 1, sh ? "#0b2a3a" : f.c[1]); }
    }
    if (!sh) {
      for (let s = 1; s < L - 2; s++) { const wig = Math.sin(f.ph - s * 0.75) * (s / L) ** 2 * (1.2 + f.sp / 20); R(f.x - ux * s + nx * wig, f.y - uy * s + ny * wig, 1, 1, f.c[1]); }   // the light along its back
      if (L >= 6) for (const side of [-1, 1]) R(f.x - ux * 3 + nx * side * (L * 0.2 + 0.8) + Math.sin(f.ph * 1.5) * nx * side * 0.6, f.y - uy * 3 + ny * side * (L * 0.2 + 0.8), 1, 1, f.c[2]);   // pectoral fins
      if (L >= 7) for (const side of [-1, 1]) R(f.x - ux + nx * side, f.y - uy + ny * side, 1, 1, "#14141a");
    }
  }
  g.globalAlpha = 1;
  for (const p of FISH.pellets) { R(p.x, p.y, 1, 1, "#c89a5a"); R(p.x + 1, p.y, 1, 1, "#a87a3a"); }
  FISH.rings = FISH.rings.filter(r => t - r.t < 1400);
  for (const r of FISH.rings) { const q = (t - r.t) / 1400, rad = 2 + q * 9; g.globalAlpha = 0.7 * (1 - q);
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; R(r.x + Math.cos(a) * rad, r.y + Math.sin(a) * rad * 0.6, 1, 1, "#d8f0ff"); } }
  g.globalAlpha = 1;
  if (pen.sick && Math.floor(t / 1500) % 2) for (const f of F.slice(0, 3)) FISH.rings.length < 30 && Math.random() < 0.02 && FISH.rings.push({x: f.x, y: f.y, t});   // gasping at the surface
  for (let k = 0; k < 4; k++) {                                         // lily pads drifting a little, one in flower
    const lx = X + [0.12, 0.8, 0.3, 0.9][k] * W + Math.sin(t / 4000 + k) * 2, ly = Y + [0.75, 0.2, 0.15, 0.8][k] * H + Math.cos(t / 5000 + k) * 1.5;
    disc(lx, ly, 4, "#3e8a3a"); disc(lx - 1, ly - 1, 3, "#4fa84a"); R(lx, ly - 4, 1, 4, "#2f6e2c"); R(lx - 1, ly - 2, 2, 1, "#7cc86a");
    if (k === 1) { R(lx + 1, ly - 1, 3, 2, "#ff9fb0"); R(lx + 2, ly - 2, 1, 1, "#ffd0dc"); R(lx + 2, ly, 1, 1, "#f2c14e"); }
  }
  if (!night && !S.weather.rain) {                                      // a dragonfly patrols the pond
    const q = t / 2600, dx = X + W / 2 + Math.sin(q) * W * 0.38 + Math.sin(q * 3.1) * 8, dy = Y + H / 2 + Math.sin(q * 1.7) * H * 0.35 - 10, hover = Math.floor(t / 40) % 2;
    g.globalAlpha = 0.2; R(dx + 3, dy + 12, 5, 1, "#000000"); g.globalAlpha = 1;
    R(dx, dy, 6, 1, "#2a6aa8"); R(dx + 6, dy - 1, 2, 2, "#3a8ac8");
    g.globalAlpha = 0.7; R(dx + 2, dy - 2 - hover, 2, 2, "#e8f4ff"); R(dx + 2, dy + 1 + hover, 2, 2, "#e8f4ff"); R(dx + 4, dy - 2 - hover, 2, 2, "#e8f4ff"); R(dx + 4, dy + 1 + hover, 2, 2, "#e8f4ff"); g.globalAlpha = 1;
  }
  g.restore();
}
function orchard(t, x0, y0, w, h, pen) {
  R(x0 + 2, y0 + 2, w - 4, h - 4, "#567a3a");
  for (let i = 0; i < (100 - pen.clean) / 3; i++) R(x0 + 6 + hash(i + 5) * (w - 12), y0 + 6 + hash(i + 6) * (h - 12), 2, 3, "#7aa84a");   // weeds
  decorAt("orchard", "under", t, x0, y0, w, h, {pid: "orchard", pen});
  for (let i = 0; i < 6; i++) {
    const tx = x0 + 40 + (i % 3) * 110, ty = y0 + 50 + Math.floor(i / 3) * 90;
    if (i >= pen.n) { R(tx - 3, ty - 2, 6, 4, "#6b4f2a"); continue; }
    tree(tx, ty, 18, t);
    if (pen.stock >= 1 || pen.ready) for (let k = 0; k < 5; k++) R(tx - 10 + hash(k + i) * 20, ty - 10 + hash(k + i + 3) * 16, 2, 2, "#f2a03a");
    if (pen.sick) text("~", tx - 3, ty - 18, "#8ad84a", 8);
  }
  fenceBox(x0, y0, w, h);
  decorAt("orchard", "over", t, x0, y0, w, h, {pid: "orchard", pen});
}
function penBubble(t, x, y, pen) {
  const bad = pen.n && (pen.feed < 25 || pen.clean < 30 || pen.sick), ready = pen.ready;
  if (bad && Math.floor(t / 350) % 2 === 0) { R(x - 5, y - 5, 11, 11, "#070914"); R(x - 4, y - 4, 9, 9, "#e0574b"); R(x, y - 3, 1, 4, "#fff"); R(x, y + 2, 1, 1, "#fff"); }
  else if (ready) { R(x - 5, y - 5, 11, 11, "#070914"); R(x - 4, y - 4, 9, 9, "#f2c14e"); R(x - 1, y - 2, 3, 4, "#f8f2e0"); }
  else { g.globalAlpha = 0.7; R(x - 4, y - 4, 9, 9, "#1c2140"); gear(x, y, "#9aa0c4"); g.globalAlpha = 1; }
}

// ---------------------------------------------------------------- the farmhouse: ten stages, one per level
let HOUSE_WIN = [];                    // window positions of the current house, for the night glow
function thatch(x, y, w, h) {          // palm thatch seen from above: straw strokes, a dark ridge, a ragged fringe
  R(x, y, w, h, "#c8a860");
  for (let j = 0; j < h; j += 2) for (let i = (j % 4) ? 0 : 2; i < w; i += 4) R(x + i, y + j, 2, 1, (i + j) % 8 ? "#b08848" : "#dcc078");
  R(x, y + Math.floor(h / 2) - 1, w, 2, "#8a6a38");
  for (let i = 0; i < w; i += 2) R(x + i, y + h, 1, 1 + (i % 4 ? 1 : 0), "#a88040");
  R(x - 1, y, 1, h, "#8a6a38"); R(x + w, y, 1, h, "#8a6a38");
}
function bamboo(x, y, w, h) {          // a wall of bamboo poles with their nodes
  R(x, y, w, h, "#c8b070");
  for (let i = 0; i < w; i += 3) { R(x + i, y, 1, h, "#9a8048"); for (let j = (i % 6) ? 2 : 5; j < h; j += 6) R(x + i + 1, y + j, 2, 1, "#a88a50"); }
}
function planks(x, y, w, h, c) { R(x, y, w, h, c); for (let j = 2; j < h; j += 3) R(x, y + j, w, 1, mix(c, "#000000", 0.2)); for (let i = 7; i < w; i += 13) R(x + i, y, 1, h, mix(c, "#000000", 0.12)); }
function plaster(x, y, w, h) {
  R(x, y, w, h, "#f0ead8"); for (let i = 0; i < w * h / 30; i++) R(x + hash(i + x) * w, y + hash(i + y) * h, 1, 1, "#ddd6c2");
  R(x, y + h - 3, w, 3, "#9a7a5a"); R(x, y, w, 1, "#c8c0a8");
}
function windowAt(x, y, shutters = false) {
  if (shutters) { R(x - 4, y, 3, 9, "#2f6b8a"); R(x + 11, y, 3, 9, "#2f6b8a"); }
  R(x - 1, y - 1, 12, 11, "#8a6a4a"); R(x, y, 10, 9, "#7fb8e0"); R(x + 1, y + 1, 3, 3, "#cfeaff"); R(x + 4, y, 1, 9, "#8a6a4a"); R(x, y + 4, 10, 1, "#8a6a4a");
  HOUSE_WIN.push([x + 5, y + 4]);
}
function door(x, y, h = 14, c = "#5b3b26") { R(x - 1, y - 1, 12, h + 1, "#3a2418"); R(x, y, 10, h, c); R(x + 7, y + h / 2, 1, 2, "#f2c14e"); }
function hipRoof(x, y, w, h, roof) {    // a limasan roof from above: front and back slopes, triangular hips, a short ridge
  g.save(); g.translate(x, y); g.fillStyle = g.createPattern(shingles(roof), "repeat"); g.fillRect(0, 0, w, h); g.restore();
  for (let j = 0; j < h; j++) { const tw = Math.min(j, h - j) * 0.9; R(x, y + j, tw, 1, mix(roof, "#000000", 0.25)); R(x + w - tw, y + j, tw, 1, mix(roof, "#000000", 0.32)); }
  R(x + h / 2, y + Math.floor(h / 2) - 1, w - h, 2, mix(roof, "#ffffff", 0.3));
  R(x, y, w, 1, mix(roof, "#ffffff", 0.2)); R(x, y + h - 1, w, 1, mix(roof, "#000000", 0.45));
}
function joglo(x, y, w, h, roof, gold) { // a joglo roof: a wide lower roof and a steep raised centre, with carved trim
  hipRoof(x, y, w, h, roof);
  const ix = x + w * 0.28, iy = y + h * 0.18, iw = w * 0.44, ih = h * 0.64;
  g.globalAlpha = 0.35; R(ix + 3, iy + 3, iw, ih, "#000000"); g.globalAlpha = 1;
  hipRoof(ix, iy, iw, ih, mix(roof, "#000000", 0.15));
  if (gold) { R(x, y + h - 2, w, 1, "#f2c14e"); R(ix, iy + ih - 1, iw, 1, "#f2c14e"); R(ix + ih / 2 - 2, iy + ih / 2 - 3, 3, 5, "#f2c14e"); R(ix + iw - ih / 2 - 1, iy + ih / 2 - 3, 3, 5, "#f2c14e"); }
}
function farmhouse(t, L) {             // the house for level L (1..10); the door is always at x 199..209, at the path
  HOUSE_WIN = [];
  const shadow = (x, y, w, h) => { g.globalAlpha = 0.3; R(x + 4, y + 5, w, h, "#0b1a10"); g.globalAlpha = 1; };
  const smoke = (x, y) => { if (Math.floor(t / 400) % 3 === 0) { g.globalAlpha = 0.4; disc(x, y - (t / 400 % 3), 3, "#c3c9ce"); g.globalAlpha = 1; } };
  if (L <= 2) {                                                     // bamboo hut, then a porch and a bench
    const x = L === 1 ? 182 : 178, w = L === 1 ? 44 : 52;
    shadow(x, 34, w, 42); bamboo(x, 62, w, 14); thatch(x - 2, 32, w + 4, 30);
    door(199, 64, 12, "#7a5530"); HOUSE_WIN.push([214, 68]);
    if (L === 2) { R(x + 2, 76, w - 4, 8, "#a88a50"); for (const px of [x + 2, x + w - 4]) R(px, 74, 2, 12, "#7a5530"); thatch(x, 74, w, 4);
      R(x + w - 18, 80, 12, 3, "#8a6a3a"); R(x + w - 18, 83, 1, 2, "#5a4020"); R(x + w - 7, 83, 1, 2, "#5a4020"); }
    return;
  }
  if (L === 3) {                                                    // wooden house with a tile roof
    shadow(166, 22, 76, 54); planks(166, 58, 76, 18, "#a87a4a"); shed(166, 22, 76, 44, "#b0563a", "#a87a4a");
    door(199, 62); windowAt(174, 64); windowAt(224, 64);
    for (const px of [170, 236]) { R(px, 76, 5, 4, "#a8503a"); R(px + 1, 74, 3, 2, "#e0574b"); }
    return;
  }
  if (L === 4) {                                                    // limasan house, veranda, water tower
    shadow(160, 16, 88, 62); plaster(160, 56, 88, 20); hipRoof(158, 14, 92, 44, "#a8462e");
    door(199, 60, 16); windowAt(170, 62); windowAt(228, 62);
    R(158, 76, 92, 8, "#c8b890"); for (let px = 158; px <= 246; px += 22) R(px, 74, 2, 10, "#7a5530");
    R(262, 40, 2, 40, "#7a7a7a"); R(276, 40, 2, 40, "#7a7a7a"); R(262, 60, 16, 1, "#7a7a7a"); R(260, 26, 20, 16, "#5aa0c8"); R(262, 28, 4, 12, "#8ac8e8"); R(260, 26, 20, 2, "#3a7aa8");
    return;
  }
  // level 5 and up: the brick house, growing
  const two = L >= 7;
  shadow(150, 8, 112, 72);
  if (L >= 6) { shadow(262, 26, 22, 54); plaster(262, 58, 22, 20); shed(262, 26, 22, 40, "#9a3a2a", "#f0ead8"); R(272, 22, 5, 8, "#7a7a7a"); smoke(274, 20); windowAt(267, 62); }
  plaster(150, 54, 112, 26);
  if (two) {                                                        // the lower roof as an eave band, then the upper floor
    shed(150, 44, 112, 18, L >= 10 ? "#5a2a20" : "#9a3a2a", "#f0ead8");
    plaster(160, 28, 92, 18); windowAt(170, 32, true); windowAt(232, 32, true); windowAt(200, 32);
    R(174, 44, 64, 2, "#5b3b26"); for (let px = 174; px <= 238; px += 4) R(px, 42, 1, 4, "#5b3b26");   // the balcony rail
    if (L >= 10) joglo(150, 0, 112, 34, "#4a2418", true); else shed(158, 4, 96, 28, "#9a3a2a", "#f0ead8");
  } else shed(150, 8, 112, 50, "#9a3a2a", "#f0ead8");
  door(199, 64, 16); windowAt(160, 64, true); windowAt(178, 64, true); windowAt(226, 64, true); windowAt(244, 64, true);
  if (L >= 6 && L < 9) { R(228, 12, 22, 12, "#2a4a7a"); for (let i = 0; i < 22; i += 4) R(228 + i, 12, 1, 12, "#5a8ac8"); R(228, 8, 22, 4, "#e8ecef"); }   // solar water heater
  if (L === 9) for (let k = 0; k < 3; k++) {                         // solar panels (at level 10 they move to the garage)
    const px = 156 + k * 30; R(px, two ? 10 : 14, 26, 14, "#1d2a5a");
    for (let i = 0; i < 26; i += 6) R(px + i, two ? 10 : 14, 1, 14, "#4a6aa8"); R(px, (two ? 10 : 14) + 7, 26, 1, "#4a6aa8"); R(px + 1, (two ? 10 : 14) + 1, 4, 2, "#8ab0e8");
  }
  if (L < 10) { R(246, two ? 2 : 6, 8, 10, "#7a7a7a"); smoke(250, two ? 0 : 4); }
  for (const px of [140, 282]) for (let y = 40; y < 86; y += 5) { R(px, y, 3, 4, "#f1ecd8"); R(px, y + 4, 3, 1, "#c8c0a8"); }   // picket fences
  if (L >= 8) {                                                     // the pendopo and stone paving
    for (let y = 86; y < 116; y += 6) for (const px of [190, 212]) { R(px, y, 6, 4, "#a8a49a"); R(px, y, 6, 1, "#c8c4ba"); }
    g.globalAlpha = 0.3; R(92, 12, 44, 40, "#0b1a10"); g.globalAlpha = 1;
    R(88, 10, 44, 40, "#c8b890"); for (let i = 0; i < 44; i += 8) for (let j = 0; j < 40; j += 8) R(88 + i, 10 + j, 7, 7, "#d8c8a0");
    for (const [px, py] of [[90, 12], [126, 12], [90, 44], [126, 44]]) R(px, py, 4, 4, "#5b3b26");
    joglo(84, 6, 52, 30, "#5a2a20", L >= 10);
  }
  if (L >= 9) {                                                     // the garage
    shadow(286, 6, 30, 54); plaster(286, 38, 30, 22); shed(286, 6, 30, 40, "#9a3a2a", "#f0ead8");
    R(290, 44, 22, 16, "#9aa5af"); for (let j = 46; j < 60; j += 2) R(290, j, 22, 1, "#7a838c");
    if (L >= 10) { R(289, 9, 24, 12, "#1d2a5a"); for (let i = 0; i < 24; i += 6) R(289 + i, 9, 1, 12, "#4a6aa8"); R(290, 10, 4, 2, "#8ab0e8"); }
  }
  if (L >= 10) {                                                    // lanterns along the path and the farm banner
    for (const py of [92, 116, 140]) for (const px of [192, 214]) { R(px, py, 1, 8, "#5b3b26"); R(px - 1, py - 3, 3, 3, "#f2c14e"); }
    R(144, 2, 2, 40, "#c3c9ce"); for (let i = 0; i < 8; i++) R(146 + i * 2, 4 + Math.round(Math.sin(t / 200 + i) * S.weather.wind / 12), 2, 8, i < 4 ? "#f2c14e" : "#3ab0a5");
  }
}
// ---------------------------------------------------------------- the mushroom house (kumbung), top left of the homestead
const KB = [10, 6, 64, 46];
const W_MUSHROOM = t("MUSHROOM"), W_HOUSE = t("HOUSE");   // the sign on the marked-out plot, one word per line
const SHROOM_COL = {oyster: ["#ece6d4", "#b8ae98"], woodear: ["#7a4a32", "#4a2a1c"], straw: ["#8a7a68", "#5e5040"],
                    shiitake: ["#9a5a32", "#5a3020"], lionsmane: ["#f6f2e8", "#d4ccb6"]};
function kumbung(t) {
  const k = S.farm.shroom, [x, y, w, h] = KB;
  if (!k || !k.built) {                                              // a marked-out plot and a sign, once it can be built
    if (S.farm.level < META.shroom_build.level) return;
    for (const [sx, sy] of [[x, y + 14], [x + w, y + 14], [x, y + h], [x + w, y + h]]) { R(sx, sy - 6, 2, 7, "#a8865a"); R(sx, sy - 6, 2, 2, "#e0574b"); }
    for (let k2 = x; k2 < x + w; k2 += 6) { R(k2, y + 14, 3, 1, "#f1ecd8"); R(k2, y + h, 3, 1, "#f1ecd8"); }
    R(x + 14, y + 22, 38, 16, "#3a2418"); R(x + 15, y + 23, 36, 14, "#c9a55a"); text(W_MUSHROOM, x + 17, y + 29, "#3a2418", 5); text(W_HOUSE, x + 22, y + 35, "#3a2418", 5);
    R(x + 32, y + 38, 2, 8, "#7a5530");
    return;
  }
  g.globalAlpha = 0.3; R(x + 4, y + 10, w, h - 6, "#0b1a10"); g.globalAlpha = 1;
  for (let bx = x + 2; bx < x + w - 2; bx += 3) {                    // bamboo walls, a node every few pixels
    R(bx, y + 20, 3, h - 20, (bx / 3) % 2 ? "#c9a55a" : "#b8944a"); R(bx, y + 20, 1, h - 20, "#e0c47a");
    for (let ny = y + 24 + (bx % 5); ny < y + h; ny += 7) R(bx, ny, 3, 1, "#8a6a3a");
  }
  R(x + 2, y + h - 2, w - 4, 2, "#6b4f2a");
  R(x + 26, y + 30, 12, h - 30, "#1d232a"); R(x + 26, y + 30, 12, 2, "#3a4466");    // the door: black sheeting keeps it humid
  if (S.farm.machines && "picker" in S.farm.machines) { R(x + 42, y + h - 7, 14, 5, "#8a9aa6"); R(x + 43, y + h - 6, 12, 2, "#d8c8a8"); R(x + 43, y + h - 2, 2, 2, "#2a2a2a"); R(x + 53, y + h - 2, 2, 2, "#2a2a2a"); }   // the harvest trolley
  for (let k2 = 0; k2 < 3; k2++) R(x + 28 + k2 * 4, y + 32, 1, h - 34, "#2f3848");
  R(x + 8, y + 26, 10, 6, "#2a1c10"); R(x + 46, y + 26, 10, 6, "#2a1c10");                // vents
  for (let k2 = 0; k2 < 3; k2++) { R(x + 8, y + 27 + k2 * 2, 10, 1, "#8a6a3a"); R(x + 46, y + 27 + k2 * 2, 10, 1, "#8a6a3a"); }
  for (let i = 0; i < 22; i++) {                                    // a thick thatch of sago palm leaves
    const q = i / 22, half = w / 2 + 6 - (1 - q) * 18, cx = x + w / 2;
    R(cx - half, y + i, half * 2, 1, i % 3 === 0 ? "#6e5630" : i % 3 === 1 ? "#8a7040" : "#7a6238");
    if (i % 4 === 2) for (let k2 = cx - half + 2; k2 < cx + half - 2; k2 += 5) R(k2, y + i, 2, 1, "#a8884a");
  }
  for (let k2 = x - 4; k2 < x + w + 4; k2 += 2) R(k2, y + 22, 1, 2 + (k2 % 3), "#5a4426");   // the fringe
  R(x + w / 2 - 2, y - 2, 4, 3, "#5a4426");
  R(x + w - 10, y + h - 12, 9, 12, "#3f78b8"); R(x + w - 10, y + h - 12, 9, 2, "#5a9ad8"); R(x + w - 6, y + h - 5, 3, 1, "#9aa5af");   // the water drum
  R(x - 8, y + h - 8, 12, 8, "#6b4a2e"); for (let k2 = 0; k2 < 5; k2++) R(x - 7 + k2 * 2, y + h - 9 - (k2 % 2), 2, 2, "#8a6a3a");   // the compost heap
  const c = k.count || {}, bad = (c.mould || 0), old = (c.spent || 0);
  if (old + bad) for (let k2 = 0; k2 < Math.min(4, old + bad); k2++) R(x - 6 + k2 * 3, y + h - 12, 2, 4, k2 < bad ? "#4f8a3a" : "#a89070");
  if (k.ready) {                                                   // a crate of picked-ready mushrooms by the door
    R(x + 12, y + h - 6, 12, 6, "#a8865a"); R(x + 12, y + h - 6, 12, 1, "#c9a55a");
    const sps = [...new Set(k.bags.filter(b => b[1] === "ready").map(b => b[0]))];
    for (let k2 = 0; k2 < 5; k2++) { const col = SHROOM_COL[sps[k2 % sps.length]] || SHROOM_COL.oyster; R(x + 13 + k2 * 2, y + h - 8 - (k2 % 2), 3, 2, col[0]); R(x + 13 + k2 * 2, y + h - 7 - (k2 % 2), 3, 1, col[1]); }
  }
  if (k.rh > 88) for (let k2 = 0; k2 < 3; k2++) {                    // damp air breathing out of the vents
    const q = (t / 2200 + k2 / 3) % 1; g.globalAlpha = 0.35 * (1 - q); disc(x + 12 + k2 * 18 + Math.sin(t / 600 + k2) * 3, y + 24 - q * 16, 2 + q * 3, "#e8f0f4"); g.globalAlpha = 1;
  }
  if ((k.ready || bad) && Math.floor(t / 500) % 2) { R(x + w / 2 - 3, y - 12, 7, 9, "#070914"); R(x + w / 2 - 2, y - 11, 5, 7, bad ? "#e0574b" : "#f2c14e"); R(x + w / 2, y - 10, 1, 3, "#070914"); R(x + w / 2, y - 6, 1, 1, "#070914"); }
}
function rackPic(k) {                   // the racks seen through the door: every baglog and what it is doing
  const n = k.cap, rows = n / 12, c = canvas2(212, 22 + rows * 34);
  paintOn(c, () => {
    R(0, 0, c.width, c.height, "#1a140e"); for (let i = 0; i < c.width; i += 5) R(i, 0, 2, c.height, "#221a12");
    for (let r = 0; r < rows; r++) {
      const sy = 12 + r * 34;
      R(4, sy + 26, 204, 3, "#8a6a3a"); R(4, sy + 26, 204, 1, "#b08a52"); R(6, sy, 2, 30, "#6b4f2a"); R(204, sy, 2, 30, "#6b4f2a");
      for (let i = 0; i < 12; i++) {
        const b = k.bags[r * 12 + i], bx = 10 + i * 16, by = sy + 6;
        if (!b) { g.globalAlpha = 0.25; R(bx + 2, by + 6, 10, 14, "#5a4a3a"); g.globalAlpha = 1; continue; }
        const [sp, stage, p] = b, col = SHROOM_COL[sp];
        R(bx + 2, by + 4, 10, 16, "#d8d4c8"); R(bx + 4, by + 2, 6, 3, "#c8c0a8"); R(bx + 5, by, 4, 2, "#e0574b");      // bag, neck, cap ring
        const fill = stage === "spawn" ? p : 1;
        R(bx + 3, by + 20 - 15 * fill, 8, 15 * fill, stage === "spent" ? "#8a7050" : stage === "mould" ? "#5a9a4a" : "#f4f2ec");
        R(bx + 3, by + 5, 8, 15 - 15 * fill, "#9a7a52");                                                                    // sawdust still uncolonised
        if (stage === "mould") for (let m = 0; m < 5; m++) R(bx + 3 + hash(i + m) * 7, by + 6 + hash(i * 3 + m) * 12, 2, 2, "#2f7a2f");
        if (stage === "fruit") for (let m = 0; m < 3; m++) R(bx + 11 + (m % 2), by + 8 + m * 4, 1 + Math.round(p * 2), 1 + Math.round(p), col[0]);
        if (stage === "ready") { for (let m = 0; m < 3; m++) { R(bx + 10, by + 6 + m * 5, 6, 3, col[0]); R(bx + 10, by + 8 + m * 5, 6, 1, col[1]); R(bx + 10, by + 6 + m * 5, 2, 1, "#ffffff"); } }
        if (stage === "rest") R(bx + 11, by + 10, 2, 4, "#c9c0a8");
        R(bx + 2, by + 4, 1, 16, "#ffffff"); g.globalAlpha = 0.25; R(bx + 11, by + 4, 1, 16, "#000000"); g.globalAlpha = 1;
      }
    }
    text(t("{have}/{cap} BAGLOGS", {have: num(k.bags.length), cap: num(n)}), 6, 8, "#f2c14e", 6);
  });
  return c.toDataURL();
}
const W_MARKET = t("MARKET"), W_FRESH = t("FRESH");   // the stall's sign and the truck's side (home's `t` is the time)
function home(t) {                     // the homestead: farmhouse, market stall, the buyer's truck
  farmhouse(t, S.farm.level);
  kumbung(t);
  parked();
  const hb = anims.find(a => a.kind === "home");                    // a level up: scaffolding and sparkles round the house
  if (hb) { const q = prog(hb, t);
    g.globalAlpha = 1 - Math.max(0, q - 0.75) / 0.25;
    for (let x = 138; x < 286; x += 6) { R(x, 2, 3, 1, "#f2c14e"); R(x, 86, 3, 1, "#f2c14e"); }
    for (let y = 2; y < 86; y += 6) { R(138, y, 1, 3, "#f2c14e"); R(286, y, 1, 3, "#f2c14e"); }
    sparkle(t, 140 + q * 144, 44, 3); g.globalAlpha = 1; if (q > 0.7) sparkle(t, 204, 40, 6); }
  for (let i = 0; i < 8; i++) { R(232 + (i % 4) * 18, 106 + Math.floor(i / 4) * 22, 14, 14, "#5b3b26"); R(234 + (i % 4) * 18, 109 + Math.floor(i / 4) * 22, 10, 8, ["#6cc37a", "#e0574b", "#f2c14e", "#3e8f3a"][i % 4]); }   // kitchen garden
  for (let x = 228; x < 304; x += 5) { R(x, 101, 2, 5, "#e8d9a8"); R(x, 144, 2, 5, "#e8d9a8"); }             // its picket fence, the gate facing the path
  for (let y = 101; y < 149; y += 5) { if (y < 114 || y > 128) R(227, y, 2, 5, "#e8d9a8"); R(302, y, 2, 5, "#e8d9a8"); }
  R(228, 103, 76, 1, "#c9b88a"); R(228, 146, 76, 1, "#c9b88a");
  R(268, 86, 18, 14, "#7a7a7a"); disc(277, 93, 5, "#2a5a8a");                                       // the well
  R(14, 96, 3, 50, "#7a5530"); R(66, 96, 3, 50, "#7a5530");                                         // market stall
  for (let x = 0; x < 64; x += 8) R(10 + x, 88, 8, 10, (x / 8) % 2 ? "#f1ecd8" : "#c8403a");
  for (let x = 0; x < 64; x += 8) R(10 + x + 2, 98, 4, 2, (x / 8) % 2 ? "#f1ecd8" : "#c8403a");
  R(12, 128, 60, 16, "#7a5530"); R(12, 126, 60, 2, "#a8865a");
  for (let k = 0; k < 7; k++) { R(16 + k * 8, 120, 6, 6, "#8a5a2b"); R(17 + k * 8, 119, 4, 2, ["#d8432f", "#7cc242", "#e6b43c", "#4fb06a", "#e0405e", "#b5201c", "#3f8f3a"][k]); }
  { const im = wordImage(W_MARKET, "#f2c14e", true); text(W_MARKET, Math.round(42 - (im.k ? im.width / im.k : im.width) / 2), 112, "#f2c14e", 7); }   // centred between the posts, whatever the language
  homeDecor(t);
  worldBuilt(t);
  const o = S.farm.order, tr = truck.t0 ? (t - truck.t0) / 2500 : 1;
  let x = null;
  if (o) x = truck.mode === "in" ? -60 + Math.min(1, tr) * 82 : 22;
  else if (truck.mode === "out" && tr < 1) x = 22 + tr * 160;
  if (x !== null) {
    const bob = Math.round(Math.sin(t / 120)) * (tr < 1 ? 1 : 0);
    R(x, 152 + bob, 46, 22, "#3ab0a5"); R(x + 46, 160 + bob, 14, 14, "#2b8f86"); R(x + 49, 162 + bob, 8, 6, "#bfe3ff");
    R(x + 2, 154 + bob, 42, 2, "#5fd0c4"); text(W_FRESH, x + 8, 166 + bob, "#f1ecd8", 7);
    for (const wx of [x + 8, x + 44]) { R(wx, 173, 8, 6, "#1d232a"); R(wx + 3, 175, 2, 2, "#9aa5af"); }
    if (o && tr >= 1) {
      R(84, 120, 34, 26, "#7a5530"); R(86, 122, 30, 22, "#e8d9a8");
      text(orderName(o).slice(0, 8), 88, 130, "#2a1c00", 6);
      text(`${num(o.got)}/${num(o.kg)}`, 88, 137, "#8a2a22", 6); text(orderUnit(o), 88, 143, "#5b3b26", 5);
      R(86, 140, 30 * Math.min(1, o.got / o.kg), 2, "#6cc37a");
    }
  }
}
const truck = {mode: "in", t0: 0};
function parked() {                    // update 5: the car and the motorbike, parked by the lane
  const v = S.farm.vehicles || [];
  if (v.includes("car")) {
    const x = 132, y = 174;
    g.globalAlpha = 0.3; R(x + 1, y + 11, 30, 3, "#0b1a10"); g.globalAlpha = 1;
    R(x, y + 3, 30, 8, "#2f6aa2"); R(x + 5, y - 2, 18, 6, "#2f6aa2"); R(x + 7, y - 1, 6, 4, "#bfe3ff"); R(x + 15, y - 1, 6, 4, "#bfe3ff");
    R(x, y + 6, 30, 1, "#1f4a78"); R(x + 28, y + 4, 2, 2, "#f2c14e"); R(x, y + 4, 1, 2, "#e0574b");
    for (const wx of [x + 4, x + 21]) { R(wx, y + 10, 6, 4, "#1d1d1d"); R(wx + 2, y + 11, 2, 2, "#9aa5af"); }
  }
  if (v.includes("bike")) {
    const x = 170, y = 178;
    for (const wx of [x, x + 12]) { R(wx, y + 3, 5, 5, "#1d1d1d"); R(wx + 2, y + 5, 1, 1, "#9aa5af"); }
    R(x + 3, y + 2, 11, 2, "#c8553d"); R(x + 6, y, 5, 2, "#2a2a2a"); R(x + 13, y - 3, 1, 5, "#5d6672"); R(x + 12, y - 3, 3, 1, "#2a2a2a");
  }
}
function yard() {                       // the homestead's ground: a stone path from the door to the road, a lane in from the west road, the truck's bay
  const rut = "#7a6446", edge = "#6f5c3f", fleck = "#a8916a";
  g.fillStyle = pat(textures().dirt);                                                         // the same dirt as the farm roads
  g.fillRect(-14, 150, 136, 32); g.fillRect(122, 158, 76, 14); g.fillRect(211, 118, 17, 8); g.fillRect(196, 84, 16, PH - 84);   // bay, lane, spur to the garden gate, path
  R(-14, 150, 136, 1, edge); R(-14, 181, 136, 1, edge); R(121, 150, 1, 8, edge); R(121, 172, 1, 10, edge);
  R(122, 158, 75, 1, edge); R(122, 171, 75, 1, edge); R(211, 118, 17, 1, edge); R(211, 125, 17, 1, edge);
  R(4, 160, 110, 2, rut); R(4, 171, 110, 2, rut);                                                // where the truck's wheels have been
  for (let k = 0; k < 60; k++) { const x = hash(k * 3.1) * 196, y = 152 + hash(k * 7.7) * 28; if (x < 121 || (y > 159 && y < 170)) R(x, y, 2, 1, fleck); }
  R(196, 84, 1, PH - 84, edge); R(211, 84, 1, PH - 84, edge);
  for (let y = 88, k = 0; y < PH - 4; y += 9, k++) { const o = k % 2 ? 1 : -1;                  // stepping stones down the path
    R(199 + o, y, 10, 6, "#b8ab8a"); R(199 + o, y, 10, 1, "#d0c4a4"); R(199 + o, y + 5, 10, 1, "#8f8466"); }
}
function worldBuilt(t) {               // what the neighbours built, in home-plot pixels
  const w = S.farm.world || [], night = S.clock_min < 6 * 60 || S.clock_min >= 18 * 60;
  const sh = (x, y, ww, hh) => { g.globalAlpha = 0.3; R(x, y, ww, hh, "#0b1a10"); g.globalAlpha = 1; };
  if (w.includes("ditch")) {                                         // a drain along the road with a plank bridge at the path
    R(140, 194, 180, 7, "#4a3a28"); R(140, 195, 180, 5, "#3d84c4");
    for (let x = 140; x < 320; x += 9) R(x + ((t / 200 + x) % 9), 196, 3, 1, "#8fc4ec");
    R(194, 192, 20, 11, "#8a6a3a"); for (let x = 196; x < 212; x += 4) R(x, 192, 1, 11, "#6b4f2a");
  }
  if (w.includes("shade_trees")) for (const x of [16, 40, 64, 88, 112]) {
    sh(x - 6, 202, 16, 3); R(x, 192, 4, 11, "#7a5530"); disc(x + 2, 188, 9, "#3e8f3a"); disc(x, 185, 6, "#4fa84a"); disc(x + 5, 184, 4, "#6cc37a");
  }
  if (w.includes("wildflowers")) for (let y = 120; y < 150; y += 3) for (const x of [190, 214]) {   // flower borders along the path
    if (x === 214 && y > 114 && y < 128) continue;
    const c = ["#f2c14e", "#e0574b", "#c58be0", "#f1ecd8"][((y + x) / 3) % 4 | 0];
    R(x + (y % 2) * 2, y + 1, 1, 3, "#3e8f3a"); R(x + (y % 2) * 2, y, 2, 2, c);
  }
  if (w.includes("hives")) for (let k = 0; k < 3; k++) {
    const y = 114 + k * 13; sh(307, y + 9, 12, 3); R(306, y, 12, 10, "#e6b43c"); R(306, y, 12, 2, "#f1ecd8"); R(306, y + 5, 12, 1, "#a8761b"); R(310, y + 7, 4, 2, "#3a2418");
    if (Math.floor(t / 180 + k) % 3 === 0) R(303 + ((t / 30 + k * 7) % 16), y - 2 + Math.sin(t / 90 + k) * 2, 1, 1, "#1d232a");
  }
  if (w.includes("bench")) { sh(177, 152, 18, 3); R(176, 146, 18, 2, "#c9a55a"); R(176, 148, 18, 1, "#a8865a"); R(177, 149, 2, 4, "#8a6a3a"); R(191, 149, 2, 4, "#8a6a3a"); R(176, 142, 18, 2, "#c9a55a"); }
  if (w.includes("lumbung")) {                                       // a rice barn on stilts
    sh(240, 190, 40, 3); for (const x of [240, 252, 264, 274]) R(x, 180, 3, 12, "#6b4f2a");
    R(238, 166, 40, 16, "#a8753a"); for (let x = 240; x < 278; x += 4) R(x, 166, 1, 16, "#8a5a2b");
    R(234, 162, 48, 4, "#6b4f2a"); R(238, 158, 40, 4, "#7a5a30"); R(246, 154, 24, 4, "#8a6a3a"); R(254, 150, 8, 4, "#9a7a40");
    R(254, 172, 8, 10, "#5b3b26");
  }
  if (w.includes("lamp")) {
    R(215, 172, 2, 20, "#3a4466"); R(213, 170, 6, 3, "#1d232a"); R(214, 173, 4, 3, night ? "#ffe9a0" : "#c9c6b8");
    if (night) { g.globalAlpha = 0.25; disc(216, 176, 10, "#ffe9a0"); g.globalAlpha = 1; }
  }
  if (w.includes("solar_pole")) {
    R(92, 94, 2, 16, "#9aa5af"); R(86, 90, 14, 5, "#2a3a6a"); for (let x = 88; x < 100; x += 3) R(x, 90, 1, 5, "#5a7ab0"); R(86, 90, 14, 1, "#9ab4e0");
    R(91, 104, 4, 3, night ? "#ffe9a0" : "#c9c6b8"); if (night) { g.globalAlpha = 0.22; disc(93, 107, 9, "#ffe9a0"); g.globalAlpha = 1; }
  }
  if (w.includes("weather_mast")) {
    R(124, 14, 2, 68, "#9aa5af"); for (let y = 18; y < 80; y += 8) R(122, y, 6, 1, "#7a8590");   // beside the house, clear of the mushroom house
    const a = (S.weather.wind_dir || 0) * Math.PI / 180 + Math.sin(t / 900) * 0.2;
    R(125 + Math.cos(a) * 5, 12 + Math.sin(a) * 2, 2, 2, "#e0574b"); R(125 - Math.cos(a) * 4, 12 - Math.sin(a) * 2, 3, 1, "#f1ecd8");
    for (let k = 0; k < 3; k++) { const b = t / (300 / Math.max(0.3, (S.weather.wind || 1) / 3)) + k * 2.1; R(125 + Math.cos(b) * 4, 22 + Math.sin(b), 2, 2, "#f2c14e"); }
  }
}
const W_SALE = t("SALE");               // the travelling merchant's cart (homeDecor's `t` is the time)
function homeDecor(t) {                // cosmetics at the homestead
  const d = S.farm.style.decor;
  if (d.includes("decor:windmill")) {                               // a little windmill by the house
    R(96, 64, 4, 22, "#a8865a"); disc(98, 62, 3, "#7a5530");
    const a = t / (400 / Math.max(0.3, S.weather.wind / 3));
    for (let k = 0; k < 4; k++) { const ang = a + k * Math.PI / 2; for (let r = 2; r < 12; r++) R(98 + Math.cos(ang) * r, 62 + Math.sin(ang) * r, 2, 2, "#f1ecd8"); }
  }
  if (d.includes("decor:fountain")) {                               // a fountain on the garden path
    disc(180, 108, 9, "#9a9a90"); disc(180, 108, 7, "#3d84c4");
    for (let k = 0; k < 8; k++) { const q = (t / 700 + k / 8) % 1, dir = k % 2 ? 1 : -1; R(180 + dir * q * 6, 104 - Math.sin(q * Math.PI) * 9, 1, 1, "#bfe3ff"); }
  }
  if (d.includes("decor:bunting")) for (let x = 150; x < 262; x += 4) {   // festival flags over the porch
    const y = 82 + Math.round(Math.sin((x - 150) / 112 * Math.PI) * 4);
    R(x, y, 3, 3, ["#e0574b", "#f2c14e", "#6cc37a", "#5aa9e6"][(x / 4) % 4 | 0]);
  }
  if (d.includes("decor:hombo")) {                                  // a little Löwatö: a promise-stone stack
    const x = 112, y = 96;
    g.globalAlpha = 0.3; R(x - 2, y + 12, 20, 2, "#0b1a10"); g.globalAlpha = 1;
    for (let r = 0; r < 12; r++) { const half = 4 + Math.floor(r * 4 / 11); R(x + 8 - half, y + r, 2 * half, 1, r % 3 ? "#9a9488" : "#7a7468"); R(x + 8 - half, y + r, 1, 1, "#5a5448"); }
    R(x + 4, y, 8, 1, "#c8c2b4");
  }
  if (d.includes("decor:lights")) for (let x = 148; x <= 268; x += 30) {   // garden lights along the path, lit after dark
    R(x, 112, 1, 7, "#3a3d42"); R(x - 1, 110, 3, 2, "#2a2d32");
    const on = S.clock_min < 6 * 60 || S.clock_min > 18 * 60;
    R(x, 111, 1, 1, on ? "#fff4c0" : "#9aa0a8");
    if (on) { g.globalAlpha = 0.25; disc(x, 111, 4, "#ffd27a"); g.globalAlpha = 1; }
  }
  if (d.includes("decor:dog")) {                                    // the guard dog, wagging by the porch
    const x = 222, y = 94, wag = Math.floor(t / 150) % 2;
    g.globalAlpha = 0.3; R(x - 6, y + 3, 14, 2, "#0b1a10"); g.globalAlpha = 1;
    R(x - 5, y - 4, 10, 6, "#b07a3a"); R(x + 4, y - 7, 5, 5, "#b07a3a"); R(x + 7, y - 5, 2, 2, "#3a2418"); R(x + 4, y - 8, 2, 2, "#7a5020");
    R(x - 5, y + 2, 2, 2, "#7a5020"); R(x + 2, y + 2, 2, 2, "#7a5020"); R(x - 7, y - 4 - wag, 2, 2, "#b07a3a");
  }
  const m = S.farm.today.merchant;
  if (m) {                                                          // the travelling merchant's cart
    const hov = hoverSpot && hoverSpot.type === "merchant";
    const mx = 124, my = 118;
    g.globalAlpha = 0.3; R(mx + 2, my + 22, 48, 6, "#0b1a10"); g.globalAlpha = 1;
    R(mx, my, 46, 22, hov ? "#a86ad8" : "#8a4ac8"); for (let x = mx; x < mx + 46; x += 6) R(x, my - 6, 6, 6, ((x - mx) / 6) % 2 ? "#f2c14e" : "#8a4ac8");
    R(mx + 4, my + 6, 38, 12, "#5a2a8a"); text(W_SALE, mx + 10, my + 15, "#f2c14e", 7); disc(mx + 6, my + 24, 3, "#3a2418"); disc(mx + 40, my + 24, 3, "#3a2418");
    if (Math.floor(t / 500) % 2) R(mx + 24, my - 12, 3, 3, "#ffffff");
  }
}
const shroomNag = {};
const raids = [];
function raidDraw(t, x0, y0, w, h) {   // a monitor lizard dashes for the coop at night; the dog sends it off
  for (let i = raids.length - 1; i >= 0; i--) {
    const r = raids[i], a = (t - r.t0) / 4000;
    if (a > 1) { raids.splice(i, 1); continue; }
    const q = r.scared ? (a < 0.5 ? a * 2 : 2 - a * 2) : a, x = x0 - 30 + q * (w * 0.6), y = y0 + h * 0.7;
    R(x, y, 14, 3, "#5a6a3a"); R(x + 13, y, 4, 2, "#5a6a3a"); R(x - 8, y + 1, 8, 1, "#4a5a30");
    for (const lx of [2, 9]) R(x + lx, y + (Math.floor(t / 100) % 2 ? -1 : 3), 1, 2, "#4a5a30");
    if (r.scared && a > 0.4) text("!", x + 6, y - 4, "#f2c14e", 8);
  }
}

const W_FOR_SALE = t("FOR SALE");
function wild(t, pid) {               // land not bought yet (the trees are in the cached ground); a sign if it is for sale
  const sale = S.farm.shop.find(it => it.id === `land:${pid}`), P = META.plots[pid];
  const hov = hoverSpot && hoverSpot.type === "land" && hoverSpot.z === pid, cx = PW / 2, cy = PH / 2;
  if (!sale) { g.globalAlpha = 0.25; R(0, 0, PW, PH, "#0b1a10"); g.globalAlpha = 1; return; }
  g.globalAlpha = 0.3; R(cx - 38, cy - 12, 82, 26, "#0b1a10"); g.globalAlpha = 1;
  R(cx - 1, cy + 6, 3, 24, "#7a5530"); R(cx - 40, cy - 16, 80, 26, hov ? "#c9a36a" : "#a8865a"); R(cx - 38, cy - 14, 76, 22, "#e8d9a8");
  R(cx - 38, cy - 14, 76, 1, "#fff4d0"); R(cx - 38, cy + 7, 76, 1, "#c8b080");
  text(W_FOR_SALE, cx - 34, cy - 6, "#5b3b26", 7); text(`${num(P.cost)} · LV${P.level}`, cx - 34, cy + 4, "#8a2a22", 7);
}

function lighting(t, cx, cy) {             // night falls over the farm; lamps, lanterns and fireflies glow
  const dl = daylight(), look = S.weather.look;
  const dark = ((1 - dl) * 0.58 + (look === "storm" ? 0.16 : look === "rain" ? 0.08 : 0) * dl) * (scene.startsWith("in:") ? 0.55 : 1);   // indoors the lamps are on
  if (dark > 0.02) { g.fillStyle = `rgba(6,10,36,${dark})`; g.fillRect(0, 0, VW, VH); }
  if (flash > 0) {                                                  // lightning: a bolt and a white flash
    g.fillStyle = `rgba(235,240,255,${flash * 0.55})`; g.fillRect(0, 0, VW, VH);
    let x = (hash(Math.floor(t / 300)) * VW) | 0, y = 0;
    while (y < 40) { const nx = x + Math.round((hash(x + y) - 0.5) * 8); R(Math.min(x, nx), y, Math.abs(nx - x) + 1, 1, "#ffffff"); x = nx; R(x, y, 1, 4, "#ffffff"); y += 4; }
    flash = Math.max(0, flash - 0.08);
  }
  if (dl > 0.7) return;
  g.globalCompositeOperation = "lighter";
  const glow = (x, y, r, c, a) => { g.globalAlpha = a; disc(x, y, r, c); g.globalAlpha = a * 0.6; disc(x, y, Math.round(r * 0.5), c); };
  if (scene.startsWith("in:")) { Interior.lights(glow, cx, cy); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; return; }
  if (scene === "village") { Village.lights(glow, cx, cy); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; return; }
  for (let i = 0; i < S.houses.length; i++) {
    const [gx, gy] = ghXY(i), ox = gx - cx, oy0 = gy - cy;
    if (ox > VW || ox + LOT < 0 || oy0 > VH || oy0 + 220 < 0) continue;
    const h = S.houses[i];
    glow(ox + 48, oy0 + 125, 4, h.plc.alarms.some(a => a.active) ? "#ff5040" : "#40ff70", 0.25);
    if (S.farm.style.decor.includes("decor:lanterns")) for (const x of [66, 312]) glow(ox + x, oy0 + 175, 10, "#ffcf6a", 0.22);
    if (S.farm.boosts.lamp != null) glow(ox + 190, oy0 + 110, 60, "#a040ff", 0.08);
    for (let f = 0; f < 8; f++) {
      const fx2 = ox + (hash(f + i * 13) * 320 + Math.sin(t / 900 + f) * 14), fy = 60 + hash(f + 5 + i * 13) * 130 + Math.cos(t / 700 + f) * 8;
      if (Math.sin(t / 250 + f * 3) > 0.3 && (fx2 - ox < 68 || fx2 - ox > 310 || fy > 193)) glow(fx2, oy0 + fy, 2, "#d8ff60", 0.5);
    }
  }
  if (typeof Decor !== "undefined") Decor.lights(glow, t, cx, cy);   // lamps and glows of the decorations
  const [hx, hy] = plotXY("home");
  for (const [wx, wy] of HOUSE_WIN) glow(hx + wx - cx, hy + wy - cy, 8, "#ffd88a", 0.22);   // lit windows
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
}

const puddles = {};
function puddle(t, y, key, broken, growing) {
  puddles[key] = Math.max(broken ? 0.3 : 0, Math.min(1, (puddles[key] || 0) + (growing ? 0.004 : -0.001)));
  const w = 10 + 50 * puddles[key];
  g.globalAlpha = 0.75; R(250 - w / 2, y + 12, w, 5, "#3d84c4"); R(252 - w / 3, y + 13, w / 2, 2, "#7fc0ee"); g.globalAlpha = 1;
  if (growing && Math.floor(t / 150) % 2) R(262, y + 6, 1, 4, "#7fd0ff");
}

const W_BED_LATER = t("later");         // a bed you cannot buy yet (lower case on purpose: next to the price slot)
function lockedBed(y, i, hi) {          // unbuilt plot: grass, survey stakes, padlock and price
  R(BED_X0, y, BED_X1 - BED_X0, 18, "#46703a");
  for (let k = 0; k < 26; k++) R(BED_X0 + hash(k + i * 40) * (BED_X1 - BED_X0), y + 2 + hash(k + 3 + i * 40) * 14, 1, 2, "#5d8a45");
  for (let x = BED_X0 + 3; x < BED_X1 - 3; x += 10) R(x, y + 9, 5, 1, "#e8d9a8");
  const cx = (BED_X0 + BED_X1) / 2, item = S.farm.shop.find(it => it.id === `bed:${hi}:${i}`);
  R(cx - 30, y + 3, 60, 12, "#1d232a");
  R(cx - 26, y + 7, 7, 6, "#f2c14e"); R(cx - 25, y + 4, 5, 1, "#c3c9ce"); R(cx - 25, y + 4, 1, 3, "#c3c9ce"); R(cx - 21, y + 4, 1, 3, "#c3c9ce");
  R(cx - 23, y + 9, 1, 2, "#1d232a");
  text(item ? `${item.cost}` : W_BED_LATER, cx - 15, y + 12, item ? "#f2c14e" : "#9aa0c4", 7);
}

function tilling(t, y, i, p) {          // a new bed: soil rolls out over the grass, then the drip line
  const w = (BED_X1 - BED_X0) * Math.min(1, p / 0.7);
  R(BED_X0 + w, y, BED_X1 - BED_X0 - w, 18, "#46703a");
  if (p < 0.7) { R(BED_X0 + w - 3, y - 2, 4, 22, "#c3c9ce"); sparkle(t, BED_X0 + w, y + 9, 1); }
  else R(BED_X0, y + 9, (BED_X1 - BED_X0) * (p - 0.7) / 0.3, 1, "#8a949c");
}

function sparkle(t, x, y, n = 3) {
  for (let k = 0; k < n * 4; k++) {
    const a = hash(k * 3.3 + Math.floor(t / 80)), r = 3 + 8 * hash(k + Math.floor(t / 80));
    R(x + Math.cos(a * 6.28) * r, y + Math.sin(a * 6.28) * r, 1, 1, k % 2 ? "#ffe27a" : "#ffffff");
  }
}

function robot(x, y, t) {
  const b = Math.round(Math.sin(t / 180));
  R(x - 4, y - 6 + b, 9, 6, "#3ab0a5"); R(x - 3, y - 9 + b, 7, 4, "#2b8f86");
  R(x + 1, y - 8 + b, 2, 2, "#f6f2b0"); R(x, y - 11 + b, 1, 2, "#cfd3d6"); R(x - 1, y - 12 + b, 3, 1, "#e35a2c");
  R(x - 4, y, 3, 2, "#1d232a"); R(x + 2, y, 3, 2, "#1d232a");
}

function waterSide(t, h, hi) {
  const p = h.plc, fd = h.field, flow = fd.pump && !fd.blocked;
  R(6, 58, 26, 44, "#c3c9ce"); R(8, 60, 22, 40, "#1d232a");          // tank T-201
  const lv = 40 * p.level / 100; R(8, 100 - lv, 22, lv, "#3d84c4");
  for (let x = 0; x < 22; x++) R(8 + x, 100 - lv + Math.round(Math.sin(t / 300 + x / 3) * 0.6), 1, 1, "#7fc0ee");   // a rippling surface
  R(9, 61, 2, 38, "#ffffff22");
  text("T201", 8, 55);
  const pipe = (x, y, w, hh) => R(x, y, w, hh, "#8a949c");
  pipe(18, 102, 2, 8); pipe(18, 108, 50, 2); pipe(66, 63, 2, 103);
  for (const y of BED_Y) pipe(66, y + 9, BED_X0 - 66, 1);
  if (flow) for (let k = 0; k < 8; k++) R(20 + ((k * 7 + t * 0.03) % 46), 108, 2, 2, "#7fd0ff");
  const a = fd.pump ? Math.floor(t / 70) % 2 : 0;                   // pump P-201
  R(36, 104, 9, 9, fd.pump_trip ? "#8a2a22" : fd.pump ? "#e8ecef" : "#5b646c"); R(39 + a, 106, 3 - a, 5, "#1d232a");
  if (fd.pump_trip) for (let k = 0; k < 3; k++) {                   // smoke from the tripped motor
    const s = ((t / 900 + k / 3) % 1);
    g.globalAlpha = 1 - s; R(39 + Math.sin(s * 6 + k) * 2, 102 - s * 14, 3, 3, "#9aa5af"); g.globalAlpha = 1;
  }
  R(47, 99, 5, 5, "#e8ecef"); R(49, 101, 1, 1, "#1d232a");          // pressure gauge
  const needle = fd.blocked ? 2 : fd.pump ? 1 : 0;
  R([48, 49, 50][needle], [101, 100, 101][needle], 1, 1, fd.blocked ? "#e0574b" : "#1d232a");
  if (fd.burst) { g.globalAlpha = 0.7; R(46, 110, 22, 4, "#3d84c4"); R(50, 111, 12, 1, "#7fc0ee"); g.globalAlpha = 1; }   // wet patch
  if (fd.spray) for (let k = 0; k < 10; k++) {                      // burst pipe: a fountain
    const s = (t / 500 + k / 10) % 1, dir = k % 2 ? 1 : -1;
    R(56 + dir * s * 10, 106 - 16 * s + 22 * s * s, 1, 2, "#7fd0ff");
  }
  if (fd.passing) for (let k = 0; k < 4; k++) R(40, 64 + ((k * 9 + t * 0.02) % 40), 1, 2, "#7fd0ff");
  R(40, 62, 1, 44, "#8a949c80");
  const jug = (x, c, v) => { R(x, 120, 8, 12, "#c3c9ce"); R(x + 1, 121, 6, 10, "#1d232a"); R(x + 1, 131 - 10 * v, 6, 10 * v, c); };
  jug(6, "#6cc37a", fd.jugs[0]); jug(16, "#b07ad8", fd.jugs[1]); jug(26, "#e8963c", fd.jugs[2]);
  text("A  B ac", 7, 139, "#e8ecef", 5);
  const alarm = h.plc.alarms.some(x => x.active);                   // PLC cabinet
  R(40, 120, 18, 26, "#9aa5af"); R(41, 121, 16, 24, "#5d6672"); R(43, 124, 12, 7, "#1d232a");
  R(44, 125, 2, 1, "#6cc37a"); R(47, 125, 2, 1, alarm && Math.floor(t / 300) % 2 ? "#e0574b" : "#3a2222");
  R(43, 134, 12, 1, "#9aa5af"); R(43, 137, 12, 1, "#9aa5af"); text("PLC", 43, 143, "#e8ecef", 5);
  if (has("solar")) { R(63, 28, 1, 14, "#cfd3d6"); R(61, 26, 5, 2, "#e8ecef"); R(62, 25, 3, 1, "#bfe3ff"); }
  if (hi === 0 && has("cold")) {                                     // cold room
    R(4, 152, 34, 34, "#e8ecef"); R(4, 150, 34, 3, "#9aa5af"); R(16, 166, 10, 20, "#5aa9e6");
    R(20, 158, 3, 3, "#bfe3ff"); R(21, 157, 1, 5, "#bfe3ff"); R(19, 159, 5, 1, "#bfe3ff");
  }
}

// the lot signs, looked up once (forSale's and construction's `t` is the time); the {house}/{p} templates are filled per draw
const W_BUILD_HERE = t("BUILD HERE"), W_LATER = t("LATER"), W_BUILD_AFTER = t("build {house}"), W_BUILDING = t("BUILDING {p}%");
function forSale(t, i) {               // a lot you can buy: survey stakes and a sign
  for (let x = 70; x < 308; x += 12) { R(x, 42, 4, 1, "#e8d9a8"); R(x, 191, 4, 1, "#e8d9a8"); }
  for (let y = 42; y < 192; y += 12) { R(70, y, 1, 4, "#e8d9a8"); R(307, y, 1, 4, "#e8d9a8"); }
  const next = i === S.houses.length, it = S.farm.shop.find(x => x.id === `house:${i}`);
  const hov = hoverSpot && hoverSpot.type === "lot" && hoverSpot.h === i;
  R(160, 100, 3, 40, "#7a5530"); R(176, 100, 3, 40, "#7a5530");
  R(134, 84, 72, 34, hov ? "#c9a36a" : "#a8865a"); R(136, 86, 68, 30, "#e8d9a8");
  text(next ? W_BUILD_HERE : W_LATER, 141, 95, "#5b3b26", 7);
  text(META.house_names[i], 155, 104, "#2a1c00", 7);
  if (next && it) text(`${num(it.cost)} LV${it.level}`, 145, 113, "#8a2a22", 6);
  else text(W_BUILD_AFTER.replace("{house}", META.house_names[i - 1]), 146, 113, "#5b3b26", 6);
}

function construction(t, i, p) {       // a new greenhouse: slab, posts, ridge, cover
  forSale(t, i);
  R(140, 84, 60, 60, "#4e7a3a");
  for (let k = 0; k < 30; k++) R(hash(k + i * 500 + 3) * LOT, 140 + hash(k + i * 500 + 7) * 50, 1, 2, "#5d8a45");
  const k1 = Math.min(1, p / 0.2), k2 = Math.max(0, Math.min(1, (p - 0.2) / 0.4)), k3 = Math.max(0, Math.min(1, (p - 0.6) / 0.25));
  R(72, 44, 234 * k1, 146, "#36414a");
  for (let c = 0; c < 9; c++) {
    const x = 70 + c * 29.5, hh = 150 * Math.max(0, Math.min(1, k2 * 1.4 - c * 0.05));
    R(x, 192 - hh, 3, hh, "#d7dde2");
  }
  R(70, 42, 238 * k3, 4, "#d7dde2");
  if (p > 0.85) { g.globalAlpha = (p - 0.85) / 0.15; R(70, 42, 238, 150, "#c3c9ce"); R(72, 44, 234, 146, "#36414a"); g.globalAlpha = 1; }
  for (let k = 0; k < 8; k++) { const s = (t / 700 + k / 8) % 1; g.globalAlpha = 0.6 * (1 - s); R(80 + hash(k) * 220, 188 - s * 20, 4, 3, "#c9b48a"); }
  g.globalAlpha = 1;
  sparkle(t, 70 + 238 * Math.max(k1, k3), 120, 2);
  R(120, 172, 80, 12, "#1d232a"); text(W_BUILDING.replace("{p}", num(p * 100)), 121, 181, "#f2c14e", 7);
}

const UP_SPOT = {solar: [56, 20, 14, 24], net: [70, 38, 238, 10], film: [70, 38, 238, 154], cool: [70, 50, 240, 135],
                 fog: [80, 48, 220, 60], robot: [84, 160, 212, 20], cold: [2, 146, 40, 42]};
function upgradeWork(t, a, p, hi) {    // scaffolding and sparks where the new hardware goes
  if (a.up === "cold" && hi !== 0) return;
  const [x, y, w, hh] = UP_SPOT[a.up];
  g.globalAlpha = 1 - Math.max(0, p - 0.8) / 0.2;
  for (let k = 0; k < w; k += 6) { R(x + k, y, 3, 1, "#f2c14e"); R(x + k, y + hh, 3, 1, "#f2c14e"); }
  for (let k = 0; k < hh; k += 6) { R(x, y + k, 1, 3, "#f2c14e"); R(x + w, y + k, 1, 3, "#f2c14e"); }
  sparkle(t, x + w * ((t / 900) % 1), y + hh / 2, 2);
  g.globalAlpha = 1;
  if (p > 0.8) sparkle(t, x + w / 2, y + hh / 2, 5);
}

const SPOT_BUBBLE = {feed: [24, 47], water: [41, 92], plc: [53, 114], climate: [190, 33]};
function alerts(h) {
  const fd = h.field;
  return {water: fd.pump_trip || fd.burst || fd.blocked || fd.passing, feed: fd.jugs.some(j => j < 0.05),
          climate: fd.vent_stuck || fd.fan_trip.some(Boolean) || fd.pad_dry || fd.wires.length > 0,
          plc: h.plc.alarms.some(a => a.active), ...waiting(h)};
}
function waiting(h) {                  // found faults not repaired yet light up their equipment
  const out = {}, hi = S.houses.indexOf(h);
  for (const r of S.farm.repairs) if (r.house === hi) out[groupOf(r.fault) === "beds" ? "water" : groupOf(r.fault)] = true;
  return out;
}
const groupOf = f => Object.keys(META.groups).find(k => META.groups[k].includes(f));
function bubbles(t, h, hi) {           // clickable equipment: a small gear, or a red "!" when it looks wrong
  const al = alerts(h);
  for (const [k, [x, y]] of Object.entries(SPOT_BUBBLE)) {
    const hov = hoverSpot && hoverSpot.type === k && hoverSpot.h === hi, bad = al[k];
    if (bad && Math.floor(t / 350) % 2 === 0) { R(x - 5, y - 5, 11, 11, "#070914"); R(x - 4, y - 4, 9, 9, "#e0574b"); R(x, y - 3, 1, 4, "#fff"); R(x, y + 2, 1, 1, "#fff"); }
    else if (bad || hov) { R(x - 5, y - 5, 11, 11, "#070914"); R(x - 4, y - 4, 9, 9, bad ? "#8a2a22" : "#f2c14e"); gear(x, y, bad ? "#fff" : "#2a1c00"); }
    else { g.globalAlpha = 0.7; R(x - 4, y - 4, 9, 9, "#1c2140"); gear(x, y, "#9aa0c4"); g.globalAlpha = 1; }
    if (hov) { const lab = SPOT_NAME[k]; R(x - 2, y + 7, I18N.width(lab) * 4 + 4, 8, "#070914"); text(lab, x, y + 13, "#f2c14e", 6); }
  }
}
function gear(x, y, c) { R(x - 2, y - 2, 5, 5, c); R(x - 1, y - 3, 3, 7, c); R(x - 3, y - 1, 7, 3, c); R(x - 1, y - 1, 3, 3, "#1c2140"); R(x, y, 1, 1, c); }
const SPOT_NAME = {feed: t("Feed tank"), water: t("Pump"), plc: "PLC", climate: t("Climate")};
const W_ROADBLOCK = t("ROADBLOCK"), W_PROBLEM = t("PROBLEM");   // the banner on a greenhouse in trouble (drawLot's `t` is the time)

function drawLot(t, i) {
  const ha = animOf("house", i);
  if (i >= S.houses.length || (ha && prog(ha, t) < 1)) {
    if (ha) construction(t, i, prog(ha, t)); else forSale(t, i);
    return;
  }
  const h = S.houses[i];
  windsock(t, h); waterSide(t, h, i);
  decorAt("gh", "under", t, 0, 0, PW, PH + DY, {hi: i, house: h});
  greenhouse(t, h, i); decor(t, i);
  decorAt("gh", "over", t, 0, 0, PW, PH + DY, {hi: i, house: h});
  critters(t, i);
  for (const a of anims) if (a.kind === "up") upgradeWork(t, a, prog(a, t), i);
  bubbles(t, h, i);
  if (S.farm.trouble && S.farm.trouble.house === i && Math.floor(t / 500) % 2) {
    R(72, 186, 60, 9, "#8a2a22"); text(S.farm.trouble.kind === "roadblock" ? W_ROADBLOCK : W_PROBLEM, 75, 193, "#fff", 6);
  }
}

function floatersDraw(t, cx, cy) {
  g.font = "8px 'Pixelify Sans', monospace";
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i], a = (t - f.t0) / 1600;
    if (a > 1) { floaters.splice(i, 1); continue; }
    const y = f.y - 22 * a;
    g.fillStyle = "#070914"; g.fillText(f.text, f.x - cx + 1, y - cy + 1);
    g.fillStyle = f.c || "#f2c14e"; g.fillText(f.text, f.x - cx, y - cy);
  }
}

const sceneW = () => scene.startsWith("in:") ? Interior.W() : scene === "village" ? Village.W : WORLD_W, sceneH = () => scene.startsWith("in:") ? Interior.H() : scene === "village" ? Village.H : WORLD_H;
const sceneEdge = () => scene.startsWith("in:") ? Interior.pad : scene === "village" ? Village.pad : EDGE;
const clampX = x => { const W = sceneW(), E = sceneEdge(); return VW >= W + 2 * E ? (W - VW) / 2 : Math.max(-E, Math.min(W + E - VW, Number.isFinite(x) ? x : 0)); };
const clampY = y => { const H = sceneH(), E = sceneEdge(); return VH >= H + 2 * E ? (H - VH) / 2 : Math.max(-E, Math.min(H + E - VH, Number.isFinite(y) ? y : 0)); };
function camAt(wx, wy, now = false) {
  if (scene !== "farm") return;          // farm "go and look" buttons do nothing while he is in the village
  cam.tx = clampX(wx - VW / 2); cam.ty = clampY(wy - VH / 2 + 20); if (now) { cam.x = cam.tx; cam.y = cam.ty; } }
function camPlot(id, now) { const [x, y] = plotXY(id); camAt(x + PW / 2, y + PH / 2, now); }
function camTo(h) { camPlot(HOUSE_PLOTS[h]); }
let lastT = 0, frameDt = 0.016, worldT = 0;
function worldShown(t) {                // nothing to paint under a staged cutscene (opaque);
  if (document.body.classList.contains("staging")) return false;   // under a fanfare's dimmed veil, a few times a second
  const fan = document.getElementById("fanfare"), dg = document.getElementById("dg");
  if (dg && !dg.hidden) return false;    // the troubleshooting window is opaque too
  if (fan && !fan.hidden && t - worldT < 125) return false;
  frameDt = Math.min(0.1, (t - worldT) / 1000 || 0.016); worldT = t;   // the herd and the fish step by the time since they were last drawn
  return true;
}
let indoorSeen = null;
function frame(t) {
  const inside = scene.startsWith("in:");
  if (inside !== indoorSeen && window.UI) { indoorSeen = inside; UI.state("indoors", inside); }
  layerFrame(t - lastT);
  frameDt = Math.min(0.1, (t - lastT) / 1000 || 0.016); lastT = t;
  if (S && META) {
    Farmer.update();
    if (!drag) { cam.x += (cam.tx - cam.x) * 0.12; cam.y += (cam.ty - cam.y) * 0.12; }
    const shake = S.weather.look === "storm" && S.weather.wind > 15 && hash(Math.floor(t / 60)) > 0.8 ? 1 : 0;
    const cx = Math.round(cam.x) + shake, cy = Math.round(cam.y);
    if (!worldShown(t)) ambience(t);    // the sound goes on; the world waits
    else if (scene.startsWith("in:")) {
      Interior.draw(t, cx, cy); Farmer.draw(t, cx, cy); Interior.front(t, cx, cy);
      lighting(t, cx, cy); floatersDraw(t, cx, cy); Farmer.overlay(t, cx, cy);
      ambience(t);
    } else if (scene === "village") {
      Village.draw(t, cx, cy); Farmer.draw(t, cx, cy); Village.front(t, cx, cy);
      cloudShadows(t, cx, cy); rain(t, cx, cy); lighting(t, cx, cy); floatersDraw(t, cx, cy); Farmer.overlay(t, cx, cy);
      ambience(t);
    } else {
    ground(t, cx, cy);
    for (const pid of Object.keys(META.plots)) {
      const [ox, oy] = plotXY(pid);
      if (ox - cx > VW || ox + PW - cx < 0 || oy - cy > VH || oy + PH - cy < 0) continue;
      g.save(); g.translate(ox - cx, oy - cy);
      g.beginPath(); g.rect(-4, -4, PW + 8, PH + 8); g.clip();
      drawPlot(t, pid);
      g.restore();
    }
    traffic(t, cx, cy);
    Farmer.draw(t, cx, cy);
    birdsDraw(t, cx, cy); partsDraw(cx, cy); cloudShadows(t, cx, cy); rain(t, cx, cy); lighting(t, cx, cy); floatersDraw(t, cx, cy); Farmer.overlay(t, cx, cy);
    ambience(t);
    }
    for (let i = anims.length - 1; i >= 0; i--) if (prog(anims[i], t) >= 1) anims.splice(i, 1);
  }
  guideFrame(t);
  requestAnimationFrame(frame);
}
function drawPlot(t, pid) {
  if (!S.farm.land.includes(pid)) { wild(t, pid); return; }
  grass(pid.length * 3 + pid.charCodeAt(0), t);
  const hi = HOUSE_PLOTS.indexOf(pid);
  if (hi >= 0) { g.translate(0, -DY); gelasDraw("gh" + hi, PW, PH + DY, 24, 24, () => drawLot(t, hi)); return; }
  if (pid === "home") { yard(); gelasDraw("home", PW, PH, 64, 20, () => home(t)); return; }
  const pens = Object.keys(PEN_RECT).filter(pen => PEN_RECT[pen][0] === pid);
  if (pens.length) gelasDraw("pen:" + pid, PW, PH, 8, 20, () => pens.forEach(pen => penArea(t, pen)));
}
requestAnimationFrame(frame);

// the canvas fills the screen; each art pixel is a whole number of DEVICE pixels (no shimmer at dpr 1.25, 1.5, 2.625...),
// the scale is the same upright or sideways, and a bigger screen shows more of the farm
function fit() {
  const W = innerWidth, H = innerHeight;
  if (!(W > 0 && H > 0)) return;
  const dpr = Math.max(1, window.devicePixelRatio || 1), Wd = W * dpr, Hd = H * dpr;
  const Sd = Math.min(Wd, Hd), Ld = Math.max(Wd, Hd);
  let kd = scene.startsWith("in:") ? Math.floor(Math.min(Wd / (Interior.W() + 40), Hd / (Interior.H() + 44)))   // a room fills the screen
                                   : Math.floor(Math.min(Sd / 300, Ld / 400));
  kd = Math.max(1, Math.min(8 * Math.ceil(dpr), kd + zoomStep));        // a zoom step is one device pixel per art pixel
  VW = Math.ceil(Wd / kd); VH = Math.ceil(Hd / kd);
  if (cv.width !== VW || cv.height !== VH) { cv.width = VW; cv.height = VH; g.imageSmoothingEnabled = false; }
  cv.style.width = VW * kd / dpr + "px"; cv.style.height = VH * kd / dpr + "px";
  cam.tx = clampX(cam.tx); cam.ty = clampY(cam.ty); cam.x = clampX(cam.x); cam.y = clampY(cam.y);
}
function zoom(d) { zoomStep = Math.max(-3, Math.min(3, zoomStep + d)); const mx = cam.x + VW / 2, my = cam.y + VH / 2; fit(); camAt(mx, my - 20, true); }
addEventListener("resize", fit); if (window.UI) UI.on("layout", fit); fit();

// ---------------------------------------------------------------- looking around and clicking
function toWorld(e) {
  const r = cv.getBoundingClientRect();
  return {x: (e.clientX - r.left) * VW / r.width + Math.round(cam.x), y: (e.clientY - r.top) * VH / r.height + Math.round(cam.y)};
}
function spotAt({x, y}) {
  if (!S || scene !== "farm") return null;
  const pid = Object.keys(META.plots).find(id => { const [ox, oy] = plotXY(id); return x >= ox && x < ox + PW && y >= oy && y < oy + PH; });
  if (!pid) return null;
  const [ox, oy] = plotXY(pid), lx = x - ox, ly = y - oy;
  if (!S.farm.land.includes(pid)) return {type: "land", h: 0, z: pid};
  const i = HOUSE_PLOTS.indexOf(pid);
  if (i >= 0) return ghSpot(i, lx, ly + DY);
  if (pid === "home") {
    if (lx >= 8 && lx < 76 && ly >= 84 && ly < 146) return {type: "market", h: 0};
    if (S.farm.today.merchant && lx >= 120 && lx < 174 && ly >= 108 && ly < 146) return {type: "merchant", h: 0};
    if (S.farm.order && lx < 140 && ly >= 116) return {type: "order", h: 0};
    if (lx >= 138 && lx < 286 && ly < 86) return {type: "farm", h: 0};
    return null;
  }
  for (const [pen, [pl, x0, y0, w, h]] of Object.entries(PEN_RECT))
    if (pl === pid && lx >= x0 && lx < x0 + w && ly >= y0 && ly < y0 + h) return {type: "pen", h: 0, z: pen};
  return null;
}
function ghSpot(i, lx, y) {             // inside a greenhouse plot, in the greenhouse art's coordinates
  if (i >= S.houses.length || animOf("house", i)) return {type: "lot", h: i};
  if (lx >= BED_X0 - 10 && lx <= BED_X1 + 4) {
    const z = BED_Y.findIndex(b => y >= b - 4 && y <= b + 22);
    if (z >= 0) return {type: "bed", h: i, z};
  }
  if (lx >= 2 && lx < 36 && y >= 44 && y < 142) return {type: "feed", h: i};
  if (lx >= 36 && lx < 68 && y >= 88 && y < 118) return {type: "water", h: i};
  if (lx >= 38 && lx < 62 && y >= 108 && y < 148) return {type: "plc", h: i};
  if ((lx >= 70 && lx < 310 && y >= 26 && y < 52) || (lx >= 44 && lx < 74 && y >= 14 && y < 44) ||
      (lx >= 296 && lx < 312 && y >= 52 && y < 125)) return {type: "climate", h: i};
  return null;
}
let drag = null;
const touches = new Map();
cv.addEventListener("pointerdown", e => {
  touches.set(e.pointerId, {x: e.clientX, y: e.clientY});
  const fs = Farmer.stick && Farmer.stick();
  if (fs && e.pointerType === "touch" && touches.size === 1 && e.clientX < innerWidth * 0.42) {   // the left of the screen is the thumb stick
    drag = {stick: fs, x: e.clientX, y: e.clientY, live: false, id: e.pointerId}; try { cv.setPointerCapture(e.pointerId); } catch (err) {} return;
  }
  if (drag && drag.stick) return;                                    // a second finger while walking: leave it be
  drag = {x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, pinch: touches.size === 2 ? null : undefined};
});
cv.addEventListener("pointermove", e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, {x: e.clientX, y: e.clientY});
  hoverSpot = spotAt(toWorld(e));
  if (Interior.decorating()) Interior.hover(toWorld(e));
  cv.style.cursor = hoverSpot ? "pointer" : drag ? "grabbing" : "grab";
  if (!drag) return;
  if (drag.stick) {
    if (e.pointerId !== drag.id) return;
    if (!drag.live && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10) { drag.live = true; drag.stick.begin(drag.x, drag.y); }
    if (drag.live) drag.stick.move(e);
    return;
  }
  if (touches.size === 2) {                                          // two fingers: pinch to zoom
    const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (drag.pinch == null) drag.pinch = d;
    else if (Math.abs(d - drag.pinch) > 60) { zoom(d > drag.pinch ? 1 : -1); drag.pinch = d; }
    drag.moved = true; return;
  }
  const r = cv.getBoundingClientRect(), dx = (e.clientX - drag.x) * VW / r.width, dy = (e.clientY - drag.y) * VH / r.height;
  if (Math.hypot(dx, dy) > 4 && !drag.moved) { drag.moved = true; cv.setPointerCapture(e.pointerId); }
  if (drag.moved) { Farmer.look(); cam.x = cam.tx = clampX(drag.cx - dx); cam.y = cam.ty = clampY(drag.cy - dy); }
});
cv.addEventListener("pointerup", e => {
  touches.delete(e.pointerId);
  if (drag && drag.stick) {
    if (e.pointerId !== drag.id) return;
    if (drag.live) drag.stick.end(); else Farmer.tap(toWorld(e));   // a quick tap, not a push: walk there as before
    drag = null; return;
  }
  if (drag && !drag.moved) Farmer.tap(toWorld(e));            // walk there, and use what was tapped
  if (!touches.size) drag = null;
});
cv.addEventListener("pointercancel", e => { touches.delete(e.pointerId); if (drag && drag.stick && drag.live) drag.stick.end(); drag = null; });
cv.addEventListener("pointerleave", () => { hoverSpot = null; });
cv.addEventListener("wheel", e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * 2 && e.deltaMode === 0 && Math.abs(e.deltaY) >= 50) zoom(e.deltaY < 0 ? 1 : -1);
  else { Farmer.look(); cam.tx = clampX(cam.tx + e.deltaX / 2); cam.ty = clampY(cam.ty + e.deltaY / 2); } }, {passive: false});
cv.addEventListener("keydown", e => {
  if (e.key === "+" || e.key === "=") zoom(1);
  if (e.key === "-") zoom(-1);
});

function plantArmed(h, z) { send({cmd: "plant", house: h, zone: z, crop: armed.crop, variant: armed.variant}); }

// ---------------------------------------------------------------- sound, made with the Web Audio API (no audio files)
const SND = {on: (() => { try { return localStorage.getItem("gh1-sound") !== "off"; } catch { return true; } })(), ctx: null, out: null, amb: null, last: {}};
function audio() {
  if (!SND.ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    SND.ctx = new C(); SND.out = SND.ctx.createGain(); SND.out.gain.value = SND.on ? 0.55 : 0; SND.out.connect(SND.ctx.destination);
  }
  if (SND.ctx.state !== "running" && SND.ctx.state !== "closed") SND.ctx.resume().catch(() => {});   // iOS also has "interrupted"
  if (navigator.audioSession) try { navigator.audioSession.type = SND.on ? "playback" : "ambient"; } catch { /* not settable */ }
  return SND.ctx;
}
addEventListener("pointerdown", () => audio(), {capture: true});
addEventListener("keydown", () => audio(), {capture: true});
document.addEventListener("visibilitychange", () => { if (!document.hidden && SND.ctx) audio(); });   // back from a call or another app
addEventListener("pageshow", () => { if (SND.ctx) audio(); });
let noiseBuf = null;
function noise() {
  if (!noiseBuf) { const c = SND.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = i % 2 ? w : last * 3.5; } noiseBuf = b; }
  return noiseBuf;
}
function tone({f = 440, f2 = null, type = "sine", dur = 0.15, vol = 0.1, at = 0, pan = 0, filter = null, q = 1, vib = 0, trem = 0, attack = 0.01}) {
  const c = SND.ctx; if (!c || !SND.on || c.state !== "running") return;
  const t0 = c.currentTime + at, o = c.createOscillator(), gn = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = o;
  if (filter) { const fl = c.createBiquadFilter(); fl.type = filter[0]; fl.frequency.value = filter[1]; fl.Q.value = q; node.connect(fl); node = fl; }
  if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = vib; lg.gain.value = f * 0.04; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur); }
  if (trem) { const l = c.createOscillator(), lg = c.createGain(), tg = c.createGain(); l.frequency.value = trem; lg.gain.value = 0.5; tg.gain.value = 0.5; l.connect(lg); lg.connect(tg.gain); node.connect(tg); node = tg; l.start(t0); l.stop(t0 + dur); }
  node.connect(gn); if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); gn.connect(p); p.connect(SND.out); } else gn.connect(SND.out);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function hiss({dur = 0.2, vol = 0.1, at = 0, filter = ["bandpass", 1200], q = 1, pan = 0}) {
  const c = SND.ctx; if (!c || !SND.on || c.state !== "running") return;
  const t0 = c.currentTime + at, src = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain();
  src.buffer = noise(); fl.type = filter[0]; fl.frequency.value = filter[1]; fl.Q.value = q;
  gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl); fl.connect(gn);
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; gn.connect(p); p.connect(SND.out); } else gn.connect(SND.out);
  src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
}
const sfx = {
  click: () => tone({f: 900, f2: 620, type: "square", dur: 0.04, vol: 0.05}),
  coin: () => { tone({f: 988, type: "square", dur: 0.07, vol: 0.06}); tone({f: 1319, type: "square", dur: 0.14, vol: 0.06, at: 0.07}); },
  harvest: () => { hiss({dur: 0.12, vol: 0.12, filter: ["bandpass", 1600]}); tone({f: 380, f2: 900, dur: 0.12, vol: 0.12, type: "triangle"}); },
  plant: () => { tone({f: 200, f2: 90, dur: 0.14, vol: 0.18, type: "sine"}); hiss({dur: 0.06, vol: 0.06, filter: ["lowpass", 900]}); },
  honk: () => { for (let k = 0; k < 2; k++) tone({f: 392, f2: 370, type: "square", dur: 0.16, vol: 0.05, at: k * 0.22, filter: ["lowpass", 1200]}); },
  collect: () => { tone({f: 660, f2: 990, dur: 0.1, vol: 0.08, type: "triangle"}); },
  build: () => { for (let k = 0; k < 3; k++) { hiss({dur: 0.05, vol: 0.18, at: k * 0.16, filter: ["highpass", 1800]}); tone({f: 240, f2: 160, dur: 0.06, vol: 0.12, at: k * 0.16, type: "square"}); } },
  fanfare: () => [523, 659, 784, 1047].forEach((f, k) => tone({f, type: "square", dur: k === 3 ? 0.3 : 0.1, vol: 0.06, at: k * 0.09})),
  alarm: () => { for (let k = 0; k < 4; k++) tone({f: k % 2 ? 660 : 880, type: "square", dur: 0.12, vol: 0.05, at: k * 0.14}); },
  thunder: () => hiss({dur: 2.2, vol: 0.45, at: 0.35 + Math.random() * 0.5, filter: ["lowpass", 180], q: 0.5}),
  buzz: () => tone({f: 180, type: "sawtooth", dur: 0.5, vol: 0.04, vib: 30, filter: ["bandpass", 600], q: 3}),
};
const CALLS = {
  cow: pan => tone({f: 140, f2: 105, type: "sawtooth", dur: 1.0, vol: 0.16, pan, filter: ["lowpass", 700], q: 2, vib: 5, attack: 0.15}),
  sheep: pan => tone({f: 390, f2: 340, type: "sawtooth", dur: 0.6, vol: 0.1, pan, filter: ["bandpass", 1300], q: 2, trem: 13, attack: 0.05}),
  hen: pan => { for (let k = 0; k < 3; k++) tone({f: 760 - k * 60, f2: 520, type: "square", dur: 0.06, vol: 0.05, pan, at: k * 0.1, filter: ["bandpass", 1400], q: 3}); },
  pig: pan => { for (let k = 0; k < 2; k++) tone({f: 190, f2: 120, type: "square", dur: 0.16, vol: 0.09, pan, at: k * 0.22, filter: ["bandpass", 700], q: 4}); },
  rooster: pan => { tone({f: 520, f2: 880, type: "sawtooth", dur: 0.35, vol: 0.08, pan, filter: ["bandpass", 1500], q: 3});
                    tone({f: 880, f2: 600, type: "sawtooth", dur: 0.6, vol: 0.08, pan, at: 0.35, filter: ["bandpass", 1500], q: 3, vib: 7}); },
};
function call(kind, pid) {             // an animal on screen makes its sound, panned to where it is
  const now = performance.now();
  if (now - (SND.last[pid + kind] || 0) < 2500) return;
  SND.last[pid + kind] = now;
  const [px, py] = PEN_RECT[pid] ? penCenter(pid) : Village.penCentre(pid), sx = px - cam.x, sy = py - cam.y;
  if (sx < -40 || sx > VW + 40 || sy < -40 || sy > VH + 40) return;
  CALLS[kind] && CALLS[kind]((sx / VW) * 2 - 1);
}
function ambience(t) {                 // rain, wind, birds by day and crickets at night, following the weather and the clock
  const c = SND.ctx; if (!c || c.state !== "running") return;
  if (!SND.amb) {
    const mk = (type, freq) => { const src = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain();
      src.buffer = noise(); src.loop = true; fl.type = type; fl.frequency.value = freq; gn.gain.value = 0; src.connect(fl); fl.connect(gn); gn.connect(SND.out); src.start(); return gn; };
    SND.amb = {rain: mk("lowpass", 1800), wind: mk("lowpass", 380), surf: mk("lowpass", 520)};
  }
  const now = c.currentTime, w = S.weather;
  SND.amb.rain.gain.setTargetAtTime(w.rain ? (w.look === "storm" ? 0.22 : 0.13) : 0, now, 0.8);
  SND.amb.wind.gain.setTargetAtTime(Math.min(0.12, w.wind / 160), now, 1.2);
  const surf = scene === "village" ? Village.surf() : 0;                                   // the sea, louder near the beach and in waves
  SND.amb.surf.gain.setTargetAtTime(surf * (0.05 + 0.04 * Math.sin(t / 1300) ** 2) * (1 + Math.min(1, w.wind / 12)), now, 0.6);
  if (!SND.on) return;
  const dl = daylight();
  if (dl > 0.5 && !w.rain && Math.random() < frameDt / 3) {        // a bird somewhere
    const f = 2400 + Math.random() * 1400, pan = Math.random() * 2 - 1;
    for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) tone({f, f2: f * (1.2 + Math.random() * 0.3), dur: 0.07, vol: 0.025, at: k * 0.11, pan});
  }
  if (dl < 0.2 && !w.rain && Math.random() < frameDt / 1.2) {      // crickets
    const pan = Math.random() * 2 - 1;
    for (let k = 0; k < 3; k++) tone({f: 4300, type: "square", dur: 0.025, vol: 0.012, at: k * 0.05, pan, filter: ["bandpass", 4300], q: 8});
  }
}
function setSound(on) {
  SND.on = on;
  try { localStorage.setItem("gh1-sound", on ? "on" : "off"); } catch { /* private window */ }
  audio(); if (SND.out) SND.out.gain.value = on ? 0.55 : 0;
  $("soundBtn").innerHTML = ico(on ? "sound" : "mute"); $("soundBtn").title = on ? t("Sound on: tap to mute") : t("Sound off: tap to turn on");
}
document.addEventListener("click", e => { if (e.target.closest(".btn, .slot")) sfx.click(); }, true);

// ---------------------------------------------------------------- music: four looping tracks (music/, see music/PROVENANCE.md), fetched after the game starts
// day / night follow the clock; during a story scene the good-mood track plays, or the sad one once a sad line comes up.
const MUS = {vol: (() => { try { const v = localStorage.getItem("gh1-music"); return v === null ? 60 : +v; } catch { return 60; } })(),
             el: {}, gn: {}, bus: null, cur: null, sad: false};
function musicTrack() {
  const story = document.body.classList.contains("staging") || document.body.classList.contains("cine") || !!document.querySelector("#cine:not([hidden])");
  if (story) { if (say.cur && say.cur.scene && (say.cur.m === "sad" || say.cur.m === "crying")) MUS.sad = true; return MUS.sad ? "story_sad" : "story_good"; }
  MUS.sad = false;
  const m = S.clock_min;
  return m >= 18 * 60 + 30 || m < 6 * 60 ? "night" : "day";
}
const MUS_TRACKS = ["day", "night", "story_good", "story_sad"];
function musicBus() {
  const c = SND.ctx; if (!c) return null;
  if (!MUS.bus) {
    MUS.bus = c.createGain(); MUS.bus.gain.value = MUS.vol / 100; MUS.bus.connect(SND.out);
    MUS.ext = new Audio().canPlayType('audio/ogg; codecs="opus"') ? "ogg" : "m4a";   // Safari before 18.4 has no Ogg Opus
  }
  return MUS.bus;
}
function musicEl(k) {
  if (!MUS.el[k]) {
    const c = SND.ctx, a = new Audio(`music/${k}.${MUS.ext}`); a.loop = true; a.preload = "auto";
    const g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(a).connect(g); g.connect(MUS.bus);
    MUS.el[k] = a; MUS.gn[k] = g;
  }
  return MUS.el[k];
}
MUS.unlocked = {};
addEventListener("pointerdown", () => {   // iOS lets an <audio> play later only if it was started inside a tap: start the track wanted now, silent, then stop
  if (!audio() || !musicBus() || !SND.on || !(MUS.vol > 0) || !S || !S.farm) return;   // music off: nothing is downloaded
  const k = musicTrack();
  if (MUS.unlocked[k]) return;
  MUS.unlocked[k] = true;                 // one track per tap, only when it is the one playing: no 5 MB burst on mobile data
  const a = musicEl(k);
  if (k !== MUS.cur && k !== MUS.want) a.play().then(() => { if (MUS.cur !== k && MUS.want !== k) a.pause(); }).catch(() => { MUS.unlocked[k] = false; });
}, {capture: true, passive: true});
function musicTick() {
  const c = SND.ctx; if (!c || c.state !== "running" || !S || !S.farm) return;
  musicBus();
  const want = MUS.vol > 0 && !document.hidden ? musicTrack() : null;   // quiet in a background tab
  if (want === MUS.cur || (want && want === MUS.want)) return;      // playing, or its play() has not answered yet
  if (want) musicEl(want);
  const now = c.currentTime;
  MUS.want = want;
  for (const k in MUS.gn) {
    MUS.gn[k].gain.setTargetAtTime(k === want ? 1 : 0, now, 0.9);              // about a 3 s crossfade
    if (k === want) MUS.el[k].play().then(() => { if (MUS.want === k) MUS.cur = k; })
      .catch(() => { if (MUS.want === k) MUS.want = null; });                   // refused (no tap yet): the next tick tries again
    else { const a = MUS.el[k]; setTimeout(() => { if (MUS.cur !== k && MUS.want !== k) a.pause(); }, 4000); }
  }
  if (!want) MUS.cur = null;
}
function setMusicVol(v) {
  MUS.vol = v;
  try { localStorage.setItem("gh1-music", String(v)); } catch { /* private window */ }
  if (MUS.bus) MUS.bus.gain.setTargetAtTime(v / 100, SND.ctx.currentTime, 0.05);
  const l = $("musicLbl"); if (l) l.textContent = t("Music: {v}%", {v: num(v)});
  musicTick();
}
setInterval(musicTick, 1000);
document.addEventListener("visibilitychange", musicTick);
document.addEventListener("input", e => { if (e.target.id === "musicVol") setMusicVol(+e.target.value); });

// ---------------------------------------------------------------- pixel icons (8x8, drawn here)
const PAL0 = {y: "#ffd94a", o: "#f39c2c", w: "#f1ecd8", g: "#9aa5af", d: "#5d6672", b: "#5aa9e6", r: "#e0574b", n: "#8a5a2b",
             l: "#6cc37a", k: "#1d232a", p: "#c58be0"};
const ICON = {
  sun: ["y..y..y.", ".yyyyy..", ".yoooy..", "yyoooyyy", ".yoooy..", ".yyyyy..", "y..y..y.", "........"],
  cloud: ["........", "..www...", ".wwwwww.", "wwwwwwww", "wwwwwwww", ".gggggg.", "........", "........"],
  rain: ["..ggg...", ".gggggg.", "gggggggg", ".gggggg.", "..b..b..", ".b..b..b", "b..b..b.", "........"],
  storm: ["..ddd...", ".dddddd.", "dddddddd", ".ddyddd.", "...yy...", "..yy....", "...y....", "........"],
  pause: ["........", ".ww..ww.", ".ww..ww.", ".ww..ww.", ".ww..ww.", ".ww..ww.", ".ww..ww.", "........"],
  play: ["..w.....", "..ww....", "..www...", "..wwww..", "..www...", "..ww....", "..w.....", "........"],
  ff: ["........", ".w...w..", ".ww..ww.", ".wwwwwww", ".ww..ww.", ".w...w..", "........", "........"],
  fff: ["........", "w..w..w.", "ww.ww.ww", "wwwwwwww", "ww.ww.ww", "w..w..w.", "........", "........"],
  max: ["....yy..", "...yy...", "..yy....", ".yyyyyy.", "....yy..", "...yy...", "..yy....", ".y......"],
  moon: ["..www...", ".ww.....", "ww......", "ww......", "ww......", ".ww.....", "..www...", "........"],
  basket: ["...r.r..", "..rrrrr.", "nnnnnnnn", ".nwnwnn.", ".nnnnnn.", "..nnnn..", "........", "........"],
  coin: ["..oooo..", ".oyyyyo.", "oyywyyyo", "oywyyyyo", "oyyyyyyo", "oyyyyyyo", ".oyyyyo.", "..oooo.."],
  cup: ["o.yyyy.o", "oyyyyyyo", "o.yyyy.o", "..yyyy..", "...yy...", "...yy...", "..oooo..", "........"],
  lock: ["..gggg..", ".g....g.", ".g....g.", "yyyyyyyy", "yyyoyyyy", "yyyoyyyy", "yyyyyyyy", "........"],
  house: ["...ww...", "..wwww..", ".wwwwww.", "wwwwwwww", ".wbwwbw.", ".wbwwbw.", ".wwwwww.", "........"],
  book: [".nnnnnn.", "nwwwwwwn", "nwkkkwwn", "nwwwwwwn", "nwkkkkwn", "nwwwwwwn", ".nnnnnn.", "........"],
  bag: ["..nn....", ".n..n...", "nnnnnnn.", "nyyyyyn.", "nyonyyn.", "nyyyyyn.", "nnnnnnn.", "........"],
  tea: ["........", "w.www...", ".wnnnw..", ".wllnww.", ".wnnnw.w", ".wnnnww.", "..www...", "........"],
  lamp: ["..yyy...", ".yyyyy..", ".yyyyy..", "..yyy...", "..ggg...", "..ddd...", "........", "........"],
  bees: ["...ww...", "..wwww..", ".kyykyy.", "yykyykyy", ".kyykyy.", "..yyyy..", "........", "........"],
  market: ["rrrrrrrr", "wwwwwwww", "rrrrrrrr", ".g....g.", ".g.ll.g.", ".g.ll.g.", ".gggggg.", "........"],
  wrench: ["......gg", ".....g.g", "....ggg.", "...ggg..", "..ggg...", ".ggg....", "gg......", "g......."],
  multimeter: ["dddddddd", "dwwwwwwd", "dwkkkwwd", "dwwwwwwd", "dddddddd", "drd..dkd", "dddddddd", "........"],
  ladder: ["n....n..", "nnnnnn..", "n....n..", "nnnnnn..", "n....n..", "nnnnnn..", "n....n..", "........"],
  net: ["kgkgkgkg", "gkgkgkgk", "kgkgkgkg", "gkgkgkgk", "kgkgkgkg", "gkgkgkgk", "........", "........"],
  film: ["wwwwwwww", "wbbwbbbw", "wbwbbbbw", "wbbbbbbw", "wbbbbwbw", "wwwwwwww", "........", "........"],
  cool: ["..www...", "...w....", "w..w..w.", "wwwkwww.", "w..w..w.", "...w....", "..www...", "........"],
  robot: ["...r....", "...g....", ".gggggg.", ".gwggwg.", ".gggggg.", ".g.gg.g.", "..g..g..", "........"],
  cold: ["...b....", ".b.b.b..", "..bbb...", "bbbwbbb.", "..bbb...", ".b.b.b..", "...b....", "........"],
  hen: ["........", "....rr..", "...www..", "w..wwwo.", "wwwwww..", ".wwwww..", "..o.o...", "........"],
  egg_i: ["........", "...ww...", "..wwww..", ".wwwwww.", ".wwwwww.", ".wwwwww.", "..wwww..", "........"],
  milk_i: ["..gggg..", "..g..g..", ".wwwwww.", ".wbbbbw.", ".wwwwww.", ".wwwwww.", ".wwwwww.", "........"],
  wool_i: ["........", ".ww.ww..", "wwwwwww.", "wwwwwwww", ".wwwwwww", "wwwwwww.", "..ww.ww.", "........"],
  truffle_i: ["........", "...nn...", "..nnkn..", ".nknnnn.", ".nnnnkn.", "..nnnn..", "........", "........"],
  fish_i: ["........", "......d.", ".ddddddd", "dwdddddd", "dddddddd", ".ddddddd", "......d.", "........"],
  oyster_i: ["........", ".AAAA...", "AAAAAA..", ".BBAAAA.", "..BAAAAA", "..C.BBB.", "..CC....", "........"],
  woodear_i: ["........", "..AAA...", ".AABAA..", "AABBBAA.", "AABBBBA.", ".AABBA..", "..AAA...", "........"],
  straw_i: ["........", "..AA....", ".ABBA.AA", ".ABBAABB", ".ABBAABB", "..CC..CC", "..CC..CC", "........"],
  shiitake_i: ["........", "..AAAA..", ".AABAAA.", "AAAAABAA", "CCCCCCCC", "...DD...", "...DD...", "..DDDD.."],
  lionsmane_i: ["........", "..AAAA..", ".ABAABA.", "AABAABAA", "ABAABAAB", "BABAABAB", ".B.BB.B.", "........"],
  mango_i: ["....l...", "...l....", "..oooo..", ".oooooo.", ".ooyooo.", ".oooooo.", "..oooo..", "........"],
  calendar: ["rrrrrrrr", "wwwwwwww", "wkwkwkww", "wwwwwwww", "wkwkwkww", "wwwwwwww", "wkwkwwww", "wwwwwwww"],
  map: ["llllbbbb", "llllbbbb", "llnnnnbb", "llnwwnll", "bbnwwnll", "bbnnnnll", "bbbbllll", "bbbbllll"],
  cow: ["........", "kw.....w", "wwwwkkww", "wkwwwwkw", "wwwwkwww", ".w.w.w.w", ".k.k.k.k", "........"],
  sheep: ["........", "..wwww..", ".wwwwwwk", "wwwwwwkk", ".wwwwww.", "..k..k..", "..k..k..", "........"],
  gear: ["...ww...", ".w.ww.w.", "..wwww..", "wwwkkwww", "wwwkkwww", "..wwww..", ".w.ww.w.", "...ww..."],
  lumber: ["........", "nnnnnnnn", "nwnnnnwn", "nnnnnnnn", "nnnnnnnn", "nwnnnnwn", "nnnnnnnn", "........"],
  grain: ["..nnnn..", ".nyyyyn.", "nyyoyyyn", "nyyyyoyn", "nyoyyyyn", "nyyyyyyn", ".nnnnnn.", "........"],
  hay: ["........", ".yoyoyo.", "yyyyyyyy", "nnnnnnnn", "yoyoyoyo", "yyyyyyyy", ".nnnnnn.", "........"],
  pellets: ["...gg...", "..gwwg..", ".gwwwwg.", ".gbbbbg.", ".gbobob.", ".gbbbbg.", ".gggggg.", "........"],
  vet_kit: ["..gggg..", ".g....g.", "wwwwwwww", "wwwrrwww", "wwrrrrww", "wwwrrwww", "wwwwwwww", "........"],
  tree: ["...ll...", "..llll..", ".llllll.", "..llll..", ".llllll.", "...nn...", "...nn...", "........"],
  sound: ["...w....", "..ww..w.", "wwww.w..", "wwww..w.", "wwww.w..", "..ww..w.", "...w....", "........"],
  mute: ["...w....", "..ww....", "wwww.r.r", "wwww..r.", "wwww.r.r", "..ww....", "...w....", "........"],
  check: ["........", ".......l", "......ll", "l....ll.", "ll..ll..", ".llll...", "..ll....", "........"],
  pipe_kit: ["........", "gggggg..", "gwwwwg..", "ggggggg.", "....ggg.", "....gwg.", "....gwg.", "....ggg."],
  drippers: ["........", "kkkkkkkk", "kkkkkkkk", ".k..k..k", ".b..b..b", "........", ".b..b..b", "........"],
  fertilizer: ["..n..n..", "..nnnn..", ".wwwwww.", ".wwlwww.", ".wllllw.", ".wwlwww.", ".wwwwww.", "........"],
  acid: ["...dd...", "...dd...", "..wwww..", ".wwwwww.", ".wwooww.", ".wwooww.", ".wwwwww.", "........"],
  cal_kit: ["........", "..gggg..", ".gwwwwg.", "gwwwwrwg", "gwwkrwwg", "gwwkwwwg", ".gggggg.", "........"],
  cable: ["..kkkk..", ".k....k.", "k..kk..k", "k.k..k.k", "k..kk..k", ".k....ko", "..kkkk.o", "........"],
  neem: ["...l....", "..lll.l.", ".lllllll", "..llll..", "...n....", "..wwww..", "..wbbw..", "..wwww.."],
  flowers: ["........", ".r....p.", "ryr..pyp", ".r.o..p.", ".loyo.l.", ".l.o..l.", "lllllll.", "........"],
  scarecrow: ["..yyyy..", ".yyyyyy.", "...ww...", "nrrrrrrn", "...rr...", "...nn...", "...n.n..", "...n...."],
  lanterns: ["nnnnnnnn", ".k....k.", ".o....o.", "oyo..oyo", "oyo..oyo", ".o....o.", "........", "........"],
  flag: [".nrrrr..", ".nrrrrr.", ".nwwww..", ".nwwwww.", ".n......", ".n......", ".n......", "nnn....."],
  dog: ["........", "......n.", ".....nnk", "n.nnnnnn", ".nnnnnn.", ".nnnnn..", ".n.n.n..", "........"],
  windmill: ["w.....w.", ".w...w..", "..wnw...", "..nnn...", "..wnw...", ".w.n.w..", "w..n..w.", "..nnn..."],
  fountain: ["...b....", "..b.b...", ".b.g.b..", "...g....", "gggggggg", "gbbbbbbg", ".gggggg.", "........"],
  ducks: ["........", "....ww..", "...wwko.", "w..www..", "wwwwww..", ".wwwww..", "bbbbbbbb", ".b.b.b.b"],
  bunting: ["kkkkkkkk", "rr.yy.ll", ".r..y..l", "........", "kkkkkkkk", "bb.rr.yy", ".b..r..y", "........"],
  heart: [".rr.rr..", "rrrrrrr.", "rwrrrrr.", "rrrrrrr.", ".rrrrr..", "..rrr...", "...r....", "........"],
  bus: ["........", "oooooooo", "obwbwbwo", "obwbwbwo", "oooooooo", "llllllll", ".kk..kk.", "........"],
  heart0: [".gg.gg..", "gddgddg.", "gdddddg.", "gdddddg.", ".gdddg..", "..gdg...", "...g....", "........"],
  pig: ["........", "........", ".PPPPP..", "PPPPPPkP", "PPPPPPPr", ".PPPPPP.", ".P.P.P..", "........"],
  greenhouse: ["...PP...", "..PbbP..", ".PbbbbP.", "PbPbbPbP", "PbPbbPbP", "PbPbbPbP", "PPPPPPPP", "........"],
  "path:gravel": ["dgddgddg", "gddgdgdd", "ddgddddg", "dgdgdgdd", "ddddgddg", "gdgdddgd", "ddgdgddd", "dgddddgd"],
  "path:brick": ["rrrnrrrn", "nnnnnnnn", "rnrrrnrr", "nnnnnnnn", "rrrnrrrn", "nnnnnnnn", "rnrrrnrr", "nnnnnnnn"],
  "path:planks": ["nnnknnnk", "nnnknnnk", "nnnknnnk", "kkkknnnk", "nnnknnnk", "nnnkkkkk", "nnnknnnk", "nnnknnnk"],
  "path:stone": ["llllllll", "lggglggl", "lggglggl", "llllllll", "ggllgggl", "ggllgggl", "llllllll", "lgglgggl"],
  zoomin: ["..www...", ".w...w..", "w..y..w.", "w.yyy.w.", "w..y..w.", ".w...wn.", "..www.nn", "......nn"],    // More: zoom in / out
  zoomout: ["..www...", ".w...w..", "w.....w.", "w.yyy.w.", "w.....w.", ".w...wn.", "..www.nn", "......nn"],
  info: ["..bbbb..", ".bbwwbb.", "bbbbbbbb", "bbbwwbbb", "bbbwwbbb", "bbbwwbbb", ".bbwwbb.", "..bbbb.."],          // About
  phone: [".gggggg.", ".gbbbbg.", ".gbbbbg.", ".gbbbbg.", ".gbbbbg.", ".gbbbbg.", ".ggwwgg.", ".gggggg."],        // Install app
  rotate: ["..yyy.y.", ".y...yy.", "y...yyy.", "y.......", "y......y", "y......y", ".y....y.", "..yyyy.."],      // play in landscape
};
ICON.globe = ["..bbbb..", ".blbbbb.", "bllbbllb", "bbllblbb", "bbblbbbb", "bblllbbb", ".bbllbb.", "..bbbb.."];   // the language picker (no flags)
ICON.story = ["nnnnnn..", "nwwwwn..", "nwddwn.y", "nwwwwn.y", "nwddwn.y", "nwwwwn.o", "nnnnnn.d", "........"];   // Grandpa's notebook and a pencil
ICON.coat = ["........", "..wwww..", ".wllllw.", "wllyylw.", "wlyyllw.", ".wllllw.", "..wwww..", "........"];      // a coated seed
ICON.sprinkler = ["b.b.b.b.", ".b.b.b..", "..bbb...", "...g....", "...g....", "...g....", "..ggg...", "........"];
ICON.dryer = ["nnnnnnnn", "n.n..n.n", "nrrnorrn", "nnnnnnnn", "n.oo.r.n", "nnnnnnnn", "n......n", "n......n"];   // a rack of beans in the sun
ICON.door_names = ["........", "nnnnnnnn", "nwwwwwwn", "nwkwkkwn", "nwkkwkwn", "nwwwwwwn", "nnnnnnnn", "..d..d.."];  // the GH-1 door plaque
ICON.hombo = ["........", "..gggg..", ".gdgdgg.", ".gggggg.", "gdgggdgg", "gggggggg", "gdggggdg", "........"];  // a promise stone
ICON.lights = ["..y..y..", ".yyyyyy.", "..d..d..", "..d..d..", "..d..d..", "..d..d..", ".ddd.ddd", "........"];
ICON.seedpack = [".nnnnnn.", ".nwwwwn.", ".nwllwn.", ".nwllwn.", ".nwwwwn.", ".nyyyyn.", ".nnnnnn.", "........"];
ICON.letter = ["........", "wwwwwwww", "wdwwwwdw", "wwdwwdww", "wwwddwww", "wwwwwwww", "wwwwwwww", "........"];
Object.assign(ICON, {                    // machines (update 3)
  sprayer: ["........", "gggggggg", ".w.w.w.w", "...gg...", "..gddg..", "..gddg..", "..gggg..", "........"],
  doser: ["........", ".bbbb...", ".bwwb.gg", ".bbbbgg.", ".bbbb...", ".bbbb...", ".gggg...", "........"],
  seeder: ["........", "..yyyy..", "..yooy..", "...yy...", "gggggggg", "g.d.d.dg", "gggggggg", ".k....k."],
  feeder: ["..nnnn..", "..nyyn..", "..nyyn..", "...nn...", "nnnnnnnn", "nyyyyyyn", "nnnnnnnn", "........"],
  collector: ["........", "......ww", "kkkkkkww", "wkwkwkkk", "kkkkkkkk", "g......g", "g......g", "........"],
  scraper: ["......n.", ".....n..", "....n...", "...n....", "ggggg...", "gggggd..", "..d.ddd.", "........"],
  picker: ["........", "nnnnnnnn", "n.ww.wwn", "nnnnnnnn", "n.ww..wn", "nnnnnnnn", ".k....k.", "........"],
  truck: ["........", "....rrr.", "....rwwr", "nnnnrrrr", "nyynrrrr", "rrrrrrrr", ".kk..kk.", "........"],
  jetty: ["........", "bbbbbbbb", "bnnnnnnb", "bbn..nbb", "bbn..nbb", "bbnnnnbb", "bbbbbbbb", "........"],   // update 4
  hut: ["...rr...", "..rrrr..", ".rrrrrr.", "rrrrrrrr", ".nnnnnn.", ".nwwnkn.", ".nwwnkn.", "bbbbbbbb"],
  goat: ["........", "k......k", ".k....k.", "..wwww..", ".wkwwkw.", "..wwww..", "...nn...", "........"],
  bike: ["........", "....kk..", ".....k..", "..rrrr..", ".k.r..k.", "kwk..kwk", ".k....k.", "........"],   // update 5
  car: ["........", "..bbbb..", ".bwwwwb.", "bbbbbbbb", "bybbbbyb", "bbbbbbbb", ".kk..kk.", "........"],
});
const ICON_PAL = {};                     // per-icon extra colours, e.g. the greenhouse paint swatches
Object.assign(ICON_PAL, {oyster_i: {A: "#ece6d4", B: "#b8ae98", C: "#d8d0bc"}, woodear_i: {A: "#7a4a32", B: "#4a2a1c"},
  straw_i: {A: "#8a7a68", B: "#5e5040", C: "#ece4d4"}, shiitake_i: {A: "#9a5a32", B: "#e8c8a0", C: "#5a3020", D: "#f1ecd8"},
  lionsmane_i: {A: "#f6f2e8", B: "#d4ccb6"}});
ICON_PAL.pig = {P: "#f2a7b4"};
for (const [k, c] of Object.entries(PAINT)) { ICON["paint:" + k] = ICON.greenhouse; ICON_PAL["paint:" + k] = {P: c}; }
function iconURL(name) {                // 8x8 art scaled to 16x16 with Scale2x, then shaded and outlined for a 16-bit look
  const PAL = {...PAL0, ...(ICON_PAL[name] || {})};
  const px = (i, j) => (i < 0 || j < 0 || i > 7 || j > 7) ? "." : ICON[name][j][i];
  const big = Array.from({length: 16}, () => Array(16).fill("."));
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const E = px(i, j), A = px(i, j - 1), B = px(i + 1, j), C = px(i - 1, j), D = px(i, j + 1);
    const e = C === A && C !== D && A !== B, f = A === B && A !== C && B !== D, g2 = D === C && D !== B && C !== A, h = B === D && B !== A && D !== C;
    big[2 * j][2 * i] = e ? A : E; big[2 * j][2 * i + 1] = f ? B : E; big[2 * j + 1][2 * i] = g2 ? C : E; big[2 * j + 1][2 * i + 1] = h ? B : E;
  }
  const c = document.createElement("canvas"); c.width = c.height = 16;
  const x = c.getContext("2d"), on = (i, j) => i >= 0 && j >= 0 && i < 16 && j < 16 && PAL[big[j][i]];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const ch = big[j][i];
    if (PAL[ch]) {
      let col = PAL[ch];
      if (!on(i, j - 1) || !on(i - 1, j)) col = mix(col, "#ffffff", 0.22);        // lit from the top left
      else if (!on(i, j + 1) || !on(i + 1, j)) col = mix(col, "#000000", 0.28);   // shade at the bottom right
      x.fillStyle = col; x.fillRect(i, j, 1, 1);
    } else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) { x.fillStyle = "#141626d8"; x.fillRect(i, j, 1, 1); }
  }
  return c.toDataURL();
}
const ICO = {};
const icoSrc = name => ICO[name] || (ICO[name] = iconURL(ICON[name] ? name : "story"));   // an icon not drawn yet: never a broken window
const ico = name => `<img src="${icoSrc(name)}" alt="">`;

function drawInto(canvas, fn) {     // reuse the farm sprites on a small canvas
  const old = g; g = canvas.getContext("2d"); g.imageSmoothingEnabled = false; fn(); g = old;
}
function cropIcon(canvas, crop) {
  drawInto(canvas, () => { R(0, 0, 16, 16, "#5b3b26"); plantSprite(8, 8, {crop, maturity: 100, health: 100, stage: "ripe"}, 3); });
}
function drawLogo() {     // the game's mark is the GelasTinta farmer, img/logo.png (also the app icons)
}

// ---------------------------------------------------------------- the farmer guide (GelasTinta character pack)
const FARMER = {};
const outfit = () => (S && S.farm.style.outfit) || "farmer";
const SHEETS = ["farmer", "mechanic", "pajama"];          // the guide portraits drawn so far; other outfits keep the farmer's
const farmerSheet = n => { const k = (SHEETS.includes(outfit()) ? outfit() : "farmer") + "/" + n; return FARMER[k] || (FARMER[k] = Object.assign(new Image(), {src: `img/${k}.png`})); };
const fctx = $("farmer").getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const say = {queue: [], cur: null, t0: 0, shown: -1};
let mood = "wave_hat";
// who is talking in the guide box: a neighbour (their id), or someone of their family / a kid by face
const FAMILY = {yasokhi: ["ina_yasokhi", "rozi", "lina"], dodo: ["dodo_kid"], zebua: ["ita"]};   // who lives with whom in the village
function family(id) {                  // the rest of a household, as little portraits
  const fam = (FAMILY[id] || []).filter(o => Portrait.has(o));
  return fam.length ? `<div class="fam">${fam.map(o => `<figure><img src="${Portrait.url(o)}" alt="">${esc(FACE_NAME[o])}</figure>`).join("")}</div>` : "";
}
const FACE_NAME = {yasokhi: "Ama Yasokhi", ina_yasokhi: "Ina Yasokhi", ita: "Ita", rozi: "Rozi", lina: "Lina", dodo_kid: t("Little Dodo"), aminah: "Nenek Aminah", ahmad: "Papa"};
const KID_SAYS = {                    // the people without a story of their own: a few lines each, a new one every time you say hi
  rozi: [t("I'm going to drive a tractor when I'm ten. I practise on the goat."), t("Did you know chillies are hotter when it's dry? Bu Sari told me."), t("Race you to the bridge! ...Tomorrow."),
         t("Bu Guru Ernita says a robot can't climb a coconut tree. I said give it time."), t("I found a beetle as big as my thumb. I named it Pak Halawa. Don't tell him.")],
  lina: [t("Look at my kite! It's a hornbill. Mostly."), t("Bapak says the wind comes from the sea in the afternoon. That's when kites go highest!"), t("Can I paint a kite with your farm on it?"),
         t("Rozi lost his sandal in the river. Again. The river has three of them now."), t("When I grow up I'm going to be a doctor like dr. Rina. Or a kite.")],
  dodo_kid: [t("Bapak caught a fish THIS big. Well... this big."), t("The boats go out before the sun. I'm allowed when I'm bigger."), t("Do greenhouses have fish? They should."),
             t("Pak Imam taught me a knot that never slips. I tied my shoes with it. Now I can't get them off."), t("I counted the boats in the harbour. Twelve. Then one left. Eleven!")],
  ina_yasokhi: [t("Sit, sit. There's ginger tea, and if you're too thin there's rice."), t("My husband tells the stories. I'm the one who remembers how they really went."),
                t("Cook the kangkung with garlic, fast and hot, and never walk away from the wok."), t("Those two grandchildren eat like buffalo and sleep like stones. Bless them."),
                t("Your grandmother and I sewed our wedding sarongs together. Hers was straighter.")],
  ita: [t("The calf follows me everywhere. Bapak says I'm her mother now."), t("Milking at five, feeding at six, then school. Cows don't know about weekends."),
        t("Talk to the cows while you work. They give more milk when they're not bored."), t("I want to study animals in Medan one day. dr. Rina says she'll write me a letter."),
        t("Bapak sings to the goats. Off key. They don't seem to mind.")],
};
const kidAsked = {};
// things to ask a neighbour about when you're with them: three topics, three answers each; asking again gets the next one
const TOPICS = {
  sari: {
    you: [t("My mother planted these same paddies. I still hum her planting song, badly."), t("Up at five, water in by six, gossip by seven. That's a rice farmer's morning."), t("One day I'll have a tractor. Not like Pak Jeremi's. A sensible one.")],
    news: [t("Pak Darto's bees got into Ina Mawar's sugar sacks. She's still chasing them."), t("The bus was late again. Pak Halawa says a buffalo had right of way."), t("Ama Faogöli says three of the young ones will carry their stones at Hari Ulayang. I'm watching, not carrying.")],
    tip: [t("Kangkung grows fast and forgives a lot. Good for your first beds."), t("Watch the seasons: crops in their season grow faster. The calendar shows which."), t("Birds love ripe beds. A scarecrow from the market keeps them off.")]},
  darto: {
    you: [t("Bees are honest. They work hard, they don't gossip, and they tell you when you're wrong."), t("My mangoes and my bees help each other. I just carry the jars."), t("I wear the peci to the hives. The bees respect a well-dressed man.")],
    news: [t("Kak Yuni rewired my honey shed. Now the lights hum louder than the bees."), t("Someone left the paddy gate open; Bu Sari's ducks went on a tour."), t("Koh Hendra wants to sell my honey in the city. In tiny jars. With ribbons.")],
    tip: [t("Flowers near the farm feed the bees, and bees help your fruit set. Everyone wins."), t("Don't pick in the midday heat. The plants are tired, and so are you."), t("Too hot inside? Lower the cooling set point on the climate panel before the crops wilt.")]},
  yuni: {
    you: [t("I wired my first lamp at twelve. The whole street went dark. Then it came back brighter."), t("Half the village calls me when the lights flicker. The other half calls me when they don't."), t("The hard hat stays on. Lesson learned from a falling coconut.")],
    news: [t("The street lamps by the terminal are new. I picked the warm bulbs; it's cosier."), t("Pak Halawa's bus radio only plays one station now. He says it's the best one."), t("Molaö is getting a proper fuse box. You're welcome, Molaö.")],
    tip: [t("If a pump stops, check the panel before you blame the pipe. The PLC tells you what it saw."), t("An alarm is a friend shouting early. Read it, don't just silence it."), t("Solar power is free after you buy it. Then it's just sunshine and maths.")]},
  faogoli: {
    you: [t("As Sotali, I hold the cord more than I speak. That is the trick of being wise."), t("I carried my stone up the Löwatö in 1966. My knees still remember it."), t("My father's father kept the old stories. Now I keep them, and now you hear them.")],
    news: [t("The village meeting decided the market moves nowhere. It was a short meeting."), t("Ama Dodo's boy wants to be a captain. A captain of what, we will see."), t("The young ones want a football field. The elders want shade. We'll plant trees round it.")],
    tip: [t("A farm is like a village: look after it a little every day, not a lot once."), t("Rain in the wet season saves water. Dry season, watch the tanks."), t("Friends help in ways money doesn't. Visit people, bring presents, keep promises.")]},
  yasokhi: {
    you: [t("Fifty years in this cottage. The river has moved more than we have."), t("Ina cooks, I taste. It is a fair division of labour, I think."), t("Rozi and Lina keep us young. And tired. Mostly tired.")],
    news: [t("Lina's kite reached the clouds yesterday. Well, the coconut trees."), t("Ina made ginger tea for the whole street when it rained. Nobody caught a cold."), t("Rozi wants to drive Pak Jeremi's tractor. Pak Jeremi said yes. I said no.")],
    tip: [t("Old wisdom: compost everything. Yesterday's peel is tomorrow's tomato."), t("Animals need feed, a clean pen and a vet when they're sick. Like grandchildren."), t("Plant something that likes the season. Don't argue with the weather; you'll lose.")]},
  dodo: {
    you: [t("The sea pays, but only on its own days. A fisherman learns patience or goes hungry."), t("My boat is older than me and in better shape."), t("Little Dodo says he'll be a captain. I say first be a good deckhand.")],
    news: [t("The catfish are biting near the river mouth. Don't tell anyone. Except you."), t("There's a new sail out on the water: yellow. Very fancy, very slow."), t("The harbour lamp blinked all night. Kak Yuni is coming tomorrow.")],
    tip: [t("Fish from the harbour sell well when the buyer wants protein. Keep an eye on orders."), t("A storm closes the vents and keeps the boats home. Don't fight it; wait it out."), t("Early is everything: boats out before the sun, crops watered before the heat.")]},
  zebua: {
    you: [t("Pigs, cows, hens and Ita. Only one of them does the milking without complaining."), t("My father ranched here, and his father. The cows think they own it."), t("We rise with the rooster. Some days I'd like to have words with that rooster.")],
    news: [t("A monitor lizard has been sniffing round the coops. Keep your hens shut in."), t("Ita won the village milk-carrying race. Didn't spill a drop."), t("The new calf is called Jeremi. Pak Jeremi was very moved.")],
    tip: [t("A guard dog keeps lizards off the coop. Worth every coin."), t("Clean pens mean healthy animals. Dirty pens mean vet bills."), t("Animals don't like the heat. Shade and water, or they'll make half as much.")]},
  hendra: {
    you: [t("I came from the city with one cart. Now I have two carts and a shop. Expansion!"), t("Buy low, sell high, smile always. That's the whole secret. Free advice."), t("I keep a ledger for everything. Even this conversation. Zero cost, good value.")],
    news: [t("Chilli prices are up in the city. Very interesting. Very, very interesting."), t("Ina Mawar and I are friendly rivals. She's friendlier, I'm more rival."), t("A travelling merchant came through. Overpriced. I'd never.")],
    tip: [t("Watch the prices: the arrows at the top tell you what's up and what's down."), t("Don't sell everything at once when prices are low. Patience pays."), t("Fill a buyer's order and they pay a bonus. Bonuses are the best kind of money.")]},
  mawar: {
    you: [t("I've sold at Pasar Molaö since I was this tall. I knew every price before I knew my letters."), t("My scarf is red so customers can find me. And so I can find them."), t("The best part of the market is the talking. The selling is a bonus.")],
    news: [t("Bu Sari's rice is the best this year. Don't tell the others I said so."), t("Koh Hendra lowered his prices. I lowered mine more. He smiled. I smiled more."), t("Ama Faogöli's grandson is sweet on somebody. I'm not saying who. I know who.")],
    tip: [t("People buy with their eyes first. Fresh greens sell faster than tired ones."), t("Variety brings customers. Don't grow only one thing."), t("Harvest when it's ripe. A day late and the price drops, or the birds come.")]},
  jeremy: {
    you: [t("I used to talk on the radio. Now I talk to vegetables. They argue less."), t("Si Gajah is the most sensible purchase I've ever made. Please don't check."), t("I came for a quiet life. Then I bought the loudest tractor in the hemisphere.")],
    news: [t("The tractor did a wheelie. Tractors are not meant to do wheelies. I'm thrilled."), t("The Zebuas named a calf after me. Finest honour of my career."), t("I tried to plant potatoes. In the wrong season. The potatoes have opinions.")],
    tip: [t("Speed is fine on a road. On a farm, the crops set the pace. Learn that before I did."), t("Upgrades are lovely, but buy the one that fixes your biggest problem first."), t("If the engine sounds wrong, it is wrong. Same with pumps. Diagnose before you fix.")]},
  halawa: {
    you: [t("Thirty years driving this route. I know every pothole by name."), t("The cap was my father's. He drove the boats; I drive the bus."), t("My passengers are my village. Some days they're also my choir.")],
    news: [t("Terminal Molaö got a fresh coat of paint. The bus is jealous."), t("Someone brought a goat on the bus. It paid the fare. In goat."), t("The north road is smoother now. Fanuwö folk can sleep on the way.")],
    tip: [t("The bus saves your legs: ride it between Molaö, Talewu and Fanuwö for a few coins."), t("Busy morning? Plan your route. Market first, then visits, then home before dark."), t("Night falls fast. The moon button skips to morning if you're done for the day.")]},
};
const TOPIC_NAME = {you: [t("About you"), "happy"], news: [t("Village news"), "laugh"], tip: [t("Farm advice"), "thinking"]};
const topicAsked = {};
let topicNow = null;                    // the last answer, shown in their window: {id, text, mood}
// ---------------------------------------------------------------- the story: Grandpa's notebook, the villagers' own stories
function playScene(lines) {             // every line in order in the speech box; tap to go on
  if (!lines || !lines.length) return;
  const items = lines.map(([who, m, text]) => ({text, m, scene: true, who: who === "me" ? null : {id: who, face: who, name: FACE_NAME[who] || npcName(who)}}));
  say.queue = items.concat(keptChoices(), say.queue.filter(n => !n.scene));
  nextLine(); $("guide").classList.remove("min"); $("sayHide").textContent = t("Hide");
  if (pop && BIG[pop.type]) closePop();
}
function keptChoices() {                // a question still waiting for its answer (current or queued): it survives a new scene
  return [say.cur, ...say.queue].filter(n => n && n.choices).filter((n, i, a) => a.findIndex(x => x.choices.id === n.choices.id) === i);
}
const keepName = k => META.story.keeps[k][0];
function needText(n) {
  const a = n.a, P = k => PRODUCT[k];
  return {level: () => t("Reach level {n}", {n: num(a[0])}), harvests: () => t("Harvest {n} times", {n: num(a[0])}), beds: () => t("Open {n} beds in GH-1", {n: num(a[0])}),
    houses: () => t("Run {n} greenhouses", {n: num(a[0])}), pens: () => t("Keep {n} kinds of animals", {n: num(a[0])}), upgrade: () => t("Install {upgrade}", {upgrade: upTitle(a[0]).toLowerCase()}),
    land: () => t("Buy the {plot}", {plot: META.plots[a[0]].title.toLowerCase()}), pen: () => t("Build the {pen}", {pen: META.pens[a[0]].title.toLowerCase()}),
    crop: () => t("Harvest {crop}", {crop: cropName(a[0]).toLowerCase()}), keep: () => keepName(a[0]),
    hearts: () => tn("{n} heart with {name}", "{n} hearts with {name}", a[1], {n: num(a[1]), name: npcName(a[0])}),
    friends: () => t("{n} people at {hearts} hearts", {n: num(a[0]), hearts: num(a[1])}), give: () => t("Bring {n} {unit} of {product}", {n: num(a[1]), unit: P(a[0])[1], product: P(a[0])[0].toLowerCase()}),
    parts: () => t("Bring {n} × {part}", {n: num(a[1]), part: nameOf(a[0]).toLowerCase()}), pay: () => t("Pay {n} coins", {n: num(a[0])}), soon: () => t("Opens in a coming update"),
    vehicle: () => t("Buy the {vehicle}", {vehicle: META.vehicles[a[0]].title.toLowerCase()}), handsoff: () => t("Every area of the farm runs by itself"),
    projects: () => t("Fund {n} stages of village projects", {n: num(a[0])}), project: () => t("{project}: all {n} stages funded", {project: projTitle(a[0]), n: num(a[1])}),
    flag: () => META.story.flag_label[a[0]] || t("Something still to happen"), chose: () => META.story.choice_label[a[0]] || t("Decide"),
    fund: () => t("{fund} ({n} coins)", {fund: META.story.funds[a[0]].title, n: num((S.farm.story.fund_cost || {})[a[0]] || 0)}),
    chapter: () => t("Finish page {n} of the notebook", {n: num(a[0])}), venture: () => t("Build {venture}", {venture: META.ventures[a[0]].title.toLowerCase()}),
    beat: () => "", ended: () => t("After the drive to Toyawa")}[n.k]();
}
// the plot's lines and steps as they read now (progress.Farm._has / _lines / _step, mirrored): a 4th element is a condition
function hasF(c) {
  const neg = c[0] === "!", k = neg ? c.slice(1) : c;
  const ok = k.startsWith("pen:") ? !!(S.farm.ranch && S.farm.ranch[k.slice(4)]) : S.farm.talk.flags.includes(k);
  return ok !== neg;
}
const linesOf = ls => (ls || []).filter(l => l.length < 4 || hasF(l[3])).map(l => l.slice(0, 3));
function stepOf(who, k) {                // step k of their story, with its "if" for your flags, "early" and "post" resolved
  const steps = META.story.chains[who];
  if (!steps || k >= steps.length) return null;
  const st = {...steps[k]}, ifs = st.if || {};
  delete st.if;
  st.cond = Object.keys(ifs).length > 0 || st.scene.some(l => l.length > 3);
  for (const [fl, over] of Object.entries(ifs)) if (hasF(fl)) { Object.assign(st, over); break; }
  const post = st.post;
  st.post = post && typeof post === "object" ? ((Object.entries(post).find(([fl]) => hasF(fl)) || [])[1] || null) : post || null;
  if (!st.post && (S.farm.story.away || []).includes(who)) {   // gone before this was told face to face: it comes with his next letter
    for (let j = k + 1; j < steps.length && !st.post; j++) st.post = stepOf(who, j).post;
    if (st.post) st.scene = [];
  }
  if (st.early && hasF(st.early)) st.hearts -= 1;
  st.cond = st.cond || st.scene.some(l => l.length > 3);
  st.scene = linesOf(st.scene);
  return st;
}
const projTitle = id => META.projects.find(p => p.id === id).title;
const needsList2 = needs => (needs = needs.filter(n => n.k !== "beat")).length ? `<ul class="needs">${needs.map(n => `<li class="${n.have >= n.need ? "ok" : ""}">${n.have >= n.need ? "✔" : "○"} ${esc(needText(n))}${
  n.need > 1 && n.k !== "pay" && n.k !== "level" ? ` <span class="small">${num(Math.min(n.have, n.need))} / ${num(n.need)}</span>` : ""}</li>`).join("")}</ul>` : "";
const ready = needs => needs.every(n => n.have >= n.need);
function rewardText(r) {
  return r.map(([k, a, b]) => k === "coins" ? t("{n} coins", {n: num(a)}) : k === "xp" ? t("{n} xp", {n: num(a)}) : k === "item" ? t("{n} × {item}", {n: num(b), item: META.items.find(i => i.id === a).title.toLowerCase()}) :
    k === "part" ? t("{n} × {item}", {n: num(b), item: nameOf(a).toLowerCase()}) : k === "produce" ? t("{n} {unit} of {product}", {n: num(b), unit: PRODUCT[a][1], product: PRODUCT[a][0].toLowerCase()}) :
    k === "keep" ? `“${keepName(a)}”` : k === "letter" ? t("a letter from {name}", {name: (META.story.letters[a] || [])[2] || "Nenek"}) :
    k === "seeds" ? tn("{n} packet of {crop} seed", "{n} packets of {crop} seed", b, {n: num(b), crop: cropName(a).toLowerCase()})
    : k === "cosmetic" ? META.cosmetics.find(c => c.id === a).title.toLowerCase() : "").filter(Boolean).join(", ");
}
let storyBegun = false, stab = "notebook", storyFresh = null;   // storyFresh: people whose story was new when the Story window opened
function playEnding(done) {             // the last page: the drive to Toyawa airport, as a film like the intro (lines, pictures and card as the farm resolved them)
  const e = S.farm.story.ending;
  if (!e) { if (done) done(); return; }
  Cinema.film(e.lines, e.panels, done, e.card);
}
const faceOk = w => w && w !== "me" && Portrait.has(w) ? w : null;
const byPost = (who, i) => (S.farm.story.posted || []).includes(`${who}:${i}`)      // a step told by letter: no scene to replay
  || ("post" in ((META.story.chains[who] || [])[i] || {}) && !!(stepOf(who, i) || {}).post);
function storyMoment(who, i, lines) {   // a title card over a painted place, then the scene in the speech box between letterbox bars
  const M = META.story, sy = S.farm.story, ch = who === "ch", st = ch ? M.chapters[i] : stepOf(who, i);
  if (!st || (!ch && byPost(who, i))) return;
  if (ch && st.choose) return playEnding();
  const cond = ch ? st.scene.some(l => l.length > 3) : st.cond;   // Stage.auto reads the raw lines: a scene with conditions plays letterboxed
  lines = lines || (ch ? (sy.scenes || {})[i] : i === sy.chains[who].done - 1 && (sy.steps || {})[who]) || (ch ? linesOf(st.scene) : st.scene);
  const speaker = (lines.find(([w]) => w !== "me") || [ch ? null : who])[0];
  Cinema.moment({where: ch ? "farm" : "village", lines, who: faceOk(speaker),
    kick: ch ? t("GRANDPA'S NOTEBOOK · PAGE {n} OF {total}", {n: num(i + 1), total: num(M.chapters.length)}) : t("{name} · PART {n} OF {total}", {name: npcName(who).toUpperCase(), n: num(i + 1), total: num(M.chains[who].length)}),
    big: st.title.toUpperCase(), sub: ch ? `“${st.page}”` : "", stage: cond ? null : window.Stage && Stage.auto(who, i)});   // acted out on a stage (stage.js)
}
function storyBeat(b) {                 // a plot beat between the pages (an event, or META.story.beats[id] replayed); a choice follows it
  const lines = b.lines || [];
  Cinema.moment({where: b.where || "farm", lines, who: faceOk((lines.find(([w]) => w !== "me") || [])[0]),
    kick: t("GRANDPA'S NOTEBOOK"), big: (b.title || "").toUpperCase(), phone: b.phone, night: b.night, rain: b.rain, stage: null,
    then: b.choice ? () => { if (S.farm.story.choice === b.choice) storyChoice(b.choice); } : null});   // answered meanwhile (Decide): don't ask again
}
function storyChoiceNode(id) {          // a story decision as a line in the speech box with its answers under it (talk.js answers it)
  const c = META.story.choices[id], p = c.prompt;
  return {text: p ? p[2] : "…", m: p ? p[1] : "thinking", scene: true,
    who: p && p[0] !== "me" ? {id: p[0], face: p[0], name: FACE_NAME[p[0]] || npcName(p[0])} : null,
    choices: {story: true, id, opts: c.options.map(o => [o.label, o.line, o.after, o.sets])}};
}
function reaskChoice(n = 0) {            // a decision left open when the page was closed: asked again once the game is quiet
  const c = S && S.farm.story.choice;
  if (!c) return;
  if ((window.Stage && Stage.busy()) || Cinema.busy() || document.body.classList.contains("cine")) { if (n < 120) setTimeout(() => reaskChoice(n + 1), 1000); return; }
  storyChoice(c);
}
function storyChoice(id) {
  if (!META.story.choices[id]) return;
  if (say.cur && say.cur.choices && say.cur.choices.id === id) {   // already the line in the box (perhaps hidden): just show it
    $("guide").classList.remove("min"); $("sayHide").textContent = t("Hide"); Talk.show(say.cur);
    if (pop && BIG[pop.type]) closePop();
    return;
  }
  say.queue = say.queue.filter(n => !(n.choices && n.choices.id === id));
  say.queue.unshift(storyChoiceNode(id));
  nextLine(); $("guide").classList.remove("min"); $("sayHide").textContent = t("Hide");
  if (pop && BIG[pop.type]) closePop();
}
function storyStart(s) {                // the opening scene, once per farm: a new farmer, or one who finds the notebook now
  if (storyBegun || s.farm.story.keeps.includes("notebook")) return;
  storyBegun = true;
  const isNew = tut === 0 && !s.farm.harvests, M = META.story;
  setTimeout(() => Cinema.intro(isNew ? M.intro : M.intro_old, isNew, () => { toast(M.intro_toast); if (tut === 0) startTour(); },
    isNew ? M.intro_panels : undefined), 900);   // after the loading screen fades
  send({cmd: "story", action: "begin"});
}
function topicsOf(id) {                 // {key: [label, mood, lines]}
  const P = META.talk && META.talk.pools[id];
  if (P && P.topics) return P.topics;
  return TOPICS[id] ? Object.fromEntries(Object.entries(TOPICS[id]).map(([k, ls]) => [k, [TOPIC_NAME[k][0], TOPIC_NAME[k][1], ls]])) : null;
}
function askTopic(id, k) {
  const tp = (topicsOf(id) || {})[k], list = tp && tp[2];
  if (!list) return;
  const n = topicAsked[id + k] = (topicAsked[id + k] || 0) + 1;
  topicNow = {id, text: list[(S.farm.calendar.doy + n - 1) % list.length], mood: tp[1], day: S.farm.calendar.doy};
  renderPop();
}
function npcSays(id, face) {          // what someone says when you walk up and talk to them
  const f = S.farm, T = NB_TALK[id];
  const own = KID_SAYS[face], n = own ? kidAsked[face] = (kidAsked[face] || 0) + 1 : 0, mine = own && own[(f.calendar.doy + n) % own.length];
  if (own && face !== "ina_yasokhi" && face !== "ita") return Talk.line(id, face) || mine;   // the kids only ever say their own thing
  if (!T) return mine || t("Hello!");
  const fv = f.favour, hv = f.hearts[id] || 0, tier = hv >= 6 ? 2 : hv >= 2 ? 1 : 0;
  const tale = S.farm.story.chains[id], st = tale && tale.open && stepOf(id, tale.done);
  if (st && storyAsked[id] !== f.calendar.day) { storyAsked[id] = f.calendar.day; if (window.Notify) Notify.seen("open:" + id + ":"); return lastSaid[id] = st.ask; }   // their request once a day; then they just talk
  const P = (META.talk && META.talk.pools[id]) || {};
  if (fv && fv.who === id && fv.got < fv.n)
    return lastSaid[id] = (P.ask || T.ask).replace("{what}", fv.crop ? t("{n} kg of {crop}", {n: num(fv.n), crop: cropName(fv.crop).toLowerCase()}) : t("{n} {unit} of {product}", {n: num(fv.n), unit: PRODUCT[fv.product][1], product: PRODUCT[fv.product][0].toLowerCase()})).replace("{day}", fv.due + 1);
  if (own) return Talk.line(id, face) || mine;                                  // the grown-ups pass on the household's asks, then chat for themselves
  return lastSaid[id] = Talk.line(id) || `${T.greet[tier]} ${T.chat[(f.calendar.doy + hv) % T.chat.length]}`;
}
const storyAsked = {}, lastSaid = {};   // whose request you've heard today; the last thing each one said (their window shows it)
function say2(id, line, m = "happy", face) {                       // a neighbour speaks in the guide box; it closes when you walk away
  const P = Farmer.pos();
  guide(line, m, true, {id, face: face || id, name: FACE_NAME[face] || npcName(id), at: {scene, x: P.x, y: P.y}});
}
// done: optional check that is true once the problem is sorted; the line then closes by itself (and a queued one is dropped)
function guide(textLine, m = "happy", urgent = false, who = null, done = null, act = null) {   // act: {label, run}, a button on the line
  if (!textLine) return;                // a missing line must never stop the frame loop
  if (urgent) { if (say.cur && (say.cur.scene || (say.cur.choices && say.cur.choices.story))) { say.queue.unshift(say.cur); }   // a scene line or a choice waits behind the urgent line
    say.queue.unshift({text: textLine, m, who, done, act}); nextLine(); $("guide").classList.remove("min"); $("sayHide").textContent = t("Hide"); return; }
  while (say.queue.filter(n => !n.scene).length > 3) say.queue.splice(say.queue.findIndex(n => !n.scene), 1);   // tips go stale; keep the newest (a story scene stays whole)
  say.queue.push({text: textLine, m, who, done, act});
  if (!say.cur) nextLine();
  else $("sayNext").hidden = false;
}
function nextLine() {
  const n = say.queue.shift();
  if (n) { say.cur = n; mood = n.m; say.t0 = performance.now(); say.shown = -1;
    $("guide").querySelector(".who").textContent = n.who ? n.who.name.toUpperCase() : t("FARMER");
    $("guide").classList.toggle("npc", !!n.who);
    $("sayMore").hidden = !(n.who && META.neighbours.some(x => x.id === n.who.id));
    const sa = $("sayAct"); if (sa) { sa.hidden = !n.act; if (n.act) sa.textContent = n.act.label; } }
  $("sayNext").hidden = !say.queue.length;
  taleBtn();
  if (typeof Talk !== "undefined") Talk.show(say.cur);
}
function stale(n) {                    // a line nobody needs any more: its problem is solved, or its speaker is out of earshot
  try { if (n.done && n.done()) return true; } catch { return true; }
  const a = n.who && n.who.at;
  if (!a) return false;
  const P = Farmer.pos();
  return scene !== a.scene || Math.hypot(P.x - a.x, P.y - a.y) > 110;
}
function guideFrame(t) {
  if (say.queue.some(stale)) { say.queue = say.queue.filter(n => !stale(n)); $("sayNext").hidden = !say.queue.length; }
  if (say.cur && t - say.t0 > 600 && stale(say.cur)) {
    if (say.queue.length) nextLine();
    else { say.cur = null; $("guide").classList.add("min"); $("guide").classList.remove("npc"); $("sayHide").textContent = I18N.t("Show farmer"); }   // guideFrame's `t` is the time
  }
  const sheet = farmerSheet(mood), w = say.cur && say.cur.who;
  if (w && Portrait.has(w.face)) {      // a neighbour's portrait, drawn like the farmer's: they blink, and their mouth moves while the words type out
    const talking = say.shown < say.cur.text.length && Math.floor(t / 110) % 2, blink = t % 3400 < 130, bob = Math.floor(t / 600) % 2;
    fctx.clearRect(0, 0, 56, 54);
    fctx.drawImage(Portrait.frame(w.face, say.cur.m, talking, blink), 12, 0, 56, 54 - bob, 0, bob, 56, 54 - bob);
  } else if (w) {                       // anyone without a portrait yet: their walking sprite, twice size
    const spr = Farmer.sprite(w.face, "down", "idle", 0, ""), talking = say.shown < say.cur.text.length && Math.floor(t / 110) % 2;
    fctx.imageSmoothingEnabled = false;
    fctx.clearRect(0, 0, 56, 54); fctx.fillStyle = "#f1ecd8"; fctx.fillRect(0, 0, 56, 54);
    fctx.fillStyle = "#e3dcc4"; for (let y = 0; y < 54; y += 4) fctx.fillRect(0, y, 56, 1);
    const bob = Math.floor(t / 600) % 2;
    fctx.drawImage(spr, 3, 3, 26, 27, 2, 2 + bob, 52, 54);
    const px = (sx, sy, sw, sh, c) => { fctx.fillStyle = c; fctx.fillRect(2 + (sx - 3) * 2, 2 + bob + (sy - 3) * 2, sw * 2, sh * 2); };
    if (talking) px(15, 20, 2, 1, "#5a2a22");
    if (t % 3400 < 130) { const sk = spr.getContext("2d").getImageData(15, 18, 1, 1).data; px(13, 17, 1, 2, `rgb(${sk[0]},${sk[1]},${sk[2]})`); px(18, 17, 1, 2, `rgb(${sk[0]},${sk[1]},${sk[2]})`); }
  } else if (sheet.complete && sheet.naturalWidth) {
    const f = still ? 0 : Math.floor(t / 150) % Math.max(1, Math.floor(sheet.naturalWidth / 76));
    fctx.clearRect(0, 0, 56, 54);
    fctx.drawImage(sheet, f * 76 + 12, 0, 56, 54, 0, 0, 56, 54);
  }
  if (say.cur) {
    const n = still ? say.cur.text.length : Math.min(say.cur.text.length, Math.floor((t - say.t0) / 22));
    if (n !== say.shown) { say.shown = n; $("sayText").textContent = say.cur.text.slice(0, n); }
  }
}
// sliding strips (seeds, menu tabs, the road of levels): drag them with a mouse, roll the wheel sideways, and fade the edges that hide more
function slider(el) {
  if (!el || el.dataset.slider) return;
  el.dataset.slider = 1;
  const edges = () => { el.classList.toggle("fadeL", el.scrollLeft > 2); el.classList.toggle("fadeR", el.scrollLeft + el.clientWidth < el.scrollWidth - 2); };
  let d = null;
  el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0) d = {x: e.clientX, s: el.scrollLeft, moved: false}; });
  addEventListener("pointermove", e => {
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) > 6) { d.moved = true; el.classList.add("dragging"); }
    if (d.moved) el.scrollLeft = d.s - (e.clientX - d.x);
  });
  addEventListener("pointerup", () => { if (d && d.moved) setTimeout(() => el.classList.remove("dragging"), 0); d = null; });
  el.addEventListener("wheel", e => { if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { el.scrollLeft += e.deltaY; e.preventDefault(); } }, {passive: false});
  el.addEventListener("scroll", edges, {passive: true});
  new ResizeObserver(edges).observe(el); new MutationObserver(edges).observe(el, {childList: true});
  edges();
}
[$("hotbar"), $("popNav"), document.querySelector(".lots"), $("lots")].forEach(slider);
function placeWeather() {               // a phone held upright: the season chip rides in the places row, where there is room for its words
  const w = $("weather"), row = $("lots").parentElement, hud = document.querySelector("header.top .hud"), cp = !!(window.UI && UI.is("cp"));
  if (cp && w.parentElement !== row) row.append(w);
  else if (!cp && w.parentElement !== hud) hud.insertBefore(w, $("speeds"));
}
if (window.UI) UI.on("layout", placeWeather); placeWeather();
new MutationObserver(() => document.querySelectorAll("#popBody .road, #popBody .treewrap").forEach(slider)).observe($("popBody"), {childList: true, subtree: true});
async function goLandscape() {          // full screen and locked sideways where the phone allows it (Android); iPhones are turned by hand
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({navigationUI: "hide"}); await screen.orientation.lock("landscape"); return true; }
  catch { return false; }
}
$("landBtn").innerHTML = ico("rotate");
$("landBtn").onclick = async () => { if (!(await goLandscape()) && matchMedia("(orientation: portrait)").matches) toast(t("Turn your phone on its side: the farm fills the screen in landscape.")); };
function showLand() {                   // only where a lock can work: a phone, touch, in the browser, not already full screen
  $("landBtn").hidden = !(window.UI && UI.canLock && UI.isPhone && UI.touch && !UI.standalone && !document.fullscreenElement);
}
document.addEventListener("fullscreenchange", showLand); if (window.UI) UI.on("layout", showLand); showLand();
function storyTalk(id) {               // their open story step: the line is their request; what's still missing, the farmer says next
  const t = S.farm.story.chains[id], st = t && t.open && META.story.chains[id] && stepOf(id, t.done);
  if (!st || !say.cur) return;
  say.cur.tale = id;
  const miss = t.needs.filter(n => n.have < n.need && n.k !== "beat").map(todoText), name = npcName(id);
  if (st.when === "festival" && !S.farm.today.festival) miss.push(I18N.t("wait for a feast day"));   // (the local `t` is their chain)
  say.queue = say.queue.filter(n => !(n.tale === id && !n.who));   // talked to twice: one reminder, not two
  if (miss.length) say.queue.unshift({text: I18N.t("For {name}: I still need to {todo}. Then I'll come back.", {name, todo: miss.join(I18N.t(", and "))}), m: "thinking", who: null, tale: id});
  $("sayNext").hidden = !say.queue.length; taleBtn();
}
const todoText = n => n.k === "hearts" ? t("get to {n} hearts with {name} ({have} now)", {n: num(n.need), name: npcName(n.a[0]), have: num(n.have)}) : needText(n).replace(/^./, c => c.toLowerCase())
  + (n.need > 1 && !["pay", "level", "hearts", "chapter"].includes(n.k) ? " " + t("({have} of {need} so far)", {have: num(n.have), need: num(n.need)}) : "");
function taleBtn() {                   // the gold button in the speech box: finish their story step, right here in the conversation
  const c = say.cur, id = c && c.tale, t = id && S.farm.story.chains[id], st = t && t.open && stepOf(id, t.done);
  const on = !!st && ready(t.needs) && !(st.when === "festival" && !S.farm.today.festival);
  $("sayTale").hidden = !on;
  if (on) $("sayTale").textContent = (t.needs.some(x => ["give", "parts", "pay"].includes(x.k)) ? I18N.t("Hand it over ▸") : I18N.t("Listen ▸"));   // the local `t` is their chain
}
$("sayTale").onclick = () => { const id = say.cur && say.cur.tale; if (id) { $("sayTale").hidden = true; send({cmd: "story", action: "step", who: id}); } };
$("sayMore").onclick = () => { const w = say.cur && say.cur.who; if (w) openPop("neighbours", 0, w.id); };
if ($("sayAct")) $("sayAct").onclick = () => { const a = say.cur && say.cur.act; if (a) a.run(); };
$("sayNext").onclick = () => {
  if (say.cur && say.shown < say.cur.text.length) say.t0 = -1e9;           // finish typing first
  else if (!Talk.waiting()) nextLine();
};
$("guide").onclick = e => {               // tap the box itself: finish the words, then the next line, then close
  if (e.target.closest("button") || $("guide").classList.contains("min")) return;
  if (say.cur && say.shown < say.cur.text.length) say.t0 = -1e9;
  else if (Talk.waiting()) return;
  else if (say.queue.length) nextLine();
  else { $("guide").classList.add("min"); $("sayHide").textContent = t("Show farmer"); }
};
$("sayHide").onclick = () => {
  const min = $("guide").classList.toggle("min");
  $("sayHide").textContent = min ? t("Show farmer") : t("Hide");
};

const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private window */ } },
};
let tut = +(store.get("gh1-tut2") || 0);
const tipsSeen = new Set(), alarmsSeen = new Set();
const cropName = c => META.crops[c].name;
const SHORT = {kangkung: "Kangkung", sweetpotato: "Ubi"};   // the market words the labels have always used (DNT)
const shortName = c => SHORT[c] || META.crops[c].short || cropName(c);   // the sim's one-word name (crops.py "short"), never a split
const upTitle = id => META.upgrades.find(u => u.id === id).title;
// ---------------------------------------------------------------- the first-time tour: a spotlight on one real thing at a time, the farmer explaining in the speech box
const touch = () => matchMedia("(pointer: coarse)").matches;
function worldBox(x, y, w, h) {
  const r = cv.getBoundingClientRect(), kx = r.width / VW, ky = r.height / VH;
  return {left: r.left + (x - Math.round(cam.x)) * kx, top: r.top + (y - Math.round(cam.y)) * ky, width: w * kx, height: h * ky};
}
function ghBox(what) {                  // bed 2 or the PLC cabinet of GH-1, on screen
  const [ox, oy] = plotXY("gh1");
  return what === "bed" ? worldBox(ox + BED_X0 - 10, oy + BED_Y[1] - DY - 4, BED_X1 - BED_X0 + 14, 26) : worldBox(ox + 38, oy + 108 - DY, 24, 40);
}
const TOUR = [
  {m: "wave_hat", text: () => t("Welcome to Grandpa Alidar's farm! Let me show you around. It takes a minute.")},
  {el: "#stick", m: "happy", text: () => touch() ? t("Drag the stick to walk. The green button uses whatever is in front of you.") : t("Walk with WASD or the arrow keys, and hold Shift to run. You can also click where you want to go."),
    wait: t => { const p = Farmer.pos(); return Math.hypot(p.x - t.at.x, p.y - t.at.y) > 40; }},
  {el: "#hotbar", m: "happy", text: () => t("This is your seed bar. Each bed takes one packet of seed; the number shows how many you have. Pick the kangkung seed: a water spinach that loves the heat."), wait: () => armed && armed.crop === "kangkung"},
  {box: () => ghBox("bed"), cam: true, m: "determined", text: () => t("Now click bed 2 in the greenhouse to plant it."), wait: () => S.houses[0].zones[1].crop},
  {box: () => ghBox("plc"), cam: true, m: "thinking", text: () => t("The grey cabinet is the PLC. A real program, greenhouse.st, waters and feeds the beds by itself. Click it any time to look inside.")},
  {el: "#speeds", m: "happy", text: () => t("Crops take hours to grow. These buttons fast-forward the clock.")},
  {el: '[data-dock="farm"]', m: "proud_basket", text: () => t("The farm book: upgrades, records and achievements. Harvests earn the coins that pay for upgrades.")},
  {el: '[data-dock="story"]', m: "thinking", text: () => t("Grandpa's notebook lives here, with everyone's stories and hearts. To carry a story on, walk up to someone and talk.")},
  {el: '[data-dock="market"]', m: "nervous", text: () => t("The market sells seed packets, tools and parts. Seed prices move every day. Things break now and then, and the right tool and part fix them.")},
  {m: "proud_basket", text: () => t("Molaö village is west along the main road in front of the house. Now let the kangkung grow, then click the ripe bed to harvest it. Have fun!")},
];
let tour = null;
function startTour() {
  if (!S) return;
  if (!$("coach")) {                    // the spotlight over the game; the tour's own buttons sit in the speech box, beside the farmer's words
    document.body.insertAdjacentHTML("beforeend", `<div id="coach" hidden><div class="hole"></div></div>`);
    $("sayTale").insertAdjacentHTML("beforebegin", `<span class="coachBar"><span class="small coachN"></span><button class="btn sm go coachNext">${esc(t("Next ▸"))}</button><button class="btn sm coachSkip">${esc(t("Skip tour"))}</button></span>`);
  }
  $("guide").querySelector(".coachNext").onclick = () => tourStep(tour.i + 1);
  $("guide").querySelector(".coachSkip").onclick = () => tourStep(TOUR.length);
  closePop(); tour = {i: -1}; $("coach").hidden = false; tourStep(0); requestAnimationFrame(tourFrame);
}
function tourStep(i) {
  if (!tour) return;
  if (i >= TOUR.length) {               // the tour is over: the old step-by-step guide takes it from the first harvest
    tour = null; $("coach").hidden = true;
    if (tut < 3) store.set("gh1-tut2", tut = 3);
    return;
  }
  const st = TOUR[i];
  tour.i = i; tour.at = {...Farmer.pos()};
  if (st.cam) { Farmer.look(); camPlot("gh1"); }
  say.queue = say.queue.filter(n => n.scene);
  guide(st.text(), st.m, true);
  $("guide").querySelector(".coachN").textContent = t("Tour {n}/{total}", {n: num(i + 1), total: num(TOUR.length)});
  $("guide").querySelector(".coachNext").hidden = !!st.wait;
  $("guide").querySelector(".coachNext").textContent = i === TOUR.length - 1 ? t("Let's farm ▸") : t("Next ▸");
}
function tourFrame() {
  if (!tour) return;
  const st = TOUR[tour.i], hole = $("coach").querySelector(".hole");
  if (st.wait && st.wait(tour)) { tourStep(tour.i + 1); requestAnimationFrame(tourFrame); return; }
  let r = st.box ? st.box() : st.el ? document.querySelector(st.el)?.getBoundingClientRect() : null;
  if (r && (!r.width || !r.height)) r = null;          // not on this screen (the stick on a desktop)
  hole.hidden = !r;
  if (r) Object.assign(hole.style, {left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px"});
  $("coach").classList.toggle("dim", !!r);
  requestAnimationFrame(tourFrame);
}
function tutorial(s) {
  const f = s.farm, h0 = s.houses[0];
  if (tut === 0) {                      // a new farmer gets the tour after the opening film; one who found the notebook earlier, at once
    if (!tour && !storyBegun && f.story.keeps.includes("notebook") && !Cinema.busy()) startTour();
    return;
  }
  const step = (cond, line, m) => { if (cond) { guide(line, m); store.set("gh1-tut2", ++tut); } };
  if (tut === 0) step(true, t("Hi, welcome to my farm! A real PLC program, greenhouse.st, runs this greenhouse: the same one that passes the factory tests. It's a bare house for now. Let's grow it."), "wave_hat");
  else if (tut === 1) step(true, t("Bed 1 has kangkung, a water spinach that loves the heat. Pick the kangkung seed below, then click bed 2 to plant it."), "happy");
  else if (tut === 2) step(h0.zones[1].crop, t("Nice! The PLC waters and feeds the beds by itself. Click the tank, the pump, the roof or the grey PLC cabinet to look inside and change its settings. Fast-forward to make the day go quicker."), "thinking");
  else if (tut === 3) step(s.houses.some(h => h.zones.some(z => z.stage === "ripe")), t("Something is ripe! Click that bed to harvest it."), "starstruck");
  else if (tut === 4) step(f.harvests > 0, t("Coins! Open the farm book (top right) to buy upgrades. This house has no shade, no cooling and waters on a timer. A sun sensor is a cheap start."), "proud_basket");
  else if (tut === 5) step(f.upgrades.length > 0 || f.beds[0] > 2, t("Every upgrade switches on a function the PLC already has. Things will break now and then: look for a red ! or anything odd and diagnose it on that equipment's panel. Fixing it takes the right tools and parts, so keep the market in mind."), "laugh");
}
function tips(s) {
  const once = (key, cond, line, m, done) => { if (cond && !tipsSeen.has(key)) { tipsSeen.add(key); guide(line, m, false, null, done); } };
  const m = s.clock_min, night = m >= 19 * 60 || m < 5 * 60 + 30;
  once("night", night && speed !== 0, t("It's dark, and nothing grows at night. The moon button skips to the next morning, or grow lamps keep the crops going."), "sleepy");
  once("storm", s.weather.look === "storm", t("Storm! In high wind the PLC closes the vents to protect the roof. Watch how hot it gets inside."), "nervous");
  s.houses.forEach((h, hi) => {
    h.zones.forEach((z, i) => {
      if (z.stress.heat !== undefined && z.stress.heat < 0.5)
        once("heat" + z.crop, true, t("Too hot for the {crop} in {house} bed {n}!", {crop: cropName(z.crop).toLowerCase(), house: META.house_names[hi], n: num(i + 1)}) + " " +
          (has("cool") ? t("Lower the cooling set point on the climate panel.") : t("Pad-and-fan cooling would help, or grow something that likes heat.")), "wipe_sweat",
          () => !(S.houses[hi].zones[i].stress.heat < 0.5));
      if (z.stress.water !== undefined && z.stress.water < 0.5)
        once("water", true, t("The crops in {house} are thirsty.", {house: META.house_names[hi]}) + " " +
          (has("solar") ? t("Check the pump panel: is water getting through?") : t("A timer can't follow the sun: light-sum watering would.")), "wipe_sweat",
          () => !S.houses[hi].zones.some(q => q.stress.water < 0.5));
    });
    for (const a of h.plc.alarms) {
      const key = hi + a.tag;
      if (a.active && !alarmsSeen.has(key)) { alarmsSeen.add(key); sfx.alarm(); guide(t("{house} alarm {tag}: {text}. The PLC cabinet panel has the details.", {house: META.house_names[hi], tag: a.tag, text: a.text}), "shocked", false, null,
        () => !S.houses[hi].plc.alarms.some(x => x.tag === a.tag && x.active)); }
      if (!a.active) alarmsSeen.delete(key);
    }
  });
}
function onEvent(ev) {
  const hn = i => META.house_names[i];
  if (ev.type === "achievement") {
    const a = META.achievements.find(x => x.id === ev.id);
    toast(t("Achievement: {title} · +{n} coins", {title: a.title, n: num(META.ach_bonus)})); sfx.fanfare();
    guide(t("Achievement unlocked: {title}! {desc} Here's {n} coins.", {title: a.title, desc: a.desc, n: num(META.ach_bonus)}), "proud");
  } else if (ev.type === "level") {
    anims.push({kind: "home", t0: performance.now(), dur: 3000}); sfx.fanfare(); sfx.build();
    scr().card("level", t("LEVEL {n}", {n: num(ev.level)}), esc(t("The farmhouse is now a {house}", {house: ev.house.toLowerCase()})), 3200);
    if (ev.gift) toast(t("Gift: {item}", {item: META.cosmetics.find(c => c.id === ev.gift).title}));
    guide(t("Level {n}! The farmhouse is now a {house}: {desc}", {n: num(ev.level), house: ev.house.toLowerCase(), desc: ev.house_desc}) +
      (ev.gift ? " " + t("The village sends a gift: {item} (in the market's Cosmetics).", {item: META.cosmetics.find(c => c.id === ev.gift).title.toLowerCase()}) : "") +
      (ev.level === 10 ? " " + t("This is the top level: the grand joglo homestead!") : ""), "starstruck", true);
    guide(t("New branches of the crop and upgrade trees may be open now.") +
      (ev.level === 4 ? " " + t("The west field (a chicken coop) and the south field (a fish pond) are for sale now. Open the Map.") : "") +
      (ev.level === 5 ? " " + t("The village has projects to fund now: the Story book's Village tab.") : ""), "starstruck");
  } else if (ev.type === "unlock") {
    toast(t("New seed: {crops}", {crops: ev.crops.map(cropName).join(", ")}));
    guide(t("New seed unlocked: {crops}! The tree button at the top shows what comes after it.", {crops: ev.crops.map(cropName).join(t(" and "))}), "starstruck");
  } else if (ev.type === "roadblock") {
    guide(t("Wait! {why} Look around {house}, check the equipment that looks wrong and diagnose it. {title} gets built when you find it.", {why: ev.why, house: hn(ev.house), title: ev.title}), "nervous", true, null, () => !S.farm.trouble, investigate(ev.house));
    camTo(ev.house); closePop();
  } else if (ev.type === "problem") {
    guide(t("Something's not right in {house}. Look around: anything odd? Investigate: check the parts, then name what failed. +{n} coins when it's repaired, and a bonus for a sharp diagnosis.", {house: hn(ev.house), n: num(META.problem_reward)}), "nervous", true, null, () => !S.farm.trouble, investigate(ev.house));
    camTo(ev.house);
  } else if (ev.type === "practice") guide(t("Practice: I've hidden a fault in {house}. Find it.", {house: hn(ev.house)}), "determined", false, null, () => !S.farm.trouble, investigate(ev.house));
  else if (ev.type === "problem_solved" && ev.by === "yuni") { /* Kak Yuni found it; her repair line follows */ }
  else if (ev.type.endsWith("_solved")) {
    guide((ev.needs.length ? t("Right, it's {fault}! Now it needs fixing: we still need {parts} from the market.", {fault: ev.fault, parts: ev.needs.map(nameOf).join(t(" and "))})
      : t("Right, it's {fault}! Now it needs fixing, and we have what it takes.", {fault: ev.fault})) + " " +
      (ev.type === "problem_solved" ? t("Repair it from the problem window or the equipment panel for +{n} coins, or hire the technician.", {n: num(META.problem_reward)})
        : t("Repair it from the problem window or the equipment panel, or hire the technician.")), ev.needs.length ? "thinking" : "determined", true, null,
      () => !S.farm.repairs.some(r => r.house === ev.house && r.item === ev.item));
  } else if (ev.type === "vehicle") {
    sfx.fanfare();
    if (ev.id === "bike") guide(t("A motorbike! Pak Halawa checked the brakes twice. I'm three times faster outside now."), "starstruck", true);
    else if (!S.farm.story.keeps.includes("notebook"))     // with the notebook, Pak Halawa's driving lesson (a story beat) says it instead
      guide(t("The car! Gawalo's 34 km down the road: Nenek, the big market and the seed wholesaler. Drive there from the Farm book or the east signpost."), "starstruck", true);
    else toast(t("The car: drive to Gawalo from the Farm book or the east signpost"));
  } else if (ev.type === "project") {
    const P = META.projects.find(p => p.id === ev.id), [who, line] = ev.thanks;
    sfx.fanfare(); toast(ev.done ? t("{project}: {stage} · finished!", {project: P.title, stage: ev.title}) : t("{project}: {stage}", {project: P.title, stage: ev.title}));
    say2(who, line, "laugh");
  } else if (ev.type === "weekly") {
    guide(ev.n == null || !META.story.h1 ? t('A message from Pak Halawa: "This week the farm made {n} coins. Everything\'s on time. The calf says hello."', {n: num(ev.earned)})
      : t('A message from Pak Halawa: "{msg}" The farm made {n} coins this week.', {msg: META.story.h1.replace(/\{(\w+)\}/g, (_, k) => k === "kg" ? num(ev.kg) : ev[k] != null ? ev[k] : ""), n: num(ev.earned)}), "happy");
  } else if (ev.type === "venture") {
    guide({jetty: t("The pond's twice the size now, with a jetty to fish from. Stock it up, then try a cast!"),
      hut: t("The fishing hut's open! Anglers will pay to fish here every morning. Keep the pond stocked and the water clean."),
      zoo: t("The petting zoo's open! Goats and rabbits by the barn. Keep the barn clean and the visitors will keep coming.")}[ev.id]
      + (ev.partner ? " " + t("Pak Budi put up half.") : ""), "proud_basket", true);
  } else if (ev.type === "guests") {
    guide([ev.anglers ? t("{n} anglers came to the empang (+{coins})", {n: num(ev.anglers), coins: num(ev.hut)}) : "",
      ev.visitors || ev.school ? (ev.school ? t("{n} visitors came to the petting zoo, and Bu Guru Ernita's class came on their school trip (+{coins})", {n: num(ev.visitors), coins: num(ev.zoo)})
        : t("{n} visitors came to the petting zoo (+{coins})", {n: num(ev.visitors), coins: num(ev.zoo)})) : "",
      ev.turtle ? t("{n} turtle watchers came to the beach", {n: num(ev.turtle)}) : "", ev.rooms ? t("{n} rooms were taken at the guesthouse", {n: num(ev.rooms)}) : "",
      ev.story ? t("the farm's share of both: +{coins}", {coins: num(ev.story)}) : ""]
      .filter(Boolean).join(". ").replace(/^./, c => c.toUpperCase()) + ".", "happy");
  } else if (ev.type === "auto_short") {
    guide(t("{machine} ran out of {supply}. Stock up at the market.", {machine: ev.who === "seeder" ? t("The auto-seeder") : ev.who === "sprayer" ? t("The sprayer") : ev.who === "doser" ? t("The float valves") : ev.who === "feeder" ? t("The auto-feeders") : ev.who,
      supply: ev.name}), "confused", true);
  } else if (ev.type === "staff_unpaid") {
    guide(t("We couldn't pay {name} {n} coins today, so they stayed home.", {name: META.staff[ev.who].name, n: num(ev.wage)}), "sad", true);
  } else if (ev.type === "auto_sold") {
    toast(t("Sold the basket: +{n} coins", {n: num(ev.coins)}));
  } else if (ev.type === "repaired" && ev.by === "yuni") {
    guide(t("Kak Yuni fixed {house} before we even noticed.", {house: hn(ev.house)}), "happy", true);
  } else if (ev.type === "repaired") {
    guide(ev.hired ? t("The technician fixed it. Next time, have the tools ready!") :
      t("Fixed it with our own tools!") + (ev.kind === "problem" ? " " + t("+{n} coins.", {n: num(META.problem_reward)}) : "") + (ev.kind === "roadblock" ? " " + t("Now we can build.") : ""), ev.hired ? "happy" : "proud_basket", true);
  } else if (ev.type.endsWith("_failed")) {
    guide(t("Not quite: it was {fault}.", {fault: ev.fault}) + (ev.type === "problem_failed" ? " " + t("The technician fixed it for {n} coins.", {n: num(META.callout_fee)}) : "") + " " + t("The PLC cabinet panel explains what gave it away.") +
      (ev.type === "roadblock_failed" ? " " + t("Try building {title} again.", {title: ev.title}) : ""), "confused", true);
  } else if (ev.type === "built") {
    const t0 = performance.now();
    sfx.build();
    if (ev.item.startsWith("house")) {
      anims.push({kind: "house", h: ev.house, t0, dur: 6000}); camTo(ev.house); closePop();
      guide(t("{title} is going up! It runs its own copy of the same PLC program: not one line changed. That's how a farm scales.", {title: ev.title}), "starstruck", true);
    } else if (ev.item.startsWith("land")) {
      closePop(); camPlot(ev.plot);
      guide(t("{plot} is ours!", {plot: (META.plots[ev.plot] || {}).title || ev.title}) + " " + ({gh2: t("Build GH-2 on it from its panel."), gh3: t("Build GH-3 on it from its panel.")}[ev.plot] ||
        t("Open the staked-out ground to build a pen on it.")), "starstruck");   // the plot's own name (the shop title is "Land: {plot}")
    } else if (ev.item.startsWith("pen")) {
      { const [px, py] = penCenter(ev.pen); camAt(px, py); }
      guide(t("The {pen} is built! Open it to buy animals. They need feed from the market's Ranch tab.", {pen: ev.title.toLowerCase()}), "proud_basket");
    } else if (ev.item.startsWith("bed")) {
      anims.push({kind: "bed", h: ev.house, z: ev.zone, t0, dur: 2500}); camTo(ev.house);
      guide(t("{title} is ready. Plant it!", {title: ev.title}), "happy");
    } else {
      const up = ev.item.slice(3);
      anims.push({kind: "up", up, t0, dur: 3000});
      guide((S.houses.length > 1 ? t("{title} installed in every greenhouse!", {title: ev.title}) : t("{title} installed!", {title: ev.title})) + " " + (META.upgrades.find(u => u.id === up).parks.length
        ? t("The PLC had this function all along: its set point was parked until the hardware was there.") : ""), "proud");
    }
    toast(t("Built: {title}", {title: ev.title}));
  } else if (ev.type === "new_day") {
    const wxText = {clear: t("clear skies"), cloudy: t("a cloudy day"), rain: t("showers this afternoon"), storm: t("a storm this afternoon")}[ev.weather];
    const seasonIcon = {dry: "dry", wet: "wet"}[ev.season] || "turn";
    if (ev.festival) scr().card("festival", esc(ev.festival_title.toUpperCase()), esc(t("A festival day in the village")), 3200);
    else if (ev.season_day === 1) scr().card(seasonIcon, esc(ev.season_title.split(" (")[0].split(":")[0].toUpperCase()), esc(t("A new season begins")), 3200);
    else scr().card("day", t("DAY {n}", {n: num(ev.season_day)}), esc(ev.season_title.split(" (")[0].split(":")[0]), 1800);
    if (ev.season_day === 1) {
      const se = META.seasons.find(x => x.id === ev.season);
      guide(t("A new season: {season}! {crops} grow faster now.", {season: se.title, crops: se.crops.map(c => cropName(c).toLowerCase()).join(", ")}), "starstruck");
    }
    if (ev.festival) guide(t("It's {festival}! {desc}", {festival: ev.festival_title, desc: ev.festival_desc}), "laugh");
    const day = {n: num(ev.season_day), season: ev.season_title.split(" (")[0].split(":")[0].toLowerCase(), weather: wxText};
    guide((ev.heat ? t("Good morning, day {n} of the {season}! Forecast: {weather}, and a heatwave: watch the temperature.", day) : t("Good morning, day {n} of the {season}! Forecast: {weather}.", day)) + " " +
      (ev.hot ? (ev.glut ? t("Market: {crop} sells high today (the first {n} beds), {glut} is cheap.", {crop: cropName(ev.hot), n: num(META.hot_beds), glut: cropName(ev.glut).toLowerCase()})
        : t("Market: {crop} sells high today (the first {n} beds).", {crop: cropName(ev.hot), n: num(META.hot_beds)})) : "") +
      (ev.drought ? " " + t("Drought: the well refills slowly, so watch the tank.") : "") +
      (ev.flood ? " " + t("The storm flooded the pens: give them a clean.") : "") +
      (ev.visitor ? " " + t("{name} is coming over to the yard today.", {name: npcName(ev.visitor)}) : "") +
      (ev.merchant ? " " + t("A travelling merchant is at the house with a {item} on sale.", {item: ev.merchant.title.toLowerCase()}) : "") +
      (ev.order ? " " + t("A buyer's truck is in the yard: {n} {unit} of {product} in {days} days for a {bonus}-coin bonus.",
        {n: num(ev.order.kg), unit: orderUnit(ev.order), product: orderName(ev.order).toLowerCase(), days: num(ev.order.due - ev.day + 2), bonus: num(ev.order.bonus)}) : ""),
      ev.heat ? "wipe_sweat" : ev.weather === "storm" ? "nervous" : "wave_hat");
    if (ev.order) { truck.mode = "in"; truck.t0 = performance.now(); }
  } else if (ev.type === "neighbour_built") {
    const g2 = ev.gift, what = g2[0] === "coins" ? t("{n} coins", {n: num(g2[1])}) : t("{n} × {item}", {n: num(g2[2]), item: g2[0] === "item" ? META.items.find(i => i.id === g2[1]).title : nameOf(g2[1])});
    sfx.build(); toast(t("{name} built: {title}", {name: npcName(ev.who), title: ev.title}));
    guide(t("{name} built us a {title}! {desc} And brought {gift} as a present.", {name: npcName(ev.who), title: ev.title.toLowerCase(), desc: ev.desc, gift: what}), "starstruck");
  } else if (ev.type === "shroom_ready") toast(t("{mushroom} ready to pick in the mushroom house", {mushroom: META.shrooms[ev.sp].name}));
  else if (ev.type === "shroom_mould") { if (performance.now() - (shroomNag.mould || -1e9) > 60000) { shroomNag.mould = performance.now(); guide(t("Green mould in a baglog! Take the bad ones out before it spreads along the rack, and sweep the mushroom house."), "nervous", false, null, () => !(S.farm.shroom.count || {}).mould); } }
  else if (ev.type === "shroom_dry") { if (performance.now() - (shroomNag.dry || -1e9) > 90000) { shroomNag.dry = performance.now(); toast(t("The mushroom house is too dry: the pins are shrinking. Mist it!")); } }
  else if (ev.type === "npc_gift") {
    const g2 = ev.gift, what = g2[0] === "coins" ? t("{n} coins", {n: num(g2[1])}) : g2[0] === "perk" ? "" : t("{n} × {item}", {n: num(g2[2]), item: g2[0] === "item" ? META.items.find(i => i.id === g2[1]).title : nameOf(g2[1])});
    sfx.coin(); toast(t("{name}: {title}", {name: npcName(ev.who), title: ev.title}));
    guide(t("{name} gave us something: {title}! {desc}", {name: npcName(ev.who), title: ev.title.toLowerCase(), desc: ev.desc}) + (what ? " " + t("That's {gift}.", {gift: what}) : ""), "starstruck");
  } else if (ev.type === "chapter_done") {
    const title = ev.title || META.story.chapters[ev.chapter].title, quiet = ev.ending || ev.played;   // the Ladunö was played live; the last page's film has played
    if (window.Fanfare && !quiet) Fanfare.chapter(ev, () => storyMoment("ch", ev.chapter, ev.scene));   // the notebook's own animation, then the scene
    else { notify({kind: "page", key: `page:ch${ev.chapter}`, kicker: t("NOTEBOOK · PAGE {n} DONE", {n: num(ev.chapter + 1)}), title, tap: {pop: "story", tab: "notebook"}},
                  () => { sfx.fanfare(); toast(t("Notebook: “{title}” · {reward}", {title, reward: rewardText(ev.reward)})); }); if (!quiet) storyMoment("ch", ev.chapter, ev.scene); }
  } else if (ev.type === "story_step") {
    if (window.Notify) Notify.drop("need:" + ev.who);              // its "goal met" notes are moot now
    if (ev.post) notify({kind: "post", key: `post:${ev.who}:${ev.step}`, who: ev.who, title: ev.title, tap: {pop: "story", tab: "people", who: ev.who}},
                        () => { sfx.coin(); toast(t("By post from {name}: “{title}” · {reward}", {name: npcName(ev.who), title: ev.title, reward: rewardText(ev.reward)})); });   // his news came by letter
    else if (window.Fanfare) Fanfare.step(ev, () => storyMoment(ev.who, ev.step, ev.scene));
    else { sfx.coin(); toast(t("{name}: “{title}” · {reward}", {name: npcName(ev.who), title: ev.title, reward: rewardText(ev.reward)})); storyMoment(ev.who, ev.step, ev.scene); }
    const c2 = S.farm.story.chains[ev.who], st2 = c2 && c2.open && !(S.farm.story.away || []).includes(ev.who) && stepOf(ev.who, c2.done);
    if (st2 && !S.farm.events.some(e => e.type === "story_open" && e.who === ev.who))   // hearts already past the next step: it opens now, with no event of its own
      onEvent({type: "story_open", who: ev.who, step: c2.done, title: st2.title});
  } else if (ev.type === "beat") storyBeat(ev);
  else if (ev.type === "note") notify({kind: "note", key: "note:" + ev.id, title: `“${ev.text}”`, tap: {pop: "story", tab: "margins"}},
                                      () => { sfx.click(); toast(t("Grandpa's margin: “{text}”", {text: ev.text}), "pencil"); });
  else if (ev.type === "letter") { const lt = (META.story.letters[ev.id] || [""])[0];
    notify({kind: "letter", key: "letter:" + ev.id, from: ev.from, title: lt, tap: {pop: "story", tab: "letters"}}, () => { sfx.coin(); toast(t("A letter from {name}: “{title}”", {name: ev.from, title: lt})); }); }
  else if (ev.type === "fund") notify({kind: "fund", key: "fund:" + ev.id, title: t("{title} · {n} coins", {title: ev.title, n: num(ev.cost)}), tap: {pop: "story", tab: "notebook"}},
                                      () => { sfx.fanfare(); toast(t("{title} · {n} coins", {title: ev.title, n: num(ev.cost)})); });
  else if (ev.type === "page") notify({kind: "page", key: "page:" + ev.id, kicker: t("SECOND NOTEBOOK"), title: ev.title, tap: {pop: "story", tab: "notebook"}},
                                      () => { sfx.fanfare(); toast(t("The second notebook: “{title}”", {title: ev.title})); });
  else if (ev.type === "story_open") { notify({kind: "open", key: `open:${ev.who}:${ev.step}`, who: ev.who, title: ev.title, tap: {pop: "story", tab: "people", who: ev.who}},
                                              () => toast(t("{name} has a story for you: “{title}”", {name: npcName(ev.who), title: ev.title})));
    if (window.Fanfare && Fanfare.point) Fanfare.point(ev.who); }
  else if (ev.type === "friendship") toast(`${"♥".repeat(Math.min(ev.hearts, 10))} ` + tn("{name}: {n} heart", "{name}: {n} hearts", ev.hearts, {name: npcName(ev.who), n: num(ev.hearts)}));
  else if (ev.type === "favour_done") {
    sfx.coin(); toast(t("{name} is delighted · +{n} coins", {name: npcName(ev.who), n: num(ev.coins)}));
    say2(ev.who, NB_TALK[ev.who].thanks, "laugh");
  } else if (ev.type === "favour_failed") guide(t("{name} managed without the {product} in the end. No hard feelings.", {name: npcName(ev.who), product: ev.crop ? cropName(ev.crop).toLowerCase() : PRODUCT[ev.product][0].toLowerCase()}), "sad");
  else if (ev.type === "order_done") {
    truck.mode = "out"; truck.t0 = performance.now();
    toast(t("Order delivered · +{n} coins", {n: num(ev.bonus)}));
    guide(t("Order filled: {n} {unit} of {product}! The buyer paid a {bonus}-coin bonus.", {n: num(ev.kg), unit: orderUnit(ev), product: orderName(ev).toLowerCase(), bonus: num(ev.bonus)}), "laugh");
  } else if (ev.type === "order_failed") {
    truck.mode = "out"; truck.t0 = performance.now();
    guide(t("The buyer gave up on the {product} order. There'll be others.", {product: orderName(ev).toLowerCase()}), "sad");
  } else if (ev.type === "raid") {
    raids.push({t0: performance.now()});
    guide(t("A monitor lizard got into the coop last night and took a hen! A guard dog from the market keeps them away."), "crying");
  } else if (ev.type === "raid_scared") {
    raids.push({t0: performance.now(), scared: true});
    once1("dog", t("Woof! The guard dog chased a monitor lizard away from the coop."), "laugh");
  } else if (ev.type === "animal_sick") {
    guide(t("The animals in the {pen} are sick! Treat them with a vet kit and keep the pen clean.", {pen: META.pens[ev.pen].title.toLowerCase()}), "shocked", false, null, () => !(S.farm.ranch[ev.pen] || {}).sick);
  } else if (ev.type === "animal_lost") {
    guide(t("We lost a {animal}. Animals need feed, a clean pen and a vet when they're sick.", {animal: ev.animal.toLowerCase()}), "crying");
  } else if (ev.type === "pest") {
    sfx.buzz();
    guide(t("Bugs on the {crop} in {house} bed {n}! They eat health until you spray neem oil from the bed's panel.", {crop: cropName(ev.crop).toLowerCase(), house: hn(ev.house), n: num(ev.zone + 1)}), "shocked", false, null,
      () => !((S.houses[ev.house] || {}).zones || [])[ev.zone]?.pest);
    camTo(ev.house);
  } else if (ev.type === "sprayed") toast(t("Sprayed: the bugs are gone"));
  else if (ev.type === "birds") {
    flocks.push({h: ev.house, z: ev.zone, t0: performance.now()});
    guide(t("Birds are pecking the ripe {crop}! A scarecrow from the market keeps them off.", {crop: cropName(ev.crop).toLowerCase()}), "nervous");
  } else if (ev.type === "birds_scared") {
    flocks.push({h: ev.house, z: ev.zone, t0: performance.now(), scared: true});
    once1("scared", t("Ha! The scarecrow sent the birds packing."), "laugh");
  } else if (ev.type === "auto_harvest" && ev.kg > 0) {
    const [bx, by] = bedXY(ev.house, ev.zone);
    burst(bx, by, [META.crops[ev.crop].colour, LEAF[ev.crop], "#f2c14e"]);
    floaters.push({text: `+${ev.coins}`, x: bx - 20, y: by - 2, t0: performance.now()});
    once1("robot", t("The harvest robot picked a ripe bed for you."), "happy");
  } else if (ev.type === "seed_gift") guide(t('Bu Sari left {n} packets of kangkung seed at the gate, with a note: "Pay me back in eggs one day."', {n: num(ev.n)}), "starstruck");
  else if (ev.type === "used") toast(t("{item}!", {item: META.items.find(i => i.id === ev.item).title}));
  else if (ev.type === "boost_end") toast(t("{item} wore off", {item: META.items.find(i => i.id === ev.item).title}));
  else if (ev.type === "lost") guide(t("Oh no, we lost a crop. Its health ran out. Clear the bed and try a crop that suits the house."), "crying");
}
const nameOf = id => (META.tools.find(x => x.id === id) || META.parts.find(x => x.id === id)).title;
function once1(key, line, m) { if (!tipsSeen.has(key)) { tipsSeen.add(key); guide(line, m); } }

// ---------------------------------------------------------------- panels (open by clicking the equipment)
const kv = (l, k, cls = "") => `<div class="${cls}"><span>${l}</span><b data-k="${k}"></b></div>`;
const notify = (it, fallback) => window.Notify ? Notify.push(it) : fallback();   // story news: one card at a time (notify.js)
function toast(msg, cls) {
  const d = document.createElement("div"), T = $("toast"), G = $("guide"); d.textContent = msg; d.onclick = () => d.remove(); T.appendChild(d);
  while (T.children.length > 2) T.firstElementChild.remove();   // two at most: a burst never covers the farm
  if (cls) d.className = cls;
  const gb = G.getBoundingClientRect();     // phones: when the speech card is up in the middle, the notice goes just under it
  T.style.top = !G.classList.contains("min") && getComputedStyle(G).position === "fixed" && gb.top < innerHeight / 2 ? `${Math.round(gb.bottom + 4)}px` : "";
  if (window.Notify) Notify.place();        // a story card up: it moves clear of the notice
  setTimeout(() => d.remove(), cls === "pencil" ? 5200 : 2600);   // Grandpa's margin notes are longer: time to read them
}
// menus that fill the window, in the one order the menu strip and the dock share (the dock shows farm, story, market, map, trees, more)
const BIG = {farm: ["book", t("Farm book")], story: ["story", t("Story")], market: ["bag", t("Market")], map: ["map", t("Map")], trees: ["tree", t("Trees")],
             neighbours: ["heart", t("Neighbours")], shroom: ["oyster_i", t("Mushrooms")], calendar: ["calendar", t("Calendar")], order: ["basket", t("Orders")], more: ["gear", t("More")],
             bus: ["bus", t("Village bus")]};
const WIDE = {home: 1, city: 1, seeds: 1, about: 1, install: 1};   // centred windows with no menu strip
function openPop(type, h = 0, z = 0) {
  const el = $("pop"), was = el.hidden ? null : pop && pop.type;
  pop = {type, h, z}; storyFresh = null; const big = type in BIG, wide = type in WIDE;
  el.classList.toggle("big", big || wide); el.classList.toggle("wide", wide);
  $("popShade").classList.toggle("clear", !big && !wide); $("popShade").hidden = false;   // a tap outside closes every window
  el.hidden = false; el.dataset.key = "";
  if (was !== type) $("popBody").scrollTop = 0;
  renderPop();
  // a big or wide window is modal; a side window keeps the clear shade (a tap outside closes it) but leaves the farm and the HUD alive
  const modal = big || wide;
  if (window.UI && (!UI.layer.has("pop") || el.dataset.modal !== String(modal))) { el.dataset.modal = String(modal); UI.layer.push("pop", {el, close: closePop, inert: modal ? "auto" : false}); }
  if (window.Notify) Notify.refresh();
}
function closePop() {
  pop = null; storyFresh = null; $("pop").hidden = true; $("popShade").hidden = true;
  if (window.UI) { UI.state("indoors", scene.startsWith("in:")); UI.layer.pop("pop"); }   // the state call re-syncs the body classes first,
  if (window.Notify) Notify.refresh();                                                     // so the opener (a dock button) is shown again when focus goes back
}
$("popShade").onclick = () => closePop();

function spRow(h, name, label) {
  const house = S.houses[h], m = META.setpoints.find(s => s.name === name);
  if (house.parked.includes(name)) {
    const up = META.upgrades.find(u => u.parks.includes(name));
    return `<div class="parked">${esc(t("{setting}: not installed.", {setting: label}))} ${ico("lock")} ${esc(t("{upgrade} in the farm book.", {upgrade: up.title}))}</div>`;
  }
  return `<label>${esc(label)}<b data-k="sp:${name}"></b>
    <input type="range" data-sp="${name}" data-h="${h}" min="${m.lo}" max="${m.hi}" step="${1 / m.scale}" aria-label="${esc(label)}"></label>`;
}
const DIAG_ASM = {water: "p201", feed: "tka", climate: "vent", beds: null};    // the part a panel's Investigate opens on
const investigate = h => ({label: t("Investigate ▸"), run: () => window.Diagnose && Diagnose.open(h)});
function diag(h, group) {
  const tr = S.farm.trouble;
  if (!tr || tr.house !== h) return {html: "", key: ""};
  const c = S.houses[h].challenge, hv = {house: META.house_names[h]};
  const kind = {roadblock: t("ROADBLOCK IN {house}", hv), problem: t("PROBLEM IN {house}", hv), practice: t("PRACTICE IN {house}", hv)}[tr.kind];
  const asm = group === "beds" && pop ? `z${pop.z + 1}` : group ? DIAG_ASM[group] : "cab";
  let html = `<div class="diag"><h3>${esc(kind)}</h3>`;
  if (tr.kind === "roadblock") html += `<div class="note">${esc(t("{title} gets built when you find it.", {title: tr.title}))}</div>`;
  html += `<div class="note">${esc(t("Open the greenhouse scene: check the parts the way a technician would (look, listen, meter, test run…), then name the part and how it failed."))}${c.n ? " " + esc(tn("Notebook: {n} check.", "Notebook: {n} checks.", c.n, {n: num(c.n)})) : ""}</div>
    <div class="row"><button class="btn sm go" data-act="investigate" data-v="${asm || ""}">${esc(t("Investigate ▸"))}</button>
    <button class="btn sm bad" data-act="quit">${esc(tr.kind === "problem" ? t("Call the technician (−{n})", {n: num(META.callout_fee)}) : t("Give up"))}</button></div></div>`;
  return {html, key: JSON.stringify([tr, c.n, asm])};
}
let FT = {};
const need = (id, have) => `<span class="badge ${have ? "ok" : "bad"}">${have ? "✔" : "✘"} ${esc(nameOf(id))}</span>`;
function needsList(tools, parts) {
  const f = S.farm;
  return tools.map(t => need(t, f.tools.includes(t))).join("") + parts.map(x => need(x, f.parts[x] > 0) + (f.parts[x] > 1 ? `<span class="small">×${f.parts[x]}</span> ` : "")).join("");
}
function repairs(h, group) {
  const list = S.farm.repairs.filter(r => r.house === h && (!group || [].concat(group).includes(groupOf(r.fault))));
  const html = list.map(r => `<div class="diag"><h3>${esc(t("REPAIR: {fault}", {fault: FT[r.fault].title}))}</h3>
    <div class="note">${t("Needs: {list}", {list: needsList(r.tools, r.parts) || esc(t("nothing but your hands"))})}</div>
    <div class="row"><button class="btn sm go" data-act="repair" data-h="${h}" data-v="${r.fault}" ${r.missing.length ? "disabled" : ""}>${esc(t("Repair"))}</button>
    ${r.missing.length ? `<button class="btn sm" data-act="open" data-v="market" data-tab="tools">${esc(t("Market"))}</button>` : ""}
    <button class="btn sm warn" data-act="hire" data-h="${h}" data-v="${r.fault}" ${S.farm.coins < META.tech_fee ? "disabled" : ""}>${esc(t("Hire the technician (−{n})", {n: num(META.tech_fee)}))}</button></div></div>`).join("");
  return {html, key: JSON.stringify([list, S.farm.coins >= META.tech_fee])};
}

// ---------------------------------------------------------------- picture cards for the big menus
const pic = src => `<img src="${src}" alt="">`;
const charPic = (outfit, m = "happy") => SHEETS.includes(outfit) ? `<span class="char" style="background-image:url(img/${outfit}/${m}.png)"></span>`
  : `<img src="${Farmer.sprite(outfit, "down", "idle", 0, "").toDataURL()}" alt="" style="image-rendering:pixelated">`;   // no portrait drawn yet: the walking sprite
function card({pic: pc = "", title, desc = "", price = null, tag = "", tagc = "", cls = "", why = "", acts = "", attrs = ""}) {
  return `<div class="card ${cls}" ${attrs}>${tag ? `<span class="tag ${tagc}">${tag}</span>` : ""}<div class="pic">${pc}</div><b>${esc(title)}</b>
    ${desc ? `<span class="desc">${desc}</span>` : ""}${price != null ? `<span class="price">${ico("coin")} ${num(price)}</span>` : ""}
    ${why ? `<span class="why">${why}</span>` : ""}${acts ? `<div class="acts">${acts}</div>` : ""}</div>`;
}
const shopIcon = id => id.startsWith("up:") ? icoSrc({solar: "sun", fog: "cloud"}[id.slice(3)] || id.slice(3))
  : id.startsWith("land:") ? icoSrc(PLOT_ICON[id.slice(5)] || "map") : id.startsWith("house:") ? icoSrc("paint:" + (S.farm.style.paint || "white"))
  : id.startsWith("pen:") ? icoSrc({coop: "hen", pigs: "pig", barn: "cow", pasture: "sheep"}[id.slice(4)] || "house")
  : id.startsWith("bed:") ? cropIconURL(S.farm.crops[0] || "kangkung") : icoSrc("house");
const PLOT_ICON = {home: "house", gh1: "paint:white", gh2: "paint:green", gh3: "paint:blue", coop: "hen", barn: "cow", pasture: "sheep", pond: "fish_i", orchard: "mango_i"};
function vehiclesHtml() {              // the Farm book's vehicles (update 5)
  const f = S.farm, cards = Object.entries(META.vehicles).map(([id, v]) => {
    const own = f.vehicles.includes(id), why = own ? "" : f.vehicle_locks[id] || (f.coins < v.cost ? t("Needs {n} more coins", {n: num(v.cost - f.coins)}) : "");
    return card({pic: pic(icoSrc(id)), title: v.title, desc: esc(v.desc), price: own ? null : v.cost,
      tag: own ? t("✔ Yours") : `LV${v.level}`, tagc: own ? "" : v.level > f.level ? "lock" : "lv", cls: own ? "owned" : why ? "locked" : "ready", why,
      acts: own ? (id === "car" ? `<button class="btn sm go" data-act="open" data-v="city">${esc(t("Drive to Gawalo"))}</button>` : "")
        : `<button class="btn sm go" data-act="vehicle" data-v="${id}" ${why ? "disabled" : ""}>${esc(t("Buy"))}</button>`});
  }).join("");
  return `<h3>${ico("car")} ${esc(t("VEHICLES"))}</h3><div class="cards">${cards}</div>`;
}
function venturesHtml() {              // the Farm book's endeavours: the empang and the petting zoo (update 4)
  const f = S.farm, V = META.ventures, g2 = f.guests, partner = f.story.keeps.includes("budi_partner");
  const cards = Object.entries(V).map(([id, v]) => {
    const own = f.ventures.includes(id), cost = f.venture_cost[id];
    const why = own ? "" : f.venture_locks[id] || (f.coins < cost ? t("Needs {n} more coins", {n: num(cost - f.coins)}) : "");
    const fish = id === "jetty" && own;
    return card({pic: pic(icoSrc(id === "zoo" ? "goat" : id)), title: v.title,
      desc: esc(v.desc) + (!own && partner ? `<span class="needs">${esc(t("Pak Budi pays half"))}</span>` : ""),
      price: own ? null : cost, tag: own ? t("✔ Open") : `LV${v.level}`, tagc: own ? "" : v.level > f.level ? "lock" : "lv",
      cls: own ? "owned" : why ? "locked" : "ready", why: fish && !(f.ranch.pond && f.ranch.pond.n) ? t("Stock the pond to fish") : fish && f.today.fished ? t("You've fished today") : why,
      acts: fish ? `<button class="btn sm go" data-act="gofish" ${f.today.fished || !(f.ranch.pond && f.ranch.pond.n) ? "disabled" : ""}>${esc(t("Go fishing"))}</button>`
        : own ? "" : `<button class="btn sm go" data-act="venture" data-v="${id}" ${why ? "disabled" : ""}>${esc(t("Build"))}</button>`});
  }).join("");
  const tally = f.ventures.some(v => v !== "jetty") ? `<div class="small">${esc(tn("So far: {anglers} anglers, {visitors} zoo visitors ({n} school trip), {coins} coins.",
      "So far: {anglers} anglers, {visitors} zoo visitors ({n} school trips), {coins} coins.", g2.school, {anglers: num(g2.anglers), visitors: num(g2.visitors), n: num(g2.school), coins: num(g2.earned)}))}</div>` : "";
  return `<h3>${ico("fish_i")} ${esc(t("THE EMPANG AND THE PETTING ZOO"))}</h3>
      <div class="small">${esc(t("Visitors pay every morning: most at weekends (the last two days of each season), anglers mostly in the dry season, nobody in a storm."))}</div>
      ${tally}<div class="cards">${cards}</div>`;
}
function machinesHtml() {               // the Farm book's machines and hired hands (update 3)
  const f = S.farm, M = META.machines, cov = f.coverage, done = Object.values(cov).filter(Boolean).length;
  const areas = Object.entries(META.areas).map(([k, t]) => `<span class="${cov[k] ? "got" : ""}">${cov[k] ? "✔" : "○"} ${esc(t)}</span>`).join("");
  const mc = Object.entries(M).map(([id, m]) => {
    const own = id in f.machines, why = own ? "" : f.machine_locks[id] || (f.coins < m.cost ? t("Needs {n} more coins", {n: num(m.cost - f.coins)}) : "");
    return card({pic: pic(icoSrc(id)), title: m.title, desc: `${esc(m.desc)}<span class="needs">${esc(META.areas[m.area])}</span>`,
      price: own ? null : m.cost, tag: own ? (f.machines[id] ? t("✔ On") : t("Off")) : `LV${m.level}`, tagc: own ? "" : m.level > f.level ? "lock" : "lv",
      cls: own ? "owned" : why ? "locked" : "ready", why,
      acts: own ? `<button class="btn sm" data-act="machine" data-a="toggle" data-v="${id}">${esc(f.machines[id] ? t("Switch off") : t("Switch on"))}</button>`
        : `<button class="btn sm go" data-act="machine" data-a="buy" data-v="${id}" ${why ? "disabled" : ""}>${esc(t("Buy"))}</button>`});
  }).join("");
  const sc = Object.entries(META.staff).map(([id, s]) => {
    const hired = f.staff.includes(id), promised = f.story.keeps.includes(s.promise);
    const why = hired ? (f.paid.includes(id) ? "" : t("Stayed home today: no wage")) : !promised ? t("Finish their story first") : f.coins < s.wage ? t("Needs {n} coins for the first day", {n: num(s.wage)}) : "";
    return card({pic: pic(Portrait.has(id) ? Portrait.url(id) : icoSrc("heart")), title: t("{name}, {job}", {name: s.name, job: s.job.toLowerCase()}),
      desc: `${esc(s.desc)}<span class="needs">${esc(t("{n} coins a day", {n: num(s.wage)}))}</span>`, tag: hired ? t("✔ Hired") : promised ? t("Promised") : "", tagc: "lv",
      cls: hired ? "owned" : why ? "locked" : "ready", why,
      acts: hired ? `<button class="btn sm bad" data-act="staff" data-a="dismiss" data-v="${id}">${esc(t("Let go"))}</button>`
        : `<button class="btn sm go" data-act="staff" data-a="hire" data-v="${id}" ${why ? "disabled" : ""}>${esc(t("Hire"))}</button>`});
  }).join("");
  const log = f.auto_log.length ? `<div class="autolog small">${f.auto_log.slice(0, 6).map(l => `<div>${esc(l)}</div>`).join("")}</div>` : "";
  return `<h3>${ico("robot")} ${esc(t("MACHINES AND HANDS"))} <span class="count">${esc(t("{done} / {total} run themselves", {done: num(done), total: num(Object.keys(cov).length)}))}</span></h3>
      <div class="small">${esc(t("Do it all by hand at first. Each machine takes one chore off you for good, using supplies from the shed; each hand takes a whole job for a daily wage."))}</div>
      <div class="areas small">${areas}</div>${log}
      <div class="cards">${mc}</div><div class="cards">${sc}</div>`;
}
function shopCard(it, desc = "") {
  const f = S.farm, blocked = (it.locked_by || []).length || it.level > f.level;
  const why = (it.locked_by || []).length ? t("Build {upgrades} first", {upgrades: it.locked_by.map(upTitle).join(t(" and "))}) :
    it.level > f.level ? t("Needs level {n}", {n: num(it.level)}) : it.cost > f.coins ? t("Needs {n} more coins", {n: num(it.cost - f.coins)}) :
    it.missing.length ? t("Get the missing tools or parts at the market") : f.trouble ? t("Sort out the problem first") : "";
  const needs = needsList(it.tools, it.parts);
  return card({pic: pic(shopIcon(it.id)), title: it.title, desc: esc(desc) + (needs ? `<span class="needs">${needs}</span>` : ""), price: it.cost,
    tag: `LV${it.level}`, tagc: it.level > f.level ? "lock" : "lv", cls: blocked ? "locked" : it.ok ? "ready" : "", why,
    acts: `<button class="btn sm ${it.ok ? "go" : ""}" data-act="build" data-v="${it.id}" ${it.ok ? "" : "disabled"}>${esc(it.roadblock ? t("Clear") : t("Build"))}</button>`});
}
const HOUSE_PIC = {};
function housePic(L) {                  // the farmhouse of level L, drawn with the farm's own sprite code
  if (!HOUSE_PIC[L]) {
    const c = canvas2(124, 86), hw = HOUSE_WIN;
    drawInto(c, () => { R(0, 0, 124, 60, "#8fd0f0"); R(0, 60, 124, 26, "#5f9e48"); R(0, 60, 124, 2, "#4c8a3a"); g.translate(-146, -2); farmhouse(0, L); });
    HOUSE_WIN = hw; HOUSE_PIC[L] = c.toDataURL();
  }
  return HOUSE_PIC[L];
}
const npcName = id => (META.neighbours.find(n => n.id === id) || {}).name || id;
const NB_TALK = {
  sari: {greet: [t("Oh, the new farmer with the computer greenhouse! I'm Sari, I grow rice past the road."), t("Good morning! Your kangkung looks greener than mine this week."),
                 t("There you are, my friend! I came for coffee and brought advice.")],
         chat: [t("Water early, before the sun gets proud. Plants drink better in the cool."), t("When the wet season comes, keep the drains clear or the beds go sour."),
                t("My grandmother read the rain from the ants. You have a PLC. Both work, mostly."), t("Pests love tired plants. Keep them fed and they fight back.")],
         ask: t("Could you help me? I need {what} by day {day}. I'll pay you fairly."), thanks: t("You saved my week! Come by the paddies for rice any time.")},
  darto: {greet: [t("Pak Darto, from the grove up the hill. Mind the bees, they're friendlier than they look."), t("Ah, good. Your flowers kept my bees busy all morning."),
                  t("My favourite neighbour! The bees say hello too.")],
          chat: [t("Bees work harder when something flowers in every season."), t("A strong colony sets more fruit. Your tomatoes will thank them."),
                 t("Mangoes like a dry spell before they flower. Patience pays."), t("Never open a hive in a storm. Or a fuse box, Yuni says.")],
          ask: t("My customers want more than I have. Could you find {what} for me by day {day}?"), thanks: t("Wonderful! The bees and I are in your debt.")},
  yuni: {greet: [t("Yuni, electrician. I heard your greenhouse runs on a real PLC. Can I peek in the cabinet?"), t("Hi again! Any trips on that pump today?"),
                 t("My favourite control panel and my favourite farmer, in one place.")],
         chat: [t("If a motor trips, measure all three phases. One loose terminal cooks the rest."), t("Calibrate against a reference, never against a guess."),
                t("Interlocks are there to say no. Listen to them before you blame them."), t("A clean cabinet is a happy cabinet. Dust and damp are the real enemies.")],
         ask: t("Quick favour? A client of mine wants {what} by day {day}. I'll pass on what they pay."), thanks: t("Perfect, they'll be thrilled. You're a lifesaver!"),
         act: t("You hold the ladder while Yuni rewires the street lamp. \"Phase, neutral, earth. Done. Thanks, partner!\"")},
  faogoli: {greet: [t("Ya'ahowu! Welcome to Molaö, young farmer. I am Faogöli, the Sotali here. Sit, drink the water first."), t("Ya'ahowu! You walk the road more often now. Good. A village is its people."),
                    t("Ya'ahowu, child of the village. You are one of us now.")],
            chat: [t("Every one of us carried a stone up the Löwatö and said a promise out loud. Your stone is that greenhouse."), t("The old houses stand on posts and braces, so when the earth shakes the house dances. Build like that."),
                   t("The stones in the square remember every feast. Each was raised by someone who gave more than he took."), t("Listen to the sea in the morning. If it is loud, the rain is two days away.")],
            ask: t("The feast needs {what} by day {day}. Can the new farmer help the village?"), thanks: t("The village will remember this. Ya'ahowu!"),
            act: t("Ama Faogöli tells the story of Sowaya and the first stone of the Löwatö, and why nobody stands on the top one. It takes all afternoon. It is worth it.")},
  yasokhi: {greet: [t("Ya'ahowu! Come, come, sit on the porch. Ina is making ginger tea. The grandchildren are here from Gawalo!"), t("Ah, our farmer friend! Rozi won't stop asking about your tractor. We told him you don't have one."),
                    t("Our favourite visitor! Ina saved you the biggest piece of cake.")],
            chat: [t("Rozi wants to be a pilot. Lina wants to be a farmer like you. We said both are fine, as long as they visit."), t("In my day we read the river: brown water, rain up the hill. Still true."),
                   t("Ina says compost is love you can dig. Forty years married, she's never been wrong."), t("The kite string is mine from 1978. The kite is new. Well, newer.")],
            ask: t("Ina wants to cook for the grandchildren: could you bring {what} by day {day}?"), thanks: t("Bless you! Rozi, Lina, say thank you to the farmer!"),
            act: t("Rozi holds the string, Lina runs, and the kite climbs on the sea breeze until it's a red dot over the river. Ina claps from the porch.")},
  dodo: {greet: [t("Ya'ahowu! Ama Dodo, from the harbour. My boy here is Dodo. Yes, named after me. I'm Dodo's father, so I'm Ama Dodo."), t("Ah, the farmer! The fish are biting today. Well, they were. Then Dodo sang."),
                 t("My friend! Sit on the jetty, the evening is the best part.")],
         chat: [t("Talewu bay is calm, but past the point it's the open ocean. Respect it."), t("Little Dodo can tie six knots already. Captain one day, he says. I believe him."),
                t("Fish keep best with ice and shade. Like farmers."), t("When the swell comes from the south-west, stay home and mend the nets.")],
         ask: t("A boat from the city wants {what} by day {day}. Can you help a fisherman out?"), thanks: t("Thank you! There's always a fish for you at my stall."),
         act: t("You sit on the jetty with Ama Dodo and little Dodo. Two catfish later, Dodo declares himself captain of the jetty.")},
  zebua: {greet: [t("Ya'ahowu! Pak Zebua. Cows, pigs, hens, and Ita, who runs all of them really."), t("Back again! Ita says your hens look healthier than ours. She's competitive."),
                  t("Our friend from up the road! The pigs know your footsteps now.")],
          chat: [t("A pig is a savings account with ears. The bank in Gawalo has no ears."), t("Cows like a routine: same time, same place, same song. Ita sings to them."),
                 t("Clean water every day. Sick animals cost more than clean buckets."), t("Hay in the dry season, fresh grass in the wet. Don't let them get fat and lazy. Like me.")],
          ask: t("We're short for the market: could you bring {what} by day {day}?"), thanks: t("Ita says you're officially part of the ranch now."),
          act: t("Ita shows you how to milk without getting kicked. You only get kicked once. Two litres of fresh milk go in your basket.")},
  hendra: {greet: [t("Welcome, welcome! Koh Hendra, from the city. Anything you want, I can get. For a price, of course."), t("My best customer! I have new paint in, very modern, very city."),
                   t("Ah, my friend and partner! For you, the friends' price. Almost.")],
           chat: [t("In the city they pay double for anything that says 'organic'. You should put a label on everything."), t("Buy when everyone is selling, sell when everyone is buying. That's the whole secret."),
                  t("The bus brings customers, the boat brings stock. Molaö is the middle of the world, if you think about it."), t("I tell Ina Mawar my prices are fair. She laughs. We're good friends.")],
           ask: t("A buyer in the city wants {what} by day {day}. I take a small cut, you take the rest. Deal?"), thanks: t("Pleasure doing business! Come back soon.")},
  mawar: {greet: [t("Ya'ahowu! Ina Mawar, best stall at Pasar Molaö. Don't tell the others."), t("There's my farmer! Your chilies sold out before ten yesterday."),
                  t("Sit down, have a coffee. I've got news, and some of it's even true.")],
          chat: [t("Koh Hendra buys at my price and sells at his. I let him think I don't notice."), t("Market day is gossip day. I heard Pak Jeremi drove his tractor into the river. Again."),
                 t("Fresh in the morning, cheaper by afternoon. Come early or come late, never at noon."), t("Rice up, chili down, fish steady. That's this week. Ask me again tomorrow.")],
          ask: t("My regulars want {what} by day {day}. Can you bring it to my stall?"), thanks: t("You're a treasure! Your spot at the market is always free.")},
  jeremy: {greet: [t("Ya'ahowu! Jeremi Gulö. Thirty years on the radio in Medan, now I farm. It's going brilliantly, according to me."), t("Ah, the farmer with the computer! I've ordered a bigger tractor. Don't tell anyone."),
                   t("My friend! Come and look at Si Gajah. She's MAGNIFICENT. She doesn't fit anywhere.")],
           chat: [t("I bought a farm, then I found out what a farm is. My wife says the order was wrong."), t("Si Gajah came secondhand from a palm plantation. Fourth owner. The first one who ever loved her."),
                  t("My farm shop is the best farm shop in the world. I announced it on the radio, so it's official."), t("The man at the bank says farming loses money. The man at the bank has never driven Si Gajah.")],
           ask: t("The farm shop needs {what} by day {day}, and I've run out. Again. Help?"), thanks: t("Brilliant! You're the best neighbour in the world. I'll announce it.")},
  ndruru: {greet: [t("Ya'ahowu! Pak Ndruru, the post. If it has a stamp, I've carried it."), t("A letter for you? Not today. Tomorrow, maybe. Your grandmother writes a lot."),
                   t("My friend! I saved you the best gossip. And a stamp.")],
           chat: [t("Thirty-one years on the post bike. She coughs, I cough, we get there."), t("Your grandmother's handwriting is the neatest on Hulayo. I can read it from the bike."),
                  t("Never deliver to the Zebuas at milking time. Ita throws things."), t("I know who writes to whom. I never tell. Well. Rarely.")],
           ask: t("My sister in Talewu wants {what} by day {day}. She'll pay, and stop phoning me."), thanks: t("You're faster than the post! Don't tell anyone I said that.")},
  lase: {greet: [t("Ya'ahowu! Pendeta Lase, from Gereja Molaö. You're the Mendrofa grandchild? Welcome to Molaö."), t("Good morning! The choir is short of tenors, if you can sing."),
                 t("My friend! Come and sit in the shade of the church a while.")],
         chat: [t("The parish book goes back to 1912. Half of Molaö is in it, and the other half is in Pak Imam's."), t("On Sunday the singing carries to the harbour, and the call to prayer carries back."),
                t("Your grandfather and I disagreed about God and agreed about pumps. We were good friends."), t("Rest is part of work. Even your greenhouse rests at night.")],
         ask: t("The church kitchen needs {what} by day {day} for the Sunday meal. Can you help?"), thanks: t("Bless you! The whole congregation will eat well.")},
  zalukhu: {greet: [t("Assalamualaikum! Pak Zalukhu, imam at Masjid Talewu. You're welcome here. Sit, rest out of the sun."), t("Good to see you, farmer. The boats are in early today."),
                    t("My friend! Come, the tea is still hot.")],
            chat: [t("On Friday the whole harbour comes. The singing from the church in Molaö, the call from here: that's the north coast."), t("Ama Dodo prays here before he takes the boat out. Then he blames the weather anyway."),
                   t("Your grandparents' nikah is in my book. Your grandfather was late: he was mending our pump."),
                   t("Patience is a farmer's prayer. You plant, you wait, you thank."), t("The harbour has quarrels, like any family. We settle them over food.")],
            ask: t("The harbour families need {what} by day {day}. Could you share some?"), thanks: t("Alhamdulillah. The whole harbour thanks you.")},
  ernita: {greet: [t("Hello! Bu Ernita, I teach at SD Molaö. The children talk about your greenhouse every day."), t("Good morning! Rozi asked if your PLC can do his homework."),
                   t("My friend! Come and see the school garden, it's growing.")],
           chat: [t("Plants need water, light and food. So do children, and teachers."), t("I grew up in Tanjung Faya, in the south. We leap, we don't carry. I came here for one year, eleven years ago."),
                  t("Lina wants to be a pilot, Rozi a tractor. We're working on Rozi."), t("A school garden teaches patience. Mostly to me.")],
           ask: t("The school lunch needs {what} by day {day}. Could the farm help?"), thanks: t("Thank you! Twenty children say thank you. Loudly.")},
  rina: {greet: [t("Hello! I'm dr. Rina, at the Puskesmas. Wear a hat in this sun, please."), t("Good morning! Drinking water? Good. Drink more."),
                 t("My friend! Sit, I'll take your blood pressure. It's a hobby.")],
         chat: [t("Sunburn, a cut from a sickle, a cough: that's a normal Tuesday."), t("Drink water out there. Your PLC can't do that for you."),
                t("In Medan I saw a hundred patients a day. Here I see thirty and know all their grandmothers."), t("Pak Jeremi came in with a tractor bruise. Again.")],
         ask: t("The clinic needs {what} by day {day} for the patients. Can you spare it?"), thanks: t("Thank you! Doctor's orders: take the afternoon off.")},
  budi: {greet: [t("Budi Santoso, Santoso Coastal Resorts. Lovely land you have. Very lovely."), t("Ah, the farmer. Still not selling? Kopi?"),
                 t("My friend! Sit, sit. The kopi here is better than Jakarta's, don't tell Jakarta.")],
         chat: [t("Sea view, flat land, a road. In Jakarta that's a fortune."), t("My company builds resorts. Pools, villas, a golf course. You'd hardly see the farm."),
                t("My father farmed in Java. I swore I'd never get mud on my shoes. Look at my shoes now."), t("Everyone has a price. I'm still finding yours.")],
         ask: t("My office wants {what} by day {day}, for a meeting. Local is fashionable. Help?"), thanks: t("Excellent. You'd make a fine businessman. Think about it.")},
  halawa: {greet: [t("Ya'ahowu! Pak Halawa, bus driver. Molaö, Talewu, Fanuwö and your farm road. Hop on!"), t("Morning! Bus is on time today. Don't get used to it."),
                   t("My friend! Front seat's yours. Best view on the island.")],
           chat: [t("Thirty years on this road. I know every pothole by name."), t("The bus waits for no one. Except Ina Yasokhi. Everyone waits for Ina Yasokhi."),
                  t("Best stretch? Talewu harbour at sunset. Worst? Behind Pak Jeremi's tractor."), t("If you hear a horn three times, it's me saying hello.")],
           ask: t("My wife wants {what} by day {day}. Could you help me keep the peace?"), thanks: t("You've saved my marriage. Ride free any time. Well, almost.")},
};
Object.assign(NB_TALK.hendra, {act: t("You sort the new stock with Koh Hendra: city crates to the left, local to the right. He counts the till twice and pays you anyway.")});
Object.assign(NB_TALK.mawar, {act: t("You serve the lunchtime rush at Ina Mawar's stall. \"Not bad! Come back tomorrow, I'll teach you to haggle.\"")});
Object.assign(NB_TALK.halawa, {act: t("You ride up front and call every stop. Pak Halawa honks twice at the bridge, for luck.")});
NB_TALK.sari.act = t("You wade into the paddy behind Bu Sari, pushing seedlings into the mud in neat rows. Your back aches. Your rows are crooked. She says they're perfect.");
NB_TALK.darto.act = t("Pak Darto lifts a frame of honeycomb in the sun. You taste it straight from the comb. He sends you home with a jar for your tea.");
NB_TALK.jeremy.act = t("You hold the choke while Pak Jeremi turns the key. Si Gajah coughs, roars, and drives straight through his own hedge. He calls it a triumph.");
Object.assign(NB_TALK.ndruru, {act: t("You sort the post with Pak Ndruru: Molaö, Talewu, Fanuwö, and a parcel for the Mendrofa farm. He winks.")});
Object.assign(NB_TALK.lase, {act: t("You sing with the choir. Badly, but loudly. Pendeta Lase says that's the right way round.")});
Object.assign(NB_TALK.zalukhu, {act: t("You mend nets on the harbour wall with Pak Zalukhu. He sends you home with a fish the fishermen didn't want.")});
Object.assign(NB_TALK.ernita, {act: t("You help Bu Ernita with the class: twenty children, one watering can, and a lot of opinions.")});
Object.assign(NB_TALK.rina, {act: t("You hand dr. Rina bandages and keep the queue moving. Nobody faints. A good day.")});
Object.assign(NB_TALK.budi, {act: t("You drink a kopi with Pak Budi. He talks about golf courses. You talk about tomatoes. He pays.")});
const WHO_NEAR = () => scene.startsWith("in:") ? Interior.who() : scene === "village" ? (Village.people().find(p => p.shown && Math.hypot(Farmer.pos().x - p.x, Farmer.pos().y - p.y) < 60) || {}).id : Farmer.visitor();
// the coast map: the village, and east of it along the farm road your own farm, at the same scale, drawn from the farm itself like the village is.
// The village road at y 830 runs on into the farm's own lane between its middle and bottom rows.
const FARM_MAP = {fx: 1690, fy: 830 - (2 * (PH + ROAD) + ROAD / 2), fs: 1, get right() { return this.fx + WORLD_W + 120; }};
const farmOnMap = (x, y) => [FARM_MAP.fx + x * FARM_MAP.fs, FARM_MAP.fy + y * FARM_MAP.fs];
let coastCache = null, coastKey = "";
function farmPicture(m) {                  // the farm as the game draws it, by daylight, with m pixels of its verge round it, the outer edge fading out
  const c = canvas2(WORLD_W + 2 * m, WORLD_H + 2 * m), vw = VW, vh = VH, t = performance.now();
  VW = c.width; VH = c.height; FROZEN = true;
  try {
    paintOn(c, () => {
      ground(t, -m, -m);
      for (const pid of Object.keys(META.plots)) { const [ox, oy] = plotXY(pid); g.save(); g.translate(ox + m, oy + m); g.beginPath(); g.rect(-4, -4, PW + 8, PH + 8); g.clip(); drawPlot(t, pid); g.restore(); }
    });
  } finally { VW = vw; VH = vh; FROZEN = false; }
  const x = c.getContext("2d"); x.globalCompositeOperation = "destination-out";
  for (const [x0, y0, x1, y1] of [[0, 0, m, 0], [c.width, 0, c.width - m, 0], [0, 0, 0, m], [0, c.height, 0, c.height - m]]) {
    const gr = x.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
  }
  return c;
}
function coastURL() {
  const V = Village, f = S.farm, key = JSON.stringify([f.land, S.houses.length, green(), S.day, f.level, Object.keys(f.ranch), f.style, f.world, f.shroom && f.shroom.built]);
  if (coastCache && key === coastKey) return coastCache;
  coastKey = key;
  const k = 0.42, pad = V.pad, TW = FARM_MAP.right + pad, TH = V.H + 2 * pad, m = canvas2(Math.round(TW * k), Math.round(TH * k)), E = canvas2(m.width, m.height);
  const vm = V.mapCanvas(), vx = vm.getContext("2d").getImageData(vm.width - 3, 0, 1, vm.height).data;
  let coastY = 150; for (let y = 0; y < vm.height; y++) { if (vx[y * 4] > vx[y * 4 + 2]) { coastY = y / k - pad; break; } }   // where the village's east edge leaves the sea
  const [ox, oy] = farmOnMap(0, 0), ry = 830, x0 = V.W - 60;
  const W2 = V.wilds(x0, TW - pad, coastY, [[ox - 30, oy - 30, WORLD_W + 60, WORLD_H + 60], [V.W - 30, ry - 16, ox - V.W, 32], [ox + WORLD_W, ry - 16, TW, 32]]);
  const ex = E.getContext("2d"); ex.imageSmoothingEnabled = true; ex.imageSmoothingQuality = "high";
  ex.drawImage(W2, (x0 + pad) * k, 0, W2.width * k, W2.height * k);
  ex.globalCompositeOperation = "destination-in";                                      // fade it in over the village map's own edge
  const gr = ex.createLinearGradient((V.W - 50 + pad) * k, 0, (V.W + 10 + pad) * k, 0); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "#000"); ex.fillStyle = gr; ex.fillRect(0, 0, E.width, E.height);
  const F = farmPicture(24);
  paintOn(m, () => {
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(vm, 0, 0); g.drawImage(E, 0, 0);
    g.save(); g.scale(k, k); g.translate(pad, pad);
    g.drawImage(F, ox - 24, oy - 24);
    for (const road of [[[V.W - 20, ry], [ox + 2, ry]], [[ox + WORLD_W - 2, ry], [TW, ry]]]) {     // the main road: out of the village, past your house, on east to the city
      const st = (w, c) => { g.beginPath(); g.moveTo(...road[0]); g.lineTo(...road[1]); g.lineWidth = w; g.strokeStyle = c; g.lineCap = "butt"; g.stroke(); };
      st(22, "#b8a878"); st(19, "#8a8a80"); st(17, "#3a3d42"); st(16, "#5d6064"); st(13, "#d8d4c4"); st(11, "#5d6064");
      g.setLineDash([8, 10]); st(1.5, "#e8e4d0"); g.setLineDash([]);
    }
    g.restore();
  });
  return coastCache = m.toDataURL();
}
function declutterMap(box) {           // labels on the coast map: nudge overlapping ones up or down, hide minor ones that can't fit
  const pins = [...box.querySelectorAll(".pin")].sort((a, b) => a.dataset.pri - b.dataset.pri), placed = [], B = box.getBoundingClientRect();
  if (!B.width) return;
  for (const p of pins) {
    p.style.marginTop = "0px"; p.hidden = false;
    if (p.dataset.ml === undefined) p.dataset.ml = p.style.marginLeft || "0px";
    p.style.marginLeft = p.dataset.ml;
    const r0 = p.getBoundingClientRect();     // a label past the island's edge slides back inside it (narrow phones)
    const dx = r0.left < B.left + 2 ? B.left + 2 - r0.left : r0.right > B.right - 2 ? Math.max(B.left + 2 - r0.left, B.right - 2 - r0.right) : 0;
    if (dx) p.style.marginLeft = `calc(${p.dataset.ml} + ${Math.round(dx)}px)`;
    const r = dx ? p.getBoundingClientRect() : r0, h = r.height + 2;
    const free = dy => r.left >= B.left - 2 && r.right <= B.right + 2 && r.top + dy >= B.top && r.bottom + dy <= B.bottom &&
      !placed.some(q => r.left < q.right && r.right > q.left && r.top + dy < q.bottom && r.bottom + dy > q.top);
    const dy = [0, h, -h, 2 * h, -2 * h].find(free);
    if (dy === undefined && +p.dataset.pri >= 1) { p.hidden = true; continue; }
    p.style.marginTop = (dy || 0) + "px";
    placed.push({left: r.left, right: r.right, top: r.top + (dy || 0), bottom: r.bottom + (dy || 0)});
  }
}
const islandRO = new ResizeObserver(es => es.forEach(e => declutterMap(e.target)));
function watchIsland(box) {             // one coast map open at a time: watch only the new one
  const img = box.querySelector("img"), run = () => declutterMap(box);
  if (img.complete) run(); else img.addEventListener("load", run);
  islandRO.disconnect(); islandRO.observe(box);
}
function island() {                     // the north coast: the village and, east along the farm road, your farm
  const V = Village, TW = FARM_MAP.right + V.pad, at = ([x, y]) => `left:${(x + V.pad) / TW * 100}%;top:${(y + V.pad) / (V.H + 2 * V.pad) * 100}%`;
  const gone = S.farm.story.away || [], seen = new Set(), faces = V.people().filter(p => !seen.has(p.id) && seen.add(p.id) && V.HOME[p.id] && !gone.includes(p.id));
  const P = Farmer.pos(), inRoom = scene.startsWith("in:"), room = scene.slice(3), door = inRoom && room !== "home" && V.B[room];
  const me = scene === "village" ? [P.x, P.y] : scene === "farm" ? farmOnMap(P.x, P.y) : door ? [door[0] + door[2] / 2, door[1] + door[3]] : farmOnMap(...plotXY("home").map((v, i) => v + (i ? 60 : 160)));
  const plots = Object.keys(META.plots).filter(pid => S.farm.land.includes(pid)).map(pid => { const [px, py] = plotXY(pid); return [farmOnMap(px + PW / 2, py + 14), META.plots[pid].title]; });
  const PRI = {town: 0, farm: 0, place: 1, home: 1, wild: 2, sea: 3}, spot = {};
  const fan = p => { const k = p.day.join(","), i = spot[k] = (spot[k] ?? -1) + 1; return `${at(p.day)};margin-left:${(i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14}px`; };
  return `<h3>${ico("map")} ${esc(t("THE NORTH COAST"))}</h3>
    <div class="small">${esc(t("Your farm sits east of Molaö: the main road runs out of the village, past your front path, and on east to Gawalo. The bus runs between Molaö, Talewu harbour, Fanuwö and the farm road."))}</div>
    <div class="island"><img src="${coastURL()}" alt="${esc(t("Map of the north coast: the village, and your farm to the east"))}">
      ${faces.map(p => `<img class="face" src="${Farmer.portrait(p.o)}" style="${fan(p)}" title="${esc(npcName(p.id))}" alt="${esc(npcName(p.id))}">`).join("")}
      ${V.PLACES.map(([x, y, l, kind]) => `<span class="pin ${kind}" data-pri="${PRI[kind]}" style="${at([x, y])}">${esc(l)}</span>`).join("")}
      ${plots.map(([p, l]) => `<span class="pin home small" data-pri="1" style="${at(p)}">${esc(l)}</span>`).join("")}
      <span class="pin farm" data-pri="0" style="${at(farmOnMap(WORLD_W / 2, -40))}">${esc(t("Your farm"))}</span>
      <span class="pin wild" data-pri="2" style="${at([FARM_MAP.right - 130, 800])}">Gawalo ›</span>
      <span class="you" style="${at(me)}"></span></div>
    <div class="row">${scene === "village" ? `<button class="btn sm go" data-act="travel" data-v="farm">${ico("house")} ${esc(t("Walk home to the farm"))}</button>`
      : `<button class="btn sm go" data-act="travel" data-v="village">${ico("map")} ${esc(t("Walk to the village"))}</button>`}</div>`;
}
const STAGE_NAME = {seedling: t("seedling"), growing: t("growing"), flowering: t("flowering"), ripe: t("ripe")};   // crops.STAGES, as the bed window shows them
const STRESS_NAME = {heat: t("heat"), cold: t("cold"), water: t("water")};                                     // ec and ph stay as they are (panel words)
const POPS = {
  bed(h, z) {
    const hs = S.houses[h], zo = hs.zones[z], f = S.farm;
    const title = t("{house} · BED {n}", {house: META.house_names[h], n: num(z + 1)});
    const vals = {};
    let html = "";
    if (zo.locked) {
      const it = f.shop.find(x => x.id === `bed:${h}:${z}`);
      html = it ? shopRow(it) : `<div class="note">${esc(t("Build bed {n} first.", {n: num(z)}))}</div>`;
      return {title, html, vals, key: "locked" + JSON.stringify(it)};
    }
    if (zo.crop) {
      const c = META.crops[zo.crop].comfort;
      html += `<div class="small"><b style="color:var(--ink)">${esc(zo.name)}</b> · ${esc(zo.variant)} · <span data-k="stage"></span> · ${esc(t("sells for {n} coins/kg", {n: META.prices[zo.crop]}))}</div>
        <div class="small">${esc(t("Growth"))} <span data-k="mat"></span></div><div class="bar"><i data-w="mat"></i></div>
        <div class="small">${esc(t("Health"))} <span data-k="hp"></span></div><div class="bar hp ok"><i data-w="hp"></i></div>
        <div class="small" data-k="stress"></div>
        <div class="note" style="margin-top:4px">${t("Likes {tlo}–{thi} °C and EC {eclo}–{echi}. Last water: {last}.", {tlo: c[1], thi: c[2], eclo: c[4], echi: c[5], last: '<span data-k="lastw"></span>'})}</div>
        <div class="row"><button class="btn go" data-act="harvest" data-h="${h}" data-z="${z}" ${zo.stage === "ripe" ? "" : "disabled"}>${ico("basket")} ${esc(t("Harvest"))}</button>
        <button class="btn bad" data-act="harvest" data-h="${h}" data-z="${z}">${esc(t("Clear"))}</button>
        ${armed ? `<button class="btn" data-act="plant" data-h="${h}" data-z="${z}">${esc(t("Replant {crop}", {crop: cropName(armed.crop)}))}</button>` : ""}</div>`;
      vals.stage = STAGE_NAME[zo.stage] || zo.stage; vals.mat = fx(zo.maturity, 0) + " %"; vals.hp = fx(zo.health, 0) + " %";
      vals["w:mat"] = zo.maturity; vals["w:hp"] = zo.health;
      vals.stress = Object.keys(zo.stress).length ? t("Stress: {list}", {list: Object.keys(zo.stress).map(k => STRESS_NAME[k] || k).join(", ")}) : t("Happy");
      vals.lastw = zo.last_ec == null ? t("none yet") : `EC ${fx(zo.last_ec, 2)}, pH ${fx(zo.last_ph, 2)}`;
    } else {
      html += `<div class="note">${esc(t("Empty bed. Pick a seed below, then click this bed."))}</div>`;
      if (armed) html += `<div class="row"><button class="btn go" data-act="plant" data-h="${h}" data-z="${z}">${esc(t("Plant {crop} here", {crop: cropName(armed.crop)}))}</button></div>`;
    }
    if (zo.pest) html += `<div class="diag"><h3>${esc(t("PESTS!"))}</h3><div class="note">${esc(t("Bugs are eating this bed. Neem oil in stock: {n}.", {n: num(f.parts.neem)}))}</div>
      <div class="row"><button class="btn sm go" data-act="spray" data-h="${h}" data-z="${z}" ${f.parts.neem ? "" : "disabled"}>${esc(t("Spray neem oil"))}</button>
      ${f.parts.neem ? "" : `<button class="btn sm" data-act="open" data-v="market" data-tab="tools">${esc(t("Market"))}</button>`}</div></div>`;
    html += `<h3>${esc(t("WATERING"))}</h3><div class="sp">${spRow(h, `SP_SHOT_Z${z + 1}`, t("Shot size for this bed (L)"))}</div>`;
    const d = diag(h, "beds"), rp = repairs(h, "beds");
    return {title, html: html + d.html + rp.html, vals, key: JSON.stringify([zo.crop, zo.stage === "ripe", !!armed && armed.crop, hs.parked, d.key, rp.key, zo.pest, f.parts.neem])};
  },
  feed(h) {
    const hs = S.houses[h], p = hs.plc;
    const html = `<div class="kv">${kv(t("EC now"), "ec")}${kv(t("EC set"), "ecsp")}${kv(t("pH now"), "ph")}${kv(t("pH set"), "phsp")}${kv(t("Tank T-201"), "lvl")}${kv(t("Dosing A · B · acid"), "dose")}</div>
      <h3 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${esc(t("FEED SET POINTS"))}<button class="btn sm" data-act="recipe" data-h="${h}" style="margin-left:auto">${esc(t("Crop recipe"))}</button></h3>
      <div class="sp">${spRow(h, "SP_EC", "EC (mS/cm)")}${spRow(h, "SP_PH", "pH")}</div>
      <div class="note">${esc(t("One dosing line feeds all four beds, so planting sets the mean of the crops' needs."))}</div>`;
    const d = diag(h, "feed"), rp = repairs(h, "feed");
    d.html += rp.html; d.key += rp.key;
    return {title: t("{house} · FEED TANK", {house: META.house_names[h]}), html: html + d.html, key: JSON.stringify([hs.parked, d.key]),
      vals: {ec: fx(p.ec, 2), ecsp: fx(hs.sp.SP_EC, 2), ph: fx(p.ph, 2), phsp: fx(hs.sp.SP_PH, 2), lvl: fx(p.level, 0) + " %",
             dose: p.dose.map(v => fx(v, 0)).join(" · ") + " %"}};
  },
  water(h) {
    const hs = S.houses[h], p = hs.plc;
    const html = `<div class="kv">${kv(t("Irrigation"), "step")}${kv(t("Bed"), "zone")}${kv(t("Flow"), "flow")}${kv(t("Pressure"), "press")}
        ${kv(t("Light since watering"), "rad")}${kv(t("Minutes since"), "since")}${kv(t("Cycles today"), "cyc")}${kv(t("Water today"), "wat")}</div>
      <div class="row"><button class="btn go" data-act="hmi" data-v="irrigate_now" data-h="${h}">${esc(t("Irrigate now"))}</button>
        <button class="btn" data-act="hmi" data-v="stop" data-h="${h}">${esc(t("Stop"))}</button><button class="btn" data-act="hmi" data-v="start" data-h="${h}">${esc(t("Start"))}</button></div>
      <h3>${esc(t("WHEN TO WATER"))}</h3>
      <div class="sp">${spRow(h, "SP_RAD_SUM", t("Sunlight before watering (J/cm²)"))}${spRow(h, "SP_MAX_INT", t("Water at least every (min)"))}</div>`;
    const d = diag(h, "water"), rp = repairs(h, ["water", "beds"]);
    d.html += rp.html; d.key += rp.key;
    return {title: t("{house} · PUMP P-201", {house: META.house_names[h]}), html: html + d.html, key: JSON.stringify([hs.parked, d.key]),
      vals: {step: p.enabled ? p.step_name : t("{step} (off)", {step: p.step_name}), zone: p.zone || "–", flow: fx(p.flow, 0) + " L/h", press: fx(p.press, 2) + " bar",
             rad: `${fx(p.rad_sum, 0)} / ${hs.sp.SP_RAD_SUM}`, since: fx(p.min_since, 0), cyc: p.cycles, wat: fx(p.water, 0) + " L"}};
  },
  climate(h) {
    const hs = S.houses[h], p = hs.plc;
    const html = `<div class="kv">${kv(t("Air inside"), "air")}${kv(t("Outside"), "out")}${kv(t("Roof vent"), "vent")}${kv(t("Fans"), "fans")}${kv(t("Shade net"), "net")}${kv(t("Climate mode"), "mode")}</div>
      <h3>${esc(t("CLIMATE SET POINTS"))}</h3>
      <div class="sp">${spRow(h, "SP_VENT_T", t("Vent opens above (°C)"))}${spRow(h, "SP_COOL_T", t("Pad-and-fan above (°C)"))}
      ${spRow(h, "SP_RH_MAX", t("Humidity limit (%)"))}${spRow(h, "SP_SCREEN_RAD", t("Shade net above (W/m²)"))}${spRow(h, "SP_VPD_FOG", t("Fog when the air is drier than (kPa)"))}</div>`;
    const d = diag(h, "climate"), rp = repairs(h, "climate");
    d.html += rp.html; d.key += rp.key;
    return {title: t("{house} · CLIMATE", {house: META.house_names[h]}), html: html + d.html, key: JSON.stringify([hs.parked, d.key]),
      vals: {air: `${fx(p.t_in)} °C · ${fx(p.rh, 0)} %`, out: `${fx(S.weather.t_out)} °C · ${fx(S.weather.wind)} m/s`,
             vent: fx(p.vent, 0) + " %", fans: has("cool") ? t("stage {n}", {n: p.fan_stage}) : t("none"), net: has("net") ? p.net : t("none"), mode: p.clim}};
  },
  plc(h) {
    const hs = S.houses[h], tr = S.farm.trouble, r = hs.result;
    let html = `<div class="alarms" style="margin-top:0">${hs.plc.alarms.length ? hs.plc.alarms.map(a =>
      `<div><span class="badge ${a.active ? (a.cls === "warning" ? "warn" : "bad") : ""}">${a.tag}</span>${esc(a.text)}${a.active ? "" : ` <span class='small'>${esc(t("(cleared)"))}</span>`}</div>`).join("")
      : `<div class="small">${esc(t("No alarms. All quiet."))}</div>`}</div>
      <div class="row"><button class="btn warn" data-act="hmi" data-v="reset" data-h="${h}">${esc(t("Reset alarms"))}</button></div>`;
    if (r) html += `<div class="result ${r.correct ? "good" : "badr"}"><b>${esc(t("Last diagnosis: {mark} {fault}", {mark: r.correct ? "✔" : "✘", fault: r.title}))}</b>
      <dl><dt>${esc(t("Symptoms"))}</dt><dd>${esc(r.symptoms)}</dd><dt>${esc(t("Confirm"))}</dt><dd>${esc(r.checks)}</dd><dt>${esc(t("Cause"))}</dt><dd>${esc(r.cause)}</dd><dt>${esc(t("Fix"))}</dt><dd>${esc(r.fix)}</dd></dl></div>`;
    const d = diag(h, null), rp = repairs(h, null);
    html += d.html + rp.html; d.key += rp.key;
    html += `<h3>${esc(t("PRACTICE"))}</h3><div class="row"><button class="btn sm" data-act="practice" data-h="${h}" ${tr ? "disabled" : ""}>${esc(t("Hide a random fault here"))}</button>
      <button class="btn sm" data-act="problems" data-v="${S.farm.problems_on ? "off" : "on"}">${esc(S.farm.problems_on ? t("Random problems: on") : t("Random problems: off"))}</button></div>
      <h3>${esc(t("REPAIR JOBS"))}</h3><div class="chips">${Games.kinds.map(([k, label]) => `<button class="btn sm" data-act="game" data-v="${k}">${esc(label)}</button>`).join("")}</div>
      <div class="note" style="margin-top:4px">${esc(t("Practise the jobs a found fault is fixed with. Nothing is used up."))}</div>
      <h3>${esc(t("BREAK SOMETHING"))} <button class="btn sm" data-act="clearf" data-h="${h}" style="float:right" ${tr ? "disabled" : ""}>${esc(t("Fix all"))}</button></h3>
      <div class="chips">${META.faults.map(f => `<button class="btn sm ${hs.faults.includes(f.id) ? "warn" : ""}" data-act="fault" data-v="${f.id}" data-h="${h}" ${tr ? "disabled" : ""}>${esc(f.title)}${f.level === 3 ? " ·" : ""}</button>`).join("")}</div>
      <div class="note" style="margin-top:4px">${esc(t("· = raises no alarm: find it from the numbers."))}</div>`;
    return {title: t("{house} · PLC CABINET", {house: META.house_names[h]}), html, vals: {},
      key: JSON.stringify([hs.plc.alarms, r && r.title, hs.faults, tr, S.farm.problems_on, d.key])};
  },
  farm() {
    const f = S.farm, ups = META.upgrades, hs = META.house_stages, lv = f.level;
    const expand = f.shop.filter(i => !i.id.startsWith("up:"));
    const next = hs[lv];
    const html = `<div class="hero">
        <img class="housepic" src="${housePic(lv)}" alt="">
        <div class="herotext"><span class="lvbadge">${esc(t("LEVEL {n}", {n: num(lv)}))}</span><h2>${esc(hs[lv - 1].title)}</h2>
          <div class="desc">${esc(hs[lv - 1].desc)}</div>
          <div class="bar xp"><i data-w="xp"></i></div><div class="small" data-k="xp"></div>
          ${next ? `<div class="nexthouse"><img src="${housePic(lv + 1)}" alt=""><span>${esc(t("Next at level {n}", {n: num(lv + 1)}))}<b>${esc(next.title)}</b>${META.level_rewards[lv + 1] ? esc(t("Gift: {item}", {item: META.cosmetics.find(c => c.id === META.level_rewards[lv + 1]).title})) : ""}</span></div>` : `<div class="nexthouse"><span><b>${esc(t("The farm is fully grown."))}</b></span></div>`}
        </div></div>
      <h3>${ico("house")} ${esc(t("THE FARMHOUSE ROAD"))}</h3>
      <div class="road">${hs.map((h, k) => { const L = k + 1, gift = META.level_rewards[L];
        return `<div class="stop ${lv >= L ? "got" : ""} ${lv === L ? "cur" : ""}"><img src="${housePic(L)}" alt=""><b>${lv >= L ? "✔ " : ""}LV${L}</b><span>${esc(h.title)}</span>
          <span class="small">${L === 1 ? esc(t("start")) : esc(t("{n} xp", {n: num(META.levels[k])}))}${gift ? " · " + esc(t("gift")) : ""}</span></div>`; }).join("")}</div>
      <h3>${ico("gear")} ${esc(t("UPGRADES"))} <span class="count">${f.upgrades.length} / ${ups.length}</span></h3>
      <div class="cards">${ups.map(u => f.upgrades.includes(u.id)
        ? card({pic: pic(shopIcon("up:" + u.id)), title: u.title, desc: esc(u.desc), tag: t("✔ Installed"), cls: "owned"})
        : shopCard(f.shop.find(i => i.id === "up:" + u.id), u.desc)).join("")}</div>
      ${machinesHtml()}
      ${venturesHtml()}
      ${vehiclesHtml()}
      <h3>${ico("map")} ${esc(t("EXPAND"))}</h3>
      <div class="cards">${expand.map(i => shopCard(i)).join("") || `<div class="small">${esc(t("Every bed and greenhouse is built."))}</div>`}</div>
      <h3>${ico("cup")} ${esc(t("ACHIEVEMENTS"))} <span class="count">${f.ach.length} / ${META.achievements.length}</span></h3>
      <div class="ach">${META.achievements.map(a => `<div class="${f.ach.includes(a.id) ? "" : "no"}">${ico(f.ach.includes(a.id) ? "cup" : "lock")}<span><b>${esc(a.title)}</b>${esc(a.desc)}</span></div>`).join("")}</div>
      <div class="row small"><span>${esc(t("Saved in this browser."))}</span><span class="spacer"></span><button class="btn sm bad" data-act="newfarm">${esc(t("New farm"))}</button></div>`;
    return {title: t("FARM BOOK"), html, vals: {xp: f.level_to ? t("{xp} / {to} xp to level {n}", {xp: num(f.xp), to: num(f.level_to), n: num(lv + 1)}) : t("{xp} xp · max level", {xp: num(f.xp)}),
        "w:xp": f.level_to ? Math.min(100, 100 * (f.xp - META.levels[lv - 1]) / Math.max(1, f.level_to - META.levels[lv - 1])) : 100},
      key: JSON.stringify([f.shop.map(i => [i.id, i.ok, i.missing]), f.upgrades, f.ach, f.coins >= 0 && f.parts, f.level, f.style.paint,
        f.machines, f.staff, f.paid, f.coverage, f.auto_log, f.story.keeps, Math.floor(f.coins / 100), f.ventures, f.guests, f.today.fished,
        f.ranch.pond && f.ranch.pond.n, f.vehicles])};
  },
  market() {
    const f = S.farm, tab = mtab;
    const tabs = [["seeds", "seedpack", t("Seeds")], ["sell", "basket", t("Sell")], ["boosts", "tea", t("Boosts")], ["tools", "wrench", t("Tools & parts")], ["ranch", "cow", t("Ranch")], ["style", "paint:red", t("Cosmetics")]].map(([k, i, l]) =>
      `<button class="btn ${k === tab ? "on" : ""}" data-act="mtab" data-v="${k}">${ico(i)}${l}</button>`).join("");
    const partCard = x => card({pic: ICON[x.id] ? ico(x.id) : "", title: x.title, desc: esc(x.desc), price: x.cost,
      tag: t("{n} in stock", {n: num(f.parts[x.id])}), tagc: f.parts[x.id] ? "n" : "none",
      acts: `<button class="btn sm go" data-act="buy" data-v="${x.id}" ${f.coins < x.cost ? "disabled" : ""}>${esc(t("Buy"))}</button>`});
    let lead = "", body = "";
    if (tab === "seeds") {
      const tp = META.crop_tree.slice().sort((a, b) => f.crops.includes(b.id) - f.crops.includes(a.id) || a.row - b.row || a.col - b.col);   // what you can buy first
      lead = t("One packet plants one bed. Seed prices move with the market: dear when a crop is in demand, cheap in a glut. Heirloom seed comes from the villagers' stories.");
      body = tp.map(n => {
        const id = n.id, open = f.crops.includes(id), p = f.seed_price[id], have = f.seeds[id] || 0;
        const trend = id === f.today.hot ? " ▲ " + t("in demand") : id === f.today.glut ? " ▼ " + t("glut") : "";
        if (!open) return card({pic: `<img src="${cropIconURL(id)}" alt="" style="filter:grayscale(1) brightness(.6)">`,
          title: cropName(id), desc: esc(f.crop_locks[id]), tag: n.heirloom ? t("heirloom") : `LV${n.level}`, tagc: "lv", cls: "locked"});
        return card({pic: `<img src="${cropIconURL(id)}" alt="">`, title: cropName(id) + (n.heirloom ? " ✦" : ""),
          desc: `${esc(tn("{n} packet in the shed", "{n} packets in the shed", have, {n: num(have)}))}${trend}${n.heirloom ? " · " + t("heirloom") : ""}`, price: p,
          tag: have ? `×${have}` : t("none"), tagc: have ? "n" : "none",
          acts: `<button class="btn sm" data-act="seedbuy" data-v="${id}" data-n="1" ${f.coins < p ? "disabled" : ""}>${esc(t("Buy {n}", {n: num(1)}))}</button>
            <button class="btn sm go" data-act="seedbuy" data-v="${id}" data-n="5" ${f.coins < p * 5 ? "disabled" : ""}>${esc(t("Buy {n}", {n: num(5)}))}</button>`});
      }).join("");
    } else if (tab === "sell") {
      const have = Object.entries(f.produce).filter(([, n]) => n > 0);
      lead = t("What your animals made. Prices change with the market: everything sells for double at Pekan Talewu, the harbour fair.");
      body = have.length ? have.map(([k, n]) => card({pic: ico(k + "_i"), title: PRODUCT[k][0], desc: esc(t("{n} {unit} in the basket · {total} for all", {n: num(n), unit: PRODUCT[k][1], total: num(n * f.produce_price[k])})),
          price: f.produce_price[k], tag: `×${n}`, tagc: "n",
          acts: `<button class="btn sm" data-act="sell" data-v="${k}" data-n="1">${esc(t("Sell 1"))}</button><button class="btn sm go" data-act="sell" data-v="${k}" data-n="all">${esc(t("Sell all"))}</button>`})).join("")
        : `<div class="empty">${esc(t("The basket is empty. Collect eggs, milk, wool, truffles, fish or mangoes from your pens first."))}</div>`;
    } else if (tab === "boosts") {
      lead = t("One-day helpers for the whole farm. Buy them now, use them when you need them.");
      body = META.items.map(i => card({pic: ico(i.id), title: i.title, desc: esc(i.desc), price: i.cost,
        tag: f.boosts[i.id] != null ? t("active · {n} h", {n: num(Math.ceil(f.boosts[i.id] / 60))}) : f.items[i.id] ? t("{n} owned", {n: num(f.items[i.id])}) : "", tagc: f.boosts[i.id] != null ? "" : "n",
        cls: f.boosts[i.id] != null ? "owned" : "",
        acts: `<button class="btn sm" data-act="buy" data-v="${i.id}" ${f.coins >= i.cost ? "" : "disabled"}>${esc(t("Buy"))}</button>
          <button class="btn sm go" data-act="use" data-v="${i.id}" ${f.items[i.id] ? "" : "disabled"}>${esc(t("Use"))}</button>`})).join("");
    } else if (tab === "tools") {
      lead = t("Tools are yours for good. Parts are used up by a repair or a build.");
      body = META.tools.map(tl => { const own = f.tools.includes(tl.id);
          return card({pic: ico(tl.id), title: tl.title, desc: esc(tl.desc), price: own ? null : tl.cost, tag: own ? t("✔ Owned") : t("tool"), tagc: own ? "" : "lv", cls: own ? "owned" : "",
            acts: own ? "" : `<button class="btn sm go" data-act="buy" data-v="${tl.id}" ${f.coins < tl.cost ? "disabled" : ""}>${esc(t("Buy"))}</button>`}); }).join("") +
        META.parts.filter(x => !RANCH_PARTS.includes(x.id)).map(partCard).join("");
    } else if (tab === "ranch") {
      lead = t("Feed, medicine and timber for the pens west of the yard.");
      body = META.parts.filter(x => RANCH_PARTS.includes(x.id)).map(partCard).join("");
    } else {
      lead = t("Make the farm yours. Bought looks stay bought; swap them any time.");
      const D = META.decor || {}, built = p => p === "gh" || !!f.ranch[p], PL = Object.fromEntries(META.decor_places || []);   // decorations are grouped by the place they dress
      body = [["outfit", t("FARMER OUTFIT")], ["paint", t("GREENHOUSE PAINT")], ["path", t("PATH")], ["decor", t("FARMYARD DECOR"), null],
              ...(META.decor_places || []).map(([p, name]) => ["decor", name.toUpperCase(), p])].map(([slot, head, place]) => `<h3 class="wide">${head}</h3>` +
        META.cosmetics.filter(c => c.slot === slot && (slot !== "decor" || (D[c.id] ? D[c.id].place : null) === place)).map(c => {
          const own = f.owned.includes(c.id), on = slot === "decor" ? f.style.decor.includes(c.id) : f.style[slot] === c.id.split(":")[1];
          const label = esc(!own ? (c.gift ? t("A gift") : t("Buy")) : slot === "decor" ? (on ? t("Remove") : t("Place")) : on ? t("Wearing") : t("Use"));
          const id = c.id.split(":")[1], pc = slot === "outfit" ? charPic(id) : ico(slot === "decor" ? id : c.id);
          const dd = D[c.id], desc = !own && c.gift ? esc(t("From {name}.", {name: c.gift})) : !dd ? "" :
            esc(dd.desc) + (built(dd.place) ? "" : ` <i>${esc(t("Shows once the {place} is built.", {place: PL[dd.place].toLowerCase()}))}</i>`);
          return card({pic: pc, title: c.title, desc, price: own || c.gift ? null : c.cost, tag: on ? t("✔ On the farm") : own ? t("Owned") : "", tagc: on ? "" : "n", cls: (on ? "owned" : "") + (dd ? " fulldesc" : ""),
            acts: `<button class="btn sm ${own && !on ? "go" : ""}" data-act="cosmetic" data-v="${c.id}" ${(!own && (c.gift || f.coins < c.cost)) || (on && slot !== "decor") ? "disabled" : ""}>${label}</button>`});
        }).join("")).join("");
    }
    return {title: t("MARKET"), html: `<div class="tabs">${tabs}</div><div class="lead">${lead}</div><div class="cards">${body}</div>`, vals: {},
      key: JSON.stringify([tab, f.items, Object.keys(f.boosts), f.tools, f.parts, f.owned, f.style, Math.floor(f.coins / 10), f.produce, f.produce_price])};
  },
  pen(h, pid) {
    const f = S.farm, P = META.pens[pid], A = META.animals[P.animal], pen = f.ranch[pid];
    if (!pen) {
      const it = f.shop.find(x => x.id === `pen:${pid}`);
      return {title: P.title.toUpperCase(), vals: {}, key: JSON.stringify([it, f.parts, f.tools]),
        html: `<div class="note">${esc({coop: t("Hens lay eggs every hour they are fed and clean. Their manure makes compost tea."),
          goats: t("Goats give milk while fed and clean, and lots of manure for compost."),
          pond: t("Catfish grow while fed; harvest the whole pond when they are big enough.")}[pid])}</div>` + (it ? `<div class="shop">${shopRow(it)}</div>` : "")};
    }
    const fish = pid === "pond", feedHave = f.parts[A.feed], price = fish ? A.price * P.cap : A.price;
    const stat = (l, k) => `<span>${l}</span><div class="bar ${k === "health" ? "hp ok" : ""}"><i data-w="${k}"></i></div><b data-k="${k}"></b>`;
    const html = `<div class="small"><b style="color:var(--ink)">${esc(tn("{n} / {cap} {animal}", "{n} / {cap} {animal}s", pen.n === 1 || fish ? 1 : pen.n, {n: num(pen.n), cap: num(P.cap), animal: A.name.toLowerCase()}))}</b> · <span data-k="status"></span></div>
      <div class="pen-stat" style="margin-top:6px">${stat(esc(t("Feed")), "feed")}${stat(esc(fish ? t("Water") : t("Clean")), "clean")}${stat(esc(t("Health")), "health")}</div>
      <div class="small" style="margin-top:6px" data-k="stock"></div>
      <div class="row">
        <button class="btn sm go" data-act="animal" data-v="collect" data-z="${pid}" ${pen.ready ? "" : "disabled"}>${esc(fish ? t("Harvest the pond") : t("Collect"))}</button>
        <button class="btn sm" data-act="animal" data-v="feed" data-z="${pid}" ${feedHave ? "" : "disabled"}>${ico(A.feed)} ${esc(t("Feed ({n})", {n: num(feedHave)}))}</button>
        <button class="btn sm" data-act="animal" data-v="clean" data-z="${pid}">${esc(fish ? t("Change water") : t("Clean"))}</button>
        ${pen.sick ? `<button class="btn sm bad" data-act="animal" data-v="treat" data-z="${pid}" ${f.parts.vet_kit ? "" : "disabled"}>${ico("vet_kit")} ${esc(t("Treat ({n})", {n: num(f.parts.vet_kit)}))}</button>` : ""}
      </div>
      <div class="row">
        <button class="btn sm" data-act="animal" data-v="buy" data-z="${pid}" ${(fish ? pen.n === 0 : pen.n < P.cap) && f.coins >= price ? "" : "disabled"}>${esc(fish ? t("Stock {n} fingerlings", {n: num(P.cap)}) : t("Buy a {animal}", {animal: A.name.toLowerCase()}))} · ${ico("coin")} ${num(price)}</button>
        ${!feedHave || (pen.sick && !f.parts.vet_kit) ? `<button class="btn sm" data-act="open" data-v="market" data-tab="ranch">${esc(t("Market"))}</button>` : ""}
      </div>
      <div class="note" style="margin-top:6px">${esc(A.heat < 90 ? t("Production halves above {temp} °C outside.", {temp: A.heat}) : t("Production halves above —."))} ${A.manure ? esc(t("Manure turns into compost tea when you collect.")) : ""}</div>`;
    const prod = fish ? t("Grown: {n} %", {n: num(100 * Math.min(1, pen.stock / META.fish_grow_h))}) :
      A.product === "egg" ? t("{n} eggs waiting · {price} coins each", {n: num(Math.floor(pen.stock)), price: A.sell}) : t("{n} L of milk waiting · {price} coins each", {n: num(Math.floor(pen.stock)), price: A.sell});
    const status = pen.n === 0 ? t("empty") : pen.sick ? t("sick!") : pen.feed <= 15 ? t("hungry!") : pen.clean <= 25 ? t("dirty!") : S.weather.t_out > A.heat ? t("too hot: half production") : t("happy");
    return {title: P.title.toUpperCase(), html,
      vals: {feed: fx(pen.feed, 0) + "%", clean: fx(pen.clean, 0) + "%", health: fx(pen.health, 0) + "%", "w:feed": pen.feed, "w:clean": pen.clean, "w:health": pen.health,
             stock: prod, status},
      key: JSON.stringify([pen.n, pen.sick, pen.ready, feedHave, f.parts.vet_kit, f.coins >= price])};
  },
  neighbours(h, z) {
    const f = S.farm, here = WHO_NEAR(), fv = f.favour, focus = z || here;
    const isNear = id => scene.startsWith("in:") ? Interior.near(id) : scene === "village" ? Village.near(id) : Farmer.visitor() === id;
    const whereIs = (id, name) => (f.story.away || []).includes(id) ? t("{name} is away in Klaten.", {name}) : Farmer.visitor() === id ? t("{name} is over at your farm today.", {name})
      : !Village.HOME[id] ? `${name} .` : scene === "village" && Village.near(id) ? t("{name} is right here.", {name}) : t("{name} is at {place}.", {name, place: Village.WHERE[id]});
    const hearts = id => `<span class="hearts">${Array.from({length: 10}, (_, k) => ico(k < f.hearts[id] ? "heart" : "heart0")).join("")}</span>`;
    const ask = n => !fv || fv.who !== n.id ? "" : `<div class="favour"><b>${ico("basket")} ${esc(t("Request · by day {n}", {n: num(fv.due + 1)}))}</b>
      ${fv.crop ? esc(t("Harvest {n} kg of {crop} (harvests count on their own): {got} / {n} kg", {n: num(fv.n), crop: cropName(fv.crop).toLowerCase(), got: num(fv.got)}))
                : esc(t("{n} {unit} of {product} from the basket: {got} / {n} (you have {have})", {n: num(fv.n), unit: PRODUCT[fv.product][1], product: PRODUCT[fv.product][0].toLowerCase(), got: num(fv.got), have: num(f.produce[fv.product])}))}
      <div class="bar"><i style="width:calc(${Math.min(100, 100 * fv.got / fv.n)}% - 4px)"></i></div>
      <span class="small">${META.friend_pts === 3 ? t("Pays {coin} {n} and a heart.", {coin: ico("coin"), n: num(fv.coins)}) : t("Pays {coin} {n} and friendship.", {coin: ico("coin"), n: num(fv.coins)})}</span>
      ${fv.product ? `<button class="btn sm go" data-act="nb" data-a="favour" data-v="${n.id}" ${f.produce[fv.product] ? "" : "disabled"}>${esc(t("Give from the basket"))}</button>` : ""}</div>`;
    const tale = (n, isHere) => {           // their own story: the step they're on
      const steps = META.story.chains[n.id], c = f.story.chains[n.id];
      if (!steps) return "";
      if (c.done >= steps.length) return `<div class="favour tale"><b>${ico("story")} ${esc(t("Their story is told"))}</b><span class="small">${steps.map(x => "✔ " + esc(x.title)).join(" · ")}</span></div>`;
      const st = stepOf(n.id, c.done), feast = st.when === "festival" && !f.today.festival;
      if (st.post) return `<div class="favour tale"><b>${ico("letter")} ${esc(st.title)}</b><span class="small">${esc(t("His news will come by post."))}</span></div>`;
      if (!c.open) return `<div class="favour tale"><b>${ico("story")} ${esc(t("Their story"))}</b><span class="small">${esc(t("The next part at {n} hearts (now {now}).", {n: num(st.hearts), now: num(f.hearts[n.id])}))}</span></div>`;
      return `<div class="favour tale"><b>${ico("story")} ${esc(st.title)}</b><span class="small">“${esc(st.ask)}”</span>${needsList2(c.needs)}
        <span class="small">${esc(t("Reward: {what}", {what: rewardText(st.reward) || t("their story")}))}</span>
        <span class="small">${esc(feast ? t("This part is told on a feast day.") : ready(c.needs) ? t("Ready! Walk up and talk to {name} to go on.", {name: n.name}) : t("Walk up and talk to {name} when it's done.", {name: n.name}))}</span></div>`;
    };
    let lead = "";
    const n = META.neighbours.find(x => x.id === focus);
    if (n) {
      const T = NB_TALK[n.id], hv = f.hearts[n.id], tier = hv >= 6 ? 2 : hv >= 2 ? 1 : 0, isHere = isNear(n.id), gave = f.today.gifted.includes(n.id);
      const did = f.today.did.includes(n.id), a = n.activity, rw = a && a.reward;
      const line = !isHere ? whereIs(n.id, n.name) + ((f.story.away || []).includes(n.id) ? "" : " " + t("Go and find them for a chat.")) : fv && fv.who === n.id && fv.got < fv.n
        ? T.ask.replace("{what}", fv.crop ? t("{n} kg of {crop}", {n: num(fv.n), crop: cropName(fv.crop).toLowerCase()}) : t("{n} {unit} of {product}", {n: num(fv.n), unit: PRODUCT[fv.product][1], product: PRODUCT[fv.product][0].toLowerCase()})).replace("{day}", num(fv.due + 1))
        : lastSaid[n.id] || `${T.greet[tier]} ${T.chat[(f.calendar.doy + f.hearts[n.id]) % T.chat.length]}`;
      const have = Object.entries(f.produce).filter(([, k]) => k > 0);
      const tp = isHere && topicNow && topicNow.id === n.id && topicNow.day === f.calendar.doy ? topicNow : null;
      const face = tp ? tp.mood : fv && fv.who === n.id && fv.got < fv.n ? "thinking" : !isHere ? "happy" : hv >= 6 ? "laugh" : "happy";   // they look how they feel about you
      lead = `<div class="talk"><div class="talkside"><img class="portrait" src="${Portrait.has(n.id) ? Portrait.url(n.id, face) : Farmer.portrait(n.id)}" alt="">${family(n.id)}</div>
        <div class="talkbody"><div class="who">${esc(n.name.toUpperCase())} ${hearts(n.id)}</div>
          <div class="speech">${isHere ? "“" + esc(tp ? tp.text : line) + "”" : esc(line)}</div>
          ${isHere && topicsOf(n.id) ? `<div class="row topics"><span class="small">${esc(t("Ask about:"))}</span>${Object.entries(topicsOf(n.id)).map(([k, [label]]) =>
            `<button class="btn sm" data-act="topic" data-v="${n.id}" data-a="${k}">${label}</button>`).join("")}</div>` : ""}
          ${isHere ? `<div class="small">${esc(t("Give a present from the basket (one a day; they love {likes}):", {likes: n.likes.map(k => PRODUCT[k][0].toLowerCase()).join(t(" and "))}))}</div>
          <div class="row">${have.length ? have.map(([k, c]) => `<button class="btn sm ${n.likes.includes(k) ? "go" : ""}" data-act="nb" data-a="gift" data-v="${n.id}" data-p="${k}" ${gave ? "disabled" : ""}>
            ${ico(k + "_i")} ${PRODUCT[k][0]} ×${c}${n.likes.includes(k) ? " ♥" : ""}</button>`).join("") : `<span class="small">${esc(t("The basket is empty."))}</span>`}
            ${gave ? `<span class="small">${esc(t("Present given today ✔"))}</span>` : ""}</div>
          ${a ? `<div class="row"><button class="btn sm go" data-act="nb" data-a="activity" data-v="${n.id}" ${did ? "disabled" : ""}>${ico("heart")} ${esc(a.label)}</button>
            <span class="small">${esc(did ? t("Done today ✔") : t("once a day · {reward}", {reward: rw[0] === "pts" ? t("+{n} friendship", {n: num(rw[1])}) : rw[0] === "coins" ? t("+{n} coins", {n: num(rw[1])})
              : rw[0] === "produce" ? t("+{n} {unit} of {product}", {n: num(rw[2]), unit: PRODUCT[rw[1]][1], product: PRODUCT[rw[1]][0].toLowerCase()}) : t("+{n} {item}", {n: num(rw[2]), item: META.items.find(i => i.id === rw[1]).title})}))}</span></div>` : ""}` : ""}
          ${ask(n)}${tale(n, isHere)}</div></div>`;
    }
    const group = (title, lead2, list) => `<h3>${ico("heart")} ${title}</h3><div class="lead">${lead2}</div>
      <div class="cards nbcards">${list.map(x => card({pic: `<img src="${Farmer.portrait(x.id)}" alt="">`, title: x.name,
        desc: `${family(x.id)}${esc(x.role)}<br>${hearts(x.id)}<span class="projects">${x.projects.map(pr => `<span class="${f.world.includes(pr.id) ? "built" : ""}">${f.world.includes(pr.id) ? "✔" : pr.hearts + "♥"} ${esc(pr.title)}</span>`).join("")}</span>`,
        tag: Farmer.visitor() === x.id ? t("At your farm today") : isNear(x.id) ? t("Right here") : "", cls: x.id === focus ? "owned" : "",
        acts: `<button class="btn sm" data-act="open" data-v="neighbours" data-z="${x.id}">${esc(isNear(x.id) ? t("Talk") : t("About"))}</button>`})).join("")}</div>`;
    const html = lead + group(esc(t("NEIGHBOURS ON THE FARM ROAD")), esc(t("They drop by the farm most mornings. Chat once a day, bring presents and help with their requests. Every 3 points is a heart, and at 2, 5 and 8 hearts they build something for the farm.")),
                              META.neighbours.filter(x => x.builds))
      + group(esc(t("THE VILLAGE")), esc(t("Walk west along the main road in front of your house to reach the village. Everyone has a favourite spot; find them there to chat, give presents and spend time together. At 3 and 6 hearts they give you something special.")),
              META.neighbours.filter(x => !x.builds));
    return {title: t("NEIGHBOURS"), html, vals: {}, key: JSON.stringify([focus, here, scene, topicNow, f.friends, f.world, fv, f.today, f.produce, f.story])};
  },
  story(h, z) {                         // Grandpa's notebook, the villagers' stories, the margins, keepsakes and the letters (z: a person to show)
    const f = S.farm, sy = f.story, M = META.story, chs = M.chapters, n0 = sy.chapter, flags = f.talk.flags, hour = Math.floor(S.clock_min / 60);
    if (z && !pop.shown) stab = "people";   // opened at a person: their tab, once (the tabs still switch after)
    const N = window.Notify;
    if (N) { storyFresh = storyFresh || new Set(); for (const w in sy.chains) if (N.isNew(`open:${w}:${sy.chains[w].done}`)) storyFresh.add(w); }   // "New" stays while the window is open
    const tabs = [["notebook", "story", t("Notebook")], ["people", "heart", t("People")], ["village", "house", t("Village")], ["margins", "story", t("Margins")],
                  ["keeps", "check", t("Keepsakes")], ["letters", "letter", t("Letters")]];
    const fids = Object.keys(M.funds || {});
    let html = `<div class="tabs">${tabs.map(([k, i, l]) => `<button class="btn ${k === stab ? "on" : N && N.tabHas(k) ? "hasNew" : ""}" data-act="stab" data-v="${k}">${ico(i)}<span>${l}</span></button>`).join("")}</div>`;
    if (stab === "notebook") {
      const cur = chs[n0], ok = ready(sy.needs), held = sy.keeps.includes("notebook");
      const status = esc(sy.manual ? t("Molaö decides at the Ladunö, one evening soon.") : sy.turn === "storm" && ok ? t("The wet season is coming.")
        : sy.handover ? (ok && sy.waiting ? t("Nearly: the coast has a few more things to tell you first.") : ok ? t("Ready: hand it over when you like.") : t("When it's done, you hand it over yourself."))
        : ok ? t("Done! The page turns by itself in a moment.") : t("The page turns by itself when this is done."));
      const btns = [];
      if (sy.choice) btns.push(`<button class="btn go" data-act="decide">${ico("story")} ${esc(M.choice_label[sy.choice] || t("Decide"))}</button>`);
      if (cur && sy.handover && ok && !sy.waiting) btns.push(`<button class="btn go" data-act="handover">${ico("basket")} ${esc(sy.handover)}</button>`);
      if (cur && cur.manual && held && !flags.includes("nenek_town")) {
        const bus = hour >= 5 && hour < 12;
        btns.push(`<button class="btn" data-act="town" ${bus ? "" : "disabled"}>${ico("bus")} ${esc(t("Ride to Gawalo with Pak Halawa"))}</button>`
          + (bus ? "" : `<span class="small">${esc(t("The bus leaves in the morning (05:00 to 11:00)."))}</span>`));
      }
      if (held && !sy.beats.includes("ch1_grave")) btns.push(`<button class="btn sm" data-act="grave">${esc(t("Sit by Grandpa's grave, under the jambu"))}</button>`);
      html += cur ? `<div class="page"><div class="small">${esc(t("PAGE {n} OF {total} · {title}", {n: num(n0 + 1), total: num(chs.length), title: cur.title.toUpperCase()}))}</div>
          <blockquote>“${esc(cur.page)}”</blockquote><div class="lead">${esc(sy.goal || cur.goal)}</div>${needsList2(sy.needs)}
          ${cur.reward.length ? `<div class="small">${esc(t("Reward: {what}", {what: rewardText(cur.reward)}))}</div>` : ""}
          ${cur.choose ? (ok ? `<div class="row"><button class="btn go" data-act="leave">${ico("car")} ${esc(t("Drive to Toyawa airport"))}</button></div>
            <div class="small">${esc(t("Whenever you're ready. The farm runs on after you go, and you can keep playing."))}</div>` : `<div class="small">${esc(t("When it's done, you choose when to go."))}</div>`)
          : `<div class="small">${status}</div>`}
          ${btns.length ? `<div class="row storyBtns">${btns.join("")}</div>` : ""}</div>`
        : `<div class="page"><blockquote>${esc(t("The notebook is finished."))}</blockquote>${btns.length ? `<div class="row storyBtns">${btns.join("")}</div>` : ""}</div>`;
      const open = fids.filter(k => sy.fund_open[k] || sy.funds.includes(k));
      if (open.length) html += `<h3>${ico("coin")} ${esc(t("STORY FUNDS"))}</h3><div class="cards nbcards">${open.map(k => {
        const paid = sy.funds.includes(k), cost = sy.fund_cost[k] || 0, lock = sy.fund_locks[k];
        const why = paid ? "" : lock && lock !== "paid" ? lock : f.coins < cost ? t("Needs {n} more coins", {n: num(cost - f.coins)}) : "";
        return card({pic: pic(icoSrc("coin")), title: M.funds[k].title, desc: `<span class="small">${esc(t("At {place}", {place: M.funds[k].where}))}</span>`, price: paid ? null : cost,
          tag: paid ? t("✔ Paid") : "", cls: paid ? "owned" : "", why: esc(why),
          acts: paid ? "" : `<button class="btn sm go" data-act="sfund" data-v="${k}" ${why ? "disabled" : ""}>${esc(t("Pay it"))}</button>`});
      }).join("")}</div>`;
      if (f.ended && (M.pages || []).length) html += `<h3>${ico("story")} ${esc(t("THE SECOND NOTEBOOK"))}</h3><div class="chapters">${M.pages.map(pg => {
        const done = sy.pages.includes(pg.id), nd = (sy.page_needs || {})[pg.id] || [];
        return `<div class="chap ${done ? "done" : "cur"}"><b>${done ? "✔" : "○"} ${esc(pg.title)}</b><span class="small">“${esc(pg.page)}”</span>
          ${done ? "" : `${needsList2(nd)}<button class="btn sm go" data-act="spage" data-v="${pg.id}" ${ready(nd) ? "" : "disabled"}>${esc(t("Write it"))}</button>`}</div>`;
      }).join("")}</div>`;
      html += `<h3>${ico("story")} ${esc(t("GRANDPA'S NOTEBOOK"))}</h3><div class="lead">${esc(t("Alidar Mendrofa wired this farm's first PLC. His last page: “A farm that runs itself, kept by good people, so the family can come home to rest, not to work.”"))}</div>
        <div class="chapters"><div class="chap done"><b>✔ ${esc(t("The notebook"))}</b><span class="small">${esc(t("How it started"))}</span><button class="btn sm" data-act="replay" data-v="intro">${esc(t("Replay"))}</button></div>
        ${chs.map((c, i) => `<div class="chap ${i < n0 ? "done" : i === n0 ? "cur" : ""}"><b>${i < n0 ? "✔" : i + 1 + "."} ${i <= n0 ? esc(c.title) : "· · ·"}</b>
          <span class="small">${i <= n0 ? "“" + esc(c.page) + "”" : esc(t("A page you haven't reached"))}</span>
          ${i < n0 && c.scene.length ? `<button class="btn sm" data-act="replay" data-v="${i}">${esc(t("Replay"))}</button>` : ""}</div>`).join("")}</div>`;
      const seen = sy.beats.filter(b => M.beats[b] && M.beats[b].lines.length);
      if (seen.length) html += `<h3>${ico("story")} ${esc(t("MOMENTS"))}</h3><div class="chapters">${seen.map(b => `<div class="chap done"><b>${esc(M.beats[b].title)}</b>
          <button class="btn sm" data-act="replay" data-z="beat" data-v="${b}">${esc(t("Replay"))}</button></div>`).join("")}</div>`;
    } else if (stab === "people") {
      html += `<div class="lead">${esc(t("Everyone on the coast has a story. Make friends and, at 2, 5, 8 and 10 hearts, they'll tell you the next part and ask for your help. A gold ! over someone's head means they're ready."))}</div>
        <div class="cards tales">${Object.entries(M.chains).map(([id, steps]) => {
          const c = sy.chains[id], st = stepOf(id, c.done), hv = f.hearts[id], away = (sy.away || []).includes(id);
          const title = i => esc((stepOf(id, i) || steps[i]).title);
          return card({pic: `<img src="${Farmer.portrait(id)}" alt="">`, title: npcName(id),
            desc: `${steps.map((x, i) => `<span class="${i < c.done ? "built" : ""}">${i < c.done ? "✔ " + title(i) : i === c.done ? (c.open ? "<b>! " + title(i) + "</b>" : st.post ? "✉ " + title(i) : `${st.hearts}♥ · · ·`) : `${x.hearts}♥ · · ·`}</span>`).join("")}`,
            tag: away ? t("Away in Klaten") : !st ? t("Story told") : st.post ? t("By post") : c.open ? (storyFresh && storyFresh.has(id) ? t("New") : ready(c.needs) ? t("Ready") : t("In progress")) : `${hv} / ${st.hearts}♥`,
            tagc: away ? "n" : c.open && storyFresh && storyFresh.has(id) ? "new" : "", cls: c.open ? "owned" : "", attrs: `data-who="${id}"`,
            acts: `${away ? "" : `<button class="btn sm" data-act="open" data-v="neighbours" data-z="${id}">${esc(c.open ? t("Find them") : t("About"))}</button>`}
              ${c.done && !byPost(id, c.done - 1) ? `<button class="btn sm" data-act="replay" data-z="${id}" data-v="${c.done - 1}">${esc(t("Replay"))}</button>` : ""}`});
        }).join("")}</div>`;
    } else if (stab === "village") {
      html += `<div class="lead">${esc(t("What the farm's money builds for Molaö and the coast. Each project goes up in three stages; every stage counts as a friendship with its patrons (a heart each, two for the last stage), and the farm grows with the village (xp). Grandpa's last pages ask for some of them. Funded so far: {n} of {total} stages.",
          {n: num(Object.values(f.projects).reduce((a, b) => a + b, 0)), total: num(META.projects.reduce((a, p) => a + p.stages.length, 0))}))}</div>
        <div class="cards nbcards">${META.projects.map(p => {
          const k = f.projects[p.id] || 0, nx = p.stages[k], lock = f.project_locks[p.id];
          const why = !nx ? "" : lock || (f.coins < nx.cost ? t("Needs {n} more coins", {n: num(nx.cost - f.coins)}) : "");
          return card({pic: `<img src="${Farmer.portrait(p.patrons[0])}" alt="">`, title: p.title,
            desc: `<div class="fam">${p.patrons.map(w => `<figure><img src="${Farmer.portrait(w)}" alt="">${esc(npcName(w))} ${f.hearts[w]}♥</figure>`).join("")}</div>
              <span class="projects">${p.stages.map((s, i) => `<span class="${i < k ? "built" : ""}">${i < k ? "✔" : i === k ? "<b>" + (i + 1) + ".</b>" : i + 1 + "."} ${
                i <= k ? esc(s.title) : "· · ·"}${i < k || i > k ? "" : ` · LV${s.level}`}</span>`).join("")}</span>
              ${nx ? `<span class="small">${esc(nx.desc)}</span>` : `<span class="small">${esc(p.stages[p.stages.length - 1].desc)}</span>`}`,
            price: nx ? nx.cost : null, tag: !nx ? t("✔ Finished") : lock ? `LV${nx.level}` : t("Stage {k} of {n}", {k: num(k + 1), n: num(p.stages.length)}), tagc: !nx ? "" : lock ? "lock" : "lv",
            cls: !nx ? "owned" : "", why,
            acts: nx ? `<button class="btn sm go" data-act="project" data-v="${p.id}" ${why ? "disabled" : ""}>${esc(t("Fund it"))}</button>` : ""});
        }).join("")}</div>`;
    } else if (stab === "margins") {
      const ids = Object.keys(M.notes || {});
      html += `<div class="lead">${esc(t("Grandpa wrote in the margins of the notebook, in pencil, when something on the farm reminded him. Found: {n} of {total}.", {n: num(sy.notes.length), total: num(ids.length)}))}</div>
        ${sy.notes.length ? `<div class="margins">${ids.map((id, i) => sy.notes.includes(id) ? `<p class="pencil" style="--wob:${(i * 7) % 5 - 2}">${esc(M.notes[id])}</p>`
          : `<p class="ruled" aria-label="${esc(t("A margin note not found yet"))}"></p>`).join("")}</div>` : `<div class="empty">${esc(t("Nothing written here yet."))}</div>`}`;
    } else if (stab === "keeps") {
      const ks = Object.keys(M.keeps);
      html += `<div class="lead">${esc(t("Things people gave you along the way: {n} of {total}. Some of them will matter later.", {n: num(sy.keeps.length), total: num(ks.length)}))}</div>
        <div class="cards keeps">${ks.map(k => sy.keeps.includes(k) ? card({pic: pic(icoSrc("check")), title: M.keeps[k][0], desc: esc(M.keeps[k][1])})
          : card({pic: pic(icoSrc("lock")), title: "· · ·", desc: esc(t("Not yet."))})).join("")}</div>`;
    } else {
      html += sy.letters.length ? `<div class="letters">${sy.letters.slice().reverse().map(k => `<div class="letterpaper"><b>${esc(M.letters[k][0])}</b>${
          M.letters[k][2] ? ` <span class="from">${esc(t("from {name}", {name: M.letters[k][2]}))}</span>` : ""}<p>${esc(M.letters[k][1])}</p></div>`).join("")}</div>`
        : `<div class="lead">${esc(t("No letters yet. Letters come from Gawalo, and from further away."))}</div>`;
    }
    return {title: t("STORY"), html, vals: {}, key: JSON.stringify([stab, sy, f.hearts, storyFresh ? [...storyFresh] : 0, stab === "village" ? [f.projects, f.project_locks, f.coins] : 0,
      stab === "notebook" ? [fids.map(k => f.coins >= (sy.fund_cost[k] || 0)), hour >= 5 && hour < 12, f.ended, flags.length] : 0, stab === "people" ? [flags.length, f.today.festival] : 0])};
  },
  shroom() {                            // the kumbung: racks of baglogs, the air inside, what to buy
    const f = S.farm, k = f.shroom, M = META, lv = f.level, b = M.shroom_build;
    const how = `<h3>${ico("book")} ${esc(t("HOW MUSHROOMS GROW"))}</h3><div class="lead">${t("A <b>baglog</b> is a bag of sawdust and rice bran, sterilised and seeded with spawn. First the white mycelium <b>runs</b> through the bag in the dark, faster when the air suits the species. Then <b>pins</b> form and swell into mushrooms, but only in <b>humid</b> air: below the species' humidity they dry and shrink back.")}
      ${t("Pick them when <b>ready</b>, or they drop spores (half the packs) and then rot. After a short <b>rest</b> the bag fruits again, for a few flushes, and then it's <b>spent</b>: take it out for the compost (four bags make a sack of fertilizer).")}
      ${t("Stale air full of CO₂ grows leggy, light mushrooms, so <b>air the house</b> now and then. Hygiene slips a little every hour; a dirty or soaking-wet house lets <b>green mould</b> in, and a mouldy bag spreads it to its neighbours: take it out fast and <b>sweep</b>.")}</div>`;
    if (!k.built) {
      const ok = lv >= b.level, can = ok && f.coins >= b.cost;
      const html = `<div class="hero"><div class="heropic">${pic(icoSrc("oyster_i"))}</div><div><h3>${esc(t("A KUMBUNG FOR MUSHROOMS"))}</h3>
          <div class="lead">${esc(t("A bamboo mushroom house with a thick thatch roof, in the shady top corner of the homestead. One rack holds 12 baglogs. Mushrooms grow in hours, not weeks, and sell well at the market."))}</div>
          <div class="row"><button class="btn go" data-act="sh" data-a="build" ${can ? "" : "disabled"}>${ico("coin")} ${esc(t("Build it · {n}", {n: num(b.cost)}))}</button>
          ${ok ? "" : `<span class="small">${esc(t("Reach level {n} first.", {n: num(b.level)}))}</span>`}</div></div></div>
        <h3>${ico("oyster_i")} ${esc(t("WHAT YOU CAN GROW"))}</h3><div class="cards">${Object.entries(M.shrooms).map(([id, sp]) => card({pic: pic(icoSrc(id + "_i")), title: sp.name,
          desc: `${esc(sp.local)} · ${esc(t("{n} flushes · {lo}–{hi} °C, humidity {rh} %+", {n: sp.flushes, lo: sp.t[0], hi: sp.t[1], rh: sp.rh}))}`, price: sp.bag})).join("")}</div>` + how;
      return {title: t("MUSHROOM HOUSE"), html, vals: {}, key: JSON.stringify([lv >= b.level, f.coins >= b.cost])};
    }
    const c = k.count || {}, room = k.cap - k.bags.length, spIn = [...new Set(k.bags.map(x => x[0]))];
    const band = spIn.length ? spIn.map(id => M.shrooms[id]) : [M.shrooms.oyster];
    const tOk = band.every(sp => k.t >= sp.t[0] && k.t <= sp.t[1]), rhOk = band.every(sp => k.rh >= sp.rh);
    const stageNames = [["spawn", n => t("{n} running", {n})], ["fruit", n => t("{n} pinning", {n})], ["ready", n => t("{n} ready", {n})], ["rest", n => t("{n} resting", {n})],
                        ["spent", n => t("{n} spent", {n})], ["mould", n => t("{n} mouldy", {n})]];
    const html = `<div class="shroomtop"><img class="rack" src="${rackPic(k)}" alt="${esc(t("The racks of baglogs"))}">
      <div class="gauges">
        <div class="small">${esc(t("Temperature"))} <b data-k="kt"></b> <span class="${tOk ? "okc" : "badc"}">${esc(tOk ? t("✔ suits them") : t("✘ outside their band"))}</span></div><div class="bar"><i data-w="kt"></i></div>
        <div class="small">${esc(t("Humidity"))} <b data-k="krh"></b> <span class="${rhOk ? "okc" : "badc"}">${esc(rhOk ? t("✔ pins can grow") : t("✘ too dry for pins"))}</span></div><div class="bar rh"><i data-w="krh"></i></div>
        <div class="small">${esc(t("Stale air (CO₂)"))} <b data-k="kco2"></b> ${k.co2 > 60 ? `<span class="badc">${esc(t("✘ leggy mushrooms"))}</span>` : ""}</div><div class="bar co2"><i data-w="kco2"></i></div>
        <div class="small">${esc(t("Hygiene"))} <b data-k="kclean"></b> ${k.clean < 50 ? `<span class="badc">${esc(t("✘ mould risk"))}</span>` : ""}</div><div class="bar hp ok"><i data-w="kclean"></i></div>
        <div class="small">${esc(stageNames.filter(([s2]) => c[s2]).map(([s2, l]) => l(num(c[s2]))).join(" · ") || t("No baglogs yet: buy some below."))}</div>
      </div></div>
      <div class="row shroomacts">
        <button class="btn go" data-act="sh" data-a="harvest" ${k.ready ? "" : "disabled"}>${ico("basket")} ${esc(tn("Pick {n} pack", "Pick {n} packs", k.ready, {n: k.ready ? num(k.ready) : ""}))}</button>
        <button class="btn" data-act="sh" data-a="mist" ${k.upgrades.includes("humidistat") ? "" : ""}>${ico("rain")} ${esc(t("Mist"))}</button>
        <button class="btn" data-act="sh" data-a="air">${ico("cloud")} ${esc(t("Air it out"))}</button>
        <button class="btn" data-act="sh" data-a="sweep">${ico("check")} ${esc(t("Sweep and lime"))}</button>
        <button class="btn" data-act="sh" data-a="clear" ${(c.spent || 0) + (c.mould || 0) ? "" : "disabled"}>${ico("fertilizer")} ${esc(t("Take out {n} old bags", {n: num((c.spent || 0) + (c.mould || 0))}))}</button>
      </div>
      ${k.upgrades.includes("humidistat") ? `<div class="small">${esc(t("The humidistat mists by itself below 86 %."))}</div>` : ""}
      <h3>${ico("oyster_i")} ${esc(t("BUY BAGLOGS"))} <span class="small">${esc(t("room for {n}", {n: num(room)}))}</span></h3>
      <div class="cards">${Object.entries(M.shrooms).map(([id, sp]) => { const lock = k.locks[id], n1 = Math.min(room, 6);
        return card({pic: pic(icoSrc(id + "_i")), title: sp.name, cls: lock ? "locked" : "",
          desc: `${esc(sp.local)} · ${t("runs in {spawn} h, fruits in {fruit} h · {n} flushes · {lo}–{hi} °C · humidity {rh} %+ · sells {coin} {price} a pack", {spawn: sp.spawn_h, fruit: sp.fruit_h, n: sp.flushes, lo: sp.t[0], hi: sp.t[1], rh: sp.rh, coin: ico("coin"), price: sp.sell})}`,
          price: sp.bag, tag: lock ? esc(lock) : "", tagc: "bad",
          acts: lock ? "" : `<button class="btn sm" data-act="sh" data-a="buy" data-v="${id}" data-n="1" ${room && f.coins >= sp.bag ? "" : "disabled"}>${esc(t("Buy {n}", {n: num(1)}))}</button>
            ${n1 > 1 ? `<button class="btn sm go" data-act="sh" data-a="buy" data-v="${id}" data-n="${n1}" ${f.coins >= sp.bag * n1 ? "" : "disabled"}>${esc(t("Buy {n}", {n: num(n1)}))} · ${num(sp.bag * n1)}</button>` : ""}`}); }).join("")}</div>
      <h3>${ico("wrench")} ${esc(t("UPGRADES"))}</h3>
      <div class="cards">${Object.entries(M.shroom_ups).map(([id, u]) => { const own = k.upgrades.includes(id), lock = lv < u.level ? t("Level {n}", {n: num(u.level)}) : id === "rack3" && !k.upgrades.includes("rack2") ? t("Second rack first") : "";
        return card({pic: pic(icoSrc({rack2: "lumber", rack3: "lumber", humidistat: "rain", fan: "cool", cooler: "cold"}[id])), title: u.title, desc: esc(u.desc), cls: own ? "owned" : lock ? "locked" : "",
          price: own ? null : u.cost, tag: own ? t("Installed") : lock, tagc: own ? "" : "bad",
          acts: own || lock ? "" : `<button class="btn sm go" data-act="sh" data-a="upgrade" data-id="${id}" ${f.coins >= u.cost ? "" : "disabled"}>${esc(t("Install"))}</button>`}); }).join("")}</div>` + how;
    const vals = {kt: `${I18N.dec(k.t, 1)} °C`, krh: `${Math.round(k.rh)} %`, kco2: `${k.co2} %`, kclean: `${k.clean} %`,
                  "w:kt": Math.max(0, Math.min(100, (k.t - 10) * 3.3)), "w:krh": k.rh, "w:kco2": k.co2, "w:kclean": k.clean};
    return {title: t("MUSHROOM HOUSE"), html, vals, key: JSON.stringify([k.bags.map(x => x[0] + x[1] + Math.round(x[2] * 4)), k.ready, k.upgrades, k.locks, room, f.coins >= 25, f.coins >= 4000, tOk, rhOk, k.co2 > 60, k.clean < 50])};
  },
  bus(h, at) {                          // the village bus: Pak Halawa drives you round the north coast
    const f = S.farm, free = f.world.includes("free_bus"), fare = free ? 0 : META.bus_fare, stops = Village.STOPS;
    const where = {lotu: t("Molaö: the market, Toko Hendra, Bengkel Yuni and the stone square."), lahewa: t("Talewu harbour: Ama Dodo's jetty and boats, and the lighthouse."),
                   tuhemberua: t("Fanuwö: Bu Sari's rice paddies on the north-east coast."), farmroad: t("The farm road: a short walk east to your own gate.")};
    const html = `<div class="talk"><img class="portrait" src="${Farmer.portrait("halawa")}" alt=""><div class="talkbody"><div class="who">PAK HALAWA</div>
        <div class="speech">“${esc(free ? t("Friends ride free! Where to?") : t("Where to? It's {n} coins anywhere on the line.", {n: num(fare)}))}”</div></div></div>
      <div class="cards">${Object.entries(stops).filter(([id]) => id !== at).map(([id, st]) => card({pic: pic(icoSrc("bus")), title: st.title, desc: where[id],
        price: free ? null : fare, tag: free ? t("Free pass") : "", acts: `<button class="btn sm go" data-act="ride" data-v="${id}" ${f.coins < fare ? "disabled" : ""}>${esc(t("Ride"))}</button>`})).join("")}</div>`;
    return {title: t("VILLAGE BUS"), html, vals: {}, key: JSON.stringify([at, free, f.coins >= fare])};
  },
  calendar() {
    const f = S.farm, cal = f.calendar, wx = {clear: "sun", cloudy: "cloud", rain: "rain", storm: "storm"};
    const se = META.seasons.find(x => x.id === cal.season);
    const fore = [f.today, ...f.forecast];
    const grid = META.seasons.map((sz, si) => `<div class="season"><div class="small"><b style="color:var(--gold)">${esc(sz.title)}</b></div>
      <div class="cal">${Array.from({length: META.season_days}, (_, k) => {
        const doy = si * META.season_days + k, fest = META.festivals[doy], ahead = (doy - cal.doy + META.year_days) % META.year_days;
        const w = ahead < fore.length ? fore[ahead] : null;
        return `<div class="${doy === cal.doy ? "today" : doy < cal.doy ? "past" : ""}" title="${fest ? esc(fest.title + ": " + fest.desc) : ""}">
          <b>${k + 1}</b>${w ? ico(wx[w.weather]) : ""}${fest ? '<span class="fest">★</span>' : ""}</div>`;
      }).join("")}</div></div>`).join("");
    const td = f.today, notes = [td.festival && `★ ${META.festivals[cal.doy].title}: ${META.festivals[cal.doy].desc}`, td.heat && t("Heatwave: 4 °C hotter outside."),
      td.drought && t("Drought: the well refills slowly."), td.flood && t("Flood: the storm muddied the pens."), td.merchant && t("The travelling merchant is at the house.")].filter(Boolean);
    const html = `<div class="small">${t("Year {y}, day {d} of {days}. {season}, day {sd} of {sdays}.", {y: num(cal.year), d: num(cal.doy + 1), days: num(META.year_days),
        season: `<b style="color:var(--ink)">${esc(se.title)}</b>`, sd: num(cal.season_day), sdays: num(META.season_days)})}</div>
      <div class="note">${t("Growing faster this season: {crops}.", {crops: se.crops.map(c => esc(cropName(c))).join(", ")})}</div>
      ${notes.length ? `<div class="result small">${notes.map(esc).join("<br>")}</div>` : ""}
      <h3>${esc(t("FORECAST"))}</h3><div class="row" style="margin-top:0">${fore.map((w, k) => `<span class="chip">${esc([t("Today"), t("Tomorrow"), t("In 2 days"), t("In 3 days")][k])} ${ico(wx[w.weather])}${w.heat ? " " + esc(t("hot")) : ""}</span>`).join("")}</div>
      <h3>${esc(t("THE FARM YEAR"))}</h3><div class="seasons">${grid}</div>
      <div class="note" style="margin-top:6px">${t("★ festivals: {list}. The weather comes from each season's odds; you can't change it.", {list: Object.values(META.festivals).map(x => esc(x.title)).join(", ")})}</div>`;
    return {title: t("CALENDAR"), html, vals: {}, key: JSON.stringify([cal, f.today, f.forecast])};
  },
  merchant() {
    const f = S.farm, m = f.today.merchant;
    return {title: t("TRAVELLING MERCHANT"), vals: {}, key: JSON.stringify([m, f.coins >= (m ? m.price : 0)]),
      html: m ? `<div class="small">${esc(t('"Only today, friend: a {item}, cheaper than in any market."', {item: m.title.toLowerCase()}))}</div>
        <div class="shop" style="margin-top:6px"><div><span class="what"><b>${esc(m.title)}</b><span class="small">${ico("coin")} ${num(m.price)}
          ${esc(t("(market price {n})", {n: num(m.seeds ? m.n * S.farm.seed_price[m.seeds] : META.cosmetics.find(c => c.id === m.id).cost)}))}</span></span>
          <button class="btn sm go" data-act="merchant" ${f.coins >= m.price ? "" : "disabled"}>${esc(t("Buy"))}</button></div></div>` :
        `<div class="note">${esc(t("The merchant has moved on. Maybe another day."))}</div>`};
  },
  install() {
    return {title: t("PLAY IT LIKE AN APP"), vals: {}, key: String(!!installEvt) + standalone(),
      html: standalone() ? `<div class="small">${esc(t("You are playing the installed app. Nice!"))}</div>` :
        `<div class="small">${esc(t("Add the farm to your home screen: it opens full screen like an app, and after the first visit it plays without a connection."))}</div>
        ${installEvt ? `<div class="row"><button class="btn go" data-act="install">${esc(t("Install the app"))}</button></div>` : ""}${installSteps()}`};
  },
  about() {
    return {title: t("WHAT IS REAL AND WHAT IS GAME"), vals: {}, key: "about", html: `<ul>
      <li>${t("<b>Real:</b> the PLC program {file} runs unmodified in an IEC 61131-3 interpreter, scan by scan (50 ms), in your browser: one copy for each greenhouse. It is the same file that passes the automated tests and runs on OpenPLC Runtime v4.", {file: "<code>greenhouse.st</code>"})}</li>
      <li>${t("<b>Model:</b> each greenhouse — weather, air, crop water use, pump and dripper hydraulics, nutrient and pH chemistry — is a physics model. The PLC only sees it through its sensors. The map draws the physical plant; the panels show what the sensors say.")}</li>
      <li>${t("<b>Upgrades:</b> the shade net, pad-and-fan cooling, fogging and light-sum watering are functions the PLC always has; until you buy the hardware their set points are parked where they never act.")}</li>
      <li>${t("<b>Game:</b> crops, animals, land, coins, levels, items, problems and achievements are added for this page, on an accelerated clock.")}</li>
    </ul><div class="small">${esc(t("Animal sprites and the soil texture: supplied by the author. Farmer character: GelasTinta character pack."))}</div>
    <div class="row"><a class="btn sm" href="https://github.com/rayangmendrofa/horticulture-farm-plc" target="_blank" rel="noopener">${esc(t("Project, documents and tests"))}</a></div>`};
  },
  map() {
    const f = S.farm, cells = Object.entries(META.plots).sort((a, b) => a[1].row - b[1].row || a[1].col - b[1].col);
    const sale = new Set(f.shop.filter(i => i.id.startsWith("land:")).map(i => i.id.slice(5)));
    const what = {home: t("Homestead"), gh1: "GH-1", gh2: "GH-2", gh3: "GH-3", coop: t("Coop + sty"), barn: t("Cow barn"), pasture: t("Sheep meadow"), pond: t("Fish pond"), orchard: t("Mango grove")};
    const html = `<div class="small">${esc(t("The farm is nine plots. Buy the ones next to land you own to grow in any direction."))}</div>
      <div class="map" style="margin-top:8px">${cells.map(([id, P]) => {
        const own = f.land.includes(id), it = f.shop.find(i => i.id === "land:" + id);
        return `<button class="btn ${own ? "own" : sale.has(id) ? "sale" : "wild"}" data-act="plot" data-v="${id}">
          ${ico(PLOT_ICON[id])}<b>${esc(what[id])}</b><span>${own ? esc(t("owned")) : sale.has(id) ? `${ico("coin")} ${num(P.cost)} · LV${P.level}` : esc(t("beyond reach"))}</span>
          ${!own && it && it.ok ? `<span>${esc(t("tap to buy"))}</span>` : ""}</button>`;
      }).join("")}</div>
      <div class="row"><button class="btn sm" data-act="zoom" data-v="1">${esc(t("Zoom in"))}</button><button class="btn sm" data-act="zoom" data-v="-1">${esc(t("Zoom out"))}</button></div>` + island();
    return {title: t("MAP"), html, vals: {}, key: JSON.stringify([scene, f.land, [...sale], f.shop.filter(i => i.id.startsWith("land:")).map(i => i.ok)])};
  },
  land(h, pid) {
    const f = S.farm, P = META.plots[pid], it = f.shop.find(i => i.id === "land:" + pid);
    const what = {gh2: t("a second greenhouse with its own PLC"), gh3: t("a third greenhouse with its own PLC"), coop: t("a chicken coop and a pig sty"),
                  barn: t("a cow barn"), pasture: t("a sheep meadow"), pond: t("a fish pond"), orchard: t("a mango grove")}[pid] || "";
    return {title: P.title.toUpperCase(), vals: {}, key: JSON.stringify([it, f.land]),
      html: `<div class="note">${esc(t("Wild land. Once it is yours, it has room for {what}.", {what}))}</div>` +
        (it ? `<div class="shop" style="margin-top:6px">${shopRow(it)}</div>` : `<div class="small" style="margin-top:6px">${esc(t("Buy the land next to it first."))}</div>`)};
  },
  city() {                              // update 5: a day trip to Gawalo by car
    const f = S.farm, c = f.city, basket = Object.entries(f.produce).filter(([, n]) => n > 0);
    const worth = Math.round(basket.reduce((a, [p, n]) => a + n * f.produce_price[p], 0) * META.city_market_k);
    const crops = f.crops.filter(k => c.wholesale[k] != null);
    const html = `<div class="small">${esc(t("Thirty-four kilometres down the coast road. The big market buys once a day, Nenek expects you once a season, and the wholesaler sells seed in packs of {n} at {pct} % off.", {n: num(META.wholesale_pack), pct: num((1 - META.wholesale_k) * 100)}))}</div>
      <div class="cards">
        ${card({pic: `<img src="${Portrait.url("aminah", "happy")}" alt="">`, title: t("Nenek Aminah's house"), desc: esc(t("Lunch, twice. She sends you home with ginger tea and seed coating.")),
          tag: c.nenek ? t("Visited") : "", why: c.nenek ? esc(t("You've been this season")) : "",
          acts: `<button class="btn sm go" data-act="city" data-v="nenek" ${c.nenek ? "disabled" : ""}>${esc(t("Visit"))}</button>`})}
        ${card({pic: pic(icoSrc("market")), title: "Pasar Gawalo", desc: esc(t("The big market pays {pct} % more for the whole basket.", {pct: num((META.city_market_k - 1) * 100)})),
          price: worth || null, why: esc(c.done.includes("market") ? t("Sold here today") : basket.length ? "" : t("The basket is empty")),
          acts: `<button class="btn sm go" data-act="city" data-v="market" ${c.done.includes("market") || !basket.length ? "disabled" : ""}>${esc(t("Sell the basket"))}</button>`})}
      </div>
      <h3>${ico("seedpack")} ${esc(t("THE SEED WHOLESALER"))}</h3>
      <div class="cards">${crops.map(k => card({pic: `<img src="${cropIconURL(k)}" alt="">`, title: cropName(k), desc: esc(tn("{n} packet in the shed", "{n} packets in the shed", 2, {n: num(f.seeds[k] || 0)})),   // always the plural form here, as it always read
        price: c.wholesale[k], acts: `<button class="btn sm" data-act="city" data-v="seeds" data-z="${k}" ${f.coins < c.wholesale[k] ? "disabled" : ""}>${esc(t("Buy {n}", {n: num(META.wholesale_pack)}))}</button>`})).join("")}</div>`;
    return {title: "GAWALO", html, vals: {}, key: JSON.stringify([c, f.produce, f.seeds, Math.floor(f.coins / 50)])};
  },
  more() {
    const sp = [[0, "pause", t("Pause")], [1, "play", "1×"], [5, "ff", "5×"], [20, "fff", "20×"], ["max", "max", t("Max")]];
    const wx = {clear: "sun", cloudy: "cloud", rain: "rain", storm: "storm"};
    const html = `${I18N.moreSection()}<h3>${esc(t("SPEED"))}</h3><div class="sheet-grid">${sp.map(([v, i, l]) => `<button class="btn ${String(speed) === String(v) ? "on" : ""}" data-act="speed" data-v="${v}">${ico(i)} ${esc(l)}</button>`).join("")}
        <button class="btn" data-act="skip">${ico("moon")} ${esc(t("Next morning"))}</button></div>
      <h3>${esc(t("SEASON"))}</h3><div class="sheet-grid"><button class="btn" data-act="open" data-v="calendar">${ico("calendar")} ${esc(t("Calendar"))}</button></div>
      <h3>${esc(t("FARM"))}</h3><div class="sheet-grid">
        <button class="btn" data-act="open" data-v="trees">${ico("tree")} ${esc(t("Trees"))}</button>
        <button class="btn" data-act="open" data-v="order">${ico("basket")} ${esc(t("Orders"))}</button>
        <button class="btn" data-act="guide">${ico("tea")} ${esc($("guide").classList.contains("min") ? t("Show farmer") : t("Hide farmer"))}</button>
        <button class="btn" data-act="problems" data-v="${S.farm.problems_on ? "off" : "on"}">${ico("wrench")} ${esc(S.farm.problems_on ? t("Problems: on") : t("Problems: off"))}</button>
        <button class="btn ${installEvt ? "go" : ""}" data-act="open" data-v="install">${ico("phone")} ${esc(t("Install app"))}</button>
        <button class="btn" data-act="open" data-v="about">${ico("info")} ${esc(t("About"))}</button>
        <button class="btn" data-act="zoom" data-v="1">${ico("zoomin")} ${esc(t("Zoom in"))}</button><button class="btn" data-act="zoom" data-v="-1">${ico("zoomout")} ${esc(t("Zoom out"))}</button>
        <button class="btn" data-act="sound">${ico(SND.on ? "sound" : "mute")} ${esc(SND.on ? t("Sound: on") : t("Sound: off"))}</button>
        <label id="musicLbl" class="small" for="musicVol" style="grid-column:1/-1">${esc(t("Music: {v}%", {v: num(MUS.vol)}))}</label>
        <input id="musicVol" type="range" min="0" max="100" step="5" value="${MUS.vol}" aria-label="${esc(t("Music volume"))}">
        <button class="btn" data-act="tour">${ico("story")} ${esc(t("Show me around"))}</button>
        <button class="btn bad" data-act="newfarm">${ico("tree")} ${esc(t("New farm"))}</button></div>
      <h3>${esc(t("CHEATS"))}</h3><div class="cheatrow"><input id="cheatIn" type="text" placeholder="${esc(t("What are you cooking?"))}" autocomplete="off" spellcheck="false" aria-label="${esc(t("Cheat"))}">
        <button class="btn" data-act="cheat">${esc(t("Run"))}</button></div>
      ${S.farm.cheated ? `<div class="small" style="margin-top:6px">${esc(t("This farm has used cheats."))}</div>` : ""}
      <div class="note" style="margin-top:8px">${esc(standalone() ? t("Running as an app.") : t("Install it to play full screen from your home screen."))}
        ${esc(t("The PLC program is real; the farm around it is a game."))} <a class="tapLink" href="https://github.com/rayangmendrofa/horticulture-farm-plc" target="_blank" rel="noopener">${esc(t("How it works"))}</a></div>`;
    return {title: t("MORE"), html, vals: {}, key: JSON.stringify([speed, S.weather.look, S.farm.problems_on, !!installEvt, $("guide").classList.contains("min"), S.farm.cheated])};
  },
  order() {
    const f = S.farm, o = f.order;
    const rows = Object.entries(f.prices_now).filter(([c]) => f.crops.includes(c)).map(([c, v]) =>
      `<div><span><img src="${cropIconURL(c)}" alt=""> ${esc(cropName(c))}${c === f.today.hot ? " ▲" : c === f.today.glut ? " ▼" : ""}</span><b>${esc(t("{v} /kg", {v: perKg(v)}))}</b></div>`).join("");
    const html = (o ? `<div class="small">${t("The buyer wants {what} by day {n}.", {what: `<b style="color:var(--ink)">${esc(t("{n} {unit} of {product}", {n: num(o.kg), unit: orderUnit(o), product: (o.crop ? cropName(o.crop) : orderName(o)).toLowerCase()}))}</b>`, n: num(o.due + 1)})}
        ${esc(o.crop ? t("Harvests of it count automatically.") : t("Collect it from your animals, then deliver it from the basket (you have {n}).", {n: num(f.produce[o.product])}))}
        ${t("Bonus when it's full: {coin} {n}.", {coin: ico("coin"), n: num(o.bonus)})}</div>
        <div class="bar"><i style="width:calc(${Math.min(100, 100 * o.got / o.kg)}% - 4px)"></i></div><div class="small">${num(o.got)} / ${num(o.kg)} ${orderUnit(o)}</div>
        ${o.product ? `<div class="row"><button class="btn go" data-act="deliver" ${f.produce[o.product] ? "" : "disabled"}>${esc(t("Deliver from the basket"))}</button></div>` : ""}`
      : `<div class="note">${esc(t("No buyer today. Orders come with the morning."))}</div>`) +
      `<h3>${esc(t("TODAY'S PRICES"))}</h3><div class="kv">${rows}</div>`;
    return {title: t("BUYER'S ORDER"), html, vals: {}, key: JSON.stringify([o, f.prices_now, f.today, f.produce])};
  },
  trees() {
    const tabs = [["crops", "tree", t("Crop tree")], ["ups", "gear", t("Upgrade tree")]].map(([k, i, l]) =>
      `<button class="btn ${k === ttab ? "on" : ""}" data-act="ttab" data-v="${k}">${ico(i)}${l}</button>`).join("");
    const f = S.farm;
    return {title: t("TREES"), html: `<div class="tabs">${tabs}</div>
      <div class="legend"><span class="lg done">${esc(t("harvested / owned"))}</span><span class="lg open">${esc(t("ready to plant or buy"))}</span><span class="lg locked">${esc(t("locked"))}</span></div>
      ${ttab === "crops" ? cropTree() : upTree()}
      <div class="note">${esc(ttab === "crops" ? t("Harvest a crop to open the ones below it. Some need an upgrade or a level too.")
        : t("Tools are the roots. Each upgrade needs the one above it. Click a node to buy or build it."))}</div>`,
      vals: {}, key: JSON.stringify([ttab, f.crops, f.crops_done, f.crop_locks, f.upgrades, f.tools, f.shop.map(i => [i.id, i.ok]), f.level])};
  },
  lot(i) {
    const it = S.farm.shop.find(x => x.id === `house:${i}`);
    const html = it ? `<div class="note">${esc(t("An empty lot. A new greenhouse here gets its own PLC running the same program."))}</div><div class="shop">${shopRow(it)}</div>`
      : `<div class="note">${esc(t("Build {house} first.", {house: META.house_names[i - 1]}))}</div>`;
    return {title: t("LOT {house}", {house: META.house_names[i]}), html, vals: {}, key: JSON.stringify([it, S.farm.parts, S.farm.tools])};
  },
};
// ---------------------------------------------------------------- crop tree and upgrade tree (SVG)
let CT = {};
const lockWhy = k => (S && S.farm.crop_locks[k]) || "";
const NODE_W = 156, NODE_H = 86, COL_W = 172, ROW_H = 110;
function wrap(s, n = 17) {
  const out = [""];
  if (/[\u0E00-\u0E7F]/.test(s)) {    // Thai: dictionary words; the spaces stay as tokens and only line ends are trimmed (as I18N.wrap)
    for (const w of I18N.words(s)) {
      const l = out[out.length - 1];
      if (l.trim() && out.length < 2 && I18N.width((l + w).trim()) > n) { out[out.length - 1] = l.trim(); out.push(/^\s+$/.test(w) ? "" : w); }
      else out[out.length - 1] = l + w;
    }
    return out.map(l => l.trim());
  }
  for (const w of s.split(" ")) {
    if ((out[out.length - 1] + " " + w).trim().length > n && out.length < 2) out.push(w);
    else out[out.length - 1] = (out[out.length - 1] + " " + w).trim();
  }
  if (out.length > 1 && out[1].length > n + 2) out[1] = out[1].slice(0, n + 1).trimEnd() + "…";   // two lines at most: the full text is in the label
  return out;
}
function treeSVG(nodes, edges) {
  const rows = Math.max(...nodes.map(n => n.row)) + 1;
  const pos = n => [6 + n.col * COL_W, 6 + n.row * ROW_H];
  const by = Object.fromEntries(nodes.map(n => [n.id, n]));
  const col = {done: "#6cc37a", open: "#f2c14e", locked: "#5d6672"};
  const lines = edges.map(([a, b]) => {
    const [x1, y1] = pos(by[a]), [x2, y2] = pos(by[b]), cx1 = x1 + NODE_W / 2, cx2 = x2 + NODE_W / 2, my = y1 + NODE_H + (ROW_H - NODE_H) / 2;
    const st = by[a].state === "done" ? (by[b].state === "locked" ? "open" : "done") : "locked";
    return `<path d="M${cx1} ${y1 + NODE_H}V${my}H${cx2}V${y2}" fill="none" stroke="${col[st]}" stroke-width="4" stroke-dasharray="${st === "locked" ? "4 3" : "none"}"/>`;
  }).join("");
  const boxes = nodes.map(n => {
    const [x, y] = pos(n), c = col[n.state], [l1, l2 = ""] = wrap(n.sub, 20), [t1, t2 = ""] = wrap(n.title, 12), lk = n.state === "locked";
    const font = `font-family="${I18N.svgFont}"`, full = n.full || n.title;
    return `<g class="node ${n.state}" data-act="node" data-v="${n.id}" style="cursor:pointer" role="button" tabindex="0" aria-label="${esc(full)}: ${esc(n.sub)}"><title>${esc(full)}: ${esc(n.sub)}</title>
      <rect x="${x + 2}" y="${y + 4}" width="${NODE_W}" height="${NODE_H}" fill="#070914"/>
      <rect class="frame" x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" fill="${lk ? "#161a33" : "#262c52"}" stroke="${c}" stroke-width="3"/>
      <rect x="${x + 5}" y="${y + 5}" width="38" height="38" fill="${lk ? "#0f1222" : "#1a1f3d"}" stroke="#070914" stroke-width="2"/>
      <image href="${n.icon}" x="${x + 8}" y="${y + 8}" width="32" height="32" style="image-rendering:pixelated" opacity="${lk ? 0.4 : 1}"/>
      ${lk ? `<image href="${icoSrc("lock")}" x="${x + 30}" y="${y + 30}" width="16" height="16" style="image-rendering:pixelated"/>` : ""}
      ${n.state === "done" ? `<image href="${icoSrc("check")}" x="${x + 2}" y="${y + 2}" width="16" height="16" style="image-rendering:pixelated"/>` : ""}
      <text x="${x + 49}" y="${y + 21}" fill="${lk ? "#9aa0c4" : "#f1ecd8"}" font-size="14" ${font}>${esc(t1)}</text>
      <text x="${x + 49}" y="${y + 38}" fill="${lk ? "#9aa0c4" : "#f1ecd8"}" font-size="14" ${font}>${esc(t2)}</text>
      <rect x="${x + 3}" y="${y + NODE_H - 35}" width="${NODE_W - 6}" height="32" fill="${lk ? "#12152a" : "#1c2140"}"/>
      <text x="${x + 7}" y="${y + NODE_H - 22}" fill="${c}" font-size="12" ${font}>${esc(l1)}</text>
      <text x="${x + 7}" y="${y + NODE_H - 8}" fill="${c}" font-size="12" ${font}>${esc(l2)}</text></g>`;
  }).join("");
  const cols = Math.max(...nodes.map(n => n.col)) + 1;
  return `<div class="treewrap"><svg viewBox="0 0 ${COL_W * cols + 6} ${rows * ROW_H + 8}" style="display:block;margin:0 auto;width:${COL_W * cols + 6}px;max-width:none">${lines}${boxes}</svg></div>`;
}
const CROP_ICONS = {};
function cropIconURL(c) {
  if (!CROP_ICONS[c]) { const cv2 = document.createElement("canvas"); cv2.width = cv2.height = 16; cropIcon(cv2, c); CROP_ICONS[c] = cv2.toDataURL(); }
  return CROP_ICONS[c];
}
function cropTree() {
  const f = S.farm;
  const nodes = META.crop_tree.map(n => {
    const done = f.crops_done.includes(n.id), open = f.crops.includes(n.id);
    return {...n, title: cropName(n.id), icon: cropIconURL(n.id),   // one crop name everywhere: the full one
      state: done ? "done" : open ? "open" : "locked",
      sub: done ? t("✔ harvested · {v}/kg", {v: perKg(META.prices[n.id])}) : open ? t("Plant it · LV{n}", {n: n.level}) : lockWhy(n.id)};
  });
  return treeSVG(nodes, META.crop_tree.filter(n => n.after).map(n => [n.after, n.id]));
}
function upTree() {
  const f = S.farm;
  const nodes = META.up_tree.map(n => {
    if (n.tool) {
      const tl = META.tools.find(x => x.id === n.id), own = f.tools.includes(n.id);
      return {...n, title: TOOL_SHORT[n.id], full: tl.title || TOOL_SHORT[n.id], icon: icoSrc(n.id), state: own ? "done" : "open", sub: own ? t("✔ in the toolbox") : t("Buy · {n} coins", {n: tl.cost})};
    }
    const u = META.upgrades.find(x => x.id === n.id), it = f.shop.find(x => x.id === "up:" + n.id);
    const done = f.upgrades.includes(n.id), locked = !done && it && (it.locked_by.length || it.missing.some(m => META.tools.some(x => x.id === m)));
    const sub = done ? t("✔ installed") : locked ? t("after {list}", {list: [...it.locked_by.map(upTitle), ...it.missing.filter(m => META.tools.some(x => x.id === m)).map(nameOf)].join(", ")})
      : t("{n} coins · LV{lv}", {n: num(u.cost), lv: u.level});
    return {...n, title: UP_SHORT[n.id], full: u.title || UP_SHORT[n.id], icon: icoSrc(n.id === "solar" ? "sun" : n.id === "fog" ? "cloud" : n.id),
      state: done ? "done" : locked ? "locked" : "open", sub};
  });
  return treeSVG(nodes, META.up_tree.flatMap(n => n.after.map(a => [a, n.id])));
}
const UP_SHORT = {solar: t("Sun sensor"), net: t("Shade net"), film: t("Clear film"), cool: t("Cooling"), fog: t("Fogging"), robot: t("Robot"), cold: t("Cold room")};
const TOOL_SHORT = {wrench: t("Wrench"), multimeter: t("Multimeter"), ladder: t("Ladder")};
const perKg = v => I18N.lang === "en" ? v : I18N.dec(v, Number.isInteger(v) ? 0 : 2);   // a price per kg as the sim rounds it (12.5 stays 12.5 in English)
function treeClick(id) {
  const f = S.farm;
  if (META.crop_tree.some(n => n.id === id)) {
    if (!f.crops.includes(id)) { toast(t("{crop} is locked: {why}", {crop: cropName(id), why: lockWhy(id)})); return; }
    armed = {crop: id, variant: 0}; renderBar(); renderSeedInfo(); closePop(); toast(t("{crop} seed ready: click an empty bed", {crop: cropName(id)}));
  } else if (META.tools.some(x => x.id === id)) {
    if (!f.tools.includes(id)) send({cmd: "buy", item: id});
  } else if (!f.upgrades.includes(id)) {
    const it = f.shop.find(x => x.id === "up:" + id);
    if (it && it.ok) send({cmd: "build", item: it.id});
    else toast(it.locked_by.length ? t("Build {upgrades} first", {upgrades: it.locked_by.map(upTitle).join(t(" and "))}) : it.missing.length ? t("Needs {list}", {list: it.missing.map(nameOf).join(", ")}) :
      it.level > f.level ? t("Needs level {n}", {n: num(it.level)}) : t("Needs {n} more coins", {n: num(it.cost - f.coins)}));
  }
}

function shopRow(it, desc = "") {
  const f = S.farm;
  const why = (it.locked_by || []).length ? t("Build {upgrades} first", {upgrades: it.locked_by.map(upTitle).join(t(" and "))}) :
    it.level > f.level ? t("Needs level {n}", {n: num(it.level)}) : it.cost > f.coins ? t("Needs {n} more coins", {n: num(it.cost - f.coins)}) :
    it.missing.length ? t("Get the missing tools or parts at the market") : f.trouble ? t("Sort out the problem first") : "";
  const needs = needsList(it.tools, it.parts);
  return `<div><span class="what"><b>${esc(it.title)}</b>${desc ? `<span class="small">${esc(desc)}</span>` : ""}
    <span class="small">${ico("coin")} ${num(it.cost)} · ${esc(t("level {n}", {n: num(it.level)}))}${it.roadblock ? " · " + esc(t("roadblock ahead")) : ""}</span>
    ${needs ? `<span class="small">${needs}</span>` : ""}
    ${why ? `<span class="small">${esc(why)}</span>` : ""}</span><button class="btn sm ${it.ok ? "go" : ""}" data-act="build" data-v="${it.id}" ${it.ok ? "" : "disabled"}>${esc(t("Build"))}</button></div>`;
}

function renderPop() {
  if (!pop || !S) return;
  if (!["farm", "story", "market", "lot", "trees", "order", "neighbours", "pen", "more", "map", "land", "install", "about", "calendar", "merchant", "seeds", "home"].includes(pop.type) && pop.h >= S.houses.length) { closePop(); return; }
  const o = POPS[pop.type](pop.h, pop.z), body = $("popBody"), key = pop.type + pop.h + pop.z + o.key;
  if ($("pop").dataset.key !== key) {
    const keep = $("dpick") && $("dpick").value, top = body.scrollTop;
    const big = BIG[pop.type];
    $("popTitle").innerHTML = (big ? ico(big[0]) : "") + esc(o.title); body.innerHTML = o.html; $("pop").dataset.key = key; body.querySelectorAll(".island").forEach(watchIsland);
    $("popNav").innerHTML = big ? Object.entries(BIG).filter(([k]) => k !== "bus").map(([k, [i, l]]) =>
      `<button class="btn ${k === pop.type ? "on" : ""}" data-act="open" data-v="${k}">${ico(i)}<span>${l}</span></button>`).join("") : "";
    if (keep && $("dpick")) $("dpick").value = keep;
    const onTab = $("popNav").querySelector(".btn.on");   // the open menu's name stays in sight in a strip that scrolls
    if (onTab) requestAnimationFrame(() => { const n = $("popNav"), a = onTab.getBoundingClientRect(), b = n.getBoundingClientRect();
      if (a.right > b.right - 28) n.scrollLeft += a.right - b.right + 28; else if (a.left < b.left + 28) n.scrollLeft -= b.left + 28 - a.left; });
    body.scrollTop = top;
    const road = body.querySelector(".road"), cur = road && road.querySelector(".cur");
    if (cur) road.scrollLeft = cur.offsetLeft - road.offsetLeft - road.clientWidth / 2 + cur.offsetWidth / 2;
    const tw = body.querySelector(".treewrap");
    if (tw && pop.treeAt !== ttab) {      // a tree wider than the window opens on the first node you can take next, not on an empty corner
      pop.treeAt = ttab;
      const nd = tw.querySelector("g.node.open") || tw.querySelector("g.node");
      if (nd) { const a = nd.getBoundingClientRect(), b = tw.getBoundingClientRect(); tw.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
    }
    if (pop.type === "story") {
      const who = !pop.shown && pop.z, c = who && body.querySelector(`[data-who="${who}"]`);
      if (c) { c.scrollIntoView({block: "center"}); c.classList.add("flash"); }
      pop.shown = true;                   // later re-renders keep the scroll where the player put it
      if (window.Notify) Notify.viewed(stab);   // the People tab lists every open story, all tagged New: all of them are read
    }
  }
  for (const el of body.querySelectorAll("[data-k]")) {
    const k = el.dataset.k;
    if (k.startsWith("sp:")) el.textContent = +S.houses[pop.h].sp[k.slice(3)].toFixed(2);
    else if (k in o.vals) el.textContent = o.vals[k];
  }
  if (BIG[pop.type]) $("popCoins").innerHTML = `${ico("coin")} ${num(S.farm.coins)}`;
  for (const el of body.querySelectorAll("[data-w]")) el.style.width = `calc(${o.vals["w:" + el.dataset.w]}% - 4px)`;
  for (const r of body.querySelectorAll("[data-sp]")) if (dragging !== r) r.value = S.houses[+r.dataset.h].sp[r.dataset.sp];
}
$("pop").addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b || b.disabled) return;
  const d = b.dataset, h = +(d.h || 0);
  const act = {
    close: closePop,
    harvest: () => send({cmd: "harvest", house: h, zone: +d.z}),
    plant: () => plantArmed(h, +d.z),
    hmi: () => send({cmd: "hmi", house: h, name: d.v}),
    recipe: () => send({cmd: "recipe", house: h}),
    build: () => send({cmd: "build", item: d.v}),
    buy: () => send({cmd: "buy", item: d.v}),
    use: () => send({cmd: "use", item: d.v}),
    cosmetic: () => send({cmd: "cosmetic", id: d.v}),
    spray: () => send({cmd: "spray", house: h, zone: +d.z}),
    animal: () => send({cmd: "animals", action: d.v, pen: d.z}),
    speed: () => setSpeed(d.v === "max" ? "max" : +d.v),
    skip: () => send({cmd: "skip_night"}),
    deliver: () => send({cmd: "deliver"}),
    sell: () => send({cmd: "sell", product: d.v, n: d.n === "all" ? "all" : +d.n}),
    merchant: () => send({cmd: "merchant"}),
    guide: () => { $("sayHide").click(); renderPop(); },
    install: () => installApp(),
    zoom: () => zoom(+d.v),
    sound: () => { setSound(!SND.on); renderPop(); },
    plot: () => {
      const id = d.v, it = S.farm.shop.find(i => i.id === "land:" + id);
      if (S.farm.land.includes(id)) { closePop(); camPlot(id); }
      else if (it) openPop("land", 0, id);
      else toast(t("Buy the land next to it first"));
    },
    repair: () => Games.play(d.v, h),             // the repair is a mini-game; winning it sends the repair
    game: () => Games.practice(d.v),
    hire: () => send({cmd: "repair", house: h, fault: d.v, hire: true}),
    mtab: () => { mtab = d.v; renderPop(); },
    seedbuy: () => send({cmd: "seeds", crop: d.v, n: +d.n}),
    machine: () => send({cmd: "machine", action: d.a, id: d.v}),
    venture: () => send({cmd: "venture", action: "build", id: d.v}),
    vehicle: () => send({cmd: "vehicle", id: d.v}),
    project: () => send({cmd: "project", id: d.v}),
    city: () => send({cmd: "city", action: d.v, crop: d.z}),
    leave: () => { closePop(); playEnding(() => send({cmd: "story", action: "leave"})); },
    gofish: () => { closePop(); Games.solo("fishing", t("+{n} catfish into the basket.", {n: num(META.fish_catch)}), () => send({cmd: "venture", action: "fish"})); },
    staff: () => send({cmd: "staff", action: d.a, who: d.v}),
    ttab: () => { ttab = d.v; renderPop(); },
    node: () => treeClick(d.v),
    open: () => { if (d.tab) mtab = d.tab; openPop(d.v, 0, d.z || 0); },
    stab: () => { stab = d.v; renderPop(); },
    replay: () => {
      closePop(); const M = META.story;
      if (d.v === "intro") Cinema.intro(M.intro, true, null, M.intro_panels);
      else if (d.z === "beat") { const b = M.beats[d.v]; if (b) storyBeat({...b, lines: linesOf(b.lines)}); }   // a replay asks nothing
      else storyMoment(d.z || "ch", +d.v);
    },
    decide: () => { const c = S.farm.story.choice; if (c) { closePop(); storyChoice(c); } },
    handover: () => send({cmd: "story", action: "chapter"}),
    town: () => { closePop(); send({cmd: "story", action: "town"}); },
    grave: () => { closePop(); send({cmd: "story", action: "grave"}); },
    sfund: () => send({cmd: "story", action: "fund", id: d.v}),
    spage: () => send({cmd: "story", action: "page", id: d.v}),
    topic: () => askTopic(d.v, d.a),
    nb: () => {                         // an outing is a mini-game when one is made for them; winning it counts as the outing
      const kind = d.a === "activity" && window.Games && Games.helpKind && Games.helpKind[d.v];
      if (kind && Games.has(kind)) { closePop(); Games.help(d.v, kind); }
      else send({cmd: "neighbour", action: d.a, who: d.v, product: d.p});
    },
    sh: () => send({cmd: "shroom", action: d.a, sp: d.v, n: +d.n || 1, id: d.id}),
    ride: () => { closePop(); send({cmd: "neighbour", action: "ride", who: "halawa", stop: d.v}); },
    travel: () => { closePop(); Farmer.travel(d.v); },
    investigate: () => window.Diagnose && Diagnose.open(h, d.v || null),
    quit: () => send({cmd: "challenge", action: "quit"}),
    practice: () => send({cmd: "challenge", action: "start", house: h}),
    problems: () => send({cmd: "problems", on: d.v === "on"}),
    fault: () => send({cmd: "fault", house: h, name: d.v, on: !S.houses[h].faults.includes(d.v)}),
    clearf: () => send({cmd: "clear_faults", house: h}),
    tour: () => startTour(),
    lang: () => I18N.pick(d.v, true),
    cheat: () => runCheat(),
    newfarm: () => {
      if (!confirm(t("Start a new farm? Coins, buildings, upgrades and achievements in this browser are reset."))) return;
      store.set("gh1-farm", null); store.set("gh1-tut2", null); store.set("gh1-seen", null); if (window.Notify) Notify.reset(); tut = 0; storyBegun = false; tipsSeen.clear();
      sel = {h: 0, z: 0}; armed = null; closePop(); camPlot("gh1"); Farmer.reset(); send({cmd: "new_farm"});
    },
  }[d.act];
  if (act) act();
});
$("pop").addEventListener("input", e => { if (e.target.dataset.sp) { dragging = e.target; e.target.previousElementSibling.textContent = +(+e.target.value).toFixed(2); } });
$("pop").addEventListener("change", e => {
  const r = e.target;
  if (r.dataset.sp) { send({cmd: "setpoint", house: +r.dataset.h, name: r.dataset.sp, value: +r.value}); dragging = null; }
});

// ---------------------------------------------------------------- HUD, lots, seed and item bar
const changed = (el, key) => { if (el.dataset.key === key) return false; el.dataset.key = key; return true; };
// ---------------------------------------------------------------- the goals block on the HUD (#qt): what to do next, ticked off as it happens
// Rows come from the state (no sim fields of its own); the list is rebuilt only when its text changes, never from the frame loop.
const needCount = n => n.need > 1 && n.k !== "pay" && n.k !== "level" ? `${num(Math.min(n.have, n.need))}/${num(n.need)}` : "";
const qtSide = () => !!(window.UI && UI.is("cl"));
let qtPrev = {}, qtMin = store.get("gh1-qt") == null ? !!(window.UI && UI.is("cp")) : store.get("gh1-qt") === "min";   // upright phone: a chip until opened
function questRows() {
  const f = S.farm, sy = f.story, M = META.story, rows = [], cur = M.chapters[sy.chapter], away = sy.away || [];
  const needRows = (needs, pre) => needs.forEach((n, j) => { if (n.k !== "beat") rows.push({q: "nb", key: pre + j, ok: n.have >= n.need, mark: n.have >= n.need ? "✔" : "○", label: needText(n), n: needCount(n)}); });
  let page = null;
  if (cur) {
    const needs = sy.needs || [];
    page = {n: sy.chapter + 1, met: needs.filter(n => n.k !== "beat" && n.have >= n.need).length, all: needs.filter(n => n.k !== "beat").length};
    rows.push({q: "nb", sec: true, label: t("PAGE {n} · {t}", {n: page.n, t: cur.title.toUpperCase()})});
    needRows(needs, `ch${sy.chapter}:`);
    if (ready(needs) && !cur.choose) rows.push({q: "nb", rdy: true, mark: "▸", label: sy.choice ? (M.choice_label[sy.choice] || t("Decide"))
      : sy.manual ? t("Molaö decides at the Ladunö") : sy.handover && !sy.waiting ? sy.handover : sy.handover ? t("Nearly: a few more things first") : sy.turn === "storm" ? t("The wet season is coming.") : t("Done! The page turns soon")});
  } else if (f.ended) {
    const pg = (M.pages || []).find(x => !sy.pages.includes(x.id));
    if (pg) { rows.push({q: "nb", sec: true, label: t("SECOND NOTEBOOK · {t}", {t: pg.title.toUpperCase()})}); needRows((sy.page_needs || {})[pg.id] || [], `pg${pg.id}:`); }
  }
  const tales = Object.entries(sy.chains).filter(([id, c]) => c.open && !away.includes(id)).map(([id, c]) => ({id, c, st: stepOf(id, c.done)}))
    .filter(x => x.st && !x.st.post).map(x => ({...x, miss: (x.c.needs || []).filter(n => n.k !== "beat" && n.have < n.need)}));
  tales.sort((a, b) => (a.miss.length === 0 ? 0 : 1) - (b.miss.length === 0 ? 0 : 1));
  for (const {id, c, st, miss} of tales) {
    const m = miss[0], wait = !m && st.when === "festival" && !f.today.festival;
    rows.push({q: "who", who: id, key: `${id}${c.done}`, met: (c.needs || []).length - miss.length, bang: true, rdy: !m, mark: "!",
      label: t("{name}: {what}", {name: npcName(id), what: m ? needText(m) : st.title}), n: m ? needCount(m) : wait ? t("feast day") : t("Ready"), go: true});
  }
  for (const k of Object.keys(M.funds || {})) if (sy.fund_open[k] && !sy.funds.includes(k)) {
    const cost = sy.fund_cost[k] || 0, lock = sy.fund_locks[k];
    rows.push({q: "nb", mark: "✦", label: M.funds[k].title, n: lock && lock !== "paid" ? "🔒" : `${num(Math.min(f.coins, cost))}/${num(cost)}`, ok: !lock && f.coins >= cost, tip: lock || ""});
  }
  const pn = (sy.needs || []).find(n => n.have < n.need && (n.k === "project" || n.k === "projects")), nextOf = p => p.stages[f.projects[p.id] || 0];
  let pr = null;
  if (pn && pn.k === "project") pr = META.projects.find(p => p.id === pn.a[0]);
  else { const c = META.projects.filter(p => nextOf(p) && !f.project_locks[p.id]).sort((a, b) => nextOf(a).cost - nextOf(b).cost)[0]; if (c && (pn || f.coins >= nextOf(c).cost)) pr = c; }
  if (pr && nextOf(pr)) { const k = f.projects[pr.id] || 0, cost = nextOf(pr).cost;
    rows.push({q: "vil", mark: "⌂", label: t("{t} · stage {k}/{n}", {t: pr.title, k: k + 1, n: pr.stages.length}), n: `${num(Math.min(f.coins, cost))}/${num(cost)}`, ok: f.coins >= cost && !f.project_locks[pr.id]}); }
  const o = f.order, fv = f.favour;
  if (o && o.got < o.kg) rows.push({q: "order", mark: "◷", label: t("Order: {what}", {what: orderName(o)}), n: `${num(o.got)}/${num(o.kg)} ${orderUnit(o)}`});
  if (fv && fv.got < fv.n) rows.push({q: "fav", who: fv.who, mark: "♥", label: t("{name}: {what}", {name: npcName(fv.who), what: fv.crop ? cropName(fv.crop) : PRODUCT[fv.product][0]}),
    n: `${num(fv.got)}/${num(fv.n)} · ${t("day {d}", {d: fv.due + 1})}`});
  return {rows, page, open: tales.length};
}
function renderQuest() {
  const el = $("qt");
  if (!el || !S || !META || !S.farm.story) return;
  const {rows, page, open} = questRows(), side = qtSide(), cap = side ? 3 : 5;
  const body = rows.filter(r => !(r.sec && side)), shown = [];
  let n = 0;
  for (const r of body) { if (!r.sec && ++n > cap) break; shown.push(r); }
  const more = body.filter(r => !r.sec).length - Math.min(n, cap);
  const sum = page ? `📖 ${t("Page {n}", {n: page.n})} · ${page.met}/${page.all}` : open ? t("{n} stories", {n: open}) : t("✔ All caught up");
  const key = JSON.stringify([shown, more, sum, open, qtMin]);
  if (el.hidden) el.hidden = false;
  if (!changed(el, key)) return;
  const prev = qtPrev; qtPrev = {};
  for (const r of rows) if (r.key) { const v = r.met != null ? r.met : r.ok ? 1 : 0; qtPrev[r.key] = v; r.just = r.key in prev && v > prev[r.key]; }
  $("qtSum").innerHTML = esc(sum) + (open ? ' <span class="bang">!</span>' : "");
  el.classList.toggle("min", qtMin); el.classList.toggle("calm", !page && !open);
  $("qtHead").setAttribute("aria-expanded", String(!qtMin)); el.querySelector(".qtArr").textContent = qtMin ? "▸" : "▾";
  $("qtBody").innerHTML = shown.map((r, i) => r.sec ? `<li class="sec" data-i="${i}">${esc(r.label)}</li>`
    : `<li class="${r.ok ? "ok " : ""}${r.bang ? "bang " : ""}${r.rdy ? "rdy " : ""}${r.just ? "just" : ""}" data-i="${i}" role="button" tabindex="0" title="${esc(r.tip || r.label)}">`
      + `<span class="m">${r.mark || ""}</span><span class="l">${esc(r.label)}</span>${r.n ? `<span class="n">${esc(r.n)}</span>` : ""}`
      + `${r.go ? `<button class="btn sm go" data-go="${r.who}" aria-label="${esc(t("Go to {who}", {who: npcName(r.who)}))}">▸</button>` : ""}</li>`).join("")
    + (more > 0 ? `<li class="more" data-i="more" role="button" tabindex="0">${esc(t("+{n} more", {n: more}))} ▸</li>` : "");
  $("qtBody")._rows = shown; $("qtBody")._more = (body.filter(r => !r.sec)[cap] || {}).q;
}
$("qtHead").onclick = () => { qtMin = !qtMin; store.set("gh1-qt", qtMin ? "min" : "open"); if (S) renderQuest(); };
function qtTap(e) {
  const g = e.target.closest("[data-go]");
  if (g) {                               // walk to the village, or, there, the gold "!" hops over them
    const who = g.dataset.go;
    if (scene !== "village") Farmer.travel("village");
    else if (!(window.Fanfare && Fanfare.point && Fanfare.point(who))) {                                    // not in sight: say where they are
      const name = npcName(who), at = Farmer.visitor() === who ? t("{name} is over at your farm today.", {name}) : Village.WHERE && Village.WHERE[who] ? t("{name} is at {place}.", {name, place: Village.WHERE[who]}) : "";
      if (at) toast(at);
    }
    return;
  }
  const li = e.target.closest("li[data-i]");
  if (!li) return;
  const r = li.dataset.i === "more" ? {q: "more"} : ($("qtBody")._rows || [])[+li.dataset.i];
  if (!r) return;
  const q = r.q === "more" ? $("qtBody")._more || "nb" : r.q;
  if (q === "nb") { stab = "notebook"; openPop("story"); }
  else if (q === "who") { stab = "people"; openPop("story", 0, r.who); }
  else if (q === "vil") { stab = "village"; openPop("story"); }
  else if (r.q === "order") { camPlot("home"); openPop("order"); }
  else if (r.q === "fav") openPop("neighbours", 0, r.who);
}
$("qtBody").addEventListener("click", qtTap);
$("qtBody").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("li[role=button]")) { e.preventDefault(); qtTap(e); } });
{ let qtMode = window.UI && UI.mode; if (window.UI) UI.on("layout", () => { if (UI.mode !== qtMode) { qtMode = UI.mode; if (S) renderQuest(); } }); }
const PLACE_LABEL = {map: esc(t("Map")), home: esc(t("Home")), coop: esc(t("Coop")), barn: esc(t("Barn")), pasture: esc(t("Meadow")), pond: esc(t("Pond")), orchard: esc(t("Grove"))};   // the place buttons under the HUD
function renderTop() {
  const f = S.farm;
  const cal = f.calendar, calIco = {clear: "sun", cloudy: "cloud", rain: "rain", storm: "storm"}[f.today.weather];
  $("clock").textContent = S.clock; $("day").textContent = t("YEAR {y} · DAY {d}", {y: num(cal.year), d: num(cal.doy + 1)});
  const calTxt = `${SEASON_SHORT[cal.season]} ${cal.season_day}/${META.season_days}${f.today.festival ? " ★" : ""}`;
  const calHtml = `${ico(calIco)} <span class="calTxt">${calTxt}</span>`;          // narrow HUDs show the icon alone: the words stay in the label
  if ($("calChip") && $("calChip").innerHTML !== calHtml) { $("calChip").innerHTML = calHtml; $("calChip").setAttribute("aria-label", `${t("Calendar")}: ${calTxt}`); }
  $("coins").textContent = num(f.coins);
  const pct = f.level_to ? 100 * (f.xp - f.level_from) / (f.level_to - f.level_from) : 100;
  $("lvl").textContent = `LV ${f.level}`; $("xpbar").style.width = `calc(${Math.min(100, pct)}% - 4px)`;
  $("kg").textContent = num(f.kg); $("harvests").textContent = f.harvests; $("lost").textContent = f.lost;
  $("speedtxt").textContent = S.achieved ? tn("{x}× real time · {n} PLC running", "{x}× real time · {n} PLCs running", S.houses.length, {x: fx(S.achieved, 0), n: num(S.houses.length)}) : "";
  if (changed($("boosts"), JSON.stringify(Object.entries(f.boosts).map(([k, v]) => [k, Math.ceil(v / 60)]))))
    $("boosts").innerHTML = Object.entries(f.boosts).map(([k, v]) => `<span class="chip boost" title="${esc(META.items.find(i => i.id === k).title)}">${ico(k)} ${esc(t("{n}h", {n: num(Math.ceil(v / 60))}))}</span>`).join("");
  const td = f.today, o = f.order, wxIco = {clear: "sun", cloudy: "cloud", rain: "rain", storm: "storm"}[td.weather];
  const news = `<span class="chip" title="${esc(t("Today's forecast"))}">${ico(wxIco)}${td.heat ? " " + esc(t("Heatwave")) : ""}</span>` +
    (td.hot && td.hot_left > 0 ? `<span class="chip" title="${esc(cropName(td.hot))}: ${esc(tn("Sells high today: {n} more bed", "Sells high today: {n} more beds", td.hot_left, {n: num(td.hot_left)}))}">▲ ${esc(shortName(td.hot))} ×1.8</span>` : "") +
    (td.glut ? `<span class="chip" title="${esc(cropName(td.glut))}: ${esc(t("Cheap today"))}">▼ ${esc(shortName(td.glut))} ×0.6</span>` : "") +
    (o ? `<button class="btn sm" id="orderChip" title="${esc(t("The buyer's order"))}: ${esc(o.crop ? cropName(o.crop) : orderName(o))}">${ico("basket")} ${num(o.got)}/${num(o.kg)} ${orderUnit(o)} ${esc(orderName(o))}</button>` : "");
  if (changed($("news"), news)) { $("news").innerHTML = news; if ($("orderChip")) $("orderChip").onclick = () => { camPlot("home"); openPop("order"); }; }
  const lots = META.house_names.map((n, i) => {
    const h = S.houses[i];
    if (!h) return `<button class="btn" data-lot="${i}">${ico("lock")} ${n}</button>`;
    const al = Object.values(alerts(h)).some(Boolean) || (f.trouble && f.trouble.house === i) || f.repairs.some(r => r.house === i) || h.zones.some(z => z.pest), ripe = h.zones.some(z => z.stage === "ripe");
    return `<button class="btn" data-lot="${i}">${ico("house")} ${n}${al ? '<span class="dot"></span>' : ""}${ripe ? '<span class="dot ripe"></span>' : ""}</button>`;
  }).join("");
  const pens = Object.entries(f.ranch), penDots = pl => {
    const here = pens.filter(([pid]) => PEN_RECT[pid][0] === pl).map(([, p]) => p);
    return (here.some(p => p.n && (p.feed < 25 || p.clean < 30 || p.sick)) ? '<span class="dot"></span>' : "") + (here.some(p => p.ready) ? '<span class="dot ripe"></span>' : "");
  };
  const places = `<button class="btn" data-place="map">${ico("map")} ${PLACE_LABEL.map}</button><button class="btn" data-place="home">${ico("house")} ${PLACE_LABEL.home}</button>` +
    S.houses.map((h, i) => lots.split("</button>")[i] + "</button>").join("") +
    ["coop", "barn", "pasture", "pond", "orchard"].filter(pl => f.land.includes(pl)).map(pl =>
      `<button class="btn" data-place="${pl}">${ico({coop: "hen", barn: "cow", pasture: "sheep", pond: "pellets", orchard: "tree"}[pl])} ${PLACE_LABEL[pl]}${penDots(pl)}</button>`).join("");
  if (changed($("lots"), places)) {
    $("lots").innerHTML = places;
    document.querySelectorAll("[data-lot]").forEach(b => b.onclick = () => camTo(+b.dataset.lot));
    document.querySelectorAll("[data-place]").forEach(b => b.onclick = () => b.dataset.place === "map" ? openPop("map") : camPlot(b.dataset.place));
  }
}

// ---------------------------------------------------------------- the seed bar: eight boxes, and a window that holds everything
const BAR_N = 8;
let barSet = null;                     // what the player put on the bar, newest first; the rest fills with unlocked seeds, then items
function barList() {
  if (!barSet) try { barSet = JSON.parse(localStorage.getItem("gh1-bar")) || []; } catch (e) { barSet = []; }
  const open = S ? S.farm.crops : ["kangkung"], ok = id => id.startsWith("item:") ? META.items.some(i => "item:" + i.id === id) : id in META.crops;
  const list = barSet.filter(ok).slice(0, BAR_N);
  for (const k of open) if (list.length < BAR_N && !list.includes(k)) list.push(k);
  for (const i of META.items) if (list.length < BAR_N && !list.includes("item:" + i.id)) list.push("item:" + i.id);
  return list;
}
function barPut(id) {                  // something picked from the window goes in the first box, unless it is on the bar already
  const l = barList();
  if (l.includes(id)) return;
  barSet = [id, ...l].slice(0, BAR_N);
  try { localStorage.setItem("gh1-bar", JSON.stringify(barSet)); } catch (e) {}
}
function slotHtml(id, attr) {          // one box: a seed or an item
  const open = S ? S.farm.crops : ["kangkung"], items = S ? S.farm.items : {};
  if (id.startsWith("item:")) {
    const i = META.items.find(x => "item:" + x.id === id);
    return `<button class="slot" ${attr}="${id}" title="${esc(i.title)}: ${esc(i.desc)}" aria-label="${esc(i.title)} (${num(items[i.id] || 0)})"><img src="${icoSrc(i.id)}" alt="" style="width:32px;height:32px;image-rendering:pixelated">
      <span class="count">${items[i.id] || 0}</span><span>${esc(i.short || i.title)}</span></button>`;
  }
  const c = META.crops[id], locked = !open.includes(id), label = esc(c.short || c.name);   // the sim's short names (progress.py / crops.py), never a split
  return `<button class="slot ${armed && armed.crop === id ? "on" : ""} ${locked ? "locked" : ""}" ${attr}="${id}" data-seed="${id}"
    title="${esc(c.name)}${locked ? " · " + esc(t("locked: {why}", {why: lockWhy(id)})) : ""}" aria-label="${esc(c.name)}${locked ? " · " + esc(t("locked: {why}", {why: lockWhy(id)})) : ` (${num((S && S.farm.seeds[id]) || 0)})`}" ${locked ? 'aria-disabled="true"' : ""}>
    ${locked ? `<span class="lock">T${CT[id].row + 1}</span>` : `<span class="count">${(S && S.farm.seeds[id]) || 0}</span>`}<canvas width="16" height="16"></canvas><span>${label}</span></button>`;
}
function pickThing(id, fromWindow) {   // a box was clicked, on the bar or in the window
  if (id.startsWith("item:")) {
    const it = id.slice(5);
    if (fromWindow) { barPut(id); closePop(); }
    if (S.farm.items[it]) send({cmd: "use", item: it}); else { mtab = "boosts"; openPop("market"); }
    renderBar(); return;
  }
  if (!S.farm.crops.includes(id)) { toast(t("{crop} is locked: {why}", {crop: cropName(id), why: lockWhy(id)})); return; }
  if (!S.farm.seeds[id]) { toast(t("No {crop} seed left: buy a packet", {crop: cropName(id).toLowerCase()})); mtab = "seeds"; openPop("market"); return; }
  if (fromWindow) { barPut(id); closePop(); armed = {crop: id, variant: 0}; toast(t("{crop} seed ready: click an empty bed", {crop: cropName(id)})); }
  else armed = armed && armed.crop === id ? null : {crop: id, variant: 0};
  renderBar(); renderSeedInfo();
}
function renderBar() {
  const open = S ? S.farm.crops : ["kangkung"], items = S ? S.farm.items : {};
  if (armed && !open.includes(armed.crop)) armed = null;
  const basket = S ? Object.values(S.farm.produce).reduce((a, n) => a + n, 0) : 0, list = barList();
  if (!changed($("hotbar"), JSON.stringify([open, items, armed, S && S.farm.crop_locks, basket, list, S && S.farm.seeds]))) return;
  $("hotbar").innerHTML = list.map((id, n) => slotHtml(id, "data-bar").replace("<button ", `<button data-key="${n + 1}" `)).join("") +
    Array.from({length: BAR_N - list.length}, (_, n) => `<button class="slot empty" data-key="${list.length + n + 1}" data-allseeds title="${esc(t("An empty box: pick something from All"))}" aria-label="${esc(t("Empty slot"))}"></button>`).join("") +
    `<button class="slot all" data-allseeds title="${esc(t("Every seed, item and the basket"))}"><img src="${icoSrc("bag")}" alt="" style="width:32px;height:32px;image-rendering:pixelated">
     ${basket ? `<span class="count">${basket}</span>` : ""}<span>${esc(t("All ▸"))}</span></button>`;
  $("hotbar").querySelectorAll("canvas").forEach(cv => cropIcon(cv, cv.closest("[data-seed]").dataset.seed));
  $("hotbar").querySelectorAll("[data-bar]").forEach(b => b.onclick = () => pickThing(b.dataset.bar, false));
  $("hotbar").querySelectorAll("[data-allseeds]").forEach(b => b.onclick = () => openPop("seeds"));      // All, and every empty box
  renderSeedInfo();
}
POPS.seeds = () => {
  const open = S.farm.crops, items = S.farm.items, list = barList(), produce = Object.entries(S.farm.produce).filter(([, n]) => n);
  const html = `<div class="note">${esc(t("Pick a seed or an item: it goes on your bar and is ready to use. The bar holds {n}; keys 1 to {n} pick them.", {n: num(BAR_N)}))}</div>
    <h3>${esc(t("Seeds"))}</h3><div class="pickgrid">${Object.keys(META.crops).map(k => slotHtml(k, "data-pick").replace('class="slot', `class="slot${list.includes(k) ? " onbar" : ""}`)).join("")}</div>
    <h3>${esc(t("Items"))}</h3><div class="pickgrid">${META.items.map(i => slotHtml("item:" + i.id, "data-pick")).join("")}</div>
    <h3>${esc(t("Basket"))}</h3>${produce.length ? `<div class="pickgrid">${produce.map(([k, n]) =>
      `<button class="slot" data-basket="${k}" title="${esc(t("{product}: {n} in the basket. Tap to sell.", {product: PRODUCT[k][0], n: num(n)}))}"><img src="${icoSrc(k + "_i")}" alt="" style="width:32px;height:32px;image-rendering:pixelated">
       <span class="count">${n}</span><span>${PRODUCT[k][0]}</span></button>`).join("")}</div>` : `<div class="note">${esc(t("Empty. Harvest a bed and the crop lands here, ready to sell."))}</div>`}`;
  return {title: t("SEEDS & ITEMS"), html, vals: {}, key: JSON.stringify([open, items, armed, list, S.farm.produce])};
};
$("popBody").addEventListener("click", e => {
  const b = e.target.closest("[data-pick], [data-basket]");
  if (!b || !pop || pop.type !== "seeds") return;
  if (b.dataset.basket) { mtab = "sell"; openPop("market"); return; }
  pickThing(b.dataset.pick, true);
});
new MutationObserver(() => { if (pop && pop.type === "seeds") $("popBody").querySelectorAll(".pickgrid canvas").forEach(cv => { if (!cv.dataset.done) { cropIcon(cv, cv.closest("[data-seed]").dataset.seed); cv.dataset.done = 1; } }); })
  .observe($("popBody"), {childList: true});
function runCheat(text) {              // the More menu's cheat box; also cheat("harinake 5000") from the browser console
  const i = $("cheatIn"), t = (text ?? (i ? i.value : "")).trim();
  if (!t) return;
  send({cmd: "cheat", text: t});
  if (i && text == null) i.value = "";
}
window.cheat = runCheat;
addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "cheatIn") runCheat(); });
document.addEventListener("focusin", e => {   // the on-screen keyboard shrinks the view: keep the box in sight
  if (e.target.id !== "cheatIn") return;
  const el = e.target, go = () => { if (el.isConnected && document.activeElement === el) el.scrollIntoView({block: "center"}); };
  if (window.visualViewport) visualViewport.addEventListener("resize", go, {once: true});
  setTimeout(go, 400);
});
addEventListener("keydown", e => {     // 1 to 8 pick the boxes on the bar
  if (!/^[1-8]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || !S || (e.target.closest && e.target.closest("input, textarea, select"))) return;
  const b = $("hotbar").querySelector(`[data-key="${e.key}"]`); if (b) b.click();
});
function renderSeedInfo() {
  $("seedinfo").classList.toggle("hint", !armed);
  if (!armed) {
    const planted = S && (S.farm.harvests > 0 || S.houses.reduce((n, h) => n + h.zones.filter(z => z.crop).length, 0) > 1);   // bed 1 comes planted: after the first own planting the hint steps aside
    $("seedinfo").textContent = planted ? "" : window.UI && UI.touch ? t("Pick a seed, then tap an empty bed. Tap a ripe bed to harvest. Drag the farm to look around.")
      : t("Pick a seed, then click an empty bed. Click a ripe bed to harvest. Drag the farm to look around.");
    return;
  }
  const c = META.crops[armed.crop], r = c.recipe;
  $("seedinfo").innerHTML = `<b style="color:var(--ink)">${esc(c.name)}</b> · ${esc(t("{n} packets ({price} each) · {kg} coins/kg · likes {lo}–{hi} °C · EC {ec}", {n: num(S.farm.seeds[armed.crop] || 0), price: S.farm.seed_price[armed.crop], kg: perKg(META.prices[armed.crop]), lo: c.comfort[1], hi: c.comfort[2], ec: r[0]}))}<br>` +
    c.variants.map((v, i) => `<button class="btn sm ${i === armed.variant ? "on" : ""}" data-var="${i}">${esc(v.name)} · ${esc(t("{n} d · {kg} kg/m²", {n: v.days, kg: v.kg_m2}))}</button>`).join("");
  document.querySelectorAll("[data-var]").forEach(b => b.onclick = () => { armed.variant = +b.dataset.var; renderSeedInfo(); });
}

if (window.UI) { let touchSeen = UI.touch; UI.on("layout", () => { if (UI.touch !== touchSeen) { touchSeen = UI.touch; if (S && META) renderSeedInfo(); } }); }
function buildStatic() {
  drawLogo();
  FT = Object.fromEntries(META.faults.map(f => [f.id, f]));
  CT = Object.fromEntries(META.crop_tree.map(n => [n.id, n]));
  $("ico-coin").src = icoSrc("coin");
  const sp = [[0, "pause", t("Pause")], [1, "play", t("1× real time")], [5, "ff", "5×"], [20, "fff", "20×"], ["max", "max", t("As fast as this device can")]];
  const skipL = esc(t("Skip to the next morning"));
  $("speeds").innerHTML = sp.map(([v, i, l]) => `<button class="btn icon" data-speed="${v}" title="${esc(l)}" aria-label="${esc(l)}">${ico(i)}</button>`).join("") +
    `<button class="btn icon" id="skip" title="${skipL}" aria-label="${skipL}">${ico("moon")}</button>`;
  document.querySelectorAll("[data-speed]").forEach(b => b.onclick = () => setSpeed(b.dataset.speed === "max" ? "max" : +b.dataset.speed));
  markSpeed();
  $("weather").innerHTML = `<button class="btn sm" id="calChip" title="${esc(t("Calendar: seasons, festivals and the forecast"))}"></button>`;
  $("calChip").onclick = () => openPop("calendar");
  $("dock").innerHTML = [["farm", "book", t("Farm")], ["story", "story", t("Story")], ["market", "bag", t("Market")], ["map", "map", t("Map")], ["trees", "tree", t("Trees")], ["more", "gear", t("More")]]
    .map(([k, i, l]) => `<button class="btn" data-dock="${k}">${ico(i)}<span>${esc(l)}</span></button>`).join("");
  document.querySelectorAll("[data-dock]").forEach(b => b.onclick = () => {
    const k = b.dataset.dock;
    if (pop && pop.type === k) closePop(); else openPop(k);
  });
  $("quickSpeed").hidden = false;
  $("soundBtn").onclick = () => setSound(!SND.on); setSound(SND.on);
  $("quickSpeed").onclick = () => setSpeed(speed === 0 ? 20 : speed === 20 ? "max" : 0);
  $("skip").onclick = () => send({cmd: "skip_night"});
  renderBar();
}
function markSpeed() {
  document.querySelectorAll("[data-speed]").forEach(b => b.classList.toggle("on", String(speed) === b.dataset.speed));
  $("quickSpeed").innerHTML = ico(speed === 0 ? "pause" : speed === "max" ? "max" : "fff");
  $("quickSpeed").title = speed === 0 ? t("Paused: tap to play") : t("Speed {v}: tap to change", {v: speed === "max" ? t("max") : speed + "×"});
}
function setSpeed(v) { speed = v; send({cmd: "speed", value: v}); markSpeed(); renderPop(); }

// ---------------------------------------------------------------- install as an app
let installEvt = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (pop) renderPop(); });
addEventListener("appinstalled", () => { installEvt = null; toast(t("Installed: open it from your home screen")); if (pop) renderPop(); });
async function installApp() {
  if (!installEvt) return;
  installEvt.prompt();
  await installEvt.userChoice;
  installEvt = null; renderPop();
}
const deviceOS = () => { const ua = navigator.userAgent; return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(ua) ? "android" : "desktop"; };
function installSteps() {
  const steps = {
    android: t("<b>Android (Chrome):</b> tap {menu} at the top right, then <i>Install app</i> or <i>Add to Home screen</i>, then <i>Install</i>.", {menu: '<span class="key">⋮</span>'}),
    ios: t("<b>iPhone and iPad (Safari):</b> tap the Share button {share}, scroll down, tap <i>Add to Home Screen</i>, then <i>Add</i>. In another app's browser, open the page in Safari first.", {share: '<span class="key">⬆</span>'}),
    desktop: t("<b>Computer (Chrome or Edge):</b> click the install icon at the right of the address bar, or open the browser menu and choose <i>Install</i>."),
  }, os = deviceOS();
  return [os, ...Object.keys(steps).filter(k => k !== os)].map(k => `<div class="steps ${k === os ? "here" : ""}">${steps[k]}</div>`).join("");
}
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

send({cmd: "init", save: store.get("gh1-farm")});
farmerSheet("wave_hat");
// the worker reports codes; the words are the page's, in the page's language (an older cached worker sends English: shown as is)
const statusText = m => m.status === "boot.py" ? t("Loading Python (Pyodide)…") : m.status === "boot.plc" ? t("Loading the PLC program and the plant model…")
  : m.status === "boot.st" ? t("Compiling greenhouse.st…") : m.status === "save.broken" ? t("Save could not be read, starting a new farm.")
  : m.status === "sim.error" ? t("Sim error: {err}", {err: m.detail}) : m.status;
let langFell = false, flushed = null;                    // the sim's catalog could not be fetched (offline): it runs in English
I18N.flush = done => {                                  // a language switch: the farm is saved right now, then the page reloads
  if (!S) { done(); return; }
  let once = false;
  flushed = () => { if (!once) { once = true; flushed = null; done(); } };
  send({cmd: "save_now"});
  setTimeout(() => flushed && flushed(), 1500);
};
worker.onmessage = e => {
  const m = e.data;
  if (m.status === "lang-fallback") langFell = true;
  else if (m.status) scr().status(statusText(m), m.status);
  if (m.error) $("loadmsg").textContent = t("Could not start: {err}", {err: m.error});
  if (m.meta) { META = m.meta; buildStatic(); }
  if (m.broken) store.set("gh1-farm-broken", m.broken);   // never lose the unreadable save
  if (m.broken) toast(t("Your save could not be read: it is kept aside as gh1-farm-broken, and a new farm has started."));
  if (m.save) store.set("gh1-farm", m.save);
  if (m.saved_now && flushed) flushed();
  if (m.state) {
    const first = !S; S = m.state;
    if (first) { scr().done(); fit(); camPlot("gh1", true); setTimeout(reaskChoice, 1500); I18N.confirmFirst();
      if (langFell) setTimeout(() => toast(t("Offline: the story stays in English until your language can be downloaded.")), 1200); }
    renderTop(); renderBar(); taleBtn(); renderQuest();
    S.farm.events.forEach(onEvent);
    if (window.Notify) Notify.refresh();
    storyStart(S); tutorial(S); tips(S); renderPop();
    if (window.Diagnose) Diagnose.onState();
  }
  if (m.reply) {
    const c = m.cmd;
    Farmer.reply(c, m.reply);
    if (window.Diagnose) Diagnose.reply(c, m.reply);
    if (!m.reply.ok) toast(m.reply.error);
    else if (c.cmd === "harvest" && m.reply.kg > 0) {
      sfx.harvest(); setTimeout(sfx.coin, 150);
      const [bx, by] = bedXY(c.house, c.zone);
      floaters.push({text: `+${m.reply.coins}`, x: bx - 30, y: by - 2, t0: performance.now()});
      if (m.reply.xp) floaters.push({text: t("+{n} xp", {n: num(m.reply.xp)}), x: bx - 30, y: by + 10, t0: performance.now() + 250, c: "#9ad8ff"});
      burst(bx, by, [META.crops[m.reply.crop].colour, LEAF[m.reply.crop], "#f2c14e"]);
      toast(t("Harvested {kg} kg · +{coins} coins", {kg: num(m.reply.kg), coins: num(m.reply.coins)}));
    } else if (c.cmd === "plant") sfx.plant(), toast(t("Planted {crop} in {house} bed {n}", {crop: cropName(c.crop), house: META.house_names[c.house], n: num(c.zone + 1)}));
    else if (c.cmd === "city") { const r = m.reply;
      if (c.action === "market") { sfx.coin(); toast(t("The big market paid {n} coins for the basket", {n: num(r.coins)})); }
      else if (c.action === "nenek") {
        guide(t("Nenek fed me twice, sent me home with her ginger tea and a bag of seed coating, and told me I look thin."), "happy");
        const v = r.visit && META.story.visits && META.story.visits[r.visit];   // her seasonal visit (r.beat comes as a beat event)
        if (v) Cinema.moment({where: "road", lines: linesOf(v.scene), who: "aminah", big: v.title.toUpperCase(), kick: "GAWALO", stage: null});
      }
      else if (c.action === "seeds") toast(t("{n} packets of {crop} seed · {coins} coins", {n: num(r.n), crop: cropName(r.crop).toLowerCase(), coins: num(r.paid)})); }
    else if (c.cmd === "cheat") toast(c.text.trim().split(/\s+/)[0].toLowerCase() === "help" ? "Cheats: " + Object.keys(META.cheats).join(", ") : `${m.reply.dish}! (${c.text.trim()})`);
    else if (c.cmd === "buy") toast(t("Bought {item}", {item: (META.items.find(i => i.id === c.item) || {title: nameOf(c.item)}).title}));
    else if (c.cmd === "cosmetic") toast(META.cosmetics.find(x => x.id === c.id).title);
    else if (c.cmd === "sell") { sfx.coin(); toast(t("Sold {n} {unit} · +{coins} coins", {n: num(m.reply.sold), unit: PRODUCT[m.reply.product][1], coins: num(m.reply.coins)})); }
    else if (c.cmd === "shroom") {
      const r = m.reply, sh = META.shrooms;
      if (c.action === "build") { sfx.build(); guide(t("Our kumbung is up! Buy a few oyster baglogs to start: they're forgiving. Keep the air humid (mist it), air it out now and then, and keep it clean, or green mould moves in."), "proud"); }
      else if (c.action === "buy") { sfx.plant(); toast(tn("{n} {mushroom} baglog on the rack", "{n} {mushroom} baglogs on the rack", r.bought > 1 ? r.bought : 1, {n: num(r.bought), mushroom: sh[r.sp].name.toLowerCase()})); }
      else if (c.action === "harvest") { sfx.collect(); toast(t("Picked {list} · into the basket", {list: Object.entries(r.got).map(([k2, n]) => t("{n} {product}", {n: num(n), product: PRODUCT[k2][0].toLowerCase()})).join(", ")})); }
      else if (c.action === "mist") toast(t("Misted · humidity {n} %", {n: r.rh}));
      else if (c.action === "air") toast(t("Doors open, fresh air in"));
      else if (c.action === "sweep") toast(t("Swept and limed: spotless"));
      else if (c.action === "clear") toast(t("Took out {n} bags", {n: num(r.spent + r.mould)}) + (r.sacks ? " · " + t("+{n} fertilizer", {n: num(r.sacks)}) : ""));
      else if (c.action === "upgrade") { sfx.build(); toast(t("Installed: {item}", {item: META.shroom_ups[c.id].title})); }
    }
    else if (c.cmd === "deliver") toast(t("Delivered {n} to the buyer", {n: num(m.reply.delivered)}));
    else if (c.cmd === "merchant") toast(t("Bought from the merchant: find it in the market's Cosmetics tab"));
    else if (c.cmd === "animals" && c.action === "collect") {
      sfx.collect();
      const r = m.reply, [px, py] = penCenter(c.pen);
      floaters.push({text: `+${r.units} ${PRODUCT[r.product][1]}`, x: px - 16, y: py - 20, t0: performance.now()});
      if (r.xp) floaters.push({text: t("+{n} xp", {n: num(r.xp)}), x: px - 16, y: py - 8, t0: performance.now() + 250, c: "#9ad8ff"});
      toast(t("{n} {unit} of {product} into the basket (worth {value})", {n: num(r.units), unit: PRODUCT[r.product][1], product: PRODUCT[r.product][0].toLowerCase(), value: num(r.value)})
        + (r.tea ? " · " + t("+{n} compost tea", {n: num(r.tea)}) : ""));
    }
  }
};
