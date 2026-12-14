// The story's big beats, animated: a villager's story step (their portrait on a ribbon, the step stamped in, the pips,
// the rewards flying to the Story button), a notebook page done (the book opens, the ticks, a red DONE, the page turns
// and the next one is written in), a small tick when one need of an open goal is met, and a gold "!" when someone has a
// new story for you (its notice card is Notify's). Each plays before its scene, one at a time; a tap skips. Pixel art drawn in code, sounds synthesised.
// Shared helpers (g, R, disc, paintOn, wordImage, S, META, scene, cam, VW, Portrait, Village, needText, rewardText,
// npcName, icoSrc, tone, hiss, sfx, toast, Cinema, Stage, Games) come from the other scripts.
const Fanfare = (() => {
  const W = 320, H = 180;
  const clean = I18N.clean;            // the pixel font has no ×, " or &, and no accents
  const ease = q => 1 - (1 - q) ** 3;
  const clamp = q => Math.max(0, Math.min(1, q));
  let el = null, cv, run = null, idleSince = 0, handing = 0;   // handing: a scene is about to follow, so nothing may slip in between
  const queue = [];

  // ---------------------------------------------------------------- sounds of its own
  const SND = {
    thump: () => { tone({f: 140, f2: 55, type: "sine", dur: 0.22, vol: 0.22}); hiss({dur: 0.08, vol: 0.08, filter: ["lowpass", 500]}); },
    tick: k => tone({f: 880 * 2 ** (k / 12), type: "square", dur: 0.05, vol: 0.04}),
    sparkle: () => { tone({f: 2093, type: "triangle", dur: 0.09, vol: 0.035}); tone({f: 2637, type: "triangle", dur: 0.12, vol: 0.03, at: 0.06}); },
    whoosh: () => hiss({dur: 0.3, vol: 0.07, filter: ["bandpass", 1200], q: 0.7}),
    page: () => hiss({dur: 0.42, vol: 0.06, filter: ["highpass", 2400], q: 0.6}),
    pen: () => hiss({dur: 0.03, vol: 0.02, filter: ["bandpass", 3600], q: 3}),
    chime: () => [1047, 1319, 1568].forEach((f, k) => tone({f, type: "triangle", dur: 0.18, vol: 0.045, at: k * 0.07})),
    jingle: () => [523, 659, 784, 1047, 1319].forEach((f, k) => tone({f, type: "square", dur: k === 4 ? 0.35 : 0.09, vol: 0.05, at: k * 0.08})),
    open: () => [784, 988, 1175].forEach((f, k) => tone({f, type: "triangle", dur: 0.12, vol: 0.05, at: k * 0.1})),
  };
  const play = (n, a) => { try { SND[n](a); } catch { /* sound not started yet */ } };

  // ---------------------------------------------------------------- the overlay and its pictures
  function build() {
    if (el) return;
    const css = document.createElement("style");
    css.textContent = `#fanfare{position:fixed;inset:0;z-index:var(--z-fanfare);display:grid;place-items:center;padding:calc(var(--sat) + 8px) calc(var(--sar) + 8px) calc(var(--sab) + 8px) calc(var(--sal) + 8px);background:radial-gradient(ellipse at 50% 45%,#0b0d18a0,#05060ee0);cursor:pointer}
      #fanfare.out{animation:fanOut .35s steps(5) forwards} @keyframes fanOut{to{opacity:0}}
      #fanfare canvas{image-rendering:pixelated} .fanIco{position:fixed;z-index:var(--z-fanico);width:32px;height:32px;image-rendering:pixelated;pointer-events:none;filter:drop-shadow(2px 2px 0 #070914)}
      .fanPulse{animation:fanPulse .6s steps(4)} @keyframes fanPulse{30%{transform:scale(1.25);filter:brightness(1.6)}}
      .fanBang{position:fixed;z-index:var(--z-pad);pointer-events:none;image-rendering:pixelated;transform:translate(-50%,-100%)}
      .fanLbl{position:fixed;left:0;top:0;white-space:nowrap;pointer-events:none;line-height:1.3;letter-spacing:0}`;
    document.head.append(css);
    el = document.createElement("div"); el.id = "fanfare"; el.hidden = true;
    el.innerHTML = `<canvas width="${W}" height="${H}"></canvas>`;
    document.body.appendChild(el);
    cv = el.querySelector("canvas");
    el.addEventListener("pointerdown", () => { if (run && performance.now() - run.t0 > 250) end(); });
    addEventListener("keydown", e => { if (run && (e.key === " " || e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); e.stopImmediatePropagation(); end(); } }, true);
  }
  let scale = 3;
  function fit() {
    if (!el || el.hidden) return;
    const p = UI.pane("ui"), f = UI.pixelFit(W, H, p.w * 0.96, Math.min(p.h, UI.vh()) * 0.9);   // whole device pixels when it can
    scale = f.k; box = null;
    cv.style.width = f.w + "px"; cv.style.height = f.h + "px";
  }
  addEventListener("resize", fit);
  UI.on("layout", fit);
  // Thai on this little canvas would be about 8 px on a phone: those words are HTML labels over it instead, from a pool
  // made once (only text and transform change per frame), at the Thai font stack, never smaller than 13 px
  const THAI = /[\u0E00-\u0E7F]/, lbls = [], LW = new Map();
  let lblN = 0, box = null;
  const lblPx = (big, k) => Math.max(13, Math.round((big ? 9 : 7) * k * scale));
  function lblW(s, big, k) {            // width in canvas pixels
    const px = lblPx(big, k), key = s + "|" + px;
    let w = LW.get(key);
    if (w === undefined) {
      const m = (lblW.m || (lblW.m = document.createElement("canvas").getContext("2d")));
      m.font = `600 ${px}px ${I18N.SCRIPT_STACK}`; w = m.measureText(s).width / scale;
      if (LW.size > 300) LW.clear();
      LW.set(key, w);
    }
    return w;
  }
  function label(s, x, y, c, big, k, center, shadow) {
    const w = lblW(s, big, k), px = lblPx(big, k), m = g.getTransform(), cx = center ? x - w / 2 : x;
    const X = m.a * cx + m.c * y + m.e, Y = m.b * cx + m.d * y + m.f;   // through the canvas transform, in canvas px
    if (!box) box = cv.getBoundingClientRect();
    let e = lbls[lblN];
    if (!e) { e = document.createElement("span"); e.className = "fanLbl"; el.appendChild(e); lbls.push(e); }
    lblN++;
    if (e.textContent !== s) e.textContent = s;
    const st = e.style;
    st.font = `600 ${px}px ${I18N.SCRIPT_STACK}`; st.color = c; st.opacity = g.globalAlpha;
    st.textShadow = shadow ? `${Math.max(1, Math.round(k * scale / 2))}px ${Math.max(1, Math.round(k * scale / 2))}px 0 #070914` : "none";
    const rot = Math.atan2(m.b, m.a), sc = Math.hypot(m.a, m.b);   // a rotated or scaled draw (the DONE stamp): the label follows
    const turn = Math.abs(rot) > 0.001 || Math.abs(sc - 1) > 0.01 ? ` rotate(${rot.toFixed(3)}rad) scale(${sc.toFixed(3)})` : "";
    st.transformOrigin = `0 ${Math.round(px * 0.3)}px`;                     // the anchor point (x, y) itself
    st.transform = `translate(${Math.round(box.left + X * box.width / W)}px, ${Math.round(box.top + Y * box.height / H - px * 0.3)}px)${turn}`;
    st.display = "";
    return w;
  }
  function labelsDone() { for (let i = lblN; i < lbls.length; i++) if (lbls[i].style.display !== "none") lbls[i].style.display = "none"; lblN = 0; box = null; }
  // words in the game's pixel letters: k times size; returns the width
  function word(s, x, y, c, big, k = 1, center = false, shadow = false) {
    if (I18N.lang === "th" && THAI.test(s)) return label(String(s), x, y, c, big, k, center, shadow);
    const im = wordImage(clean(s).toUpperCase(), c, big);
    if (im.k) {                         // letters the pixel font lacks (see wordImage): drawn at a third, the pixel rows on y
      const w = im.width / im.k * k;
      g.drawImage(im, Math.round(center ? x - w / 2 : x), Math.round(y - im.top * k), w, im.height / im.k * k);
      return w;
    }
    const w = im.width * k;
    g.drawImage(im, Math.round(center ? x - w / 2 : x), Math.round(y), w, im.height * k);
    return w;
  }
  const wordW = (s, big, k = 1) => {
    if (I18N.lang === "th" && THAI.test(s)) return lblW(String(s), big, k);
    const im = wordImage(clean(s).toUpperCase(), "#000", big);
    return im.width / (im.k || 1) * k;
  };
  function shadowWord(s, x, y, c, big, k, center) {
    if (I18N.lang === "th" && THAI.test(s)) return word(s, x, y, c, big, k, center, true);   // one label, with a text shadow
    word(s, x + k, y + k, "#070914", big, k, center); return word(s, x, y, c, big, k, center);
  }
  const HEART = ["11011", "11111", "11111", "01110", "00100"];
  function heart(x, y, c = "#e0574b") { HEART.forEach((r, j) => [...r].forEach((b, i) => b === "1" && R(x + i, y + j, 1, 1, c))); }
  function star(x, y, n, c = "#fff4c0") { R(x - n, y, 2 * n + 1, 1, c); R(x, y - n, 1, 2 * n + 1, c); if (n > 1) R(x - 1, y - 1, 3, 3, c); }
  const TICK = ["000001", "000011", "100110", "111100", "011000"];
  function tick(x, y, c = "#c8403a") { TICK.forEach((r, j) => [...r].forEach((b, i) => b === "1" && R(x + i, y + j, 1, 1, c))); }
  function face(who, x, y, r, now) {   // a portrait in a gold medallion
    disc(x, y, r + 3, "#070914"); disc(x, y, r + 2, "#f2c14e"); disc(x, y, r, "#2a3a6a"); disc(x, y - 3, r - 4, "#4a7ac0");
    g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    if (Portrait.has(who)) g.drawImage(Portrait.frame(who, "happy", false, now % 3000 < 120), 12, 0, 56, 54, x - 28, y - 24, 56, 54);
    else g.drawImage(Farmer.sprite(who, "down", "idle", 0, ""), x - 32, y - 30, 64, 72);
    g.restore();
  }
  function iconFor([k, a]) {
    const n = {coins: "coin", xp: "check", item: a, part: a, produce: a + "_i", keep: "story", letter: "book", seeds: "flowers", cosmetic: "bunting"}[k] || "check";
    for (const nm of [n, "check"]) { try { return icoSrc(nm); } catch { /* not drawn */ } }
    return null;
  }
  function target() {
    for (const q of ['[data-dock="story"]', '[data-dock="farm"]']) { const b = document.querySelector(q); if (b) { const r = b.getBoundingClientRect(); if (r.width) return [b, r]; } }
    return [null, {left: innerWidth - 40, top: 10, width: 30, height: 30}];
  }
  function fly(rewards, from) {        // the rewards pop out of the picture and fly to the Story button
    const b = cv.getBoundingClientRect(), [btn, r] = target(), tx = r.left + r.width / 2 - 16, ty = r.top + r.height / 2 - 16;
    rewards.slice(0, 5).forEach((rw, j) => {
      const src = iconFor(rw);
      if (!src) return;
      const im = document.createElement("img"); im.className = "fanIco"; im.src = src;
      const sx = b.left + (from[0] + j * 22 - (Math.min(5, rewards.length) - 1) * 11) / W * b.width - 16, sy = b.top + from[1] / H * b.height - 16;
      im.style.left = sx + "px"; im.style.top = sy + "px"; document.body.appendChild(im);
      const pop = im.animate([{transform: "scale(0)"}, {transform: "scale(1.6)"}, {transform: "scale(1)"}], {duration: 320, delay: j * 90, fill: "both"});
      pop.onfinish = () => {
        const f = im.animate([{transform: "translate(0,0) scale(1)"}, {transform: `translate(${(tx - sx) * 0.3}px,${(ty - sy) * 0.3 - 40}px) scale(1.2)`, offset: 0.35},
                              {transform: `translate(${tx - sx}px,${ty - sy}px) scale(.6)`}], {duration: 650, delay: 380, easing: "ease-in", fill: "both"});
        f.onfinish = () => { im.remove(); play("tick", 12 + j * 2); if (btn) { btn.classList.remove("fanPulse"); void btn.offsetWidth; btn.classList.add("fanPulse"); } };
      };
      setTimeout(() => im.isConnected && im.remove(), 4000);
    });
  }

  // ---------------------------------------------------------------- (a) a story step: the ribbon
  function drawStep(r, t, now) {
    const ev = r.ev, n = (META.story.chains[ev.who] || []).length || 3, k = ev.step + 1;
    const q = ease(clamp(t / 380)), off = Math.round((1 - q) * -W), sh = r.shakeT && now - r.shakeT < 160 ? Math.round(Math.sin(now / 15) * 2) : 0;
    g.save(); g.translate(off, sh);
    const y0 = 50, y1 = 116;                                   // the ribbon, swallow-tailed
    R(8, y0 + 6, 304, y1 - y0, "#070914");
    for (const [x, d] of [[4, 1], [316, -1]]) for (let j = 0; j < y1 - y0; j++) { const w = 14 - Math.abs(j - (y1 - y0) / 2) * 0.4; R(d > 0 ? x : x - w, y0 + 4 + j, w, 1, "#7a1e2a"); }
    R(14, y0, 292, y1 - y0, "#a8323a"); R(14, y0, 292, 2, "#f2c14e"); R(14, y1 - 2, 292, 2, "#f2c14e"); R(14, y0 + 3, 292, 1, "#c84a50"); R(14, y1 - 4, 292, 1, "#7a1e2a");
    for (let x = 24; x < 300; x += 10) R(x, y0 + 5, 4, 1, "#c84a50");
    face(ev.who, 52, 83, 26, now);
    const tx = 92;
    if (!r.head) r.head = I18N.t("{name}'s story · part {k} of {n}", {name: npcName(ev.who), k: I18N.num(k), n: I18N.num(n)});   // once per run, not per frame
    shadowWord(r.head, tx, y0 + 8, "#f6efdc", false, 1);
    if (t > 560) {                                             // the title, stamped in
      const s = clamp((t - 560) / 130), kk = s < 1 ? 3 - s : 2, title = clean(ev.title);
      const big = wordW(title, true, 2) > 210 ? 1 : 2, k2 = big === 2 ? kk : Math.max(1, kk - 1);
      if (s >= 1 && !r.stamped) { r.stamped = true; r.shakeT = now; play("thump"); }
      g.globalAlpha = Math.min(1, s * 2); shadowWord(title, tx, y0 + 18 - (k2 - big) * 4, "#f2c14e", true, k2); g.globalAlpha = 1;
    }
    for (let j = 0; j < n; j++) {                              // the pips fill one by one
      const px = tx + 6 + j * 16, py = y1 - 16, at = 950 + j * 260, on = t > at && j < k;
      disc(px, py, 6, "#070914"); disc(px, py, 5, "#5a1e26"); disc(px, py, 3, "#3a1018");
      if (on) { disc(px, py, 5, "#f2c14e"); disc(px - 1, py - 1, 2, "#fff4c0"); if (!r.pip[j]) { r.pip[j] = 1; play(j === k - 1 ? "sparkle" : "tick", j * 3); } }
      if (on && t - at < 420) { const a = (t - at) / 420; for (let s = 0; s < 6; s++) star(px + Math.cos(s * 1.05) * a * 14, py + Math.sin(s * 1.05) * a * 10, a < 0.5 ? 1 : 0); }
    }
    const rt = clean(rewardText(ev.reward) || "");
    if (rt && t > 1500) word(rt.slice(0, Math.floor((t - 1500) / 18)), 160, y1 + 10, "#f6efdc", false, 1, true);
    if (t > 1450) {                                            // hearts burst round the portrait
      const a = clamp((t - 1450) / 1300);
      g.globalAlpha = 1 - a;
      for (let s = 0; s < 10; s++) { const ang = s * 0.63 + 0.3; heart(Math.round(52 + Math.cos(ang) * (20 + a * 40)), Math.round(83 + Math.sin(ang) * (14 + a * 26) - a * 20), s % 3 ? "#e0574b" : "#f2879a"); }
      g.globalAlpha = 1;
    }
    g.restore();
    if (t > 1650 && !r.flown) { r.flown = true; fly(ev.reward || [], [250, 83]); }
  }

  // ---------------------------------------------------------------- (b) a notebook page: tick, stamp, turn, write
  function drawChapter(r, t, now) {
    const ev = r.ev, chs = META.story.chapters, ch = chs[ev.chapter], next = chs[ev.chapter + 1];
    const needs = (ch.needs || []).slice(0, 6), m = needs.length, T1 = chapterT1(m);
    const drop = ease(clamp(t / 340)), sh = r.shakeT && now - r.shakeT < 180 ? Math.round(Math.sin(now / 14) * 2) : 0;
    g.save(); g.translate(sh, Math.round((1 - drop) * -120));
    const open = ease(clamp((t - 340) / 420)), L = 160 - 138 * open, Rr = 160 + 138 * open, top = 20, bot = 162;
    R(L - 6, top - 4, Rr - L + 12, bot - top + 10, "#070914"); R(L - 5, top - 3, Rr - L + 10, bot - top + 8, "#6a3a1a");   // the cover under the pages
    if (open < 0.05) {                                         // closed: the cover with its label
      R(96, top, 128, bot - top, "#7a4a22"); R(96, top, 4, bot - top, "#5a3418"); R(120, 60, 80, 26, "#f1ecd8"); word("GH-1", 160, 68, "#2a3a78", true, 2, true);
      g.restore(); return;
    }
    const page = (x0, x1) => { R(x0, top, x1 - x0, bot - top, "#f1ecd8"); for (let y = top + 16; y < bot - 4; y += 12) R(x0 + 4, y, x1 - x0 - 8, 1, "#d8d0b4"); };
    page(L, 159); page(161, Rr); R(159, top, 2, bot - top, "#c9b98f"); R(L + 10, top, 1, bot - top, "#e0a0a0");
    if (open < 1) { g.restore(); return; }
    // the finished page: its goals, ticked off
    if (!r.head) r.head = I18N.t("page {n} · {title}", {n: I18N.num(ev.chapter + 1), title: clean(ch.title)});   // once per run, not per frame
    word(r.head, 30, top + 6, "#8a3a5a", false, 1);
    needs.forEach((nd, j) => {
      let s; try { s = clean(needText({k: nd[0], a: nd.slice(1)})); } catch { s = "..."; }
      const y = top + 22 + j * 14;
      if (I18N.width(s) > 28) s = s.slice(0, 27) + "..";
      word(s, 42, y, "#2a3a78", false, 1);
      R(31, y - 1, 7, 7, "#2a3a78"); R(32, y, 5, 5, "#f1ecd8");
      const at = 800 + j * 180;
      if (t > at) { tick(32, y - 1); if (!r.tk[j]) { r.tk[j] = 1; play("tick", j * 2); } }
    });
    const rw = clean(rewardText(ev.reward) || "");
    if (t > T1 + 350 && rw) word(I18N.width(rw) > 30 ? rw.slice(0, 29) + ".." : rw, 96, bot - 14, "#2a2238", false, 1, true);
    if (t > T1) {                                               // DONE, in red, at a slant
      const s = clamp((t - T1) / 150), k = 3 - 2 * s;
      if (s >= 1 && !r.stamped) { r.stamped = true; r.shakeT = now; play("thump"); }
      g.save(); g.translate(96, 120); g.rotate(-0.22); g.scale(k, k); g.globalAlpha = 0.9 * Math.min(1, s * 1.5);
      R(-34, -13, 68, 26, "#c8403a"); R(-32, -11, 64, 22, "#f1ecd8"); R(-30, -9, 60, 18, "#c8403a"); R(-29, -8, 58, 16, "#f1ecd8");
      word(W_DONE, 0, -7, "#c8403a", true, 2, true);
      g.restore(); g.globalAlpha = 1;
      if (s >= 1) for (let d = 0; d < 7; d++) R(70 + ((d * 37) % 60), 104 + ((d * 23) % 34), 1, 1, "#c8403a");
    }
    // the page turns, then the next page is written in
    const turn = clamp((t - T1 - 400) / 440);
    if (turn > 0 && !r.turned) { r.turned = true; play("page"); }
    if (turn > 0 && turn < 1) {
      const x = Rr - (Rr - 161) * ease(turn) * 2, w = Math.abs(x - 161);
      if (turn < 0.5) { R(161, top, w, bot - top, "#e8e0c8"); R(161 + w - 2, top, 2, bot - top, "#c9b98f"); }
      else { const ww = (Rr - 161) * (ease(turn) * 2 - 1); R(160 - ww, top, ww, bot - top, "#fbf6e6"); R(160 - ww, top, 2, bot - top, "#c9b98f"); }
    }
    if (next && t > T1 + 850) {
      const text = r.text || (r.text = pageText(next, ev.chapter));
      let left = Math.floor((t - T1 - 850) / 22), px = 0, py = 0;
      text.forEach((ln, j) => {
        const big = j === 1 && wordW(ln, true) <= Rr - 172, n = Math.max(0, Math.min(ln.length, left)), y = top + (j === 0 ? 6 : j === 1 ? 20 : 34 + (j - 2) * 12);
        left -= ln.length + 4;
        if (!n) return;
        const w = word(ln.slice(0, n), 172, y, j === 1 ? "#8a3a5a" : "#2a3a78", big, 1);
        if (n < ln.length) { px = 172 + w; py = y; if (now - (r.penT || 0) > 70) { r.penT = now; play("pen"); } }
      });
      if (px) { R(px + 1, py - 8, 2, 8, "#e8b830"); R(px + 2, py - 10, 3, 3, "#e8b830"); R(px, py, 1, 1, "#2a2238"); R(px + 3, py - 12, 2, 2, "#e0a0a0"); }   // the pencil
    }
    g.restore();
    if (t > T1 + 500 && !r.flown) { r.flown = true; fly(ev.reward || [], [96, 150]); }
  }
  const chapterT1 = m => 800 + m * 180 + 120;
  const W_DONE = I18N.t("DONE");         // the red stamp
  const pageText = (next, i) => [I18N.t("page {n}", {n: I18N.num(i + 2)}), clean(next.title), ...wrap(clean(next.page || ""), 30).slice(0, 2)];
  const wrap = (s, n) => I18N.wrap(s, n);   // Latin: the same breaks as ever; Thai: dictionary words, visible cells

  // ---------------------------------------------------------------- running them, one at a time
  function frame(now) {
    if (!run) return;
    const t = now - run.t0;
    try {
      paintOn(cv, () => { g.clearRect(0, 0, W, H); (run.kind === "step" ? drawStep : drawChapter)(run, t, now); });
      labelsDone();
    } catch (e) { console.warn("fanfare", e); labelsDone(); end(); return; }
    if (t > run.dur) { end(); return; }
    requestAnimationFrame(frame);
  }
  function start(item) {
    build();
    run = {...item, t0: performance.now(), pip: {}, tk: {}};
    el.hidden = false; el.className = ""; fit();
    UI.layer.push("fanfare", {el, close: end, modal: false, inert: false, focus: false});   // Escape / back = skip
    play(item.kind === "step" ? "whoosh" : "jingle");
    if (item.kind === "chapter") setTimeout(() => run && run.ev === item.ev && play("open"), 380);
    requestAnimationFrame(frame);
  }
  function end() {
    const r = run;
    if (!r) return;
    run = null; idleSince = performance.now();
    UI.layer.pop("fanfare");
    labelsDone();
    el.classList.add("out");
    setTimeout(() => { if (!run) { el.hidden = true; el.className = ""; } }, 360);
    if (r.then) { handing++; setTimeout(() => { try { r.then(); } catch (e) { console.warn(e); } finally { handing--; } }, 120); }
  }
  const quiet = () => UI.canShowModal() && !(window.Stage && Stage.busy()) && !Cinema.busy() && !document.body.classList.contains("cine") && !(window.Games && Games.open())
    && !(window.Diagnose && Diagnose.isOpen());   // never over the troubleshooting window: it waits until that closes
  setInterval(() => {                   // the next one starts once everything else has been quiet for a moment
    if (run || !queue.length) { if (!run && !queue.length) idleSince = 0; return; }
    if (!quiet()) { idleSince = 0; return; }
    if (!idleSince) { idleSince = performance.now(); return; }
    if (performance.now() - idleSince < 450) return;
    start(queue.shift());
  }, 120);

  // ---------------------------------------------------------------- (d) a new story: a gold "!" hops over them (the notice itself is Notify's card)
  function bangOver(who) {              // over their head in the village, if you can see them
    if (scene !== "village" || !window.Village) return false;
    const p = Village.people().find(q => q.id === who && q.shown !== false);
    if (!p) return false;
    const c = canvas2(9, 13), x = c.getContext("2d");
    x.fillStyle = "#070914"; x.fillRect(0, 0, 9, 13); x.fillStyle = "#f2c14e"; x.fillRect(1, 1, 7, 11); x.fillStyle = "#5a3a10"; x.fillRect(3, 2, 3, 6); x.fillRect(3, 9, 3, 2);
    const im = document.createElement("img"); im.src = c.toDataURL(); im.className = "fanBang"; document.body.appendChild(im);
    const t0 = performance.now(), st = im.style;
    const step = now => {
      const a = (now - t0) / 2400, b = $("farm").getBoundingClientRect(), k = b.width / VW;
      if (a >= 1 || !b.width) { im.remove(); return; }
      const hop = Math.abs(Math.sin(a * Math.PI * 4)) * 10 * (1 - a), s = k * (a < 0.08 ? a / 0.08 * 2 : 2 - Math.min(1, (a - 0.08) * 5) * 0.6);
      st.left = b.left + (p.x - cam.x) * k + "px"; st.top = b.top + (p.y - cam.y - 40) * k - hop * k + "px";
      st.width = 9 * s + "px"; st.height = 13 * s + "px"; st.opacity = a > 0.85 ? (1 - a) / 0.15 : 1;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return true;
  }

  // ---------------------------------------------------------------- (c) one need met: a tick, a chime, the Story button nods
  let prev = null, lastTick = 0;
  const fired = new Set();
  const met = n => n.have >= n.need;
  function needLabel(n) { try { return needText(n); } catch { return t("a goal"); } }
  function watch() {
    if (!S || !S.farm || !S.farm.story || !META) return;
    const sy = S.farm.story, snap = {ch: sy.chapter, needs: (sy.needs || []).map(met), chains: {}};
    for (const [w, c] of Object.entries(sy.chains || {})) snap.chains[w] = {done: c.done, open: c.open, ok: (c.needs || []).map(met)};
    if (prev) {
      if (snap.ch === prev.ch) snap.needs.forEach((ok, j) => { const key = `ch${snap.ch}:${j}`;
        if (ok && prev.needs[j] === false && !fired.has(key)) { fired.add(key); goal(key, 0, t("Notebook · {goal}", {goal: needLabel(sy.needs[j])})); } });
      for (const [w, c] of Object.entries(snap.chains)) {
        const p = prev.chains[w];
        if (!p || p.done !== c.done || !c.open || !p.open) continue;
        c.ok.forEach((ok, j) => { const key = `${w}${c.done}:${j}`;
          if (ok && p.ok[j] === false && !fired.has(key)) { fired.add(key); goal(key, w, `${npcName(w)} · ${needLabel(sy.chains[w].needs[j])}`); } });
      }
    }
    prev = snap;
  }
  function goal(key, who, title) {      // a chime and a nod now; the card waits its turn in Notify's queue
    const now = performance.now();
    if (now - lastTick > 1200) {
      lastTick = now; play("chime");
      const [btn] = target();
      if (btn) { btn.classList.remove("fanPulse"); void btn.offsetWidth; btn.classList.add("fanPulse"); }
    }
    if (window.Notify) Notify.push({kind: "need", key: "need:" + key, who: who || "", title,
      tap: who ? {pop: "story", tab: "people", who} : {pop: "story", tab: "notebook"}});
    else toast("✔ " + title);
  }
  setInterval(() => { try { watch(); } catch (e) { console.warn("fanfare watch", e); } }, 300);

  return {
    step: (ev, then) => queue.push({kind: "step", ev, then, dur: 3300}),
    chapter: (ev, then) => { const chs = META.story.chapters, m = Math.min(6, (chs[ev.chapter].needs || []).length), nx = chs[ev.chapter + 1];
      const chars = nx ? pageText(nx, ev.chapter).join("").length + 12 : 0;
      queue.push({kind: "chapter", ev, then, dur: chapterT1(m) + (nx ? 850 + chars * 22 + 800 : 1400)}); },
    open: ev => {                       // kept for old callers: the card goes through Notify, the "!" hops here
      if (window.Notify) Notify.push({kind: "open", key: `open:${ev.who}:${ev.step}`, who: ev.who, title: ev.title, tap: {pop: "story", tab: "people", who: ev.who}});
      bangOver(ev.who); },
    point: who => bangOver(who),
    busy: () => !!run || handing > 0 || queue.length > 0,
  };
})();
window.Fanfare = Fanfare;               // the other scripts look for it as window.Fanfare
