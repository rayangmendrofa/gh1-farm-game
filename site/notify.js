// Story notices: one queue, one small card at a time, and a badge on the Story button that survives a reload.
// A card waits while something else has the screen (a fanfare, a film, a stage scene, a mini-game, the tour, the
// landscape tip, a full-screen window); when the Story window itself is open, nothing pops up: the news is already
// there, marked "New". Tapping a card opens the Story window at that person. Unread comes from the farm's state
// (open stories, letters, margin notes, a page to hand over) minus what you've seen, kept as "gh1-seen".
// Shared helpers ($, S, META, store, pop, openPop, stab, BIG, npcName, Portrait, Farmer, icoSrc, esc, sfx, tone, ready)
// come from the other scripts.
const Notify = (() => {
  // text goes through the i18n helper once it exists; until then the English is filled in here
  const L = (s, v) => typeof t === "function" ? t(s, v) : v ? s.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m) : s;
  const PRI = {open: 0, post: 1, page: 2, fund: 3, letter: 4, note: 5, need: 6};
  const TTL = {open: 7000, post: 5000, page: 5000, fund: 5000, letter: 5000, note: 6500, need: 3500};
  const KICK = {open: L("NEW STORY"), post: L("BY POST"), page: L("NOTEBOOK"), fund: L("STORY FUND"), letter: L("LETTER"), note: L("GRANDPA'S MARGIN"), need: L("GOAL MET")};
  // (a card's own kicker comes already translated from its caller)
  const TAB_OF = {open: "people", letter: "letters", note: "margins", ready: "notebook"};
  const queue = [];
  let el = null, cur = null, left = 0, last = 0, gap = 0, hover = false, shown = false;

  // ---------------------------------------------------------------- the card
  function build() {
    if (el) return;
    el = document.createElement("div"); el.id = "note"; el.hidden = true; el.setAttribute("role", "status");
    el.innerHTML = `<img class="npic" alt=""><div class="ntxt"><b class="nk"></b><span class="nl"></span></div><i class="nmore"></i>
      <button class="btn icon winX nx" aria-label="${esc(L("Dismiss"))}">✕</button><i class="ncaret"></i>`;
    document.body.appendChild(el);
    el.addEventListener("click", e => {
      const it = cur;
      if (!it) return;
      leave();
      if (e.target.closest(".nx")) return;                        // closed: it stays unread on the badge
      seen(it.key); go(it.tap);
    });
    el.addEventListener("pointerenter", () => { hover = true; });
    el.addEventListener("pointerleave", () => { hover = false; });
  }
  function pic(it) {
    if (it.who && it.who !== "me") try { return Portrait.has(it.who) ? Portrait.url(it.who, "happy") : Farmer.portrait(it.who); } catch { /* not drawn */ }
    return icoSrc({letter: "letter", post: "letter", fund: "coin", need: "check"}[it.kind] || "story");
  }
  function line(it) {
    const name = it.who ? npcName(it.who) : it.from || "";
    if (it.kind === "need") return it.n > 1 ? tn("{n} goal met · {what}", "{n} goals met · {what}", it.n, {n: I18N.num(it.n), what: it.title}) : it.title;
    if (it.kind === "note" || it.kind === "fund" || !it.title) return it.title || name;
    return name ? `${name} · “${it.title}”` : `“${it.title}”`;
  }
  function show(it) {
    build(); cur = it; left = it.ttl || TTL[it.kind] || 5000; shown = false;
    el.className = "k-" + it.kind;
    el.querySelector(".npic").src = pic(it);
    el.querySelector(".nk").textContent = it.kicker || KICK[it.kind];
    el.querySelector(".nl").textContent = line(it);
    el.setAttribute("aria-label", L("{kicker}: {line}", {kicker: it.kicker || KICK[it.kind], line: line(it)}));
    more();
  }
  function more() { if (el) { const m = el.querySelector(".nmore"); m.textContent = queue.length ? "+" + queue.length : ""; m.hidden = !queue.length; } }
  function appear() {                    // the card comes up (again, after a wait), placed clear of what's open
    el.hidden = false; place();
    if (!shown) {
      shown = true; el.classList.remove("in"); void el.offsetWidth; el.classList.add("in");
      try { if (cur.kind === "open") [784, 988, 1175].forEach((f, k) => tone({f, type: "triangle", dur: 0.12, vol: 0.05, at: k * 0.1}));
        else if (cur.kind === "letter" || cur.kind === "post") sfx.coin(); else if (cur.kind === "fund" || cur.kind === "page") sfx.fanfare(); else if (cur.kind === "note") sfx.click();
      } catch { /* sound not started yet */ }
    }
  }
  function leave() { cur = null; hover = false; gap = 400; if (el) { el.hidden = true; el.classList.remove("in"); } }
  function go(tap) {
    if (!tap) return;
    if (tap.tab) stab = tap.tab;
    openPop(tap.pop || "story", 0, tap.who || 0);
  }

  // ---------------------------------------------------------------- where it sits: next to the Story button, never on the speech box or a window
  // The layout mode, the safe area and (on a two-screen phone) the UI pane all come from ui.js; the card is always
  // clamped inside the pane, clear of the notch and the rounded corners.
  const hit = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const box = (x, y, w, h) => ({left: x, top: y, right: x + w, bottom: y + h});
  function vis(e) { return e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" ? e.getBoundingClientRect() : null; }
  const hasUI = () => typeof UI !== "undefined" && UI && UI.pane;
  function place() {
    if (!el || el.hidden) return;
    const root = document.documentElement;
    const pn = hasUI() ? UI.pane("ui") : {x: 0, y: 0, w: innerWidth, h: innerHeight};
    const mode = hasUI() ? UI.mode : innerHeight <= 540 && innerWidth > innerHeight ? "cl" : innerWidth <= 600 ? "cp" : "xl";
    const L0 = pn.x + 8, R0 = pn.x + pn.w - 8, B0 = pn.y + pn.h - 4, W = pn.w;
    const hudH = parseFloat(getComputedStyle(root).getPropertyValue("--hud-h")) || 64;
    const hud = root.classList.contains("dual") ? pn.y : Math.max(pn.y, hudH);   // spanned: the HUD stays on the farm screen
    const gd = $("guide"), gv = vis(gd), pv = vis($("pop")), sb = vis(document.querySelector('[data-dock="story"]'));
    const tt = $("toast"), tv = tt && tt.children.length ? vis(tt) : null;   // a notice on screen is never covered either
    let x, y, w, caret = "";
    const size = ww => { w = Math.max(160, Math.min(R0 - L0, Math.round(ww))); el.style.width = w + "px"; return el.offsetHeight; };
    if (mode === "cl") {                                          // phones sideways: left of the Story button on the rail
      const h = size(Math.min(280, W * 0.36));
      x = (sb ? sb.left : R0 - 62) - 10 - w; y = sb ? sb.top + sb.height / 2 - h / 2 : hud + 6;
      y = Math.max(hud + 4, Math.min(B0 - h, y));
      if (hit(box(x, y, w, h), gv)) y = gv.bottom + 6;
      if (hit(box(x, y, w, h), pv)) { const h2 = size(Math.min(280, pv.left - 24 - L0)); x = L0; y = hud + 6; if (hit(box(x, y, w, h2), gv)) y = gv.bottom + 6; }
      else if (sb) caret = "r";
      if (hit(box(x, y, w, el.offsetHeight), tv)) { y = tv.bottom + 6; caret = ""; }
    } else if (mode === "cp") {                                   // phones upright: above the stick and the bar, pointing down at the Story button
      const h = size(Math.min(460, W - 16));
      x = Math.round(pn.x + (pn.w - w) / 2);
      let floor = B0;
      for (const id of ["hotbar", "dock", "stick", "actBtn"]) { const r = vis($(id)); if (r && r.top < floor && r.top > pn.y + pn.h / 2) floor = r.top; }
      y = floor - 10 - h;
      if (sb && !hit(sb, pv)) caret = "d";
      if (hit(box(x, y, w, h), pv)) { y = hud + 6; caret = ""; if (hit(box(x, y, w, h), gv)) y = gv.bottom + 6; }
      else if (hit(box(x, y, w, h), gv)) { y = gv.bottom + 6; caret = ""; }
      if (hit(box(x, y, w, h), tv)) { y = tv.bottom + 6; caret = ""; }
    } else {                                                      // tablets and wide screens: top right, under the bar
      const h = size(320 * (parseFloat(getComputedStyle(root).getPropertyValue("--ui")) || 1));   // big screens: as the other windows
      x = R0 - 4 - w; y = hud + 6;
      if (hit(box(x, y, w, h), pv)) x = pv.left - 8 - w;
      if (hit(box(x, y, w, h), gv)) y = gv.bottom + 6;
    }
    const h = el.offsetHeight;                                    // every branch: inside the safe area (and the UI pane)
    x = Math.max(L0, Math.min(R0 - w, x));
    y = Math.max(Math.min(hud + 4, B0 - h), Math.min(B0 - h, y));
    let c = 0;
    if (caret === "r") { c = sb.top + sb.height / 2 - y; if (!(c > 10 && c < h - 10) || sb.left - (x + w) > 16) caret = ""; }
    else if (caret === "d") { c = sb.left + sb.width / 2 - x; if (!(c > 14 && c < w - 14) || sb.top < y + h) caret = ""; }
    el.style.left = Math.round(x) + "px"; el.style.top = Math.round(y) + "px";
    el.dataset.caret = caret; el.style.setProperty("--c", Math.round(c) + "px");
  }
  addEventListener("resize", () => place());
  if (typeof UI !== "undefined" && UI && UI.on) UI.on("layout", () => place());

  // ---------------------------------------------------------------- the gate: wait while something else has the screen
  function storyOpen() { return typeof pop !== "undefined" && pop && pop.type === "story"; }
  function blocked() {
    const b = document.body.classList;
    if (b.contains("cine") || b.contains("staging")) return true;
    if (window.Fanfare && Fanfare.busy()) return true;
    if (window.Cinema && Cinema.busy()) return true;
    if (window.Stage && Stage.busy()) return true;
    if (window.Games && Games.open()) return true;
    if (window.Diagnose && Diagnose.isOpen()) return true;
    const r = $("rotTip"), c = $("coach"), ld = $("loading"), mg = $("mg");
    if ((r && !r.hidden) || (c && !c.hidden) || (mg && !mg.hidden) || (ld && ld.offsetParent)) return true;
    const p = $("pop");                                            // a full-screen or wide window (.big, also .wide)
    if (p && !p.hidden && (p.classList.contains("big") || p.classList.contains("wide"))) return true;
    return typeof pop !== "undefined" && !!pop && pop.type in BIG;
  }
  setInterval(() => {
    if (!cur && !queue.length) return;                           // nothing waiting: no work at all
    const now = performance.now(), dt = last ? Math.min(500, now - last) : 0;
    last = now;
    if (storyOpen()) { queue.length = 0; if (cur) leave(); refresh(true); return; }   // it's all in the window, marked New
    if (blocked()) { if (cur && el && !el.hidden) el.hidden = true; return; }
    if (cur) {
      if (el.hidden) appear();
      if (!hover) left -= dt;
      if (left <= 0) leave();
      return;
    }
    if (gap > 0) { gap -= dt; return; }
    show(queue.shift()); appear();
  }, 120);

  function push(it) {
    if (!it || !it.kind) return;
    it.key = it.key || it.kind + ":" + (it.who || "") + ":" + (it.title || "");
    if (cur && cur.key === it.key) { Object.assign(cur, it); show(cur); appear(); return; }
    const same = queue.find(q => q.key === it.key);
    if (same) { Object.assign(same, it); return; }
    if (it.kind === "need") {                                     // goals met close together: one card, "3 goals met"
      const nd = queue.find(q => q.kind === "need");
      if (nd) { nd.n = (nd.n || 1) + 1; return; }
    }
    if (it.kind === "post") {                                     // the letter with the same news came first: drop it
      const of = l => l && l.kind === "letter" && l.from && npcName(it.who).includes(l.from);
      for (let i = queue.length - 1; i >= 0; i--) if (of(queue[i])) queue.splice(i, 1);
      if (of(cur)) leave();
    }
    if (it.kind === "letter" && it.from) {                        // his news came by post and as a letter: one card
      const p = queue.find(q => q.kind === "post" && npcName(q.who).includes(it.from)) || (cur && cur.kind === "post" && npcName(cur.who).includes(it.from) ? cur : null);
      if (p) return;
    }
    let i = queue.findIndex(q => PRI[q.kind] > PRI[it.kind]);
    if (i < 0) i = queue.length;
    queue.splice(i, 0, it);
    if (queue.length > 8) { const k = queue.map(q => q.kind).lastIndexOf("need"); queue.splice(k >= 0 ? k : queue.length - 1, 1); }
    last = performance.now(); more();
  }
  function drop(prefix) {                                          // e.g. the step was just told: its "goal met" notes are moot
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].key.startsWith(prefix)) queue.splice(i, 1);
    more();
  }

  // ---------------------------------------------------------------- unread: from the state, minus what's been seen
  let seenSet = null, sig = "", unreadKeys = [];
  function loadSeen() {
    if (seenSet) return;
    let raw = null;
    try { raw = JSON.parse(store.get("gh1-seen") || "null"); } catch { raw = null; }
    seenSet = new Set(Array.isArray(raw) ? raw : []);
    if (!Array.isArray(raw) && S && S.farm && S.farm.story) {    // first run after the update: old letters and notes are not news
      for (const l of S.farm.story.letters || []) seenSet.add("letter:" + l);
      for (const n of S.farm.story.notes || []) seenSet.add("note:" + n);
      save();
    }
  }
  function save() {                       // drop a read mark only once its news is over for good, not while it is out of the state
    const now = new Set(allKeys()), sy = S && S.farm && S.farm.story;
    const keep = k => {
      if (now.has(k) || !sy) return true;
      const [kind, a, b] = k.split(":");
      if (kind === "ready") return +a.slice(2) >= sy.chapter;    // the page is still to hand over
      if (kind === "open") { const c = (sy.chains || {})[a]; return !!c && c.done <= +b; }   // that step not told yet
      return false;
    };
    store.set("gh1-seen", JSON.stringify([...seenSet].filter(keep)));
  }
  function allKeys() {
    if (!S || !S.farm || !S.farm.story || !META) return [];
    const sy = S.farm.story, out = [], away = sy.away || [];
    for (const w in sy.chains || {}) { const c = sy.chains[w]; if (c.open && !away.includes(w)) out.push(`open:${w}:${c.done}`); }
    for (const l of sy.letters || []) out.push("letter:" + l);
    for (const n of sy.notes || []) out.push("note:" + n);
    if (sy.handover && META.story.chapters[sy.chapter] && !sy.waiting && ready(sy.needs || [])) out.push("ready:ch" + sy.chapter);
    return out;
  }
  function seen(prefix) {
    if (!prefix) return;
    loadSeen();
    let n = 0;
    for (const k of allKeys()) if ((k === prefix || k.startsWith(prefix)) && !seenSet.has(k)) { seenSet.add(k); n++; }
    if (n) { save(); refresh(true); }
  }
  const isNew = key => { loadSeen(); return !seenSet.has(key) && allKeys().includes(key); };
  const tabHas = tab => unreadKeys.some(k => TAB_OF[k.slice(0, k.indexOf(":"))] === tab);
  function viewed(tab, who) {             // the Story window just showed this tab
    const pre = {people: who ? "open:" + who + ":" : "open:", letters: "letter:", margins: "note:", notebook: "ready:"}[tab];
    if (pre) seen(pre);
    const b = document.querySelector(`#popBody .tabs [data-v="${tab}"]`);
    if (b) b.classList.remove("hasNew");
  }
  function refresh(force) {               // the badge on the Story button; cheap when nothing changed
    if (!S || !S.farm) return;
    loadSeen();
    const keys = allKeys(), s = keys.join("|"), btn = document.querySelector('[data-dock="story"]');
    let bd = btn && btn.querySelector(".dockBadge");
    if (s !== sig || force || (btn && !bd)) {                    // (the dock is rebuilt when the menus are)
      sig = s; unreadKeys = keys.filter(k => !seenSet.has(k));
      if (btn && !bd) { bd = document.createElement("i"); bd.className = "dockBadge"; btn.appendChild(bd); }
      if (bd) {
        const n = unreadKeys.length;
        bd.hidden = !n; bd.textContent = n > 9 ? "9+" : String(n);
        bd.setAttribute("aria-label", L("{n} new in the story", {n: I18N.num(n)}));
      }
    }
    if (cur && el && !el.hidden) place();
  }
  function reset() { seenSet = new Set(); store.set("gh1-seen", "[]"); queue.length = 0; if (cur) leave(); sig = ""; }

  return {push, drop, seen, isNew, tabHas, viewed, refresh, reset, go, place, t: L,
    unread: () => unreadKeys.length, busy: () => !!cur || queue.length > 0, queue: () => queue.slice(), current: () => cur};
})();
window.Notify = Notify;
