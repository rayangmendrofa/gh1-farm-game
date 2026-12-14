// conversations: which line someone says right now, the replies you can give them, and two neighbours chatting as you walk past.
// The words are in farmsim/talkdata.py (META.talk); the farm remembers your replies and what you've overheard (S.farm.talk).
const Talk = (() => {
  const D = () => META.talk || {pools: {}, kids: {}, choices: {}, banter: {}, dislikes: {}, tiers: [0, 2, 6, 9]};
  const mem = () => S.farm.talk || {flags: [], done: [], heard: []};
  const said = {};                       // what each speaker has said today, so talking again brings something new
  function ctx(who) {
    const f = S.farm, h = Math.floor(S.clock_min / 60), ch = f.story.chains[who];
    return (k, a) => ({
      weather: () => f.today.weather === a, heat: () => !!f.today.heat, season: () => f.calendar.season === a,
      festival: () => f.today.festival === a, night: () => h >= 19 || h < 5, morning: () => h >= 5 && h < 10,
      hearts: () => (f.hearts[who] || 0) >= a, step: () => ((ch && ch.done) || 0) >= a, chapter: () => f.story.chapter >= a,
      flag: () => mem().flags.includes(a), noflag: () => !mem().flags.includes(a), ended: () => !!f.ended,
    }[k] || (() => true))();
  }
  const holds = (when, who) => { const c = ctx(who); return (when || []).every(cl => c(cl[0], cl[1])); };
  function today(key) {
    const d = S.farm.calendar.day;
    if (!said[key] || said[key].day !== d) said[key] = {day: d, set: new Set()};
    return said[key].set;
  }
  function pick(key, list) {             // a line not yet heard today if there is one, rotating with the calendar
    if (!list || !list.length) return null;
    const seen = today(key), fresh = list.filter(l => !seen.has(l)), pool = fresh.length ? fresh : list;
    const l = pool[(S.farm.calendar.doy + seen.size) % pool.length];
    seen.add(l);
    return l;
  }
  function special(key, P, who) {        // the lines that fit right now, the most particular first
    const fit = (P.lines || []).filter(([w]) => holds(w, who));
    if (!fit.length) return null;
    const top = Math.max(...fit.map(([w]) => w.length)), seen = today(key);
    const best = fit.filter(([w]) => w.length === top).map(([, t]) => t).filter(t => !seen.has(t));
    return best.length ? pick(key, best) : null;
  }
  function line(who, face) {             // null: nothing written for them yet (the page then uses its old lines)
    const kid = face && face !== who && D().kids[face];
    if (kid) return special(face, kid, who) || pick(face, kid.chat);
    const P = D().pools[who];
    if (!P) return null;
    const s = special(who, P, who);
    if (s) return s;
    const hv = S.farm.hearts[who] || 0, tiers = D().tiers, t = tiers.reduce((k, n, i) => hv >= n ? i : k, 0);
    const greet = P.greet && P.greet[t], chat = pick(who, P.chat || []);
    const g = Array.isArray(greet) ? greet[(S.farm.calendar.doy) % greet.length] : greet;
    return today(who).size > 1 || !g ? chat : `${g} ${chat || ""}`.trim();   // the greeting once a day, then just talk
  }
  function choice(who) {                 // a conversation with a reply to choose, if one is waiting for them
    const done = mem().done;
    for (const [id, c] of Object.entries(D().choices))
      if (c.who === who && !done.includes(id) && holds(c.when, who)) return {id, ...c};
    return null;
  }
  function gift(who, liked, disliked) {
    const P = D().pools[who] || {}, T = (typeof NB_TALK !== "undefined" && NB_TALK[who]) || {};
    if (disliked) return P.dislike || t("Oh. Thank you. I'll... find a use for it.");
    return liked ? (P.love || T.love || t("Oh! My favourite! Saohagölö!")) : (P.like || T.ok || t("For me? That's kind of you. Saohagölö."));
  }
  // ---------------------------------------------------------------- replies in the speech box
  const box = document.createElement("div");
  box.id = "sayChoices"; box.hidden = true;
  document.querySelector("#guide .say .row").before(box);
  const css = document.createElement("style");
  css.textContent = `#sayChoices{display:flex;flex-direction:column;gap:var(--sp-1);margin:6px 0 2px;flex:none}
    #sayChoices button{text-align:left;white-space:normal;line-height:1.25;min-height:var(--tap-sm);font-size:var(--fs-sm);justify-content:flex-start}
    html.touch #sayChoices{gap:var(--sp-2)}
    #sayChoices button::before{content:"▸ ";color:var(--gold)}
    .guide.min #sayChoices{display:none}
    .guide.asking #sayText{min-height:2.5em}
    html[data-mode=cl] .guide.asking:not(.min){width:min(560px,calc(100vw - var(--rail) - 24px - var(--sal)))}
    html[data-mode=cl] .guide.asking #sayChoices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))}`;
  document.head.append(css);
  function offer(who, face) {            // after their greeting: their question, with the replies under it
    const c = choice(who);
    if (!c || [say.cur, ...say.queue].some(n => n && n.choices && n.choices.id === c.id)) return false;   // talked to twice: asked once
    const P = Farmer.pos();
    say.queue.push({text: c.line, m: c.mood, scene: true, choices: c,
      who: {id: who, face: face || who, name: FACE_NAME[face] || npcName(who), at: {scene, x: P.x, y: P.y}}});
    $("sayNext").hidden = false;
    return true;
  }
  function show(n) {                     // nextLine calls this with each new line
    const c = n && n.choices;
    box.hidden = !c; $("guide").classList.toggle("asking", !!c);   // the question keeps two lines above the replies
    box.replaceChildren();
    if (!c) return;
    c.opts.forEach(([label], i) => {
      const b = document.createElement("button");
      b.className = "btn sm"; b.textContent = label;
      b.onclick = e => { e.stopPropagation(); answer(n, i); };
      box.append(b);
    });
    $("sayNext").hidden = true;
  }
  function answer(n, i) {
    if (n.choices && n.choices.story) return storyAnswer(n, i);
    const c = n.choices, [, farmer, reply] = c.opts[i], who = n.who;
    n.choices = null; box.hidden = true; $("guide").classList.remove("asking");
    if (mem().done.includes(c.id)) { nextLine(); return; }   // a stale copy of a question already answered
    mem().done.push(c.id);
    send({cmd: "talk", action: "choose", node: c.id, pick: i});
    const back = reply.map(([m, text]) => ({text, m, scene: true, who}));
    say.queue.unshift({text: farmer, m: "happy", scene: true, who: null}, ...back);
    nextLine();
  }
  function storyAnswer(n, i) {           // a story decision (META.story.choices): the farm settles it, the lines play here
    const c = n.choices, [, line, after] = c.opts[i];
    n.choices = null; box.hidden = true; $("guide").classList.remove("asking");
    send({cmd: "story", action: "choose", id: c.id, pick: i});
    const sp = w => w === "me" ? null : {id: w, face: w, name: FACE_NAME[w] || npcName(w)};
    const close = c.id === "ladunoe" ? META.story.choices.ladunoe.close || [] : [];
    const q = [...(line ? [line] : []), ...(after || []), ...close].map(([w, m, text]) => ({text, m, scene: true, who: sp(w)}));
    if (c.id === "sit") q.push(storyChoiceNode("ladunoe"));   // the cord comes round to you: the Ladunö itself
    say.queue.unshift(...q);
    nextLine();
  }
  const waiting = () => !!(say.cur && say.cur.choices);   // the box waits for a reply: tapping it doesn't skip
  // ---------------------------------------------------------------- two neighbours talking as you pass
  let lastTry = 0;
  function overhear(people, where, P) {  // people: [{id, x, y, shown}] in this place; P: the farmer
    const t = performance.now();
    if (t - lastTry < 700 || (say.cur && !$("guide").classList.contains("min"))) return;
    if ([say.cur, ...say.queue].some(n => n && n.choices)) return;   // a question still waits for its answer, even in a hidden box
    lastTry = t;
    const heard = mem().heard;
    for (const [id, b] of Object.entries(D().banter)) {
      if (heard.includes(id) || b.where !== where) continue;
      const [a, c] = b.who.map(w => people.find(p => p.id === w && p.shown !== false));
      if (!a || !c || Math.hypot(a.x - c.x, a.y - c.y) > 110) continue;
      if (Math.hypot(P.x - (a.x + c.x) / 2, P.y - (a.y + c.y) / 2) > 80 || !holds(b.when, b.who[0])) continue;
      heard.push(id);
      send({cmd: "talk", action: "heard", node: id});
      const at = {scene, x: P.x, y: P.y};
      say.queue = b.lines.map(([w, m, text]) => ({text, m, scene: true, who: {id: w, face: w, name: FACE_NAME[w] || npcName(w), at}}))
        .concat(say.queue.filter(n => !n.scene));
      nextLine(); $("guide").classList.remove("min"); $("sayHide").textContent = I18N.t("Hide");   // (t is the clock here)
      return;
    }
  }
  return {line, offer, show, waiting, gift, overhear, holds, choice};
})();
