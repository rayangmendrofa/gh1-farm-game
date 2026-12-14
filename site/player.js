// GH-1 farm: the farmer you play. Walk the map with the keys, a thumb stick or a tap; buildings, fences and
// water are in the way; walk up to things and use them by hand: harvest, water, feed, pet, refill the stock
// jugs, read the meters, repair, and run the PLC from its cabinet. Original pixel art drawn in code.
"use strict";
{
  const P = {x: 0, y: 0, dir: "down", dist: 0, moving: false, run: false, path: null, pathRun: false, goal: null,
             act: null, free: false, stuck: 0, saved: "", ready: false, steps: 0, fade: 0};
  const keys = new Set(), stick = {x: 0, y: 0, on: false};
  let floating = null;
  const cards = [], hearts = [], drops = [];
  const hasUI = typeof UI !== "undefined" && !!UI;
  let touch = hasUI ? UI.touch : matchMedia("(pointer: coarse)").matches;   // live: ui.js follows the pointer (a mouse on a tablet, a pen...)
  const safe = () => {                  // the screen minus the notch, the rounded corners and the home bar (CSS px)
    const s = hasUI ? UI.insets() : {t: 0, r: 0, b: 0, l: 0};
    return {l: s.l, t: s.t, r: innerWidth - s.r, b: innerHeight - s.b};
  };
  let aim = null, aimT = 0;             // where on screen the camera keeps him: ui.js's farm centre (clear of the HUD, the bar, the hinge)
  const aimAt = () => {
    const n = performance.now();
    if (!aim || n - aimT > 250) { aimT = n; aim = hasUI ? UI.farmCentre() : null; }
    return aim;
  };
  const REACH = 10, WALK = 54, RUN = 94;
  const now = () => performance.now();

  // ------------------------------------------------------------------ the sprite (18 x 25 layout, drawn once per pose)
  const INK = "#10131c", SKIN = "#e6b58c", SKIN_D = "#c8906a", HAIR = "#1c2233", HAIR_L = "#3a4466";
  const BLUSH = "#eba48e", LIP = "#a65a47", GLASS = "#cfe6f2";
  const OUTFITS = {                     // the GelasTinta farmer's three outfits, in the colours of the guide portraits
    farmer: {hat: ["#e8c77a", "#c9a55a", "#f2d98b"], band: "#c8553d", top: ["#c8553d", "#9e3b2a"], low: ["#4f6e9e", "#3f5f8c"], shoe: "#6e4a3a", kind: "straw"},
    mechanic: {hat: ["#4a5d7e", "#2f3d57", "#6a7d9e"], band: "#d96629", top: ["#d96629", "#b5531f"], low: ["#d96629", "#b5531f"], shoe: "#26221f", kind: "cap"},
    pajama: {hat: ["#5a82b3", "#3f6a9a", "#8db4d0"], band: "#f4f5f7", top: ["#b9d7e8", "#8db4d0"], low: ["#b9d7e8", "#8db4d0"], shoe: "#f7c46c", kind: "night"},
    batik: {hat: ["#1c1c24", "#101018", "#3a3a48"], band: "#f2c14e", top: ["#8a4a22", "#5a2e14"], low: ["#2a2a3a", "#1c1c28"], shoe: "#3a2418", kind: "peci", dots: "#f2c14e"},
    raincoat: {hat: ["#e8c77a", "#c9a55a", "#f2d98b"], band: "#f2c230", top: ["#f2c230", "#c89a18"], low: ["#f2c230", "#c89a18"], shoe: "#2a3a2a", kind: "caping"},
    warrior: {hat: ["#f2c14e", "#a6761b", "#ffe08a"], band: "#e0574b", top: ["#1c1c24", "#101018"], low: ["#e0574b", "#a03a2a"], shoe: "#6b4f2a", kind: "hard", dots: "#f2c14e"},
    // the neighbours
    sari: {hat: ["#3e8f5a", "#2c6a42", "#5fb07a"], band: "#f2c14e", top: ["#d8823a", "#a85f24"], low: ["#7a4a2a", "#5a341c"], shoe: "#3a2418", kind: "scarf",
           skin: ["#c98e62", "#a8704a"], eyes: true, dots: "#f2d98b"},
    darto: {hat: ["#22252e", "#15171d", "#3a3f4c"], band: "#22252e", top: ["#ecebe4", "#c9c6b8"], low: ["#6a4a7a", "#4f365c"], shoe: "#4a3020", kind: "peci",
            skin: ["#b97f52", "#99643c"], eyes: true, hair: "#8a8a90"},
    yuni: {hat: ["#f2c230", "#c99a18", "#ffe27a"], band: "#f2c230", top: ["#3f6fae", "#2c5288"], low: ["#3f6fae", "#2c5288"], shoe: "#26221f", kind: "hard",
           skin: ["#dba67a", "#bb8558"], eyes: true},
    // the village
    faogoli: {hat: ["#22252e", "#15171d", "#d8b03a"], band: "#d8b03a", top: ["#22252e", "#15171d"], low: ["#b5402f", "#8a2a22"], shoe: "#3a2418", kind: "peci",
              skin: ["#a8724a", "#8a5a36"], eyes: true, hair: "#c9c6b8", dots: "#f2c14e"},
    yasokhi: {hat: ["#5a4a3a", "#3a2a1a", "#7a6a5a"], band: "#5a4a3a", top: ["#ecebe4", "#c9c6b8"], low: ["#6b4f2a", "#4a3420"], shoe: "#3a2418", kind: "peci",
              skin: ["#b07a50", "#8f603a"], eyes: true, hair: "#e8e8e0"},
    ina_yasokhi: {hat: ["#8a5a9a", "#6a4478", "#a87ab8"], band: "#f2d98b", top: ["#a87ab8", "#8a5a9a"], low: ["#5a3a2a", "#3a2418"], shoe: "#3a2418", kind: "scarf",
                  skin: ["#b8805a", "#97643e"], eyes: true},
    rozi: {hat: ["#22252e"], band: "#22252e", top: ["#d8432f", "#a8321f"], low: ["#3f5f8c", "#2f4a6e"], shoe: "#f1ecd8", kind: "bare", skin: ["#c98e62", "#a8704a"], eyes: true},
    lina: {hat: ["#22252e"], band: "#22252e", top: ["#f2c14e", "#c99a18"], low: ["#e88aa8", "#c86a88"], shoe: "#e0574b", kind: "bare", skin: ["#d0966a", "#b0784e"], eyes: true, dots: "#ffffff", long: true},
    dodo: {hat: ["#d8c080", "#a88a50", "#f2dca0"], band: "#a88a50", top: ["#3f78b8", "#2c5a8c"], low: ["#3a3d42", "#26292e"], shoe: "#5a3a20", kind: "caping",
           skin: ["#9a643c", "#7a4a2a"], eyes: true},
    dodo_kid: {hat: ["#22252e"], band: "#22252e", top: ["#f1ecd8", "#c9c6b8"], low: ["#3f78b8", "#2c5a8c"], shoe: "#5a3a20", kind: "bare", skin: ["#9a643c", "#7a4a2a"], eyes: true, dots: "#3f78b8"},
    zebua: {hat: ["#8a5a2b", "#6b4520", "#a8753a"], band: "#3a2418", top: ["#6a8a3a", "#4f6a2a"], low: ["#4f6e9e", "#3f5f8c"], shoe: "#3a2418", kind: "straw",
            skin: ["#a8724a", "#8a5a36"], eyes: true},
    ita: {hat: ["#22252e"], band: "#22252e", top: ["#e88aa8", "#c86a88"], low: ["#4f6e9e", "#3f5f8c"], shoe: "#26221f", kind: "bare", skin: ["#b8805a", "#97643e"], eyes: true, long: true},
    hendra: {hat: ["#22252e"], band: "#22252e", top: ["#f4f5f7", "#c9ccd4"], low: ["#2a2f3a", "#1d212a"], shoe: "#1d212a", kind: "bare", skin: ["#ecc8a0", "#d0a880"]},
    walker_a: {hat: ["#22252e"], band: "#22252e", top: ["#5aa9e6", "#3a78b8"], low: ["#5a4a3a", "#3f3428"], shoe: "#3a2418", kind: "bare",
               skin: ["#b07a50", "#8f603a"], eyes: true},
    walker_b: {hat: ["#3f8f5a", "#2c6a42", "#6cc37a"], band: "#f1ecd8", top: ["#f1ecd8", "#c9c6b8"], low: ["#8a3a5a", "#6a2a44"], shoe: "#3a2418", kind: "scarf",
               skin: ["#c08a60", "#a06e46"], eyes: true},
    walker_c: {hat: ["#2a2d38", "#1a1c24", "#3a3e4c"], band: "#2a2d38", top: ["#8a5a2b", "#6b4220"], low: ["#3a3d42", "#2a2d32"], shoe: "#2a1c10", kind: "peci",
               skin: ["#9a643c", "#7a4a2a"], eyes: true},
    walker_d: {hat: ["#22252e"], band: "#22252e", top: ["#e0574b", "#b5402f"], low: ["#f1ecd8", "#c9c6b8"], shoe: "#e0574b", kind: "bare",
               skin: ["#d0966a", "#b0784e"], eyes: true, long: true},
    mawar: {hat: ["#c8403a", "#9a2a26", "#e8706a"], band: "#f2c14e", top: ["#e8963c", "#c0741f"], low: ["#5a3a6a", "#3f2850"], shoe: "#3a2418", kind: "scarf",
            skin: ["#b8805a", "#97643e"], eyes: true, dots: "#f8e0a0"},
    jeremy: {hat: ["#7a6a50", "#5a4a34", "#9a8a6a"], band: "#7a6a50", top: ["#5a7aa8", "#3f5f8c"], low: ["#3a4a6a", "#2a3550"], shoe: "#6e4a3a", kind: "flat",
             skin: ["#b8805a", "#97643e"], eyes: true, hair: "#9a8a7a"},
    // the story's people: the postman, the pastor, the imam, the teacher, the doctor, the man from the resort company, and Grandma
    ndruru: {hat: ["#e8822c", "#c0641a", "#f2a050"], band: "#f2d98b", top: ["#e8822c", "#c0641a"], low: ["#2c3a5a", "#1d2840"], shoe: "#1d212a", kind: "cap",
             skin: ["#a8724a", "#8a5a36"], eyes: true},
    lase: {hat: ["#3a3d42"], band: "#3a3d42", top: ["#2a2d38", "#1a1c24"], low: ["#3a3d42", "#26292e"], shoe: "#1d212a", kind: "bare",
           skin: ["#b07a50", "#8f603a"], eyes: true, hair: "#3a3d42"},
    zalukhu: {hat: ["#22252e", "#15171d", "#3a3e4c"], band: "#22252e", top: ["#f4f5f7", "#c9ccd4"], low: ["#3e8f5a", "#2c6a42"], shoe: "#3a2418", kind: "peci",
              skin: ["#9a643c", "#7a4a2a"], eyes: true, hair: "#c9c6b8"},
    ernita: {hat: ["#2a1c18"], band: "#2a1c18", top: ["#b5702f", "#8a5222"], low: ["#3a3d42", "#26292e"], shoe: "#5a2a22", kind: "bare",
             skin: ["#c08a60", "#a06e46"], eyes: true, hair: "#2a1c18", long: true, dots: "#f2d98b"},
    rina: {hat: ["#8fb4d8", "#6a90b8", "#b0d0ec"], band: "#f4f5f7", top: ["#f4f5f7", "#c9ccd4"], low: ["#3aa89a", "#2a8074"], shoe: "#f4f5f7", kind: "scarf",
           skin: ["#d0966a", "#b0784e"], eyes: true},
    budi: {hat: ["#1c2233"], band: "#1c2233", top: ["#2c3e66", "#1d2a48"], low: ["#c9b48a", "#a8946a"], shoe: "#15171d", kind: "bare",
           skin: ["#e0b088", "#c09068"], hair: "#1c2233"},
    aminah: {hat: ["#f1ecd8", "#c9c0a4", "#ffffff"], band: "#c86a88", top: ["#c86a88", "#a04e6a"], low: ["#6b4f2a", "#4a3420"], shoe: "#3a2418", kind: "scarf",
             skin: ["#b07a50", "#8f603a"], eyes: true, dots: "#f8e0a0"},
    halawa: {hat: ["#2c4a7a", "#1d3358", "#4a6a9e"], band: "#f2c14e", top: ["#8fb4d8", "#6a90b8"], low: ["#2c4a7a", "#1d3358"], shoe: "#1d212a", kind: "cap",
             skin: ["#a8724a", "#8a5a36"], eyes: true},
    ahmad: {hat: ["#3a3d42"], band: "#3a3d42", top: ["#dfe6ee", "#aab6c4"], low: ["#3a4150", "#272c38"], shoe: "#2a1c14", kind: "bare",   // Papa: a city shirt, pressed trousers
            skin: ["#b8805a", "#966040"], eyes: true, hair: "#3a3d42"},
  };
  const SW = 32, SH = 36, OX = 7, OY = 8;           // sprite canvas; the layout's feet (8.5, 24) land on (15.5, 32)
  const SPR = {};
  function sprite(o, dir, pose, f, tool) {
    const key = [o, dir, pose, f, tool].join("|");
    if (SPR[key]) return SPR[key];
    const c = canvas2(SW, SH);
    paintFarmer(c.getContext("2d"), OUTFITS[o] || OUTFITS.farmer, dir === "left" || dir === "right" ? "side" : dir, pose, f, tool);
    outline(c);
    if (dir !== "left") return SPR[key] = c;
    const m = canvas2(SW, SH), x = m.getContext("2d");
    x.scale(-1, 1); x.drawImage(c, -SW, 0);
    return SPR[key] = m;
  }
  function outline(c) {                 // a 1-pixel dark outline round the whole figure, tools included
    const x = c.getContext("2d"), d = x.getImageData(0, 0, SW, SH), a = d.data, o = new Uint8ClampedArray(a);
    const on = (i, j) => i >= 0 && j >= 0 && i < SW && j < SH && a[(j * SW + i) * 4 + 3] > 0;
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const k = (j * SW + i) * 4;
      if (!a[k + 3] && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) { o[k] = 16; o[k + 1] = 19; o[k + 2] = 28; o[k + 3] = 255; }
    }
    x.putImageData(new ImageData(o, SW, SH), 0, 0);
  }
  function toolArt(q, t, a) {           // a tool in the right hand; q draws relative to the hand, a = animation phase
    if (t === "can") { q(0, -1, 5, 3, "#7aa6c8"); q(0, 1, 5, 1, "#4f7aa0"); q(1, -2, 3, 1, "#4f7aa0"); q(5, a, 2, 1, "#7aa6c8"); q(7, a ? 2 : -1, 1, 1, "#4f7aa0"); }
    else if (t === "sickle") {
      if (!a) { q(0, -5, 1, 5, "#8a5a2b"); q(-1, -7, 3, 1, "#d7dde2"); q(2, -6, 1, 1, "#d7dde2"); q(-2, -6, 1, 1, "#d7dde2"); }
      else { q(0, 0, 4, 1, "#8a5a2b"); q(4, -1, 1, 3, "#d7dde2"); q(5, 1, 1, 2, "#d7dde2"); }
    } else if (t === "wrench") {
      if (!a) { q(0, -4, 1, 5, "#9aa5af"); q(-1, -5, 3, 1, "#9aa5af"); q(-1, -6, 1, 1, "#9aa5af"); q(1, -6, 1, 1, "#9aa5af"); }
      else { q(0, 0, 5, 1, "#9aa5af"); q(5, -1, 1, 3, "#9aa5af"); q(6, -1, 1, 1, "#9aa5af"); q(6, 1, 1, 1, "#9aa5af"); }
    } else if (t === "meter") { q(0, -2, 4, 5, "#f2c14e"); q(1, -1, 2, 2, "#1d232a"); q(1, -1, 1, 1, a ? "#6cc37a" : "#2f6b3a"); q(1, 3, 1, 3, "#e0574b"); q(2, 3, 1, 2, "#5d6672"); }
    else if (t === "sack") { q(-1, -3, 6, 5, "#e8d9a8"); q(-1, 1, 6, 1, "#c8b080"); q(1, -2, 2, 2, "#6cc37a"); }
    else if (t === "bucket") { q(0, -1, 4, 4, "#8a5a2b"); q(0, -1, 4, 1, "#a8865a"); q(1, -1, 2, 1, "#e8c35a"); if (a) q(4, 2, 1, 1, "#e8c35a"); }
    else if (t === "broom") { q(a ? 0 : -1, -5, 1, 7, "#a8865a"); q(a ? -1 : -3, 2, 4, 2, "#d8c060"); }
    else if (t === "seeds") { q(0, -1, 3, 3, "#c8a060"); q(1, -2, 1, 1, "#8a5a2b"); if (a) q(3, 2, 1, 1, "#e8c35a"); }
    else if (t === "spray") { q(0, -3, 3, 5, "#4f9a3a"); q(1, -4, 1, 1, "#e8ecef"); q(2, -5, 2, 1, "#e8ecef"); if (a) q(4, -6, 1, 1, "#bfe3ff"); }
  }
  function liftArt(q, t) {              // something held over the head
    if (t === "sack") { q(5, -7, 8, 6, "#e8d9a8"); q(5, -2, 8, 1, "#c8b080"); q(8, -6, 2, 2, "#6cc37a"); }
    else { q(4, -5, 10, 4, "#a8865a"); q(4, -5, 10, 1, "#c9a36a"); q(6, -6, 2, 1, "#f8f2e0"); q(9, -6, 2, 1, "#e0574b"); q(12, -6, 1, 1, "#6cc37a"); }
  }
  function paintFarmer(cx, O, view, pose, f, tool) {
    const p0 = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(OX + x, OY + y, w, h); };
    const swap = {[SKIN]: O.skin ? O.skin[0] : SKIN, [SKIN_D]: O.skin ? O.skin[1] : SKIN_D, [HAIR]: O.hair || HAIR};
    const p = (x, y, w, h, c) => p0(x, y, w, h, swap[c] || c);
    const walk = pose === "walk", busy = pose === "use" || pose === "crouch";
    const bob = pose === "crouch" ? 2 : walk && f % 2 === 0 ? -1 : 0;
    const u = (x, y, w, h, c) => p(x, y + bob, w, h, c);          // the upper body rides on the bob
    const H = O.hat, T = O.top, L = O.low, sw = walk ? (f === 1 ? 1 : f === 3 ? -1 : 0) : 0;
    const hand = view === "down" ? [14, 17] : view === "up" ? [14, 15] : busy ? [12, 16] : [9 + sw, 17];
    const q = (x, y, w, h, c) => u(hand[0] + x, hand[1] + y, w, h, c);
    const phase = f % 2;
    if (view === "up" && tool && pose !== "lift") toolArt(q, tool, phase);   // seen from behind: the tool is in front of him
    // legs and shoes
    const top = pose === "crouch" ? 22 : 20;
    if (view !== "side") {
      const lift = walk ? (f === 1 ? [1, 0] : f === 3 ? [0, 1] : [0, 0]) : [0, 0];
      [[5, lift[0]], [10, lift[1]]].forEach(([lx, l], k) => {
        p(lx, top, 3, 23 - top - l, L[0]); p(k ? lx + 2 : lx, top, 1, 23 - top - l, L[1]);
        p(k ? lx : lx - 1, 23 - l, 4, 2, O.shoe);
      });
      if (view === "down") p(8, top, 2, 1, L[1]);
    } else if (walk && f % 2) {
      const [front, back] = f === 1 ? [L[0], L[1]] : [L[1], L[0]];
      p(5, top, 3, 2, back); p(4, 22, 4, 2, O.shoe);
      p(9, top, 3, 3, front); p(10, 23, 4, 2, O.shoe);
    } else { p(7, top, 4, 23 - top, L[0]); p(7, top, 1, 23 - top, L[1]); p(7, 23, 5, 2, O.shoe); }
    // body and arms
    if (view === "side") {
      u(6, 14, 6, 2, T[0]); u(6, 16, 6, 4, L[0]); u(6, 16, 1, 4, L[1]);
      if (O.kind === "straw") { u(9, 14, 1, 2, L[0]); u(10, 14, 2, 2, L[0]); }
      if (pose === "lift") { u(8, 8, 2, 6, T[0]); u(8, 6, 2, 2, SKIN); }
      else if (busy) { u(9, 14, 3, 2, T[1]); u(12, 15, 2, 2, SKIN); }
      else { u(8 + sw, 14, 2, 2, T[1]); u(8 + sw, 16, 2, 2, SKIN); }
    } else {
      u(5, 14, 8, 2, T[0]); u(5, 16, 8, 4, L[0]); u(12, 16, 1, 4, L[1]);
      if (O.kind === "straw") {
        if (view === "down") { u(7, 14, 4, 2, L[0]); u(8, 15, 2, 1, L[1]); u(6, 14, 1, 2, L[0]); u(11, 14, 1, 2, L[0]); u(6, 15, 1, 1, "#f2c14e"); u(11, 15, 1, 1, "#f2c14e"); }
        else { u(6, 14, 1, 1, L[0]); u(7, 15, 1, 1, L[0]); u(11, 14, 1, 1, L[0]); u(10, 15, 1, 1, L[0]); }
      } else if (O.kind === "cap") { if (view === "down") { u(8, 14, 1, 6, T[1]); u(10, 16, 2, 1, T[1]); } u(5, 18, 8, 1, "#f2d98b"); }
      else if (O.kind === "night") { for (const y of [15, 17, 19]) u(5, y, 8, 1, "#f4f5f7"); if (view === "down") for (const y of [14, 16, 18]) u(8, y, 1, 1, "#5a82b3"); }
      else if (O.dots) { for (const [a, b] of [[6, 14], [10, 14], [8, 15], [6, 17], [11, 17], [8, 18]]) u(a, b, 1, 1, O.dots); }
      else if (O.kind === "hard") { u(6, 16, 1, 4, "#f2c230"); u(11, 16, 1, 4, "#f2c230"); }
      if (pose === "lift") { u(3, 8, 2, 7, T[0]); u(13, 8, 2, 7, T[0]); u(3, 6, 2, 2, SKIN); u(13, 6, 2, 2, SKIN); }
      else {
        const la = busy ? 1 : sw, ra = busy ? 1 : -sw;
        u(3, 14, 2, 2 + Math.max(0, la), T[0]); u(3, 16 + la, 2, 2, SKIN);
        u(13, 14, 2, 2 + Math.max(0, ra), T[0]); u(13, 16 + ra, 2, 2, SKIN);
      }
    }
    // head
    if (view === "down") {
      u(4, 6, 10, 1, HAIR); u(4, 7, 2, 1, HAIR); u(6, 7, 6, 1, SKIN); u(8, 7, 1, 1, HAIR); u(12, 7, 2, 1, HAIR);
      u(4, 8, 4, 1, INK); u(8, 8, 2, 1, SKIN); u(10, 8, 4, 1, INK);
      u(4, 9, 1, 1, INK); u(5, 9, 1, 1, GLASS); u(6, 9, 2, 1, INK); u(8, 9, 2, 1, SKIN); u(10, 9, 2, 1, INK); u(12, 9, 1, 1, GLASS); u(13, 9, 1, 1, INK);
      u(4, 10, 4, 1, INK); u(8, 10, 2, 1, SKIN); u(10, 10, 4, 1, INK);
      u(4, 11, 1, 1, HAIR); u(5, 11, 8, 1, SKIN); u(5, 11, 1, 1, BLUSH); u(12, 11, 1, 1, BLUSH); u(13, 11, 1, 1, HAIR);
      u(5, 12, 8, 1, SKIN); u(8, 12, 2, 1, LIP); u(6, 13, 6, 1, SKIN_D);
    } else if (view === "up") {
      u(4, 6, 10, 7, HAIR); u(6, 7, 3, 1, HAIR_L); u(5, 8, 1, 2, HAIR_L); u(4, 9, 1, 1, INK); u(13, 9, 1, 1, INK); u(6, 13, 6, 1, SKIN_D);
    } else {
      u(5, 6, 8, 1, HAIR); u(5, 7, 4, 1, HAIR); u(9, 7, 4, 1, SKIN);
      u(5, 8, 3, 1, HAIR); u(8, 8, 1, 1, SKIN); u(9, 8, 5, 1, INK);
      u(5, 9, 2, 1, HAIR); u(7, 9, 1, 1, SKIN_D); u(8, 9, 2, 1, INK); u(10, 9, 1, 1, GLASS); u(11, 9, 1, 1, INK); u(12, 9, 1, 1, GLASS); u(13, 9, 1, 1, INK);
      u(5, 10, 2, 1, HAIR); u(7, 10, 3, 1, SKIN); u(10, 10, 4, 1, INK); u(14, 10, 1, 1, SKIN);
      u(5, 11, 1, 1, HAIR); u(6, 11, 8, 1, SKIN); u(11, 11, 1, 1, BLUSH); u(6, 12, 7, 1, SKIN); u(12, 12, 1, 1, LIP); u(7, 13, 5, 1, SKIN_D);
    }
    if (O.eyes) {                      // no glasses: plain eyes
      if (view === "down") { u(4, 8, 1, 3, O.hair || HAIR); u(13, 8, 1, 3, O.hair || HAIR); u(5, 8, 8, 3, swap[SKIN]); u(6, 9, 1, 2, INK); u(11, 9, 1, 2, INK); u(6, 8, 2, 1, swap[SKIN_D]); u(10, 8, 2, 1, swap[SKIN_D]); }
      else if (view === "side") { u(8, 8, 6, 3, swap[SKIN]); u(11, 9, 1, 2, INK); u(10, 8, 2, 1, swap[SKIN_D]); }
    }
    // hat
    if (O.kind === "scarf") {          // a headscarf, draped to the shoulders
      if (view === "up") { u(3, 4, 12, 10, H[0]); u(4, 5, 2, 7, H[2]); }
      else if (view === "side") { u(4, 4, 10, 3, H[0]); u(4, 7, 4, 7, H[0]); u(5, 13, 7, 2, H[1]); u(5, 5, 6, 1, H[2]); }
      else { u(3, 4, 12, 3, H[0]); u(3, 7, 2, 7, H[0]); u(13, 7, 2, 7, H[0]); u(5, 13, 8, 2, H[1]); u(5, 4, 8, 1, H[2]); u(8, 14, 2, 1, O.band); }
      u(4, 2, 10, 2, H[0]); u(6, 1, 6, 1, H[0]);
    } else if (O.kind === "peci") {    // a black peci cap
      u(4, 3, 10, 3, H[0]); u(4, 3, 10, 1, H[2]); u(4, 5, 10, 1, H[1]);
    } else if (O.kind === "hard") {    // a hard hat
      u(5, 1, 8, 4, H[0]); u(6, 1, 6, 1, H[2]); u(8, 1, 2, 4, H[2]); u(3, 5, 12, 1, H[1]); if (view === "side") u(12, 4, 4, 2, H[1]);
    } else if (O.kind === "bare") {    // no hat: just hair (a ponytail or long hair if O.long)
      u(4, 4, 10, 3, HAIR); u(5, 3, 8, 1, HAIR); u(4, 7, 1, 3, HAIR); u(13, 7, 1, 3, HAIR);
      if (O.long) { if (view === "up") u(5, 7, 8, 7, HAIR); else if (view === "side") u(4, 7, 3, 7, HAIR); else { u(3, 7, 2, 6, HAIR); u(13, 7, 2, 6, HAIR); } }
    } else if (O.kind === "caping") {  // a wide conical straw hat
      u(8, 0, 2, 1, H[2]); u(6, 1, 6, 1, H[0]); u(4, 2, 10, 1, H[0]); u(2, 3, 14, 1, H[2]); u(0, 4, 18, 1, H[0]); u(0, 5, 18, 1, H[1]); u(7, 1, 1, 1, H[1]); u(10, 2, 1, 1, H[1]);
    } else if (O.kind === "flat") {    // a tweed flat cap
      u(4, 3, 10, 3, H[0]); u(5, 3, 8, 1, H[2]); u(view === "side" ? 10 : 3, 5, view === "side" ? 6 : 12, 1, H[1]);
    } else if (O.kind === "straw") {
      u(6, 0, 6, 1, H[2]); u(5, 1, 8, 2, H[0]); u(12, 1, 1, 2, H[1]); u(7, 1, 1, 1, H[1]); u(10, 2, 1, 1, H[1]); u(5, 3, 8, 1, O.band);
      u(1, 4, 16, 1, H[0]); u(3, 4, 12, 1, H[2]); u(1, 5, 16, 1, H[1]); u(4, 4, 1, 1, H[1]); u(13, 4, 1, 1, H[1]);
    } else if (O.kind === "cap") {
      u(4, 1, 10, 4, H[0]); u(5, 1, 8, 1, H[2]);
      if (view === "down") { u(8, 2, 2, 2, O.band); u(3, 5, 12, 1, H[1]); }
      else if (view === "side") { u(9, 2, 2, 2, O.band); u(12, 4, 5, 2, H[1]); }
      else u(7, 5, 4, 1, H[1]);
    } else {
      u(4, 1, 10, 3, H[0]); u(6, 0, 6, 1, H[0]); u(4, 4, 10, 2, O.band); u(7, 2, 1, 1, "#f2d98b");
      if (view === "side") { u(2, 1, 2, 3, H[1]); u(1, 4, 2, 2, "#f4f5f7"); } else { u(13, 0, 2, 2, H[0]); u(14, 1, 2, 3, H[1]); u(15, 4, 2, 2, "#f4f5f7"); }
    }
    if (pose === "lift") liftArt(u, tool);
    else if (view !== "up" && tool) toolArt(q, tool, phase);
  }

  // ------------------------------------------------------------------ what is in the way
  const CELL = 4;
  const village = () => scene === "village";
  const indoor = () => scene.startsWith("in:");
  const riding = () => !indoor() && !!(S && S.farm.vehicles && S.farm.vehicles.includes("bike"));   // update 5: the motorbike, outdoors
  const hasCar = () => !!(S && S.farm.vehicles && S.farm.vehicles.includes("car"));
  let GW = Math.ceil(WORLD_W / CELL), GHT = Math.ceil(WORLD_H / CELL);
  let rects = [], grid = new Uint8Array(GW * GHT), solidKey = "";
  function houseBox(L) {                 // the farmhouse footprint for level L, in the home plot
    if (L <= 2) return [[L === 1 ? 182 : 178, 32, L === 1 ? 44 : 52, 44]];
    if (L === 3) return [[166, 22, 76, 54]];
    if (L === 4) return [[158, 14, 92, 62], [260, 26, 20, 54]];
    const b = [[150, 8, 112, 72], [140, 40, 3, 46], [282, 40, 3, 46]];
    if (L >= 6) b.push([262, 26, 22, 52]);
    if (L >= 8) b.push([84, 6, 52, 46]);
    if (L >= 9) b.push([286, 6, 30, 54]);
    return b;
  }
  const doorY = L => L <= 4 ? 76 : 80;
  function solids() {
    const out = [], f = S.farm, add = (ox, oy, list) => list.forEach(([x, y, w, h]) => out.push([ox + x, oy + y, w, h]));
    S.houses.forEach((h, i) => {
      if (animOf("house", i)) return;
      const [ox, oy] = ghXY(i);
      add(ox, oy, [[70, 42, 238, 2], [70, 190, 238, 2], [70, 42, 2, 124], [70, 186, 2, 6], [306, 42, 2, 124], [306, 186, 2, 6],
                   [6, 58, 26, 44], [36, 104, 9, 9], [40, 120, 18, 26], [6, 120, 28, 12], [53, 28, 4, 6]]);
      for (const y of BED_Y) add(ox, oy, [[BED_X0 - 2, y - 1, BED_X1 - BED_X0 + 4, 20]]);
    });
    const [hx, hy] = plotXY("home"), d = f.style.decor;
    add(hx, hy, houseBox(f.level));
    add(hx, hy, [[10, 88, 64, 58], [268, 86, 18, 14], [227, 101, 77, 4], [302, 101, 2, 48], [227, 101, 2, 13], [227, 129, 2, 20], [227, 144, 77, 5], [232, 106, 68, 36]]);
    if (d.includes("decor:fountain")) add(hx, hy, [[171, 99, 18, 18]]);
    if (d.includes("decor:windmill")) add(hx, hy, [[95, 64, 6, 22]]);
    if (f.today.merchant) add(hx, hy, [[124, 112, 46, 30]]);
    if (f.shroom && f.shroom.built) add(hx, hy, [[8, 18, 68, 34]]);            // the mushroom house
    const W = {bench: [[176, 147, 18, 6]], lumbung: [[238, 166, 40, 26]], hives: [[306, 114, 12, 38]], lamp: [[214, 188, 4, 4]],
               solar_pole: [[91, 108, 4, 4]], weather_mast: [[122, 78, 6, 6]], ditch: [[140, 193, 56, 8], [212, 193, 108, 8]],
               shade_trees: [16, 40, 64, 88, 112].map(x => [x, 199, 4, 4])};
    for (const w of f.world || []) if (W[w]) add(hx, hy, W[w]);
    if (f.order) add(hx, hy, [[22, 150, 60, 28], [84, 120, 34, 26]]);
    for (const [pid, [pl, x0, y0, w, h]] of Object.entries(PEN_RECT)) {
      if (!f.land.includes(pl) || !f.ranch[pid]) continue;
      const [ox, oy] = plotXY(pl), gx = x0 + w / 2;
      if (pid === "pond") { add(ox, oy, [[x0 + 12, y0 + 18, w - 24, h - 34], [x0 + w - 31, y0 + 8, 4, 14]]); continue; }
      add(ox, oy, [[x0, y0, w, 6], [x0, y0, 2, h], [x0 + w - 2, y0, 2, h], [x0, y0 + h - 6, gx - 8 - x0, 6], [gx + 8, y0 + h - 6, x0 + w - gx - 8, 6]]);
      if (pid === "orchard") { for (let i = 0; i < Math.min(6, f.ranch[pid].n); i++) add(ox, oy, [[x0 + 38 + (i % 3) * 110, y0 + 48 + Math.floor(i / 3) * 90, 4, 4]]); continue; }
      add(ox, oy, [{coop: [x0 + 8, y0 + 10, 50, 40], pigs: [x0 + 8, y0 + 10, 46, 34], barn: [x0 + 10, y0 + 10, 96, 58], pasture: [x0 + 10, y0 + 10, 50, 32]}[pid],
                   [x0 + w - 44, y0 + 14, 34, 8]]);
    }
    if (typeof Decor !== "undefined") out.push(...Decor.solids());   // decorations that stand on the ground (decor.js)
    return out;
  }
  function rebuild() {
    const f = S.farm;
    if (indoor()) {                      // a room: its walls and its furniture
      const key = "in:" + Interior.key();
      if (solidKey === key) return;
      solidKey = key; rects = Interior.solids(); GW = Math.ceil(Interior.W() / CELL); GHT = Math.ceil(Interior.H() / CELL); grid = new Uint8Array(GW * GHT);
      stamp();
      return;
    }
    if (village()) {                     // the village: its land, rivers and forest, plus its buildings
      if (solidKey === "village") return;
      solidKey = "village"; rects = Village.solids(); GW = Village.W / CELL; GHT = Village.H / CELL; grid = new Uint8Array(GW * GHT);
      const m = Village.mask();
      for (let j = 0; j < GHT; j++) for (let i = 0; i < GW; i++) if (m[j * GW + i] || m[j * GW + Math.max(0, i - 1)] || m[j * GW + Math.min(GW - 1, i + 1)]) grid[j * GW + i] = 1;
      stamp();
      return;
    }
    const key = JSON.stringify([f.land, S.houses.length, S.houses.map((_, i) => !!animOf("house", i)), Object.keys(f.ranch), f.ranch.orchard && f.ranch.orchard.n,
                                f.level, !!f.today.merchant, !!f.order, f.style.decor, f.world, f.shroom && f.shroom.built]);
    if (key === solidKey) return;
    solidKey = key; rects = solids(); GW = Math.ceil(WORLD_W / CELL); GHT = Math.ceil(WORLD_H / CELL); grid = new Uint8Array(GW * GHT);
    stamp();
  }
  function stamp() {
    const WW = sceneW(), WH = sceneH();
    for (let j = 0; j < GHT; j++) for (let i = 0; i < GW; i++) { const x = i * CELL + 2, y = j * CELL + 2; if (x < 4 || x > WW - 4 || y < 3 || y > WH - 1) grid[j * GW + i] = 1; }
    for (const [rx, ry, rw, rh] of rects) {             // a cell is blocked when the feet, standing at its centre, touch a solid
      const i0 = Math.max(0, Math.floor((rx - 6) / CELL) + 1), i1 = Math.min(GW - 1, Math.ceil((rx + rw + 2) / CELL) - 1);
      const j0 = Math.max(0, Math.floor((ry - 3) / CELL) + 1), j1 = Math.min(GHT - 1, Math.ceil((ry + rh + 1) / CELL) - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[j * GW + i] = 1;
    }
    if (P.ready && hit(P.x, P.y)) unstick();
  }
  function hit(x, y) {                  // the feet: 8 x 4 pixels
    if (x < 4 || x > sceneW() - 4 || y < 3 || y > sceneH() - 1) return true;
    if (village() && (Village.blocked(x, y) || Village.blocked(x - 3, y) || Village.blocked(x + 3, y))) return true;
    for (const [rx, ry, rw, rh] of rects) if (x + 4 > rx && x - 4 < rx + rw && y + 1 > ry && y - 3 < ry + rh) return true;
    return false;
  }
  const cellOf = (x, y) => Math.max(0, Math.min(GHT - 1, Math.floor(y / CELL))) * GW + Math.max(0, Math.min(GW - 1, Math.floor(x / CELL)));
  const centre = c => [(c % GW) * CELL + 2, Math.floor(c / GW) * CELL + 2];
  function nearestFree(x, y, maxR = 60) {
    const c0 = cellOf(x, y);
    if (!grid[c0]) return c0;
    const i0 = c0 % GW, j0 = Math.floor(c0 / GW);
    for (let r = 1; r <= maxR; r++) {
      let best = -1, bd = Infinity;
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= GW || j >= GHT || grid[j * GW + i]) continue;
        const d = Math.hypot(i * CELL + 2 - x, j * CELL + 2 - y);
        if (d < bd) { bd = d; best = j * GW + i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  function unstick() { const c = nearestFree(P.x, P.y); if (c >= 0) [P.x, P.y] = centre(c); }

  function findPath(tx, ty) {           // A* over the 4-pixel grid, no corner cutting, then straightened
    let s = cellOf(P.x, P.y);
    if (grid[s]) s = nearestFree(P.x, P.y);
    const e = nearestFree(tx, ty);
    if (s < 0 || e < 0) return null;
    const N = GW * GHT, gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const ei = e % GW, ej = Math.floor(e / GW), hh = c => { const dx = Math.abs(c % GW - ei), dy = Math.abs(Math.floor(c / GW) - ej); return dx + dy - 0.59 * Math.min(dx, dy); };
    const heap = [[hh(s), s]];
    const push = it => { heap.push(it); let k = heap.length - 1; while (k) { const pk = (k - 1) >> 1; if (heap[pk][0] <= it[0]) break; heap[k] = heap[pk]; k = pk; } heap[k] = it; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[k] = heap[c]; k = c; } heap[k] = last; } return top; };
    gs[s] = 0;
    let n = 0;
    while (heap.length && n++ < 150000) {
      const [, c] = pop();
      if (done[c]) continue;
      done[c] = 1;
      if (c === e) break;
      const ci = c % GW, cj = Math.floor(c / GW);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GHT) continue;
        const nc = nj * GW + ni;
        if (grid[nc] || done[nc] || (di && dj && (grid[cj * GW + ni] || grid[nj * GW + ci]))) continue;
        const ng = gs[c] + (di && dj ? 1.41 : 1);
        if (ng < gs[nc]) { gs[nc] = ng; from[nc] = c; push([ng + hh(nc), nc]); }
      }
    }
    if (!done[e]) return null;
    const cells = [];
    for (let c = e; c !== -1; c = from[c]) cells.unshift(centre(c));
    const pts = [[P.x, P.y], ...cells.slice(1)], out = [];
    for (let i = 0; i < pts.length - 1;) {                 // straighten: skip points we can see past
      let j = i + 1;
      while (j + 1 < pts.length && j - i < 48 && clear(pts[i], pts[j + 1])) j++;
      out.push(pts[j]); i = j;
    }
    return out;
  }
  function clear(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 2);
    for (let k = 1; k <= n; k++) if (hit(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return false;
    return true;
  }

  // ------------------------------------------------------------------ things you can use, and how
  const FIELD = [t("P-201 shaft turning when its contactor is in"), t("Stock tank A at normal strength"), t("Zone 2 drippers all dripping evenly"),
                 t("Zone 3 drippers all dripping evenly"), t("Zone 4 laterals intact (no wet patch)"), t("Main line dry outside (no burst)"),
                 t("Vent moves when its motor runs"), t("Shade net moves when its motor runs"), t("Fog pump inlet pressure normal"),
                 t("Refill valve passes water when open"), t("Rain sensor dry and its wiring intact"), t("Strainer before the zone header clean"),
                 t("Return line quiet with XV-301 closed")];
  const FAULT_AT = {p201_trip: "pump", ft201_reads_high: "pump", burst_pipe: "pipe", blocked_line: "strainer", xv301_passing: "valve",
                    stock_a_empty: "jugA", stock_a_weak: "jugA", acid_empty: "jugC", ph_b_drift: "tank", ec_reads_high: "tank",
                    z2_partly_clogged: "bed1", z3_clogged: "bed2", z4_leak: "bed3", vent_stuck: "vent", f602_trip: "fans",
                    pad_sump_low: "pad", st101_break: "sensors", rain_wire_break: "sensors", tt501_break: "thermo", tt501_reads_low: "thermo"};
  const DEV = {tank: [t("tank T-201"), "feed"], jugA: [t("stock jug A"), "feed"], jugB: [t("stock jug B"), "feed"], jugC: [t("the acid jug"), "feed"],
               pump: [t("pump P-201"), "water"], pipe: [t("the main line"), "water"], strainer: [t("the strainer"), "water"], valve: [t("valve XV-301"), "water"],
               bed0: [t("bed 1"), "bed"], bed1: [t("bed 2"), "bed"], bed2: [t("bed 3"), "bed"], bed3: [t("bed 4"), "bed"], thermo: [t("the thermometer"), "climate"],
               sensors: [t("the weather sensors"), "climate"], vent: [t("the roof vent"), "climate"], fans: [t("the fans"), "climate"], pad: [t("the pad wall"), "climate"]};
  const JUGS = [t("jug A"), t("jug B"), t("the acid jug")];
  const PET = {hen: [t("Let the hen sleep"), t("Pet the hen"), t("Say hello to the hen")], pig: [t("Let the pig sleep"), t("Pet the pig"), t("Say hello to the pig")],
               cow: [t("Let the cow sleep"), t("Pet the cow"), t("Say hello to the cow")], sheep: [t("Let the sheep sleep"), t("Pet the sheep"), t("Say hello to the sheep")]};
  const fxd = (v, d) => v == null || isNaN(v) ? "--" : I18N.dec(v, d);   // fx(), with the language's decimal mark
  const notes = {};                      // what the multimeter found, per greenhouse, while a fault is being hunted
  const ASM_OF = {tank: "t201", jugA: "tka", jugB: "tkb", jugC: "tkac", pump: "p201", pipe: "main", strainer: "strainer", valve: "xv301",
                  bed0: "z1", bed1: "z2", bed2: "z3", bed3: "z4", thermo: "sbox", sensors: "wx", vent: "vent", fans: "fans", pad: "pad"};   // its part in the scene window
  const panel = (dev, i) => () => DEV[dev][1] === "bed" ? openPop("bed", i, +dev.slice(3)) : openPop(DEV[dev][1], i);
  function readings(i, dev) {           // [text, ok] rows: what you see on site next to what the PLC says
    const hs = S.houses[i], fd = hs.field, m = fd.meter, p = hs.plc, ck = fd.checks;
    const cmp = (lab, a, b, tol, d, u = "") => [t("{label}: meter {a}{unit} · PLC {b}{unit}", {label: lab, a: fxd(a, d), b: fxd(b, d), unit: u}), Math.abs(a - b) <= tol];
    const jug = (n, v) => [t("{jug}: {pct} % full", {jug: n, pct: fxd(v * 100, 0)}), v > 0.05];
    if (dev === "tank") return [cmp(t("Level"), m.level, p.level, 5, 0, " %"), cmp("EC", m.ec, p.ec, 0.25, 2), cmp("pH", m.ph, p.ph, 0.25, 2), [FIELD[9], ck[9]]];
    if (dev === "pump") return [[FIELD[0], ck[0]], cmp(t("Flow"), m.flow, p.flow, Math.max(200, m.flow * 0.15), 0, " L/h"), cmp(t("Pressure"), m.press, p.press, 0.3, 2, " bar")];
    if (dev === "jugA") return [jug(t("Jug A"), fd.jugs[0]), [FIELD[1], ck[1]]];
    if (dev === "jugB") return [jug(t("Jug B"), fd.jugs[1])];
    if (dev === "jugC") return [jug(t("Acid jug"), fd.jugs[2])];
    if (dev.startsWith("bed")) { const z = +dev.slice(3); return [[t("Drip line: {v} L/h", {v: fd.drip[z]}), true], ...(z ? [[FIELD[1 + z], ck[1 + z]]] : [])]; }
    if (dev === "pipe") return [[FIELD[5], ck[5]]];
    if (dev === "strainer") return [[FIELD[11], ck[11]]];
    if (dev === "valve") return [[FIELD[12], ck[12]]];
    if (dev === "thermo") return [cmp(t("Air"), m.t_in, p.t_in, 1.5, 1, " °C"), [t("Sensor cable intact"), !fd.wires.includes("temp")]];
    if (dev === "sensors") return [[FIELD[10], ck[10]], [t("Wind sensor cable intact"), !fd.wires.includes("wind")]];
    if (dev === "vent") return [[FIELD[6], ck[6]]];
    if (dev === "fans") return [[t("Every fan runs when it is called"), !fd.fan_trip.some(Boolean)]];
    return [[t("Pad wall wet while cooling"), !fd.pad_dry]];
  }
  function inspect(i, dev, x, y) {
    const rows = readings(i, dev), tr = S.farm.trouble;
    card(x, y, DEV[dev][0].toUpperCase(), rows);
    sfx2.beep(rows.every(r => r[1]));
    if (tr && tr.house === i) {
      const key = JSON.stringify([tr.kind, tr.item, tr.title]);
      if (!notes[i] || notes[i].key !== key) notes[i] = {key, list: []};
      notes[i].list = notes[i].list.filter(n => n.dev !== dev).concat({dev, rows});
      if (pop && pop.h === i) renderPop();
    }
  }
  function devVerb(i, dev, normal, x, y) {
    const f = S.farm, rep = f.repairs.find(r => r.house === i && FAULT_AT[r.fault] === dev);
    if (rep) return rep.missing.length
      ? {verb: t("Needs {items}", {items: rep.missing.map(nameOf).join(", ")}), run: panel(dev, i)}
      : {verb: t("Repair: {fault}", {fault: FT[rep.fault].title}), tool: "wrench", pose: "use", ms: 600, spark: true, run: () => Games.play(rep.fault, i)};
    if (f.trouble && f.trouble.house === i) return {verb: t("Inspect {device}", {device: DEV[dev][0]}), tool: "meter", pose: "use", ms: 800,
      run: () => window.Diagnose ? Diagnose.open(i, ASM_OF[dev]) : inspect(i, dev, x, y)};
    return normal;
  }
  const check = (i, dev, x, y, extra) => () => { card(x, y, DEV[dev][0].toUpperCase(), readings(i, dev)); panel(dev, i)(); if (extra) extra(); };

  let thingCache = null, thingT = 0;
  function things() {
    if (thingCache && now() - thingT < 120) return thingCache;
    if (village()) { thingCache = Village.things(); thingT = now(); return thingCache; }
    if (indoor()) { thingCache = Interior.things(); thingT = now(); return thingCache; }
    const out = [], f = S.farm, add = (key, r, o) => out.push({key, r, ...o});
    S.houses.forEach((hs, i) => {
      if (animOf("house", i)) return;
      const [ox, oy] = ghXY(i), fd = hs.field, R4 = (x, y, w, h) => [ox + x, oy + y, w, h];
      const dev = (k, r, normal) => { const c = [r[0] + r[2] / 2, r[1]]; add(`${k}:${i}`, r, devVerb(i, k, normal || {verb: t("Check {device}", {device: DEV[k][0]}), pose: "use", tool: "meter", ms: 500, run: check(i, k, ...c)}, ...c)); };
      for (let z = 0; z < 4; z++) {
        const zo = hs.zones[z], r = R4(BED_X0, BED_Y[z], BED_X1 - BED_X0, 18), short = armed && shortName(armed.crop);
        let v;
        if (zo.locked) v = {verb: t("Build this bed"), run: () => openPop("bed", i, z)};
        else if (zo.stage === "ripe") v = {verb: t("Harvest"), tool: "sickle", pose: "use", ms: 600, run: () => send({cmd: "harvest", house: i, zone: z})};
        else if (zo.pest) v = f.parts.neem ? {verb: t("Spray neem oil"), tool: "spray", pose: "use", ms: 700, run: () => send({cmd: "spray", house: i, zone: z})}
                                           : {verb: t("Pests! Needs neem oil"), run: () => openPop("bed", i, z)};
        else if (zo.stage === "dead") v = {verb: t("Clear the dead crop"), tool: "sickle", pose: "use", ms: 600, run: () => send({cmd: "harvest", house: i, zone: z})};
        else if (!zo.crop) v = armed ? {verb: t("Plant {crop}", {crop: short}), tool: "seeds", pose: "crouch", ms: 600, run: () => plantArmed(i, z)}
                                     : {verb: t("Pick a seed first"), run: () => { toast(t("Pick a seed in the bar below, then plant it")); openPop("bed", i, z); }};
        else if (zo.deficit > 30) v = {verb: t("Water by hand"), tool: "can", pose: "use", ms: 900, pour: true, run: () => send({cmd: "water", house: i, zone: z})};
        else v = {verb: t("Check the {crop}", {crop: shortName(zo.crop).toLowerCase()}), run: () => openPop("bed", i, z)};
        add(`bed:${i}:${z}`, r, z && !zo.locked ? devVerb(i, "bed" + z, v, r[0] + 100, r[1]) : v);
      }
      dev("tank", R4(6, 58, 26, 44), {verb: t("Read the sight glass"), pose: "use", ms: 400, run: check(i, "tank", ox + 19, oy + 56)});
      ["jugA", "jugB", "jugC"].forEach((k, j) => {
        const lvl = fd.jugs[j], name = JUGS[j], need = j === 2 ? "acid" : "fertilizer";
        dev(k, R4(6 + j * 10, 120, 8, 12), lvl < 0.9
          ? (f.parts[need] ? {verb: t("Refill {jug}", {jug: name}), tool: "sack", pose: "lift", ms: 900, run: () => send({cmd: "refill", house: i, tank: ["a", "b", "acid"][j]})}
                           : {verb: t("Refill {jug}: needs {item}", {jug: name, item: nameOf(need)}), run: () => { mtab = "tools"; openPop("market"); }})
          : undefined);
      });
      dev("pump", R4(34, 102, 12, 12));
      dev("valve", R4(38, 64, 5, 30));
      dev("strainer", R4(62, 58, 8, 10));
      if (fd.burst || f.repairs.some(r => r.house === i && r.fault === "burst_pipe")) dev("pipe", R4(46, 104, 22, 10));
      add(`cab:${i}`, R4(40, 120, 18, 26), {verb: t("Open the PLC cabinet"), pose: "use", ms: 400, run: () => openPop("cabinet", i)});
      dev("thermo", R4(186, 54, 8, 4));
      dev("sensors", R4(50, 20, 12, 14));
      dev("vent", R4(294, 36, 14, 10));
      if (has("cool")) { dev("fans", R4(300, 60, 8, 92)); dev("pad", R4(72, 52, 5, 110)); }
    });
    for (let i = S.houses.length; i < 3; i++) {
      const pid = HOUSE_PLOTS[i];
      if (!f.land.includes(pid) || animOf("house", i)) continue;
      const [ox, oy] = ghXY(i);
      add(`lot:${i}`, [ox + 150, oy + 90, 80, 40], {verb: t("Look at this lot"), run: () => openPop("lot", i)});
    }
    // the homestead
    const [hx, hy] = plotXY("home"), m = S.clock_min, late = m >= 18 * 60 || m < 5 * 60, H = (x, y, w, h) => [hx + x, hy + y, w, h];
    add("door", H(196, doorY(f.level) - 2, 16, 6), {verb: late ? t("Go inside (time for bed)") : t("Go inside"), run: () => travel("in:home")});
    add("market", H(10, 88, 64, 58), {verb: t("Market stall"), run: () => openPop("market")});
    if (f.shroom && (f.shroom.built || f.level >= META.shroom_build.level))
      add("shroom", H(10, 6, 64, 46), {verb: f.shroom.built ? (f.shroom.ready ? t("Pick the mushrooms") : t("Mushroom house")) : t("Build a mushroom house"), pose: "use", ms: 300, run: () => openPop("shroom")});
    add("well", H(268, 86, 18, 14), {verb: t("Drink from the well"), pose: "crouch", ms: 700, run: () => { sfx2.splash(); card(hx + 277, hy + 84, t("THE WELL"), [[t("Cool, clean water. Ahh!"), true]]); }});
    if (f.today.merchant) add("merchant", H(124, 112, 46, 30), {verb: t("Talk to the merchant"), run: () => openPop("merchant")});
    if (f.order) {
      const o = f.order, can = o.product && f.produce[o.product] > 0;
      add("order", H(84, 120, 34, 26), can ? {verb: t("Deliver {product}", {product: PRODUCT[o.product][0].toLowerCase()}), tool: "basket", pose: "lift", ms: 700, run: () => send({cmd: "deliver"})}
                                         : {verb: t("Read the buyer's order"), run: () => openPop("order")});
    }
    if (f.style.decor.includes("decor:dog")) add("dog", H(214, 86, 16, 12), {verb: t("Pat the dog"), pose: "crouch", ms: 700, run: () => { heart(hx + 222, hy + 84); sfx2.bark(); }});
    // pens, the pond and the grove
    for (const [pid, [pl, x0, y0, w, h]] of Object.entries(PEN_RECT)) {
      if (!f.land.includes(pl)) continue;
      const [ox, oy] = plotXY(pl), pen = f.ranch[pid], X = ox + x0, Y = oy + y0, title = META.pens[pid].title, An = META.animals[META.pens[pid].animal];
      const A = (act, extra = {}) => () => send({cmd: "animals", action: act, pen: pid, ...extra});
      const look = {verb: t("Check the {pen}", {pen: title.toLowerCase()}), run: () => openPop("pen", 0, pid)};
      if (!pen) { add(`pen:${pid}`, [X + w / 2 - 32, Y + h / 2 - 12, 64, 24], {verb: t("Build the {pen}", {pen: title.toLowerCase()}), run: () => openPop("pen", 0, pid)}); continue; }
      const feed = META.parts.find(p => p.id === An.feed);
      const feedVerb = (label, tool = "bucket") => pen.feed < 85 && pen.n
        ? (f.parts[An.feed] ? {verb: label, tool, pose: "use", ms: 800, run: A("feed")} : {verb: t("{action}: needs {item}", {action: label, item: feed ? feed.title : t("feed")}), run: () => { mtab = "ranch"; openPop("market"); }})
        : null;
      if (pid === "pond") {
        add(`feed:${pid}`, [X + w - 34, Y + 6, 10, 16], feedVerb(t("Feed the catfish")) || look);
        add(`water:${pid}`, [X + 12, Y + 18, w - 24, h - 34], pen.ready ? {verb: t("Net the catfish"), tool: "basket", pose: "lift", ms: 900, run: A("collect")}
          : pen.clean < 70 && pen.n ? {verb: t("Clean the pond"), tool: "broom", pose: "use", ms: 900, run: A("clean")} : look);
        continue;
      }
      if (pid === "orchard") {
        for (let k = 0; k < 6; k++) {
          const tx = X + 40 + (k % 3) * 110, ty = Y + 50 + Math.floor(k / 3) * 90;
          add(`tree:${k}`, [tx - 10, ty - 10, 20, 20], k >= pen.n ? {verb: t("Plant a mango tree"), run: () => openPop("pen", 0, pid)}
            : pen.ready ? {verb: t("Pick mangoes"), tool: "basket", pose: "lift", ms: 800, run: A("collect")}
            : feedVerb(t("Fertilise the trees"), "sack") || (pen.clean < 70 ? {verb: t("Pull the weeds"), pose: "crouch", ms: 800, run: A("clean")} : look));
        }
        continue;
      }
      add(`feed:${pid}`, [X + w - 44, Y + 14, 34, 8], feedVerb(t("Fill the feeder")) || look);
      const spot = {coop: [10, 58, 24, 12], barn: [110, 14, 70, 14], pasture: [64, 18, 74, 12], pigs: [10, 54, 66, 10]}[pid];
      if (pen.ready) add(`get:${pid}`, [X + spot[0], Y + spot[1], spot[2], spot[3]], {verb: t("Collect {product}", {product: PRODUCT[An.product][0].toLowerCase()}), tool: "basket", pose: "lift", ms: 700, run: A("collect")});
      const door = {coop: [26, 42, 12, 10], pigs: [25, 40, 12, 8], barn: [46, 56, 24, 12], pasture: [28, 36, 14, 8]}[pid];
      add(`shed:${pid}`, [X + door[0], Y + door[1], door[2], door[3]], pen.sick && f.parts.vet_kit ? {verb: t("Treat the sick ones"), tool: "spray", pose: "use", ms: 900, run: A("treat")}
        : pen.clean < 70 ? {verb: t("Muck out"), tool: "broom", pose: "use", ms: 900, run: A("clean")} : look);
      const kind = {coop: "hen", pigs: "pig", barn: "cow", pasture: "sheep"}[pid];
      for (const a of AG[pid] || []) {
        const ax = ox + a.x, ay = oy + a.y;
        add(`pet:${pid}:${a.i}`, [ax - 7, ay - 10, 14, 10], a.act === "sleep" ? {verb: PET[kind][0], run: () => {}}
          : !pen.petted ? {verb: PET[kind][1], pose: "crouch", ms: 800, run: () => { send({cmd: "animals", action: "pet", pen: pid}); heart(ax, ay - 14); }}
          : {verb: PET[kind][2], pose: "crouch", ms: 600, run: () => { heart(ax, ay - 14); call(kind, pid); }});
      }
    }
    for (const [pid, Pl] of Object.entries(META.plots)) {                   // land for sale: its sign
      if (f.land.includes(pid) || !f.shop.find(it => it.id === `land:${pid}`)) continue;
      const [ox, oy] = plotXY(pid);
      add(`land:${pid}`, [ox + PW / 2 - 40, oy + PH / 2 - 16, 80, 26], {verb: t("Land for sale: {cost}", {cost: num(Pl.cost)}), run: () => openPop("land", 0, pid)});
    }
    if (NPC.who) add("npc", [NPC.x - 7, NPC.y - 26, 14, 28], {verb: t("Talk to {name}", {name: npcName(NPC.who)}), run: () => talkTo(NPC.who)});
    add("sign:village", [4, MAIN_Y - 14, 12, 28], {verb: t("Walk to the village"), run: () => travel("village")});
    add("sign:city", [WORLD_W - 16, MAIN_Y - 14, 12, 28], {verb: hasCar() ? t("Drive to Gawalo") : t("Read the signpost"), run: () => hasCar() ? openPop("city") : toast(CITY_SAY)});
    thingCache = out; thingT = now();
    return out;
  }
  const rd = (r, x, y) => Math.hypot(Math.max(r[0] - x, 0, x - (r[0] + r[2])), Math.max(r[1] - y, 0, y - (r[1] + r[3])));
  const FACE = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
  function target() {                   // the thing in reach, preferring what he faces
    if (!S || !P.ready) return null;
    let best = null, bs = Infinity;
    const [fx_, fy_] = FACE[P.dir];
    for (const th of things()) {
      const d = rd(th.r, P.x, P.y - 2);
      if (d > REACH) continue;
      const cx = th.r[0] + th.r[2] / 2 - P.x, cy = th.r[1] + th.r[3] / 2 - P.y, l = Math.hypot(cx, cy) || 1;
      const s = d - 4 * (cx * fx_ + cy * fy_) / l;
      if (s < bs) { bs = s; best = th; }
    }
    return best;
  }
  function use(th) {
    if (!th) return;
    const r = th.r, cx = r[0] + r[2] / 2 - P.x, cy = r[1] + r[3] / 2 - P.y;
    if (rd(r, P.x, P.y - 2) > 0.5) P.dir = Math.abs(cx) > Math.abs(cy) ? (cx > 0 ? "right" : "left") : (cy > 0 ? "down" : "up");
    if (th.pose) P.act = {pose: th.pose, tool: th.tool || "", until: now() + (th.ms || 500), pour: th.pour, spark: th.spark, t0: now()};
    P.path = null; P.goal = null; thingCache = null;
    if (th.key.startsWith("bed:")) { const [, h, z] = th.key.split(":"); sel = {h: +h, z: +z}; }
    if (th.tool === "wrench") sfx2.clank(); else if (th.tool === "sickle") sfx2.swish(); else if (th.tool === "sack") sfx2.glug();
    th.run();
  }

  // ------------------------------------------------------------------ moving
  function face(dx, dy) { if (Math.abs(dx) > Math.abs(dy) + 0.01) P.dir = dx > 0 ? "right" : "left"; else if (Math.abs(dy) > 0.01) P.dir = dy > 0 ? "down" : "up"; }
  function step(dx, dy) {
    const x0 = P.x, y0 = P.y;
    if (!hit(P.x + dx, P.y)) P.x += dx;
    else if (Math.abs(dy) < 0.01) for (const n of [1, -1, 2, -2, 3, -3]) if (!hit(P.x + dx, P.y + n)) { P.y += Math.sign(n) * Math.min(Math.abs(dx), 1); break; }
    if (!hit(P.x, P.y + dy)) P.y += dy;
    else if (Math.abs(dx) < 0.01) for (const n of [1, -1, 2, -2, 3, -3]) if (!hit(P.x + n, P.y + dy)) { P.x += Math.sign(n) * Math.min(Math.abs(dy), 1); break; }
    const d = Math.hypot(P.x - x0, P.y - y0);
    if (d > 0.01) { P.moving = true; P.dist += d; face(dx, dy); }
    return d;
  }
  function walkTo(x, y, goal = null) {
    const path = findPath(x, y);
    if (!path) { toast(t("I can't get there")); return false; }
    P.path = path; P.goal = goal; P.free = false; P.stuck = 0;
    P.pathRun = Math.hypot(x - P.x, y - P.y) > 120;
    return true;
  }
  function goTo(th, tap) {
    if (rd(th.r, P.x, P.y - 2) <= REACH) { use(th); return; }
    const r = th.r, px = Math.max(r[0], Math.min(r[0] + r[2], tap.x)), py = Math.max(r[1], Math.min(r[1] + r[3], tap.y));
    const c = nearestFree(px, py);
    if (c < 0) return;
    const [x, y] = centre(c);
    walkTo(x, y, th.key);
  }
  function arrive() {
    if (!P.goal) return;
    const th = things().find(t => t.key === P.goal);
    P.goal = null;
    if (th && rd(th.r, P.x, P.y - 2) <= REACH + 3) use(th);
  }
  function update() {
    if (!S || !META) return;
    if (!P.ready) init();
    rebuild();
    if (P.act && P.act.back && now() >= P.act.until) { [P.x, P.y] = P.act.back; P.act.back = null; P.dir = "down"; }   // stand up again
    const dt = frameDt, busy = P.act && now() < P.act.until;
    let vx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0), vy = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
    if (stick.on) { vx += stick.x; vy += stick.y; }
    const len = Math.hypot(vx, vy);
    P.moving = false;
    if (busy) { /* hands full */ }
    else if (len > 0.2) {
      P.path = null; P.goal = null; P.free = false;
      const sp = (riding() ? WALK * META.bike_k : P.run || (stick.on && len > 0.92) ? RUN : WALK) * dt / Math.max(1, len);
      step(vx * sp, vy * sp);
    } else if (P.path && !P.path.length) { P.path = null; arrive();     // a path that was empty from the start (already standing at the goal)
    } else if (P.path) {
      const sp = (riding() ? WALK * META.bike_k : P.pathRun || P.run ? RUN : WALK) * dt, wp = P.path[0], dx = wp[0] - P.x, dy = wp[1] - P.y, d = Math.hypot(dx, dy);
      if (d < 1.2) { P.path.shift(); if (!P.path.length) { P.path = null; arrive(); } }
      else if (step(dx / d * Math.min(sp, d), dy / d * Math.min(sp, d)) < 0.05 * sp) {
        if ((P.stuck += dt) > 0.7) { P.path = null; P.goal = null; P.stuck = 0; }
      } else P.stuck = 0;
    }
    if (P.moving && Math.floor(P.dist / 9) !== P.steps) { P.steps = Math.floor(P.dist / 9); sfx2.step(); }
    if (!P.trip && P.moving && indoor()) { if (Interior.exitAt(P.x, P.y) && P.dir === "down") { const [sc, at] = Interior.exitTo(); travel(sc, at); } }
    else if (!P.trip && P.moving && (village() ? Village.exitAt(P.x, P.y) : P.x < 10 && Math.abs(P.y - EXIT[1]) < 14)) travel(village() ? "farm" : "village");
    else if (!P.trip && P.moving && scene === "farm" && P.x > WORLD_W - 10 && Math.abs(P.y - CITY[1]) < 14) { P.x = WORLD_W - 22; P.path = null; P.goal = null; keys.clear(); if (hasCar()) openPop("city"); else toast(CITY_SAY); }
    if (!P.free) {                       // the camera keeps him in the middle of the farm you can see
      const r = cv.getBoundingClientRect(), k = r.width ? VW / r.width : 1, c = aimAt();
      let sx = VW / 2, sy;
      if (c && r.width && r.height) {      // the farm pane's centre, between the HUD and the bar (and on the farm side of a hinge)
        sx = Math.max(VW * 0.1, Math.min(VW * 0.9, (c.x - r.left) * k));
        sy = Math.max(VH * 0.25, Math.min(VH * 0.7, (c.y - r.top) * k));
      } else {
        const kh = r.height ? VH / r.height : 1;
        const top = ($("app").querySelector(".top").offsetHeight || 0) * kh, bot = ($("app").querySelector(".bottom").offsetHeight || 0) * kh;
        sy = Math.max(VH * 0.3, Math.min(VH * 0.6, (top + VH - bot) / 2));
      }
      cam.tx = clampX(P.x - sx); cam.ty = clampY(P.y - 12 - sy);
    }
    if (Math.floor(now() / 1500) !== P.saveTick) {
      P.saveTick = Math.floor(now() / 1500);
      const s = JSON.stringify([Math.round(P.x), Math.round(P.y), P.dir, scene]);
      if (s !== P.saved) { P.saved = s; store.set("gh1-player", s); }
    }
    const th = busy ? null : target(), label = th ? th.verb : "";
    if (touch && $("actBtn").dataset.v !== label) { $("actBtn").dataset.v = label; $("actLbl").textContent = label; $("actLbl").hidden = !label; $("actBtn").disabled = !th; }
  }
  function spawn() { const [hx, hy] = plotXY("home"); P.x = hx + 204; P.y = hy + doorY(S.farm.level) + 14; P.dir = "down"; }
  function init() {
    P.ready = true;
    rebuild();
    let s = null;
    try { s = JSON.parse(store.get("gh1-player")); } catch { s = null; }
    if (Array.isArray(s) && Number.isFinite(s[0]) && Number.isFinite(s[1])) {
      if (s[3] === "village" || (typeof s[3] === "string" && s[3].startsWith("in:") && (s[3] === "in:home" || Village.B[s[3].slice(3)]))) { scene = s[3]; rebuild(); fit(); Interior.sync(); }
      [P.x, P.y] = s; P.dir = FACE[s[2]] ? s[2] : "down";
    } else spawn();
    if (hit(P.x, P.y)) unstick();
    P.free = false;
    if (!store.get("gh1-walk-tip")) {
      store.set("gh1-walk-tip", "1");
      guide(touch ? t("That's me on the farm! Walk with the stick at the bottom left, or tap where you want me to go. Tap a thing to walk over and use it, or press the big button when I'm next to it.")
                  : t("That's me on the farm! Walk with WASD or the arrow keys (hold Shift to run), or click where you want me to go. Press E or Space to use what's in front of me. Clicking a thing walks me over and uses it."), "wave_hat");
    }
  }
  function sleep(at) {                  // in your own bed you wake up in the house; anywhere else, at the front door
    P.fade = now(); sfx2.yawn(); P.path = null; P.goal = null;
    setTimeout(() => { send({cmd: "skip_night"}); if (at && indoor()) { [P.x, P.y] = at; if (hit(P.x, P.y)) unstick(); } else spawn(); P.dir = "down"; }, 700);
  }
  // ------------------------------------------------------------------ going out: the main road in front of the house, west to the village and east to the city
  const EXIT = [14, MAIN_Y], CITY = [WORLD_W - 14, MAIN_Y];
  const CITY_SAY = t("Gawalo, 34 km. The city's a long way on foot: the bus from Molaö goes there, and the buyers' trucks come from there.");
  function travel(to, at) {
    if (P.trip || !S) return;
    const door = to.startsWith("in:") || indoor();   // through a door: just the iris, no painted splash
    P.trip = now(); P.path = null; P.goal = null; P.act = null; keys.clear();
    if (!door) scr().travel(to);        // the place you're walking into, painted, while the scene changes underneath
    if (door) sfx2.door();
    setTimeout(() => {
      const from = scene;
      scene = to; solidKey = ""; thingCache = null; rebuild();
      if (to.startsWith("in:")) { [P.x, P.y] = Interior.entry(); P.dir = "up"; }
      else if (to === "farm" && from === "in:home" && !at) { spawn(); }
      else [P.x, P.y] = at || (to === "village" ? Village.spawn : [EXIT[0] + 8, EXIT[1]]);
      if (!to.startsWith("in:")) P.dir = to === "village" && !at ? "left" : at || from.startsWith("in:") ? "down" : "right";
      fit(); Interior.sync();
      if (hit(P.x, P.y)) unstick();
      P.free = false; cam.x = cam.tx = clampX(P.x - VW / 2); cam.y = cam.ty = clampY(P.y - VH / 2);
      if (to === "village" && !store.get("gh1-village-tip")) {
        store.set("gh1-village-tip", "1");
        guide(t("The village! Molaö is just west of here, with the market and the bus terminal. Talewu harbour is far west, the paddies are up north. Everyone has a spot they like: walk up and say hello. The road east takes me home."), "wave_hat");
      }
    }, 450);
  }
  function talkTo(who, face) {            // they say their piece in the guide box; "Chat" there opens gifts, favours and outings
    if (window.Stage && Stage.talk(who, face)) { if (!S.farm.today.talked.includes(who)) send({cmd: "neighbour", action: "talk", who}); return; }   // a cutscene of theirs plays instead
    say2(who, npcSays(who, face), "happy", face);
    storyTalk(who);
    Talk.offer(who, face);
    $("guide").classList.remove("min");
    if (!S.farm.today.talked.includes(who)) { send({cmd: "neighbour", action: "talk", who}); heart(P.x, P.y - 34); }
  }

  // ------------------------------------------------------------------ little effects
  function card(x, y, title, rows) {
    for (let k = cards.length - 1; k >= 0; k--) if (Math.abs(cards[k].x - x) < 30 && Math.abs(cards[k].y - y) < 30) cards.splice(k, 1);
    cards.push({x, y, title, rows, t0: now()});
  }
  function heart(x, y) { hearts.push({x, y, t0: now()}); sfx2.heart(); }
  const sfx2 = {
    step: () => hiss({dur: 0.035, vol: 0.02, filter: ["bandpass", 900 + Math.random() * 500], q: 2}),
    beep: ok => { tone({f: 1500, type: "square", dur: 0.05, vol: 0.04}); tone({f: ok ? 1900 : 700, type: "square", dur: 0.09, vol: 0.04, at: 0.07}); },
    clank: () => { for (let k = 0; k < 3; k++) tone({f: 1800 - k * 200, f2: 900, type: "square", dur: 0.05, vol: 0.05, at: k * 0.28, filter: ["bandpass", 2400], q: 4}); },
    swish: () => hiss({dur: 0.14, vol: 0.08, filter: ["highpass", 2200]}),
    glug: () => { for (let k = 0; k < 4; k++) tone({f: 260 + k * 30, f2: 180, dur: 0.08, vol: 0.08, at: k * 0.12, type: "sine"}); },
    splash: () => hiss({dur: 0.4, vol: 0.1, filter: ["bandpass", 1800], q: 0.8}),
    pour: () => hiss({dur: 0.7, vol: 0.06, filter: ["bandpass", 2600], q: 0.7}),
    heart: () => { tone({f: 880, type: "triangle", dur: 0.08, vol: 0.05}); tone({f: 1175, type: "triangle", dur: 0.12, vol: 0.05, at: 0.08}); },
    bark: () => { for (let k = 0; k < 2; k++) tone({f: 420, f2: 260, type: "sawtooth", dur: 0.09, vol: 0.08, at: k * 0.18, filter: ["bandpass", 900], q: 2}); },
    yawn: () => tone({f: 330, f2: 180, type: "triangle", dur: 0.8, vol: 0.06, attack: 0.2}),
    door: () => { tone({f: 220, f2: 170, type: "square", dur: 0.09, vol: 0.04, filter: ["lowpass", 700]}); hiss({dur: 0.12, vol: 0.03, at: 0.08, filter: ["lowpass", 900]}); },
  };
  // ------------------------------------------------------------------ the neighbour who drops by
  const NPC = {who: null, x: 0, y: 0, dir: "down", home: 0, dist: 0, moving: false, tx: 0, next: 0};
  const SPOT = [152, 102];                // where a visitor waits in the yard, home-plot pixels
  function visitor() {                    // who is on the farm right now: they come at 7 and go home at 6
    const v = S.farm.today.visitor, m = S.clock_min;
    return v && m >= 7 * 60 && m < 18 * 60 ? v : null;
  }
  function npcUpdate(dt) {
    const who = visitor();
    if (who !== NPC.who) {
      NPC.who = who;
      if (who) { const [hx, hy] = plotXY("home"); NPC.x = NPC.tx = hx + SPOT[0]; NPC.y = hy + SPOT[1]; NPC.next = now() + 3000; }
    }
    if (!who) return;
    const [hx] = plotXY("home"), near = Math.hypot(P.x - NPC.x, P.y - NPC.y) < 34;
    NPC.moving = false;
    if (near) { const dx = P.x - NPC.x, dy = P.y - NPC.y; NPC.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); return; }
    if (now() > NPC.next) { NPC.tx = hx + SPOT[0] + (Math.random() - 0.5) * 28; NPC.next = now() + 3000 + Math.random() * 4000; }
    const d = NPC.tx - NPC.x;
    if (Math.abs(d) > 0.6) { const st = Math.sign(d) * Math.min(Math.abs(d), 22 * dt); NPC.x += st; NPC.dist += Math.abs(st); NPC.moving = true; NPC.dir = d > 0 ? "right" : "left"; }
    else if (NPC.dir !== "down" && now() > NPC.next - 1500) NPC.dir = "down";
  }
  function npcDraw(t, cx, cy) {
    if (!NPC.who) return;
    const f = NPC.moving ? Math.floor(NPC.dist / 5) % 4 : 0, spr = sprite(NPC.who, NPC.dir, NPC.moving ? "walk" : "idle", f, "");
    const x = Math.round(NPC.x - cx), y = Math.round(NPC.y - cy);
    g.globalAlpha = 0.3; R(x - 5, y - 1, 11, 2, "#0b1a10"); R(x - 4, y - 2, 9, 4, "#0b1a10"); g.globalAlpha = 1;
    g.drawImage(spr, x - 16, y - 32);
    const fv = S.farm.favour, ask = (fv && fv.who === NPC.who) || !S.farm.today.talked.includes(NPC.who);
    if (ask) {                            // a bubble over their head: they have something to say
      const by = y - 38 + (Math.floor(t / 400) % 2);
      R(x - 4, by, 9, 8, "#070914"); R(x - 3, by + 1, 7, 6, "#f1ecd8"); R(x - 1, by + 8, 3, 2, "#070914"); R(x, by + 8, 1, 1, "#f1ecd8");
      R(x, by + 2, 1, 3, fv && fv.who === NPC.who ? "#c8403a" : "#3a4466"); R(x, by + 6, 1, 1, fv && fv.who === NPC.who ? "#c8403a" : "#3a4466");
    }
  }
  const npcName = id => (META.neighbours.find(n => n.id === id) || {}).name || id;
  function portrait(id, dir = "down") { return window.Portrait && Portrait.has(id) ? Portrait.url(id) : sprite(id, dir, "idle", 0, "").toDataURL(); }

  function draw(t, cx, cy) {
    if (!S || !P.ready) return;
    if (scene !== "farm") NPC.who = null; else { npcUpdate(frameDt); signpost(cx, cy); }
    const npcBehind = NPC.who && NPC.y <= P.y;
    if (npcBehind) npcDraw(t, cx, cy);
    const n = now(), busy = P.act && n < P.act.until;
    const onBike = riding() && P.moving && !busy;
    const pose = busy ? P.act.pose : P.moving && !onBike ? "walk" : "idle";
    const f = pose === "walk" ? Math.floor(P.dist / (P.run || P.pathRun ? 7 : 5)) % 4 : pose === "idle" ? 0 : Math.floor((n - P.act.t0) / 170) % 2;
    const spr = sprite(outfit(), P.dir, pose, f, busy ? P.act.tool : "");
    const x = Math.round(P.x - cx), y = Math.round(P.y - cy), ha = P.hop ? (n - P.hop) / 800 : 1;
    if (ha >= 1) P.hop = 0;
    g.globalAlpha = 0.3; R(x - 5, y - 1, 11, 2, "#0b1a10"); R(x - 4, y - 2, 9, 4, "#0b1a10"); g.globalAlpha = 1;
    if (onBike) {                                   // riding: the bike under him, wheels and a red frame
      const side = P.dir === "left" || P.dir === "right";
      if (side) { for (const wx of [x - 9, x + 4]) { R(wx, y - 4, 6, 6, "#1d1d1d"); R(wx + 2, y - 2, 2, 2, "#9aa5af"); } R(x - 6, y - 6, 13, 3, "#c8553d"); }
      else { R(x - 2, y - 8, 4, 9, "#1d1d1d"); R(x - 3, y - 6, 6, 3, "#c8553d"); R(x - 5, y - 12, 10, 1, "#2a2a2a"); }
    }
    g.drawImage(spr, x - 16, y - 32 - (onBike ? 4 : 0) - (ha < 1 ? Math.round(Math.sin(ha * Math.PI) * 18) : 0));
    if (busy && P.act.pour && f) {                  // water from the can's rose
      const dx = {right: 11, left: -11, down: 8, up: 8}[P.dir], dy = P.dir === "up" ? -12 : -12;
      if (Math.random() < 0.6) drops.push({x: P.x + dx, y: P.y + dy, vx: (Math.random() - 0.5) * 8 + (P.dir === "left" ? -10 : P.dir === "right" ? 10 : 0), vy: 4, t0: n});
      if (!P.act.poured) { P.act.poured = true; sfx2.pour(); }
    }
    if (busy && P.act.spark && f) sparkle(t, x + (P.dir === "left" ? -8 : 8), y - 14, 1);
    if (P.moving && (P.run || P.pathRun) && Math.floor(P.dist / 6) % 2 === 0) { g.globalAlpha = 0.45; R(x - (FACE[P.dir][0] * 6) - 1, y - 1, 2, 1, "#c8b890"); g.globalAlpha = 1; }
    for (let k = drops.length - 1; k >= 0; k--) {
      const d = drops[k], a = (n - d.t0) / 1000;
      if (a > 0.45) { drops.splice(k, 1); continue; }
      R(d.x + d.vx * a - cx, d.y + d.vy * a + 60 * a * a - cy, 1, 2, "#7fd0ff");
    }
    if (NPC.who && !npcBehind) npcDraw(t, cx, cy);
  }
  function signpost(cx, cy) {             // green road signs where the main road leaves the farm: Molaö to the west, Gawalo to the east
    const board = (bx, y, lines, arrow) => {                    // bx: the board's left edge
      const w = Math.max(...lines.map(l => l.length)) * 4 + 12, x = arrow < 0 ? bx + 4 : bx + w - 4;
      if (bx > VW + 10 || bx + w < -10 || y < -40 || y > VH + 30) return;
      R(x - 1, y - 14, 2, 16, "#9aa5af"); R(x - 1, y + 1, 2, 1, "#5d6672");
      R(bx, y - 14 - lines.length * 7, w, lines.length * 7 + 4, "#f4f4f0"); R(bx + 1, y - 13 - lines.length * 7, w - 2, lines.length * 7 + 2, "#2a7a4a");
      lines.forEach((l, i) => text(l, bx + 4 + (arrow < 0 ? 5 : 0), y - 7 - (lines.length - 1 - i) * 7 - 5, "#f4f4f0", 5));
      text(arrow < 0 ? "<" : ">", arrow < 0 ? bx + 2 : bx + w - 7, y - 12 - (lines.length - 1) * 3.5, "#f4f4f0", 5);
    };
    board(-34 - cx, MAIN_Y - 14 - cy, ["MOLAO", "1 km"], -1);                         // just outside the farm, on the north verge
    board(WORLD_W + 6 - cx, MAIN_Y - 14 - cy, ["GAWALO", "34 km"], 1);
  }
  function overlay(t, cx, cy) {
    if (!S || !P.ready) return;
    const n = now();
    for (let k = hearts.length - 1; k >= 0; k--) {               // hearts rise from a petted animal
      const h = hearts[k], a = (n - h.t0) / 1100;
      if (a > 1) { hearts.splice(k, 1); continue; }
      const x = Math.round(h.x - cx + Math.sin(a * 9) * 2), y = Math.round(h.y - cy - a * 14);
      g.globalAlpha = 1 - a * a;
      R(x - 2, y, 2, 1, "#e0574b"); R(x + 1, y, 2, 1, "#e0574b"); R(x - 3, y + 1, 7, 2, "#e0574b"); R(x - 2, y + 3, 5, 1, "#e0574b"); R(x - 1, y + 4, 3, 1, "#e0574b"); R(x, y + 5, 1, 1, "#e0574b");
      R(x - 2, y + 1, 1, 1, "#ffb0a8"); g.globalAlpha = 1;
    }
    const busy = P.act && n < P.act.until, th = busy || P.path ? null : target();
    if (th) {                                                     // corners round what he would use, and what he'd do
      const [rx, ry, rw, rh] = th.r, x0 = Math.round(rx - cx) - 2, y0 = Math.round(ry - cy) - 2, x1 = x0 + Math.round(rw) + 3, y1 = y0 + Math.round(rh) + 3;
      const c = Math.floor(t / 300) % 2 ? "#f2c14e" : "#fff4c0";
      for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { R(sx > 0 ? x : x - 2, y, 3, 1, c); R(x, sy > 0 ? y : y - 2, 1, 3, c); }
    }
    const r = cv.getBoundingClientRect(), k = r.width / VW, sx = wx => r.left + (wx - cx) * k, sy = wy => r.top + (wy - cy) * k;
    const lab = th && !touch ? th.verb : "";                     // what he would do: a crisp HTML label, like the toasts
    if (promptEl.dataset.v !== lab) { promptEl.dataset.v = lab; promptEl.hidden = !lab; promptEl.lastChild.textContent = lab; }
    const sf = safe();
    if (lab) {                                                    // kept inside the safe area (notch, rounded corners)
      const pw = promptEl.offsetWidth / 2, ph = promptEl.offsetHeight;
      promptEl.style.cssText = `left:${Math.round(Math.max(sf.l + pw + 4, Math.min(sf.r - pw - 4, sx(P.x))))}px;top:${Math.round(Math.max(sf.t + ph + 4, Math.min(sf.b - 4, sy(P.y - 36))))}px`;
    }
    for (let j = cards.length - 1; j >= 0; j--) { const c = cards[j]; if ((n - c.t0) / 1000 > 6 || Math.hypot(P.x - c.x, P.y - c.y) > 70) cards.splice(j, 1); }
    const sig = cards.map(c => c.t0).join();                       // meter cards, also in HTML so they read clearly
    if (cardBox.dataset.v !== sig) {
      cardBox.dataset.v = sig;
      cardBox.innerHTML = cards.map(c => `<div class="fcard"><b>${esc(c.title)}</b>${c.rows.map(([s, ok]) => `<div class="${ok ? "ok" : "bad"}">${ok ? "✔" : "✘"} ${esc(s)}</div>`).join("")}</div>`).join("");
    }
    let top = sy(P.y - 36) - (lab ? promptEl.offsetHeight + 6 : 0);  // stacked above his head and the label, newest lowest
    for (let j = cards.length - 1; j >= 0; j--) {
      const el = cardBox.children[j], w = el.offsetWidth / 2, a = (n - cards[j].t0) / 1000;
      el.style.cssText = `left:${Math.round(Math.max(sf.l + w + 4, Math.min(sf.r - w - 4, sx(P.x))))}px;top:${Math.round(Math.max(sf.t + el.offsetHeight + 4, top))}px;opacity:${Math.min(1, (6 - a) * 2)}`;
      top -= el.offsetHeight + 6;
    }
    if (P.trip) {                                                  // a walk between the farm and the village: a quick fade
      const a = (n - P.trip) / 900;                                // a pixel iris: it closes on the farmer, then opens on the new place
      if (a > 1) P.trip = 0;
      else {
        const r = Math.round((Math.hypot(VW, VH) / 2 + 8) * Math.min(1, Math.abs(1 - a * 2) * 1.15) / 6) * 6;
        g.fillStyle = "#04060f"; g.beginPath(); g.rect(0, 0, VW, VH); g.arc(Math.round(P.x - cam.x), Math.round(P.y - cam.y - 14), r, 0, Math.PI * 2); g.fill("evenodd");
      }
    }
    if (P.fade) {                                                  // sleep: the screen goes dark and comes back
      const a = (n - P.fade) / 1600;
      if (a > 1) P.fade = 0;
      else { g.fillStyle = `rgba(4,6,16,${Math.sin(Math.min(1, a) * Math.PI)})`; g.fillRect(0, 0, VW, VH); if (a > 0.3 && a < 0.7) text("z z z", VW / 2 - 12, VH / 2, "#e8ecff", 8); }
    }
  }

  const ui = document.createElement("div");
  ui.id = "farmUi"; ui.innerHTML = '<div class="fprompt" hidden><kbd>E</kbd><span></span></div><div></div>';
  $("app").insertBefore(ui, $("app").querySelector(".top"));
  const promptEl = ui.firstChild, cardBox = ui.lastChild;

  // ------------------------------------------------------------------ controls: keys, the thumb stick, taps
  const KEY = {w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right"};
  const typing = e => e.target.closest && e.target.closest("input, select, textarea");
  addEventListener("keydown", e => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEY[e.key.toLowerCase()];
    if (k) { keys.add(k); P.path = null; P.goal = null; P.free = false; e.preventDefault(); return; }
    if (e.key === "Shift") P.run = true;
    if ((e.key === "e" || e.key === "E" || e.key === " ") && !(e.target.closest && e.target.closest("button, a"))) { e.preventDefault(); if (!e.repeat) use(target()); }
  });
  addEventListener("keyup", e => { const k = KEY[e.key.toLowerCase()]; if (k) keys.delete(k); if (e.key === "Shift") P.run = false; });
  addEventListener("blur", () => { keys.clear(); P.run = false; });
  {
    const st = $("stick"), knob = st.querySelector("i");
    let origin = null;                    // the floating stick's centre: wherever the thumb came down
    const move = e => {
      const r = st.getBoundingClientRect(), cx = origin ? origin.x : r.left + r.width / 2, cy = origin ? origin.y : r.top + r.height / 2;
      const dx = e.clientX - cx, dy = e.clientY - cy, m = r.width * 0.36, l = Math.hypot(dx, dy);
      const k = l > m ? m / l : 1;
      stick.x = dx * k / m; stick.y = dy * k / m;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      st.classList.toggle("run", l > m * 0.92);
    };
    const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
    st.addEventListener("pointerdown", e => { st.setPointerCapture(e.pointerId); stick.on = true; P.free = false; move(e); });
    st.addEventListener("pointermove", e => { if (stick.on) move(e); });
    const end = () => { stick.on = false; stick.x = stick.y = 0; knob.style.transform = ""; st.classList.remove("run"); };
    st.addEventListener("pointerup", end); st.addEventListener("pointercancel", end);
    floating = {                         // a thumb on the left of the farm: the stick comes to it (app.js decides when)
      begin(x, y) { origin = {x, y}; st.classList.add("float"); st.style.left = x - st.offsetWidth / 2 + "px"; st.style.top = y - st.offsetHeight / 2 + "px"; stick.on = true; P.free = false; P.path = null; P.goal = null; buzz(8); },
      move(e) { if (origin) move(e); },
      end() { origin = null; end(); st.classList.remove("float"); st.style.left = st.style.top = ""; },
    };
    $("actBtn").addEventListener("click", () => { buzz(12); use(target()); });
    $("pad").hidden = !touch;            // (the HUD and foot heights are measured by ui.js: --hud-h, --foot-h)
    if (hasUI) UI.on("layout", () => {   // a mouse plugged into a tablet, or a touch on a laptop: the stick follows, live
      aim = null;
      if (UI.touch === touch) return;
      touch = UI.touch; $("pad").hidden = !touch;
      if (!touch) { end(); if (floating) floating.end(); }
      $("actBtn").dataset.v = "";
    });
  }
  function tap(w) {                      // a click or tap on the farm: walk there, and use what was tapped
    if (!S || !P.ready) return;
    if (Interior.decorating()) { Interior.tapDecor(w); return; }
    let th = things().filter(x => rd(x.r, w.x, w.y) < 3).sort((a, b) => rd(a.r, w.x, w.y) - rd(b.r, w.x, w.y) || a.r[2] * a.r[3] - b.r[2] * b.r[3])[0];
    if (!th && scene === "farm") {
      const s = spotAt(w), key = s && {bed: `bed:${s.h}:${s.z}`, feed: `tank:${s.h}`, water: `pump:${s.h}`, plc: `cab:${s.h}`, climate: `thermo:${s.h}`,
                                       market: "market", merchant: "merchant", order: "order", farm: "door", lot: `lot:${s.h}`, land: `land:${s.z}`, pen: `pen:${s.z}`}[s.type];
      th = key && things().find(x => x.key === key);
      if (!th && s && s.type === "pen") th = things().find(x => x.key === `feed:${s.z}` || x.key === `water:${s.z}` || x.key === `tree:0` && s.z === "orchard");
    }
    if (th) goTo(th, w); else walkTo(w.x, w.y);
  }

  // ------------------------------------------------------------------ the PLC cabinet, up close
  let ST = null;
  fetch("py/plc/greenhouse.st").then(r => r.ok ? r.text() : null).then(s => { if (s) ST = s.split("\n"); }).catch(() => {});
  function stBranch(step) {             // the CASE branch of greenhouse.st that runs in this step
    if (!ST) return null;
    const c = ST.findIndex(l => /CASE step OF/.test(l)), ind = s => s.match(/^\s*/)[0].length;
    if (c < 0) return null;
    const a = ST.findIndex((l, i) => i > c && new RegExp(`^\\s*${step}:`).test(l));
    if (a < 0) return null;
    let b = a + 1;
    while (b < ST.length && !(ST[b].trim() && ind(ST[b]) <= ind(ST[a]))) b++;
    while (b > a + 1 && !ST[b - 1].trim()) b--;
    return {from: a, lines: ST.slice(a, b)};
  }
  const STEP_WHY = {0: t("Waiting. A cycle starts when enough sunlight has fallen since the last one (rad_sum ≥ SP_RAD_SUM), or the longest gap runs out."),
                    10: t("Pump P-201 circulates through return valve XV-301 while the dosing pumps bring EC and pH into their bands."),
                    20: t("A bed's valve is open and flow meter FT-201 counts the shot into it, bed after bed."),
                    25: t("EC or pH drifted out of band, so the water goes back round the tank. The shot so far is kept."),
                    40: t("Dosing stops, the bed valve closes at 2 s and the pump stops at 5 s."),
                    80: t("Paused by STOP. START carries on, Abort drops the cycle."),
                    99: t("A trip stopped irrigation. Fix the cause, then RESET.")};
  const MAN = [["XV201", t("Refill XV-201"), "refill"], ["P201", t("Pump P-201"), "pump"], ["XV301", t("Return XV-301"), "return"],
               ["XV401", t("Bed 1 XV-401"), "zone"], ["XV402", t("Bed 2 XV-402"), "zone"], ["XV403", t("Bed 3 XV-403"), "zone"], ["XV404", t("Bed 4 XV-404"), "zone"]];
  const manOn = {};
  POPS.cabinet = h => {
    const hs = S.houses[h], p = hs.plc, man = p.manual, step = p.step, idle = step === 0 || step === 99, ilk = p.interlocks || {};
    if (!man) manOn[h] = new Set();
    const on = manOn[h] || (manOn[h] = new Set()), br = stBranch(step);
    const led = ([k, v]) => `<span class="led ${v ? "on" : ""}">${esc(k)}</span>`;
    let html = `<div class="kv">${kv(t("Irrigation"), "st")}${kv(t("Mode"), "mode")}${kv(t("Bed"), "zone")}${kv(t("Climate"), "clim")}</div>
      <div class="note" style="margin-top:6px" data-k="why"></div>
      <h3>${esc(t("PUSHBUTTONS"))}</h3><div class="row">
        <button class="btn go sm" data-act="cab" data-v="hmi:start" data-h="${h}">START</button><button class="btn bad sm" data-act="cab" data-v="hmi:stop" data-h="${h}">STOP</button>
        <button class="btn warn sm" data-act="cab" data-v="hmi:reset" data-h="${h}">RESET</button><button class="btn sm" data-act="cab" data-v="hmi:abort" data-h="${h}">${esc(t("Abort"))}</button>
        <button class="btn sm" data-act="cab" data-v="hmi:irrigate_now" data-h="${h}">${esc(t("Irrigate now"))}</button></div>
      <h3>${esc(t("IRRIGATION MODE"))}</h3><div class="row">
        <button class="btn sm ${man ? "" : "on"}" data-act="cab" data-v="hmi:irr_auto" data-h="${h}">AUTO</button>
        <button class="btn sm ${man ? "on" : ""}" data-act="cab" data-v="hmi:irr_manual" data-h="${h}" ${man || idle ? "" : "disabled"}>MAN</button></div>`;
    if (man) html += `<div class="note">${esc(t("You drive the outputs now. The PLC still checks every interlock before it lets one run."))}</div>
      <div class="sheet-grid" style="margin-top:6px">${MAN.map(([k, l, grp]) => `<button class="btn sm ${on.has(k) ? "on" : ""}" data-act="cab" data-v="man:${k}" data-h="${h}">${esc(l)}</button>`).join("")}</div>
      ${["refill", "pump", "return", "zone"].filter(g => (ilk[g] || []).length).map(g => `<div class="small" style="color:#ff9f93">${esc(t("Blocked ({group}): {list}", {group: g, list: ilk[g].join(", ")}))}</div>`).join("")}`;
    else html += `<div class="note">${esc(idle ? t("MAN hands the pump and valves to you. Try it: open the return valve, then start the pump.")
                                          : t("The PLC only hands over when irrigation is IDLE or in FAULT. Press STOP, then Abort, then MAN."))}</div>`;
    html += `<h3>${esc(t("INPUTS"))}</h3><div class="io">${Object.entries(p.inputs || {}).map(led).join("")}</div>
      <h3>${esc(t("OUTPUTS"))}</h3><div class="io">${Object.entries(p.outputs || {}).map(led).join("")}</div>
      <h3>${esc(t("LIVE LOGIC · greenhouse.st"))}</h3>
      <div class="stsrc">${br ? br.lines.map((l, j) => `<div class="${j ? "" : "hl"}"><i>${br.from + j + 1}</i>${esc(l)}</div>`).join("") : `<div class="small">${esc(t("Loading the program…"))}</div>`}</div>
      <div class="note">${esc(t("This is the code the PLC is running right now, step {step} of the irrigation sequence.", {step}))}</div>
      <div class="row"><button class="btn sm" data-act="cab" data-v="plc" data-h="${h}">${esc(t("Alarms, diagnosis and practice"))}</button></div>`;
    return {title: t("{house} · PLC CABINET", {house: META.house_names[h]}), html,
      key: JSON.stringify([man, idle, step, [...on], p.inputs, p.outputs, ilk, !!ST]),
      vals: {st: p.enabled ? p.step_name : t("{step} (off)", {step: p.step_name}), mode: man ? "MAN" : "AUTO", zone: p.zone || "–", clim: p.clim, why: STEP_WHY[step] || ""}};
  };
  $("pop").addEventListener("click", e => {
    const b = e.target.closest('[data-act="cab"]');
    if (!b || b.disabled) return;
    const v = b.dataset.v, h = +b.dataset.h;
    if (v.startsWith("hmi:")) send({cmd: "hmi", house: h, name: v.slice(4)});
    else if (v.startsWith("man:")) {
      const set = manOn[h] || (manOn[h] = new Set()), k = v.slice(4);
      set.has(k) ? set.delete(k) : set.add(k);
      send({cmd: "manual", house: h, devices: [...set]}); renderPop();
    } else if (v === "plc") openPop("plc", h);
  });

  // ------------------------------------------------------------------ the farm page talks to us
  const camPlot0 = camPlot;                // "go and look" buttons and events let the camera leave him until he moves
  camPlot = (id, nowFlag) => { P.free = true; camPlot0(id, nowFlag); };
  window.Farmer = {
    update, draw, overlay, tap, portrait, travel, sprite, outfit: id => OUTFITS[id], stick: () => touch && !Interior.decorating() && floating,
    sleep, act(pose, ms, tool = "", at = null) {          // a pose for a moment; at: sit there, then stand back up where he was
      P.path = null; P.goal = null;
      P.act = {pose, tool, until: now() + ms, t0: now(), back: at ? [P.x, P.y] : null};
      if (at) { [P.x, P.y] = at; P.dir = "down"; }
    },
    talk: talkTo, pos: () => ({x: P.x, y: P.y}),
    hop: () => { P.hop = now(); }, heart: () => heart(P.x, P.y - 34),
    look: () => { P.free = true; },
    visitor: () => NPC.who,
    state: () => { thingCache = null; },
    reply(c, r) {
      if (!r.ok) return;
      if (c.cmd === "water") { toast(t("Watered by hand")); floaters.push({text: "💧", x: P.x - 4, y: P.y - 30, t0: now()}); }
      else if (c.cmd === "refill") { toast(t("Refilled {jug}", {jug: {a: JUGS[0], b: JUGS[1], acid: JUGS[2]}[c.tank]})); sfx.collect(); }
      else if (c.cmd === "animals" && c.action === "pet") toast(t("They loved that (health +10)"));
      else if (c.cmd === "repair" && r.xp) toast(c.clean ? t("Clean fix! +{xp} xp", {xp: num(r.xp)}) : t("Repaired · +{xp} xp", {xp: num(r.xp)}));
      else if (c.cmd === "neighbour" && c.action === "activity") { heart(P.x, P.y - 34); P.act = {pose: "use", tool: "", until: now() + 900, t0: now()}; say2(c.who, ((META.talk && META.talk.pools[c.who]) || {}).act || NB_TALK[c.who].act, "laugh"); }
      else if (c.cmd === "neighbour" && c.action === "gift") say2(c.who, r.declined ? r.line : Talk.gift(c.who, r.liked, r.disliked), r.declined ? "thinking" : r.liked ? "starstruck" : r.disliked ? "confused" : "happy");   // declined: kept, and today's present still free
      else if (c.cmd === "neighbour" && c.action === "ride") { const s = Village.STOPS[c.stop]; if (s) { sfx2.yawn(); travel("village", s.at); } }
    },
    notes(h) {                           // the diagnosis panel lists what the meter found on site
      const tr = S.farm.trouble, n = notes[h];
      if (!tr || !n || n.key !== JSON.stringify([tr.kind, tr.item, tr.title]) || !n.list.length)
        return `<div class="note" style="margin-top:6px">${esc(t("Walk round with the multimeter: use the tank, jugs, pump, valves, beds and sensors (E or tap) to compare what's really there with what the PLC reads."))}</div>`;
      return `<div class="result small"><b>${esc(t("FIELD NOTES"))}</b>${n.list.map(x => `<div><b>${esc(DEV[x.dev][0])}</b>: ${x.rows.map(([s, ok]) => `${ok ? "✔" : "<b style='color:var(--red)'>✘</b>"} ${esc(s)}`).join(" · ")}</div>`).join("")}</div>`;
    },
    notesKey: h => JSON.stringify(notes[h] || null),
    reset() { store.set("gh1-player", null); if (S) spawn(); P.path = null; P.goal = null; P.free = false; },
  };
}
