// Staged cutscenes: little plays acted out by the villagers' own sprites over the village, the farm or a room, between
// letterbox bars. The scripts are in farmsim/cutscenes.py (META.talk.cuts, the format is documented there); story scenes
// without a hand staging are staged here from their lines. The words go through the game's own speech box and the stage
// waits for a tap. Skippable; the clock stands still while it plays; it fits a phone either way up.
// Shared helpers (g, R, S, META, scene, say, nextLine, paintOn, canvas2, Farmer, Village, Interior, Talk, Cinema, sfx...)
// come from app.js and the other scripts.
const Stage = (() => {
  const W = 320, H = 180;
  const cuts = () => (META && META.talk && META.talk.cuts) || {};
  const ease = q => q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2;
  const KIDS = ["rozi", "lina", "dodo_kid"];
  const canAct = w => w === "me" || !!(window.Farmer && Farmer.outfit(w));
  const nameOf = w => (typeof FACE_NAME !== "undefined" && FACE_NAME[w]) || npcName(w);

  // ---------------------------------------------------------------- the overlay
  let el = null, cv, bg, run = null;
  const queue = [];
  // the look: the shared letterbox (index.html) with the speech box centred under the art in the UI pane, for the
  // staged play and for a story scene read between the bars (body.cine) alike
  const css = document.createElement("style");
  css.textContent = `.btn.skipBtn{min-height:var(--tap);padding:6px 14px;font-size:var(--fs-sm)}
    #stage{z-index:var(--z-stage);cursor:pointer;touch-action:none}
    #stage .stArt{position:relative} #stage .lbCap{flex:none;width:1px}
    #stage.in{animation:transIn .4s steps(6) both} #stage.out{animation:transOut .38s steps(6) both}
    #stage .stTitle{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 8%;background:#04060f99}
    #stage.titled .stTitle{display:flex;animation:ctIn .9s steps(8) both}
    #stage .ctKick{color:var(--ink);letter-spacing:2px;font-size:max(12px,calc(var(--cw,640px)*.026));text-shadow:2px 2px 0 var(--edge)}
    #stage .ctBig{color:var(--gold);font-size:max(16px,calc(var(--cw,640px)*.058));letter-spacing:3px;text-shadow:3px 3px 0 var(--edge),-1px -1px 0 var(--gold-d);margin:4px 0}
    body.staging .bottom{z-index:var(--z-stage-guide);background:none} body.cine .bottom{z-index:var(--z-guide-over);background:none}
    body.staging header,body.staging .hotbar,body.staging .dock,body.staging .seedinfo,body.staging #pad,body.staging #toast{visibility:hidden}
    body.staging #sayMore,body.staging #sayTale,body.staging #sayHide,body.staging #sayChoices{display:none!important}
    body.staging .guide,body.cine .guide:not(.min){position:fixed!important;left:calc(var(--ui-l,0px) + var(--ui-w,100vw) / 2)!important;right:auto!important;top:auto!important;
      bottom:calc(8px + var(--sab))!important;transform:translateX(-50%)!important;margin:0!important;z-index:1;
      width:min(calc(var(--ui-w,100vw) - 16px),max(560px,var(--st-cw,620px)))!important;max-height:calc(var(--vh) - var(--sat) - var(--sab) - 16px)!important}
    body.cine .guide:not(.min){width:min(calc(var(--ui-w,100vw) - 16px),620px)!important;max-height:calc(var(--vh) * .89 - var(--sab) - 16px)!important}
    body.staging.st-gt .guide{top:var(--st-gt)!important;bottom:auto!important;max-height:calc(var(--vh) - var(--st-gt) - var(--sab) - 8px)!important}
    body.staging .guide.min{display:none}`;
  document.head.append(css);
  function build() {
    if (el) return;
    el = document.createElement("div"); el.id = "stage"; el.hidden = true; el.className = "letterbox";
    el.innerHTML = `<div class="lbBar"><button class="btn skipBtn stSkip">${esc(t("Skip ▸▸"))}</button></div>
      <div class="stArt lbArt"><canvas width="${W}" height="${H}"></canvas><div class="stTitle"><div class="ctKick"></div><div class="ctBig"></div></div></div>
      <div class="lbCap"></div>`;
    ($("app") || document.body).appendChild(el);    // inside the game's layer, so the speech box can sit over it
    cv = el.querySelector("canvas"); bg = canvas2(W, H);
    el.querySelector(".stSkip").onclick = e => { e.stopPropagation(); if (run) finish(); };
    el.addEventListener("pointerdown", e => { if (!e.target.closest(".stSkip")) tap(); });
    if (window.ResizeObserver) new ResizeObserver(() => run && requestAnimationFrame(fit)).observe($("guide"));
  }
  function fit() {                        // Cinema's rule: the same art size as a film on this screen, the speech box just under it
    if (!el || el.hidden || !run) return;
    const g0 = $("guide"), gh = g0.classList.contains("min") ? 0 : g0.getBoundingClientRect().height;
    run.capH = Math.max(run.capH || Cinema.capMin(), Math.ceil(gh));
    const f = Cinema.artFit(run.capH), b = document.body;
    cv.style.width = f.w + "px"; cv.style.height = f.h + "px";
    el.style.setProperty("--cw", f.w + "px"); b.style.setProperty("--st-cw", f.w + "px");
    const cap = el.querySelector(".lbCap"); cap.style.height = Math.round(Math.min(run.capH, Math.max(0, innerHeight * 0.4))) + "px";
    b.style.setProperty("--st-gt", Math.round(cap.getBoundingClientRect().top) + "px"); b.classList.add("st-gt");
  }
  addEventListener("resize", () => run && fit());
  UI.on("layout", () => run && fit());

  // ---------------------------------------------------------------- the speech box: our lines, and the taps that move them on
  function tap() {
    const b = run && run.block;
    if (!b) return;
    if (b.kind === "say") {
      if (say.cur === b.item && say.shown < b.item.text.length) say.t0 = -1e9;     // finish the words first
      else b.done = true;
    } else if (b.kind === "title") b.done = true;
  }
  document.addEventListener("click", e => {        // the speech box belongs to the stage while it plays
    if (!run || !e.target.closest || !e.target.closest("#guide")) return;
    e.stopImmediatePropagation(); e.preventDefault(); tap();
  }, true);
  addEventListener("keydown", e => {               // keys don't walk the farmer about behind the curtain
    if (!run || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;   // F5 still reloads, F12 still inspects
    if (e.key === " " || e.key === "Enter") tap();
    else if (e.key === "Escape") finish();
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  function sayLine(who, m, text) {
    const item = {text, m, scene: true, stage: true, who: who === "me" ? null : {id: who, face: who, name: nameOf(who)}};
    say.queue.unshift(item); nextLine();
    $("guide").classList.remove("min"); $("sayNext").hidden = false;
    requestAnimationFrame(fit);
    return item;
  }

  // ---------------------------------------------------------------- the light, the sounds
  const LIGHT = {day: {tint: null, a: 0}, dusk: {tint: "#ff9a52", a: 0.22, dark: 0.12}, night: {tint: "#16204a", a: 0.62, glow: true},
                 rain: {tint: "#5a6878", a: 0.32, rain: 1}, storm: {tint: "#1a2232", a: 0.62, rain: 2, flash: true, glow: true}};
  function gameLight() {
    const dl = daylight(), w = S.weather;
    if (w.rain) return w.look === "storm" || dl < 0.3 ? "storm" : "rain";
    return dl < 0.28 ? "night" : dl < 0.75 ? "dusk" : "day";
  }
  const SFX = {
    chime: () => [1319, 1568, 2093].forEach((f, k) => tone({f, type: "triangle", dur: 0.22, vol: 0.05, at: k * 0.08})),
    bell: () => { tone({f: 660, type: "sine", dur: 1.4, vol: 0.08}); tone({f: 1320, type: "sine", dur: 0.9, vol: 0.03}); },
    gong: () => tone({f: 110, f2: 100, type: "sine", dur: 2.2, vol: 0.16, vib: 3}),
    kentongan: () => { for (let k = 0; k < 3; k++) tone({f: 520, f2: 480, type: "square", dur: 0.07, vol: 0.06, at: k * 0.32, filter: ["bandpass", 900], q: 4}); },
    knock: () => { for (let k = 0; k < 3; k++) tone({f: 160, f2: 120, type: "square", dur: 0.05, vol: 0.12, at: k * 0.16, filter: ["lowpass", 500]}); },
    door: () => { tone({f: 220, f2: 170, type: "square", dur: 0.09, vol: 0.04, filter: ["lowpass", 700]}); hiss({dur: 0.12, vol: 0.03, at: 0.08, filter: ["lowpass", 900]}); },
    splash: () => hiss({dur: 0.4, vol: 0.1, filter: ["bandpass", 1800], q: 0.8}),
    pop: () => tone({f: 300, f2: 900, type: "triangle", dur: 0.08, vol: 0.08}),
    whoosh: () => hiss({dur: 0.35, vol: 0.08, filter: ["bandpass", 900], q: 0.6}),
    strum: () => [196, 247, 294, 392].forEach((f, k) => tone({f, type: "triangle", dur: 0.6, vol: 0.04, at: k * 0.03})),
    step: () => hiss({dur: 0.035, vol: 0.03, filter: ["bandpass", 1100], q: 2}),
    heart: () => { tone({f: 880, type: "triangle", dur: 0.08, vol: 0.05}); tone({f: 1175, type: "triangle", dur: 0.12, vol: 0.05, at: 0.08}); },
  };
  function sound(n) { try { (SFX[n] || sfx[n] || (() => {}))(); } catch { /* no audio yet */ } }

  // ---------------------------------------------------------------- the pictures: emotes and props, a few pixels each
  const EMO = {        // 7 x 7: . clear, k ink, r red, w white, b blue, y yellow, g grey
    heart: [".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r...", "......."],
    heart_break: [".rr.rr.", "rrrwrrr", "rrw.rrr", ".rrwrr.", "..rwr..", "...r...", "......."],
    music: ["...kk..", "...k.k.", "...k..k", "...k...", ".kkk...", "kkkk...", ".kk...."],
    sweat: ["...b...", "..bb...", "..bbb..", ".bbwbb.", ".bbbbb.", "..bbb..", "......."],
    anger: [".r...r.", "rr...rr", ".......", ".......", "rr...rr", ".r...r.", "......."],
    question: [".kkkk..", "kk..kk.", "....kk.", "...kk..", "..kk...", ".......", "..kk..."],
    exclaim: ["..rr...", "..rr...", "..rr...", "..rr...", "..rr...", ".......", "..rr..."],
    idea: ["..yyy..", ".yywyy.", ".yyyyy.", ".yyyyy.", "..yyy..", "..ggg..", "..ggg.."],
    zzz: ["bbbb...", "..b....", ".b.....", "bbbb...", "....bbb", ".....b.", "....bbb"],
    tear: ["...b...", "...b...", "..bbb..", "..bbb..", ".bbwbb.", "..bbb..", "......."],
    sparkle: ["...y...", "...y...", ".yywyy.", "yywwwyy", ".yywyy.", "...y...", "...y..."],
    dots: [".......", ".......", ".......", "kk.kk.k", "kk.kk.k", ".......", "......."],
  };
  const EC = {k: "#2a2238", r: "#e0574b", w: "#ffffff", b: "#4a9ae0", y: "#f2c14e", g: "#9aa5af"};
  function emote(kind, x, y, age) {
    const q = Math.min(1, age / 140), lift = Math.round(age / 600), map = EMO[kind];
    if (!map) return;
    if (q < 1) { R(x - 2, y - 4, 5, 4, "#070914"); R(x - 1, y - 3, 3, 2, "#f6efdc"); return; }   // pops out of nothing
    const bx = x - 5, by = y - 11 - lift;
    R(bx, by, 11, 10, "#070914"); R(bx + 1, by + 1, 9, 8, "#f6efdc"); R(bx + 1, by + 10, 3, 1, "#070914"); R(bx + 2, by + 9, 1, 1, "#f6efdc");
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const c = map[j][i]; if (c !== ".") R(bx + 2 + i, by + 1 + j, 1, 1, EC[c]); }
  }
  // a prop at its foot (x, y); held: smaller, in the hand
  function prop(kind, x, y, t, held) {
    const D = "#2a1a10";
    switch (kind) {
      case "lantern": R(x - 3, y - 9, 7, 9, D); R(x - 2, y - 8, 5, 7, "#ffd27a"); R(x - 1, y - 7, 3, 5, "#fff4c0"); R(x - 1, y - 11, 3, 2, D); break;
      case "kite": {
        const kx = x + 20 + Math.sin(t / 900) * 5, ky = y - 64 + Math.cos(t / 700) * 4;
        g.globalAlpha = 0.7; for (let s = 0; s < 1; s += 0.06) R(x + (kx - x) * s, y - 10 + (ky - y + 10) * s + Math.sin(s * 3.1) * 5, 1, 1, "#f1ecd8"); g.globalAlpha = 1;
        R(kx - 3, ky - 4, 7, 8, "#e0574b"); R(kx, ky - 4, 1, 8, "#f2c14e"); R(kx - 3, ky, 7, 1, "#f2c14e");
        for (let s = 0; s < 4; s++) R(kx + Math.sin(t / 300 + s) * 2, ky + 5 + s * 3, 2, 1, ["#5aa9e6", "#f2c14e"][s % 2]);
        break;
      }
      case "basket": { const w = held ? 8 : 14, h = held ? 5 : 7;
        R(x - w / 2 - 1, y - h - 1, w + 2, h + 1, D); R(x - w / 2, y - h, w, h, "#c9a55a");
        for (let i = 1; i < w; i += 2) R(x - w / 2 + i, y - h, 1, h, "#a8823a");
        R(x - w / 2 + 1, y - h - 2, w - 2, 2, "#5aa54a"); R(x - 2, y - h - 3, 2, 2, "#e0574b"); R(x + 2, y - h - 2, 2, 2, "#f39c2c"); break; }
      case "stone": R(x - 4, y - 4, 8, 4, D); R(x - 3, y - 4, 6, 3, "#9a9a90"); R(x - 2, y - 4, 3, 1, "#c0c0b8"); break;
      case "cup": R(x - 2, y - 5, 5, 5, D); R(x - 1, y - 4, 3, 4, "#f1ecd8"); R(x - 1, y - 4, 3, 1, "#5a3418"); R(x + 2, y - 3, 1, 2, D); break;
      case "letter": R(x - 4, y - 5, 9, 6, D); R(x - 3, y - 4, 7, 4, "#f6efdc"); R(x - 3, y - 4, 1, 1, "#c9b98f"); R(x - 2, y - 3, 1, 1, "#c9b98f"); R(x, y - 2, 1, 1, "#c9b98f");
        R(x + 2, y - 3, 1, 1, "#c9b98f"); R(x + 3, y - 4, 1, 1, "#c9b98f"); R(x + 2, y - 4, 2, 2, "#e0574b"); break;
      case "fish": R(x - 5, y - 4, 9, 4, D); R(x - 4, y - 3, 7, 2, "#9ab8d0"); R(x - 4, y - 3, 7, 1, "#c8dcec"); R(x + 4, y - 5, 2, 2, "#7a98b0"); R(x + 4, y - 1, 2, 1, "#7a98b0"); R(x - 3, y - 3, 1, 1, D); break;
      case "guitar": R(x - 4, y - 7, 7, 7, D); R(x - 3, y - 6, 5, 5, "#b5702f"); R(x - 1, y - 4, 1, 1, D); R(x, y - 14, 1, 8, "#5a3418"); R(x - 1, y - 15, 3, 2, D); break;
      case "chair": R(x - 4, y - 14, 2, 14, "#7a5530"); R(x + 3, y - 7, 2, 7, "#7a5530"); R(x - 4, y - 8, 9, 2, "#a8753a"); R(x - 4, y - 14, 2, 7, "#8a5a2b"); break;
      case "table": R(x - 11, y - 10, 22, 4, D); R(x - 10, y - 10, 20, 3, "#a8753a"); R(x - 9, y - 6, 2, 6, "#7a5530"); R(x + 7, y - 6, 2, 6, "#7a5530"); break;
      case "umbrella": {                       // the canopy rides over a head; drawn in the top pass
        const cy = y - 31;
        if (held !== "canopy") { R(x, cy + 2, 1, held ? 20 : 32, "#3a2418"); if (!held) R(x - 1, y - 2, 2, 2, "#3a2418"); break; }
        for (let i = 0; i < 7; i++) { const w = 4 + i * 4; R(x - w / 2, cy - 6 + i, w, 1, i % 2 ? "#c8403a" : "#e0574b"); }
        for (let s = -12; s <= 12; s += 6) R(x + s - 1, cy + 1, 3, 1, s % 12 ? "#f1ecd8" : "#c8403a");
        R(x - 14, cy + 1, 1, 1, "#070914"); R(x + 14, cy + 1, 1, 1, "#070914"); R(x, cy - 8, 1, 2, "#3a2418");
        break;
      }
      case "mat": R(x - 16, y - 5, 32, 8, "#7a6a3a"); R(x - 15, y - 4, 30, 6, "#d8c080"); for (let i = -14; i < 15; i += 3) R(x + i, y - 4, 1, 6, "#c0a868"); break;
      case "seedling": R(x - 3, y - 2, 7, 2, "#6a4a2a"); R(x, y - 7, 1, 5, "#3e8f3a"); R(x - 3, y - 8, 3, 2, "#5aa54a"); R(x + 1, y - 9, 3, 2, "#6cc37a"); break;
      case "pouch": R(x - 3, y - 5, 6, 5, D); R(x - 2, y - 4, 4, 4, "#c9a55a"); R(x - 2, y - 3, 4, 1, "#a8823a"); R(x, y - 7, 1, 2, "#7a5530"); break;
      case "bucket": R(x - 4, y - 7, 9, 7, D); R(x - 3, y - 6, 7, 6, "#7a8a9a"); R(x - 3, y - 6, 7, 1, "#4a8ac0"); R(x - 3, y - 9, 7, 1, "#3a3d42"); break;
    }
  }

  // ---------------------------------------------------------------- the backdrop: the real village, farm or room, without its people
  function roomArt(id) {                // a room is painted once, still, then panned over
    const old = scene, vp = Village.people, ow = VW, oh = VH;
    try {
      scene = "in:" + id; Village.people = () => []; Interior.bare = true;
      const rw = Interior.W(), rh = Interior.H(), c = canvas2(rw + 80, rh + 80);
      VW = rw + 80; VH = rh + 80;
      paintOn(c, () => { Interior.draw(performance.now(), -40, -40); Interior.front(performance.now(), -40, -40); });
      return c;
    } finally { scene = old; Village.people = vp; VW = ow; VH = oh; Interior.bare = false; }
  }
  function backdrop(t, cx, cy) {
    const r = run, ow = VW, oh = VH;
    if (r.room) { paintOn(bg, () => { R(0, 0, W, H, "#0b0d18"); g.drawImage(r.room, -cx - 40, -cy - 40); }); return; }
    VW = W; VH = H;
    try {
      paintOn(bg, () => {
        if (r.where === "village") Village.backdrop(t, cx, cy);
        else {                            // the farm, as the game draws it. The game's own frame skips the world while we play,
          const dt0 = frameDt;            // so this is the only step of the herd, the fish and the decorations: by our own clock
          frameDt = Math.min(0.1, Math.max(0, (t - (r.bgLast || t - 16)) / 1000)); r.bgLast = t;
          try {
            ground(t, cx, cy);
            for (const pid of Object.keys(META.plots)) {
              const [ox, oy] = plotXY(pid);
              if (ox - cx > W || ox + PW - cx < 0 || oy - cy > H || oy + PH - cy < 0) continue;
              g.save(); g.translate(ox - cx, oy - cy); g.beginPath(); g.rect(-4, -4, PW + 8, PH + 8); g.clip(); drawPlot(t, pid); g.restore();
            }
          } finally { frameDt = dt0; }
        }
      });
    } finally { VW = ow; VH = oh; }
  }

  // ---------------------------------------------------------------- playing a script
  let pend = 0;                        // a play waiting for the boot screen, the language question or the landscape tip
  function play(cut, done, opts = {}) {
    if (!cut || !cut.script) { if (done) done(); return; }
    if (run || pend) { queue.push([cut, done, opts]); return; }
    if (!UI.canShowModal()) { pend++; UI.whenFree(() => { pend--; play(cut, done, opts); }); return; }
    build();
    const where = cut.where || "village", now = performance.now();
    run = {cut, done, where, script: cut.script, i: 0, block: null, actors: {}, props: {}, emotes: [], jump: opts.jump || 0,
           cam: {x: cut.cam[0], y: cut.cam[1], pan: null}, light: gameLight(), lightFrom: null, fade: null, shake: null,
           stash: say.queue.filter(n => !n.scene).concat(say.cur && (say.cur.choices || (!say.cur.scene && !$("guide").classList.contains("min"))) ? [say.cur] : []),   // a question waiting for its answer comes back after
           speed0: speed, bgT: -1e9, bgKey: "", t0: now, room: null, guideOpen: !$("guide").classList.contains("min")};
    if (where.startsWith("in:")) run.room = roomArt(where.slice(3));
    say.queue = say.queue.filter(n => n.scene && !n.stage);
    if (speed !== 0 && !opts.keepClock) setSpeed(0);
    try { lastCut = absMin(); } catch { /* no farm yet (the preview) */ }       // story moments start the quiet gap too
    if (pop && typeof closePop === "function") closePop();
    el.hidden = false; el.className = "letterbox"; void el.offsetWidth; el.classList.add("in");
    $("guide").classList.add("min");               // the box comes back with the first line
    document.body.classList.add("staging");
    UI.layer.push("stage", {el, close: () => run && finish(), modal: false, inert: false});   // Escape / back = Skip
    if (Cinema.capReset) Cinema.capReset();      // each cutscene starts from the screen's own caption band
    fit(); steps(); requestAnimationFrame(loop);
  }
  function finish() {
    const r = run;
    if (!r) return;
    run = null;
    UI.layer.pop("stage");
    say.queue = r.stash.concat(say.queue.filter(n => !n.stage && !r.stash.includes(n)));
    if (say.cur && (say.cur.stage || r.stash.includes(say.cur))) { if (say.queue.length) nextLine(); else say.cur = null; }
    if (!r.guideOpen || !say.cur) { $("guide").classList.add("min"); $("guide").classList.remove("npc"); $("sayHide").textContent = t("Show farmer"); }
    else { $("guide").classList.remove("min"); $("sayHide").textContent = t("Hide"); }
    if (r.speed0 !== 0 && speed === 0) setSpeed(r.speed0);
    try { lastCut = absMin(); } catch { /* no farm yet */ }
    el.classList.add("out");
    setTimeout(() => {
      if (run) return;
      el.hidden = true; el.className = "letterbox"; document.body.classList.remove("staging", "st-gt");
      if (r.done) try { r.done(); } catch (e) { console.warn(e); }
      if (!run && queue.length) setTimeout(() => !run && !pend && queue.length && play(...queue.shift()), 300);
      else if (!run && Cinema.kick) setTimeout(() => !run && Cinema.kick(), 300);          // a story moment that waited for us
    }, 380);
  }
  const fast = () => run.i < run.jump;   // the preview's fast-forward: everything before step `jump` happens at once
  function steps() {                    // run steps until one has to wait
    while (run && !run.block && run.i < run.script.length) {
      const s = run.script[run.i];
      let held = false;
      try { held = exec(s); } catch (e) { console.warn("stage step", s, e); }
      if (!run) return;
      if (held) { run.block = held; if (fast()) run.block = null; else return; }
      run.i++;
    }
    if (run && !run.block && run.i >= run.script.length) finish();
  }
  function actor(w) { return run.actors[w]; }
  function exec(s) {
    const [k, ...a] = s, now = performance.now(), r = run;
    if (k === "cam") {
      const [x, y, ms] = a;
      if (!ms || fast()) { r.cam.x = x; r.cam.y = y; r.cam.pan = null; }
      else r.cam.pan = {fx: r.cam.x, fy: r.cam.y, tx: x, ty: y, t0: now, ms};
    } else if (k === "at") {
      const [w, x, y, dir] = a;
      if (!canAct(w)) return false;
      r.actors[w] = {w, o: w === "me" ? (Farmer.outfit(outfit()) ? outfit() : "farmer") : w, x, y, dir, kid: KIDS.includes(w), walk: null, dist: 0, hold: ""};
    } else if (k === "walk") {
      const [w, x, y, ms] = a, p = actor(w);
      if (!p) return false;
      if (!ms || fast()) { p.x = x; p.y = y; p.walk = null; }
      else p.walk = {fx: p.x, fy: p.y, tx: x, ty: y, t0: now, ms};
      const dx = x - p.x, dy = y - p.y;
      if (dx || dy) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    } else if (k === "face") { const p = actor(a[0]); if (p) p.dir = a[1]; }
    else if (k === "emote") { if (!fast() && actor(a[0])) { r.emotes = r.emotes.filter(e => e.w !== a[0]); r.emotes.push({w: a[0], kind: a[1], t0: now}); } }
    else if (k === "say") {
      if (fast()) return false;
      return {kind: "say", item: sayLine(a[0], a[1], a[2]), who: a[0]};
    } else if (k === "wait") {
      if (fast()) return false;
      return a[0] ? {kind: "wait", until: now + a[0]} : {kind: "settle"};
    } else if (k === "sfx") { if (!fast()) sound(a[0]); }
    else if (k === "fade") {
      if (fast()) { r.fade = a[0] === "out" ? {to: 1, t0: -1e9} : null; return false; }
      r.fade = {from: r.fade ? r.fade.to : 0, to: a[0] === "out" ? 1 : 0, t0: now};
      return {kind: "wait", until: now + 520};
    } else if (k === "prop") r.props[a[0]] = {kind: a[0].split(":")[0], x: a[1], y: a[2]};
    else if (k === "unprop") delete r.props[a[0]];
    else if (k === "hold") { const p = actor(a[0]); if (p) p.hold = a[1] || ""; }
    else if (k === "leave") delete r.actors[a[0]];
    else if (k === "light") { if (a[0] !== r.light) { r.lightFrom = fast() ? null : {kind: r.light, t0: now}; r.light = a[0]; } }
    else if (k === "shake") { if (!fast()) r.shake = {t0: now, ms: a[0]}; }
    else if (k === "title") {
      if (fast()) return false;
      el.querySelector(".ctKick").textContent = a[0]; el.querySelector(".ctBig").textContent = a[1];
      el.classList.add("titled");
      return {kind: "title", until: now + 2600};
    }
    return false;
  }
  function moving() { return run.cam.pan || Object.values(run.actors).some(p => p.walk); }
  function update(now) {
    const r = run, c = r.cam;
    if (c.pan) { const q = Math.min(1, (now - c.pan.t0) / c.pan.ms), e = ease(q); c.x = c.pan.fx + (c.pan.tx - c.pan.fx) * e; c.y = c.pan.fy + (c.pan.ty - c.pan.fy) * e; if (q >= 1) c.pan = null; }
    for (const p of Object.values(r.actors)) {
      p.moving = false;
      if (!p.walk) continue;
      const w = p.walk, q = Math.min(1, (now - w.t0) / w.ms), nx = w.fx + (w.tx - w.fx) * q, ny = w.fy + (w.ty - w.fy) * q;
      p.dist += Math.hypot(nx - p.x, ny - p.y); p.x = nx; p.y = ny; p.moving = q < 1;
      if (q >= 1) p.walk = null;
    }
    r.emotes = r.emotes.filter(e => now - e.t0 < 1800);
    const b = r.block;
    if (b) {
      const over = b.kind === "say" ? b.done || say.cur !== b.item || $("guide").classList.contains("min")
        : b.kind === "settle" ? !moving() : b.kind === "title" ? b.done || now > b.until : now > b.until;
      if (over) {
        if (b.kind === "title") el.classList.remove("titled");
        r.block = null; r.i++; steps();
      }
    }
  }
  function draw(now) {
    const r = run, t = now, sh = r.shake && now - r.shake.t0 < r.shake.ms ? Math.round(Math.sin(now / 23) * 2) : 0;
    const cx = Math.round(r.cam.x - W / 2) + sh, cy = Math.round(r.cam.y - H / 2) + (sh ? Math.round(Math.cos(now / 31)) : 0);
    const key = cx + "," + cy;
    if (key !== r.bgKey || now - r.bgT > 90) { r.bgKey = key; r.bgT = now; backdrop(t, cx, cy); }   // the scenery at about 11 fps, the people at full speed
    const x = cv.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(bg, 0, 0);
    paintOn(cv, () => {
      const P = Object.values(r.props), A = Object.values(r.actors), talker = r.block && r.block.kind === "say" && say.shown < r.block.item.text.length ? r.block.who : null;
      for (const p of P) if (p.kind === "mat") prop("mat", p.x - cx, p.y - cy, t);
      const all = [...P.filter(p => p.kind !== "mat").map(p => ({y: p.y, p})), ...A.map(a => ({y: a.y, a}))].sort((u, v) => u.y - v.y);
      for (const d of all) {
        if (d.p) { prop(d.p.kind, d.p.x - cx, d.p.y - cy, t); continue; }
        const a = d.a, k = a.kid ? 0.75 : 1, f = a.moving ? Math.floor(a.dist / 5) % 4 : 0;
        const sx = Math.round(a.x - cx), sy = Math.round(a.y - cy) - (talker === a.w && Math.floor(now / 140) % 2 ? 1 : 0);
        if (sx < -30 || sx > W + 30 || sy < -10 || sy > H + 50) continue;
        g.globalAlpha = 0.3; R(sx - 5 * k, sy - 1, 11 * k, 2, "#0b1a10"); g.globalAlpha = 1;
        const hx = a.dir === "left" ? sx - 7 : a.dir === "right" ? sx + 7 : sx + 5, hy = sy - 12;
        if (a.hold && a.dir === "up" && a.hold !== "umbrella") prop(a.hold, hx, hy, t, true);
        g.drawImage(Farmer.sprite(a.o, a.dir, a.moving ? "walk" : "idle", f, ""), Math.round(sx - 16 * k), Math.round(sy - 32 * k), Math.round(32 * k), Math.round(36 * k));
        if (a.hold === "umbrella") prop("umbrella", sx + 4, sy, t, true);
        else if (a.hold && a.dir !== "up") prop(a.hold, hx, hy, t, true);
      }
      for (const p of P) if (p.kind === "umbrella") prop("umbrella", p.x - cx, p.y - cy, t, "canopy");                 // canopies over heads
      for (const a of A) if (a.hold === "umbrella") prop("umbrella", Math.round(a.x - cx) + 4, Math.round(a.y - cy) - 2, t, "canopy");
      for (const p of P) if (p.kind === "kite") prop("kite", p.x - cx, p.y - cy, t);
      light(now, cx, cy, P, A);
      for (const e of r.emotes) { const a = r.actors[e.w]; if (a) emote(e.kind, Math.round(a.x - cx), Math.round(a.y - cy) - (a.kid ? 28 : 36), now - e.t0); }
      if (r.fade) { const q = Math.min(1, (now - r.fade.t0) / 500); g.globalAlpha = Math.max(0, Math.min(1, r.fade.from + (r.fade.to - r.fade.from) * q)); R(0, 0, W, H, "#04060f"); g.globalAlpha = 1; }
    });
  }
  function tint(kind, a) {
    const L = LIGHT[kind];
    if (!L || !L.tint || a <= 0) return;
    g.globalCompositeOperation = "multiply"; g.globalAlpha = L.a * a; R(0, 0, W, H, L.tint);
    if (L.dark) { g.globalAlpha = L.dark * a; R(0, 0, W, H, "#1a1030"); }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
  function light(now, cx, cy, P, A) {
    const r = run, L = LIGHT[r.light] || LIGHT.day, q = r.lightFrom ? Math.min(1, (now - r.lightFrom.t0) / 700) : 1;
    if (q < 1) tint(r.lightFrom.kind, 1 - q); else r.lightFrom = null;
    tint(r.light, q);
    if (L.glow) {                                   // lanterns glow in the dark
      g.globalCompositeOperation = "lighter";
      const lamps = P.filter(p => p.kind === "lantern").map(p => [p.x - cx, p.y - cy - 5]).concat(A.filter(a => a.hold === "lantern").map(a => [a.x - cx + 5, a.y - cy - 14]));
      for (const [lx, ly] of lamps) { const gr = g.createRadialGradient(lx, ly, 1, lx, ly, 26); gr.addColorStop(0, "rgba(255,210,122,0.55)"); gr.addColorStop(1, "rgba(255,210,122,0)"); g.fillStyle = gr; g.fillRect(lx - 26, ly - 26, 52, 52); }
      g.globalCompositeOperation = "source-over";
    }
    if (L.rain && !r.room) {                        // rain falls outdoors; indoors you only hear it
      g.globalAlpha = 0.55;
      const n = L.rain > 1 ? 70 : 44;
      for (let i = 0; i < n; i++) { const sx = (hash(i * 3.7) * (W + 40) + now / 9 * (1 + hash(i))) % (W + 40) - 20, sy = (hash(i * 9.1) * H + now / 2.2 * (0.8 + hash(i + 7) * 0.5)) % H; R(sx, sy, 1, 5, "#c8d8e8"); }
      g.globalAlpha = 1;
    }
    if (L.flash && Math.sin(now / 1700) > 0.996) { g.globalAlpha = 0.5; R(0, 0, W, H, "#e8f0ff"); g.globalAlpha = 1; }
  }
  function loop(now) {
    if (!run) return;
    try { update(now); if (run) draw(now); } catch (e) { console.warn("stage", e); finish(); return; }
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- story scenes staged by themselves
  const EMOTE_OF = {laugh: "music", shocked: "exclaim", confused: "question", sad: "tear", crying: "tear", starstruck: "sparkle",
                    nervous: "sweat", thinking: "dots", determined: "idea", proud: "sparkle", sleepy: "zzz"};
  const toward = (a, b) => Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) * 1.5 ? (b[0] > a[0] ? "right" : "left") : (b[1] > a[1] ? "down" : "up");
  function auto(who, i) {               // never lets a story moment fail: no staging, and the old letterbox scene plays
    try { return autoStage(who, i); } catch (e) { console.warn("stage auto", e); return null; }
  }
  function autoStage(who, i) {
    const M = META.story, ch = who === "ch", st = ch ? M.chapters[i] : M.chains[who] && M.chains[who][i];
    if (!st || !st.scene || !st.scene.length) return null;
    const own = Object.entries(cuts()).find(([, c]) => c.trigger === `story:${ch ? "ch" : who}:${i}`);
    if (own) return {...own[1], id: own[0]};
    const lines = st.scene, cast = [...new Set(lines.map(l => l[0]).filter(w => w !== "me" && canAct(w)))];
    if (!ch && canAct(who) && !cast.includes(who)) cast.unshift(who);
    let where = "village", home = [1050, 676], side = 1;
    if (ch) { where = "farm"; home = [548, 366]; side = 1; }
    else { const p = Village.people().find(q => q.o === who) || Village.people().find(q => q.o === cast[0]); if (p) home = (p.day || p.night).slice(); side = home[0] < 800 ? 1 : -1; }
    const spot = {}, OFF = [[0, 0], [-24, 6], [-22, -10], [-46, 2], [-44, -12]];
    cast.forEach((w, k) => { const [dx, dy] = OFF[Math.min(k, OFF.length - 1)]; spot[w] = [Math.round(home[0] + dx * side), Math.round(home[1] + dy)]; });
    const me0 = [home[0] + side * 96, home[1] + 22], me1 = [home[0] + side * 26, home[1] + 4], main = cast[0];
    const script = [["cam", Math.round((home[0] + me1[0]) / 2 - side * 6), home[1] - 12, 0]];
    for (const w of cast) script.push(["at", w, ...spot[w], "down"]);
    script.push(["at", "me", ...me0, side > 0 ? "left" : "right"], ["walk", "me", ...me1, 1500], ["wait", 0]);
    if (main) script.push(["face", "me", toward(me1, spot[main])], ["face", main, toward(spot[main], me1)]);
    const last = {};
    lines.forEach(([w, m, text], n) => {
      const at = w === "me" ? me1 : spot[w];
      if (at && w !== "me") script.push(["face", w, toward(at, me1)]);
      else if (w === "me" && main && lines[n + 1]) { const nx = lines[n + 1][0]; if (spot[nx]) script.push(["face", "me", toward(me1, spot[nx])]); }
      if (at && EMOTE_OF[m] && last[w] !== m && n % 2 === 0) script.push(["emote", w, EMOTE_OF[m]]);
      last[w] = m;
      script.push(["say", w, m, text]);
    });
    if (main && !ch) script.push(["emote", main, "heart"], ["sfx", "heart"]);
    script.push(["wait", 700]);
    return {who: cast, where, cam: script[0].slice(1, 3), script, auto: true};
  }

  // ---------------------------------------------------------------- written cutscenes start by themselves
  // pacing: a quiet hour and a half of game time after any staged play, at most 3 written cuts a day, one per trigger
  const GAP = 90, PER_DAY = 3;
  let lastScene = null, enterKind = null, enterAt = 0, mornDay = -1, festDay = -1, lastCut = -1e9, today = {day: -1, n: 0, trig: new Set()};
  const absMin = () => S.farm.calendar.day * 1440 + S.clock_min;
  const seen = id => ((S.farm.talk && S.farm.talk.seen) || []).includes(id);
  function idle() {
    return !!(S && META && META.talk && !run && !pend && !queue.length && !pop && !Cinema.busy() && !document.body.classList.contains("cine")
      && !(window.Games && Games.open()) && !(window.Fanfare && Fanfare.busy()) && !(typeof tour !== "undefined" && tour) && !(window.Diagnose && Diagnose.isOpen())
      && S.farm.story.keeps.includes("notebook") && !(say.cur && say.cur.choices) && absMin() - lastCut >= GAP);
  }
  const markSeen = id => { const t = S.farm.talk = S.farm.talk || {}; t.seen = t.seen || []; if (!t.seen.includes(id)) t.seen.push(id); };
  function tryTrigger(trig) {
    const day = S.farm.calendar.day;
    if (today.day !== day) today = {day, n: 0, trig: new Set()};
    if (today.n >= PER_DAY || today.trig.has(trig)) return false;
    for (const [id, c] of Object.entries(cuts())) {
      if (c.trigger !== trig || seen(id) || !Talk.holds(c.when, c.who[0]) || !c.who.every(canAct)
          || c.who.some(w => (S.farm.story.away || []).includes(w))) continue;   // gone home: not in any scene (the farm agrees)
      lastCut = absMin(); today.n++; today.trig.add(trig);
      markSeen(id);                     // here only, until the farm hears of it
      play(c, () => { markSeen(id); send({cmd: "talk", action: "cut", node: id}); });   // seen (points, flag) once it has played or been skipped: a reload mid-cut plays it again
      return true;
    }
    return false;
  }
  function poll() {
    if (!S || !META) return;
    if (scene !== lastScene) {
      lastScene = scene;
      enterKind = scene === "village" ? "village" : scene === "farm" ? "farm" : scene === "in:home" ? "home" : null; enterAt = performance.now() + 1600;
    }
    if (enterKind && performance.now() > enterAt && !idle() && performance.now() > enterAt + 8000) enterKind = null;   // arrived too long ago: not now
    if (!idle()) return;
    const f = S.farm, h = S.clock_min / 60, day = f.calendar.day;
    if (enterKind && performance.now() > enterAt) { const k = enterKind; enterKind = null; if (tryTrigger("enter:" + k)) return; }
    if (h >= 6 && h < 9 && mornDay !== day) { mornDay = day; if (tryTrigger("morning")) return; }
    if (f.today.festival && festDay !== day && h >= 8 && h < 20 && (scene === "village" || scene === "farm")) { festDay = day; tryTrigger("festival"); }
  }
  setInterval(() => { try { poll(); } catch (e) { console.warn("stage poll", e); } }, 500);
  function talk(who, face) {            // you walked up to someone: a cutscene of theirs, if one is waiting, instead of their line
    if (face && face !== who) return false;
    return idle() && tryTrigger("talk:" + who);
  }
  return {play, auto, talk, busy: () => !!run || pend > 0 || queue.length > 0, skip: () => run && finish(), cuts, run: () => run};   // run: for the browser checks
})();
window.Stage = Stage;                   // the other scripts look for it as window.Stage
