// Neighbour portraits, drawn on the same 76 x 58 grid and in the same style as the GelasTinta farmer's portrait sheets:
// a 1-pixel ink outline round every part, two-tone shading, rosy cheeks, and a face for each mood. All original, all in code.
const Portrait = (() => {
  const W = 76, H = 58, INK = "#10131c", EYE = "#1c2233", LIP = "#a65a47", MOUTH = "#5a2a22", TONGUE = "#e0574b", TEAR = "#8fd0ff";
  const mix = (a, b, q) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - q) + parseInt(b.substr(i, 2), 16) * q).toString(16).padStart(2, "0")).join("");
  // who wears what on top of their outfit colours (player.js OUTFITS): hair, hat shape and the little things that make them them
  const WHO = {
    sari:        {hair: "scarf", extra: ["brooch", "dots"], skirt: true},
    darto:       {hair: "short", hairC: "#8a8a90", extra: ["moustache", "wrinkles"]},
    yuni:        {hair: "short", hairC: "#3a2418", extra: ["smudge", "overalls"]},
    faogoli:     {hair: "short", hairC: "#c9c6b8", extra: ["moustache", "beard", "wrinkles", "dots"]},
    yasokhi:     {hair: "short", hairC: "#e8e8e0", extra: ["moustache", "wrinkles", "bigbrow"]},
    ina_yasokhi: {hair: "scarf", extra: ["brooch", "wrinkles"], skirt: true},
    rozi:        {hair: "spiky", hairC: "#1c2233", extra: ["plaster"], kid: true},
    lina:        {hair: "long", hairC: "#2a1c18", extra: ["clip", "dots"], skirt: true, kid: true},
    dodo:        {hair: "short", hairC: "#1c2233", extra: ["stubble", "towel"]},
    dodo_kid:    {hair: "buzz", hairC: "#2a2d32", extra: ["dots", "freckles"], kid: true},
    zebua:       {hair: "short", hairC: "#1c2233", extra: ["towel", "moustache"]},
    ita:         {hair: "long", hairC: "#1c2233", extra: ["flower"], skirt: true},
    hendra:      {hair: "parted", hairC: "#1c2233", extra: ["pen", "collar"]},
    mawar:       {hair: "scarf", extra: ["apron", "dots", "brooch"], skirt: true},
    jeremy:      {hair: "short", hairC: "#9a8a7a", extra: ["blazer", "bigbrow", "wrinkles", "stubble"]},
    ndruru:      {hair: "short", hairC: "#1c2233", extra: ["badge", "moustache"]},
    lase:        {hair: "parted", hairC: "#3a3d42", extra: ["collar", "wrinkles"]},
    zalukhu:     {hair: "short", hairC: "#c9c6b8", extra: ["beard", "wrinkles"]},
    ernita:      {hair: "long", hairC: "#2a1c18", extra: ["pen", "dots"], skirt: true},
    rina:        {hair: "scarf", extra: ["pen", "collar"]},
    budi:        {hair: "parted", hairC: "#1c2233", extra: ["blazer", "collar"]},
    aminah:      {hair: "scarf", extra: ["brooch", "wrinkles", "dots"], skirt: true},
    halawa:      {hair: "short", hairC: "#1c2233", extra: ["badge", "collar"]},
    ahmad:       {hair: "short", hairC: "#3a3d42", extra: ["collar", "stubble", "wrinkles"]},   // Papa, about 55, in from the city
  };
  // how each mood sets the eyes, brows and mouth, plus a little sign beside the head (the farmer's sheets have the same set)
  const MOODS = {
    happy:      ["open", "flat", "smile"],
    laugh:      ["arch", "up", "grin"],
    thinking:   ["look", "raise", "small", "dots"],
    proud:      ["arch", "flat", "smirk", "sparkle"],
    nervous:    ["open", "sad", "wavy", "sweat"],
    sad:        ["down", "sad", "frown"],
    crying:     ["shut", "sad", "frown", "tears"],
    shocked:    ["wide", "up", "o"],
    starstruck: ["star", "up", "grin", "sparkle"],
    confused:   ["open", "raise", "flat", "query"],
    determined: ["open", "angry", "smirk"],
    sleepy:     ["shut", "flat", "small", "zzz"],
  };
  const has = id => !!WHO[id] && !!Farmer.outfit(id);
  const cache = {};

  // drawing helpers: each part is painted on its own layer, outlined in ink, then laid over the parts behind it
  function outline(c) {
    const x = c.getContext("2d"), d = x.getImageData(0, 0, W, H), a = d.data, out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
      if (a[(y * W + i) * 4 + 3] > 0) continue;
      const solid = (u, v) => u >= 0 && v >= 0 && u < W && v < H && a[(v * W + u) * 4 + 3] > 0;
      if (solid(i - 1, y) || solid(i + 1, y) || solid(i, y - 1) || solid(i, y + 1)) out[y * W + i] = 1;
    }
    x.fillStyle = INK;
    for (let k = 0; k < out.length; k++) if (out[k]) x.fillRect(k % W, Math.floor(k / W), 1, 1);
    return c;
  }
  function layer(base, paint) { const c = canvas2(W, H); paintOn(c, paint); base.getContext("2d").drawImage(outline(c), 0, 0); }
  const P = (x, y, c) => R(x, y, 1, 1, c);
  const rows = (spans, c) => { for (const [y, a, b] of spans) R(a, y, b - a + 1, 1, c); };

  // the face: the same outline as the farmer's, from the hairline at row 20 down to the chin at row 37
  const FACE = [[20, 26, 47], [21, 26, 47], [22, 26, 47], [23, 26, 47], [24, 26, 47], [25, 27, 46], [26, 27, 46], [27, 26, 47], [28, 26, 47], [29, 26, 47],
                [30, 26, 47], [31, 26, 47], [32, 27, 46], [33, 27, 46], [34, 28, 45], [35, 28, 45], [36, 29, 44], [37, 31, 42]];
  const mirror = (pts, c) => { for (const [x, y] of pts) { P(x, y, c); P(73 - x, y, c); } };   // the face is symmetric about x = 36.5

  function eyes(kind, blink) {
    if (blink && kind !== "shut" && kind !== "arch") kind = "blink";
    if (kind === "open" || kind === "down" || kind === "look") {
      const dx = kind === "look" ? 1 : 0, dy = kind === "look" ? -1 : kind === "down" ? 1 : 0;
      for (const x0 of [31, 41]) { R(x0 + dx, 28 + dy, 2, 3, EYE); P(x0 + dx, 28 + dy, "#ffffff"); }
    } else if (kind === "wide") {
      for (const x0 of [30, 40]) { R(x0, 27, 4, 4, "#ffffff"); R(x0 + 1, 28, 2, 2, EYE); }
    } else if (kind === "star") {
      for (const x0 of [30, 40]) { R(x0 + 1, 27, 2, 4, "#f2c14e"); R(x0, 28, 4, 2, "#f2c14e"); R(x0 + 1, 28, 2, 2, "#fff1a8"); }
    } else if (kind === "arch") mirror([[30, 30], [31, 29], [32, 29], [33, 30]], EYE);     // happy, eyes closed
    else if (kind === "shut") mirror([[30, 29], [31, 30], [32, 30], [33, 29]], EYE);       // sleepy or crying
    else mirror([[30, 29], [31, 29], [32, 29], [33, 29]], EYE);                            // a blink
  }
  function brows(kind, c) {
    if (kind === "up") mirror([[30, 25], [31, 24], [32, 24], [33, 25]], c);
    else if (kind === "sad") mirror([[30, 27], [31, 26], [32, 26], [33, 25]], c);
    else if (kind === "angry") mirror([[30, 25], [31, 26], [32, 26], [33, 27]], c);
    else if (kind === "raise") { R(30, 26, 4, 1, c); P(40, 25, c); P(41, 24, c); P(42, 24, c); P(43, 25, c); }
    else { R(30, 26, 4, 1, c); R(40, 26, 4, 1, c); }
  }
  function mouth(kind) {
    switch (kind) {
      case "smile": R(34, 34, 6, 1, LIP); P(34, 35, LIP); R(35, 35, 4, 1, "#ffffff"); P(39, 35, LIP); R(35, 36, 4, 1, LIP); break;
      case "grin": R(33, 34, 8, 1, LIP); P(33, 35, LIP); R(34, 35, 6, 1, "#ffffff"); P(40, 35, LIP); P(34, 36, LIP); R(35, 36, 4, 1, TONGUE); P(39, 36, LIP); R(35, 37, 4, 1, LIP); break;
      case "talk": R(35, 34, 4, 1, LIP); P(34, 35, LIP); R(35, 35, 4, 1, MOUTH); P(39, 35, LIP); R(35, 36, 4, 1, LIP); R(36, 35, 2, 1, TONGUE); break;
      case "o": R(35, 34, 4, 1, LIP); P(35, 35, LIP); R(36, 35, 2, 2, MOUTH); P(38, 35, LIP); P(35, 36, LIP); P(38, 36, LIP); R(35, 37, 4, 1, LIP); break;
      case "frown": R(35, 35, 4, 1, LIP); P(34, 36, LIP); P(39, 36, LIP); break;
      case "wavy": [[34, 35], [35, 36], [36, 35], [37, 36], [38, 35], [39, 36]].forEach(([x, y]) => P(x, y, LIP)); break;
      case "smirk": R(34, 35, 5, 1, LIP); P(39, 34, LIP); break;
      case "small": R(36, 35, 2, 1, LIP); break;
      default: R(34, 35, 6, 1, LIP);
    }
  }
  function sign(kind, skin) {           // a little mood sign beside the head, like the farmer's sparkle
    if (kind === "sparkle") { R(56, 10, 1, 5, "#f2d98b"); R(54, 12, 5, 1, "#f2d98b"); P(56, 12, "#ffffff"); P(60, 18, "#f2d98b"); }
    if (kind === "sweat") { P(50, 21, TEAR); R(49, 22, 3, 2, TEAR); P(50, 22, "#ffffff"); }
    if (kind === "tears") { for (const x of [31, 42]) { R(x, 31, 1, 3, TEAR); P(x, 34, "#ffffff"); } }
    if (kind === "query") { R(55, 8, 3, 1, "#f2c14e"); P(58, 9, "#f2c14e"); P(58, 10, "#f2c14e"); P(57, 11, "#f2c14e"); P(56, 12, "#f2c14e"); P(56, 14, "#f2c14e"); }
    if (kind === "dots") { R(52, 14, 2, 2, "#f1ecd8"); R(56, 11, 2, 2, "#f1ecd8"); R(60, 8, 2, 2, "#f1ecd8"); }
    if (kind === "zzz") { R(54, 8, 4, 1, "#bfe3ff"); P(56, 9, "#bfe3ff"); P(55, 10, "#bfe3ff"); R(54, 11, 4, 1, "#bfe3ff"); R(59, 4, 3, 1, "#bfe3ff"); P(60, 5, "#bfe3ff"); R(59, 6, 3, 1, "#bfe3ff"); }
  }

  function paint(id, mood, talk, blink) {
    const o = Farmer.outfit(id), w = WHO[id], ex = new Set(w.extra), [skin, skinD] = o.skin || ["#e6b58c", "#c98f66"], skinL = mix(skin, "#ffffff", 0.3);
    const [top, topD] = o.top, [low, lowD] = o.low, hairC = w.hairC || "#1c2233", hairL = mix(hairC, "#9ab0d8", 0.3);
    const hat = o.hat, band = o.band, scarf = w.hair === "scarf";
    const [eyeK, browK, mouthK, signK] = MOODS[mood] || MOODS.happy;
    const c = canvas2(W, H);
    // long hair falls behind the shoulders
    if (w.hair === "long") layer(c, () => { rows([[18, 28, 45], [19, 26, 47]], hairC); R(24, 20, 26, 23, hairC); R(25, 40, 4, 4, hairC); R(45, 40, 4, 4, hairC); R(25, 24, 1, 16, hairL); });
    if (scarf) layer(c, () => { R(25, 34, 24, 9, hat[0]); R(26, 43, 22, 1, hat[1]); R(44, 35, 4, 7, hat[1]); });       // the scarf's drape over the shoulders
    // legs and shoes (or a long skirt), then the body and the arms, each outlined on its own like the farmer's
    layer(c, () => {
      if (w.skirt) { R(31, 45, 12, 5, low); R(40, 45, 3, 5, lowD); R(33, 50, 2, 1, skinD); R(39, 50, 2, 1, skinD); }
      else { R(33, 45, 2, 5, low); R(39, 45, 2, 5, low); P(34, 46, lowD); P(39, 46, lowD); R(33, 49, 2, 1, lowD); R(39, 49, 2, 1, lowD); }
      R(32, 50, 3, 2, o.shoe); R(39, 50, 3, 2, o.shoe); P(33, 51, mix(o.shoe, "#ffffff", 0.2)); P(40, 51, mix(o.shoe, "#ffffff", 0.2));
    });
    layer(c, () => {                                       // the body
      R(32, 39, 10, 6, top); R(40, 39, 2, 6, topD); R(32, 44, 10, 1, topD);
      if (ex.has("dots")) for (const [x, y] of [[33, 41], [36, 40], [38, 43], [34, 43], [40, 41]]) P(x, y, o.dots || band);
      if (ex.has("overalls")) { R(34, 40, 6, 5, low); R(34, 40, 6, 1, lowD); P(35, 41, "#f2d98b"); P(38, 41, "#f2d98b"); }
      if (ex.has("apron")) { R(33, 42, 8, 3, "#f1ecd8"); R(33, 42, 8, 1, "#c9c6b8"); }
      if (ex.has("blazer")) { R(32, 39, 3, 6, low); R(39, 39, 3, 6, low); P(34, 40, lowD); P(39, 40, lowD); R(35, 39, 4, 1, "#f1ecd8"); }
      if (ex.has("collar")) { P(35, 39, "#f1ecd8"); P(38, 39, "#f1ecd8"); P(36, 40, topD); P(37, 41, topD); }
      if (ex.has("pen")) { R(39, 40, 1, 2, "#3a78b8"); P(39, 40, "#f1ecd8"); }
      if (ex.has("badge")) { R(38, 41, 2, 2, "#f2c14e"); P(38, 41, "#fff1a8"); }
      if (!ex.has("blazer") && !ex.has("collar") && !scarf) { R(36, 39, 2, 1, skin); }  // a bit of neck at the collar
      if (ex.has("towel")) { R(32, 39, 10, 1, "#f1ecd8"); R(32, 40, 2, 2, "#f1ecd8"); R(40, 40, 2, 1, "#c9c6b8"); }
    });
    for (const x of [28, 44]) layer(c, () => {             // the arms, a hand at the end of each
      const sleeve = ex.has("blazer") ? low : top, sleeveD = ex.has("blazer") ? lowD : topD;
      R(x, 40, 2, 4, sleeve); P(x + 1, 41, sleeveD); P(x, 43, sleeveD); R(x, 44, 2, 3, skin); P(x + 1, 46, skinD);
    });
    // the head
    layer(c, () => {
      if (w.hair === "long") rows([[18, 28, 45], [19, 26, 47]], hairC);
      if (scarf) { rows([[15, 30, 43], [16, 28, 45], [17, 26, 47], [18, 25, 48], [19, 24, 49]], hat[0]); R(24, 20, 26, 16, hat[0]); rows([[36, 25, 48], [37, 26, 47], [38, 28, 45]], hat[0]); }
      else rows(FACE, skin);
      if (w.hair === "short" || w.hair === "parted" || w.hair === "spiky" || w.hair === "long") rows([[16, 30, 43], [17, 28, 45], [18, 27, 46], [19, 26, 47]], hairC);
      if (w.hair === "buzz") rows([[18, 29, 44], [19, 27, 46]], hairC);
      if (w.hair === "spiky") for (const x of [29, 33, 37, 41, 44]) { P(x, 15, hairC); P(x + 1, 14, hairC); P(x, 14, hairC); }
    });
    paintOn(c, () => {
      if (scarf) {                                         // the face inside the scarf, its edge folded, with the folds shaded
        rows([[21, 29, 44], [22, 28, 45], [23, 27, 46], [24, 27, 46], [25, 27, 46], [26, 27, 46], [27, 27, 46], [28, 27, 46], [29, 27, 46], [30, 27, 46], [31, 27, 46],
              [32, 27, 46], [33, 27, 46], [34, 28, 45], [35, 28, 45], [36, 29, 44], [37, 31, 42]], skin);
        rows([[20, 29, 44], [21, 28, 28], [21, 45, 45], [22, 27, 27], [22, 46, 46]], hat[1]);
        for (let y = 23; y < 37; y++) { P(26, y, hat[1]); P(47, y, hat[1]); }
        R(28, 16, 5, 1, hat[2]); R(26, 18, 2, 1, hat[2]); R(25, 25, 1, 8, hat[2]); R(48, 24, 1, 12, hat[1]); R(29, 38, 16, 1, hat[1]);
        if (ex.has("brooch")) { R(36, 38, 2, 2, band); P(36, 38, "#ffffff"); }
      } else {
        // hair over the forehead, the sideburns, and a few lighter strands like the farmer's
        const fringe = {short: [[20, 26, 47], [21, 26, 47], [22, 26, 34], [22, 38, 47], [23, 26, 30], [23, 43, 47]],
                        parted: [[20, 26, 47], [21, 26, 47], [22, 26, 39], [22, 44, 47], [23, 26, 36], [24, 26, 32], [23, 45, 47]],
                        spiky: [[20, 26, 47], [21, 26, 47], [22, 26, 47], [23, 26, 29], [23, 32, 34], [23, 38, 40], [23, 44, 47]],
                        long: [[20, 26, 47], [21, 26, 47], [22, 26, 47], [23, 26, 33], [23, 40, 47], [24, 26, 30], [24, 43, 47]],
                        buzz: [[20, 26, 47], [21, 26, 47]]}[w.hair];
        rows(fringe, hairC);
        if (w.hair !== "buzz") for (let y = 24; y < 32; y++) { P(26, y, hairC); P(47, y, hairC); }
        P(32, 17, hairL); P(33, 18, hairL); P(40, 18, hairL); P(29, 21, hairL);
        if (w.hair === "parted") R(39, 17, 1, 4, skinL);
        R(26, 29, 1, 2, skinD); R(47, 29, 1, 2, skinD);  // ears
      }
      // the face: shading under the hairline, the nose, rosy cheeks
      R(28, 25, 18, 1, mix(skin, skinD, 0.5)); R(36, 33, 2, 1, skinD); P(30, 26, skinL); P(43, 26, skinL);
      if (ex.has("nose")) { R(36, 31, 2, 2, skinD); P(36, 31, skinL); }
      rows([[32, 30, 31], [33, 29, 32], [34, 30, 31]], "#eba48e"); rows([[32, 42, 43], [33, 41, 44], [34, 42, 43]], "#eba48e"); R(30, 33, 2, 1, "#e58f78"); R(42, 33, 2, 1, "#e58f78");
      if (ex.has("freckles")) for (const [x, y] of [[29, 31], [31, 31], [42, 31], [44, 31]]) P(x, y, skinD);
      if (ex.has("wrinkles")) { P(28, 31, skinD); P(45, 31, skinD); P(29, 27, skinD); P(44, 27, skinD); }
      eyes(eyeK, blink);
      brows(browK, scarf ? EYE : ex.has("bigbrow") ? hairC : mix(hairC, EYE, 0.4));
      if (ex.has("bigbrow")) { R(29, browK === "up" ? 24 : 25, 2, 1, hairC); R(43, browK === "up" ? 24 : 25, 2, 1, hairC); }
      mouth(talk ? "talk" : mouthK);
      if (ex.has("moustache")) { R(33, 33, 3, 1, hairC); R(38, 33, 3, 1, hairC); P(33, 34, hairC); P(40, 34, hairC); }
      if (ex.has("beard")) { R(34, 37, 6, 1, hairC); R(35, 38, 4, 1, hairC); }
      if (ex.has("stubble")) for (const [x, y] of [[31, 36], [33, 37], [40, 37], [42, 36], [30, 35], [43, 35], [36, 37]]) P(x, y, skinD);
      if (ex.has("smudge")) { P(44, 31, "#5a4a3a"); R(44, 32, 2, 1, "#5a4a3a"); }
      if (ex.has("plaster")) { R(42, 30, 3, 2, "#f1ecd8"); P(43, 30, "#e88aa8"); }
      if (ex.has("clip")) { R(41, 18, 3, 2, "#e0574b"); P(41, 18, "#ffb0a8"); }
      if (ex.has("flower")) { R(44, 17, 3, 3, "#f2c14e"); P(45, 18, "#e0574b"); P(43, 18, "#f2c14e"); P(47, 18, "#f2c14e"); }
      if (o.hair && !scarf) { R(26, 22, 1, 3, o.hair); R(47, 22, 1, 3, o.hair); }
    });
    // the hat, outlined on its own over the head
    const hatK = o.kind;
    if (hatK === "straw") layer(c, () => {
      R(27, 12, 17, 4, hat[0]); R(27, 14, 17, 1, band); rows([[16, 22, 49], [17, 19, 52], [18, 22, 49]], hat[0]);
      for (const [x, y] of [[29, 12], [34, 13], [40, 12], [24, 16], [31, 17], [44, 17], [48, 16]]) P(x, y, hat[1]); R(22, 18, 1, 1, hat[1]); R(49, 18, 1, 1, hat[1]); P(30, 16, hat[2]);
    });
    if (hatK === "caping") layer(c, () => {                // a conical farmer's hat, woven
      for (let y = 8; y <= 18; y++) { const h = Math.round((y - 8) * 1.75) + 1; R(37 - h, y, h * 2, 1, (y % 3 === 0) ? hat[1] : hat[0]); R(37, y, h, 1, (y % 3 === 0) ? mix(hat[1], INK, 0.2) : hat[1]); }
      R(36, 8, 2, 1, hat[2]); R(33, 11, 2, 1, hat[2]); R(29, 14, 3, 1, hat[2]); R(20, 18, 34, 1, band);
    });
    if (hatK === "peci") layer(c, () => {                  // a velvet peci, flat on top
      R(28, 13, 18, 1, hat[1]); R(27, 14, 20, 6, hat[0]); R(42, 14, 5, 6, hat[1]); R(29, 15, 4, 1, hat[2]);
      if (band !== hat[0]) { R(27, 18, 20, 1, band); for (let x = 29; x < 46; x += 4) P(x, 17, band); }
    });
    if (hatK === "hard") layer(c, () => {                  // a hard hat, with its ridge
      rows([[12, 31, 42], [13, 29, 44], [14, 28, 45]], hat[0]); R(27, 15, 20, 4, hat[0]); R(41, 13, 5, 6, hat[1]); R(35, 12, 3, 7, hat[2]); R(23, 19, 28, 2, hat[0]); R(23, 20, 28, 1, hat[1]);
    });
    if (hatK === "flat") layer(c, () => {                  // a tweed flat cap, peak forward
      rows([[14, 30, 43], [15, 28, 45], [16, 27, 46], [17, 26, 47]], hat[0]); R(26, 18, 22, 2, hat[0]); R(27, 20, 20, 2, hat[1]);
      for (const [x, y] of [[30, 15], [35, 16], [40, 15], [44, 17], [32, 18], [38, 18], [28, 17]]) P(x, y, hat[2]);
    });
    if (hatK === "cap") layer(c, () => {                   // a skipper's cap with a gold band and badge
      rows([[12, 30, 43], [13, 28, 45], [14, 27, 46]], hat[0]); R(27, 15, 20, 3, hat[0]); R(27, 18, 20, 1, band); R(28, 19, 18, 2, hat[1]);
      R(35, 14, 4, 3, band); P(36, 15, "#ffffff"); R(29, 13, 3, 1, hat[2]);
    });
    paintOn(c, () => sign(signK));
    return c;
  }
  // a portrait frame: mood, and whether they are talking or blinking this instant
  function frame(id, mood = "happy", talk = false, blink = false) {
    const k = [id, mood, talk ? 1 : 0, blink ? 1 : 0].join("|");
    return cache[k] || (cache[k] = paint(id, mood, talk, blink));
  }
  // a still bust for windows and cards: the same 8:9 shape as the old full-body sprite, so every <img> keeps its size
  const urls = {};
  function url(id, mood = "happy") {
    const k = id + mood;
    if (urls[k]) return urls[k];
    const c = canvas2(48, 54); c.getContext("2d").drawImage(frame(id, mood), 13, 4, 48, 54, 0, 0, 48, 54);
    return urls[k] = c.toDataURL();
  }
  return {has, frame, url, MOODS: Object.keys(MOODS)};
})();
