// Decorations for the pens, the pond, the greenhouses, the meadow and the grove: a small registry.
// The list (id, place, title, cost, line) lives in farmsim/decor.py and reaches us as META.decor / META.decor_places.
// The art is in decor_farmyard.js (coop, pig sty, barn), decor_water.js (pond, greenhouses), decor_fields.js (meadow, grove).
//
//   Decor.add(id, layer, fn, {solid})   register one decoration's drawing for one layer
//     layer "under": in the place's GelasTinta layer, after the ground and buildings, before the animals / fish / trees / greenhouse
//     layer "over":  in the same layer, after the animals and the fence (for greenhouses: after the house and its decor)
//     layer "light": in the night light pass (composite "lighter", screen already darkened); draw glows with e.glow(x, y, r, colour, alpha)
//     fn(t, x0, y0, w, h, e): t = ms clock, (x0, y0, w, h) = the place's frame in the current (plot-local) coordinates,
//       e = Decor.env() plus the place's extras: pens {pid, pen}, greenhouses {hi, house}, light layer {glow}
//     solid: [[x, y, w, h], ...] relative to (x0, y0): ground the farmer walks round (player.js asks Decor.solids())
//   Decor.draw(place, layer, t, x0, y0, w, h, extra)   called by app.js where each place is drawn
//   Decor.lights(glow, t, cx, cy)                      called by app.js in the night light pass
//   Decor.force = "all" or ["decor:..."]               preview without buying (console only, see the art brief)
"use strict";
const Decor = (() => {
  const REG = {under: [], over: [], light: []}, SOLID = {}, MEM = {};
  const placeOf = id => META && META.decor && META.decor[id] ? META.decor[id].place : null;
  const isOn = id => Decor.force === "all" || (Array.isArray(Decor.force) && Decor.force.includes(id)) || S.farm.style.decor.includes(id);
  function add(id, layer, fn, opts = {}) {
    if (!REG[layer]) throw new Error(`decor ${id}: unknown layer ${layer}`);
    REG[layer].push({id, fn});
    if (opts.solid) SOLID[id] = opts.solid;
  }
  function env() {                     // what most decorations react to
    const m = S.clock_min, w = S.weather, f = S.farm;
    return {m, night: m >= 18 * 60 + 30 || m < 6 * 60, asleep: m >= 19 * 60 || m < 5 * 60 + 30, dl: daylight(),
            rain: !!w.rain, storm: w.look === "storm", wind: w.wind || 0, wind_dir: w.wind_dir || 0, t_out: w.t_out,
            season: f.calendar.season, festival: f.today.festival || null, lampNight: f.today.festival === "lantern", frozen: FROZEN};
  }
  function draw(place, layer, t, x0, y0, w, h, extra) {
    const list = REG[layer];
    if (!list || !list.length || !S || !META || !META.decor) return;
    let e = null;
    for (const r of list) {
      if (r.bad || placeOf(r.id) !== place || !isOn(r.id)) continue;
      e = e || Object.assign(env(), extra);
      g.save();
      try { r.fn(t, x0, y0, w, h, e); }
      catch (err) { r.bad = true; console.error("decor", r.id, err); }   // one broken drawing must not stop the farm
      finally { g.restore(); g.globalAlpha = 1; }
    }
  }
  function frames(fn) {                // every place on the farm that is built: (place, world x, world y, x0, y0, w, h, extra)
    const f = S.farm;
    for (const [pid, [pl, x0, y0, w, h]] of Object.entries(PEN_RECT)) {
      if (!f.land.includes(pl) || !f.ranch[pid]) continue;
      const [ox, oy] = plotXY(pl);
      fn(pid, ox, oy, x0, y0, w, h, {pid, pen: f.ranch[pid]});
    }
    S.houses.forEach((house, hi) => {
      const a = animOf("house", hi);
      if (a && prog(a, performance.now()) < 1) return;
      const [ox, oy] = ghXY(hi);
      fn("gh", ox, oy, 0, 0, PW, PH + DY, {hi, house});
    });
  }
  function lights(glow, t, cx, cy) {
    if (!REG.light.length || !S || !META || !META.decor) return;
    frames((place, ox, oy, x0, y0, w, h, extra) => {
      if (ox - cx > VW || ox + PW + 40 - cx < 0 || oy - cy > VH || oy + PH + 40 - cy < 0) return;
      g.save(); g.translate(ox - cx, oy - cy);
      draw(place, "light", t, x0, y0, w, h, {...extra, glow});
      g.restore();
    });
  }
  function solids() {                  // world rects for player.js
    const out = [];
    if (!S || !META || !META.decor) return out;
    const ids = Object.keys(SOLID).filter(isOn);
    if (ids.length) frames((place, ox, oy, x0, y0) => {
      for (const id of ids) if (placeOf(id) === place) for (const [x, y, w, h] of SOLID[id]) out.push([ox + x0 + x, oy + y0 + y, w, h]);
    });
    return out;
  }
  const mem = key => MEM[key] || (MEM[key] = {});          // a little state that lasts between frames, e.g. mem("gh_barrel" + e.hi)
  const herd = pid => (typeof AG !== "undefined" && AG[pid]) || [];   // the animals of a pen (x, y in plot coords, dir, act)
  return {add, draw, lights, solids, env, mem, herd, force: null, ids: () => REG};
})();

