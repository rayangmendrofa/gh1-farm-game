// The one place that knows the screen: layout modes, safe areas, the two panes of a dual-screen phone, measured bands
// (HUD, foot), the window stack (Escape, Android back, focus, inert), the pixel-scaling rule and the landscape tip.
// Loaded in <head> right after i18n.js, so every other script can use window.UI.
(() => {
  const root = document.documentElement;
  const MQ = {
    cl: "(orientation: landscape) and (max-height: 540px)",
    cp: "(orientation: portrait) and (max-width: 600px)",
    md: "(orientation: landscape) and (max-width: 1023px) and (min-height: 541px), (orientation: portrait) and (min-width: 601px) and (max-width: 1023px)",
    xl: "(min-width: 1024px) and (min-height: 541px)",
  };
  const MM = Object.fromEntries(Object.entries(MQ).map(([k, q]) => [k, matchMedia(q)]));
  const coarse = matchMedia("(pointer: coarse)");
  const standaloneQ = matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
  const $ = id => document.getElementById(id);
  const shown = el => !!el && !el.hidden && el.isConnected;
  const subs = {};
  const emit = (evt, arg) => (subs[evt] || []).slice().forEach(fn => { try { fn(arg); } catch (e) { console.error(e); } });

  // ------------------------------------------------------------------ mode and pointer
  const pickMode = () => {
    for (const k of ["cl", "cp", "md", "xl"]) if (MM[k].matches) return k;
    return innerWidth >= innerHeight ? (innerHeight <= 540 ? "cl" : innerWidth >= 1024 ? "xl" : "md") : (innerWidth <= 600 ? "cp" : innerWidth >= 1024 ? "xl" : "md");
  };
  let touch = coarse.matches;
  const setTouch = on => {
    if (on === touch && root.classList.contains("touch") === on) return;
    touch = on; root.classList.toggle("touch", on);
    if (document.body) document.body.classList.toggle("is-touch", on);
    schedule();
  };
  root.classList.toggle("touch", touch);
  coarse.addEventListener("change", () => setTouch(coarse.matches));
  addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" && !touch) setTouch(true);
    else if (e.pointerType === "mouse" && touch && !coarse.matches) setTouch(false);
  }, {capture: true, passive: true});

  const UI = {
    MQ, mode: pickMode(),
    is: m => UI.mode === m,
    get touch() { return touch; },
    get isPhone() { return Math.min(screen.width, screen.height) < 600; },
    get canLock() { return !!(document.fullscreenEnabled && screen.orientation && "lock" in screen.orientation); },
    get standalone() { return standaloneQ.matches || navigator.standalone === true; },
    dpr: () => window.devicePixelRatio || 1,
    vh: () => (window.visualViewport && visualViewport.height) || innerHeight,
    on(evt, fn) { (subs[evt] = subs[evt] || []).push(fn); return () => { subs[evt] = subs[evt].filter(f => f !== fn); }; },
  };
  root.dataset.mode = UI.mode;

  // ------------------------------------------------------------------ safe areas and panes
  let probe = null, segProbe = null;
  const probes = () => {
    if (probe || !document.body) return;
    probe = document.createElement("div"); probe.id = "uiProbe"; probe.setAttribute("aria-hidden", "true");
    segProbe = document.createElement("div"); segProbe.id = "uiSegProbe"; segProbe.setAttribute("aria-hidden", "true");
    document.body.append(probe, segProbe);
  };
  UI.insets = () => {
    probes();
    if (!probe) return {t: 0, r: 0, b: 0, l: 0};
    const cs = getComputedStyle(probe), n = v => parseFloat(v) || 0;
    return {t: n(cs.paddingTop), r: n(cs.paddingRight), b: n(cs.paddingBottom), l: n(cs.paddingLeft)};
  };
  let panes = null;
  function readPanes() {
    const W = innerWidth, H = innerHeight, s = UI.insets();
    const safe = {x: s.l, y: s.t, w: Math.max(0, W - s.l - s.r), h: Math.max(0, H - s.t - s.b)};
    let dual = null;                                  // {axis: "x"|"y", a: hinge start, b: hinge end}
    const segs = window.viewport && window.viewport.segments;
    if (segs && segs.length === 2) {
      const [p, q] = segs;
      if (Math.abs(p.top - q.top) < 1) { const [l, r] = p.left < q.left ? [p, q] : [q, p]; dual = {axis: "x", a: l.left + l.width, b: r.left}; }
      else { const [t, b] = p.top < q.top ? [p, q] : [q, p]; dual = {axis: "y", a: t.top + t.height, b: b.top}; }
    } else if (segProbe) {
      const cs = getComputedStyle(segProbe), ax = cs.getPropertyValue("--seg").trim();
      if (ax === "x") dual = {axis: "x", a: parseFloat(cs.paddingLeft) || 0, b: parseFloat(cs.paddingRight) || 0};
      else if (ax === "y") dual = {axis: "y", a: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0};
      if (dual && !(dual.b > dual.a || (dual.b >= dual.a && dual.a > 0))) dual = null;
    }
    if (!dual) return {dual: null, ui: safe, farm: safe};
    if (dual.axis === "x") {
      const farm = {x: safe.x, y: safe.y, w: Math.max(0, dual.a - safe.x), h: safe.h};
      const ui = {x: dual.b, y: safe.y, w: Math.max(0, safe.x + safe.w - dual.b), h: safe.h};
      return {dual, ui, farm};
    }
    const farm = {x: safe.x, y: safe.y, w: safe.w, h: Math.max(0, dual.a - safe.y)};
    const ui = {x: safe.x, y: dual.b, w: safe.w, h: Math.max(0, safe.y + safe.h - dual.b)};
    return {dual, ui, farm};
  }
  UI.pane = which => { const p = panes || readPanes(); const r = which === "farm" ? p.farm : p.ui; return {x: r.x, y: r.y, w: r.w, h: r.h}; };
  UI.farmCentre = () => {
    const f = UI.pane("farm"), cs = getComputedStyle(root);
    const hud = parseFloat(cs.getPropertyValue("--hud-h")) || 0, foot = parseFloat(cs.getPropertyValue("--foot-h")) || 0;
    const top = Math.max(f.y, hud), bot = Math.min(f.y + f.h, innerHeight - foot);
    let right = f.x + f.w;
    if (UI.mode === "cl" && !(panes && panes.dual && panes.dual.axis === "x")) right -= 68;   // the menu rail
    return {x: Math.round((f.x + right) / 2), y: Math.round(bot > top ? (top + bot) / 2 : f.y + f.h / 2)};
  };

  // ------------------------------------------------------------------ the shared pixel-scaling rule
  UI.pixelFit = (aw, ah, bw, bh, {minFill = 0.8} = {}) => {
    const dpr = UI.dpr();
    bw = Math.max(0, bw); bh = Math.max(0, bh);
    const kd = Math.floor(Math.min(bw * dpr / aw, bh * dpr / ah)), kFit = Math.min(bw / aw, bh / ah);
    let k, crisp;
    if (kd >= 1 && kd / dpr >= minFill * kFit) { k = kd / dpr; crisp = true; } else { k = kFit; crisp = false; }
    return {k, w: Math.round(aw * k), h: Math.round(ah * k), crisp, kd: crisp ? kd : 0};
  };

  // ------------------------------------------------------------------ body state classes (replace :has())
  const STATES = {
    "is-pop": () => shown($("pop")),
    "is-pop-big": () => shown($("pop")) && $("pop").classList.contains("big"),
    "is-pop-side": () => shown($("pop")) && !$("pop").classList.contains("big"),
    "is-guide": () => !!$("guide") && !$("guide").classList.contains("min"),
    "is-guide-min": () => !!$("guide") && $("guide").classList.contains("min"),
    "is-coach": () => shown($("coach")),
    "is-mg": () => shown($("mg")),
    "is-dg": () => shown($("dg")),
    "is-deco": () => shown($("decoBar")),
    "is-tip": () => shown($("rotTip")),
    "is-fanfare": () => shown($("fanfare")),
    "is-note": () => shown($("note")),
  };
  const manual = {};
  let lastSig = "", tipT = 0;
  function syncStates() {
    const b = document.body; if (!b) return;
    const rot = $("rotate"); if (rot && !rot.hidden) rot.hidden = true;   // the old full-screen wall (stub until app.js drops it): never shown
    let sig = "";
    for (const [cls, f] of Object.entries(STATES)) { const on = !!f(); sig += on ? 1 : 0; if (b.classList.contains(cls) !== on) b.classList.toggle(cls, on); }
    for (const [k, on] of Object.entries(manual)) if (b.classList.contains("is-" + k) !== on) b.classList.toggle("is-" + k, on);
    if (b.classList.contains("is-touch") !== touch) b.classList.toggle("is-touch", touch);
    for (const e of stack.slice()) if (e.el && (!e.el.isConnected || e.el.hidden) && e.auto !== false) UI.layer.pop(e.id);
    if (sig !== lastSig) { lastSig = sig; schedule(); tipCheck(); }
    else if (!tipT) tipT = setTimeout(() => { tipT = 0; tipCheck(); }, 300);   // a cutscene or the tour ending is not a state class
  }
  UI.state = (name, on) => { manual[name] = !!on; syncStates(); schedule(); };

  // ------------------------------------------------------------------ layers: Escape, Android back, focus, inert
  const stack = [];
  const inertCount = new Map();
  let guard = false;
  const isLive = el => el.hasAttribute("data-live") || el.id === "toast" || el.id === "note" || el.id === "uiProbe" || el.id === "uiSegProbe"
    || el.tagName === "SCRIPT" || el.tagName === "STYLE";
  function inertAround(el) {
    const done = [];
    for (let n = el; n && n !== document.body && n.parentElement; n = n.parentElement) {
      for (const sib of n.parentElement.children) {
        if (sib === n || isLive(sib) || stack.some(e => e.el === sib)) continue;
        const c = inertCount.get(sib) || 0;
        if (c === 0) { if (sib.inert) continue; sib.inert = true; }
        inertCount.set(sib, c + 1); done.push(sib);
      }
      if (n.parentElement === document.body) break;
    }
    return done;
  }
  function release(list) {
    for (const sib of list) {
      const c = (inertCount.get(sib) || 1) - 1;
      if (c <= 0) { inertCount.delete(sib); sib.inert = false; } else inertCount.set(sib, c);
    }
  }
  function focusIn(e) {
    let f = e.focus;
    if (typeof f === "string") f = e.el && e.el.querySelector(f);
    if (!f && e.el) f = e.el.querySelector("[data-autofocus], .winX, .skipBtn");
    if (f && f.focus) try { f.focus({preventScroll: true}); } catch {}
  }
  UI.layer = {
    push(id, {el = null, close = null, modal = true, inert = "auto", opener = document.activeElement, focus = null, auto} = {}) {
      const old = stack.findIndex(e => e.id === id);
      if (old >= 0) { const o = stack[old]; release(o.inerted); stack.splice(old, 1); opener = o.opener; }
      const e = {id, el, close, modal, opener, focus, auto, inerted: []};
      if (el && modal && inert !== false) e.inerted = inertAround(el);
      stack.push(e);
      if (!guard) { try { history.pushState({gh1: 1}, ""); guard = true; } catch {} }
      if (focus !== false) requestAnimationFrame(() => stack.includes(e) && focusIn(e));
      if (id !== "rotTip") tipHide();
      syncStates();
      return e;
    },
    pop(id) {
      const i = stack.findIndex(e => e.id === id);
      if (i < 0) return;
      const [e] = stack.splice(i, 1);
      release(e.inerted);
      const a = document.activeElement;
      if (!a || a === document.body || (e.el && e.el.contains(a)) || a.inert) {
        const to = e.opener && e.opener.isConnected && !e.opener.inert && e.opener !== document.body ? e.opener : $("farm");
        if (to && to.focus) try { to.focus({preventScroll: true}); } catch {}
      }
      schedule(); setTimeout(tipCheck, 50);
    },
    closeTop() {
      const e = stack[stack.length - 1]; if (!e) return false;
      try { if (e.close) e.close(); } catch (err) { console.error(err); }
      queueMicrotask(() => { if (stack.includes(e) && (!e.close || (e.el && (e.el.hidden || !e.el.isConnected)))) UI.layer.pop(e.id); });
      return true;
    },
    top: () => { const e = stack[stack.length - 1]; return e ? e.id : null; },
    has: id => stack.some(e => e.id === id),
    get size() { return stack.length; },
  };
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || !stack.length || e.isComposing) return;
    e.preventDefault(); e.stopImmediatePropagation();
    UI.layer.closeTop();
  }, true);
  addEventListener("popstate", () => {
    guard = false;
    if (!stack.length) return;
    UI.layer.closeTop();
    setTimeout(() => { if (stack.length && !guard) { try { history.pushState({gh1: 1}, ""); guard = true; } catch {} } }, 0);
  });

  // ------------------------------------------------------------------ boot, modals, whenFree
  let booted = false;
  const bootGone = () => { const l = $("loading"); return !l || l.hidden || l.classList.contains("out"); };
  function bootCheck() {
    if (booted || !document.body || !bootGone()) return;
    booted = true; emit("boot"); tipCheck(); flush();
  }
  UI.canShowModal = () => booted && !document.hidden && !shown($("langAsk")) && !shown($("rotTip"));
  const waiting = [];
  let poll = 0;
  function flush() {
    while (waiting.length && UI.canShowModal()) { const fn = waiting.shift(); try { fn(); } catch (e) { console.error(e); } }
    if (waiting.length && !poll) poll = setInterval(() => { flush(); if (!waiting.length) { clearInterval(poll); poll = 0; } }, 250);
  }
  UI.whenFree = fn => { if (UI.canShowModal() && !waiting.length) { fn(); return; } waiting.push(fn); flush(); };
  document.addEventListener("visibilitychange", flush);
  UI.on("layout", flush);

  // ------------------------------------------------------------------ metrics: bands, panes, scale
  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(measure); }
  const setVar = (k, v) => { if (root.style.getPropertyValue(k) !== v) root.style.setProperty(k, v); };
  const vis = el => {
    if (!el || el.hidden || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return null;
    const cs = getComputedStyle(el);
    return cs.visibility === "hidden" || cs.display === "none" ? null : r;
  };
  let lastSize = "";
  function measure() {
    raf = 0;
    if (!document.body) return;
    const W = innerWidth, H = innerHeight;
    const m = pickMode(), modeChanged = m !== UI.mode;
    if (modeChanged) { UI.mode = m; root.dataset.mode = m; }
    panes = readPanes();
    const p = panes, px = v => Math.round(v) + "px";
    root.classList.toggle("dual", !!p.dual); root.classList.toggle("dual-x", !!p.dual && p.dual.axis === "x"); root.classList.toggle("dual-y", !!p.dual && p.dual.axis === "y");
    setVar("--ui-l", px(p.ui.x)); setVar("--ui-t", px(p.ui.y)); setVar("--ui-w", px(p.ui.w)); setVar("--ui-h", px(p.ui.h));
    setVar("--farm-l", px(p.farm.x)); setVar("--farm-t", px(p.farm.y)); setVar("--farm-w", px(p.farm.w)); setVar("--farm-h", px(p.farm.h));
    setVar("--hinge-a", px(p.dual ? p.dual.a : 0)); setVar("--hinge-b", px(p.dual ? p.dual.b : 0));
    setVar("--vvh", px(UI.vh()));
    const ui = m === "xl" ? Math.max(1, Math.min(1.75, Math.floor(Math.min(W / 1440, H / 900) * 4) / 4)) : 1;
    setVar("--ui", String(ui));
    // the HUD band
    const top = document.querySelector("header.top");
    let hud = 0;
    if (top) for (const c of top.children) { const r = vis(c); if (r) hud = Math.max(hud, r.bottom); }
    setVar("--hud-h", px(hud || UI.insets().t));
    // the foot band: the seed bar, its hint and the dock (not the rail); never the speech box
    let ft = H;
    for (const sel of [".bottom .hotbar", ".bottom .seedinfo", ".bottom > .dock"]) {
      if (sel.endsWith(".dock") && m === "cl") continue;
      const r = vis(document.querySelector(sel)); if (r && r.top < ft) ft = r.top;
    }
    setVar("--foot-h", px(ft < H ? H - ft : UI.insets().b));
    // the thumb stick and USE columns
    const pad = $("pad"), pr = vis(pad);
    const st = pr && vis($("stick")), act = pr && vis(document.querySelector("#pad .actWrap"));
    setVar("--pad-l", px(st ? st.width + 12 : 0)); setVar("--pad-r", px(act ? act.width + 12 : 0));
    const ab = pr && vis($("actBtn"));            // where the stick and the USE button reach in from the edges (the seed bar keeps clear of them)
    setVar("--pad-lx", px(st ? st.right + 8 : 0)); setVar("--pad-rx", px(ab ? W - ab.left + 8 : 0));
    qtFit(H, ft);
    const size = W + "x" + H + ":" + m + ":" + UI.dpr() + ":" + touch + ":" + (p.dual ? p.dual.axis + p.dual.a : "");
    if (size !== lastSize || modeChanged) { lastSize = size; emit("layout", {mode: m}); tipCheck(); }
  }
  function qtFit(H, footTop) {     // how tall the goals list may be before it meets the speech box, the bar or the stick
    const qt = $("qt"), head = $("qtHead");
    if (!qt || qt.hidden || !head) return;
    const hr0 = head.getBoundingClientRect();
    if (!(hr0.height > 0)) return;
    // the folded speech box (or anything else) beside the goals chip in its row: the goals block stops short of it
    let capW = "";
    const qr = qt.getBoundingClientRect(), gd = $("guide"), gr = vis(gd);
    if (gr && gr.top < hr0.bottom && gr.bottom > hr0.top && gr.left > qr.left + 40) capW = Math.max(84, Math.floor(gr.left - qr.left - 6)) + "px";
    if (qt.style.maxWidth !== capW) qt.style.maxWidth = capW;
    const hr = head.getBoundingClientRect();
    const y0 = hr.bottom + 4, x0 = hr.left, x1 = Math.max(hr.right, hr.left + Math.min(300, qt.getBoundingClientRect().width || 300));
    let lim = footTop;
    const obstacles = [$("guide"), document.querySelector("#pad #stick"), document.querySelector("#pad .actWrap"), $("note")];
    for (const o of obstacles) {
      const r = vis(o); if (!r) continue;
      if (o.id === "guide" && o.classList.contains("min") && r.top < y0) continue;   // the folded "Show farmer" chip up top
      if (r.right <= x0 || r.left >= x1 || r.bottom <= y0 - 4) continue;
      lim = Math.min(lim, r.top - 6);
    }
    const max = Math.max(0, Math.min(lim - y0, H * 0.4));
    setVar("--qt-max", Math.floor(max) + "px");
    qt.classList.toggle("auto-min", max < 120);
  }

  // ------------------------------------------------------------------ the landscape tip
  let spin = null, tipArt = null, tipSeen = false;
  const tipSaved = () => { try { return localStorage.getItem("gh1-rottip") === "1"; } catch { return true; } };
  const tipSave = () => { try { localStorage.setItem("gh1-rottip", "1"); } catch {} };
  function phone(side) {                  // a little pixel phone, upright or turned, with an arrow round it
    if (!tipArt) return;
    const art = tipArt;
    art.clearRect(0, 0, 64, 48); art.fillStyle = "#f2c14e";
    for (let a = 0.6; a < 2.7; a += 0.12) art.fillRect(32 + Math.cos(a) * 26 - 1, 24 - Math.sin(a) * 20 - 1, 2, 2);
    art.fillRect(5, 12, 4, 2); art.fillRect(7, 10, 2, 6);
    const [w, h] = side ? [30, 18] : [18, 30], x = 32 - w / 2, y = 26 - h / 2;
    art.fillStyle = "#070914"; art.fillRect(x - 1, y - 1, w + 2, h + 2); art.fillStyle = "#d7dde2"; art.fillRect(x, y, w, h);
    art.fillStyle = side ? "#6cc37a" : "#5aa9e6"; art.fillRect(x + 2, y + 2, w - 4, h - 4);
  }
  const busyScene = () => { const b = document.body; return !b || b.classList.contains("cine") || b.classList.contains("staging") || shown($("cine")) || shown($("stage"))
    || shown($("fanfare")) || shown($("trans")) || shown($("langAsk")) || shown($("coach")); };
  function tipWanted() {
    if (tipSeen || tipSaved() || !booted) return false;
    if (!(UI.isPhone && touch && UI.mode === "cp")) return false;
    if (innerWidth < screen.width * 0.9) return false;
    if (Math.max(screen.width, screen.height) < 1.5 * Math.min(screen.width, screen.height)) return false;   // a near-square screen (a dual-screen phone's single pane, an open foldable) gains nothing by turning
    if (UI.standalone && screen.orientation && /landscape/.test(screen.orientation.type)) return false;
    return true;
  }
  function tipCheck() {
    const tip = $("rotTip"); if (!tip) return;
    if (!tip.hidden) {
      if (UI.mode !== "cp") { tipClose(true); return; }                     // turned sideways: done, for good
      if (busyScene() || stack.some(e => e.id !== "rotTip")) tipHide();      // a scene or a window starts: step aside, ask again later
      return;
    }
    if (!tipWanted() || busyScene() || stack.length || !bootGone() || shown($("langAsk")) || document.hidden) return;
    tipOpen();
  }
  function tipOpen() {
    const tip = $("rotTip");
    tipArt = tipArt || ($("rotArt2") && $("rotArt2").getContext("2d"));
    const lock = UI.canLock;
    $("rotLand").hidden = !lock; $("rotHint").hidden = lock;
    tip.hidden = false;
    let k = 0; phone(0); if (!spin) spin = setInterval(() => phone(++k % 2), 800);
    UI.layer.push("rotTip", {el: tip, close: () => tipClose(true), focus: "#rotKeep"});
  }
  function tipHide() {                    // out of the way without saving
    const tip = $("rotTip"); if (!tip || tip.hidden) return;
    tip.hidden = true; if (spin) { clearInterval(spin); spin = null; }
    UI.layer.pop("rotTip"); flush();
  }
  function tipClose(save) {
    if (save) { tipSave(); tipSeen = true; }
    tipHide();
  }
  function tipWire() {
    const tip = $("rotTip"); if (!tip) return;
    $("rotKeep").addEventListener("click", () => tipClose(true));
    tip.addEventListener("click", e => { if (e.target === tip) tipClose(true); });
    $("rotLand").addEventListener("click", async () => {
      try {
        if (!document.fullscreenElement) await root.requestFullscreen({navigationUI: "hide"});
        await screen.orientation.lock("landscape");
        tipClose(true);
      } catch { $("rotHint").hidden = false; }
    });
  }

  // ------------------------------------------------------------------ fonts, gestures, wiring
  root.classList.add("fontwait");
  const fontDone = () => root.classList.remove("fontwait");
  setTimeout(fontDone, 1200);
  try { document.fonts.load('16px "Pixelify Sans"').then(fontDone, fontDone); } catch { fontDone(); }
  for (const g of ["gesturestart", "gesturechange"]) document.addEventListener(g, e => e.preventDefault(), {passive: false});
  document.addEventListener("dblclick", e => {
    if (e.target.closest && e.target.closest(".bottom, header.top, #pop, #qt, #note, #toast")) e.preventDefault();
  }, {passive: false});

  for (const q of Object.values(MM)) q.addEventListener("change", schedule);
  addEventListener("resize", schedule);
  addEventListener("orientationchange", schedule);
  if (window.visualViewport) { visualViewport.addEventListener("resize", schedule); visualViewport.addEventListener("scroll", schedule); }
  let dprQ = null;
  const watchDpr = () => { if (dprQ) dprQ.removeEventListener("change", onDpr); dprQ = matchMedia(`(resolution: ${UI.dpr()}dppx)`); dprQ.addEventListener("change", onDpr); };
  function onDpr() { watchDpr(); schedule(); }
  watchDpr();
  if (window.viewport && window.viewport.addEventListener) try { window.viewport.addEventListener("segmentschange", schedule); } catch {}

  function start() {
    probes();
    document.body.classList.toggle("is-touch", touch);
    new MutationObserver(() => { syncStates(); bootCheck(); }).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "class"]});
    const ro = new ResizeObserver(schedule);
    const watch = () => {
      for (const el of [document.querySelector("header.top"), document.querySelector(".bottom"), $("guide"), $("hotbar"), $("seedinfo"), $("dock"), $("qt"), $("qtHead"), $("pad")])
        if (el && !el.__uiRO) { el.__uiRO = true; ro.observe(el); }
    };
    watch(); addEventListener("load", () => { watch(); schedule(); });
    tipWire();
    if (UI.isPhone && !tipSaved()) { const iv = setInterval(() => { if (tipSeen || tipSaved()) clearInterval(iv); else tipCheck(); }, 1000); }   // a paused farm changes nothing to watch
    syncStates(); bootCheck(); measure();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.UI = UI;
})();
