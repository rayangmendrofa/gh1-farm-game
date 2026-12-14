// Story cutscenes, drawn in code like the rest: the painted intro (the flight in, Grandpa's desk, the notebook's last page,
// the farm at dawn) with its own captions, and for every story moment a title card over a painted scene, then letterbox
// bars over the game while the conversation plays in the speech box.
const Cinema = (() => {
  const W = 320, H = 180, k = () => Scenes.kit;
  const P = (x, y, c) => R(x, y, 1, 1, c);
  const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

  // ---------------------------------------------------------------- the painted panels of the intro
  function sea(t) {                     // the morning flight over the Indian Ocean, the north coast of Hulayo ahead
    const {heavens, poly, ell, palmCrown, trunk} = k();
    heavens(t + 4000, "dawn", 104, false);
    R(0, 104, W, 76, "#2a5f94");
    for (let y = 104; y < H; y += 3) R(0, y, W, 1, y < 120 ? "#3a78b0" : "#2f6aa2");
    for (let i = 0; i < 40; i++) if (Math.sin(t / 500 + i * 1.7) > 0.4) R((hash(i) * W + t / 60) % W, 108 + hash(i + 9) * 70, 4, 1, "#bfe3ff");
    poly([[150, 104], [176, 92], [204, 86], [236, 88], [262, 80], [296, 84], [320, 82], [320, 106], [150, 106]], "#2f6b3a");      // the island
    poly([[180, 104], [214, 96], [250, 98], [290, 92], [320, 94], [320, 106], [180, 106]], "#3e8f4a");
    R(150, 104, 170, 2, "#f2dca0");                                                                                         // the beach
    for (const [x, h] of [[196, 16], [228, 20], [270, 14], [300, 18]]) { trunk(x, 104, x + 3, 104 - h, 2, 2); const c = palmCrown(x, 8); g.drawImage(c, x + 3 - c.width / 2, 104 - h - 8); }
    const x = -50 + (t / 1000) * 34, y = 52 - (t / 1000) * 2;                                                               // the plane, coming in
    R(x, y, 26, 4, "#f1ecd8"); R(x + 2, y + 3, 22, 1, "#c9c6b8"); R(x + 24, y + 1, 4, 2, "#f1ecd8"); P(x + 27, y + 2, "#c9c6b8");
    R(x - 2, y - 5, 4, 6, "#e0574b"); R(x + 9, y + 2, 9, 2, "#9aa5af"); R(x + 12, y - 2, 5, 3, "#c9c6b8");
    for (let w = 0; w < 6; w++) P(x + 6 + w * 3, y + 1, "#3a78b8");
    g.globalAlpha = 0.5; R(x - 30, y + 2, 26, 1, "#ffffff"); g.globalAlpha = 1;
  }
  function desk(t) {                    // Grandpa's desk in the farmhouse: lamp, notebook, a mango, his photo
    const {ell, glow} = k();
    R(0, 0, W, H, "#5a3e22");
    for (let x = 0; x < W; x += 16) R(x, 0, 1, 120, "#4a3218");                                                            // plank wall
    R(200, 14, 70, 52, "#3a2410"); R(204, 18, 62, 44, "#8fc4e8"); R(204, 46, 62, 16, "#6cc37a"); R(234, 18, 2, 44, "#3a2410"); R(204, 39, 62, 2, "#3a2410");  // the window
    for (const [cx, w] of [[214, 8], [252, 10]]) ell(cx, 44, w, 4, "#3e8f4a");
    R(40, 20, 30, 38, "#c9a55a"); R(43, 23, 24, 32, "#8a6a4a"); ell(55, 36, 5, 6, "#d8b48a"); R(49, 42, 12, 13, "#3a5a8a");     // his photo
    R(0, 118, W, 62, "#7a4a22"); R(0, 118, W, 3, "#a8703a"); for (let x = 0; x < W; x += 40) R(x, 121, 1, 59, "#5a3418");    // the desk
    glow(110, 70, 30, "#ffd27a", 0.35 + Math.sin(t / 300) * 0.03);                                                          // the lamp
    R(106, 76, 8, 42, "#3a3d42"); R(96, 114, 28, 4, "#2a2d32"); k().poly([[94, 78], [126, 78], [118, 60], [102, 60]], "#3f8f5a"); R(98, 77, 24, 2, "#ffd27a");
    R(140, 124, 110, 40, "#5a3418"); R(142, 122, 52, 40, "#f1ecd8"); R(196, 122, 52, 40, "#f6efdc"); R(194, 122, 2, 40, "#c9b98f");   // the notebook, open
    for (let y = 128; y < 160; y += 5) { R(146, y, 44 - (y % 3) * 6, 1, "#6a6a80"); R(200, y, 40 - (y % 4) * 5, 1, "#6a6a80"); }
    for (let i = 0; i < 5; i++) R(206 + i * 4, 140 + (i % 2) * 3, 3, 1, "#3a78b8");             // a wiring sketch
    R(252, 130, 30, 3, "#e8b830"); R(280, 130, 4, 3, "#f1ecd8"); P(251, 131, "#2a2238");                                     // the pencil
    ell(80, 140, 9, 7, "#f2b04a"); ell(78, 138, 4, 3, "#ffd27a"); R(80, 131, 1, 3, "#5a3418");                              // a mango
    for (let i = 0; i < 12; i++) { const a = (t / 4000 + hash(i)) % 1; g.globalAlpha = 0.5 * Math.sin(a * Math.PI); P(90 + hash(i + 3) * 50, 110 - a * 50, "#fff4c0"); }
    g.globalAlpha = 1;
  }
  // one sentence, its own line breaks (the translation chooses its lines); the signature is a name
  const LAST = t("A FARM THAT RUNS ITSELF,\nKEPT BY GOOD PEOPLE,\nSO THE FAMILY CAN\nCOME HOME TO REST,\nNOT TO WORK.").split("\n").concat("        - ALIDAR");
  function page(t) {                    // the last page, the words appearing as you read them
    R(0, 0, W, H, "#3a2410"); R(30, 8, 260, 168, "#f1ecd8");
    for (let y = 26; y < 172; y += 14) R(36, y, 248, 1, "#c8c0a4");
    R(48, 8, 2, 168, "#e0a0a0");
    let left = Math.floor(t / 55);
    LAST.forEach((ln, i) => { const n = Math.max(0, Math.min(ln.length, left)); left -= ln.length + 6; if (n) text(ln.slice(0, n), 60, 24 + i * 22, "#2a3a78", 9); });
    g.globalAlpha = 0.25; k().ell(250, 150, 14, 10, "#c9a55a"); g.globalAlpha = 1;                                           // a mango stain
  }
  function road(t) {                    // update 5: the coast road east in the car, palms going by, the sea on the left
    const {heavens, palmCrown, trunk} = k();
    heavens(t + 9000, "day", 86, false);
    R(0, 86, W, 14, "#2a6aa2"); for (let i = 0; i < 16; i++) R((hash(i) * W - t / 40) % W + W * (((hash(i) * W - t / 40) % W) < 0), 88 + hash(i + 4) * 10, 5, 1, "#bfe3ff");
    R(0, 100, W, 80, "#4f9a3a"); R(0, 124, W, 30, "#5d6672"); R(0, 124, W, 1, "#c8c0a8"); R(0, 153, W, 1, "#c8c0a8");
    for (let x = -((t / 6) % 40); x < W; x += 40) R(x, 138, 18, 2, "#f1ecd8");                        // the lane marks rush past
    for (let i = 0; i < 6; i++) { const px = ((i * 70 - t / 9) % (W + 60) + W + 60) % (W + 60) - 30;   // palms on the verge
      trunk(px, 122, px + 4, 92, 3, 2); const c = palmCrown(px, 10); g.drawImage(c, px + 4 - c.width / 2, 84); }
    const bob = Math.sin(t / 90) > 0.6 ? 1 : 0, cx = 120, cy = 128 + bob;                         // the family car
    R(cx, cy + 4, 60, 14, "#2f6aa2"); R(cx + 10, cy - 6, 36, 11, "#2f6aa2"); R(cx + 13, cy - 4, 14, 8, "#bfe3ff"); R(cx + 29, cy - 4, 14, 8, "#bfe3ff");
    R(cx, cy + 9, 60, 1, "#1f4a78"); R(cx + 57, cy + 6, 3, 3, "#f2c14e");
    for (const wx of [cx + 8, cx + 42]) { R(wx, cy + 15, 11, 8, "#1d1d1d"); R(wx + 4, cy + 18, 3, 3, "#9aa5af"); }
    R(cx + 15, cy - 2, 5, 4, "#d8a070"); R(cx + 15, cy - 3, 5, 1, "#3a2418");                       // you, at the wheel
  }
  function airport(t) {                 // update 5: Toyawa airport, a small hot terminal and the plane lifting off
    const {heavens} = k();
    heavens(t + 15000, "dusk", 110, false);
    R(0, 110, W, 70, "#6a8a4a"); R(0, 140, W, 16, "#4a4f56"); for (let x = 0; x < W; x += 24) R(x, 147, 12, 2, "#f1ecd8");
    R(24, 84, 120, 28, "#e8dcc0"); R(20, 80, 128, 6, "#c8553d"); for (let x = 30; x < 140; x += 14) R(x, 92, 9, 12, "#8fc4e8");
    text("TOYAWA", 52, 78, "#2a2238", 7);
    const q = Math.min(1, t / 6000), x = 40 + q * 300, y = 144 - Math.max(0, q - 0.35) * 150;          // the plane takes off
    R(x, y - 4, 40, 6, "#f1ecd8"); R(x + 36, y - 3, 6, 4, "#f1ecd8"); R(x, y - 10, 6, 7, "#e0574b"); R(x + 14, y, 16, 2, "#9aa5af");
    for (let w = 0; w < 8; w++) P(x + 8 + w * 3, y - 2, "#3a78b8");
  }
  const PANELS = {sea, desk, page, road, airport};   // "farm" is the game's own farm scene, at dawn
  let stillAt = 0;
  const still = () => PANELS[run.where](stillAt);    // a story moment's painted place (made once, not every frame)

  // ---------------------------------------------------------------- the overlay
  let el = null, cv, face, run = null, gap = 0;     // gap: a card fading out, or a scene's "then" about to run
  function build() {
    if (el) return;
    el = document.createElement("div"); el.id = "cine"; el.hidden = true; el.className = "letterbox";
    el.innerHTML = `<div class="lbBar"><button class="btn skipBtn cineSkip">${esc(t("Skip ▸▸"))}</button></div>
      <div class="cineArt lbArt"><canvas width="${W}" height="${H}"></canvas>
        <div class="cineTitle"><div class="ctKick"></div><div class="ctBig"></div><div class="ctSub"></div></div><img class="ctFace" alt=""></div>
      <div class="cineCap"><canvas width="56" height="54"></canvas><div><div class="who"></div><div class="cineText"></div></div></div>`;
    document.body.appendChild(el);
    cv = el.querySelector(".cineArt canvas"); face = el.querySelector(".cineCap canvas");
    el.addEventListener("pointerdown", e => { if (e.target.closest(".cineSkip")) return; tap(); });
    el.querySelector(".cineSkip").onclick = () => run && finish();
  }
  // the art box of a letterbox (this one and the stage's): the UI pane less the Skip bar above and the words below.
  // Both reserve at least the same caption band, so a film and a staged play are the same size on the same screen.
  // (the band only grows, per layout mode: the tallest caption either has needed on this screen sets it for both)
  const capSeen = {};
  const capMin = () => Math.max(UI.is("cl") ? 104 : 120, capSeen[UI.mode] || 0);
  const capReset = () => { for (const m in capSeen) delete capSeen[m]; };
  function artFit(capH) {
    const p = UI.pane("ui"), ins = UI.insets(), rs = getComputedStyle(document.documentElement);
    const tap = parseFloat(rs.getPropertyValue("--tap")) || 34, h = Math.min(p.h, UI.vh() - ins.t - ins.b);
    if (capH) capSeen[UI.mode] = Math.min(Math.max(capSeen[UI.mode] || 0, Math.ceil(capH)), Math.floor(h * 0.4));
    capH = capH ? Math.min(Math.max(capH, capMin()), h * 0.4) : 0;
    return UI.pixelFit(W, H, p.w - 32, h - (tap + 12) - capH - 24);
  }
  function size(f) { cv.style.width = f.w + "px"; cv.style.height = f.h + "px"; el.style.setProperty("--cw", f.w + "px"); }
  function fit() {
    if (!el || !cv) return;
    const film = !!(run && run.lines), cap = el.querySelector(".cineCap");
    let f = artFit(capMin()); size(f);    // a title card keeps the same caption band as a film and the stage: one art size per screen
    if (film) {                         // the caption wraps to the art's width: measure it there, then fit once more
      const ch = cap.getBoundingClientRect().height;
      if (ch > capMin()) { f = artFit(ch); size(f); }
    }
  }
  function tap() {
    if (!run) return;
    if (run.lines) {
      const ln = run.lines[run.i];
      if (ln && run.shown < ln[2].length) run.t0 = -1e9;
      else next();
    } else run.until = 0;
  }
  function next() {
    run.i++;
    if (run.i >= run.lines.length) { finish(); return; }
    run.t0 = performance.now(); run.shown = -1;
    if (run.panels[run.i] !== run.panels[run.i - 1]) { run.from = canvas2(W, H); run.from.getContext("2d").drawImage(cv, 0, 0); run.p0 = performance.now(); }
  }
  function finish() {
    const r = run;
    if (!r) return;
    if (r.lines && !r.ending) {          // the intro ends on the farm's own title; the ending film on its closing card
      const cd = r.card && r.card.length ? r.card : null;
      r.ending = true; r.lines = null; r.until = performance.now() + (cd ? 4200 : 2400);
      el.classList.add("titlecard"); el.querySelector(".ctKick").textContent = "";
      el.querySelector(".ctBig").textContent = cd ? String(cd[0]).toUpperCase() : "GH-1 FARM";
      el.querySelector(".ctSub").textContent = cd ? cd.slice(1).join("\n") : t("A farm that runs itself");
      el.querySelector(".ctFace").hidden = true; return;
    }
    run = null; el.classList.add("out"); gap++;      // until the scene behind it starts, nothing else may open
    UI.layer.pop("cine");
    setTimeout(() => {
      if (!run) { el.hidden = true; el.className = "letterbox"; }   // (a film opened meanwhile keeps its own overlay)
      try { if (r.done) r.done(); } finally { gap--; }
    }, 380);
  }
  function loop(now) {
    if (!run) return;
    const r = run;
    if (r.lines) {
      const kind = r.panels[r.i];
      if (kind === "farm") Scenes.render(cv, "farm", now - r.start + 6000, "dawn", false);
      else paintOn(cv, () => PANELS[kind](now - r.t0));
      if (r.from && now - r.p0 < 700) {   // a dithered wipe between pictures
        const x = cv.getContext("2d"), n = Math.floor(16 * (1 - (now - r.p0) / 700));
        for (let by = 0; by < H; by += 4) for (let bx = 0; bx < W; bx += 4) if (((bx / 4) * 7 + (by / 4) * 13) % 16 < n) x.drawImage(r.from, bx, by, 4, 4, bx, by, 4, 4);
      }
      const [who, m, line] = r.lines[r.i], n = Math.min(line.length, Math.floor((now - r.t0) / 24));
      if (n !== r.shown) { r.shown = n; el.querySelector(".cineText").textContent = line.slice(0, n); el.querySelector(".cineCap .who").textContent = who === "me" ? W_YOU : (FACE_NAME[who] || npcName(who)).toUpperCase(); }
      drawFace(face, who, m, n < line.length && Math.floor(now / 110) % 2, now);
    } else {
      if (PANELS[r.where]) { stillAt = now - r.start + 3000; paintOn(cv, still); }   // the road, the airport, Grandpa's desk: a painted still
      else Scenes.render(cv, r.where, now - r.start + 5000, r.mode, !!r.rain);
      paintOn(cv, () => { g.globalAlpha = 0.45; R(0, 0, W, H, "#04060f"); g.globalAlpha = 1; });
      if (now > r.until) finish();
    }
    requestAnimationFrame(loop);
  }
  const W_YOU = t("YOU");                // the caption's name for the farmer
  function drawFace(c, who, m, talking, now) {
    const x = c.getContext("2d"); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 56, 54);
    if (who === "me") { const sh = farmerSheet(m); if (sh.complete && sh.naturalWidth) x.drawImage(sh, 12, 0, 56, 54, 0, 0, 56, 54); }
    else if (Portrait.has(who)) x.drawImage(Portrait.frame(who, m, talking, now % 3400 < 130), 12, 0, 56, 54, 0, 0, 56, 54);
  }
  function open(r) {
    build(); run = {...r, start: performance.now(), t0: performance.now(), i: 0, shown: -1};
    capReset();                         // the caption band starts from the screen's own size for each cutscene
    el.hidden = false; el.className = "letterbox " + (r.lines ? "film" : "titlecard"); void el.offsetWidth; el.classList.add("in");
    fit(); requestAnimationFrame(loop);
    UI.layer.push("cine", {el, close: () => run && finish(), modal: false, inert: false});   // Escape / back = Skip
  }
  // nothing starts over the boot screen, the language question or the landscape tip (it waits for them)
  let pend = 0;
  const gated = fn => (...a) => { pend++; UI.whenFree(() => { pend--; fn(...a); }); };

  // ---------------------------------------------------------------- what the game calls
  // the opening film: one picture per line (panels: the story's own list, else the old default)
  const intro = gated((lines, isNew, done, panels) => {
    panels = panels || (isNew ? ["sea", "desk", "page", "farm", "farm"] : ["desk", "page", "farm", "farm"]);
    open({lines, panels, done});
  });
  // any film of lines and pictures (the ending uses it): one picture per line, then its closing card if it has one
  const film = gated((lines, panels, done, card) => open({lines, panels, done, card}));
  // a story moment: a title card over a painted place, then letterbox bars while the scene plays in the speech box.
  // m: {where, lines, who, kick, big, sub, stage, night, rain, phone, then}; "then" runs once the bars lift (a story choice)
  const waiting = [];
  const asking = () => [say.cur, ...say.queue].some(n => n && n.choices);   // a question waits for its answer, even in a hidden box
  const sceneOn = () => asking() || (!$("guide").classList.contains("min") && ((say.cur && say.cur.scene) || say.queue.some(n => n.scene)));
  const free = () => UI.canShowModal() && !run && !gap && !pend && !document.body.classList.contains("cine") && !(window.Stage && Stage.busy()) && !sceneOn()
    && !(window.Diagnose && Diagnose.isOpen());   // its lines would sit hidden under the troubleshooting window
  function moment(m, front) {
    if (!free()) { if (front) waiting.unshift(m); else waiting.push(m); return; }      // never over another scene, nor over lines (or a choice) still in the speech box
    open({where: m.where, mode: m.night ? "night" : Scenes.modeNow(), rain: !!m.rain, until: performance.now() + 2600, done: () => scene(m)});
    if (m.phone) el.classList.add("phone");
    el.querySelector(".ctKick").textContent = m.kick || ""; el.querySelector(".ctBig").textContent = m.big || ""; el.querySelector(".ctSub").textContent = m.sub || "";
    const fc = el.querySelector(".ctFace"); fc.hidden = !m.who; if (m.who) fc.src = Portrait.url(m.who, "happy");
    el.classList.toggle("hasFace", !!m.who);
  }
  const after = m => { if (m.then) { gap++; setTimeout(() => { try { m.then(); } catch (e) { console.warn("cinema then", e); } finally { gap--; } }, 250); } };
  const nextUp = () => { if (waiting.length && free()) moment(waiting.shift(), true); };   // checked when it runs: the poll may have taken it
  function scene(m) {
    if (m.stage && window.Stage) { Stage.play(m.stage, () => { after(m); setTimeout(nextUp, 400); }); return; }   // acted out (stage.js)
    document.body.classList.add("cine");
    UI.layer.push("cineBars", {close: hideBox, modal: false, inert: false, focus: false});   // Escape / back: the box closes, the bars lift
    playScene(m.lines);
    const watch = () => {               // the bars lift when the last line of the scene is read, or the box is closed
      const on = (say.cur && say.cur.scene) || say.queue.some(n => n.scene);
      if (on && !$("guide").classList.contains("min")) { requestAnimationFrame(watch); return; }
      document.body.classList.remove("cine");
      UI.layer.pop("cineBars");
      after(m);
      setTimeout(nextUp, 400);
    };
    requestAnimationFrame(watch);
  }
  function hideBox() { if (window.Talk && Talk.waiting()) return; $("guide").classList.add("min"); $("sayHide").textContent = t("Show farmer"); }
  setInterval(nextUp, 800);             // a moment held back for a choice or a conversation goes on after it
  addEventListener("keydown", e => {    // the title card and the letterbox own the keys: Space/Enter move on, nothing walks the farmer
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    const card = run && el && !el.hidden, bars = !card && document.body.classList.contains("cine");
    if (!card && !bars) return;
    if (e.key === " " || e.key === "Enter") {
      if (card) tap();
      else if (say.cur && say.shown < say.cur.text.length) say.t0 = -1e9;   // as the speech box's Next: finish the words first
      else if (!Talk.waiting()) { if (say.queue.length) nextLine(); else hideBox(); }
    } else if (e.key === "Escape") return;   // a window may still close
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener("resize", () => run && fit());
  UI.on("layout", () => run && fit());
  return {intro, film, moment, busy: () => !!run || gap > 0 || pend > 0 || waiting.length > 0, artFit, capMin, capReset,
          kick: nextUp};   // a cutscene ended: next moment
})();