// ---------------------------------------------------------------- Farm book icons (8x8, same letters as PAL0 in app.js; capitals come from ICON_PAL)
Object.assign(ICON, {
  coop_dustbath: ["....r...", "...ww...", "..wwwo..", ".SwwwwS.", "kSSSSSSk", "kkSSSSkk", ".kkkkkk.", "........"],
  coop_chime: ["nnnnnnnn", ".k.k.k.k", ".Y.k.Y.k", ".Y.Y.Y.Y", ".Y.Y.Y.Y", "...Y.Y.Y", ".....Y..", "...g...."],
  coop_ladder: ["...r....", "..wwo...", "n.ww.n..", "nnnnnn..", "n....n..", "nnnnnn..", "n....n..", "nnnnnn.."],
  coop_baskets: ["........", "...ww...", "..wwww..", "nynynyny", "ynynynyn", ".nynyny.", "..nnnn..", "........"],
  coop_vane: ["....r...", "...kk...", "k..kkk..", "kkkkkk..", ".kkkk...", "gggggggg", "...g....", "...g...."],
  sty_wallow: ["........", "....w...", "..nnnn..", ".nMMMMn.", "nMMwMMMn", "nMMMMMMn", ".nnnnnn.", "........"],
  sty_post: ["...nn...", "...nn...", "..wwww..", "...nn...", "..wwww..", "...nn...", "..llll..", "........"],
  sty_shade: ["llllll..", "lLlLllll", ".llllLl.", "..n...n.", "..n...n.", "..n...n.", "..n...n.", "........"],
  sty_radio: ["......g.", ".....g..", "rrrrrrrr", "rkkkrwwr", "rkkkrwwr", "rkkkrrrr", "rrrrrrrr", "........"],
  sty_shower: ["YYYYY...", "....Y...", "....b...", "...b.b..", "....b...", ".gggggg.", ".gbbbbg.", "..gggg.."],
  barn_hay: ["...yy...", "..yyyy..", ".yyoyyy.", ".yyyyoy.", "yyoyyyyy", "yyyyyoyy", "nnnnnnnn", "........"],
  barn_swallows: ["........", "k......k", ".k....k.", "..kwwk..", "...kk...", "...kk...", "..k..k..", "........"],
  barn_brush: ["..NNNN..", ".NNNNNN.", ".NNNNNN.", "..NNNN..", "...nn...", "...nn...", "...nn...", "..nnnn.."],
  barn_lantern: ["...gg...", "..g..g..", ".gggggg.", ".gyyyyg.", ".gyooyg.", ".gyyyyg.", ".gggggg.", "........"],
  barn_mural: ["bbbbbbbb", "bbbbbybb", "bllbbbbb", "llllbbbb", "bbbbbbbb", "bOOOObbb", "BBBBBBBB", "........"],
  pond_lotus: ["........", "...PP...", "..PwwP..", ".PwPPwP.", "..PPPP..", ".llllll.", "llllllll", "........"],
  pond_spout: ["YYYYY...", "Y...Y...", "YYYYYb..", ".....b..", ".....b..", "...bbbbb", "..bbwbbb", "...bbbb."],
  pond_bench: ["...w....", "..w..w..", ".bb.nn..", ".bb.nn..", "nnnnnnnn", "n......n", "n......n", "........"],
  pond_egret: ["....wwo.", "....w...", "...ww...", "..wwww..", ".wwwww..", "...k.k..", "bbbkbkbb", "bbbbbbbb"],
  pond_lamps: ["...y....", "..yoy...", ".nnnnn..", "bbnnnbbb", "bbbbbbbb", "bbbbbbbb", "........", "........"],
  pond_wheel: ["...n....", ".n.n.n..", "..nnn...", "nnnwnnn.", "..nnn...", ".n.n.n..", "bbbnbbbb", "bbbbbbbb"],
  gh_orchids: ["..pp....", ".pwpp...", "..pp.pp.", "...l.pwp", "..ll..pp", ".nnnn.l.", ".nnnn.l.", "..nn..ll"],
  gh_barrel: ["......g.", "......g.", ".nnnnng.", "nbbbbbn.", "nnnnnnn.", "nnnnnnn.", "nnnnnnn.", ".nnnnn.."],
  gh_cat: ["........", "o.o.....", "ooo.....", "okoo...o", "ooooooo.", ".oooooo.", ".o.o..o.", "........"],
  gh_lights: ["kkkkkkkk", ".y.y.y.y", ".o.o.o.o", "........", "kkkkkkkk", "y.y.y.y.", "o.o.o.o.", "........"],
  gh_board: ["........", "nnnnnnnn", "nNkNkNkn", "nNNNNNNn", "nkNkNkNn", "nnnnnnnn", ".n....n.", ".n....n."],
  meadow_flowers: ["........", ".y...p..", "yoy.pwp.", ".y...p..", ".l.y.l..", ".lyoyl..", "lllylll.", "........"],
  meadow_bell: ["...nn...", "...n....", "..yyy...", ".yyyyy..", ".yyyyy..", "ooooooo.", "...k....", "........"],
  meadow_kite: ["...r....", "..rrr...", ".rryrr..", "rryyyrr.", ".rryrr..", "..rrr...", "...r.y..", "....r..y"],
  meadow_mat: ["y.....w.", "...w....", ".w....y.", "........", "NnNnNnNn", "nNnNnNnN", "NnNnNnNn", "........"],
  meadow_ketapang: ["..rrll..", ".rlllrl.", "lllrllll", ".llllll.", "...nn.k.", "...nn.k.", "...nn.k.", "..nnnkkk"],
  grove_basket: ["........", "..ll....", ".oooo.o.", "oooyooyo", "nynynyny", "ynynynyn", ".nnnnnn.", "........"],
  grove_hive: ["...n..y.", "...n.k..", ".nnnnn..", "nNNNNNn.", "nNkNNNny", "nNNNNNn.", ".nnnnn.k", "........"],
  grove_hammock: ["n......n", "nk....kn", "n.k..k.n", "n.rwrr.n", "n..rr..n", "n......n", "n......n", "........"],
  grove_owl: ["..nnnn..", ".nnnnnn.", ".nwwwwn.", ".wkwwkw.", ".nwowwn.", ".nnnnnn.", "...nn...", "...nn..."],
  grove_lanterns: ["..llll..", ".llllll.", "llllllll", "..n..k..", "..n.yyy.", "..n.yoy.", "..n.yyy.", ".nnn...."],
  grove_hut: ["...nn...", "..yyyy..", ".yyyyyy.", "yyyyyyyy", ".nwwwwn.", ".n.nn.n.", ".n....n.", ".n....n."],
});
Object.assign(ICON_PAL, {coop_dustbath: {S: "#d8c090"}, coop_chime: {Y: "#c8b060"}, sty_wallow: {M: "#5b4026"}, sty_shade: {L: "#3e8a3a"},
  sty_shower: {Y: "#c8b060"}, barn_brush: {N: "#a8784a"}, barn_mural: {O: "#2a4a9a", B: "#2f6aa8"}, pond_lotus: {P: "#ff9fb0"},
  pond_spout: {Y: "#c8b060"}, gh_board: {N: "#c9a36a"}, meadow_mat: {N: "#c9a36a"}, grove_hive: {N: "#a8784a"}});
