// GH-1 farm: the repair mini-games. A found fault is fixed by doing the job, in a short game that suits it:
// patch a leak, unclog drippers, reset an overload, splice a cable, calibrate a sensor, mix the stock, free a stuck part.
// Winning sends the repair (tools and parts are used only then); a fix with no slips, done quickly, earns bonus xp.
"use strict";
{
  const W = 192, H = 112;
  const KIND = {
    burst_pipe: ["leak", {}], z4_leak: ["leak", {hose: true}],
    blocked_line: ["clog", {strainer: true, n: 7}], z2_partly_clogged: ["clog", {n: 3}], z3_clogged: ["clog", {n: 6}],
    p201_trip: ["overload", {motor: "pump P-201"}], f602_trip: ["overload", {motor: "fan F-602"}],
    st101_break: ["splice", {cores: 3, what: t("wind sensor")}], rain_wire_break: ["splice", {cores: 2, what: t("rain sensor")}],
    tt501_break: ["splice", {cores: 4, what: t("temperature sensor")}],
    ft201_reads_high: ["calibrate", {what: t("Flow meter FT-201"), key: "flow", ref: 1200, off: 0.25, rel: true, unit: " L/h", d: 0, tol: 40}],
    ec_reads_high: ["calibrate", {what: t("EC sensor"), key: "ec", ref: 2.0, off: 0.6, unit: " mS/cm", d: 2, tol: 0.05}],
    tt501_reads_low: ["calibrate", {what: t("Thermometer TT-501"), key: "t_in", ref: 27, off: -3, unit: " °C", d: 1, tol: 0.25}],
    ph_b_drift: ["calibrate", {what: t("pH sensor"), key: "ph", ref: 6.0, off: 0.45, unit: "", d: 2, tol: 0.04}],
    stock_a_empty: ["mix", {}], stock_a_weak: ["mix", {}], acid_empty: ["mix", {acid: true}],
    vent_stuck: ["free", {part: "vent"}], xv301_passing: ["free", {part: "valve"}], pad_sump_low: ["free", {part: "float"}],
  };
  const PRACTICE = {leak: "burst_pipe", clog: "z3_clogged", overload: "p201_trip", splice: "tt501_break",
                    calibrate: "ec_reads_high", mix: "stock_a_weak", free: "vent_stuck"};
  const INFO = {      // title, how to play, seconds allowed, seconds for a clean fix
    leak: [t("Patch the leak"), t("Water is spraying from the split. Tighten the clamp (tap, Space or E) only when the pressure needle is in the green, before the puddle spreads."), 30, 14],
    clog: [t("Unclog the drippers"), t("Poke every blocked dripper clear (tap it, or arrows and Space) before its plant wilts. More may block while you work. Don't poke the ones that drip."), 25, 14],
    overload: [t("Reset the overload"), t("Probe the three phases (tap a terminal). One draws too much current: that's the loose one. Then Isolate, tighten that terminal, reset the overload, restore power and start."), 35, 18],
    splice: [t("Splice the cable"), t("Join each core to the same colour on the other side: tap a left end, then its match (or arrows and Space)."), 25, 12],
    calibrate: [t("Calibrate the sensor"), t("Turn the trim knob (drag up and down, or the arrow keys) until the PLC's needle sits on the reference meter's, and hold it there."), 30, 12],
    mix: [t("Mix the stock"), t("Hold to pour (hold the mouse, a finger or Space) and let go to stop. Land the strength in the marked band: it keeps rising a little after you stop."), 25, 12],
    free: [t("Free it up"), t("Work it back and forth: tap the left and right halves in turn (or ← and →). Keep the rhythm or it springs back."), 20, 10],
  };
  const COLOUR = {brown: t("brown"), blue: t("blue"), black: t("black"), grey: t("grey")};
  const NEXT_STEP = [t("Probe, then Isolate"), t("Tap the loose terminal to tighten it"), t("Reset the overload"), t("Restore power"), t("Start the motor")];
  const SLIP_WHY = {isolate: t("Isolate it first: never work on it live."), tighten: t("Tighten the loose terminal first (tap it)."),
                    reset: t("Reset the overload first."), restore: t("Restore power first."), start: t("Not yet.")};
  const FREE_WORD = {vent: n => t("Vent opening: <b>{n} %</b>", {n}), valve: n => t("Valve seated: <b>{n} %</b>", {n}), float: n => t("Float valve freed: <b>{n} %</b>", {n})};
  // the job window: the shared chrome (.win + .winHead with the timer and ✕, .winBody, .winFoot), placed in the UI pane;
  // no breakpoints of its own (html[data-mode] from ui.js), sizes from the tokens
  const css = `#mg{position:fixed;inset:0;z-index:var(--z-game);background:var(--shade)}#mg[hidden]{display:none}
    #mg .mgpane{position:absolute;left:var(--ui-l);top:var(--ui-t);width:var(--ui-w);height:var(--ui-h);display:flex;align-items:center;justify-content:center;pointer-events:none}
    #mg .mgwin{pointer-events:auto;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;
      width:min(calc(var(--win-game) * var(--ui)), calc(var(--ui-w) - 16px));max-height:min(calc(var(--vh) - var(--sat) - var(--sab) - 16px), calc(var(--ui-h) - 16px))}
    #mg .winTitle{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.15}
    #mg .winMeta{min-width:4.5em;justify-content:center;font-variant-numeric:tabular-nums}
    #mg .mgbody{flex:1 1 auto;display:flex;flex-direction:column;gap:6px}
    #mg #mgHow{font-size:var(--fs-sm);line-height:1.3;margin:0}
    #mg .mgbar{height:10px;flex:none;background:var(--win2);box-shadow:var(--frame-inset)}#mg .mgbar i{display:block;height:100%;background:var(--gold)}
    #mg canvas{display:block;flex:none;align-self:center;margin:3px;image-rendering:pixelated;touch-action:none;background:#0b0d18;box-shadow:0 0 0 3px var(--edge)}
    #mg canvas:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
    #mg #mgMsg{font-size:var(--fs-md);min-height:22px;line-height:1.3}#mg .ok{color:#a7e8b0}#mg .bad{color:#ff9f93}
    #mg .mgbtns{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
    #mg .mgask{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:flex-end;width:100%}#mg .mgask b{margin-right:auto;color:var(--gold);font-weight:400}
    #mg .winFoot .btn{min-height:var(--tap)}
    html[data-mode=cl] #mg,html[data-mode=cp] #mg{--fs-title:16px}
    html[data-mode=cl] #mg .mgwin{width:calc(var(--ui-w) - 16px)}
    html[data-mode=cl] #mg .mgbody{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto 1fr;grid-template-areas:"cv how" "cv bar" "cv msg";align-content:start;gap:6px 12px;padding:8px 12px 10px}
    html[data-mode=cl] #mg canvas{grid-area:cv;align-self:start}html[data-mode=cl] #mg #mgHow{grid-area:how}html[data-mode=cl] #mg .mgbar{grid-area:bar;align-self:start}html[data-mode=cl] #mg #mgMsg{grid-area:msg}
    html[data-mode=cl] #mg .winFoot{padding:6px 12px 8px}`;
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
  document.body.insertAdjacentHTML("beforeend", `<div id="mg" hidden role="dialog" aria-modal="true" aria-labelledby="mgTitle"><div class="mgpane"><div class="win mgwin">
    <div class="winHead"><b id="mgTitle" class="winTitle"></b><span class="chip winMeta" id="mgClock"></span><button class="btn icon winX" id="mgX" aria-label="${esc(t("Close"))}">✕</button></div>
    <div class="winBody mgbody"><div class="note" id="mgHow"></div><div class="mgbar"><i id="mgTime"></i></div><canvas id="mgCv" width="${W}" height="${H}" tabindex="0"></canvas><div id="mgMsg" aria-live="polite"></div></div>
    <div class="winFoot" id="mgFoot" hidden><div class="mgask" id="mgAsk" hidden></div><div class="mgbtns" id="mgBtns"></div></div></div></div></div>`);
  const mgBox = $("mg"), mcv = $("mgCv"), x = mcv.getContext("2d");
  const r = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ring = (cx, cy, rad, c, a0 = 0, a1 = Math.PI * 2, lw = 2) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); x.arc(cx, cy, rad, a0, a1); x.stroke(); };
  const line = (a, b, c, d, col, lw = 1) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  const L = (c, a = 0.3) => mix(c, "#ffffff", a), D = (c, a = 0.3) => mix(c, "#000000", a);
  const alpha = (a, f) => { const o = x.globalAlpha; x.globalAlpha = o * a; f(); x.globalAlpha = o; };
  const oval = (cx, cy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 7); x.fill(); };
  const shadow = (cx, cy, rx, ry, a = 0.3) => alpha(a, () => oval(cx, cy, rx, ry, "#000000"));
  const box = (a, b, w, h, c) => {                // a block lit from the top left: light rim above, dark rim below
    r(a, b, w, h, c); r(a, b, w, 1, L(c, 0.4)); r(a, b + 1, 1, h - 1, L(c, 0.18)); r(a, b + h - 1, w, 1, D(c, 0.4)); r(a + w - 1, b + 1, 1, h - 2, D(c, 0.22));
  };
  const bolt = (a, b, c = "#c3c9ce") => { r(a - 1, b - 1, 3, 3, D(c, 0.5)); r(a - 1, b - 1, 2, 2, c); r(a - 1, b - 1, 1, 1, L(c, 0.7)); };
  const pipeH = (x0, x1, y, th, c) => {          // a round pipe: dark edge, bright highlight, shaded underside, shadow on the floor
    alpha(0.3, () => r(x0 + 2, y + th, x1 - x0, 3, "#000000"));
    for (let i = 0; i < th; i++) r(x0, y + i, x1 - x0, 1, i === 0 ? D(c, 0.25) : i === 1 ? L(c, 0.6) : i === 2 ? L(c, 0.3) : i === th - 1 ? D(c, 0.5) : i >= th - 3 ? D(c, 0.25) : c);
  };
  const wireV = (a, y0, y1, c) => { r(a - 1, y0, 3, y1 - y0, c); r(a - 1, y0, 1, y1 - y0, L(c, 0.4)); r(a + 1, y0, 1, y1 - y0, D(c, 0.4)); };
  const core = (a, b, c, d, col) => { line(a, b + 1, c, d + 1, D(col, 0.5), 3); line(a, b, c, d, col, 3); line(a, b - 1, c, d - 1, L(col, 0.5), 1); };
  const glass = (cx, cy, rad, a = 0.35) => alpha(a, () => {   // a glint across round glass
    x.save(); x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.clip(); x.fillStyle = "#ffffff";
    x.beginPath(); x.moveTo(cx - rad, cy - rad * 0.1); x.lineTo(cx - rad * 0.1, cy - rad); x.lineTo(cx + rad * 0.25, cy - rad); x.lineTo(cx - rad, cy + rad * 0.3); x.fill(); x.restore();
  });
  const ticks = (cx, cy, r0, r1, n, A, col) => { for (let k = 0; k <= n; k++) { const a = A(k / n); line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, col, 1); } };
  const brackets = (a, b, w, h, t) => {           // blinking corners round the thing the keys point at
    const c = Math.floor(t / 250) % 2 ? "#f2c14e" : "#fff4c0";
    for (const [px, py, sx, sy] of [[a, b, 1, 1], [a + w, b, -1, 1], [a, b + h, 1, -1], [a + w, b + h, -1, -1]]) { r(sx > 0 ? px : px - 2, py, 3, 1, c); r(px, sy > 0 ? py : py - 2, 1, 3, c); }
  };
  // ------------------------------------------------------------------ textures, made once in code and kept
  const TX = {};
  const seeded = n => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  function tex(name) {
    if (TX[name]) return TX[name];
    const c = canvas2(W, H), q = c.getContext("2d"), rn = seeded([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0);
    const R_ = (a, b, w, h, col, al = 1) => { q.globalAlpha = al; q.fillStyle = col; q.fillRect(a, b, w, h); q.globalAlpha = 1; };
    const grain = (base, amp, x0 = 0, y0 = 0, w = W, h = H) => {
      const d = q.getImageData(x0, y0, w, h), [R0, G0, B0] = rgb(base);
      for (let i = 0; i < w * h; i++) {
        const n = (rn() - 0.5) * amp + (rn() < 0.05 ? (rn() - 0.5) * amp * 1.8 : 0);
        d.data[i * 4] = R0 + n; d.data[i * 4 + 1] = G0 + n; d.data[i * 4 + 2] = B0 + n * 0.85; d.data[i * 4 + 3] = 255;
      }
      q.putImageData(d, x0, y0);
    };
    const blobs = (n, col, al, sz, y0 = 0, h = H) => { q.fillStyle = col; for (let i = 0; i < n; i++) { q.globalAlpha = al; q.beginPath(); q.ellipse(rn() * W, y0 + rn() * h, sz * (0.4 + rn()), sz * (0.25 + rn() * 0.6), rn() * 3, 0, 7); q.fill(); } q.globalAlpha = 1; };
    const pebbles = (n, col, y0 = 0, h = H) => { for (let i = 0; i < n; i++) { const a = rn() * W | 0, b = y0 + rn() * h | 0, s = 1 + (rn() * 2 | 0); R_(a + 1, b + 1, s + 1, s, "#000000", 0.35); R_(a, b, s + 1, s, mix(col, "#000000", rn() * 0.3)); R_(a, b, 1, 1, L(col, 0.5)); } };
    const crack = (a, b, n) => { for (let i = 0; i < n; i++) { R_(a, b, 1, 1, "#3a3f46"); R_(a + 1, b + 1, 1, 1, "#8a8f96", 0.35); a += rn() < 0.65 ? 1 : 0; b += (rn() * 3 | 0) - 1; } };
    const streaks = (n, col, al, y0 = 0, h = H) => { for (let i = 0; i < n; i++) R_(rn() * W | 0, y0 + rn() * h | 0, 6 + rn() * 30 | 0, 1, col, al); };
    if (name === "concrete") {
      grain("#6b7077", 18); blobs(28, "#363b42", 0.11, 15); blobs(16, "#a0a6ae", 0.08, 10);
      for (const jx of [63, 127]) { R_(jx, 0, 1, H, "#40454c"); R_(jx + 1, 0, 1, H, "#8e939a", 0.6); }
      R_(0, 98, W, 1, "#40454c"); R_(0, 99, W, 1, "#8e939a", 0.6);
      crack(12, 20, 26); crack(140, 70, 22); crack(70, 102, 14); blobs(2, "#15171a", 0.16, 16, 80, 20); pebbles(16, "#8a8e94");
    } else if (name === "soil") {
      grain("#4c3523", 24); blobs(46, "#2a1d12", 0.2, 8); blobs(34, "#6e5038", 0.16, 6); pebbles(30, "#8a8278");
      q.strokeStyle = "#b8975a"; q.lineWidth = 1;
      for (let i = 0; i < 70; i++) { const a = rn() * W, b = rn() * H, an = rn() * 3, l = 2 + rn() * 4; q.globalAlpha = 0.5; q.beginPath(); q.moveTo(a, b); q.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); q.stroke(); }
      q.globalAlpha = 1;
    } else if (name === "trench") {
      grain("#8a7556", 20); blobs(34, "#5a4832", 0.2, 10); blobs(22, "#ab9372", 0.16, 8); pebbles(44, "#a39d92");
      q.strokeStyle = "#6a4a2a"; for (let i = 0; i < 8; i++) { let a = rn() * W, b = rn() * H; q.globalAlpha = 0.4; q.beginPath(); q.moveTo(a, b); for (let k = 0; k < 5; k++) q.lineTo(a += rn() * 6 - 1, b += rn() * 4 - 2); q.stroke(); }
      q.globalAlpha = 1;
    } else if (name === "wall") {
      grain("#3b424e", 9); for (let sx = 47; sx < W; sx += 48) { R_(sx, 0, 1, H, "#262b33"); R_(sx + 1, 0, 1, H, "#56606e", 0.7); for (let y = 5; y < H; y += 12) { R_(sx - 3, y, 2, 2, "#56606e"); R_(sx - 3, y, 1, 1, "#7d8794"); } }
      blobs(12, "#1d2128", 0.18, 12, 70, 42); streaks(30, "#56606e", 0.2);
    } else if (name === "plate") {
      grain("#c3c9cf", 7);
      for (let y = 3, row = 0; y < H; y += 5, row++) for (let a = row % 2 ? 3 : 1; a < W; a += 5) { R_(a, y, 1, 1, "#727980"); R_(a, y + 1, 1, 1, "#e8ecef", 0.7); }
    } else if (name === "steel") {
      grain("#2b3850", 8); streaks(220, "#ffffff", 0.05); streaks(160, "#000000", 0.07);
    } else if (name === "paper") {
      grain("#f3efe2", 7); blobs(8, "#d9d1b8", 0.12, 20);
    } else if (name === "workshop") {
      grain("#d6d0c2", 10);
      for (let ty = 0; ty < 92; ty += 12) for (let tx = (ty / 12) % 2 ? -8 : 0; tx < W; tx += 16) R_(tx + 1, ty + 1, 15, 11, rn() < 0.5 ? "#ffffff" : "#b8b2a4", 0.08 + rn() * 0.08);
      for (let ty = 0; ty < 92; ty += 12) { R_(0, ty, W, 1, "#a49e90"); for (let tx = (ty / 12) % 2 ? -8 : 0; tx < W; tx += 16) R_(tx, ty, 1, 12, "#a49e90"); }
      blobs(10, "#8a7a5a", 0.08, 18, 60, 30);
      grain("#8a5a32", 16, 0, 92, W, 20); streaks(40, "#5a3a1e", 0.35, 93, 18); streaks(20, "#b07a4a", 0.3, 93, 18);
      R_(0, 92, W, 1, "#c08a5a"); R_(0, 93, W, 1, "#a06a3a"); R_(0, 101, W, 1, "#4a2e16"); for (let i = 0; i < 4; i++) blobs(1, "#4a2e16", 0.4, 2, 95, 15);
      R_(0, 88, W, 4, "#000000", 0.12);
    } else if (name === "sky") {
      for (let y = 0; y < H; y++) R_(0, y, W, 1, mix("#5d9ed4", "#cfe6f4", y / H));
      for (let i = 0; i < 7; i++) { const a = rn() * W, b = 8 + rn() * 50; for (let k = 0; k < 5; k++) { q.globalAlpha = 0.75; q.fillStyle = k % 2 ? "#ffffff" : "#eef4fa"; q.beginPath(); q.ellipse(a + k * 6 - 12, b + (k % 2) * 2, 7, 4, 0, 0, 7); q.fill(); } }
      q.globalAlpha = 1;
      for (const bx of [0, 48, 96, 144, 191]) { R_(bx, 0, 3, H, "#9aa5af"); R_(bx, 0, 1, H, "#e8ecef"); R_(bx + 2, 0, 1, H, "#5d6672"); }
      for (const by of [22, 100]) { R_(0, by, W, 3, "#9aa5af"); R_(0, by, W, 1, "#e8ecef"); R_(0, by + 2, W, 1, "#5d6672"); }
      for (let i = 0; i < 60; i++) R_(rn() * W | 0, rn() * H | 0, 1, 1, "#ffffff", 0.5);
    } else if (name === "corrugated") {
      const band = ["#8a95a2", "#a2acb8", "#bac3cd", "#a2acb8", "#7f8a97", "#6f7a87"];
      for (let a = 0; a < W; a++) R_(a, 0, 1, H, band[a % 6]);
      const d = q.getImageData(0, 0, W, H); for (let i = 0; i < W * H; i++) { const n = (rn() - 0.5) * 10; for (let k = 0; k < 3; k++) d.data[i * 4 + k] += n; } q.putImageData(d, 0, 0);
      for (let i = 0; i < 9; i++) { const a = rn() * W | 0, b = rn() * 60 | 0; q.globalAlpha = 0.16; q.fillStyle = "#8a4a22"; q.beginPath(); q.ellipse(a, b + 20, 2, 18 + rn() * 14, 0, 0, 7); q.fill(); }
      q.globalAlpha = 1; R_(0, 0, W, 2, "#4a525e"); R_(0, H - 3, W, 3, "#4a525e");
    } else if (name === "vignette") {
      const gr = q.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.42)"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
    }
    return TX[name] = c;
  }
  const plant = (px, by, wl, k = 0) => {                  // a seedling; it yellows and droops as it wilts
    const lf = mix("#6cc24f", "#c0a040", wl), lf2 = mix("#3c8a32", "#8a6a2a", wl), st = mix("#4f9a3a", "#8a7a3a", wl), dr = Math.round(wl * 4) - Math.round(hash(k) * 3);
    r(px, by - 15 + dr, 1, 15 - dr, st); r(px + 1, by - 12 + dr, 1, 12 - dr, D(st, 0.3));
    const leaf = (lx, ly, dir) => { const fall = Math.round(wl * 2); r(lx, ly + fall, 5, 2, lf2); r(dir > 0 ? lx : lx + 1, ly + fall, 4, 1, lf); r(dir > 0 ? lx + 4 : lx, ly + fall + 2, 1, 1 + fall, lf2); };
    const f = hash(k + 7) < 0.5 ? 1 : -1;
    leaf(f > 0 ? px + 1 : px - 5, by - 9 + dr, f); leaf(f > 0 ? px - 5 : px + 1, by - 6 + dr, -f); leaf(f > 0 ? px - 5 : px + 1, by - 13 + dr, -f);
    if (hash(k + 3) > 0.3) leaf(f > 0 ? px + 1 : px - 5, by - 15 + dr, f);
    r(px - 1, by - 17 + dr * 2, 3, 2, lf); r(px, by - 18 + dr * 2, 1, 1, L(lf, 0.4));
  };
  const S2 = {
    ok: () => { tone({f: 880, type: "square", dur: 0.06, vol: 0.05}); tone({f: 1320, type: "square", dur: 0.09, vol: 0.05, at: 0.06}); },
    bad: () => tone({f: 160, f2: 90, type: "sawtooth", dur: 0.25, vol: 0.07, filter: ["lowpass", 900]}),
    tick: () => tone({f: 1200, type: "square", dur: 0.03, vol: 0.03}),
    clank: () => tone({f: 1700, f2: 900, type: "square", dur: 0.06, vol: 0.05, filter: ["bandpass", 2400], q: 4}),
    win: () => [523, 659, 784, 1047].forEach((f, k) => tone({f, type: "square", dur: k === 3 ? 0.3 : 0.1, vol: 0.06, at: k * 0.09})),
    pour: () => hiss({dur: 0.12, vol: 0.05, filter: ["bandpass", 1400], q: 0.8}),
  };

  // ------------------------------------------------------------------ the games
  const GAMES = {
    leak: {
      init(o) { return {o, turns: 0, need: 4, puddle: 0, ph: Math.random() * 6, drops: [], hitT: -9, badT: -9}; },
      needle(s) { return (Math.sin(s.ph) + 1) / 2; },
      update(s, dt, t) {
        s.ph += dt * (2.2 + s.turns * 0.55);
        s.puddle += dt * (0.012 + 0.05 * (s.need - s.turns) / s.need);
        if (s.puddle >= 1) return lose(I18N.t("The puddle spread too far. The water got the better of you this time."));
        for (let k = 0; k < (s.need - s.turns) * 2; k++) s.drops.push({x: 96 + (Math.random() - 0.5) * 4, y: 50, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 40, a: 0});
        s.drops = s.drops.filter(d => (d.a += dt) < 0.9);
        status(I18N.t("Clamp turns <b>{n} / {of}</b> · puddle {p} %", {n: s.turns, of: s.need, p: Math.round(s.puddle * 100)}));
      },
      press(s, t) {
        if (this.needle(s) < 0.24) { s.turns++; s.hitT = t; S2.clank(); if (s.turns >= s.need) win(); }
        else { s.badT = t; mistake(I18N.t("Too much pressure: it sprayed you!")); s.puddle += 0.08; }
      },
      down(s, px, py, t) { this.press(s, t); },
      key(s, k, t) { if (k === " " || k === "e" || k === "Enter") this.press(s, t); },
      draw(s, t) {
        x.drawImage(tex("concrete"), 0, 0);
        const pr = 14 + s.puddle * 70, pv = 4 + s.puddle * 16;
        shadow(96, 86, pr + 12, pv + 6, 0.24);                                   // damp concrete round the puddle
        oval(96, 85, pr, pv, "#235b8c"); oval(96, 84, pr - 2, pv - 1.5, "#3a80c0");
        alpha(0.55, () => oval(96 - pr * 0.3, 83 - pv * 0.35, pr * 0.35, Math.max(1, pv * 0.22), "#a8dcf8"));
        for (let k = 0; k < 3; k++) { const a = (t / 900 + k / 3) % 1; alpha((1 - a) * 0.55, () => { x.strokeStyle = "#d8f0ff"; x.lineWidth = 1; x.beginPath(); x.ellipse(96 + (k - 1) * 9, 85, 2 + a * 10, 1 + a * 3, 0, 0, 7); x.stroke(); }); }
        const hose = s.o.hose, py = 46, th = hose ? 6 : 10, pc = hose ? "#2a2622" : "#9aa5af";
        pipeH(0, W, py, th, pc);
        if (hose) { for (let a = 6; a < W; a += 14) r(a, py + 2, 4, 1, "#5a544c"); }
        else {
          for (const sx of [34, 158]) { r(sx - 5, py - 2, 12, 2, "#5d6672"); r(sx - 5, py - 2, 12, 1, "#9aa5af"); box(sx - 5, py + th, 12, 5, "#5d6672"); bolt(sx - 3, py + th + 2); bolt(sx + 5, py + th + 2); }
          for (const fx of [10, 182]) { box(fx - 2, py - 3, 6, th + 6, "#8a939c"); bolt(fx, py - 1); bolt(fx, py + th + 1); }
        }
        alpha(0.35, () => r(78, py, 36, th, "#12304e"));                                // wet steel round the split
        for (let k = 0; k < th; k++) r(95 + ((k * 7) % 3) - 1, py + k, 2, 1, "#07080d");
        const cw = 20 - s.turns * 1.5, jig = t - s.hitT < 150 ? 1 : 0, cx0 = 96 - cw / 2, cy0 = py - 3 + jig;
        shadow(97, py + th + 5, cw / 2 + 2, 2, 0.35);
        box(cx0, cy0, cw, th + 6, "#c9a14a"); r(cx0 + 1, cy0 + 1, cw - 2, 1, "#f6dc90"); r(cx0 + 2, cy0 + 3, 1, th, "#e8c35a"); r(cx0, cy0 + th + 4, cw, 2, "#7a5a22");
        for (const bx of [cx0 + 3, cx0 + cw - 4]) { box(bx - 1, cy0 - 5, 4, 5, "#d7dde2"); r(bx, cy0 - 4, 2, 1, "#ffffff"); }
        const n = s.need - s.turns;
        for (let k = 0; k < n * 3; k++) {                                           // mist puffs drifting off the spray
          const ph = (t / 1100 + k / (n * 3)) % 1, mx = 96 + Math.sin(k * 2.3) * (6 + ph * 16), my = py - 6 - ph * 22;
          alpha(0.22 * (1 - ph), () => oval(mx, my, 2 + ph * 4, 1.5 + ph * 3, "#e8f6ff"));
        }
        for (const d of s.drops) { const dx = d.x + d.vx * d.a, dy = d.y + d.vy * d.a + 90 * d.a * d.a; r(dx, dy, 1, 2, "#7fd0ff"); if (d.a < 0.35) r(dx, dy, 1, 1, "#ffffff"); }
        const gx = 160, gy = 24, A = v => Math.PI * (0.75 + 1.5 * v);
        r(gx - 2, gy + 15, 4, py - gy - 15, "#8a939c"); r(gx - 2, gy + 15, 1, py - gy - 15, "#d7dde2"); r(gx + 1, gy + 15, 1, py - gy - 15, "#5d6672");
        box(gx - 4, py - 4, 8, 4, "#c9a14a");
        shadow(gx + 3, gy + 4, 17, 17, 0.35);
        oval(gx, gy, 17, 17, "#4a525c"); oval(gx, gy, 16, 16, "#dfe4e8"); oval(gx + 0.5, gy + 0.5, 15, 15, "#8a939c"); oval(gx, gy, 13.5, 13.5, "#f6f3e8");
        ticks(gx, gy, 10.5, 12.5, 10, A, "#3a3f46");
        ring(gx, gy, 9, "#43a047", A(0), A(0.24), 2.5); ring(gx, gy, 9, "#e0574b", A(0.7), A(1), 2.5);
        const v = this.needle(s), na = A(v);
        alpha(0.3, () => line(gx + 1, gy + 1, gx + 1 + Math.cos(na) * 11, gy + 1 + Math.sin(na) * 11, "#000000", 2));
        line(gx, gy, gx + Math.cos(na) * 11, gy + Math.sin(na) * 11, t - s.badT < 300 ? "#e0574b" : "#1d232a", 2);
        oval(gx, gy, 2.2, 2.2, "#3a3f46"); r(gx - 1, gy - 1, 1, 1, "#ffffff");
        glass(gx, gy, 13.5, 0.4);
        x.save(); x.translate(96, py - 4); x.rotate(t - s.hitT < 150 ? 0.55 : -0.25);              // the wrench on the clamp bolt
        shadow(2, 4, 4, 2, 0.25); box(-2, -24, 4, 19, "#9aa5af"); r(-1, -23, 1, 17, "#e8ecef");
        box(-5, -31, 3, 8, "#b4bdc7"); box(3, -31, 3, 8, "#b4bdc7"); box(-5, -25, 11, 3, "#b4bdc7");
        x.restore();
      },
    },
    clog: {
      init(o) {
        const n = o.strainer ? 12 : 10, slots = [];
        for (let i = 0; i < n; i++) slots.push(o.strainer ? {x: 46 + (i % 6) * 20, y: 40 + Math.floor(i / 6) * 26, c: false, w: 0, hit: -9}
                                                         : {x: 18 + i * 17, y: 74, c: false, w: 0, hit: -9});
        shuffle([...slots.keys()]).slice(0, o.n).forEach(i => slots[i].c = true);
        return {o, slots, cur: 0, spawn: [3, 6.5, 10], el: 0};
      },
      update(s, dt) {
        s.el += dt;
        while (s.spawn.length && s.el >= s.spawn[0]) { s.spawn.shift(); const free = s.slots.filter(q => !q.c); if (free.length) free[rnd(free.length)].c = true; }
        for (const q of s.slots) q.w = Math.max(0, q.w + (q.c ? 0.075 : -0.2) * dt);
        if (!s.o.strainer && s.slots.some(q => q.w >= 1)) return lose(I18N.t("A plant wilted. Clear the blocked drippers sooner next time."));
        const left = s.slots.filter(q => q.c).length;
        if (!left && !s.spawn.length) return win();
        status(I18N.t("Blocked: <b>{n}</b>", {n: left}) + (s.spawn.length ? " · " + I18N.t("more may block") : ""));
      },
      poke(s, q, t) {
        q.hit = t;
        if (q.c) { q.c = false; S2.ok(); } else mistake(s.o.strainer ? I18N.t("That bit was already clean.") : I18N.t("That one was dripping fine: now it's squirting!"));
      },
      down(s, px, py, t) {
        const q = s.slots.reduce((a, b) => Math.hypot(b.x - px, b.y - py) < Math.hypot(a.x - px, a.y - py) ? b : a);
        if (Math.hypot(q.x - px, q.y - py) < 11) { s.cur = s.slots.indexOf(q); this.poke(s, q, t); }
      },
      key(s, k, t) {
        const n = s.slots.length, row = s.o.strainer ? 6 : n;
        if (k === "ArrowLeft") s.cur = (s.cur + n - 1) % n; else if (k === "ArrowRight") s.cur = (s.cur + 1) % n;
        else if (k === "ArrowUp" || k === "ArrowDown") s.cur = (s.cur + row) % n;
        else if (k === " " || k === "e" || k === "Enter") this.poke(s, s.slots[s.cur], t);
      },
      draw(s, t) {
        if (s.o.strainer) {
          x.drawImage(tex("concrete"), 0, 0);
          pipeH(0, 30, 50, 10, "#9aa5af"); pipeH(160, W, 50, 10, "#9aa5af");
          shadow(98, 92, 72, 6, 0.4);
          box(26, 20, 138, 70, "#7d8794"); box(30, 24, 130, 62, "#5d6672"); r(32, 26, 126, 58, "#1d232a");
          for (let a = 34; a < 160; a += 16) { bolt(a, 22); bolt(a, 88); } for (let b = 32; b < 86; b += 14) { bolt(28, b); bolt(162, b); }
          s.slots.forEach((q, i) => {
            box(q.x - 9, q.y - 11, 18, 22, "#9aa5af");
            for (let a = 0; a < 16; a++) for (let b = 0; b < 20; b++) {
              const gunk = q.c && hash(i * 97 + a * 13 + b * 7) < 0.82;
              r(q.x - 8 + a, q.y - 10 + b, 1, 1, gunk ? ["#5d4a2a", "#6a5530", "#4a5a2a", "#7a6a3a", "#d8d0b0"][Math.floor(hash(i * 31 + a * 5 + b * 3) * 5)]
                                                    : (a + b) % 2 ? "#2f6aa0" : "#9fd4f5");
            }
            if (!q.c) { const yy = q.y - 10 + ((t / 60 + i * 5) % 20); r(q.x - 8, yy, 16, 1, "#d8f0ff"); }
            if (t - q.hit < 200) { alpha(0.6, () => r(q.x - 9, q.y - 11, 18, 22, "#ffffff")); for (let k = 0; k < 6; k++) r(q.x + (Math.random() - 0.5) * 22, q.y + (Math.random() - 0.5) * 24, 1, 1, "#fff4c0"); }
          });
          const fl = s.slots.filter(q => !q.c).length / s.slots.length;
          box(10, 96, 172, 9, "#bcd6e4"); r(12, 98, 168, 5, "#1d3a5a"); r(12, 98, 168 * fl, 5, "#3d84c4"); r(12, 98, 168 * fl, 1, "#9fd4f5");
          for (let a = (t / 30) % 12; a < 168 * fl; a += 12) r(12 + a, 100, 4, 1, "#d8f0ff");
          const q = s.slots[s.cur]; brackets(q.x - 11, q.y - 13, 22, 26, t);
        } else {
          x.drawImage(tex("soil"), 0, 0);
          box(0, 0, W, 9, "#7a5530"); r(0, 3, W, 1, "#5a3a1e"); for (let a = 30; a < W; a += 48) r(a, 0, 1, 9, "#4a2e16");
          box(0, H - 7, W, 7, "#7a5530"); r(0, H - 4, W, 1, "#5a3a1e");
          for (const q of s.slots) alpha(0.45, () => oval(q.x, 86, 8, 3, q.c ? "#a88a5a" : "#1a0f06"));
          s.slots.forEach((q, i) => { shadow(q.x + 2, 71, 6, 2, 0.35); plant(q.x, 70, Math.min(1, q.w), i); });
          pipeH(0, W, 72, 5, "#2a2622");
          for (const q of s.slots) {
            if (!q.c) {
              box(q.x - 2, 74, 5, 4, "#3a3530"); r(q.x - 1, 77, 3, 1, "#14110e");
              const a = (t / 700 + q.x / 37) % 1, dy = 78 + a * 8; r(q.x, dy, 1, 2, "#7fd0ff"); r(q.x, dy, 1, 1, "#ffffff");
              if (a > 0.85) { r(q.x - 2, 86, 1, 1, "#9fd4f5"); r(q.x + 2, 86, 1, 1, "#9fd4f5"); }
            } else {
              box(q.x - 3, 73, 7, 6, "#a0522d"); r(q.x - 2, 74, 1, 1, "#efe6cc"); r(q.x + 1, 75, 1, 1, "#efe6cc"); r(q.x, 77, 2, 1, "#6a8a3a"); r(q.x - 2, 77, 1, 1, "#5a2a12");
              if (Math.floor(t / 400) % 2) { r(q.x, 81, 1, 3, "#ff5a4a"); r(q.x, 85, 1, 1, "#ff5a4a"); }
            }
            if (t - q.hit < 200) { r(q.x, 58, 1, 16, "#e8ecef"); r(q.x + 1, 58, 1, 16, "#8a939c"); oval(q.x + 0.5, 57, 2.5, 2.5, "#e0574b"); r(q.x - 1, 56, 1, 1, "#ffb0a8");
              for (let k = 0; k < 6; k++) r(q.x + (Math.random() - 0.5) * 12, 76 + (Math.random() - 0.5) * 8, 1, 1, "#fff4c0"); }
          }
          const q = s.slots[s.cur]; brackets(q.x - 6, 71, 12, 10, t);
        }
      },
    },
    overload: {
      init(o) { return {o, bad: rnd(3), probed: [false, false, false], stage: "probe", tight: false, done: [], probeAt: -1, read: 0, spin: 0, hit: -9, spark: -9}; },
      steps: ["isolate", "tighten", "reset", "restore", "start"],
      buttons(s) {
        btns([[t("Isolate"), "isolate"], [t("Reset overload"), "reset"], [t("Restore power"), "restore"], [t("Start"), "start"]], v => this.step(s, v));
      },
      step(s, v) {
        if (!s.probed[s.bad]) return mistake(t("Probe the phases first: which one is drawing too much?"));
        const need = this.steps[s.done.length];
        if (v !== need) { s.spark = performance.now(); return mistake(SLIP_WHY[need]); }
        s.done.push(v); S2.ok();
        if (v === "start") win();
      },
      down(s, px, py, t) {
        const i = [60, 96, 132].findIndex(tx => Math.abs(px - tx) < 12 && py > 22 && py < 70);
        if (i < 0) return;
        if (!s.done.length) {                         // live: probing with the clamp meter
          s.probed[i] = true; s.probeAt = i; s.read = i === s.bad ? 9.6 + Math.random() * 0.4 : 6.0 + Math.random() * 0.3; S2.tick();
        } else if (s.done.length === 1) {
          if (i === s.bad) { s.done.push("tighten"); s.hit = t; S2.clank(); } else mistake(I18N.t("That terminal is tight already."));
        } else mistake(I18N.t("That's done. Carry on with the buttons."));
      },
      key(s, k) { const i = {1: 0, 2: 1, 3: 2}[k]; if (i != null) this.down(s, [60, 96, 132][i], 40, performance.now()); },
      update(s, dt) {
        if (s.done.includes("start")) s.spin += dt * 14;
        const n = s.done.length, next = NEXT_STEP[n] || "";
        status((s.probeAt >= 0 ? t("Phase {phase}: {amps}", {phase: "UVW"[s.probeAt], amps: `<b class="${s.probeAt === s.bad ? "bad" : "ok"}">${t("{v} A", {v: I18N.dec(s.read, 1)})}</b>`}) + " · " : "") + t("Next: {step}", {step: next}));
      },
      draw(s, t) {
        x.drawImage(tex("wall"), 0, 0);
        shadow(100, 106, 66, 4, 0.4);
        box(34, 6, 124, 100, "#c9ced4"); r(35, 7, 122, 1, "#eef1f3");
        x.save(); x.beginPath(); x.rect(38, 10, 116, 92); x.clip(); x.drawImage(tex("plate"), 0, 0); x.restore();
        alpha(0.25, () => { r(38, 10, 116, 2, "#000000"); r(38, 12, 2, 90, "#000000"); });
        box(40, 26, 112, 4, "#b4bdc7"); for (let a = 44; a < 150; a += 8) r(a, 27, 4, 1, "#6f7780");
        const cols = ["#8a5a2b", "#2a2622", "#7d8794"];
        [60, 96, 132].forEach((tx, i) => {
          r(tx - 3, 0, 7, 10, "#6f7780"); r(tx - 3, 0, 1, 10, "#a2acb8");
          wireV(tx, 10, 33, cols[i]); wireV(tx, 46, 61, cols[i]);
          shadow(tx + 1, 47, 8, 2, 0.3); box(tx - 7, 32, 14, 14, "#dde1e5"); r(tx - 7, 35, 1, 8, "#b4bdc7"); r(tx + 6, 35, 1, 8, "#9aa5af");
          r(tx - 1, 31, 3, 2, "#d8884a"); r(tx - 1, 46, 3, 1, "#d8884a");
          const loose = i === s.bad && !s.done.includes("tighten"), up = loose ? 1 : 0;
          if (loose && s.probed[i]) alpha(0.45, () => oval(tx, 40, 6, 5, "#2a1608"));
          oval(tx + 0.5, 39.5 - up, 3.4, 3.4, D("#8a939c", 0.35)); oval(tx, 39 - up, 3, 3, loose ? "#b8784a" : "#a2acb8");
          r(tx - 2, 39 - up, 5, 1, "#2a2f36"); r(tx - 1, 38 - up, 1, 1, "#ffffff");
          if (s.probeAt === i && !s.done.length) {
            ring(tx, 53, 5, "#d8a020", 0, 7, 3); ring(tx, 53, 5, "#f2c14e", Math.PI, Math.PI * 1.8, 1);
            box(tx + 5, 50, 11, 17, "#f2c14e"); r(tx + 6, 52, 9, 6, "#12281a");
            for (let k = 0; k < 3; k++) r(tx + 7 + k * 3, 54, 2, 2, i === s.bad ? "#ff7a6a" : "#7fe08a");
            oval(tx + 10.5, 62, 2.5, 2.5, "#2a2f36"); r(tx + 10, 60, 1, 2, "#f2c14e");
          }
          if (s.done.length === 1 && i === s.bad && Math.floor(t / 300) % 2) ring(tx, 39, 9, "#f2c14e", 0, 7, 1);
        });
        shadow(97, 83, 46, 2, 0.3);
        box(50, 61, 34, 21, "#2c323c"); r(53, 63, 28, 4, "#dde1e5"); for (const a of [55, 79]) { bolt(a, 72, "#9aa5af"); bolt(a, 78, "#9aa5af"); }
        r(58, 70, 16, 9, "#23282f"); r(60, 72, 12, 1, "#4a525c");
        box(86, 61, 54, 21, "#2c323c");
        const tripped = !s.done.includes("reset");
        box(90, 65, 10, 8, tripped ? "#e0574b" : "#43a047"); r(91, 66, 8, 1, tripped ? "#ff9f93" : "#a7e8b0");
        oval(110, 69, 4, 4, "#1d4a9a"); oval(110, 69, 3, 3, "#3a6fd8"); r(108, 67, 2, 1, "#9fc4ff");
        oval(127, 69, 5, 5, "#dde1e5"); oval(127, 69, 4, 4, "#b4bdc7"); line(127, 69, 130, 66, "#2a2f36", 1);
        const iso = s.done.includes("isolate") && !s.done.includes("restore");
        shadow(66, 103, 10, 2, 0.35); box(56, 86, 20, 16, "#e8c35a"); r(58, 88, 16, 1, "#f6dc90");
        x.save(); x.translate(66, 94); x.rotate(iso ? 0 : -Math.PI / 2);
        box(-8, -2, 16, 5, "#e0574b"); r(-7, -1, 14, 1, "#ff9f93"); x.restore(); oval(66, 94.5, 2.5, 2.5, "#8a2a22");
        line(158, 76, 166, 76, "#2a2622", 3);
        const mx = 175, my = 56;
        shadow(mx + 2, my + 20, 16, 3, 0.4);
        box(mx - 11, my - 13, 20, 28, "#3f5f8c"); for (let a = mx - 9; a < mx + 7; a += 3) r(a, my - 11, 1, 24, "#2f4a70");
        box(mx - 8, my - 19, 12, 7, "#3f5f8c"); bolt(mx - 5, my - 16, "#9aa5af"); bolt(mx + 1, my - 16, "#9aa5af");
        oval(mx + 11, my + 1, 5, 12, "#2f4a70"); oval(mx + 11, my + 1, 3.5, 10, "#1d2a40");
        for (let k = 0; k < 4; k++) { const a = s.spin + k * Math.PI / 2; line(mx + 11, my + 1, mx + 11 + Math.cos(a) * 2.5, my + 1 + Math.sin(a) * 9, "#9aa5af", 2); }
        oval(mx + 11, my + 1, 1.5, 1.5, "#e8ecef");
        if (performance.now() - s.spark < 250) { alpha(0.35, () => oval(96, 40, 26, 16, "#fff4c0")); for (let k = 0; k < 12; k++) r(96 + (Math.random() - 0.5) * 60, 40 + (Math.random() - 0.5) * 30, 2, 2, k % 2 ? "#ffffff" : "#f2c14e"); }
      },
    },
    splice: {
      init(o) {
        const all = [["#8a5a2b", "brown"], ["#3a6fd8", "blue"], ["#26221f", "black"], ["#9aa5af", "grey"]].slice(0, o.cores);
        const ys = all.map((_, i) => 24 + i * (64 / Math.max(1, all.length - 1 || 1)) + (all.length === 1 ? 32 : 0));
        return {o, left: all.map((c, i) => ({c, y: ys[i], done: false})), right: shuffle(all.slice()).map((c, i) => ({c, y: ys[i]})),
                pick: -1, side: 0, cur: 0, zap: -9};
      },
      pair(s, li, ri, t) {
        const L = s.left[li], Rt = s.right[ri];
        if (L.c[1] === Rt.c[1]) { L.done = true; L.to = Rt.y; S2.clank(); s.pick = -1; if (s.left.every(q => q.done)) win(); }
        else { s.zap = t; s.pick = -1; mistake(I18N.t("That's {colour}: it goes with the {colour} core.", {colour: COLOUR[Rt.c[1]]})); }
      },
      down(s, px, py, t) {
        const near = list => list.findIndex(q => Math.abs(q.y - py) < 9);
        if (px < 80) { const i = near(s.left); if (i >= 0 && !s.left[i].done) { s.pick = i; s.side = 1; S2.tick(); } }
        else if (px > 112 && s.pick >= 0) { const i = near(s.right); if (i >= 0) this.pair(s, s.pick, i, t); }
      },
      key(s, k, t) {
        const list = s.side ? s.right : s.left;
        if (k === "ArrowUp") s.cur = (s.cur + list.length - 1) % list.length;
        else if (k === "ArrowDown") s.cur = (s.cur + 1) % list.length;
        else if (k === " " || k === "e" || k === "Enter") {
          if (!s.side) { if (!s.left[s.cur].done) { s.pick = s.cur; s.side = 1; S2.tick(); } }
          else { this.pair(s, s.pick, s.cur, t); s.side = 0; s.cur = Math.max(0, s.left.findIndex(q => !q.done)); }
        } else if (k === "Escape" || k === "Backspace") { s.side = 0; s.pick = -1; }
      },
      update(s) { status(t("Joined <b>{n} / {of}</b> cores of the {what} cable", {n: s.left.filter(q => q.done).length, of: s.left.length, what: s.o.what}) + (s.pick >= 0 ? " · " + t("holding the <b>{colour}</b> core", {colour: COLOUR[s.left[s.pick].c[1]]}) : "")); },
      draw(s, t) {
        x.drawImage(tex("trench"), 0, 0);
        pipeH(0, 22, 48, 16, "#9aa5af"); box(18, 46, 5, 20, "#b4bdc7");
        pipeH(W - 22, W, 48, 16, "#9aa5af"); box(W - 23, 46, 5, 20, "#b4bdc7");
        box(22, 52, 7, 8, "#26221f"); box(W - 29, 52, 7, 8, "#26221f");
        s.right.forEach(q => { core(W - 29, 56, 134, q.y, q.c[0]); r(129, q.y - 1, 5, 3, "#c87a3a"); r(129, q.y - 1, 5, 1, "#f0b070"); r(128, q.y - 1, 1, 1, "#f0b070"); r(128, q.y + 1, 1, 1, "#f0b070"); });
        s.left.forEach((q, i) => {
          core(29, 56, 58, q.y, q.c[0]);
          if (q.done) {
            core(63, q.y, 129, q.to, q.c[0]);
            const mx = 96, my = (q.y + q.to) / 2; shadow(mx + 1, my + 4, 6, 2, 0.3); box(mx - 5, my - 3, 10, 6, "#c3c9ce"); r(mx - 2, my - 3, 1, 6, "#7d8794"); r(mx + 1, my - 3, 1, 6, "#7d8794");
          } else { r(58, q.y - 1, 5, 3, "#c87a3a"); r(58, q.y - 1, 5, 1, "#f0b070"); r(63, q.y - 1, 1, 1, "#f0b070"); r(63, q.y + 1, 1, 1, "#f0b070"); }
          if (s.pick === i) { const p = 5 + Math.sin(t / 120); alpha(0.35, () => oval(60, q.y, p + 2, p + 2, "#f2c14e")); ring(60, q.y, p, "#fff4c0", 0, 7, 1); }
        });
        const list = s.side ? s.right : s.left, q = list[s.cur];
        if (q) brackets(s.side ? 125 : 54, q.y - 5, 13, 10, t);
        if (t - s.zap < 250) { alpha(0.4, () => oval(96, 56, 30, 24, "#fff4c0")); for (let k = 0; k < 14; k++) r(96 + (Math.random() - 0.5) * 50, 56 + (Math.random() - 0.5) * 50, 2, 2, k % 2 ? "#ffffff" : "#9fc4ff"); }
      },
    },
    calibrate: {
      init(o, h) {
        const m = S && S.houses[h] && S.houses[h].field.meter, live = m ? m[o.key] : 0;
        const ref = live > (o.key === "flow" ? 200 : 0.1) ? live : o.ref;
        return {o, ref, off: o.rel ? ref * o.off : o.off, trim: 0, noise: 0, hold: 0, ph: Math.random() * 6, dragY: null};
      },
      range(s) { return Math.max(Math.abs(s.off) * 2.2, s.o.tol * 12); },
      update(s, dt) {
        s.ph += dt; s.noise += ((Math.random() - 0.5) * s.o.tol * 1.6 - s.noise) * Math.min(1, dt * 4);
        const ref = s.ref * (1 + 0.004 * Math.sin(s.ph * 0.7)), plc = ref + s.off + s.trim + s.noise, ok = Math.abs(plc - ref) <= s.o.tol;
        s.hold = ok ? s.hold + dt : Math.max(0, s.hold - dt * 2);
        s.cur = [ref, plc, ok];
        if (s.hold >= 2) return win();
        status(t("{what}: reference <b>{ref}</b> · PLC reads {plc}", {what: s.o.what, ref: I18N.dec(ref, s.o.d) + s.o.unit, plc: `<b class="${ok ? "ok" : "bad"}">${I18N.dec(plc, s.o.d)}${s.o.unit}</b>`}) + (ok ? " · " + t("hold it…") : ""));
      },
      nudge(s, v) { s.trim += v * this.range(s) / 40; },
      down(s, px, py) { s.dragY = py; },
      move(s, px, py) { if (s.dragY != null) { s.trim -= (py - s.dragY) * this.range(s) / 120; s.dragY = py; } },
      up(s) { s.dragY = null; },
      key(s, k) { if (k === "ArrowUp" || k === "ArrowRight") this.nudge(s, -1); if (k === "ArrowDown" || k === "ArrowLeft") this.nudge(s, 1); },
      draw(s, t) {
        x.drawImage(tex("steel"), 0, 0);
        for (const [a, b] of [[4, 4], [W - 5, 4], [4, H - 5], [W - 5, H - 5]]) bolt(a, b, "#9aa5af");
        if (!s.cur) return;
        const [ref, plc] = s.cur, span = this.range(s), A = v => Math.PI * (1.15 + 0.7 * Math.max(0, Math.min(1, 0.5 + (v - ref) / span)));
        shadow(72, 105, 62, 3, 0.4);
        box(8, 8, 126, 96, "#14181e"); box(10, 10, 122, 92, "#2a2f36");
        x.save(); x.beginPath(); x.rect(13, 13, 116, 86); x.clip(); x.drawImage(tex("paper"), 0, 0); x.restore();
        for (const [a, b] of [[16, 16], [126, 16], [16, 96], [126, 96]]) bolt(a, b, "#8a939c");
        const cx = 71, cy = 92, B = k => Math.PI * (1.15 + 0.7 * k);
        ring(cx, cy, 44, "#9aa5af", B(0), B(1), 3); ring(cx, cy, 45, "#e8ecef", B(0), B(1), 1);
        ticks(cx, cy, 50, 56, 10, B, "#2a2f36"); ticks(cx, cy, 53, 56, 40, B, "#5d6672");
        ring(cx, cy, 51, "#43a047", A(ref - s.o.tol), A(ref + s.o.tol), 5);
        const nr = A(ref), np = A(plc);
        alpha(0.25, () => { line(cx + 2, cy + 1, cx + 2 + Math.cos(nr) * 54, cy + 1 + Math.sin(nr) * 54, "#000000", 2); line(cx + 2, cy + 1, cx + 2 + Math.cos(np) * 48, cy + 1 + Math.sin(np) * 48, "#000000", 2); });
        line(cx - Math.cos(nr) * 9, cy - Math.sin(nr) * 9, cx + Math.cos(nr) * 54, cy + Math.sin(nr) * 54, "#c9a14a", 2);
        line(cx - Math.cos(np) * 7, cy - Math.sin(np) * 7, cx + Math.cos(np) * 48, cy + Math.sin(np) * 48, "#1d232a", 2);
        oval(cx, cy, 4, 4, "#3a3f46"); oval(cx - 0.5, cy - 0.5, 2.5, 2.5, "#c3c9ce"); r(cx - 1, cy - 2, 1, 1, "#ffffff");
        alpha(0.18, () => { x.save(); x.beginPath(); x.rect(13, 13, 116, 86); x.clip(); x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(13, 60); x.lineTo(70, 13); x.lineTo(96, 13); x.lineTo(13, 84); x.fill(); x.restore(); });
        box(139, 8, 16, 96, "#0e1116"); const lit = Math.min(1, s.hold / 2) * 12;
        for (let i = 0; i < 12; i++) { const y = 96 - i * 7.4, on = i < lit; if (on) alpha(0.3, () => r(140, y - 1, 14, 7, "#7fe08a")); r(142, y, 10, 5, on ? (i > 8 ? "#a7f0b0" : "#43c050") : "#1a3020"); if (on) r(142, y, 10, 1, "#d8ffe0"); }
        const kx = 174, ky = 50, ka = s.trim / span * 6;
        shadow(176, 66, 14, 3, 0.4);
        oval(kx, ky, 15, 15, "#1d232a");
        for (let k = 0; k < 28; k++) { const a = ka + k * Math.PI * 2 / 28; line(kx + Math.cos(a) * 11, ky + Math.sin(a) * 11, kx + Math.cos(a) * 14, ky + Math.sin(a) * 14, k % 2 ? "#5d6672" : "#2a2f36", 1); }
        oval(kx, ky, 10.5, 10.5, "#7d8794"); oval(kx - 0.5, ky - 0.5, 9, 9, "#a2acb8"); alpha(0.6, () => oval(kx - 3, ky - 4, 3.5, 2.2, "#ffffff"));
        line(kx + Math.cos(ka - Math.PI / 2) * 3, ky + Math.sin(ka - Math.PI / 2) * 3, kx + Math.cos(ka - Math.PI / 2) * 9, ky + Math.sin(ka - Math.PI / 2) * 9, "#e0574b", 2);
        r(160, 80, 6, 2, "#8a939c"); r(182, 80, 6, 2, "#8a939c"); r(184, 78, 2, 6, "#8a939c");
        ring(kx, ky, 19, "#4a5a78", Math.PI * 0.85, Math.PI * 2.15, 1);
      },
    },
    mix: {
      init(o) { const lo = o.acid ? 0.55 : 0.62, hi = o.acid ? 0.61 : 0.72; return {o, lv: 0.12, lo, hi, pour: false, rate: 0, glug: 0, settle: 0, dumped: false, snd: 0}; },
      down(s) { s.pour = true; }, up(s) { s.pour = false; },
      key(s, k) { if (k === " " || k === "e" || k === "Enter") s.pour = true; },
      keyup(s, k) { if (k === " " || k === "e" || k === "Enter") s.pour = false; },
      update(s, dt) {
        if (s.pour) { s.rate = Math.min(0.24, s.rate + dt * 0.18); s.glug = 0.35; if ((s.snd -= dt) < 0) { s.snd = 0.14; S2.pour(); } }
        else if (s.glug > 0) { s.glug -= dt; s.rate *= 0.92; } else s.rate = 0;
        s.lv += s.rate * dt;
        if (s.lv > s.hi) {
          if (s.dumped) return lose(t("Too strong again. Mix it fresh and try once more."));
          s.dumped = true; s.lv = 0.3; s.rate = 0; s.pour = false; s.glug = 0; mistake(t("Too strong! You topped it up with water: try again, gently."));
        }
        const inBand = s.lv >= s.lo && !s.pour && s.glug <= 0;
        s.settle = inBand ? s.settle + dt : 0;
        if (s.settle > 1.2) return win();
        const v = {v: `<b class="${s.lv >= s.lo ? "ok" : ""}">${t("{n} %", {n: Math.round(s.lv * 100)})}</b>`, lo: Math.round(s.lo * 100), hi: Math.round(s.hi * 100)};
        status(s.o.acid ? t("Acid strength {v} · aim for {lo}–{hi} %", v) : t("Stock A strength {v} · aim for {lo}–{hi} %", v));
      },
      draw(s, t) {
        x.drawImage(tex("workshop"), 0, 0);
        const jx = 70, jy = 30, jw = 52, jh = 62, fill = jh - 4;
        shadow(97, 93, 34, 3, 0.4);
        box(jx - 9, jy + 10, 5, 30, "#a9c8d8"); r(jx - 9, jy + 10, 9, 3, "#a9c8d8"); r(jx - 9, jy + 37, 9, 3, "#a9c8d8"); r(jx - 8, jy + 13, 1, 24, "#e8f3f8");
        alpha(0.6, () => r(jx, jy, jw, jh, "#cfe6f2"));
        const col = s.o.acid ? mix("#f6efc0", "#e8a030", s.lv) : mix("#d8f0d0", "#2f7a3a", s.lv), lh = fill * Math.min(1, s.lv * 1.1), top = jy + 2 + fill - lh;
        for (let i = 0; i < lh; i++) r(jx + 2, top + i, jw - 4, 1, mix(col, D(col, 0.35), i / Math.max(1, lh)));
        if (lh > 1) { const wv = s.pour || s.glug > 0 ? Math.round(Math.sin(t / 80)) : 0; r(jx + 2, top + wv, jw - 4, 1, L(col, 0.55)); r(jx + 2, top + 1 + wv, jw - 4, 1, L(col, 0.25)); }
        if (lh > 4) for (let k = 0; k < 7; k++) {
          const ph = (t / 1400 + hash(k + 3)) % 1, bx = jx + 6 + hash(k) * (jw - 12), by = top + lh - ph * lh;
          if (by > top + 1) alpha(0.55 * (1 - ph), () => { r(bx, by, 2, 1, "#ffffff"); r(bx, by + 1, 1, 1, "#ffffff"); });
        }
        for (let k = 1; k < 10; k++) { const yy = jy + 2 + fill - fill * k / 10 * 1.1; if (yy > jy + 2) alpha(0.6, () => r(jx + jw - (k % 5 ? 6 : 10), yy, k % 5 ? 4 : 8, 1, "#4a6a7a")); }
        const yh = jy + 2 + fill - fill * s.hi * 1.1, yl = jy + 2 + fill - fill * s.lo * 1.1;
        alpha(0.22, () => r(jx - 6, yh, jw + 12, yl - yh, "#f2c14e"));
        for (const yy of [yh, yl]) { r(jx - 7, yy, 7, 1, "#f2c14e"); r(jx + jw, yy, 7, 1, "#f2c14e"); r(jx - 8, yy - 1, 1, 3, "#f2c14e"); r(jx + jw + 7, yy - 1, 1, 3, "#f2c14e"); }
        r(jx, jy, 1, jh, "#eef7fb"); r(jx + jw - 1, jy, 1, jh, "#7fa0b0"); box(jx, jy + jh - 3, jw, 3, "#bcd6e4"); box(jx - 2, jy - 2, jw + 4, 3, "#e8f3f8");
        alpha(0.5, () => { r(jx + 5, jy + 4, 2, jh - 12, "#ffffff"); r(jx + 9, jy + 6, 1, jh - 22, "#ffffff"); });
        const tip = s.pour || s.glug > 0;
        if (tip) {
          if (s.o.acid) { line(118, 30, jx + jw / 2 + 12, top, "#e8a030", 3); line(117, 30, jx + jw / 2 + 11, top, "#ffd48a", 1); }
          else for (let k = 0; k < 14; k++) { const ph = (t / 220 + k / 14) % 1; r(116 - ph * 14 + Math.sin(k * 5) * 2, 26 + ph * (top - 26), 2, 2, k % 3 ? "#e8d9a8" : "#b8a070"); }
          for (let k = 0; k < 4; k++) r(jx + jw / 2 + 6 + (Math.random() - 0.5) * 12, top - 1 - Math.random() * 3, 1, 1, "#ffffff");
        }
        x.save(); x.translate(132, 18); x.rotate(tip ? -0.9 : -0.2);
        if (s.o.acid) {
          box(-6, -12, 13, 21, "#eef0f2"); r(-5, -11, 1, 19, "#ffffff"); r(5, -11, 1, 19, "#c3c9ce"); box(-3, -18, 7, 6, "#e0574b"); r(-2, -17, 5, 1, "#ff9f93");
          r(-6, -2, 13, 7, "#f4f5f7"); x.save(); x.translate(0.5, 1.5); x.rotate(Math.PI / 4); r(-3, -3, 6, 6, "#f28c28"); r(-2, -2, 4, 4, "#fff4e0"); r(-1, -1, 2, 2, "#1d232a"); x.restore();
        } else {
          box(-11, -10, 22, 19, "#d8c590"); for (let a = -10; a < 10; a += 2) for (let b = -9; b < 8; b += 2) r(a + ((b / 2) & 1), b, 1, 1, "#b8a570");
          box(-12, -13, 24, 4, "#c8b080"); r(-2, -15, 4, 3, "#8a5a32"); oval(-3, 0, 3, 2.5, "#4f9a3a"); r(-3, -1, 1, 2, "#a7e8b0"); r(1, -1, 7, 1, "#6a5a3a"); r(1, 2, 6, 1, "#6a5a3a");
        }
        x.restore();
      },
    },
    free: {
      init(o) { return {o, p: 0, last: null, ang: 0, flash: -9, side: 0}; },
      push(s, side, t) {
        if (side === s.last) { s.p = Math.max(0, s.p - 0.04); s.flash = t; mistake(I18N.t("Same way twice: it jammed. Back and forth!")); return; }
        s.last = side; s.side = side; S2.tick();
        s.p += (s.p > 0.45 && s.p < 0.62 ? 0.028 : 0.05); s.ang += side ? 0.5 : -0.3;
        if (s.p >= 1) win();
      },
      down(s, px, py, t) { this.push(s, px >= W / 2 ? 1 : 0, t); },
      key(s, k, t) { if (k === "ArrowLeft" || k === "a") this.push(s, 0, t); if (k === "ArrowRight" || k === "d") this.push(s, 1, t); },
      update(s, dt) {
        s.p = Math.max(0, s.p - dt * 0.035);
        status(FREE_WORD[s.o.part](Math.round(s.p * 100)) + (s.p > 0.45 && s.p < 0.62 ? " · " + t("stiff bit, keep going!") : ""));
      },
      draw(s, t) {
        const part = s.o.part;
        x.drawImage(tex(part === "vent" ? "sky" : "corrugated"), 0, 0);
        const wx = 56, wy = 58, a = s.ang;
        if (part === "vent") {
          box(100, 30, 80, 5, "#9aa5af");
          const fa = -s.p * 0.9, ex = 106 + Math.cos(fa) * 40, ey = 35 + Math.sin(fa) * 40;
          line(wx, wy, ex, ey, "#5d6672", 3); line(wx, wy - 1, ex, ey - 1, "#b4bdc7", 1);
          x.save(); x.translate(106, 35); x.rotate(fa);
          shadow(32, 8, 30, 2, 0.2); box(0, -3, 66, 7, "#b4bdc7"); alpha(0.75, () => r(2, -2, 62, 5, "#d8eef8")); alpha(0.7, () => { r(10, -2, 3, 5, "#ffffff"); r(16, -2, 1, 5, "#ffffff"); });
          x.restore(); bolt(106, 35);
        } else if (part === "valve") {
          pipeH(96, W, 72, 12, "#6b7480");
          shadow(146, 92, 22, 3, 0.4);
          box(126, 62, 38, 28, "#3a5a4a"); r(128, 64, 34, 1, "#6a8a7a"); for (const b of [130, 160]) { bolt(b, 66, "#9aa5af"); bolt(b, 86, "#9aa5af"); }
          box(134, 46, 22, 17, "#3a5a4a"); box(138, 42, 14, 5, "#c9a14a");
          const sy = 16 + s.p * 20; for (let y = sy; y < 42; y++) r(142, y, 6, 1, (y | 0) % 2 ? "#c3c9ce" : "#7d8794");
          box(130, 12, 30, 4, "#3a5a4a"); r(131, 16, 3, 30, "#3a5a4a"); r(156, 16, 3, 30, "#3a5a4a");
          line(wx + 20, wy, 142, sy + 2, "#5d6672", 2);
          if (s.p < 1) for (let k = 0; k < 3; k++) { const ph = (t / 600 + k / 3) % 1; alpha(1 - s.p, () => r(146, 90 + ph * 14, 1, 2, "#7fd0ff")); }
        } else {
          const lv = 0.3 + s.p * 0.6;
          shadow(144, 102, 42, 3, 0.4);
          box(104, 40, 80, 60, "#5d6672"); r(107, 43, 74, 54, "#1d2a3a");
          const wy0 = 97 - 54 * lv; for (let y = wy0; y < 97; y++) r(107, y, 74, 1, mix("#4a9ad8", "#1f5a90", (y - wy0) / 54));
          r(107, wy0, 74, 1, "#a8dcf8"); for (let k = 0; k < 4; k++) r(110 + ((t / 40 + k * 19) % 70), wy0 + 1, 4, 1, "#d8f0ff");
          pipeH(92, 122, 30, 7, "#9aa5af"); box(118, 28, 8, 12, "#c9a14a");
          if (s.p > 0.2) { const w = 1 + Math.round(s.p * 2); r(121, 40, w, wy0 - 40, "#7fd0ff"); r(121, 40, 1, wy0 - 40, "#d8f0ff"); }
          const bx = 150, by = wy0 - 2;
          line(122, 40, bx, by, "#9aa5af", 2); line(122, 39, bx, by - 1, "#e8ecef", 1);
          shadow(bx + 1, by + 4, 6, 2, 0.25); oval(bx, by, 6, 6, "#c0392b"); oval(bx - 0.5, by - 0.5, 5, 5, "#e0574b"); r(bx - 3, by - 3, 2, 2, "#ffb0a8");
        }
        shadow(wx + 3, wy + 24, 20, 3, 0.35);
        ring(wx + 1, wy + 1, 20, "#5a3e12", 0, 7, 5); ring(wx, wy, 20, "#8a6a2a", 0, 7, 5); ring(wx, wy, 20, "#c9a14a", 0, 7, 3);
        ring(wx, wy, 21, "#f6dc90", Math.PI * 1.05, Math.PI * 1.6, 1);
        for (let k = 0; k < 3; k++) { const ca = Math.cos(a + k * 2.09), sa = Math.sin(a + k * 2.09); line(wx, wy, wx + ca * 19, wy + sa * 19, "#8a6a2a", 4); line(wx, wy - 1, wx + ca * 19, wy + sa * 19 - 1, "#e8c35a", 1); }
        oval(wx, wy, 5, 5, "#8a6a2a"); oval(wx - 0.5, wy - 0.5, 4, 4, "#c9a14a"); bolt(wx, wy, "#d7dde2");
        const hx = wx + Math.cos(a) * 20, hy = wy + Math.sin(a) * 20; shadow(hx + 1, hy + 1, 3.5, 3.5, 0.35); oval(hx, hy, 3.5, 3.5, "#3a3f46"); r(hx - 2, hy - 2, 1, 1, "#9aa5af");
        const want = s.last === 0 ? 1 : 0;
        for (const [sd, ax] of [[0, 4], [1, W - 16]]) {
          const on = want === sd || s.last == null, hot = on && Math.floor(t / 250) % 2, col = on ? (hot ? "#f2c14e" : "#c99a2e") : "#5d6672";
          if (on) alpha(0.3, () => oval(ax + 6, 56, 10, 12, "#f2c14e"));
          x.fillStyle = D(col, 0.4); x.beginPath();
          if (sd) { x.moveTo(ax + 1, 47); x.lineTo(ax + 12, 57); x.lineTo(ax + 1, 67); } else { x.moveTo(ax + 11, 47); x.lineTo(ax, 57); x.lineTo(ax + 11, 67); } x.fill();
          x.fillStyle = col; x.beginPath();
          if (sd) { x.moveTo(ax, 46); x.lineTo(ax + 11, 56); x.lineTo(ax, 66); } else { x.moveTo(ax + 11, 46); x.lineTo(ax, 56); x.lineTo(ax + 11, 66); } x.fill();
        }
        box(20, 100, 152, 9, "#1d232a"); r(22, 102, 148 * s.p, 5, "#43a047"); r(22, 102, 148 * s.p, 1, "#a7e8b0");
        alpha(0.25, () => r(22 + 148 * 0.45, 102, 148 * 0.17, 5, "#f2c14e")); r(22 + 148 * 0.45, 101, 1, 7, "#f2c14e"); r(22 + 148 * 0.62, 101, 1, 7, "#f2c14e");
        if (t - s.flash < 200) alpha(0.25, () => r(0, 0, W, H, "#e0574b"));
      },
    },
  };

  // ------------------------------------------------------------------ the frame round every game
  let run = null, raf = 0;
  function status(html) { if (run && run.live) $("mgMsg").innerHTML = html + (run.slips ? ` · <span class="bad">${t("slips {n}", {n: run.slips})}</span>` : ""); }
  function mistake(msg) { if (!run) return; run.slips++; S2.bad(); run.note = msg; run.noteT = performance.now(); }
  function btns(list, fn) {
    $("mgBtns").innerHTML = list.map(([label, v], i) => `<button class="btn ${i === 0 ? "go" : ""}" data-v="${v}">${esc(label)}</button>`).join("");
    $("mgBtns").onclick = e => { const b = e.target.closest("button"); if (b) fn(b.dataset.v); };
    foot(); fit();
  }
  function win() {
    if (!run || !run.live) return;
    run.live = false;
    const secs = (performance.now() - run.t0) / 1000, clean = !run.slips && secs <= INFO[run.kind][3];
    S2.win();
    if (run.solo) {                                  // a game of your own (fishing at the empang): the caller says what it wins
      $("mgMsg").innerHTML = `<span class="ok">${t("Done in {s} s!", {s: I18N.dec(secs, 1)})}</span> ${esc(run.solo.won || "")}`;
      run.solo.done();
      btns([[t("Done"), "done"]], close);
      return;
    }
    if (run.help) {                                  // a job for a neighbour: it counts as the day's time together
      $("mgMsg").innerHTML = `<span class="ok">${t("Done in {s} s!", {s: I18N.dec(secs, 1)})}</span> ${t("{name} is delighted.", {name: esc(npcName(run.help))})}`;
      send({cmd: "neighbour", action: "activity", who: run.help});
      btns([[t("Done"), "done"]], close);
      return;
    }
    $("mgMsg").innerHTML = `<span class="ok">${t("Fixed in {s} s!", {s: I18N.dec(secs, 1)})}</span> ${clean ? (run.practice ? t("Clean work.") : t("Clean work: +{xp} xp.", {xp: I18N.num(META.clean_fix_xp)}))
                                                                                         : run.slips ? tn("{n} slip: no bonus this time.", "{n} slips: no bonus this time.", run.slips) : t("A bit slow: no bonus this time.")}`;
    if (!run.practice) send({cmd: "repair", house: run.h, fault: run.fault, clean});
    btns([[t("Done"), "done"]], close);
  }
  function lose(msg) {
    if (!run || !run.live) return;
    run.live = false; S2.bad();
    $("mgMsg").innerHTML = `<span class="bad">${esc(msg)}</span> ${run.help || run.solo ? t("Have another go.") : t("Nothing was used up.")}`;
    const {fault, h, practice, help, solo} = run;
    btns([[t("Try again"), "again"], [t("Leave it"), "leave"]], v => v === "again" ? start(fault, h, practice, help, solo) : close());
  }
  function close() { run = null; asking = false; $("mgAsk").hidden = true; mgBox.hidden = true; cancelAnimationFrame(raf); UI.layer.pop("mg"); }
  // ✕, Escape, Android back and a tap on the dim: a practice or a game of your own just closes; a real job (a repair, a
  // neighbour's) pauses the clock and asks first
  let asking = false;
  function foot() { $("mgBtns").hidden = asking; $("mgFoot").hidden = !asking && !$("mgBtns").children.length; }
  function ask() {
    if (!run || asking) return;
    asking = true; run.paused = performance.now();
    $("mgAsk").innerHTML = `<b>${esc(t("Leave the job?"))}</b><button class="btn" data-ask="leave">${esc(t("Leave it"))}</button><button class="btn go" data-ask="stay" data-autofocus>${esc(t("Keep going"))}</button>`;
    $("mgAsk").hidden = false; foot(); fit();
    $("mgAsk").querySelector("[data-ask=stay]").focus({preventScroll: true});
  }
  function resume() {
    if (!run || !asking) return;
    const now = performance.now();
    if (run.paused) { run.t0 += now - run.paused; run.paused = 0; }
    run.last = now; asking = false; $("mgAsk").hidden = true; foot(); fit();
    mcv.focus({preventScroll: true});
  }
  function leave() {
    if (!run) return close();
    if (asking) return resume();                    // asked already: Escape / back means "keep going"
    if (run.live && !run.practice && !run.solo) return ask();
    close();
  }
  $("mgX").onclick = () => leave();
  $("mgAsk").onclick = e => { const b = e.target.closest("[data-ask]"); if (b) (b.dataset.ask === "leave" ? close() : resume()); };
  mgBox.addEventListener("click", e => {          // the dim round the window (and the empty pane round it)
    if (e.target !== mgBox && !e.target.classList.contains("mgpane")) return;
    leave();                                      // the same rule as ✕, Escape and back: only a real job asks first
  });
  function start(fault, h, practice, help, solo) {
    const [kind, o] = solo || help ? [fault, {who: help}] : KIND[fault], G = GAMES[kind];
    run = {fault, h, practice, help, solo, kind, G, s: G.init(o, h), t0: performance.now(), last: performance.now(), slips: 0, live: true, note: "", noteT: 0};
    $("mgTitle").textContent = INFO[kind][0] + (practice ? " · " + t("practice") : "") + (help ? " · " + t("with {name}", {name: npcName(help)}) : "");
    $("mgHow").textContent = INFO[kind][1];
    $("mgClock").textContent = I18N.t("{n} s", {n: INFO[kind][2]});
    mcv.setAttribute("aria-label", INFO[kind][0]);
    asking = false; $("mgAsk").hidden = true;
    $("mgBtns").innerHTML = ""; $("mgBtns").onclick = null;
    if (G.buttons) G.buttons(run.s);
    mgBox.hidden = false; closePop(); foot(); fit();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    UI.layer.push("mg", {el: mgBox, close: leave, focus: mcv});
    mcv.focus({preventScroll: true});              // into the window now (spec 6.3), and again once whatever opened it has settled
    setTimeout(() => { if (run && !mgBox.contains(document.activeElement)) mcv.focus({preventScroll: true}); }, 60);
  }
  function fit() {                              // the picture as big as fits both ways (phones in landscape are short), crisp where it can be
    if (mgBox.hidden) return;
    const win = mgBox.querySelector(".mgwin"), body = win.querySelector(".mgbody"), cs = getComputedStyle(body), n = v => parseFloat(v) || 0;
    const maxH = n(getComputedStyle(win).maxHeight) || UI.vh() - 16;
    const bw = body.clientWidth - n(cs.paddingLeft) - n(cs.paddingRight) - 6;            // 6: the canvas margin
    // every game on this screen gets the same picture: the head and a foot row are always reserved (from the tokens,
    // not from this game's words or buttons), so a repair and a neighbour's game are the same size
    const rs = getComputedStyle(document.documentElement), tap = n(rs.getPropertyValue("--tap")) || 34;
    const headH = win.querySelector(".winHead").offsetHeight, footH = tap + 18, padV = n(cs.paddingTop) + n(cs.paddingBottom);
    const fs = n(getComputedStyle($("mgHow")).fontSize) || 14, msgFs = n(getComputedStyle($("mgMsg")).fontSize) || 16;
    let boxW, boxH;
    if (UI.is("cl")) {                            // side by side: the words in a column right of the picture
      boxW = bw - Math.max(180, Math.min(320, bw * 0.38)) - (n(cs.columnGap) || 12);
      boxH = maxH - headH - footH - padV - 6;
    } else {
      const rest = Math.ceil(fs * 1.3 * 3 + 10 + msgFs * 1.3 * 2) + 3 * (n(cs.rowGap) || 6);   // three lines of how-to, the bar, two of status
      boxW = bw; boxH = maxH - headH - footH - padV - rest - 6;
    }
    let f = UI.pixelFit(W, H, boxW, boxH);
    if (!(f.w >= W)) f = {w: W, h: H};
    mcv.style.width = f.w + "px"; mcv.style.height = f.h + "px";
  }
  addEventListener("resize", fit);
  UI.on("layout", fit);
  function loop(t) {
    if (!run) return;
    const dt = Math.min(0.05, (t - run.last) / 1000); run.last = t;
    const left = INFO[run.kind][2] - (t - run.t0) / 1000;
    if (run.paused) run.last = t;                  // asked whether to leave: the clock and the game stand still
    else if (run.live) {
      run.G.update(run.s, dt, t);
      if (run.live && run.note && t - run.noteT < 1800) $("mgMsg").innerHTML += ` · <span class="bad">${esc(run.note)}</span>`;
      if (run.live && left <= 0) lose(I18N.t("Out of time."));
      $("mgTime").style.width = `${Math.max(0, left / INFO[run.kind][2]) * 100}%`;
      $("mgClock").textContent = I18N.t("{n} s", {n: Math.max(0, Math.ceil(left))});
    }
    run.G.draw(run.s, t);
    x.drawImage(tex("vignette"), 0, 0);
    raf = requestAnimationFrame(loop);
  }
  const at = e => { const b = mcv.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
  mcv.addEventListener("pointerdown", e => { if (!run || !run.live || run.paused) return; mcv.setPointerCapture(e.pointerId); const [px, py] = at(e); run.G.down && run.G.down(run.s, px, py, performance.now()); });
  mcv.addEventListener("pointermove", e => { if (run && run.live && !run.paused && run.G.move) { const [px, py] = at(e); run.G.move(run.s, px, py); } });
  const up = () => { if (run && run.live && run.G.up) run.G.up(run.s); };
  mcv.addEventListener("pointerup", up); mcv.addEventListener("pointercancel", up);
  addEventListener("keydown", e => {                // while a job is open its keys go to the game, not the farmer
    if (!run) return;
    if (e.key === "Tab") return;                    // Tab moves the focus (canvas, ✕, the buttons)
    if (e.target.closest && e.target.closest("button") && (e.key === " " || e.key === "Enter")) return;
    if (e.key === "Escape") { leave(); e.preventDefault(); e.stopImmediatePropagation(); return; }   // (ui.js usually gets it first and calls leave())
    if (run.live && !run.paused && !e.repeat && run.G.key) run.G.key(run.s, e.key.length === 1 ? e.key.toLowerCase() : e.key, performance.now());
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener("keyup", e => { if (!run) return; if (run.live && run.G.keyup) run.G.keyup(run.s, e.key.length === 1 ? e.key.toLowerCase() : e.key); }, true);   // still reaches the farmer, so his keys let go

  window.Games = {
    play: (fault, h) => KIND[fault] ? start(fault, h, false) : send({cmd: "repair", house: h, fault}),
    practice: kind => start(PRACTICE[kind], 0, true),
    kinds: Object.entries(INFO).map(([k, v]) => [k, v[0]]),
    open: () => !!run,
    // the helping games (helpgames.js) plug in here: register(kind, [title, how to play, seconds, clean seconds], game)
    register: (kind, info, game) => { INFO[kind] = info; GAMES[kind] = game; },
    help: (who, kind) => GAMES[kind] ? start(kind, 0, false, who) : send({cmd: "neighbour", action: "activity", who}),
    solo: (kind, won, done) => GAMES[kind] ? start(kind, 0, false, null, {won, done}) : done(),
    has: kind => !!GAMES[kind],
    kit: {W, H, ctx: x, r, rnd, shuffle, ring, line, L, D, alpha, oval, shadow, box, bolt, wireV, core, glass, ticks, brackets, tex, seeded, plant, S2,
          status, mistake, win, lose, slips: () => run && run.slips},
    run: () => run,                               // for the browser checks
  };
}
