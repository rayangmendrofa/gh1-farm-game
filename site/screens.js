// Loading and transition screens, all pixel art drawn in code: the title scene while the PLC boots,
// the card that names where you're going when you walk between the farm and the village, and title cards for big moments.
const Screens = (() => {
  const TIPS = [
    t("Every greenhouse runs the same PLC program, line for line."),
    t("Kangkung grows fast and forgives a lot: a good first crop."),
    t("Crops in their season grow faster. The calendar shows which."),
    t("An alarm is the PLC shouting early. Read it before you silence it."),
    t("Neem oil sends the bugs packing. A scarecrow keeps the birds off."),
    t("Walk west along the main road in front of your house to reach Molaö village."),
    t("Bring the neighbours presents: at 3, 5 and 8 hearts they build for the farm."),
    t("Mist the mushroom house and keep it clean, or green mould moves in."),
    t("The moon button skips to morning when you're done for the day."),
    t("Ride Pak Halawa's bus between Molaö, Talewu and Fanuwö."),
  ];
  // the boot steps the worker reports, and how far along each one is
  const STEPS = [[/Pyodide/, 12, 58], [/PLC program/, 62, 78], [/Compiling/, 80, 94]];   // an older worker's English messages
  const STEP_OF = {"boot.py": [12, 58], "boot.plc": [62, 78], "boot.st": [80, 94]};          // the worker's status codes
  let boot = null;

  // ---------------------------------------------------------------- the painted scenes on screen: whole device pixels per art pixel when it can (UI.pixelFit), in the UI pane
  function fitArt(cv, wFrac, hFrac) {
    const p = UI.pane("ui"), f = UI.pixelFit(Scenes.W, Scenes.H, p.w * wFrac, Math.min(p.h, UI.vh()) * hFrac);
    cv.style.width = f.w + "px"; cv.style.height = f.h + "px";
  }
  function dissolve(cv, from, t) {      // a dithered pixel wipe from the last picture into the next
    const x = cv.getContext("2d"), q = Math.min(1, t / 700);
    if (q >= 1) return;
    x.save(); x.globalAlpha = 1;
    const n = Math.floor(16 * (1 - q));
    for (let by = 0; by < Scenes.H; by += 4) for (let bx = 0; bx < Scenes.W; bx += 4) if (((bx / 4) * 7 + (by / 4) * 13) % 16 < n) x.drawImage(from, bx, by, 4, 4, bx, by, 4, 4);
    x.restore();
  }
  function start() {
    const el = document.getElementById("loading");
    if (!el || boot) return;
    el.innerHTML = `<div class="boot">
      <canvas id="bootArt" width="${Scenes.W}" height="${Scenes.H}"></canvas>
      <div class="bootTitle">GH-1 FARM</div>
      <div class="small bootSub">${esc(t("a farm run by a real PLC program"))}</div>
      ${I18N.bootRow()}
      <div class="bootBar"><i id="bootFill"></i></div>
      <div class="small" id="loadmsg">${esc(t("Loading Python (Pyodide)…"))}</div>
      <div class="small bootTip" id="bootTip"></div>
      <div class="small bootNote">${esc(t("The first visit downloads about 10 MB, then it is cached and works offline."))}</div></div>`;
    const cv = document.getElementById("bootArt");
    const artH = () => I18N.firstRun ? 0.5 : 0.62;                                 // the language row needs a little of the height
    const refit = () => boot && !boot.gone && fitArt(cv, 0.94, artH());
    fitArt(cv, 0.94, artH()); addEventListener("resize", refit); UI.on("layout", refit);
    boot = {cv, t0: performance.now(), pct: 4, goal: [12, 58], tip: Math.floor(Math.random() * TIPS.length), tipT: -1e9, which: "farm", swapT: 0, last: canvas2(Scenes.W, Scenes.H)};
    const tick = now => {
      if (!boot || boot.gone) return;
      const t = now - boot.t0, [lo, hi] = boot.goal;
      boot.pct = Math.max(boot.pct, lo) + (hi - Math.max(boot.pct, lo)) * 0.012;  // creeps toward the end of the current step
      document.getElementById("bootFill").style.width = boot.pct.toFixed(1) + "%";
      if (now - boot.tipT > 4200) { boot.tipT = now; boot.tip = (boot.tip + 1) % TIPS.length; document.getElementById("bootTip").textContent = I18N.t("Tip: {tip}", {tip: TIPS[boot.tip]}); }
      if (t - boot.swapT > 7000) {                                                   // a long load shows the farm, then the village, then the farm...
        boot.last.getContext("2d").drawImage(cv, 0, 0); boot.swapT = t; if (t > 1000) boot.which = boot.which === "farm" ? "village" : "farm";
      }
      Scenes.render(cv, boot.which, t, "dawn", false);
      if (t > 1000) dissolve(cv, boot.last, t - boot.swapT);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function status(msg, code) {
    const m = document.getElementById("loadmsg"); if (m) m.textContent = msg;
    if (!boot) return;
    if (STEP_OF[code]) { boot.goal = STEP_OF[code]; return; }
    for (const [re, lo, hi] of STEPS) if (re.test(msg)) boot.goal = [lo, hi];
  }
  function done() {                     // fill the bar, then fade the title away
    const el = document.getElementById("loading");
    if (!boot) { el.hidden = true; return; }
    boot.goal = [100, 100]; document.getElementById("bootFill").style.width = "100%";
    el.classList.add("out");
    setTimeout(() => { boot.gone = true; el.hidden = true; }, 650);
  }

  // ---------------------------------------------------------------- title cards: a little pixel picture and a heading, slid in over the game
  const ICON = {
    village: () => {                    // stilt houses and a palm
      R(6, 16, 14, 10, "#a8753a"); for (let y = 8; y < 16; y++) R(13 - (y - 8), y, (y - 8) * 2 + 1, 1, "#7a4a30"); R(8, 26, 2, 6, "#6b4f2a"); R(16, 26, 2, 6, "#6b4f2a");
      R(26, 18, 12, 8, "#e8d9a8"); for (let y = 12; y < 18; y++) R(32 - (y - 12), y, (y - 12) * 2 + 1, 1, "#c8553d"); R(30, 21, 4, 5, "#5b3b26");
      R(42, 10, 2, 22, "#8a6a3a"); for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2; for (let r = 0; r < 7; r++) R(43 + Math.cos(a) * r, 10 + Math.sin(a) * r * 0.6, 2, 2, "#4fa84a"); }
      R(0, 32, 48, 2, "#8a7350");
    },
    farm: () => {                       // the greenhouse and a row of crops
      R(8, 14, 32, 14, "#bfe3ff"); for (let x = 8; x <= 38; x += 6) R(x, 14, 2, 14, "#e8eef2"); for (let y = 6; y < 14; y++) { const h = (y - 6) * 2; R(24 - h, y, h * 2, 1, "#e8eef2"); }
      for (let x = 4; x < 46; x += 6) { R(x, 30, 3, 2, "#3e8f3a"); R(x + 1, 29, 1, 1, "#6cc37a"); } R(0, 32, 48, 2, "#8a7350");
    },
    level: () => {                      // a house with a star over it
      R(12, 16, 24, 14, "#c8553d"); for (let y = 6; y < 16; y++) R(24 - (y - 6) * 1.4, y, (y - 6) * 2.8, 1, "#7a4a30"); R(21, 22, 6, 8, "#5b3b26"); R(14, 19, 4, 4, "#ffe9a0"); R(30, 19, 4, 4, "#ffe9a0");
      R(37, 1, 3, 9, "#f2c14e"); R(34, 4, 9, 3, "#f2c14e"); R(38, 5, 1, 1, "#ffffff");
    },
    dry: () => { disc(24, 16, 9, "#f2c14e"); disc(23, 15, 6, "#ffe29a"); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; R(24 + Math.cos(a) * 13, 16 + Math.sin(a) * 13, 2, 2, "#f2c14e"); } },
    wet: () => { R(10, 8, 28, 8, "#9aa5af"); R(14, 4, 14, 5, "#b8c2cc"); R(8, 12, 32, 5, "#7a8590"); for (let k = 0; k < 7; k++) R(11 + k * 4, 20 + (k % 2) * 4, 1, 4, "#5aa9e6"); },
    turn: () => { disc(16, 14, 7, "#f2c14e"); R(20, 12, 22, 7, "#9aa5af"); R(24, 8, 12, 5, "#b8c2cc"); for (let k = 0; k < 4; k++) R(24 + k * 5, 22 + (k % 2) * 3, 1, 4, "#5aa9e6"); },
    festival: () => { for (let x = 2; x < 46; x += 4) { const y = 6 + Math.round(Math.sin((x - 2) / 44 * Math.PI) * 6); R(x, y, 3, 4, ["#e0574b", "#f2c14e", "#6cc37a", "#5aa9e6"][(x / 4) % 4 | 0]); }
                      R(0, 5, 48, 1, "#3a2418"); disc(14, 26, 5, "#e0574b"); disc(32, 25, 5, "#f2c14e"); R(14, 20, 1, 3, "#3a2418"); R(32, 19, 1, 3, "#3a2418"); },
    day: () => { R(6, 6, 36, 26, "#f1ecd8"); R(6, 6, 36, 7, "#c8403a"); R(12, 3, 2, 6, "#3a2418"); R(34, 3, 2, 6, "#3a2418"); for (let k = 0; k < 8; k++) R(10 + (k % 4) * 8, 16 + Math.floor(k / 4) * 7, 4, 4, k === 2 ? "#f2c14e" : "#c9c6b8"); },
  };
  const icons = {};
  function icon(kind) {
    if (icons[kind]) return icons[kind];
    const c = canvas2(48, 34); paintOn(c, ICON[kind] || ICON.day);
    return icons[kind] = gelasPass(c).toDataURL();
  }
  let cardTimer = 0;
  function card(kind, title, sub = "", ms = 2600) {
    let el = document.getElementById("tcard");
    if (!el) { el = document.createElement("div"); el.id = "tcard"; document.body.appendChild(el); }
    el.innerHTML = `<img src="${icon(kind)}" alt=""><div><div class="tcTitle">${title}</div>${sub ? `<div class="small">${sub}</div>` : ""}</div>`;
    el.className = ""; void el.offsetWidth; el.className = "in";
    clearTimeout(cardTimer); cardTimer = setTimeout(() => { el.className = "outc"; }, ms);
  }
  // ---------------------------------------------------------------- travelling: the place you're walking into, painted, for a moment
  let trip = null;
  function travel(to) {
    let el = document.getElementById("trans");
    if (!el) {
      el = document.createElement("div"); el.id = "trans";
      el.innerHTML = `<canvas width="${Scenes.W}" height="${Scenes.H}"></canvas><div class="transText"><div class="transTitle"></div><div class="small transSub"></div></div>`;
      document.body.appendChild(el);
      el.addEventListener("pointerdown", () => trip && (trip.end = Math.min(trip.end, performance.now())));
      addEventListener("keydown", () => trip && (trip.end = Math.min(trip.end, performance.now() + 120)));
      const refit = () => trip && fitArt(el.querySelector("canvas"), 0.96, 0.74);
      addEventListener("resize", refit); UI.on("layout", refit);
    }
    const cv = el.querySelector("canvas"), info = Scenes.info(to);
    fitArt(cv, 0.96, 0.74);
    el.querySelector(".transTitle").textContent = info.title; el.querySelector(".transSub").textContent = info.sub;
    const t0 = performance.now();
    trip = {to, t0, end: t0 + 1900};
    el.className = "in"; el.hidden = false;
    const tick = now => {
      if (!trip || trip.t0 !== t0) return;
      Scenes.render(cv, to, now - t0 + 4000);
      if (now >= trip.end && el.className === "in") { el.className = "out"; setTimeout(() => { if (trip && trip.t0 === t0) { el.hidden = true; trip = null; } }, 380); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  return {start, status, done, card, travel};
})();
Screens.start();
