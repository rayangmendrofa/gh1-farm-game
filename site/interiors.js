// Inside: your farmhouse (furnish and decorate it), the neighbours' homes, Pasar Molaö's hall, the workshops, the barns,
// Pak Jeremi's greenhouse, Bu Sari's rice barn, and the new church, school, warung and clinic. A room is a back wall,
// a floor of 16-pixel tiles and the things on it; everything is original pixel art drawn in code.
// Shared helpers (g, R, disc, mix, hash, text, canvas2, paintOn, gelasPass, S, META, send, openPop, toast, guide, tone, hiss,
// floaters, daylight, scene, mtab, cam, VW, VH, card, esc, ico) come from app.js; Farmer from player.js; Village from village.js.
(() => {
  const T = 16, WH = 44, M = 14;                    // a floor tile, the back wall's height, the margin painted round the room
  const inside = () => typeof scene === "string" && scene.startsWith("in:");
  const rid = () => scene.slice(3);
  const hour = () => S.clock_min / 60;
  const night = () => S.clock_min < 7 * 60 || S.clock_min >= 18 * 60;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const now = () => performance.now();

  // ------------------------------------------------------------------ what each piece is: [w, h, layer, height above its footprint, a seat]
  const K = {
    bed: [2, 3, "floor", 12], bed2: [3, 3, "floor", 12], desk: [2, 1, "floor", 18], chair: [1, 1, "floor", 12, 1], chest: [1, 1, "floor", 8],
    table: [2, 2, "floor", 8], table_long: [3, 2, "floor", 8], stool: [1, 1, "floor", 4, 1], bench: [3, 1, "floor", 6, 1], sofa: [3, 1, "floor", 12, 1],
    shelf: [2, 1, "floor", 32], cupboard: [2, 1, "floor", 30], stove: [2, 1, "floor", 12], jar: [1, 1, "floor", 8], fridge: [1, 1, "floor", 24],
    plant: [1, 1, "floor", 16], palm: [1, 1, "floor", 30], lamp: [1, 1, "floor", 28], radio: [1, 1, "floor", 12], tv: [2, 1, "floor", 20],
    fan: [1, 1, "floor", 24], guitar: [1, 1, "floor", 22], aquarium: [2, 1, "floor", 18], cat: [1, 1, "floor", 4], gong: [1, 1, "floor", 24],
    mat: [2, 3, "rug"], rug_red: [3, 2, "rug"], rug_blue: [3, 2, "rug"], rug_green: [3, 2, "rug"],
    window: [2, 1, "wall"], picture_sea: [1, 1, "wall"], picture_farm: [1, 1, "wall"], clock: [1, 1, "wall"], shelfwall: [2, 1, "wall"],
    calendar: [1, 1, "wall"], mirror: [1, 1, "wall"], fish: [1, 1, "wall"], poster: [1, 1, "wall"],
    // only in the village's rooms
    counter: [3, 1, "floor", 12], goods: [2, 1, "floor", 32], rack: [2, 1, "floor", 26], stall: [3, 2, "floor", 26], scale: [1, 1, "floor", 14],
    sacks: [1, 1, "floor", 12], crates: [1, 1, "floor", 10], icebox: [2, 1, "floor", 10], workbench: [3, 1, "floor", 16], motorbike: [2, 1, "floor", 16],
    tires: [1, 1, "floor", 14], drum: [1, 1, "floor", 16], pew: [3, 1, "floor", 12, 1], altar: [2, 1, "floor", 14], pulpit: [1, 1, "floor", 18],
    organ: [2, 1, "floor", 18], sdesk: [1, 1, "floor", 10, 1], tdesk: [2, 1, "floor", 10], globe: [1, 1, "floor", 18], clinicbed: [1, 2, "floor", 10],
    cabinet: [1, 1, "floor", 26], cowstall: [3, 2, "floor", 22], hay: [1, 1, "floor", 10], milkcan: [1, 1, "floor", 12], trough: [2, 1, "floor", 8],
    feed: [1, 1, "floor", 12], thresher: [2, 1, "floor", 18], lesung: [2, 1, "floor", 8], croprow: [5, 1, "floor", 16], hosereel: [1, 1, "floor", 12],
    honey: [2, 1, "floor", 28], frames: [2, 1, "floor", 10], fireplace: [2, 1, "floor", 28], armchair: [1, 1, "floor", 14, 1], kettle: [2, 1, "floor", 16],
    rods: [1, 1, "floor", 28], basket: [1, 1, "floor", 8], sirih: [1, 1, "floor", 6],
    carving: [2, 1, "wall"], net: [2, 1, "wall"], blackboard: [3, 1, "wall"], cross: [2, 1, "wall"], flag: [1, 1, "wall"], fusebox: [1, 1, "wall"],
    toolwall: [3, 1, "wall"], nyiru: [1, 1, "wall"], timer: [1, 1, "wall"], stained: [2, 1, "wall"], mapposter: [2, 1, "wall"], sign: [2, 1, "wall"], sign3: [3, 1, "wall"],
    galon: [1, 1, "floor", 26], lpg: [1, 1, "floor", 8], dapur: [3, 1, "floor", 16], shoerack: [2, 1, "floor", 10], netbed: [2, 3, "floor", 30],
    vitrine: [2, 1, "floor", 30], toys: [1, 1, "floor", 6], bucket: [1, 1, "floor", 8], broom: [1, 1, "floor", 26], bag: [1, 1, "floor", 8],
    birdcage: [1, 1, "floor", 32], sewing: [2, 1, "floor", 16], laundry: [2, 1, "floor", 20], photos: [2, 1, "wall"], caping: [1, 1, "wall"], bunting: [3, 1, "wall"],
    kite: [1, 1, "wall"], geometric: [2, 1, "wall"], mihrab: [2, 1, "wall"], jadwal: [2, 1, "wall"], bedug: [2, 1, "floor", 22], minbar: [2, 1, "floor", 24],
  };
  const SEAT_Y = {chair: 9, stool: 9, bench: 10, sofa: 10, pew: 10, sdesk: 12, armchair: 10};   // where a seated farmer's feet go
  const IN_TITLE = {};
  const furn = id => (META.furniture || []).find(f => f.id === id);

  // ------------------------------------------------------------------ drawing helpers: a box in three-quarter view, legs, speckles
  const box = (x, y, w, d, h, top, front) => { R(x, y - h, w, d, top); R(x, y - h, w, 1, mix(top, "#ffffff", 0.25)); R(x, y + d - h, w, h, front); R(x, y + d - h, w, 1, mix(front, "#000000", 0.22)); };
  const leg = (x, y, h, c = "#5b3b26") => R(x, y, 2, h, c);
  const speck = (x0, y0, w, h, n, cs, seed) => { for (let i = 0; i < n; i++) R(x0 + hash(seed + i * 1.7) * w, y0 + hash(seed + i * 2.3 + 5) * h, 1, 1, cs[i % cs.length]); };
  const books = (x, y, w, h, seed) => { for (let k = 0, px = x; px < x + w - 1; k++) { const bw = 2 + (hash(seed + k) > 0.6 ? 1 : 0), bh = h - (hash(seed + k * 3) > 0.7 ? 2 : 0);
    R(px, y + h - bh, bw, bh, ["#c8403a", "#3a78b8", "#e6b43c", "#3e8f5a", "#8a5ab0", "#f1ecd8", "#d8703a"][Math.floor(hash(seed + k * 7) * 7)]); px += bw; } };
  const plantTuft = (x, y, s, c1 = "#3e8f3a", c2 = "#5aa84a") => { for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.55; for (let r = 0; r < s; r++) R(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, 2, 2, r < s / 2 ? c1 : c2); } };
  const CROP_FRUIT = {tomato: "#d8432f", chili: "#e0302a", cucumber: "#2f7a34", paprika: "#f2c14e", lettuce: null, eggplant: "#6a3a8a", longbean: "#5aa83a"};

  // ------------------------------------------------------------------ the pieces (origin: the footprint's top-left; w, h in pixels)
  const ART = {
    bed(w, h, v) {
      const bl = ["#c8403a", "#3a78b8", "#3e8f5a", "#e8963c", "#8a5ab0", "#2f6a8a"][v % 6], two = w > 40;
      R(1, -12, w - 2, 14, "#7a5530"); R(1, -12, w - 2, 2, "#a8753a"); for (let k = 5; k < w - 5; k += 6) R(k, -8, 2, 8, "#5b3b26");
      R(0, 1, w, h - 3, "#6b4a2e"); R(2, 1, w - 4, h - 6, "#f1ecd8");
      for (const px of two ? [4, w / 2 + 1] : [4]) { R(px, 3, two ? w / 2 - 5 : w - 8, 8, "#ffffff"); R(px, 10, two ? w / 2 - 5 : w - 8, 1, "#d8d2c0"); }
      R(2, 15, w - 4, h - 20, bl); R(2, 15, w - 4, 2, mix(bl, "#ffffff", 0.3));
      for (let k = 21; k < h - 7; k += 5) for (let px = 4; px < w - 4; px += 4) R(px + (k % 2) * 2, k, 2, 1, mix(bl, "#f1ecd8", 0.45));    // a batik blanket
      R(1, h - 3, 3, 3, "#4a2e18"); R(w - 4, h - 3, 3, 3, "#4a2e18");
    },
    bed2(w, h, v) { ART.bed(w, h, v); },
    desk(w) {
      box(0, 4, w, 8, 10, "#b8844a", "#8a5a2b"); leg(1, 4, 8); leg(w - 3, 4, 8); R(w - 12, -2, 9, 4, "#7a5530"); R(w - 9, -1, 3, 1, "#e6b43c");
      R(3, -12, 12, 7, "#2f6a3a"); R(4, -11, 10, 5, "#3e8f5a"); R(8, -11, 1, 5, "#f1ecd8");    // the farm book, open
      R(17, -14, 1, 6, "#3a3d42"); R(15, -16, 6, 3, "#e6b43c"); R(14, -8, 8, 1, "#3a3d42");                        // a little desk lamp
      R(23, -9, 7, 4, "#5d6672"); R(24, -12, 6, 3, "#1d232a"); R(25, -11, 4, 1, "#6cc37a");                        // the laptop, with the PLC on it
    },
    chair() { R(3, -12, 10, 11, "#8a5a2b"); R(4, -11, 8, 2, "#a8753a"); R(5, -8, 6, 1, "#6b4a2e"); box(2, 3, 12, 6, 2, "#a8753a", "#7a5530"); leg(2, 6, 6); leg(12, 6, 6); },
    armchair(w, h, v) { const c = ["#8a3a3a", "#3a5a7a", "#5a6a3a"][v % 3]; R(1, -14, 14, 13, mix(c, "#000000", 0.2)); R(2, -13, 12, 2, mix(c, "#ffffff", 0.2)); box(1, 3, 14, 8, 4, c, mix(c, "#000000", 0.25)); R(0, -4, 3, 13, mix(c, "#000000", 0.1)); R(13, -4, 3, 13, mix(c, "#000000", 0.1)); leg(1, 11, 4); leg(13, 11, 4); },
    chest() { box(1, 5, 14, 8, 8, "#8a5a2b", "#6b4a2e"); R(1, -1, 14, 1, "#3a2418"); for (const x of [3, 11]) R(x, -3, 2, 16, "#9aa5af"); R(7, 4, 2, 3, "#e6b43c"); },
    table(w, h, v) {
      const top = h - 10; R(0, -8, w, top, "#b8844a"); R(0, -8, w, 1, "#d8a868"); for (let k = 3; k < w; k += 8) R(k, -7, 1, top - 2, "#a8743c");
      R(0, top - 8, w, 3, "#7a5530"); leg(1, top - 5, 9); leg(w - 3, top - 5, 9); if (h > 20) { leg(1, -3, 4); leg(w - 3, -3, 4); }
      const cx = w / 2, cy = top / 2 - 8;
      if (v === 1) { for (const [dx, dy] of [[-9, -3], [5, -3], [-9, 5], [5, 5]].slice(0, w > 40 ? 4 : 2)) { disc(cx + dx, cy + dy, 3, "#f1ecd8"); R(cx + dx - 1, cy + dy - 1, 3, 2, "#e6e0c8"); }
        disc(cx - 1, cy + 1, 4, "#e8e0c8"); disc(cx - 1, cy, 3, "#ffffff"); R(cx + 3, cy - 4, 5, 2, "#c8c8c0"); R(cx + 4, cy - 5, 3, 1, "#d8e0e8"); }     // rice, plates and a fish
      else if (v === 2) for (const [dx, dy] of [[-8, -2], [4, -1], [-2, 5]]) { R(cx + dx, cy + dy, 4, 4, "#f1ecd8"); R(cx + dx + 1, cy + dy, 2, 2, "#5b3b26"); R(cx + dx + 4, cy + dy + 1, 1, 2, "#f1ecd8"); }   // coffee
      else if (v === 3) { disc(cx, cy + 1, 5, "#8a5a2b"); disc(cx, cy, 4, "#a8753a"); for (const [dx, dy, c] of [[-2, -1, "#f2c14e"], [2, 0, "#e8963c"], [0, 2, "#d8432f"], [-3, 2, "#7cc242"]]) R(cx + dx, cy + dy, 3, 3, c); }
      else if (v === 4) { R(cx - 8, cy - 3, 9, 7, "#f1ecd8"); R(cx - 7, cy - 2, 7, 1, "#9aa5af"); R(cx - 7, cy, 6, 1, "#9aa5af"); R(cx + 3, cy - 2, 7, 6, "#e8e0c8"); R(cx + 3, cy + 4, 7, 1, "#3a78b8"); }
      else if (v === 5) { R(cx - 6, cy - 2, 12, 6, "#c9a55a"); R(cx - 5, cy - 1, 3, 3, "#3e8f3a"); R(cx - 1, cy - 1, 3, 3, "#e6b43c"); R(cx + 3, cy - 1, 2, 3, "#e0574b"); }     // betel and lime: welcome
      else { R(cx - 2, cy - 7, 4, 6, "#3a78b8"); R(cx - 1, cy - 9, 2, 3, "#5aa84a"); R(cx - 3, cy - 11, 2, 2, "#e0574b"); R(cx + 1, cy - 11, 2, 2, "#f2c14e"); }   // a vase of flowers
    },
    table_long(w, h, v) { ART.table(w, h, v); },
    stool() { disc(8, 4, 5, "#7a5530"); disc(8, 3, 5, "#a8753a"); R(5, 2, 6, 1, "#c9955a"); leg(4, 7, 6); leg(10, 7, 6); },
    bench(w) { box(0, 3, w, 6, 3, "#a8753a", "#7a5530"); leg(2, 6, 6); leg(w - 4, 6, 6); leg(w / 2 - 1, 6, 6); },
    sofa(w, h, v) { const c = ["#3a78b8", "#8a3a3a", "#3e8f5a", "#c9a55a"][v % 4], d = mix(c, "#000000", 0.25);
      R(1, -12, w - 2, 12, d); R(2, -11, w - 4, 2, mix(c, "#ffffff", 0.2)); box(1, 3, w - 2, 8, 4, c, d);
      for (let k = 1; k < 3; k++) R(k * (w - 2) / 3, -1, 1, 7, d); R(0, -4, 4, 14, c); R(w - 4, -4, 4, 14, c); R(1, 4, 2, 3, mix(c, "#ffffff", 0.3)); },
    shelf(w, h, v) { R(1, -30, w - 2, 40, "#7a5530"); R(2, -29, w - 4, 38, "#3a2418"); for (const y of [-29, -19, -9]) books(3, y, w - 6, 9, v * 7 + y); for (const y of [-20, -10, 0]) R(2, y, w - 4, 1, "#a8753a"); R(1, -31, w - 2, 2, "#a8753a"); R(1, 10, 3, 2, "#4a2e18"); R(w - 4, 10, 3, 2, "#4a2e18"); },
    cupboard(w, h, v) { const c = ["#a8753a", "#8a5a2b", "#c9a55a"][v % 3]; R(1, -28, w - 2, 38, c); R(1, -28, w - 2, 2, mix(c, "#ffffff", 0.25));
      R(3, -24, w / 2 - 4, 30, mix(c, "#000000", 0.12)); R(w / 2 + 1, -24, w / 2 - 4, 30, mix(c, "#000000", 0.12)); R(w / 2 - 3, -10, 2, 3, "#e6b43c"); R(w / 2 + 1, -10, 2, 3, "#e6b43c");
      R(4, -34, 10, 6, "#c8403a"); R(5, -33, 8, 1, "#f2c14e"); R(w - 12, -33, 8, 5, "#f1ecd8"); },
    stove(w) { box(0, 4, w, 8, 10, "#a8603a", "#8a4a2a"); for (let k = 0; k < 4; k++) R(2 + k * 7, 6, 5, 3, "#7a3a20"); disc(9, -3, 4, "#1d232a"); disc(23, -3, 4, "#1d232a");
      R(5, -9, 9, 6, "#5d6672"); R(4, -10, 11, 2, "#7a8590"); R(19, -6, 9, 3, "#3a3d42"); R(17, -7, 13, 1, "#5d6672"); R(29, -8, 4, 1, "#7a5530");
      for (let k = 0; k < 3; k++) R(w - 6 + k, 8 - k * 2, 6, 2, "#7a5530"); },
    jar() { disc(8, 2, 6, "#8a4a2a"); disc(8, 1, 6, "#a8603a"); R(3, -2, 10, 1, "#c8804a"); disc(8, -4, 4, "#5a3020"); R(10, -6, 1, 5, "#c9a55a"); R(9, -7, 3, 2, "#a8753a"); },
    fridge() { R(2, -22, 12, 32, "#e8ecef"); R(2, -22, 12, 2, "#ffffff"); R(2, -10, 12, 1, "#b8c0c8"); R(11, -18, 1, 6, "#9aa5af"); R(11, -6, 1, 8, "#9aa5af"); R(4, -16, 3, 3, "#e0574b"); R(6, -4, 2, 3, "#f2c14e"); R(2, 9, 12, 1, "#7a8590"); },
    plant(w, h, v) { box(4, 6, 8, 6, 6, "#c8603f", "#a8503a"); R(5, -1, 6, 1, "#5a3a20"); plantTuft(7, -2, 10 + (v % 3) * 2, "#2f7a34", v % 2 ? "#5aa84a" : "#7cc242"); if (v % 3 === 2) { R(4, -9, 2, 2, "#e0574b"); R(10, -11, 2, 2, "#f2c14e"); } },
    palm() { box(3, 6, 10, 6, 7, "#d8c8a0", "#b8a880"); R(4, -2, 8, 1, "#5a3a20"); R(7, -18, 2, 17, "#8a6a3a");
      for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2; for (let r = 0; r < 10; r++) R(8 + Math.cos(a) * r, -20 + Math.sin(a) * r * 0.55 + (r * r) / 22, 2, 2, r < 5 ? "#2f7a34" : "#4f9a3e"); } },
    lamp() { R(5, 8, 6, 2, "#3a3d42"); R(7, -18, 2, 26, "#5d6672"); R(3, -26, 10, 9, "#f1e6c8"); R(4, -26, 8, 1, "#ffffff"); R(3, -18, 10, 1, "#c9b48a"); },
    radio() { box(2, 6, 12, 6, 6, "#8a5a2b", "#6b4a2e"); leg(3, 6, 6); leg(11, 6, 6); R(3, -10, 10, 8, "#c8403a"); R(4, -9, 5, 5, "#3a2418"); for (let k = 0; k < 3; k++) R(4, -8 + k * 2, 5, 1, "#5b3b26"); R(10, -9, 2, 2, "#e6b43c"); R(10, -5, 2, 2, "#f1ecd8"); R(12, -16, 1, 7, "#9aa5af"); },
    tv(w) { box(1, 6, w - 2, 6, 8, "#7a5530", "#5b3b26"); R(4, 4, 8, 4, "#3a2418"); R(w - 12, 4, 8, 4, "#3a2418"); R(6, -18, w - 12, 13, "#2a2d32"); R(7, -17, w - 14, 11, "#1d2a3a"); R(w - 9, -12, 2, 2, "#e0574b"); R(w / 2 - 4, -20, 1, 3, "#9aa5af"); R(w / 2 + 3, -21, 1, 4, "#9aa5af"); },
    fan() { R(5, 9, 6, 2, "#3a3d42"); R(7, -12, 2, 21, "#9aa5af"); disc(8, -16, 7, "#5d6672"); disc(8, -16, 6, "#bfe3ff"); disc(8, -16, 2, "#3a78b8"); },
    guitar() { R(6, 6, 4, 4, "#3a3d42"); R(7, -2, 2, 8, "#3a3d42"); disc(8, 2, 5, "#c87a3a"); disc(8, -4, 4, "#c87a3a"); disc(8, 1, 1, "#3a2418"); R(7, -20, 2, 14, "#5b3b26"); R(6, -22, 4, 3, "#3a2418"); R(8, -18, 1, 20, "#e8e4d0"); },
    aquarium(w) { box(1, 6, w - 2, 6, 6, "#5b3b26", "#3a2418"); R(2, -16, w - 4, 12, "#5aa9e6"); R(2, -16, w - 4, 2, "#bfe3ff"); R(2, -6, w - 4, 2, "#d8c08a"); R(1, -17, w - 2, 1, "#9aa5af");
      for (let k = 4; k < w - 4; k += 7) { R(k, -10, 1, 4, "#3e8f3a"); R(k + 1, -12, 1, 6, "#5aa84a"); } },
    cat(w, h, v) { disc(8, 6, 7, "#8a3a3a"); disc(8, 5, 6, "#c8603f"); const c = ["#e8963c", "#3a3d42", "#f1ecd8"][v % 3];
      disc(8, 4, 4, c); disc(5, 2, 3, c); R(3, -1, 2, 2, c); R(6, -1, 2, 2, c); R(4, 2, 1, 1, "#1d232a"); if (v % 3 === 0) for (let k = 0; k < 3; k++) R(7 + k * 2, 2, 1, 4, "#c8702a"); },
    gong() { R(1, -22, 2, 32, "#5b3b26"); R(13, -22, 2, 32, "#5b3b26"); R(0, -24, 16, 3, "#7a5530"); R(7, -21, 1, 3, "#3a2418"); disc(8, -10, 6, "#b88a2a"); disc(8, -10, 4, "#d8a83a"); disc(8, -10, 2, "#f2c14e"); R(0, 8, 16, 2, "#4a2e18"); },
    mat(w, h, v) { const c = ["#d8c08a", "#c9a55a"][v % 2]; R(1, 1, w - 2, h - 2, c); for (let y = 2; y < h - 2; y += 3) for (let x = 2; x < w - 2; x += 3) R(x, y, 2, 1, mix(c, "#8a6a3a", ((x + y) / 3) % 2 ? 0.25 : 0.1));
      R(1, 1, w - 2, 1, "#e8d8a8"); R(1, h - 2, w - 2, 1, "#8a6a3a"); R(3, 3, w - 6, 1, "#c8403a"); R(3, h - 4, w - 6, 1, "#c8403a"); },
    rug_red(w, h) { R(0, 0, w, h, "#8a2a22"); R(2, 2, w - 4, h - 4, "#c8403a"); R(4, 4, w - 8, h - 8, "#a8302a");
      for (let x = 6; x < w - 6; x += 6) { R(x, h / 2 - 2, 3, 3, "#f2c14e"); R(x + 1, h / 2 - 3, 1, 5, "#f2c14e"); } for (let x = 1; x < w; x += 3) { R(x, -1, 1, 2, "#e8d8a8"); R(x, h - 1, 1, 2, "#e8d8a8"); } },
    rug_blue(w, h) { R(0, 0, w, h, "#2a4a7a"); R(2, 2, w - 4, h - 4, "#3a78b8"); disc(w / 2, h / 2, 6, "#f1ecd8"); disc(w / 2, h / 2, 4, "#5aa9e6"); disc(w / 2, h / 2, 1, "#f2c14e");
      for (const [x, y] of [[5, 5], [w - 7, 5], [5, h - 7], [w - 7, h - 7]]) R(x, y, 2, 2, "#f1ecd8"); for (let x = 1; x < w; x += 3) { R(x, -1, 1, 2, "#e8e4d0"); R(x, h - 1, 1, 2, "#e8e4d0"); } },
    rug_green(w, h) { R(0, 0, w, h, "#5a7a3a"); for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 4) R(x + (y % 4 ? 2 : 0), y, 3, 1, "#7a9a4a"); R(0, 0, w, 1, "#8aaa5a"); R(3, 3, w - 6, 1, "#c9a55a"); R(3, h - 4, w - 6, 1, "#c9a55a"); },
    // ---- the wall (origin: the slot's top-left; the wall is WH tall)
    window(w, h, v) { R(2, 8, w - 4, 24, "#5b3b26"); R(3, 9, w - 6, 22, "#a8d4f0"); R(1, 31, w - 2, 3, "#7a5530"); R(0, 30, w, 1, "#a8753a");
      if (v !== 1) { const c = ["#c8403a", "#3a78b8", "#e6b43c", "#3e8f5a"][(v || 0) % 4]; R(0, 6, 5, 25, c); R(w - 5, 6, 5, 25, c); for (let y = 8; y < 30; y += 3) { R(1, y, 1, 2, mix(c, "#000000", 0.25)); R(w - 2, y, 1, 2, mix(c, "#000000", 0.25)); } R(0, 5, w, 2, "#7a5530"); } },
    picture_sea() { R(3, 12, 10, 12, "#7a5530"); R(4, 13, 8, 10, "#7ab8e0"); R(4, 19, 8, 4, "#3a78b8"); R(6, 17, 3, 2, "#f1ecd8"); R(7, 15, 1, 3, "#5b3b26"); disc(10, 15, 1, "#f2c14e"); },
    picture_farm(w, h, v) { R(3, 12, 10, 12, "#a8753a"); R(4, 13, 8, 10, "#a6d6f2"); R(4, 19, 8, 4, "#5aa84a");
      if (v === 1) { R(5, 17, 5, 3, "#d8432f"); disc(6, 20, 1, "#1d232a"); disc(9, 20, 1, "#1d232a"); } else if (v === 2) { for (let k = 0; k < 4; k++) R(4 + k * 2, 18, 1, 2, "#7cc242"); R(4, 20, 8, 3, "#6aa0b8"); } else { R(5, 16, 6, 4, "#e8ecef"); R(5, 16, 6, 1, "#9aa5af"); R(10, 14, 1, 2, "#7a8590"); } },
    clock() { disc(8, 18, 6, "#5b3b26"); disc(8, 18, 5, "#f1ecd8"); for (let k = 0; k < 12; k += 3) R(8 + Math.round(Math.cos(k / 6 * Math.PI) * 4), 18 + Math.round(Math.sin(k / 6 * Math.PI) * 4), 1, 1, "#3a2418"); },
    shelfwall(w, h, v) { R(1, 24, w - 2, 2, "#8a5a2b"); R(3, 26, 2, 3, "#5b3b26"); R(w - 5, 26, 2, 3, "#5b3b26");
      if (v === 1) for (let k = 0; k < 4; k++) { R(3 + k * 7, 17, 5, 7, "#d8a030"); R(3 + k * 7, 16, 5, 2, "#f1ecd8"); R(4 + k * 7, 19, 1, 3, "#f2c860"); }      // honey jars
      else { R(3, 16, 5, 8, "#c8603f"); R(4, 17, 3, 1, "#e8a080"); R(10, 18, 6, 6, "#f1ecd8"); R(11, 18, 4, 1, "#3a78b8"); R(18, 14, 2, 10, "#3e8f5a"); plantTuft(26, 22, 6); books(19, 15, 4, 9, 3); } },
    calendar() { R(4, 11, 9, 13, "#f1ecd8"); R(4, 11, 9, 3, "#c8403a"); for (let y = 16; y < 23; y += 2) for (let x = 5; x < 12; x += 2) R(x, y, 1, 1, "#9aa5af"); R(8, 9, 1, 3, "#3a2418"); },
    mirror() { R(3, 8, 10, 22, "#c9a55a"); R(4, 9, 8, 20, "#d8ecf4"); R(5, 10, 2, 10, "#ffffff"); R(9, 22, 2, 5, "#bfe3ff"); },
    fish() { R(1, 14, 14, 10, "#7a5530"); R(2, 15, 12, 8, "#a8753a"); R(3, 17, 8, 4, "#9aa5af"); R(3, 18, 8, 1, "#d8e0e8"); R(11, 16, 3, 6, "#7a8590"); R(4, 18, 1, 1, "#1d232a"); },
    poster(w, h, v) { const c = v === 1 ? "#3e8f5a" : v === 2 ? "#3a78b8" : "#f1ecd8"; R(2, 9, 12, 18, c); R(2, 9, 12, 3, v ? "#f2c14e" : "#c8403a");
      if (!v) { for (let k = 0; k < 3; k++) { R(4, 15 + k * 4, 1, 3, "#1d232a"); R(11, 15 + k * 4, 1, 3, "#1d232a"); R(5, 16 + k * 4, 6, 1, "#1d232a"); R(7, 15 + k * 4, 1, 3, "#3a78b8"); } }      // a ladder rung or three
      else for (let k = 0; k < 4; k++) R(4, 14 + k * 3, 8 - (k % 2) * 3, 1, "#f1ecd8"); },
    carving(w) { R(0, 8, w, 24, "#4a2e18"); R(1, 9, w - 2, 22, "#6b4a2e");
      for (let x = 3; x < w - 3; x += 8) { for (let k = 0; k < 4; k++) { R(x + k, 15 - k, 1, 1, "#c9a55a"); R(x + 6 - k, 15 - k, 1, 1, "#c9a55a"); R(x + k, 15 + k, 1, 1, "#c9a55a"); R(x + 6 - k, 15 + k, 1, 1, "#c9a55a"); } R(x + 3, 15, 1, 1, "#e0574b"); }
      for (let x = 2; x < w - 2; x += 3) { R(x, 24, 2, 1, "#a8753a"); R(x + 1, 27, 2, 1, "#a8753a"); } },
    net(w) { for (let y = 8; y < 34; y += 3) for (let x = 1; x < w - 1; x += 3) R(x + (y % 2), y, 1, 1, "#c9c6b8"); for (let x = 1; x < w; x += 3) R(x, 8, 1, 26, "#a8a49a"); R(0, 7, w, 2, "#7a5530");
      for (const x of [4, 14, 24]) { disc(x, 30, 2, "#e8963c"); } },
    blackboard(w) { R(1, 6, w - 2, 26, "#7a5530"); R(2, 7, w - 4, 24, "#2f5a3a"); R(2, 30, w - 4, 2, "#a8753a"); R(8, 31, 4, 1, "#f1ecd8");
      text("2+2=4", 6, 15, "#f1ecd8", 6); text("BUNGA", 6, 24, "#f2e6c0", 6); for (let k = 0; k < 5; k++) R(w - 14 + k * 2, 20 - k * 2, 2, 2, "#f1ecd8"); },
    cross(w) { R(w / 2 - 2, 6, 4, 28, "#7a5530"); R(w / 2 - 9, 13, 18, 4, "#7a5530"); R(w / 2 - 1, 6, 1, 28, "#a8753a"); R(w / 2 - 9, 13, 18, 1, "#a8753a"); },
    flag() { R(3, 8, 1, 24, "#9aa5af"); R(4, 9, 10, 4, "#d8302a"); R(4, 13, 10, 4, "#f4f4f0"); },
    fusebox() { R(2, 10, 12, 18, "#9aa5af"); R(3, 11, 10, 16, "#5d6672"); for (let k = 0; k < 4; k++) { R(4 + k * 2, 13, 1, 4, "#1d232a"); R(4 + k * 2, 13 + (k % 2) * 2, 1, 2, "#e8ecef"); } R(4, 20, 8, 2, "#e0574b"); R(5, 24, 6, 2, "#f2c14e"); R(7, 28, 2, 8, "#3a3d42"); },
    toolwall(w) { R(1, 8, w - 2, 26, "#c9a55a"); for (let y = 10; y < 33; y += 3) for (let x = 3; x < w - 2; x += 3) R(x, y, 1, 1, "#a8853a");
      R(5, 12, 2, 14, "#7a5530"); R(3, 12, 6, 3, "#5d6672"); R(14, 12, 2, 12, "#9aa5af"); disc(15, 12, 2, "#9aa5af"); R(22, 13, 12, 3, "#c8d0d8"); for (let k = 22; k < 34; k += 2) R(k, 16, 1, 1, "#7a8590"); R(34, 12, 4, 5, "#7a5530");
      R(40, 12, 2, 10, "#e0574b"); R(39, 22, 4, 4, "#3a3d42"); disc(30, 26, 4, "#5d6672"); disc(30, 26, 2, "#c9a55a"); },
    nyiru() { disc(8, 18, 7, "#a8853a"); disc(8, 18, 6, "#c9a55a"); for (let k = -5; k < 6; k += 2) R(3, 18 + k, 11, 1, "#b8944a"); R(7, 9, 2, 3, "#5b3b26"); },
    timer() { R(6, 4, 4, 30, "#5d6672"); R(5, 22, 6, 3, "#3a3d42"); disc(8, 15, 5, "#f1ecd8"); disc(8, 15, 4, "#e0574b"); R(7, 12, 2, 4, "#f1ecd8"); for (let k = 0; k < 3; k++) R(2, 10 + k * 4, 12, 1, "#c9c6b8"); },
    stained(w) { R(2, 4, w - 4, 30, "#7a7a70"); const cs = ["#e0574b", "#f2c14e", "#3a78b8", "#3e8f5a", "#8a5ab0"];
      for (let y = 6; y < 32; y += 4) for (let x = 3; x < w - 3; x += 4) R(x, y, 3, 3, cs[Math.floor(hash(x * 7 + y) * 5)]); R(w / 2 - 1, 5, 2, 28, "#4a4a42"); disc(w / 2, 7, 5, "#7a7a70"); disc(w / 2, 8, 3, "#f2c14e"); },
    mapposter(w) { R(1, 8, w - 2, 22, "#f1ecd8"); R(1, 8, w - 2, 2, "#3a78b8"); R(2, 10, w - 4, 19, "#a6d6f2");
      for (const [x, y, ww] of [[10, 12, 6], [8, 14, 10], [7, 17, 12], [9, 20, 10], [11, 23, 7], [13, 26, 3]]) R(x, y, ww, 3, "#7cc242"); R(14, 18, 2, 2, "#e0574b"); text("HULAYO", 3, 17, "#3a2418", 5); },
    sign(w, h, v) { R(0, 10, w, 12, "#3a2418"); R(1, 11, w - 2, 10, v === "PUSKESMAS" ? "#f4f4f0" : "#f2c14e"); const s = String(v || "").slice(0, Math.floor((w - 2) / 4)); text(s, Math.floor((w - I18N.width(s) * 4 + 1) / 2), 19, v === "PUSKESMAS" ? "#2c6a42" : "#3a2418", 5); },
    sign3(w, h, v) { ART.sign(w, h, v); },                                // a wider board, for a longer name
    kite() { for (let k = 0; k < 6; k++) { R(8 - k, 10 + k, 1 + k * 2, 1, "#e0574b"); R(8 - k, 21 - k, 1 + k * 2, 1, "#e0574b"); } R(8, 10, 1, 12, "#f2c14e"); R(3, 15, 11, 1, "#f2c14e"); for (let k = 0; k < 4; k++) R(8 + (k % 2), 22 + k * 3, 2, 1, ["#5aa9e6", "#f2c14e"][k % 2]); },
    // ---- the village's pieces
    counter(w) { box(0, 4, w, 8, 10, "#c9955a", "#8a5a2b"); for (let k = 4; k < w; k += 10) R(k, 6, 1, 8, "#7a4a22");
      R(w - 14, -14, 10, 7, "#5d6672"); R(w - 13, -13, 8, 2, "#6cc37a"); R(w - 14, -7, 10, 2, "#3a3d42"); R(4, -10, 6, 4, "#e6b43c"); R(5, -12, 4, 2, "#f2c14e"); R(14, -11, 5, 5, "#f1ecd8"); R(15, -10, 3, 1, "#c8403a"); },
    goods(w, h, v) {
      R(1, -30, w - 2, 40, "#8a5a2b"); R(2, -29, w - 4, 38, "#3a2418"); for (const y of [-20, -10, 0]) R(2, y, w - 4, 2, "#a8753a"); R(1, -31, w - 2, 2, "#a8753a");
      const pal = {snacks: ["#e0574b", "#f2c14e", "#3a78b8", "#e8963c", "#6cc37a"], drinks: ["#d8302a", "#3a78b8", "#6cc37a", "#f2c14e"], soap: ["#f1ecd8", "#5aa9e6", "#ff9fb0", "#e6b43c"],
                   seeds: ["#e6b43c", "#7cc242", "#d8432f", "#c58be0", "#f1ecd8"], oil: ["#2a2d32", "#e0574b", "#f2c14e", "#3a78b8"], honey: ["#d8a030", "#c8902a"], meds: ["#f4f4f0", "#e0574b", "#5aa9e6"],
                   tools: ["#9aa5af", "#e0574b", "#3a3d42"]}[v] || ["#c8603f", "#f1ecd8"];
      for (const y of [-29, -19, -9]) for (let x = 3, k = 0; x < w - 4; x += 4, k++) {
        const c = pal[(k + (y + 30) / 10) % pal.length | 0];
        if (v === "drinks" || v === "oil") { R(x, y + 2, 3, 7, c); R(x + 1, y, 1, 2, "#9aa5af"); } else if (v === "honey") { R(x, y + 3, 3, 6, c); R(x, y + 2, 3, 1, "#f1ecd8"); } else R(x, y + 3 - (k % 2), 3, 6 + (k % 2), c);
      } },
    rack(w, h, v) { R(1, -24, 1, 32, "#9aa5af"); R(w - 2, -24, 1, 32, "#9aa5af"); R(0, -25, w, 2, "#c9c6b8"); R(0, 7, 4, 2, "#5d6672"); R(w - 4, 7, 4, 2, "#5d6672");
      for (let k = 0; k < 6; k++) { const c = ["#c8403a", "#3a78b8", "#f2c14e", "#3e8f5a", "#8a5ab0", "#f1ecd8"][(k + (v ? 2 : 0)) % 6]; R(3 + k * 4.4, -22, 4, 14, c); R(3 + k * 4.4, -22, 4, 2, mix(c, "#ffffff", 0.25)); R(4 + k * 4.4, -24, 2, 2, "#9aa5af"); } },
    stall(w, h, v) {
      const cols = {veg: ["#3e8f5a", "#f1ecd8"], fruit: ["#e8963c", "#f1ecd8"], fish: ["#3a78b8", "#f1ecd8"], spice: ["#c8403a", "#f2c14e"], cloth: ["#8a5ab0", "#f1ecd8"], tea: ["#5a8a3a", "#f2c14e"]}[v] || ["#c8403a", "#f1ecd8"];
      leg(1, -18, h + 16, "#7a5530"); leg(w - 3, -18, h + 16, "#7a5530");
      box(0, 8, w, h - 10, 8, "#a8753a", "#7a5530"); R(0, h - 2, w, 2, "#5b3b26");
      const top = 8 - 8, gy = top + 1;
      for (let k = 0; k < (w - 4) / 6; k++) {
        const x = 3 + k * 6;
        if (v === "veg") { disc(x + 2, gy + 3, 3, ["#5aa84a", "#d8432f", "#7cc242", "#e0302a", "#f1ecd8"][k % 5]); if (k % 5 === 1) R(x + 1, gy, 2, 1, "#3e8f3a"); }
        else if (v === "fruit") { if (k % 3 === 0) { for (let b = 0; b < 3; b++) R(x, gy + b * 2, 5, 2, "#f2c14e"); R(x + 4, gy, 1, 6, "#8a6a28"); } else disc(x + 2, gy + 3, 3, k % 3 === 1 ? "#e8963c" : "#7cc242"); }
        else if (v === "fish") { R(x, gy + 1, 5, 6, "#e8f4ff"); R(x, gy + 2, 5, 2, "#9aa5af"); R(x + 4, gy + 2, 2, 3, "#7a8590"); R(x + 1, gy + 2, 1, 1, "#1d232a"); }
        else if (v === "spice") { disc(x + 2, gy + 4, 3, ["#e0574b", "#f2c14e", "#8a4a2a", "#e8963c", "#5a7a3a"][k % 5]); R(x + 1, gy + 2, 3, 1, mix(["#e0574b", "#f2c14e", "#8a4a2a", "#e8963c", "#5a7a3a"][k % 5], "#ffffff", 0.3)); }
        else if (v === "cloth") { R(x, gy + 1, 5, 6, ["#8a5ab0", "#c8403a", "#3a78b8", "#e6b43c"][k % 4]); for (let s = 0; s < 3; s++) R(x, gy + 2 + s * 2, 5, 1, "#f1ecd8"); }
        else { R(x, gy + 1, 4, 6, ["#5a8a3a", "#c9a55a", "#f1ecd8"][k % 3]); R(x, gy + 1, 4, 1, "#f2c14e"); }
      }
      for (let i = 0; i < w; i += 6) R(i, -24, 6, 8, cols[(i / 6) % 2]); for (let i = 0; i < w; i += 6) R(i + 1, -16, 4, 2, cols[(i / 6) % 2]);
    },
    scale() { box(2, 6, 12, 6, 6, "#7a5530", "#5b3b26"); R(5, -8, 6, 2, "#9aa5af"); disc(8, -12, 4, "#e8ecef"); R(8, -15, 1, 3, "#e0574b"); R(3, -2, 10, 2, "#c9c6b8"); },
    sacks(w, h, v) { for (const [x, y] of [[1, 2], [7, 3], [4, -6]]) { R(x, y - 4, 8, 11, "#e8e0c8"); R(x, y - 5, 8, 2, "#f4f0e0"); R(x + 2, y, 4, 3, v ? "#3e8f5a" : "#c8403a"); R(x + 3, y - 6, 2, 2, "#c9c6b8"); } },
    crates(w, h, v) { box(1, 6, 14, 6, 8, "#c9a55a", "#a8853a"); for (let k = 3; k < 14; k += 4) R(k, 4, 1, 8, "#8a6a3a");
      const c = {onion: "#c87a8a", potato: "#b89060", carrot: "#e8963c", parts: "#9aa5af", mango: "#f2a83c", egg: "#f1ecd8"}[v] || "#7cc242";
      for (let k = 0; k < 6; k++) disc(4 + (k % 3) * 4, -3 + Math.floor(k / 3) * 3, 2, c); },
    icebox(w) { box(1, 6, w - 2, 6, 10, "#5aa9e6", "#3a78b8"); R(1, -4, w - 2, 1, "#f1ecd8"); R(w / 2 - 3, 0, 6, 2, "#f1ecd8"); R(4, 2, w - 8, 1, "#bfe3ff"); },
    workbench(w) { box(0, 4, w, 8, 8, "#8a6a3a", "#6b4a2e"); leg(1, 6, 8); leg(w - 3, 6, 8); R(4, -8, 8, 5, "#5d6672"); R(5, -10, 6, 2, "#3a3d42"); R(16, -6, 10, 2, "#9aa5af"); R(25, -7, 3, 4, "#e0574b"); R(32, -8, 6, 4, "#3a78b8"); R(33, -9, 4, 1, "#9aa5af"); speck(2, -7, w - 4, 6, 12, ["#3a3d42", "#c9c6b8"], 9); },
    motorbike(w) { disc(6, 4, 5, "#1d232a"); disc(6, 4, 2, "#9aa5af"); disc(w - 6, 4, 5, "#1d232a"); disc(w - 6, 4, 2, "#9aa5af"); R(6, -6, w - 12, 6, "#c8403a"); R(8, -9, 12, 3, "#2a2d32"); R(w - 9, -14, 2, 10, "#5d6672"); R(w - 12, -15, 8, 2, "#3a3d42"); R(w - 6, -10, 3, 3, "#f2c14e"); R(14, 0, 2, 8, "#5d6672"); },
    tires() { for (let k = 0; k < 3; k++) { R(2, 4 - k * 5, 12, 5, "#1d232a"); R(3, 4 - k * 5, 10, 1, "#3a3d42"); R(6, 5 - k * 5, 4, 2, "#5d6672"); } },
    drum(w, h, v) { const c = v ? "#3a78b8" : "#c8403a"; R(3, -12, 10, 20, c); disc(8, -12, 5, mix(c, "#ffffff", 0.3)); R(3, -6, 10, 1, mix(c, "#000000", 0.3)); R(3, 2, 10, 1, mix(c, "#000000", 0.3)); disc(10, -13, 1, "#3a3d42"); },
    pew(w) { R(0, -10, w, 10, "#6b4a2e"); R(0, -10, w, 2, "#8a5a2b"); box(0, 3, w, 6, 3, "#8a5a2b", "#5b3b26"); leg(1, 6, 6); leg(w - 3, 6, 6); },
    altar(w) { box(0, 4, w, 8, 10, "#f4f4f0", "#e8e4d8"); R(0, 6, w, 2, "#c9a55a"); R(w / 2 - 3, 6, 6, 6, "#c9a55a"); R(4, -11, 2, 6, "#f1ecd8"); R(w - 6, -11, 2, 6, "#f1ecd8"); R(w / 2 - 4, -10, 8, 4, "#e0574b"); R(w / 2 - 3, -12, 6, 2, "#7cc242"); },
    pulpit() { box(2, 4, 12, 8, 14, "#8a5a2b", "#6b4a2e"); R(3, -7, 10, 1, "#a8753a"); R(5, -12, 6, 4, "#f1ecd8"); R(7, 2, 2, 6, "#c9a55a"); },
    organ(w) { box(0, 4, w, 8, 10, "#3a2418", "#2a1a10"); R(2, -8, w - 4, 4, "#f4f4f0"); for (let x = 3; x < w - 3; x += 3) R(x, -8, 1, 4, "#c9c6b8"); for (let x = 4; x < w - 3; x += 6) R(x, -8, 2, 2, "#1d232a"); R(2, -16, w - 4, 6, "#5b3b26"); R(4, -15, 8, 4, "#f1ecd8"); },
    sdesk(w, h, v) { box(2, 2, 12, 6, 6, "#c9a55a", "#a8853a"); leg(3, 2, 6, "#5d6672"); leg(11, 2, 6, "#5d6672"); R(4, -3, 5, 3, v ? "#3a78b8" : "#f1ecd8"); R(5, -3, 3, 1, "#e0574b");
      R(4, 9, 8, 3, "#3a78b8"); R(4, 12, 2, 3, "#5d6672"); R(10, 12, 2, 3, "#5d6672"); },
    tdesk(w) { box(0, 4, w, 8, 8, "#8a5a2b", "#6b4a2e"); leg(1, 6, 8); leg(w - 3, 6, 8); books(3, -11, 8, 6, 12); R(14, -8, 8, 5, "#f1ecd8"); R(15, -7, 6, 1, "#9aa5af"); disc(26, -6, 2, "#5a2a5a"); R(25, -9, 2, 2, "#3e8f3a"); },
    globe() { R(6, 8, 4, 2, "#5b3b26"); R(7, -2, 2, 10, "#7a5530"); disc(8, -8, 6, "#3a78b8"); R(4, -11, 4, 3, "#7cc242"); R(9, -7, 3, 4, "#7cc242"); R(5, -5, 2, 2, "#7cc242"); R(1, -9, 1, 4, "#c9a55a"); },
    clinicbed(w, h) { R(1, -8, w - 2, 10, "#9aa5af"); R(0, 1, w, h - 4, "#c9c6b8"); R(2, 1, w - 4, h - 6, "#f4f4f0"); R(3, 2, w - 6, 6, "#ffffff"); R(2, 12, w - 4, h - 18, "#8fc4ec"); leg(1, h - 3, 3, "#7a8590"); leg(w - 3, h - 3, 3, "#7a8590"); },
    cabinet() { R(1, -24, 14, 34, "#e8ecef"); R(2, -22, 12, 18, "#bfe3ff"); R(2, -14, 12, 1, "#c9c6b8"); for (let k = 0; k < 4; k++) { R(3 + k * 3, -21, 2, 5, ["#f4f4f0", "#e0574b", "#f2c14e", "#5aa9e6"][k]); R(3 + k * 3, -12, 2, 6, ["#5aa9e6", "#f4f4f0", "#6cc37a", "#e0574b"][k]); }
      R(6, -2, 4, 4, "#e0574b"); R(7, -3, 2, 6, "#f4f4f0"); R(6, -2, 4, 1, "#f4f4f0"); },
    cowstall(w, h, v) { R(0, -18, 2, h + 16, "#7a5530"); R(w - 2, -18, 2, h + 16, "#7a5530"); R(0, -18, w, 2, "#a8753a"); for (let y = -12; y < h - 4; y += 6) { R(0, y, 2, 2, "#5b3b26"); R(w - 2, y, 2, 2, "#5b3b26"); }
      box(3, 0, w - 6, 6, 4, "#8a6a3a", "#6b4a2e"); for (let k = 0; k < 8; k++) R(5 + k * 5, -5, 3, 2, "#c9a55a");          // the manger, with hay
      const c = ["#f1ecd8", "#8a5a3a", "#3a3d42"][v % 3], s = v % 3 === 0 ? "#3a3d42" : "#f1ecd8", cx = w / 2;
      R(cx - 9, 8, 18, 12, c); R(cx - 9, 8, 18, 2, mix(c, "#ffffff", 0.2)); R(cx - 4, 11, 5, 4, s); R(cx + 3, 14, 4, 3, s); R(cx - 8, 20, 3, 6, c); R(cx + 5, 20, 3, 6, c);
      R(cx - 4, 0, 8, 9, c); R(cx - 3, 6, 6, 4, "#e8b0a0"); R(cx - 2, 8, 1, 1, "#5a3020"); R(cx + 1, 8, 1, 1, "#5a3020"); R(cx - 5, 1, 2, 2, c); R(cx + 3, 1, 2, 2, c); R(cx - 3, 2, 1, 1, "#1d232a"); R(cx + 2, 2, 1, 1, "#1d232a");
      R(0, h - 2, w, 2, "#5b3b26"); },
    hay() { box(1, 6, 14, 6, 8, "#e6c45a", "#c9a53a"); for (let k = 0; k < 7; k++) R(2 + k * 2, -1 + (k % 2), 1, 8, "#b89030"); R(1, 0, 14, 1, "#8a6a28"); R(1, 7, 14, 1, "#8a6a28"); speck(1, -3, 14, 4, 6, ["#f2e08a"], 4); },
    milkcan() { R(4, -8, 8, 16, "#c9c6b8"); R(4, -8, 8, 2, "#e8e4d8"); R(5, -11, 6, 3, "#9aa5af"); R(4, -12, 8, 2, "#c9c6b8"); R(4, 0, 8, 1, "#9aa5af"); R(12, -6, 2, 4, "#9aa5af"); },
    trough(w) { box(0, 4, w, 8, 6, "#8a6a3a", "#6b4a2e"); R(2, -1, w - 4, 4, "#5aa9e6"); R(3, -1, w - 6, 1, "#bfe3ff"); },
    feed(w, h, v) { for (const [x, y] of [[1, 2], [7, 2], [4, -6]]) { R(x, y - 4, 8, 11, "#a8853a"); R(x, y - 5, 8, 2, "#c9a55a"); R(x + 2, y, 4, 3, "#3e8f5a"); } },
    thresher(w) { box(0, 6, w, 6, 10, "#8a6a3a", "#6b4a2e"); disc(w / 2, -8, 8, "#7a5530"); disc(w / 2, -8, 6, "#a8853a"); for (let a = 0; a < 12; a++) R(w / 2 + Math.cos(a / 6 * Math.PI) * 7, -8 + Math.sin(a / 6 * Math.PI) * 7, 1, 1, "#c9c6b8"); R(3, 8, 6, 2, "#3a3d42"); R(w - 9, 8, 6, 2, "#3a3d42"); speck(0, 0, w, 4, 10, ["#e6c45a"], 2); },
    lesung(w) { box(0, 4, w, 8, 6, "#7a5530", "#5b3b26"); R(4, -1, 8, 3, "#3a2418"); R(w - 12, -1, 8, 3, "#3a2418"); R(5, -1, 6, 1, "#f1ecd8"); R(w - 8, -18, 3, 20, "#a8753a"); R(w - 9, -18, 5, 2, "#c9955a"); },
    croprow(w, h, v, st) {
      box(0, 4, w, 10, 4, "#6b4a2e", "#5a3c24"); for (let x = 2; x < w - 2; x += 5) R(x, 1, 2, 1, "#4a2e18");
      const s = st == null ? 3 : st, leaf = LEAF[v] || "#3e8f3a", fr = CROP_FRUIT[v];
      for (let x = 4; x < w - 3; x += 9) {
        if (s === 0) { R(x, -1, 1, 2, "#7cc242"); R(x + 1, -2, 1, 2, "#5aa84a"); continue; }
        if (v === "lettuce") { disc(x + 1, -2, 1 + s, mix(leaf, "#ffffff", 0.1)); disc(x + 1, -3, s, leaf); continue; }
        const hh = 3 + s * 3; R(x + 1, -hh, 1, hh, "#4a7a2a"); if (s >= 3 && v !== "chili") R(x + 3, -hh - 2, 1, hh + 2, "#c9a55a");       // the stake
        for (let k = 0; k < s + 1; k++) { R(x - 2 + (k % 2) * 4, -hh + k * 3, 3, 2, leaf); R(x - 1 + (k % 2) * 3, -hh + k * 3 - 1, 2, 1, mix(leaf, "#ffffff", 0.25)); }
        if (s >= 4 && fr) for (let k = 0; k < s - 2; k++) R(x - 1 + (k % 2) * 3, -hh + 3 + k * 3, v === "cucumber" ? 1 : 2, v === "cucumber" ? 4 : 2, fr);
        else if (s === 3 && FLOWER[v]) R(x, -hh + 2, 1, 1, FLOWER[v]);
      } },
    hosereel() { disc(8, -2, 6, "#3e8f5a"); disc(8, -2, 4, "#2f6a3a"); disc(8, -2, 2, "#e6b43c"); R(2, 4, 12, 3, "#5d6672"); R(13, 0, 3, 8, "#3e8f5a"); },
    honey(w) { ART.goods(w, 1, "honey"); },
    frames(w) { box(0, 4, w, 8, 8, "#a8753a", "#7a5530"); leg(1, 6, 8); leg(w - 3, 6, 8); for (let k = 0; k < 3; k++) { R(3 + k * 9, -9, 8, 6, "#d8a030"); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) R(4 + k * 9 + x * 2 + (y % 2), -8 + y * 2, 1, 1, "#f2c860"); } R(w - 6, -12, 4, 8, "#5d6672"); R(w - 6, -13, 4, 1, "#9aa5af"); },
    fireplace(w) { R(0, -28, w, 38, "#8a8a80"); for (let y = -26; y < 8; y += 4) for (let x = (y / 4 % 2) * 3; x < w; x += 6) R(x, y, 5, 3, hash(x * 3 + y) > 0.5 ? "#9a9a90" : "#7a7a70"); R(5, -8, w - 10, 16, "#1d1a18"); R(3, -10, w - 6, 2, "#5b3b26"); R(8, 4, w - 16, 3, "#5b3b26"); R(1, -30, w - 2, 3, "#5b3b26"); R(4, -35, 4, 5, "#c9a55a"); R(w - 9, -34, 5, 4, "#7a8590"); },
    kettle(w) { box(0, 4, w, 8, 8, "#5d6672", "#3a3d42"); disc(8, -6, 4, "#1d232a"); R(3, -14, 10, 8, "#c9c6b8"); R(3, -14, 10, 1, "#e8e4d8"); R(13, -12, 3, 2, "#c9c6b8"); R(6, -16, 4, 2, "#9aa5af"); R(18, -12, 5, 8, "#f1ecd8"); R(24, -11, 5, 7, "#f1ecd8"); R(19, -10, 3, 4, "#5b3b26"); R(25, -9, 3, 4, "#e6b43c"); },
    rods() { for (let k = 0; k < 3; k++) { R(3 + k * 4, -26 + k * 2, 1, 34 - k * 2, "#5b3b26"); R(2 + k * 4, 2, 3, 2, "#3a3d42"); } R(13, -18, 1, 24, "#c9c6b8"); R(2, 6, 12, 3, "#7a5530"); },
    basket(w, h, v) { disc(8, 3, 6, "#8a6a3a"); disc(8, 2, 6, "#c9a55a"); for (let k = -4; k < 5; k += 2) R(3, 2 + k, 11, 1, "#a8853a");
      const c = {fish: "#9aa5af", rice: "#f4f0e0", egg: "#f1ecd8", mango: "#f2a83c", chili: "#e0302a"}[v] || "#7cc242"; for (let k = 0; k < 5; k++) disc(5 + (k % 3) * 3, -1 + Math.floor(k / 3) * 2, 2, c); },
    geometric(w) { R(1, 8, w - 2, 22, "#2c6a42"); R(2, 9, w - 4, 20, "#f4f1e8");                       // an eight-pointed star pattern in green and gold
      for (const cx of [8, 24]) { for (let k = 0; k < 4; k++) { R(cx - 4 + k, 19 - k, 8 - 2 * k, 1, "#3e8f5a"); R(cx - 4 + k, 19 + k, 8 - 2 * k, 1, "#3e8f5a"); R(cx - k, 15 + k, 1, 8 - 2 * k, "#c9a55a"); R(cx + k, 15 + k, 1, 8 - 2 * k, "#c9a55a"); } R(cx, 19, 1, 1, "#f2c14e"); } },
    mihrab(w) { R(2, 4, w - 4, 34, "#c9a55a"); R(4, 12, w - 8, 26, "#2c6a42"); disc(w / 2, 12, (w - 8) / 2, "#2c6a42"); R(6, 14, w - 12, 24, "#3e8f5a"); disc(w / 2, 14, (w - 12) / 2, "#3e8f5a");
      for (let k = 0; k < 5; k++) R(7 + k * 4, 36, 2, 2, "#c9a55a"); disc(w / 2, 6, 2, "#f2c14e"); },
    jadwal(w) { R(1, 8, w - 2, 22, "#5b3b26"); R(2, 9, w - 4, 20, "#1d2a22"); R(2, 9, w - 4, 3, "#3e8f5a");
      for (let k = 0; k < 5; k++) { R(4, 14 + k * 3, 8, 1, "#f1ecd8"); R(w - 12, 14 + k * 3, 8, 1, "#f2c14e"); } },
    bedug(w) { R(2, -6, 2, 16, "#5b3b26"); R(w - 4, -6, 2, 16, "#5b3b26"); R(0, 8, w, 2, "#4a2e18"); R(1, -8, w - 2, 2, "#7a5530");                    // a big drum on its stand
      disc(w / 2, -6, 11, "#8a5a2b"); disc(w / 2, -6, 9, "#e8d8a8"); disc(w / 2, -6, 7, "#d8c898"); for (let a = 0; a < 12; a++) R(w / 2 + Math.cos(a / 6 * Math.PI) * 10, -6 + Math.sin(a / 6 * Math.PI) * 10, 1, 1, "#c9a55a");
      R(w - 6, -20, 2, 10, "#a8753a"); R(w - 7, -21, 4, 3, "#7a5530"); },
    minbar(w) { for (let k = 0; k < 4; k++) R(k * 4, 6 - k * 5, w - k * 4, 4 + k * 5, k % 2 ? "#8a5a2b" : "#a8753a");                                   // steps up to a canopied seat
      R(w - 6, -24, 2, 14, "#6b4a2e"); R(w - 14, -24, 2, 14, "#6b4a2e"); R(w - 16, -27, 14, 3, "#3e8f5a"); disc(w - 9, -28, 3, "#3e8f5a"); R(0, 8, w, 2, "#4a2e18"); },
    galon() { R(3, -12, 10, 22, "#e8ecef"); R(3, -12, 10, 1, "#ffffff"); R(4, -4, 8, 4, "#5d6672"); R(5, -3, 2, 2, "#e0574b"); R(9, -3, 2, 2, "#3a78b8"); R(4, 2, 8, 1, "#9aa5af");
      R(4, -25, 8, 13, "#7ac0ec"); R(4, -25, 8, 2, "#a8d8f8"); R(5, -23, 2, 9, "#bfe3ff"); R(4, -19, 8, 1, "#5aa9e6"); R(6, -27, 4, 2, "#3a78b8"); R(5, -14, 6, 2, "#3a78b8"); },
    lpg() { R(4, -4, 8, 10, "#3e9a4a"); disc(8, -4, 4, "#4fae5a"); R(5, -3, 2, 7, "#6cc37a"); R(6, -10, 4, 4, "#9aa5af"); R(7, -11, 2, 1, "#e0574b"); R(3, 6, 10, 2, "#2c6a42"); R(10, -8, 5, 1, "#1d232a"); },
    dapur(w) { box(0, 4, w, 8, 8, "#e8e4d8", "#c9c4b8"); for (let x = 1; x < w; x += 6) for (let y = 6; y < 12; y += 3) R(x, y, 5, 2, (x + y) % 4 ? "#d8e4ec" : "#c8d8e4");   // tiled front
      R(3, -6, 12, 7, "#9aa5af"); R(4, -5, 10, 5, "#5d6672"); R(5, -4, 4, 1, "#7a8590"); R(9, -10, 1, 5, "#c9c6b8"); R(9, -10, 3, 1, "#c9c6b8");                     // sink and tap
      R(17, -12, 10, 9, "#c9c6b8"); for (let k = 0; k < 4; k++) R(18 + k * 2, -14, 1, 7, ["#f1ecd8", "#e0574b", "#f1ecd8", "#5aa9e6"][k]);                    // the dish rack
      R(w - 14, -9, 10, 8, "#f4f1e8"); R(w - 14, -10, 10, 2, "#e0574b"); R(w - 10, -12, 2, 2, "#3a3d42"); R(w - 12, -4, 6, 1, "#6cc37a");                    // the rice cooker
      R(30, -4, 8, 4, "#a8753a"); R(31, -5, 2, 2, "#e0302a"); R(34, -5, 2, 2, "#3e8f3a"); },
    shoerack(w) { box(0, 4, w, 8, 6, "#8a5a2b", "#6b4a2e"); R(1, 9, w - 2, 1, "#5b3b26");
      for (let k = 0; k < 4; k++) { const c = ["#c8403a", "#3a78b8", "#3a2418", "#f2c14e"][k]; R(2 + k * 7, 0, 3, 3, c); R(5 + k * 7, 0, 2, 3, c); R(2 + k * 7, 6, 5, 2, ["#5d6672", "#e0574b", "#f1ecd8", "#3e8f5a"][k]); } },
    netbed(w, h, v) { ART.bed(w, h, v); g.globalAlpha = 0.4; R(-1, -28, w + 2, h + 22, "#f4f4f0"); g.globalAlpha = 0.6; for (let x = 1; x < w; x += 4) R(x, -26, 1, h + 18, "#ffffff");
      g.globalAlpha = 1; R(-1, -30, w + 2, 3, "#c9c6b8"); R(-1, -28, 1, h + 22, "#e8e4d8"); R(w, -28, 1, h + 22, "#e8e4d8"); R(w / 2 - 6, -6, 12, 2, "#e8e4d8"); },
    vitrine(w) { R(1, -28, w - 2, 38, "#6b4a2e"); R(1, -28, w - 2, 2, "#8a5a2b"); R(3, -26, w - 6, 22, "#a8d4f0"); R(3, -16, w - 6, 1, "#8a5a2b");
      for (const x of [5, 12, 20]) { disc(x + 2, -21, 3, "#f1ecd8"); disc(x + 2, -21, 1, "#3a78b8"); } R(6, -13, 4, 6, "#f2c14e"); R(5, -14, 6, 2, "#f2c14e"); R(7, -8, 2, 1, "#c9a55a");
      R(14, -13, 7, 7, "#c9a55a"); R(15, -12, 5, 5, "#e8d8b8"); R(16, -11, 1, 2, "#3a2418"); R(18, -11, 1, 2, "#3a2418"); R(24, -12, 3, 6, "#e0574b");
      R(3, -26, 1, 22, "#e8f4ff"); R(w / 2 - 1, -3, 2, 12, "#5b3b26"); R(w / 2 - 4, 2, 2, 2, "#c9a55a"); R(w / 2 + 2, 2, 2, 2, "#c9a55a"); },
    toys() { disc(5, 3, 3, "#e0574b"); R(4, 2, 2, 1, "#f1ecd8"); R(8, 2, 7, 4, "#f2c14e"); R(11, 0, 3, 2, "#5aa9e6"); disc(9, 6, 1, "#1d232a"); disc(13, 6, 1, "#1d232a"); R(2, -3, 3, 3, "#3e8f5a"); R(5, -3, 3, 3, "#3a78b8"); R(3, -6, 3, 3, "#e8963c"); },
    bucket() { R(3, -2, 9, 9, "#3a78b8"); R(3, -3, 9, 2, "#5aa9e6"); R(4, -2, 7, 1, "#bfe3ff"); R(3, 5, 9, 1, "#2a5a8a"); R(11, -6, 4, 3, "#e0574b"); R(12, -5, 2, 1, "#f08070"); R(9, -5, 3, 1, "#c8403a"); },
    broom() { R(7, -24, 2, 20, "#c9a55a"); R(6, -6, 4, 3, "#7a5530"); for (let k = 0; k < 9; k++) { const x0 = 6 + (k % 4), x1 = 1 + k * 1.7; for (let s = 0; s < 10; s++) R(x0 + (x1 - x0) * s / 10, -3 + s, 1, 1, k % 2 ? "#c9a55a" : "#a8853a"); } },
    bag(w, h, v) { const c = ["#c8403a", "#3a78b8", "#e8963c"][(v || 0) % 3]; R(3, -6, 10, 12, c); R(3, -6, 10, 2, mix(c, "#ffffff", 0.25)); R(5, 0, 6, 4, mix(c, "#000000", 0.2)); R(7, 1, 2, 1, "#f2c14e"); R(5, -8, 6, 2, "#3a3d42"); },
    birdcage() { R(7, -4, 2, 14, "#5b3b26"); R(4, 9, 8, 2, "#3a2418"); R(2, -26, 12, 20, "#00000000"); for (let x = 2; x <= 13; x += 2) R(x, -24, 1, 18, "#c9a55a");
      disc(8, -24, 6, "#c9a55a"); disc(8, -24, 5, "#00000000"); R(2, -7, 12, 2, "#a8853a"); R(2, -16, 12, 1, "#a8853a"); R(7, -32, 2, 3, "#c9a55a"); },
    sewing(w) { box(0, 4, w, 8, 10, "#8a5a2b", "#6b4a2e"); leg(1, 6, 6, "#3a3d42"); leg(w - 3, 6, 6, "#3a3d42"); R(4, 9, 8, 3, "#3a3d42");
      R(6, -14, 18, 5, "#1d232a"); R(20, -14, 4, 12, "#1d232a"); R(6, -10, 3, 7, "#1d232a"); R(8, -13, 10, 1, "#c9a55a"); R(21, -11, 2, 2, "#c9a55a"); R(4, -5, 12, 4, "#e88aa8"); R(5, -4, 10, 1, "#f1ecd8"); disc(26, -8, 3, "#5d6672"); },
    laundry(w) { for (const x of [1, w - 3]) { R(x, -18, 2, 26, "#9aa5af"); R(x - 2, 8, 6, 1, "#7a8590"); } R(1, -18, w - 2, 1, "#c9c6b8"); R(1, -8, w - 2, 1, "#c9c6b8");
      for (let k = 0; k < 4; k++) R(4 + k * 6, -17, 5, 8 + (k % 2) * 3, ["#c8403a", "#f1ecd8", "#3a78b8", "#f2c14e"][k]); for (let k = 0; k < 3; k++) R(6 + k * 8, -7, 6, 5, ["#8a5ab0", "#3e8f5a", "#f1ecd8"][k]); },
    photos(w) { R(2, 10, 11, 14, "#5b3b26"); R(3, 11, 9, 12, "#d8c8a0"); R(5, 14, 2, 4, "#3a2418"); R(8, 14, 2, 4, "#f4f4f0"); R(5, 18, 2, 4, "#3a3d42"); R(8, 18, 2, 4, "#f4f4f0");   // the wedding
      R(15, 8, 8, 9, "#c9a55a"); R(16, 9, 6, 7, "#a8c8e0"); R(18, 11, 2, 3, "#3a2418"); R(17, 13, 4, 3, "#3a3d42"); R(18, 9, 3, 1, "#1d232a");                     // a graduation
      R(15, 19, 14, 9, "#7a5530"); R(16, 20, 12, 7, "#c8e0b0"); for (let k = 0; k < 4; k++) { R(17 + k * 3, 22, 2, 2, "#3a2418"); R(17 + k * 3, 24, 2, 3, ["#c8403a", "#3a78b8", "#f2c14e", "#3e8f5a"][k]); }
      R(25, 9, 5, 7, "#8a5a2b"); R(26, 10, 3, 5, "#e8d8b8"); },
    caping() { R(7, 9, 2, 2, "#5b3b26"); for (let k = 0; k < 7; k++) R(8 - k * 1.2, 12 + k, 2 + k * 2.4, 1, k % 2 ? "#c9a55a" : "#b8944a"); R(0, 19, 16, 1, "#8a6a3a"); R(7, 20, 1, 6, "#3a2418"); },
    bunting(w) { R(0, 8, w, 1, "#5d6672"); for (let k = 0; k < w / 6; k++) for (let i = 0; i < 5; i++) R(2 + k * 6 + i * 0.5, 9 + i, 5 - i, 1, k % 2 ? "#f4f4f0" : "#d8302a"); },
    sirih() { R(2, 2, 12, 6, "#c9a55a"); R(3, 1, 10, 1, "#e6c47a"); R(3, 3, 3, 3, "#3e8f3a"); R(7, 3, 2, 3, "#f1ecd8"); R(10, 3, 3, 3, "#c8603f"); },
  };

  // ------------------------------------------------------------------ the walls and floors
  const WALL = {
    plaster(W) { R(0, 0, W, WH, "#e8dcc0"); speck(0, 0, W, WH, W, ["#dccfb0", "#f0e6cc"], 3); R(0, WH - 15, W, 11, "#c9b48a"); R(0, WH - 15, W, 1, "#b09a70"); },
    bamboo(W) { R(0, 0, W, WH, "#c9a55a"); for (let y = 0; y < WH; y += 4) for (let x = 0; x < W; x += 8) { const o = ((x + y) / 4) % 2; R(x, y, 8, 2, o ? "#d8b868" : "#b8944a"); R(x, y + 2, 8, 2, o ? "#b8944a" : "#d8b868"); } },
    wood(W) { R(0, 0, W, WH, "#9a6a3a"); for (let y = 0; y < WH; y += 6) { R(0, y, W, 1, "#7a4f26"); for (let x = (y * 7) % 40; x < W; x += 40) R(x, y, 1, 6, "#7a4f26"); } speck(0, 0, W, WH, W / 3, ["#8a5a2b"], 5); },
    blue(W) { R(0, 0, W, WH, "#9cc4e0"); speck(0, 0, W, WH, W / 2, ["#8ab4d4"], 7); R(0, WH - 16, W, 12, "#6a98c0"); R(0, WH - 16, W, 1, "#5a88b0"); },
    flowers(W) { R(0, 0, W, WH, "#f1e6c8"); for (let y = 6; y < WH - 4; y += 10) for (let x = (y % 20) ? 4 : 9; x < W; x += 10) { R(x, y, 3, 1, "#e88aa8"); R(x + 1, y - 1, 1, 3, "#e88aa8"); R(x + 1, y, 1, 1, "#f2c14e"); R(x + 3, y + 2, 2, 1, "#7cc242"); } R(0, WH - 6, W, 2, "#c9a55a"); },
    brick(W) { R(0, 0, W, WH, "#d8b890"); for (let y = 0; y < WH; y += 5) for (let x = (y / 5 % 2) * 5; x < W; x += 10) R(x, y, 9, 4, hash(x + y * 9) > 0.5 ? "#b5603a" : "#a5502e"); },
    carved(W) { WALL.wood(W); R(0, 6, W, WH - 10, "#5b3b26"); for (let x = 0; x < W; x += 12) { R(x, 6, 1, WH - 10, "#3a2418"); R(x + 4, 14, 4, 4, "#8a5a2b"); R(x + 5, 15, 2, 2, "#c9a55a"); } },
    stone(W) { R(0, 0, W, WH, "#8a8a80"); for (let y = 0; y < WH; y += 6) for (let x = (y / 6 % 2) * 7; x < W; x += 14) R(x, y, 13, 5, hash(x * 3 + y) > 0.5 ? "#9a9a90" : "#7a7a70"); },
    zinc(W) { R(0, 0, W, WH, "#9aa5af"); for (let x = 0; x < W; x += 4) R(x, 0, 2, WH, "#8a95a0"); speck(0, 0, W, WH, W / 4, ["#a8703a", "#8a5a3a"], 11); },
    glass(W) { R(0, 0, W, WH, "#bfe3ff"); for (let x = 0; x < W; x += 24) R(x, 0, 2, WH, "#e8ecef"); for (const y of [14, 28]) R(0, y, W, 2, "#e8ecef"); for (let x = 6; x < W; x += 24) R(x, 4, 6, 1, "#ffffff"); R(0, WH - 8, W, 8, "#9a9a90"); },
    white(W) { R(0, 0, W, WH, "#f4f1e8"); speck(0, 0, W, WH, W / 3, ["#e8e4d8"], 13); R(0, WH - 10, W, 6, "#d8d4c8"); },
    mosque(W) { R(0, 0, W, WH, "#f4f1e8"); R(0, WH - 16, W, 12, "#3e8f5a"); R(0, WH - 16, W, 1, "#2c6a42"); for (let x = 0; x < W; x += 8) { R(x + 2, WH - 13, 4, 1, "#c9a55a"); R(x + 3, WH - 12, 2, 4, "#6cc37a"); } },
    school(W) { R(0, 0, W, WH, "#f4f1e8"); R(0, WH - 18, W, 14, "#6aa858"); R(0, WH - 18, W, 1, "#4a8a3a"); },
    barn(W) { R(0, 0, W, WH, "#b5402f"); for (let x = 0; x < W; x += 6) R(x, 0, 1, WH, "#8a2a22"); for (const y of [10, 30]) R(0, y, W, 2, "#8a2a22"); },
  };
  const FLOOR = {
    planks(W, H) { R(0, 0, W, H, "#b07a3a"); for (let y = 0; y < H; y += 5) { R(0, y, W, 1, "#8a5a2b"); for (let x = (y * 13) % 48; x < W; x += 48) R(x, y, 1, 5, "#8a5a2b"); } speck(0, 0, W, H, W * H / 60, ["#a06a2e", "#c08a4a"], 17); },
    darkplanks(W, H) { R(0, 0, W, H, "#7a4f26"); for (let y = 0; y < H; y += 6) { R(0, y, W, 1, "#5b3b1a"); for (let x = (y * 11) % 56; x < W; x += 56) R(x, y, 1, 6, "#5b3b1a"); } speck(0, 0, W, H, W * H / 80, ["#8a5a2b"], 19); },
    bamboo(W, H) { R(0, 0, W, H, "#d8b868"); for (let y = 0; y < H; y += 3) { R(0, y, W, 1, "#b8944a"); for (let x = (y * 5) % 22; x < W; x += 22) R(x, y, 2, 3, "#c9a55a"); } },
    tiles(W, H) { for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { const o = ((x + y) / 16) % 2; R(x, y, 16, 16, o ? "#e8dcc8" : "#d8c8b0"); R(x, y, 16, 1, "#b8a890"); R(x, y, 1, 16, "#b8a890");
      for (let k = 0; k < 4; k++) { R(x + 8 - k, y + 4 + k, 1 + k * 2, 1, o ? "#a8603a" : "#3a78b8"); R(x + 8 - k, y + 11 - k, 1 + k * 2, 1, o ? "#a8603a" : "#3a78b8"); } } },
    whitetiles(W, H) { for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { R(x, y, 16, 16, ((x + y) / 16) % 2 ? "#f0ece0" : "#e4ded0"); R(x, y, 16, 1, "#c9c4b8"); R(x, y, 1, 16, "#c9c4b8"); } },
    stone(W, H) { R(0, 0, W, H, "#7a7a70"); for (let y = 0; y < H; y += 12) for (let x = (y / 12 % 2) * 9; x < W; x += 18) { R(x + 1, y + 1, 16, 10, hash(x + y * 7) > 0.5 ? "#9a9a90" : "#8a8a80"); R(x + 1, y + 1, 16, 1, "#aaaaa0"); } },
    carpet(W, H) { R(0, 0, W, H, "#6a3a4a"); R(3, 3, W - 6, H - 6, "#8a4a5a"); for (let y = 6; y < H - 6; y += 8) for (let x = 6 + (y % 16 ? 4 : 0); x < W - 6; x += 8) R(x, y, 2, 2, "#c9955a"); },
    concrete(W, H) { R(0, 0, W, H, "#9a9a92"); speck(0, 0, W, H, W * H / 25, ["#8a8a82", "#aaaaa2", "#7a7a72"], 23); for (let k = 0; k < 4; k++) { const x = hash(k * 9) * W, y = hash(k * 13) * H; for (let s = 0; s < 14; s++) R(x + s, y + Math.round(Math.sin(s + k) * 2), 1, 1, "#7a7a72"); } },
    earth(W, H) { R(0, 0, W, H, "#8a6a42"); speck(0, 0, W, H, W * H / 18, ["#7a5a36", "#9a7a52", "#c9a55a", "#e6c45a"], 29); },
    sajadah(W, H) {                                  // prayer carpet in rows, each with its little arch pointing to the wall
      R(0, 0, W, H, "#2c6a42"); for (let y = 0; y < H; y += 16) { R(0, y, W, 1, "#c9a55a"); for (let x = 0; x < W; x += 16) { R(x + 2, y + 3, 12, 11, "#3e8f5a"); R(x + 6, y + 3, 4, 2, "#2c6a42"); R(x + 5, y + 4, 1, 3, "#c9a55a"); R(x + 10, y + 4, 1, 3, "#c9a55a"); R(x + 7, y + 2, 2, 1, "#c9a55a"); } } },
    terrazzo(W, H) { R(0, 0, W, H, "#d8d4c8"); speck(0, 0, W, H, W * H / 10, ["#c8403a", "#3a78b8", "#3a3d42", "#e6b43c", "#f4f4f0"], 31); for (let y = 0; y < H; y += 32) R(0, y, W, 1, "#b8b4a8"); },
  };

  // ------------------------------------------------------------------ the rooms
  // items: [kind, x, y, options]; options: v (a variant), verb, say (lines), shop (a market tab), run
  const P_ = (o, x, y, name, lines, when = "day", kid = false) => ({o, x, y, name, lines, when, kid});
  const ROOMS = {
    elder: {title: t("Ama Faogöli's omo hada"), w: 16, h: 8, wall: "carved", floor: "darkplanks", items: [
      ["carving", 1, -1], ["window", 4, -1, {v: 1, say: t("Through the carved window: the whole square, and the Löwatö. An omo hada watches its village.")}], ["carving", 7, -1], ["window", 10, -1, {v: 1}], ["carving", 13, -1],
      ["gong", 0, 0, {say: t("The old gong. It calls the village to a feast, a meeting, or a wedding.")}], ["bench", 2, 0], ["cupboard", 14, 0, {v: 1, say: t("Woven baskets and folded cloth for feasts.")}],
      ["rug_red", 6, 2], ["table_long", 6, 2, {v: 5, verb: t("Look at the guest tray"), say: t("Two cups, water and coffee: the Folowi. Water for the road behind you, coffee for the talk ahead.")}],
      ["mat", 12, 2], ["jar", 0, 6], ["sirih", 3, 3], ["plant", 15, 6, {v: 2}], ["shelf", 11, 0, {v: 3, verb: t("Look at the old records"), say: t("Ledgers of every Sowahau: who hosted, who sang, who still owes a verse. Ama Faogöli knows every page.")}]],
      spots: {faogoli: [8, 5]}, extras: [P_("walker_d", 13, 5, "Ina Faogöli", [t("Sit, sit! You're too thin. Have you eaten?"), t("My husband talks about your PLC as if it were a buffalo. A good buffalo."), t("The house was built without one nail. Pegs and joints. It has stood through every earthquake.")], "always")]},
    cottage: {title: t("The Yasokhi cottage"), w: 12, h: 7, wall: "plaster", floor: "planks", items: [
      ["window", 1, -1, {v: 0}], ["shelfwall", 4, -1], ["kite", 7, -1, {say: t("Rozi's spare kite. The good one is always up in the sky.")}], ["calendar", 8, -1], ["window", 9, -1, {v: 2}],
      ["stove", 0, 0, {verb: t("Smell the cooking"), say: [t("Fish curry with daun ubi. Ina Yasokhi waves the spoon at me: wait for dinner."), t("Rice on one fire, sambal on the other. My stomach growls.")]}], ["jar", 2, 0], ["cupboard", 5, 0],
      ["bed2", 9, 0, {v: 3}], ["rug_red", 3, 2], ["table", 4, 3, {v: 1}], ["stool", 3, 3], ["stool", 6, 3], ["stool", 3, 4], ["stool", 6, 4], ["radio", 8, 5], ["cat", 10, 5, {v: 0}], ["mat", 0, 3, {v: 1}]],
      spots: {yasokhi: [7, 3], ina_yasokhi: [1, 1], rozi: [9, 4], lina: [10, 3]}},
    dodo: {title: t("Ama Dodo's house"), w: 10, h: 6, wall: "blue", floor: "concrete", items: [
      ["net", 0, -1, {say: t("A spare net, mended so many times it's more knot than net.")}], ["window", 3, -1, {v: 1, say: t("The harbour. Ama Dodo can tell the weather by the colour of the water.")}], ["fish", 6, -1, {say: t("\"A 40-kilo tuna,\" says Ama Dodo. It looks about eight. I don't argue.")}], ["clock", 8, -1],
      ["icebox", 0, 0, {verb: t("Peek in the cool box"), say: t("Ice, and this morning's catch: snapper, a few squid.")}], ["rods", 2, 0], ["radio", 6, 0], ["netbed", 8, 0, {v: 1}],
      ["table", 3, 2, {v: 1}], ["chair", 2, 2], ["chair", 5, 2], ["jar", 0, 4], ["basket", 0, 2, {v: "fish"}]],
      spots: {dodo: [5, 4], dodo_kid: [7, 4]}, extras: [P_("walker_b", 1, 3, "Ina Dodo", [t("He says the fish were biting. The fish say otherwise."), t("Take some dried fish home! No? Next time, then.")], "always")]},
    ranch: {title: t("The Zebua house"), w: 12, h: 7, wall: "wood", floor: "tiles", items: [
      ["window", 1, -1, {v: 3, say: t("The pasture, and the cows lined up at the fence like they're waiting for a bus.")}], ["picture_farm", 4, -1, {v: 1}], ["clock", 5, -1], ["window", 8, -1, {v: 3}], ["calendar", 11, -1],
      ["fridge", 0, 0, {verb: t("Look in the fridge"), say: t("Bottles of fresh milk, and a cake with a note: FOR SUNDAY. DO NOT.")}], ["tv", 3, 0], ["cupboard", 6, 0, {v: 2}], ["bed2", 9, 0, {v: 2}],
      ["milkcan", 0, 2], ["milkcan", 0, 3], ["rug_blue", 3, 2], ["table", 4, 3, {v: 2}], ["chair", 3, 3], ["chair", 6, 3], ["sofa", 1, 5, {v: 2}], ["plant", 11, 5]],
      spots: {zebua: [7, 5], ita: [2, 3]}},
    sari: {title: t("Bu Sari's house"), w: 10, h: 6, wall: "bamboo", floor: "bamboo", items: [
      ["nyiru", 0, -1, {say: t("A nyiru: a woven tray for winnowing rice. Toss, catch, and the wind takes the chaff.")}], ["window", 2, -1, {v: 0, say: t("Paddies to the horizon. Bu Sari's ducks in a row, literally.")}], ["picture_farm", 5, -1, {v: 2}], ["window", 6, -1, {v: 2}], ["calendar", 9, -1],
      ["sacks", 0, 0], ["sacks", 1, 0], ["cupboard", 3, 0, {v: 2}], ["mat", 8, 0], ["table", 4, 3, {v: 2}], ["radio", 8, 4], ["jar", 0, 4], ["basket", 1, 4, {v: "rice"}], ["plant", 9, 5, {v: 1}]],
      spots: {sari: [6, 3]}},
    hut: {title: t("Pak Darto's hut"), w: 8, h: 5, wall: "bamboo", floor: "earth", items: [
      ["window", 1, -1, {v: 1, say: t("The grove and the hives. Bees zip past the window like little delivery bikes.")}], ["shelfwall", 4, -1, {v: 1}], ["nyiru", 7, -1],
      ["honey", 0, 0, {verb: t("Look at the honey"), say: t("Jars of honey, dark as tea. Mango-blossom honey is his pride.")}], ["frames", 3, 0, {verb: t("Look at the hive frames"), say: t("Comb frames waiting to be spun. Each cell is a perfect hexagon. Engineers, the lot of them.")}],
      ["mat", 6, 0, {v: 1}], ["stove", 0, 3], ["stool", 5, 3], ["jar", 2, 4]],
      spots: {darto: [4, 2]}},
    jeremy: {title: t("Pak Jeremi's stone house"), w: 12, h: 7, wall: "stone", floor: "planks", items: [
      ["window", 1, -1, {v: 1}], ["picture_farm", 4, -1, {v: 1, say: t("A tractor, painted lovingly. Same tractor as outside. Bigger, somehow.")}], ["clock", 6, -1], ["window", 8, -1, {v: 1}], ["shelfwall", 10, -1],
      ["shelf", 0, 0, {v: 5, say: [t("\"Soil and Its Secrets\". \"Tractors of the World\". \"Tractors of the World, Volume 2\"."), t("A seed catalogue from his home country, read to rags.")]}],
      ["fireplace", 5, 0, {say: t("A fireplace. On Hulayo. He says it reminds him of home. It has never been lit.")}], ["bed", 10, 0, {v: 1}],
      ["rug_red", 4, 2], ["armchair", 4, 2, {v: 0}], ["armchair", 7, 2, {v: 0}], ["table", 5, 3, {v: 2}], ["palm", 0, 5], ["radio", 9, 5], ["crates", 0, 3, {v: "potato"}]],
      spots: {jeremy: [8, 4]}},
    toko: {title: "Toko Hendra", w: 12, h: 6, wall: "plaster", floor: "tiles", items: [
      ["sign", 0, -1, {v: "TOKO"}], ["clock", 3, -1], ["poster", 4, -1, {v: 1, say: t("SALE! Everything 10% off. The date on it is from three years ago.")}], ["window", 6, -1, {v: 0}], ["mirror", 9, -1, {verb: t("Try clothes in the mirror"), shop: "style"}], ["calendar", 11, -1],
      ["goods", 0, 0, {v: "snacks", verb: t("Look at the snacks"), say: t("Kerupuk, instant noodles, kacang. Koh Hendra knows the price of every one, and of everything in Medan.")}],
      ["goods", 2, 0, {v: "soap", verb: t("Look at the shelves"), say: t("Soap, matches, batteries, mosquito coils, and one very dusty umbrella.")}],
      ["fridge", 4, 0, {verb: t("Have a cold drink"), run: () => { toast(t("A cold teh botol. Koh Hendra waves the money away: 'Next time!'")); Farmer.heart(); }}],
      ["rack", 9, 0, {verb: t("Browse the clothes"), shop: "style"}], ["rack", 9, 2, {v: 1, verb: t("Browse the clothes"), shop: "style"}],
      ["counter", 1, 3, {verb: t("Talk at the counter"), run: () => S.farm.today.merchant ? openPop("merchant") : Farmer.talk("hendra")}], ["sacks", 0, 5, {v: 1}], ["crates", 3, 5, {v: "onion"}], ["fan", 11, 4]],
      spots: {hendra: [2, 2]}, extras: [P_("walker_a", 2, 2, t("Budi, at the till"), [t("Koh Hendra's at the front. I mind the till."), t("We have everything. If we don't, he can get it by Thursday.")], "work")]},
    bengkel: {title: "Bengkel Yuni", w: 12, h: 6, wall: "zinc", floor: "concrete", items: [
      ["toolwall", 0, -1, {say: t("Every spanner traced in marker, so you know which one went missing. Very PLC.")}], ["fusebox", 4, -1, {verb: t("Check the fuse board"), tool: "meter", pose: "use", ms: 600, say: t("Breakers all in, the RCD tests fine. Yuni keeps the village supply in good shape.")}],
      ["window", 6, -1, {v: 1}], ["calendar", 9, -1], ["sign", 10, -1, {v: "BENGKEL"}],
      ["workbench", 0, 0, {verb: t("Look at the workbench"), shop: "tools"}], ["motorbike", 4, 2, {say: t("A motorbike with its carburettor in a tray beside it. Patient, like a cat at the vet.")}],
      ["goods", 6, 0, {v: "oil", verb: t("Look at parts and oil"), shop: "tools"}], ["tires", 9, 0], ["tires", 10, 0], ["drum", 11, 0], ["crates", 0, 4, {v: "parts"}], ["hosereel", 11, 4, {verb: t("Look at the air line"), say: t("Air line for tyres. Yuni pumps up the kids' footballs for free.")}]],
      spots: {yuni: [3, 3]}, extras: [P_("walker_c", 6, 3, t("Ucok, the apprentice"), [t("Kak Yuni says I'm not allowed to touch the welder yet. Soon."), t("Tools and parts are on the bench. Pick what you need!")], "work")]},
    market: {title: "Pasar Molaö", w: 16, h: 8, wall: "wood", floor: "concrete", items: [
      ["sign", 0, -1, {v: "PASAR"}], ["window", 3, -1, {v: 1}], ["clock", 8, -1], ["window", 11, -1, {v: 1}], ["sign", 14, -1, {v: "MOLAO"}],
      ["stall", 0, 1, {v: "veg", verb: t("Sell your harvest"), shop: "sell"}], ["stall", 4, 1, {v: "fruit", verb: t("Look at the fruit"), say: [t("Rambutan, salak, and mangoes so ripe the flies queue up."), t("Bananas: six kinds, and the seller has an opinion on every one.")]}],
      ["stall", 9, 1, {v: "fish", verb: t("Sell fish and produce"), shop: "sell"}], ["stall", 13, 1, {v: "spice", verb: t("Look at the spices"), say: t("Turmeric, galangal, chillies, candlenuts. The air makes my eyes water.")}],
      ["stall", 1, 5, {v: "cloth", verb: t("Look at the cloth"), say: t("Sarongs and batik. 'For your wedding!' says the seller. Whose wedding?")}], ["stall", 12, 5, {v: "tea", verb: t("Teas, lamps and boosts"), shop: "boosts"}],
      ["scale", 7, 3, {verb: t("Weigh yourself"), run: () => { toast(t("The market scale says {kg} kg. Rice is working.", {kg: I18N.num(58 + Math.round(hash(S.farm.calendar.day) * 6))})); }}], ["sacks", 15, 3], ["crates", 4, 4, {v: "mango"}], ["basket", 5, 4, {v: "chili"}], ["basket", 10, 4, {v: "egg"}]],
      extras: [P_("walker_a", 1, 0, t("The vegetable seller"), [t("Fresh from the hills this morning! Selling? I'll give you a fair price."), t("Kangkung moves fast. Long beans too.")], "market"),
        P_("walker_c", 5, 0, t("The fruit seller"), [t("Try one! No? Your loss."), t("Durian next month. You'll smell it before you see it.")], "market"),
        P_("walker_b", 10, 0, t("Ina Dodo, at the fish stall"), [t("Dodo's catch, sold by me, because he'd give it all away."), t("Catfish from your pond sells well here.")], "market"),
        P_("walker_d", 14, 0, t("The spice seller"), [t("A little turmeric in everything. Everything!"), t("Candlenuts for the sambal. Not for eating raw, trust me.")], "market"),
        P_("walker_b", 15, 6, t("The jamu seller"), [t("Teas and tonics for your plants and you. Lamps too."), t("Ginger tea for the farmer, a boost for the beds.")], "market")]},
    barn: {title: t("The Zebua barn"), w: 14, h: 7, wall: "barn", floor: "earth", items: [
      ["window", 1, -1, {v: 1}], ["toolwall", 5, -1], ["window", 10, -1, {v: 1}],
      ["cowstall", 0, 0, {v: 0}], ["cowstall", 3, 0, {v: 1}], ["cowstall", 6, 0, {v: 2}], ["hay", 10, 0], ["hay", 11, 0], ["hay", 10, 1],
      ["feed", 13, 0, {verb: t("Buy feed and timber"), shop: "ranch"}], ["feed", 13, 1, {verb: t("Buy feed and timber"), shop: "ranch"}],
      ["milkcan", 0, 4], ["milkcan", 1, 4], ["trough", 9, 3], ["basket", 3, 5, {v: "egg"}], ["cat", 12, 5, {v: 2}]],
      extras: [P_("walker_c", 4, 3, t("Pak Zebua's nephew"), [t("Milking's at five. The cows are more punctual than me."), t("Feed and medicine are by the door. Tell Pak Zebua what you take.")], "day")]},
    shop: {title: t("Pak Jeremi's farm shop"), w: 8, h: 5, wall: "wood", floor: "planks", items: [
      ["sign", 0, -1, {v: t("SEEDS")}], ["window", 3, -1, {v: 1}], ["poster", 6, -1, {v: 1, say: t("BIG TRACTOR, BIG HARVEST. He designed it himself.")}],
      ["goods", 0, 0, {v: "seeds", verb: t("Look at the seed packets"), say: t("Seeds from three continents, sorted by how much he likes them.")}], ["goods", 5, 0, {v: "tools", verb: t("Look at the tools"), say: t("Hoes, sickles and a spare tractor seat. Just in case.")}], ["sacks", 7, 0],
      ["counter", 2, 2, {verb: t("Ring the bell"), run: () => { tone({f: 1800, type: "triangle", dur: 0.5, vol: 0.06}); guide(t("Ding! A shout from the field: \"Coming! Unless it's about the tractor. Then I'm already there.\""), "laugh"); }}],
      ["crates", 0, 3, {v: "potato"}], ["crates", 7, 3, {v: "carrot"}]]},
    jgreen: {title: t("Pak Jeremi's greenhouse"), w: 14, h: 7, wall: "glass", floor: "earth", items: [
      ["timer", 2, -1, {verb: t("Look at the controller"), say: t("His 'controller': a kitchen timer taped to a valve. It ticks. Sometimes it waters. I keep my PLC to myself.")}], ["sign", 10, -1, {v: t("TOMATO")}],
      ["croprow", 0, 1, {v: "tomato"}], ["croprow", 0, 3, {v: "chili"}], ["croprow", 0, 5, {v: "eggplant"}], ["croprow", 9, 1, {v: "cucumber"}], ["croprow", 9, 3, {v: "paprika"}], ["croprow", 9, 5, {v: "lettuce"}],
      ["hosereel", 6, 0], ["sacks", 7, 0, {v: 1, say: t("Compost: his own, and very proud of it. It smells like it too.")}]]},
    lumbung: {title: t("Bu Sari's rice barn"), w: 8, h: 6, wall: "bamboo", floor: "earth", items: [
      ["nyiru", 1, -1], ["nyiru", 3, -1], ["window", 5, -1, {v: 1}],
      ["sacks", 0, 0], ["sacks", 1, 0], ["sacks", 2, 0], ["thresher", 5, 0, {verb: t("Work the thresher"), pose: "use", ms: 900, run: () => { hiss({dur: 0.6, vol: 0.08, filter: ["bandpass", 900]}); toast(t("Whirr: rice grains rattle into the drum.")); }}],
      ["lesung", 0, 3, {verb: t("Pound some rice"), pose: "use", ms: 1000, run: () => { for (let k = 0; k < 3; k++) tone({f: 90, f2: 50, dur: 0.12, vol: 0.14, at: k * 0.3}); toast(t("Thok, thok, thok. Husks off, rice white.")); }}],
      ["scale", 6, 3], ["basket", 7, 5, {v: "rice"}], ["hay", 7, 2]]},
    church: {title: "Gereja Molaö", w: 14, h: 9, wall: "white", floor: "whitetiles", items: [
      ["stained", 1, -1], ["cross", 6, -1, {say: t("A plain wooden cross. Most of Molaö is Christian; on Sunday the whole road empties toward this door.")}], ["stained", 11, -1],
      ["palm", 0, 0], ["plant", 5, 0, {v: 2}], ["altar", 6, 0, {say: t("White cloth, candles, and flowers from somebody's garden every week.")}], ["plant", 8, 0, {v: 2}], ["organ", 10, 0], ["palm", 13, 0],
      ["pulpit", 4, 1], ["pew", 1, 3], ["pew", 10, 3], ["pew", 1, 5], ["pew", 10, 5], ["pew", 1, 7], ["pew", 10, 7]],
      extras: [P_("walker_c", 9, 2, t("The caretaker"), [t("Choir practice is Thursday. You have a singing face."), t("On Sunday every pew is full, and the singing carries to the harbour.")], "day"),
        P_("walker_a", 2, 4, t("A neighbour"), [t("Shh, I'm resting my eyes.")], "sunday"), P_("walker_d", 11, 6, t("A neighbour"), [t("Good morning! Sit anywhere.")], "sunday"), P_("walker_b", 12, 4, t("A neighbour"), [t("Lovely singing today.")], "sunday")]},
    school: {title: t("SD Molaö, the primary school"), w: 14, h: 8, wall: "school", floor: "tiles", items: [
      ["window", 1, -1, {v: 1, say: t("The football pitch. Twenty kids, one ball, no rules I can follow.")}], ["flag", 4, -1], ["blackboard", 5, -1, {say: t("2+2=4, and BUNGA, flower. Somebody drew a kite in the corner.")}], ["clock", 9, -1], ["mapposter", 11, -1, {say: t("A map of Hulayo. Somebody added our farm with a sticker. It's a cow.")}],
      ["shelf", 0, 0, {v: 2, verb: t("Look at the books"), say: t("Exercise books, an atlas, and a pile of drawings of the bus.")}], ["tdesk", 6, 1], ["globe", 9, 1, {verb: t("Spin the globe"), run: () => toast(t("Spin! It stops on the Indian Ocean. Of course."))}], ["plant", 13, 0],
      ["sdesk", 2, 3], ["sdesk", 4, 3], ["sdesk", 9, 3], ["sdesk", 11, 3, {v: 1}], ["sdesk", 2, 5, {v: 1}], ["sdesk", 4, 5], ["sdesk", 9, 5], ["sdesk", 11, 5, {v: 1}]],
      extras: [P_("walker_a", 2, 4, t("A pupil"), [t("Is it true your greenhouse talks?")], "school", true), P_("walker_b", 4, 4, t("A pupil"), [t("I'm going to be a farmer. Or a bus driver.")], "school", true),
        P_("walker_c", 9, 4, t("A pupil"), [t("Shh, she's looking!")], "school", true), P_("walker_d", 11, 6, t("A pupil"), [t("Rozi's kite is the best kite.")], "school", true)]},
    warung: {title: "Warung Kopi", w: 10, h: 6, wall: "wood", floor: "concrete", items: [
      ["sign", 0, -1, {v: "KOPI"}], ["shelfwall", 3, -1], ["window", 6, -1, {v: 2}], ["calendar", 9, -1],
      ["kettle", 1, 0, {verb: t("Order a kopi"), run: () => { hiss({dur: 0.5, vol: 0.05, filter: ["bandpass", 2400]}); toast(t("Kopi tubruk, thick and sweet. The first cup's on the house for the PLC farmer.")); Farmer.heart(); }}],
      ["goods", 4, 0, {v: "snacks", verb: t("Look at the snacks"), say: t("Gorengan: fried banana, tempe, tahu. Still warm.")}], ["fridge", 6, 0], ["tv", 8, 0, {say: t("Football on the TV. Everybody is a coach.")}],
      ["counter", 1, 2, {verb: t("Order a kopi"), run: () => { toast(t("Kopi tubruk, thick and sweet. Ahh.")); Farmer.heart(); }}],
      ["table", 6, 3, {v: 2}], ["stool", 8, 3], ["stool", 8, 4], ["table", 1, 4, {v: 2}], ["stool", 0, 4], ["stool", 3, 4]],
      extras: [P_("walker_b", 2, 1, t("Ibu warung"), [t("Kopi? Teh? Both?"), t("The men here argue about football. The women run the village.")], "always"),
        P_("walker_a", 9, 3, t("A regular"), [t("Your bus is late? The bus is always late. That's how you know it's the bus.")], "day"),
        P_("walker_c", 3, 5, t("A regular"), [t("They say you grow vegetables with a computer. Can it pick the winner tonight?")], "day")]},
    mosque: {title: "Masjid Talewu", w: 14, h: 8, wall: "mosque", floor: "sajadah", hello: t("Shoes off at the door, like everyone else's."), items: [
      ["window", 1, -1, {v: 1, say: t("The harbour, and the boats coming in. The call to prayer carries right out over the water.")}], ["geometric", 4, -1], ["mihrab", 6, -1, {say: t("The mihrab, the niche in the wall that shows which way to face for prayer.")}],
      ["geometric", 8, -1], ["jadwal", 10, -1, {say: t("Today's prayer times, chalked up neatly. Fajr before dawn, Isha after dark; the fishermen plan their day by them.")}], ["window", 12, -1, {v: 1}],
      ["bedug", 0, 0, {say: t("The bedug, a big drum stretched with buffalo hide. It's beaten before the call to prayer, and all night at the end of Ramadan.")}],
      ["minbar", 9, 0, {say: t("The minbar, the stepped pulpit for the Friday sermon.")}], ["shelf", 12, 0, {v: 4, verb: t("Look at the shelf"), say: t("Copies of the Qur'an on wooden stands, and a stack of prayer caps for whoever forgot theirs.")}],
      ["fan", 3, 0], ["fan", 11, 4], ["plant", 13, 5, {v: 1}], ["plant", 0, 5, {v: 1}]],
      extras: [P_("walker_a", 3, 4, t("A fisherman"), [t("Resting before the night catch. Shh, the fish might hear.")], "day"),
        P_("walker_c", 2, 3, t("A neighbour"), [t("Jumat mubarak!")], "friday"), P_("walker_a", 5, 3, t("A neighbour"), [t("Good to see you here.")], "friday"), P_("walker_d", 11, 3, t("A neighbour"), [t("The sermon was about patience. My wife says I should listen twice.")], "friday")]},
    clinic: {title: t("Puskesmas Molaö, the clinic"), w: 12, h: 6, wall: "white", floor: "terrazzo", items: [
      ["window", 1, -1, {v: 1}], ["poster", 4, -1, {v: 2, say: t("WASH YOUR HANDS. Drink clean water. Sleep under a net.")}], ["clock", 6, -1], ["sign3", 9, -1, {v: "PUSKESMAS"}],
      ["clinicbed", 0, 0], ["clinicbed", 2, 0], ["cabinet", 4, 0, {say: t("Bandages, ORS sachets, antimalarials. Everything labelled, everything in date.")}], ["tdesk", 7, 1], ["chair", 7, 2], ["scale", 10, 0, {verb: t("Weigh yourself"), run: () => toast(t("The nurse writes it down. 'Eat more vegetables.' I grow vegetables!"))}],
      ["bench", 8, 4], ["bench", 0, 4], ["plant", 11, 5]],
      extras: [P_("walker_a", 11, 4, t("Someone waiting"), [t("Just a check-up. The nurse has a scale that doesn't lie.")], "day")]},
  };
  // the everyday things that make a room lived in: water, gas, shoes, the broom in the corner, the kids' things
  const MORE = {
    elder: [["vitrine", 8, 0], ["birdcage", 5, 0], ["lamp", 13, 0], ["bench", 6, 5], ["fan", 1, 6], ["basket", 4, 6, {v: "mango"}], ["stool", 5, 3], ["stool", 9, 3]].map(i => i[0] === "bench" ? ["bench", 2, 5] : i),
    cottage: [["caping", 0, -1], ["picture_sea", 6, -1], ["lpg", 3, 0], ["galon", 4, 0], ["sewing", 7, 0], ["toys", 11, 4], ["bag", 11, 3, {v: 1}], ["bag", 10, 4, {v: 0}], ["broom", 11, 6], ["bucket", 0, 6]],
    dodo: [["caping", 5, -1], ["calendar", 9, -1], ["galon", 7, 0], ["stove", 3, 0], ["lpg", 5, 0], ["bucket", 9, 5], ["toys", 8, 4], ["laundry", 0, 5]],
    ranch: [["photos", 6, -1], ["caping", 10, -1], ["galon", 1, 0], ["lamp", 8, 0], ["shoerack", 9, 6], ["bucket", 0, 6], ["birdcage", 11, 3]],
    sari: [["caping", 4, -1], ["clock", 8, -1], ["stove", 5, 0], ["lpg", 7, 0], ["bucket", 2, 5], ["broom", 9, 3], ["laundry", 7, 5]],
    hut: [["caping", 6, -1], ["bucket", 7, 4], ["lpg", 2, 3], ["broom", 0, 2]],
    jeremy: [["picture_sea", 7, -1], ["kettle", 2, 0], ["lamp", 8, 0], ["guitar", 9, 0], ["cat", 3, 5, {v: 1}], ["bucket", 11, 6], ["shoerack", 8, 6]],
    toko: [["goods", 5, 0, {v: "drinks"}], ["goods", 7, 0, {v: "tools"}], ["lpg", 11, 0], ["crates", 11, 2, {v: "egg"}], ["bucket", 8, 4], ["broom", 10, 5], ["icebox", 6, 2]],
    bengkel: [["motorbike", 8, 3], ["drum", 11, 1, {v: 1}], ["tires", 10, 1], ["bucket", 3, 0], ["stool", 2, 2]],
    market: [["bunting", 5, -1], ["crates", 10, 3, {v: "onion"}], ["sacks", 0, 4], ["basket", 14, 4, {v: "fish"}], ["icebox", 5, 6], ["bucket", 13, 4]],
    barn: [["caping", 4, -1], ["calendar", 13, -1], ["bucket", 2, 4], ["broom", 13, 3], ["hay", 11, 1]],
    shop: [["bucket", 6, 3], ["broom", 0, 2], ["calendar", 5, -1]],
    jgreen: [["bucket", 8, 0], ["caping", 7, -1]],
    lumbung: [["broom", 7, 0], ["basket", 2, 5, {v: "rice"}]],
    school: [["bag", 3, 3, {v: 0}], ["bag", 8, 3, {v: 2}], ["bag", 3, 5, {v: 1}], ["broom", 13, 7], ["bucket", 12, 7], ["calendar", 13, -1]],
    warung: [["lpg", 3, 0], ["birdcage", 9, 2], ["cat", 0, 2, {v: 2}], ["galon", 9, 4]],
    clinic: [["galon", 11, 0], ["cabinet", 5, 0], ["photos", 7, -1]],
    church: [["flag", 13, -1]],
  };
  for (const [k, more] of Object.entries(MORE)) ROOMS[k].items.push(...more);
  for (const k of ["elder", "cottage", "ranch", "jeremy", "toko", "warung", "clinic", "school", "market", "mosque", "church"]) ROOMS[k].cfan = true;
  for (const [k, r] of Object.entries(ROOMS)) IN_TITLE[k] = r.title;

  // the other houses in the village: one of three layouts, chosen by the house, with the family that lives there
  const GENERIC = ["lotu1", "lotu2", "lotu3", "lotu4", "lotu5", "lahewa1", "lahewa2", "lahewa3", "lahewa4", "lahewa5", "tuhe1", "tuhe2", "tuhe3", "tuhe4"];
  const FAMILY = ["Gulö", "Harefa", "Laia", "Zalukhu", "Telaumbanua", "Hia", "Bu'ulölö"];                // family names: they stay as they are
  function generic(k) {
    const n = GENERIC.indexOf(k), lay = n % 3, fam = FAMILY[n % FAMILY.length], walls = ["plaster", "blue", "flowers", "wood", "bamboo"], floors = ["tiles", "planks", "concrete", "bamboo"];
    const items = [
      [["window", 1, -1, {v: n % 4}], ["picture_sea", 4, -1], ["clock", 5, -1], ["window", 7, -1, {v: n % 4}], ["calendar", 9, -1],
       ["cupboard", 0, 0], ["tv", 3, 0], [n % 2 ? "netbed" : "bed", 8, 0, {v: n}], ["rug_red", 2, 2], ["table", 3, 3, {v: 2}], ["chair", 2, 3], ["chair", 5, 3], ["plant", 0, 5, {v: n}], ["jar", 9, 5],
       ["caping", 0, -1], ["galon", 2, 0], ["vitrine", 5, 0], ["birdcage", 7, 0], ["broom", 9, 3], ["shoerack", 6, 5]],
      [["window", 0, -1, {v: n % 4}], ["shelfwall", 3, -1], ["window", 6, -1, {v: n % 4}], ["mirror", 9, -1],
       ["stove", 0, 0], ["jar", 2, 0], ["mat", 8, 0, {v: n % 2}], ["table", 4, 2, {v: 1}], ["stool", 3, 2], ["stool", 6, 2], ["radio", 0, 4], ["cat", 9, 5, {v: n % 3}], ["basket", 1, 5, {v: "mango"}],
       ["caping", 2, -1], ["lpg", 3, 0], ["galon", 4, 0], ["sewing", 6, 0], ["laundry", 8, 3], ["bucket", 2, 5], ["toys", 7, 4]],
      [["window", 1, -1, {v: n % 4}], ["picture_farm", 4, -1], ["window", 6, -1, {v: n % 4}], ["clock", 9, -1],
       ["sofa", 0, 0, {v: n}], ["fan", 3, 0], ["shelf", 4, 0, {v: n}], ["bed", 8, 0, {v: n + 1}], ["rug_blue", 1, 2], ["table", 2, 3, {v: 3}], ["palm", 0, 5], ["guitar", 9, 5],
       ["caping", 0, -1], ["calendar", 5, -1], ["birdcage", 6, 0], ["galon", 7, 0], ["shoerack", 6, 5], ["toys", 5, 3], ["bag", 9, 3, {v: n}]],
    ][lay];
    const [ax, ay] = [[6, 4], [6, 4], [7, 4]][lay], [bx, by] = [[4, 2], [3, 4], [4, 2]][lay];
    const who = t("Someone from the {family} family", {family: fam});
    const ex = [P_(["walker_a", "walker_b", "walker_c", "walker_d"][n % 4], ax, ay, who,
                   [t("Come in, come in! Coffee? It's already made."), t("So you're the one with the talking greenhouse!"), t("Sit down, you've walked a long way. Everyone walks a long way here.")], "home"),
                P_(["walker_d", "walker_c", "walker_a", "walker_b"][n % 4], bx, by, who, [t("My son wants to study engineering now. Because of you."), t("Take a mango for the road.")], "night")];
    return {title: t("The house of the {family} family", {family: fam}), cfan: lay === 2, w: 10, h: 6, wall: walls[n % walls.length], floor: floors[n % floors.length], items, extras: ex};
  }
  const HOME_OF = {mawar: "lotu2", ernita: "lotu4"};                                  // Mawar keeps her stall at the market but lives in the yellow house

  // ------------------------------------------------------------------ the room you're in, built from the plan
  let cur = null, curKey = "", stat = null, statKey = "";
  function homeRoom() {
    const h = S.farm.home, [w, hh] = h.size;
    return {title: t("Your farmhouse"), mine: true, w, h: hh, wall: h.wall, floor: h.floor, items: h.items.map(([k, x, y], i) => [k, x, y, {i}])};
  }
  function room() {
    const k = rid(), key = k === "home" ? "home" + JSON.stringify(S.farm.home) : k;
    if (cur && key === curKey) return cur;
    const def = k === "home" ? homeRoom() : ROOMS[k] || (GENERIC.includes(k) ? generic(k) : null);
    if (!def) return null;
    curKey = key;
    cur = {...def, id: k, W: def.w * T, H: WH + def.h * T,
           list: def.items.map(([kind, x, y, o = {}], idx) => { const [fw, fh, layer, up = 0, seat = 0] = sizeOf(kind); return {kind, x, y, o, idx, fw, fh, layer, up, seat}; })};
    return cur;
  }
  function sizeOf(kind) { const f = furn(kind), k = K[kind] || [1, 1, "floor", 8]; return f ? [f.w, f.h, f.layer, k[3], k[4]] : k; }
  const footRect = it => it.layer === "wall" ? [it.x * T, WH - 6, it.fw * T, 6] : [it.x * T, WH + it.y * T, it.fw * T, it.fh * T];

  // sprites: each piece painted once and outlined like the rest of the game
  const SPR = {};
  function sprite(kind, v, stage) {
    const key = `${kind}|${v}|${stage}`;
    if (SPR[key]) return SPR[key];
    const [fw, fh, layer, up = 0] = sizeOf(kind), w = fw * T, h = fh * T;
    const c = canvas2(w + 10, (layer === "wall" ? WH : h + up) + 10);
    const words = textLater = [];
    try { paintOn(c, () => { g.translate(5, (layer === "wall" ? 0 : up) + 5); (ART[kind] || ART.chest)(w, h, v == null ? 0 : v, stage); }); } finally { textLater = null; }
    gelasPass(c);
    paintOn(c, () => { g.setTransform(1, 0, 0, 1, 0, 0); for (const [s, x, y, col, size] of words) text(s, x, y, col, size); });   // the words already carry the shift
    return SPR[key] = c;
  }
  const stageOf = it => it.kind === "croprow" ? (S.farm.calendar.season_day + it.idx * 2) % 7 > 5 ? 5 : (S.farm.calendar.season_day + it.idx * 2) % 7 : null;
  function icon(kind, v) { return sprite(kind, v, kind === "croprow" ? 4 : null).toDataURL(); }

  // ------------------------------------------------------------------ the still parts: walls, floor, rugs, what hangs on the wall
  function still(r) {
    const key = r.id + "|" + r.wall + r.floor + r.w + "x" + r.h + JSON.stringify(r.list.map(it => [it.kind, it.x, it.y, it.o.v, dec.pick && dec.pick.i === it.o.i]));
    if (stat && key === statKey) return stat;
    statKey = key;
    stat = canvas2(r.W + 2 * M, r.H + 2 * M + 10);
    paintOn(stat, () => {
      g.translate(M, M);
      R(-M, -M, r.W + 2 * M, r.H + 2 * M + 10, "#0b0d18");
      (WALL[r.wall] || WALL.plaster)(r.W);
      R(0, 0, r.W, 5, "#4a2e18"); R(0, 5, r.W, 1, "#2a1a10"); for (let x = 8; x < r.W; x += 32) R(x, 0, 3, 6, "#3a2418");    // the roof beam
      R(0, WH - 4, r.W, 4, "#6b4a2e"); R(0, WH - 4, r.W, 1, "#8a6a42");                                                          // the skirting
      g.save(); g.translate(0, WH); (FLOOR[r.floor] || FLOOR.planks)(r.W, r.h * T); g.restore();
      g.globalAlpha = 0.22; R(0, WH, r.W, 4, "#000000"); g.globalAlpha = 0.12; R(0, WH + 4, r.W, 3, "#000000");                 // the wall's shadow on the floor
      R(0, WH, 5, r.h * T, "#000000"); R(r.W - 5, WH, 5, r.h * T, "#000000"); R(0, 6, r.W, 4, "#000000"); g.globalAlpha = 1;          // corners and the ceiling line
      decals(r);
      g.globalAlpha = 0.2;                                                                                                      // a soft shadow under every piece
      for (const it of r.list) if (it.layer === "floor" && !(dec.pick && dec.pick.i === it.o.i)) {
        const X = it.x * T, Y = WH + it.y * T, w = it.fw * T, h = it.fh * T;
        R(X + 2, Y + h - 3, w - 1, 3, "#000000"); R(X + w - 1, Y + 1, 2, h - 2, "#000000");
        if (it.y === 0 && it.up > 12) { g.globalAlpha = 0.1; R(X + 3, WH - Math.min(it.up, WH - 8) + 4, w - 2, Math.min(it.up, WH - 8) - 4, "#000000"); g.globalAlpha = 0.2; }   // on the wall behind
      }
      g.globalAlpha = 1;
      if (!["glass", "barn", "bamboo", "zinc"].includes(r.wall)) {                                                            // a light switch and a socket
        const sx = r.list.some(it => it.layer === "wall" && it.x === 0) ? r.W - 10 : 6;
        R(sx, 20, 4, 6, "#f4f4f0"); R(sx + 1, 22, 2, 2, "#c9c6b8"); R(sx + 1, 26, 1, WH - 30, "#9aa5af");
        const ox = r.W - 22; if (!r.list.some(it => it.layer === "floor" && it.y === 0 && it.x * T <= ox && (it.x + it.fw) * T > ox)) { R(ox, WH - 12, 5, 4, "#f4f4f0"); R(ox + 1, WH - 11, 1, 2, "#3a3d42"); R(ox + 3, WH - 11, 1, 2, "#3a3d42"); }
      }
      for (const it of r.list) if (it.layer === "rug" && !(dec.pick && dec.pick.i === it.o.i)) g.drawImage(sprite(it.kind, it.o.v), it.x * T - 5, WH + it.y * T - 5);
      for (const it of r.list) if (it.layer === "wall" && !(dec.pick && dec.pick.i === it.o.i)) g.drawImage(sprite(it.kind, it.o.v), it.x * T - 5, -5);
      R(-7, -2, 7, r.H + 2, "#3a2a20"); R(-2, -2, 2, r.H + 2, "#5b4030"); R(r.W, -2, 7, r.H + 2, "#3a2a20"); R(r.W, -2, 2, r.H + 2, "#5b4030");     // side walls, seen from above
      const dx = r.W / 2 - T;
      R(-7, r.H, dx + 7, 8, "#3a2a20"); R(-7, r.H, dx + 7, 2, "#5b4030"); R(dx + 2 * T, r.H, r.W - dx - 2 * T + 7, 8, "#3a2a20"); R(dx + 2 * T, r.H, r.W - dx - 2 * T + 7, 2, "#5b4030");
      R(dx - 2, r.H - 2, 3, 10, "#5b3b26"); R(dx + 2 * T - 1, r.H - 2, 3, 10, "#5b3b26");                                        // the door frame
      R(dx + 4, r.H - 8, 2 * T - 8, 7, "#8a5a3a"); for (let x = dx + 5; x < dx + 2 * T - 4; x += 2) R(x, r.H - 7, 1, 5, "#a8753a");   // the doormat
      R(dx + 1, r.H, 2 * T - 2, 8, "#c9b48a");
    });
    return stat;
  }

  // the lived-in floor: wear by the door, slippers, straw, oil, puddles, chalk dust, depending on the room
  const KIND = {elder: "home", cottage: "home", dodo: "home", ranch: "home", sari: "home", hut: "home", jeremy: "home", home: "home", toko: "shop", warung: "shop",
                bengkel: "oil", market: "market", barn: "straw", lumbung: "straw", jgreen: "soil", school: "school", church: "clean", mosque: "clean", clinic: "clean", shop: "shop"};
  function decals(r) {
    const kind = KIND[r.id] || (r.mine ? "home" : "home"), W = r.W, H = r.h * T, dx = W / 2 - T, seed = r.id.length * 31 + r.id.charCodeAt(0);
    g.globalAlpha = 0.12; for (let k = 0; k < 14; k++) R(dx + 2 + hash(seed + k) * (2 * T - 4), WH + H - 8 - hash(seed + k * 3) * 30, 3, 1, "#000000"); g.globalAlpha = 1;   // worn by the door
    if (kind === "home" && !r.mine || r.mine) { R(dx - 10, WH + H - 8, 3, 5, "#c8403a"); R(dx - 6, WH + H - 7, 3, 5, "#c8403a"); R(dx - 10, WH + H - 7, 3, 1, "#f1ecd8"); R(dx - 6, WH + H - 6, 3, 1, "#f1ecd8"); }   // slippers
    const sp = (n, cs, w = 2, h = 1) => { for (let k = 0; k < n; k++) R(4 + hash(seed + k * 1.3) * (W - 8), WH + 6 + hash(seed + k * 2.9) * (H - 10), w, h, cs[k % cs.length]); };
    if (kind === "straw") sp(90, ["#e6c45a", "#c9a53a", "#f2dc7a"], 3, 1);
    if (kind === "soil") sp(60, ["#6b4a2e", "#a8853a", "#5aa84a"], 2, 1);
    if (kind === "oil") { g.globalAlpha = 0.5; for (let k = 0; k < 6; k++) disc(10 + hash(seed + k) * (W - 20), WH + 10 + hash(seed + k * 5) * (H - 20), 2 + hash(k) * 4, "#2a2d32"); g.globalAlpha = 1; sp(16, ["#9aa5af", "#c9a55a"], 1, 1); }
    if (kind === "market") { g.globalAlpha = 0.45; for (let k = 0; k < 5; k++) disc(150 + hash(seed + k) * 70, WH + 40 + hash(seed + k * 5) * 50, 3 + hash(k) * 3, "#6a8aa0"); g.globalAlpha = 1; sp(30, ["#5aa84a", "#7cc242", "#e0302a", "#c9a55a"], 2, 1); }
    if (kind === "school") { g.globalAlpha = 0.3; sp(30, ["#f4f4f0"], 1, 1); g.globalAlpha = 1; sp(4, ["#f4f4f0"], 4, 3); }
    if (kind === "shop") sp(8, ["#c9c6b8", "#e0574b"], 1, 1);
  }

  // ------------------------------------------------------------------ who is inside
  const IS = {};                                     // per person: where they are in the room and which way they face
  function sched(when) {
    const h = hour(), day = S.farm.calendar.day, sunday = day % 7 === 0;
    return when === "always" || (when === "day" && h >= 7 && h < 18) || (when === "night" && (h >= 18 || h < 7)) || (when === "home" && h >= 8 && h < 21)
      || (when === "work" && h >= 8 && h < 17) || (when === "market" && h >= 6 && h < 16) || (when === "school" && h >= 7 && h < 13 && !sunday) || (when === "sunday" && sunday && h >= 8 && h < 12) || (when === "friday" && day % 7 === 5 && h >= 11.5 && h < 13.5);
  }
  function holds(p) {                                // a villager who has gone indoors (night, or rain): which room they're in
    if (!S || p.o === "halawa" || !Village.HOME[p.id] || (S.farm.today.visitor === p.id && !night())) return null;
    if ((S.farm.story.away || []).includes(p.id)) return null;      // away from the coast (Pak Budi, home in Klaten)
    if (!(night() || S.weather.rain)) return null;
    return HOME_OF[p.id] || Village.HOME[p.id];
  }
  function people(r) {
    const out = [];
    if (window.Interior && window.Interior.bare) return out;      // stage.js paints the room empty, then its own actors
    for (const p of Village.people()) if (holds(p) === r.id) {
      const spot = (r.spots && r.spots[p.o]) || [Math.floor(r.w / 2) + (out.length % 3) - 1, Math.floor(r.h / 2) + Math.floor(out.length / 3)];
      out.push({key: p.o, o: p.o, id: p.id, kid: !!p.kid, tx: spot[0], ty: spot[1]});
    }
    for (const [i, e] of (r.extras || []).entries()) if (sched(e.when) && !out.some(q => q.tx === e.x && q.ty === e.y)) out.push({key: "x" + i, o: e.o, extra: e, kid: e.kid, tx: e.x, ty: e.y});
    for (const q of out) {
      const s = IS[r.id + q.key] || (IS[r.id + q.key] = {x: q.tx * T + 8, y: WH + q.ty * T + 12, dir: "down", next: 0, gx: 0, gy: 0, dist: 0});
      q.s = s;
    }
    return out;
  }
  function move(r, list) {
    const P = Farmer.pos(), dt = frameDt;
    for (const q of list) {
      const s = q.s, hx = q.tx * T + 8, hy = WH + q.ty * T + 12;
      if (Math.hypot(P.x - s.x, P.y - s.y) < 30) { const dx = P.x - s.x, dy = P.y - s.y; s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); s.moving = false; continue; }
      if (now() > s.next) { s.gx = hx + (Math.random() - 0.5) * 10; s.gy = hy + (Math.random() - 0.5) * 4; s.next = now() + 3000 + Math.random() * 5000; }
      const dx = s.gx - s.x, dy = s.gy - s.y, d = Math.hypot(dx, dy);
      s.moving = d > 0.6;
      if (s.moving) { const st = Math.min(d, 12 * dt); s.x += dx / d * st; s.y += dy / d * st; s.dist += st; s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); }
      else if (now() > s.next - 1500) s.dir = "down";
    }
  }
  function drawPerson(q, t, cx, cy) {
    const s = q.s, k = q.kid ? 0.75 : 1, x = Math.round(s.x - cx), y = Math.round(s.y - cy);
    const spr = Farmer.sprite(q.o, s.dir, s.moving ? "walk" : "idle", s.moving ? Math.floor(s.dist / 5) % 4 : 0, "");
    g.globalAlpha = 0.3; R(x - 5 * k, y - 1, 11 * k, 2, "#0b1a10"); g.globalAlpha = 1;
    g.drawImage(spr, Math.round(x - 16 * k), Math.round(y - 32 * k), Math.round(32 * k), Math.round(36 * k));
    if (q.id && !q.kid && !S.farm.today.talked.includes(q.id)) {       // a bubble: they'd like a word
      const by = y - 38 + (Math.floor(t / 400) % 2);
      R(x - 4, by, 9, 8, "#070914"); R(x - 3, by + 1, 7, 6, "#f1ecd8"); R(x - 1, by + 8, 3, 2, "#070914"); R(x, by + 2, 1, 3, "#3a4466"); R(x, by + 6, 1, 1, "#3a4466");
    }
  }

  // ------------------------------------------------------------------ what moves: panes, clock hands, fire, fans, fish, cows, candles
  const ON = {};                                     // lamps, fans, radios and TVs switched on, per room and piece
  const onKey = (r, it) => r.id + ":" + it.idx;
  const isOn = (r, it) => ON[onKey(r, it)] != null ? ON[onKey(r, it)] : ({lamp: night(), tv: !r.mine && hour() > 17, fan: !r.mine && hour() > 11 && hour() < 16, radio: false})[it.kind] || false;
  function live(r, it, t, X, Y) {                    // X, Y: the footprint's top-left on screen
    const w = it.fw * T, k = it.kind;
    if (k === "window" || k === "stained") return;
    if (k === "stove" || k === "fireplace" || k === "kettle") {
      const lit = k !== "fireplace" && (r.mine ? isOn(r, it) || (hour() >= 5.5 && hour() < 7.5) || (hour() >= 17 && hour() < 19) : true);
      if (!lit) return;
      for (let i = 0; i < 4; i++) { const f = Math.sin(t / 90 + i * 2) > 0; R(X + 4 + i * 7, Y + 3, 4, f ? 3 : 2, f ? "#f2c14e" : "#e0574b"); }
      for (let p = 0; p < 3; p++) { const q = (t / 1800 + p / 3) % 1; g.globalAlpha = 0.35 * (1 - q); disc(X + 9 + Math.sin(t / 400 + p) * 2, Y - 12 - q * 16, 1 + q * 3, "#e8ecef"); } g.globalAlpha = 1;
    } else if (k === "fan" && isOn(r, it)) { const a = t / 40; for (let b = 0; b < 3; b++) { const ang = a + b * 2.1; for (let s = 1; s < 6; s++) R(X + 8 + Math.cos(ang) * s, Y - 16 + Math.sin(ang) * s, 1, 1, "#e8ecef"); } }
    else if (k === "tv" && isOn(r, it)) { R(X + 7, Y - 17, w - 14, 11, "#3e8f3a"); R(X + 7, Y - 12, w - 14, 1, "#f1ecd8"); const bx = X + 9 + ((t / 30) % (w - 20)); R(bx, Y - 14 + Math.round(Math.sin(t / 150) * 2), 2, 2, "#f1ecd8"); R(X + 10, Y - 15, 1, 3, "#e0574b"); R(X + w - 12, Y - 11, 1, 3, "#3a78b8"); g.globalAlpha = 0.15; R(X + 7, Y - 17 + ((t / 50) % 11), w - 14, 1, "#ffffff"); g.globalAlpha = 1; }
    else if (k === "radio" && isOn(r, it)) { if (Math.floor(t / 300) % 2) R(X + 10, Y - 9, 2, 2, "#6cc37a"); const q = (t / 1400) % 1; g.globalAlpha = 1 - q; text("♪", X + 12 + Math.sin(t / 300) * 3, Y - 14 - q * 14, "#f2c14e", 7); g.globalAlpha = 1; }
    else if (k === "lamp" && isOn(r, it)) R(X + 4, Y - 25, 8, 6, "#fff4c0");
    else if (k === "aquarium") for (let f = 0; f < 3; f++) { const fx = X + 4 + ((t / (40 + f * 13) + f * 20) % (w - 10)), fy = Y - 14 + f * 3 + Math.round(Math.sin(t / 500 + f)); R(fx, fy, 3, 2, ["#f2a83c", "#e0574b", "#f2c14e"][f]); R(fx - 1, fy, 1, 2, "#f2c860"); if (Math.sin(t / 700 + f * 3) > 0.92) R(fx + 2, fy - 4 - (t / 100 % 4), 1, 1, "#e8f4ff"); }
    else if (k === "cat") { if (Math.sin(t / 900) > 0.3) R(X + 12, Y + 3 + Math.round(Math.sin(t / 200)), 3, 1, ["#e8963c", "#3a3d42", "#f1ecd8"][(it.o.v || 0) % 3]); if (Math.sin(t / 2500) > 0.8) text("z", X + 10, Y - 4 - (t / 200 % 6), "#e8ecff", 6); }
    else if (k === "cowstall") { if (Math.sin(t / 1100 + it.idx) > 0.4) { R(X + w / 2 - 4, Y + 6 + 1, 8, 1, "#5a3020"); } if (Math.floor(t / 700 + it.idx) % 5 === 0) R(X + w / 2 + 9, Y + 9 + Math.round(Math.sin(t / 150) * 2), 1, 6, "#3a2418"); }
    else if (k === "altar") { for (const dx of [4, w - 6]) { const f = Math.sin(t / 120 + dx) > 0; R(X + dx, Y - 14 - (f ? 1 : 0), 2, 3, "#f2c14e"); R(X + dx, Y - 13, 2, 1, "#e0574b"); } }
    else if (k === "birdcage") { const hop = Math.floor(t / 600 + it.idx) % 5 === 0 || (it.sing && now() - it.sing < 1500) ? 2 : 0, x = X + 6 + (Math.floor(t / 2300) % 2) * 3, y = Y - 20 - hop;
      R(x, y, 4, 3, "#f2c14e"); R(x + 3, y - 1, 2, 2, "#f2c14e"); R(x + 5, y, 1, 1, "#e8963c"); R(x + 4, y - 1, 1, 1, "#1d232a"); R(x - 1, y + 1, 2, 1, "#c9a53a"); }
    else if (k === "galon" && it.glug && now() - it.glug < 1200) for (let b = 0; b < 3; b++) { const q = ((now() - it.glug) / 600 + b / 3) % 1; R(X + 6 + b, Y - 14 - q * 10, 1, 1, "#ffffff"); }
    else if (k === "stall" && it.o.v === "fish") for (let f = 0; f < 2; f++) R(X + 10 + f * 20 + Math.sin(t / 90 + f * 3) * 5, Y - 4 + Math.cos(t / 70 + f) * 3, 1, 1, "#1d232a");
    else if (k === "table" && it.o.v === 2) for (let p = 0; p < 2; p++) { const q = (t / 1600 + p / 2) % 1; g.globalAlpha = 0.3 * (1 - q); R(X + it.fw * T / 2 - 6 + p * 12, Y + it.fh * T / 2 - 20 - q * 8, 1, 2, "#ffffff"); g.globalAlpha = 1; }
    else if (k === "gong" && it.ring && now() - it.ring < 900) { const a = (now() - it.ring) / 900; g.globalAlpha = 1 - a; disc(X + 8, Y - 10, 6 + Math.round(a * 6), "#f2c14e"); g.globalAlpha = 1; }
  }
  function wallLive(r, it, t, X) {                   // window panes show the sky outside; the clock keeps time
    const k = it.kind, w = it.fw * T;
    if (k === "window") {
      const dl = daylight(), wet = S.weather.rain, sky = mix(wet ? "#283040" : "#0f1a3a", wet ? "#8a98a8" : "#a6d6f2", dl);
      R(X + 3, 9, w - 6, 22, sky);
      if (dl < 0.3 && !wet) for (let s = 0; s < 4; s++) if (Math.sin(t / 700 + s * 3 + it.x) > 0) R(X + 5 + (s * 7 + it.x * 3) % (w - 10), 11 + (s * 5) % 9, 1, 1, "#f1ecd8");
      R(X + 3, 25, w - 6, 6, mix("#1a3a1a", r.id === "dodo" || r.id === "market" ? "#3a78b8" : "#3e8f3a", Math.max(0.25, dl)));        // what's outside: trees, or the sea
      if (wet) for (let s = 0; s < 6; s++) R(X + 4 + (s * 5) % (w - 8), 9 + ((t / 30 + s * 7) % 20), 1, 2, "#bfe3ff");
      R(X + w / 2 - 1, 9, 2, 22, "#5b3b26"); R(X + 3, 19, w - 6, 1, "#5b3b26");
    } else if (k === "clock") {
      const m = S.clock_min, a1 = (m % 60) / 60 * Math.PI * 2 - Math.PI / 2, a2 = (m / 720) * Math.PI * 2 - Math.PI / 2, cx = X + 8, cy = 18;
      for (let s = 0; s < 4; s++) R(cx + Math.round(Math.cos(a1) * s), cy + Math.round(Math.sin(a1) * s), 1, 1, "#1d232a");
      for (let s = 0; s < 3; s++) R(cx + Math.round(Math.cos(a2) * s), cy + Math.round(Math.sin(a2) * s), 1, 1, "#c8403a");
    } else if (k === "calendar") text(String(S.farm.calendar.season_day), X + 6, 23, "#c8403a", 5);
  }

  const GECKO = {};
  function gecko(r, t) {                             // a cicak on the wall: dashes, stops, and sometimes chirps
    if (r.wall === "glass") return;
    const gk = GECKO[r.id] || (GECKO[r.id] = {x: r.W * 0.7, y: 16, tx: r.W * 0.7, ty: 16, next: 0});
    if (now() > gk.next) { gk.tx = 10 + Math.random() * (r.W - 20); gk.ty = 10 + Math.random() * (WH - 26); gk.next = now() + 2500 + Math.random() * 6000;
      if (Math.random() < 0.25 && inside() && rid() === r.id) for (let k = 0; k < 4; k++) tone({f: 3400, f2: 2800, type: "square", dur: 0.025, vol: 0.012, at: k * 0.09, filter: ["bandpass", 3000]}); }
    const dx = gk.tx - gk.x, dy = gk.ty - gk.y, d = Math.hypot(dx, dy);
    if (d > 1) { const s = Math.min(d, 40 * frameDt); gk.x += dx / d * s; gk.y += dy / d * s; }
    const a = d > 1 ? Math.atan2(dy, dx) : gk.a || 0; gk.a = a;
    const ux = Math.cos(a), uy = Math.sin(a), x = gk.x, y = gk.y, c = "#c9b48a", leg = d > 1 && Math.floor(t / 80) % 2;
    for (let s = -4; s <= 3; s++) R(Math.round(x + ux * s), Math.round(y + uy * s), 1 + (s > -2 && s < 2), 1, s > 1 ? "#b8a070" : c);
    for (const [o, side] of [[1, 1], [1, -1], [-2, 1], [-2, -1]]) R(Math.round(x + ux * o - uy * side * 2 + (leg ? ux : 0)), Math.round(y + uy * o + ux * side * 2), 1, 1, c);
    R(Math.round(x + ux * 3 - uy), Math.round(y + uy * 3 + ux), 1, 1, "#1d232a");
  }
  function motes(r, t) {                             // dust turning in the sunbeams
    if (S.weather.rain || daylight() < 0.3) return;
    g.globalAlpha = 0.55;
    for (const it of r.list) if (it.kind === "window") for (let k = 0; k < 6; k++) {
      const q = (t / (5000 + k * 700) + k / 6) % 1, x = it.x * T + 4 + ((k * 7 + t / 900) % (it.fw * T - 6)) + q * 14, y = WH - 20 + q * 48 + Math.sin(t / 700 + k) * 2;
      R(Math.round(x), Math.round(y), 1, 1, "#fff4c8");
    }
    g.globalAlpha = 1;
  }
  function ceilingFan(r, t, cx, cy) {                // seen from below the ceiling: blades turning, their shadow on the floor
    const x = r.W / 2 - cx, y = WH + r.h * T * 0.42 - cy, a = t / 120;
    g.globalAlpha = 0.12; for (let b = 0; b < 3; b++) { const ang = a + b * 2.09; for (let s = 2; s < 14; s++) R(Math.round(x + Math.cos(ang) * s + 3), Math.round(y + 26 + Math.sin(ang) * s * 0.5), 2, 1, "#000000"); }
    g.globalAlpha = 1;
    for (let b = 0; b < 3; b++) { const ang = a + b * 2.09; for (let s = 2; s < 13; s++) R(Math.round(x + Math.cos(ang) * s), Math.round(y - 4 + Math.sin(ang) * s * 0.4), 2, 1, s > 10 ? "#a8753a" : "#8a5a2b"); }
    disc(x, y - 4, 2, "#5d6672"); R(x - 1, y - 5, 2, 1, "#9aa5af");
  }

  // ------------------------------------------------------------------ drawing the room
  let drawn = [], seen = [];
  function sortY(it) { return WH + (it.y + it.fh) * T - (it.seat ? 10 : 0); }
  function draw(t, cx, cy) {
    const r = room();
    R(0, 0, VW, VH, "#0b0d18");
    if (!r) return;
    g.drawImage(still(r), -M - cx, -M - cy);
    const dl = daylight();
    g.save(); g.translate(-cx, -cy);
    for (const it of r.list) if (it.layer === "wall") {                         // daylight through the windows, a pane of light on the floor
      if (!(dec.pick && dec.pick.i === it.o.i)) wallLive(r, it, t, it.x * T);
      if (it.kind === "window" && dl > 0.25 && !S.weather.rain) {
        const x0 = it.x * T + 3, w = it.fw * T - 6, y0 = WH;
        g.globalAlpha = 0.1 * dl; g.fillStyle = "#fff4c8"; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w + 14, y0 + 30); g.lineTo(x0 + 14, y0 + 30); g.fill(); g.globalAlpha = 1;
      }
    }
    gecko(r, t); motes(r, t);
    g.restore();
    seen = people(r); move(r, seen);
    const py = Farmer.pos().y;
    drawn = [...r.list.filter(it => it.layer === "floor" && !(dec.pick && dec.pick.i === it.o.i)).map(it => ({y: sortY(it), it})),
             ...seen.map(q => ({y: q.s.y, q}))].sort((a, b) => a.y - b.y);
    for (const d of drawn) if (d.y <= py) one(r, d, t, cx, cy);
  }
  function one(r, d, t, cx, cy) {
    if (d.q) { drawPerson(d.q, t, cx, cy); return; }
    const it = d.it, X = it.x * T - cx, Y = WH + it.y * T - cy;
    g.drawImage(sprite(it.kind, it.o.v, stageOf(it)), X - 5, Y - it.up - 5);
    live(r, it, t, X, Y);
  }
  function front(t, cx, cy) {
    const r = room();
    if (!r) return;
    const py = Farmer.pos().y;
    for (const d of drawn) if (d.y > py) one(r, d, t, cx, cy);
    if (r.cfan) ceilingFan(r, t, cx, cy);
    {                                                                          // the ceiling bulb on its flex
      const bx = r.W / 2 - cx, by = 8 - cy + Math.round(Math.sin(t / 1300));
      R(bx, -cy, 1, by + cy, "#2a1a10"); R(bx - 2, by, 5, 3, "#3a3d42"); R(bx - 1, by + 3, 3, 3, night() ? "#fff4c0" : "#e8e4d0");
    }
    ghost(r, cx, cy);
  }
  function lights(glow, cx, cy) {
    const r = room();
    if (!r) return;
    glow(r.W / 2 - cx, 14 - cy, 26, "#ffe9a0", 0.1);
    for (const it of r.list) {
      const X = it.x * T - cx + it.fw * T / 2, Y = WH + it.y * T - cy;
      if (it.kind === "lamp" && isOn(r, it)) glow(X, Y - 22, 22, "#ffe9a0", 0.3);
      else if ((it.kind === "stove" || it.kind === "kettle") && (!r.mine || isOn(r, it))) glow(X, Y + 2, 12, "#ff9a4a", 0.25);
      else if (it.kind === "tv" && isOn(r, it)) glow(X, Y - 12, 14, "#8ad8ff", 0.2);
      else if (it.kind === "aquarium") glow(X, Y - 10, 10, "#5aa9e6", 0.2);
      else if (it.kind === "altar") glow(X, Y - 12, 16, "#ffd88a", 0.25);
    }
  }

  // ------------------------------------------------------------------ walls you bump into, and the things you can use
  function solids() {
    const r = room();
    if (!r) return [];
    const out = [[0, 0, r.W, WH + 3]], dx = r.W / 2 - T;
    out.push([0, r.H - 1, dx, 4], [dx + 2 * T, r.H - 1, r.W - dx - 2 * T, 4]);
    for (const it of r.list) if (it.layer === "floor" && !(dec.pick && dec.pick.i === it.o.i)) out.push([it.x * T + 1, WH + it.y * T + 2, it.fw * T - 2, it.fh * T - 3]);
    return out;
  }
  const SAY = {
    bed: t("Neatly made, with a batik blanket. Not mine to nap on."), bed2: t("A big bed, a mosquito net tied up above it."), netbed: t("A bed under a white mosquito net, tucked in all round. Nobody sleeps without one here."), mat: t("A tikar, a woven sleeping mat. Rolled out at night, rolled up by day."),
    chest: t("A carved chest. Family things, not mine to open."), cupboard: t("Plates, glasses for guests, and the good tablecloth."), shelf: t("Books, papers and a photo album."),
    jar: t("A clay water jar. The water inside stays cool all day."), plant: t("Somebody waters this every morning. It shows."), palm: t("A potted palm. Inside, out of the wind, it looks almost smug."),
    sacks: t("Rice sacks, 25 kilos each."), crates: t("Crates of produce, waiting for the market."), tires: t("A stack of tyres."), drum: t("A drum of oil. Do not stand downwind."),
    icebox: t("A cool box, full of ice."), hay: t("Sweet-smelling hay."), milkcan: t("A milk can, still cold."), trough: t("Clean water in the trough."), basket: t("A woven basket."),
    clinicbed: t("A clean bed with fresh sheets."), pew: t("A long wooden pew, worn smooth."), organ: t("An old organ."), pulpit: t("The pulpit, with the Bible open."), tdesk: t("Papers to mark, and a mangosteen for later."),
    sdesk: t("Somebody carved 'ROZI' into this desk."), picture_sea: t("Talewu bay at sunset, painted by somebody who loves it."), picture_farm: t("A painting of a farm. Not as good as mine."),
    fish: t("A mounted fish. It looks surprised."), poster: t("A poster: a ladder diagram, rung by rung. Somebody has been studying."), carving: t("Carved timber: lozenges and zigzags, the old island patterns."),
    net: t("A fishing net with orange floats."), nyiru: t("A nyiru, a woven winnowing tray."), sign: t("A painted sign."), sign3: t("A painted sign."), flag: t("Merah putih, red and white."), stained: t("Coloured glass: the light comes through like a fruit stall."),
    mapposter: t("A map of Hulayo."), toolwall: t("Tools on a pegboard."), kite: t("A kite on the wall."), window: t("The view outside."), hosereel: t("A hose, coiled neatly. Unlike mine."),
    frames: t("Honeycomb frames."), honey: t("Jars of honey."), scale: t("A weighing scale."), thresher: t("A pedal rice thresher."), lesung: t("A rice mortar and pestle."), rods: t("Fishing rods."),
    motorbike: t("A motorbike."), counter: t("The shop counter."), goods: t("Shelves of goods."), rack: t("A rail of clothes."), stall: t("A market stall."), workbench: t("A workbench."),
    cabinet: t("A cabinet."), feed: t("Sacks of feed."), gong: t("A bronze gong."), desk: t("A desk."), table: t("A table."), table_long: t("A long table."), globe: t("A globe."), sirih: t("A betel tray."), altar: t("The altar."),
  };
  const SEATS = {chair: t("Sit down"), stool: t("Sit down"), bench: t("Sit on the bench"), sofa: t("Sit on the sofa"), pew: t("Sit in the pew"), sdesk: t("Sit at the desk"), armchair: t("Sit in the armchair")};
  // "Look at the ..." for the pieces without their own verb: one whole sentence each (the English is the old k.replace("_", " "))
  const LOOK = {
    desk: t("Look at the desk"), chest: t("Look at the chest"), table: t("Look at the table"), table_long: t("Look at the table long"), shelf: t("Look at the shelf"),
    cupboard: t("Look at the cupboard"), counter: t("Look at the counter"), goods: t("Look at the goods"), rack: t("Look at the rack"), stall: t("Look at the stall"), scale: t("Look at the scale"),
    sacks: t("Look at the sacks"), crates: t("Look at the crates"), icebox: t("Look at the icebox"), workbench: t("Look at the workbench"), motorbike: t("Look at the motorbike"),
    tires: t("Look at the tires"), drum: t("Look at the drum"), altar: t("Look at the altar"), pulpit: t("Look at the pulpit"), tdesk: t("Look at the tdesk"), globe: t("Look at the globe"),
    clinicbed: t("Look at the clinicbed"), cabinet: t("Look at the cabinet"), milkcan: t("Look at the milkcan"), feed: t("Look at the feed"), thresher: t("Look at the thresher"),
    lesung: t("Look at the lesung"), hosereel: t("Look at the hosereel"), honey: t("Look at the honey"), frames: t("Look at the frames"), fireplace: t("Look at the fireplace"),
    kettle: t("Look at the kettle"), rods: t("Look at the rods"), basket: t("Look at the basket"), sirih: t("Look at the sirih"), bedug: t("Look at the bedug"), minbar: t("Look at the minbar"),
    blackboard: t("Look at the blackboard"), cross: t("Look at the cross"), fish: t("Look at the fish"), gong: t("Look at the gong"), jadwal: t("Look at the jadwal"), kite: t("Look at the kite"),
    mapposter: t("Look at the mapposter"), mihrab: t("Look at the mihrab"), net: t("Look at the net"), nyiru: t("Look at the nyiru"), picture_farm: t("Look at the picture farm"),
    poster: t("Look at the poster"), toolwall: t("Look at the toolwall"), tv: t("Look at the tv"), window: t("Look at the window"),
  };
  const lookAt = k => LOOK[k] || `Look at the ${k.replace("_", " ")}`;      // every piece in K that can get here is listed above
  const HI = {rozi: t("Say hi to {name}", {name: "Rozi"}), lina: t("Say hi to {name}", {name: "Lina"}), dodo_kid: t("Say hi to little Dodo")}, HI_KID = t("Say hi to the kid");
  function useOf(r, it) {
    const o = it.o, k = it.kind, say = s => () => guide(typeof s === "function" ? s() : Array.isArray(s) ? pick(s) : s, "thinking");
    if (o.run) return {verb: o.verb, run: o.run, pose: o.pose, ms: o.ms};
    if (o.shop) return {verb: o.verb, run: () => { mtab = o.shop; openPop("market"); }};
    if (o.tool) return {verb: o.verb, tool: o.tool, pose: o.pose, ms: o.ms, run: say(o.say)};
    const late = S.clock_min >= 20 * 60 || S.clock_min < 5 * 60, toggle = (on, off) => () => { const key = onKey(r, it), v = !isOn(r, it); ON[key] = v; toast(v ? on : off); };
    if (SEATS[k]) return {verb: o.verb || SEATS[k], run: () => { const sx = Math.max(it.x * T + 8, Math.min(it.x * T + it.fw * T - 8, Math.round(Farmer.pos().x)));
      Farmer.act("crouch", 2400, "", [sx, WH + it.y * T + SEAT_Y[k]]); if (o.say) say(o.say)(); }};
    if (r.mine) {
      if (k === "bed" || k === "bed2" || k === "netbed" || k === "mat") return late || night() ? {verb: t("Sleep till morning"), run: () => Farmer.sleep([it.x * T + it.fw * T + 6, WH + it.y * T + 20])}
                                                                           : {verb: t("Have a quick nap"), run: () => { Farmer.act("crouch", 1800); guide(t("Five minutes. Okay, ten. The greenhouse can run itself: that's the whole point of the PLC."), "thinking"); }};
      if (k === "desk") return {verb: t("Open the farm book"), run: () => openPop("farm")};
      if (k === "chest") return {verb: t("Decorate the house"), run: () => openPop("home")};
      if (k === "mirror") return {verb: t("Change my outfit"), run: () => { mtab = "style"; openPop("market"); }};
    }
    if (o.say) return {verb: o.verb || lookAt(k), run: say(o.say)};
    switch (k) {
      case "stove": return r.mine ? {verb: t("Cook a meal"), pose: "use", ms: 1400, run: () => { ON[onKey(r, it)] = true; hiss({dur: 1.1, vol: 0.06, filter: ["highpass", 2800]});
        setTimeout(() => { toast(pick([t("Rice, kangkung with garlic and a fried egg. Perfect."), t("Fish curry with daun ubi. Like Ina Yasokhi's, almost."), t("Mie goreng with chillies from my own beds.")])); Farmer.heart(); ON[onKey(r, it)] = false; }, 1500); }}
                                  : {verb: t("Smell the cooking"), run: say(t("Something with garlic and lemongrass. My stomach growls."))};
      case "jar": return {verb: t("Drink some water"), pose: "use", ms: 800, run: () => { hiss({dur: 0.3, vol: 0.05, filter: ["bandpass", 1800]}); toast(t("Cool water from the jar. Ahh.")); }};
      case "fridge": return {verb: t("Have a cold drink"), run: () => toast(r.mine ? t("Cold tea from the fridge. The best invention after the PLC.") : t("A cold drink, offered before I can say no."))};
      case "plant": case "palm": return {verb: t("Water the plant"), tool: "can", pose: "use", ms: 700, pour: true, run: () => toast(t("Watered. It perks up already."))};
      case "lamp": return {verb: isOn(r, it) ? t("Switch off the lamp") : t("Switch on the lamp"), run: toggle(t("Click: warm light."), t("Click: off."))};
      case "fan": return {verb: isOn(r, it) ? t("Switch off the fan") : t("Switch on the fan"), run: toggle(t("Whirr: a breeze at last."), t("The fan winds down."))};
      case "tv": return {verb: isOn(r, it) ? t("Switch off the TV") : t("Watch some TV"), run: toggle(t("Football. Somebody is about to score. Or not."), t("Off. Back to work."))};
      case "radio": return {verb: isOn(r, it) ? t("Switch off the radio") : t("Switch on the radio"), run: () => { toggle(t("Radio Hulayo: dangdut, then the fish prices."), t("Off."))(); if (isOn(r, it)) [523, 659, 784, 659].forEach((f, i) => tone({f, type: "triangle", dur: 0.18, vol: 0.04, at: i * 0.2})); }};
      case "guitar": return {verb: t("Play a song"), pose: "use", ms: 1600, run: () => { [262, 330, 392, 523, 392, 330].forEach((f, i) => tone({f, type: "triangle", dur: 0.35, vol: 0.05, at: i * 0.22})); floaters.push({text: "♪", x: Farmer.pos().x - 4, y: Farmer.pos().y - 30, t0: now()}); }};
      case "organ": return {verb: t("Play a chord"), pose: "use", ms: 1200, run: () => { for (const f of [262, 330, 392]) tone({f, type: "square", dur: 1.4, vol: 0.025, filter: ["lowpass", 1200]}); toast(t("A soft chord fills the church.")); }};
      case "gong": return {verb: t("Strike the gong"), pose: "use", ms: 600, run: () => { it.ring = now(); tone({f: 110, f2: 104, type: "sine", dur: 2.6, vol: 0.22}); tone({f: 220, f2: 214, type: "sine", dur: 1.6, vol: 0.06}); }};
      case "cat": return {verb: t("Pet the cat"), pose: "crouch", ms: 900, run: () => { tone({f: 38, type: "sawtooth", dur: 0.9, vol: 0.05, trem: 24, filter: ["lowpass", 300]}); Farmer.heart(); toast(t("Purrrr.")); }};
      case "aquarium": return {verb: t("Feed the fish"), pose: "use", ms: 700, run: () => toast(t("A pinch of flakes: the fish race up like it's market day."))};
      case "cowstall": return {verb: t("Pet the cow"), pose: "use", ms: 800, run: () => { CALLS.cow(0); Farmer.heart(); toast(t("She leans into the scratch and moos.")); }};
      case "hay": return {verb: t("Fork some hay"), pose: "use", ms: 800, run: () => { hiss({dur: 0.3, vol: 0.05, filter: ["bandpass", 1400]}); toast(t("Hay into the manger. The cows approve.")); }};
      case "trough": return {verb: t("Top up the trough"), pose: "use", ms: 800, pour: true, tool: "can", run: () => toast(t("Fresh water for the cows."))};
      case "clock": return {verb: t("Check the time"), run: () => toast(t("It's {time}.", {time: `${String(Math.floor(S.clock_min / 60)).padStart(2, "0")}:${String(S.clock_min % 60).padStart(2, "0")}`}))};
      case "calendar": return {verb: t("Look at the calendar"), run: () => toast(t("Day {day} of the {season} season, year {year}.", {day: I18N.num(S.farm.calendar.season_day), season: SEASON_SHORT[S.farm.calendar.season].toLowerCase(), year: I18N.num(S.farm.calendar.year)}))};
      case "window": return {verb: t("Look out of the window"), run: say(r.mine ? [t("The greenhouses, GH-1's vents open, the tank half full. All quiet."), t("The yard, the road and, far off, the village roofs.")] : [t("Palms, the road, and a goat looking back at me."), t("The village going about its day.")])};
      case "croprow": { const st = stageOf(it), nm = (META.crops[it.o.v] || {}).name || it.o.v; return {verb: t("Look at the {crop}", {crop: nm.toLowerCase()}), run: say([t("Seedlings, just in. He waters them by hand, by feel."), t("Young plants, finding their feet."), t("Growing well. He talks to them. In two languages."), t("In flower. He's counting the flowers. Out loud."), t("Fruit setting! He'll be insufferable."), t("Ready to pick. He offers me one; it's very good.")][st])}; }
      case "shelfwall": return {verb: t("Look at the shelf"), run: say(it.o.v === 1 ? t("Honey jars, catching the light like amber.") : t("Jars of spices, a little plant, a few books."))};
      case "bed": case "bed2": case "netbed": case "mat": return {verb: t("Look at the bed"), run: say(SAY[k])};
      case "galon": return {verb: t("Pour a glass of water"), pose: "use", ms: 700, run: () => { it.glug = now(); for (let k = 0; k < 3; k++) tone({f: 180 + k * 40, f2: 120, type: "sine", dur: 0.08, vol: 0.06, at: k * 0.12}); toast(t("Glug, glug. Cold water from the galon.")); }};
      case "lpg": return {verb: t("Check the gas tank"), run: say(t("The green 3 kg \"melon\" tank. Every kitchen on the island has one, and nobody ever knows how full it is."))};
      case "dapur": return r.mine ? useOf(r, {...it, kind: "stove"}) : {verb: t("Look at the kitchen"), run: say([t("Rice in the cooker, plates drying in the rack, chillies on the board: dinner's on its way."), t("A clean kitchen. Somebody here is very organised.")])};
      case "shoerack": return {verb: t("Look at the shoe rack"), run: say([t("Sandals for every day, shoes for church and one pair of football boots."), t("Shoes off at the door; everyone does it.")])};
      case "vitrine": return {verb: t("Look in the glass cabinet"), run: say([t("The good plates, only for weddings. A trophy for a football match in 1998. A photo of a grandchild in a graduation cap."), t("Wedding plates, tea cups never used, and a model ship.")])};
      case "toys": return {verb: r.mine ? t("Tidy the toys") : t("Look at the toys"), pose: r.mine ? "crouch" : null, ms: 600, run: say(r.mine ? t("Tidied. Where do they all come from?") : t("A toy truck with three wheels, a ball and some blocks. Well loved."))};
      case "bucket": return {verb: t("Look at the bucket"), run: say(t("A bucket and a gayung, the dipper for the mandi: the bathroom's scoop-and-pour shower."))};
      case "broom": return {verb: t("Sweep the floor"), pose: "use", ms: 1200, run: () => { hiss({dur: 0.9, vol: 0.04, filter: ["bandpass", 3000]}); toast(r.mine ? t("Swept. It'll last till lunch.") : t("A quick sweep, to say thank you for having me.")); }};
      case "bag": return {verb: t("Look at the school bag"), run: say(t("A school bag: exercise books, a pencil case, and half a banana. Homework is due tomorrow."))};
      case "birdcage": return {verb: t("Whistle to the bird"), run: () => { it.sing = now(); [2400, 2900, 2600, 3200, 2800].forEach((f, i) => tone({f, f2: f * 1.1, type: "sine", dur: 0.07, vol: 0.03, at: i * 0.11})); toast(t("It whistles back. Show-off.")); }};
      case "sewing": return {verb: r.mine ? t("Sew a patch") : t("Look at the sewing machine"), pose: r.mine ? "use" : null, ms: 1400, run: () => { if (r.mine) for (let k = 0; k < 14; k++) tone({f: 900, type: "square", dur: 0.02, vol: 0.02, at: k * 0.07, filter: ["lowpass", 1500]}); toast(r.mine ? t("A neat patch on my work trousers.") : t("An old treadle machine, still the best one in the village.")); }};
      case "laundry": return {verb: t("Feel the washing"), run: say(t("Still damp. In the wet season it's always still damp."))};
      case "photos": return {verb: t("Look at the photos"), run: say([t("A wedding, a graduation, and the whole family squeezed onto one motorbike."), t("Grandparents in their best clothes, and a baby who is now the size of a door.")])};
      case "caping": return {verb: t("Look at the hat"), run: say(t("A caping, a woven farm hat, wide enough to keep off sun and rain both."))};
      case "bunting": return {verb: t("Look at the bunting"), run: say(t("Red and white flags, left up since Independence Day in August. Or the one before."))};
    }
    return {verb: o.verb || (it.layer === "wall" ? t("Look at it") : lookAt(k)), run: say(SAY[k] || t("Nothing special. Nice, though."))};
  }
  function things() {
    const r = room();
    if (!r || dec.on) return [];
    const out = [];
    for (const it of r.list) { if (it.layer === "rug" && it.kind !== "mat") continue; const u = useOf(r, it); out.push({key: `in:${it.idx}`, r: footRect(it), ...u}); }
    for (const q of seen) {
      const s = q.s, k = q.kid ? 0.75 : 1, rect = [s.x - 7 * k, s.y - (q.kid ? 22 : 28), 14 * k, q.kid ? 22 : 28];
      if (q.id) out.push({key: `p:${q.key}`, r: rect, verb: q.kid ? (HI[q.o] || HI_KID) : t("Talk to {name}", {name: q.o === "ina_yasokhi" ? "Ina Yasokhi" : q.o === "ita" ? "Ita" : npcName(q.id)}),
        run: () => Farmer.talk(q.id, q.o)});
      else out.push({key: `p:${q.key}`, r: rect, verb: t("Talk to {name}", {name: q.extra.name}), run: () => guide(t('{name}: "{line}"', {name: q.extra.name, line: pick(q.extra.lines)}), "happy")});
    }
    out.push({key: "door", r: [r.W / 2 - T, r.H - 4, 2 * T, 4], verb: t("Go outside"), run: leave});
    return out;
  }
  const close = q => Math.hypot(Farmer.pos().x - q.s.x, Farmer.pos().y - q.s.y) < 60;
  const near = id => inside() && seen.some(q => q.id === id && close(q));
  const who = () => (seen.find(q => q.id && close(q)) || {}).id;

  // ------------------------------------------------------------------ in and out
  function exitTo() {
    const k = rid();
    if (k === "home") return ["farm", null];
    const b = Village.B[k];
    return ["village", b ? [b[0] + b[2] / 2, b[1] + b[3] + 7] : Village.spawn];
  }
  function leave() { if (dec.on) stopDecor(); const [sc, at] = exitTo(); Farmer.travel(sc, at); }
  const exitAt = (x, y) => { const r = room(); return r && y > r.H - 5 && Math.abs(x - r.W / 2) < T - 3; };
  const entry = () => { const r = room(); return [r.W / 2, r.H - 7]; };
  function enter(k) {
    if (!ROOMS[k] && !GENERIC.includes(k) && k !== "home") return;
    Farmer.travel("in:" + k);
    if (ROOMS[k] && ROOMS[k].hello) setTimeout(() => toast(ROOMS[k].hello), 700);
  }
  function knock(k) {                                // the other houses: in daytime they ask you in
    const h = hour();
    if (h >= 7 && h < 21) { sfx2knock(); setTimeout(() => enter(k), 350); }
    else { sfx2knock(); guide(pick([t("Nobody answers. The lights are off: it's late."), t("A sleepy voice: \"Tomorrow!\"")]), "thinking"); }
  }
  function sfx2knock() { for (let k = 0; k < 3; k++) tone({f: 160, f2: 120, type: "square", dur: 0.05, vol: 0.08, at: k * 0.14, filter: ["lowpass", 600]}); }

  // ------------------------------------------------------------------ decorating your house
  const dec = {on: false, pick: null, at: null, ok: false};
  const fitsHere = (r, kind, x, y, skip) => {
    const [fw, fh, layer] = sizeOf(kind), w = r.w, h = r.h;
    if (layer === "wall") { if (y !== -1 || x < 0 || x > w - fw) return false; }
    else if (x < 0 || y < 0 || x > w - fw || y > h - fh) return false;
    if (layer === "floor" && y + fh === h && x <= Math.floor(w / 2) && x + fw > Math.floor(w / 2) - 1) return false;
    return !r.list.some(it => it.o.i !== skip && it.layer === layer && x < it.x + it.fw && it.x < x + fw && (layer === "wall" || (y < it.y + it.fh && it.y < y + fh)));
  };
  function aim(w) {                                  // the tile under the pointer, for the piece in hand
    const r = room(), p = dec.pick;
    if (!r || !p) return;
    const [fw, fh, layer] = sizeOf(p.kind);
    const x = Math.round(w.x / T - fw / 2), y = layer === "wall" ? -1 : Math.round((w.y - WH) / T - fh / 2);
    dec.at = [x, y]; dec.ok = fitsHere(r, p.kind, x, y, p.i);
  }
  function ghost(r, cx, cy) {
    if (!dec.on || !dec.pick || !dec.at) return;
    const [x, y] = dec.at, [fw, fh, layer, up = 0] = sizeOf(dec.pick.kind), X = x * T - cx, Y = (layer === "wall" ? 0 : WH + y * T) - cy;
    g.globalAlpha = 0.75; g.drawImage(sprite(dec.pick.kind, null), X - 5, Y - (layer === "floor" ? up : 0) - 5); g.globalAlpha = 0.28;
    R(X, layer === "wall" ? Y + 6 : Y, fw * T, layer === "wall" ? 30 : fh * T, dec.ok ? "#6cc37a" : "#e0574b"); g.globalAlpha = 1;
  }
  function tapDecor(w) {
    const r = room();
    if (!r) return;
    if (!dec.pick) {                                 // nothing in hand: pick up what was tapped
      const fy = (w.y - WH) / T, fx = w.x / T;
      const hit = [...r.list].reverse().filter(it => it.layer === "floor").find(it => fx >= it.x && fx < it.x + it.fw && fy >= it.y - it.up / T && fy < it.y + it.fh)
        || r.list.find(it => it.layer === "wall" && w.y < WH && fx >= it.x && fx < it.x + it.fw)
        || [...r.list].reverse().find(it => it.layer === "rug" && fx >= it.x && fx < it.x + it.fw && fy >= it.y && fy < it.y + it.fh);
      if (!hit) { toast(t("Tap a piece to move it, or open the box to add one")); return; }
      dec.pick = {kind: hit.kind, i: hit.o.i}; aim(w); stat = null; bar(); Farmer.state(); return;
    }
    aim(w);
    if (!dec.ok) { toast(t("It doesn't fit there")); return; }
    const [x, y] = dec.at;
    send(dec.pick.i == null ? {cmd: "home", action: "place", id: dec.pick.kind, x, y} : {cmd: "home", action: "move", i: dec.pick.i, x, y});
    tone({f: 520, f2: 320, type: "triangle", dur: 0.08, vol: 0.06});
    dec.pick = null; dec.at = null; stat = null; bar(); Farmer.state();
  }
  function startDecor(kind) {
    if (rid() !== "home") return;
    dec.on = true; dec.pick = kind ? {kind, i: null} : null; dec.at = null; stat = null; closePop(); bar(); Farmer.state();
    // a non-modal layer: Escape / Android back first drops the piece in hand, then ends decorating (bar() shows the bar first, so the layer is not auto-popped)
    if (window.UI && UI.layer) UI.layer.push("decor", {el: barEl, modal: false, inert: false, focus: false, close: escDecor});
  }
  function stopDecor() { dec.on = false; dec.pick = null; dec.at = null; stat = null; bar(); Farmer.state(); if (window.UI && UI.layer) UI.layer.pop("decor"); }
  function escDecor() { if (!dec.on) return; if (dec.pick) { dec.pick = null; dec.at = null; stat = null; bar(); Farmer.state(); } else stopDecor(); }
  const barEl = document.createElement("div");
  barEl.id = "decoBar"; barEl.className = "win"; barEl.hidden = true;
  barEl.setAttribute("role", "toolbar"); barEl.setAttribute("aria-label", t("Decorate"));
  document.body.appendChild(barEl);
  const btnEl = document.createElement("button");
  btnEl.id = "decoBtn"; btnEl.className = "btn sm go"; btnEl.hidden = true; btnEl.innerHTML = ico("wrench") + " " + esc(t("Decorate"));
  btnEl.onclick = () => openPop("home");
  {                                                  // a normal button in the HUD's places row, before the lot buttons (app.js rewrites #lots, not its row)
    const lots = $("lots"), row = lots && lots.parentElement;
    if (row) row.insertBefore(btnEl, lots); else document.body.appendChild(btnEl);   // first in the row: never scrolled out of sight
  }
  function lift() {                                  // the bar sits above the foot (CSS); an open speech box in its way pushes it up above that box
    if (barEl.hidden) return;
    barEl.style.bottom = "";
    const gd = $("guide");
    if (!gd || gd.hidden || gd.classList.contains("min")) return;
    const r = barEl.getBoundingClientRect(), q = gd.getBoundingClientRect();
    if (!q.width || !(r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom)) return;
    const up = innerHeight - q.top + 8;
    if (q.top - r.height - 8 >= ((window.UI && UI.insets) ? UI.insets().t : 0) + 8) barEl.style.bottom = up + "px";
  }
  if (typeof ResizeObserver === "function") { const gd = $("guide"); if (gd) new ResizeObserver(lift).observe(gd); }
  if (window.UI && UI.on) UI.on("layout", lift);
  setInterval(() => { if (dec.on) lift(); }, 400);          // the speech box also moves without resizing (tour steps, metrics)
  function bar() {
    barEl.hidden = !dec.on; btnEl.hidden = rid() !== "home" || dec.on || !inside();
    if (!dec.on) return;
    const p = dec.pick, name = p ? ((furn(p.kind) || {}).title || p.kind) : "";
    barEl.innerHTML = p ? `<span>${ico("wrench")} ${t("<b>{item}</b>: tap where it goes", {item: esc(name)})}</span>${p.i != null ? `<button class="btn sm warn" data-deco="take">${esc(t("Put in the box"))}</button>` : ""}<button class="btn sm" data-deco="drop">${esc(t("Cancel"))}</button>`
                        : `<span>${ico("wrench")} ${esc(t("Tap a piece to move it"))}</span><button class="btn sm" data-deco="box">${esc(t("Open the box"))}</button><button class="btn sm go" data-deco="done">${esc(t("Done"))}</button>`;
    lift();
  }
  barEl.addEventListener("click", e => {
    const b = e.target.closest("[data-deco]");
    if (!b) return;
    const a = b.dataset.deco;
    if (a === "take" && dec.pick && dec.pick.i != null) { send({cmd: "home", action: "take", i: dec.pick.i}); dec.pick = null; stat = null; bar(); Farmer.state(); }
    else if (a === "drop") { dec.pick = null; dec.at = null; stat = null; bar(); Farmer.state(); }
    else if (a === "box") openPop("home");
    else if (a === "done") stopDecor();
  });
  addEventListener("keydown", e => { if (e.key === "Escape" && dec.on && !(window.UI && UI.layer)) escDecor(); });   // ui.js handles Escape through the layer

  // the window: the box (what you own and haven't placed), the catalogue, the walls and the floor
  let htab = "box";
  POPS.home = () => {
    const h = S.farm.home, coins = S.farm.coins, owned = id => h.box[id] || 0, placed = id => h.items.filter(it => it[0] === id).length;
    const pic = (k, v) => `<img src="${icon(k, v)}" alt="" style="width:44px;height:44px;object-fit:contain;image-rendering:pixelated">`;
    const tabs = [["box", t("In the box")], ["shop", t("Buy furniture")], ["looks", t("Walls & floor")]].map(([k, l]) => `<button class="btn sm ${htab === k ? "on" : ""}" data-home="tab" data-v="${k}">${esc(l)}</button>`).join("");
    let body = "";
    if (htab === "box") {
      const ids = Object.keys(h.box);
      body = ids.length ? ids.map(id => { const f = furn(id); return card({pic: pic(id), title: f.title, tag: `×${I18N.num(h.box[id])}`, tagc: "n", acts: `<button class="btn sm go" data-home="place" data-v="${id}">${esc(t("Place it"))}</button>`}); }).join("")
                        : `<div class="note wide">${esc(t("The box is empty. Buy something, or tap Decorate and pick up a piece to put it away."))}</div>`;
    } else if (htab === "shop") {
      body = ["floor", "rug", "wall"].map(layer => `<h3 class="wide">${esc({floor: t("FURNITURE"), rug: t("RUGS AND MATS"), wall: t("ON THE WALL")}[layer])}</h3>` +
        META.furniture.filter(f => f.layer === layer && f.cost > 0).map(f => card({pic: pic(f.id), title: f.title, price: f.cost, tag: placed(f.id) + owned(f.id) ? t("You have {n}", {n: I18N.num(placed(f.id) + owned(f.id))}) : "", tagc: "n",
          acts: `<button class="btn sm" data-home="buy" data-v="${f.id}" ${coins < f.cost ? "disabled" : ""}>${esc(t("Buy"))}</button>`})).join("")).join("");
    } else {
      body = ["wall", "floor"].map(slot => `<h3 class="wide">${esc(slot === "wall" ? t("WALLS") : t("FLOOR"))}</h3>` + META.home_looks.filter(l => l.id.startsWith(slot)).map(l => {
        const own = h.looks.includes(l.id), on = h[slot] === l.id.split(":")[1], sw = canvas2(40, 30);
        paintOn(sw, () => (slot === "wall" ? WALL : FLOOR)[l.id.split(":")[1]](40, 30));
        return card({pic: `<img src="${sw.toDataURL()}" alt="" style="width:44px;height:33px;image-rendering:pixelated">`, title: l.title, price: own ? null : l.cost, tag: on ? "✔ " + t("In the house") : own ? t("Owned") : "", tagc: on ? "" : "n", cls: on ? "owned" : "",
          acts: `<button class="btn sm ${own && !on ? "go" : ""}" data-home="look" data-v="${l.id}" ${on || (!own && coins < l.cost) ? "disabled" : ""}>${esc(own ? t("Use") : t("Buy"))}</button>`});
      }).join("")).join("");
    }
    const lead = rid() === "home" ? `<div class="row"><button class="btn sm go" data-home="decor">${ico("wrench")} ${esc(t("Move things around"))}</button></div>` : `<div class="note">${esc(t("Go inside your farmhouse to place things."))}</div>`;
    return {title: t("DECORATE YOUR HOUSE"), html: `<div class="tabs">${tabs}</div>${lead}<div class="cards">${body}</div>`, vals: {}, key: JSON.stringify([htab, h, Math.floor(coins / 10), rid()])};
  };
  $("popBody").addEventListener("click", e => {
    const b = e.target.closest("[data-home]");
    if (!b || !pop || pop.type !== "home") return;
    const a = b.dataset.home, v = b.dataset.v;
    if (a === "tab") { htab = v; renderPop(); }
    else if (a === "buy") { send({cmd: "home", action: "buy", id: v}); sfx.coin(); htab = "box"; setTimeout(renderPop, 250); }
    else if (a === "place") { if (rid() !== "home") { toast(t("Go inside your farmhouse first")); return; } startDecor(v); toast(t("Tap the floor (or the wall) where it goes")); }
    else if (a === "look") { send({cmd: "home", action: "look", id: v}); }
    else if (a === "decor") startDecor(null);
  });

  window.Interior = {
    is: inside, W: () => (room() || {W: 200}).W, H: () => (room() || {H: 160}).H, pad: 28,
    key: () => { room(); return rid() + "|" + curKey + "|" + (dec.pick ? dec.pick.i : "-"); }, title: k => IN_TITLE[k] || (GENERIC.includes(k) ? generic(k).title : k === "home" ? t("Your farmhouse") : k),
    draw, front, lights, solids, things, near, who, exitAt, exitTo, entry, enter, knock, holds, generic: GENERIC,
    decorating: () => inside() && dec.on, tapDecor, hover: w => { if (dec.on && dec.pick) aim(w); }, sync: bar,
    bedSide: () => { const r = room(), b = r && r.list.find(it => it.kind === "bed" || it.kind === "bed2"); return b ? [b.x * T + b.fw * T + 6, WH + b.y * T + 20] : entry(); },
    ART, sprite,
    audit() {
      const bad = [];
      for (const k of [...Object.keys(ROOMS), ...GENERIC]) {
        const d = ROOMS[k] || generic(k), it = d.items.map(([kind, x, y]) => { const [fw, fh, layer] = sizeOf(kind); return {kind, x, y, fw, fh, layer}; });
        for (let a = 0; a < it.length; a++) {
          const A = it[a];
          if (A.x < 0 || A.x + A.fw > d.w || (A.layer === "wall" ? A.y !== -1 : A.y < 0 || A.y + A.fh > d.h)) bad.push(`${k}: ${A.kind} out of the room`);
          if (A.layer === "floor" && A.y + A.fh === d.h && A.x <= d.w / 2 && A.x + A.fw > d.w / 2 - 1) bad.push(`${k}: ${A.kind} blocks the door`);
          for (let b = a + 1; b < it.length; b++) { const B = it[b]; if (A.layer === B.layer && A.x < B.x + B.fw && B.x < A.x + A.fw && A.y < B.y + B.fh && B.y < A.y + A.fh) bad.push(`${k}: ${A.kind} overlaps ${B.kind}`); }
        }
        for (const [tx, ty] of [...Object.values(d.spots || {}), ...(d.extras || []).map(e => [e.x, e.y])])
          for (const A of it) if (A.layer === "floor" && tx >= A.x && tx < A.x + A.fw && ty >= A.y && ty < A.y + A.fh) bad.push(`${k}: someone stands in the ${A.kind} at ${tx},${ty}`);
      }
      return bad;
    },
  };
})();
