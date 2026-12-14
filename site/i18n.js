// Languages: English (the source), Bahasa Indonesia, Bahasa Melayu, Filipino, Thai. The first script on the page.
// It picks the language (saved choice, else a guess from the browser), loads that language's catalog
// (i18n/ui.<lang>.js sets UI_CAT, keyed by the English text) before every other script, and gives them
//   t("Harvest {n} times", {n})            one string, English when there is no translation
//   tn("{n} bag", "{n} bags", n, {n: num(n)})   a counted string (vars.n, when given, is what is shown)
//   I18N.num / words / width / wrap / clean    numbers and line breaking for the language
// Switching reloads the page, so the page and the sim worker both start again in the new language.
"use strict";
const I18N = (() => {
  const LANGS = [["en", "English"], ["id", "Bahasa Indonesia"], ["ms", "Bahasa Melayu"], ["fil", "Filipino"], ["th", "ไทย"]];
  const LOCALE = {en: "en", id: "id-ID", ms: "ms-MY", fil: "fil-PH", th: "th-TH"};
  const KEY = "gh1-lang";
  const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const put = v => { try { localStorage.setItem(KEY, v); } catch { /* private window */ } };
  function guess() {                     // the browser's languages, in order; anything we don't have is English
    for (const raw of navigator.languages || [navigator.language || "en"]) {
      const l = String(raw).toLowerCase();
      if (l.startsWith("id")) return "id";
      if (l.startsWith("ms")) return "ms";
      if (l.startsWith("fil") || l.startsWith("tl")) return "fil";
      // shortcut: Thai is not translated yet, so a Thai browser starts in English; restore this line when ui.th ships
      if (l.startsWith("en")) return "en";
    }
    return "en";
  }
  const saved = get(), known = saved && LOCALE[saved];
  const lang = known ? saved : guess();
  let firstRun = !known;
  const locale = LOCALE[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = "ltr";
  if (lang !== "en") document.write(`<script src="i18n/ui.${lang}.js"><\/script>`);   // blocking, same origin: UI_CAT is there before app.js

  // ---------------------------------------------------------------- strings
  const EMPTY = {};
  const cat = () => (lang === "en" ? EMPTY : self.UI_CAT || EMPTY);
  const fill = (o, v) => o.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  function t(s, v) {
    let o = cat()[s];
    if (o == null || o === "") o = s;
    else if (typeof o === "object") o = o.other || s;
    return v ? fill(o, v) : o;
  }
  const PR = new Intl.PluralRules(locale);
  function tn(one, other, n, v) {
    const e = cat()[other];
    let f;
    if (e && typeof e === "object") f = e[PR.select(n)] || e.other;
    else if (typeof e === "string" && e) f = e;
    else f = n === 1 ? one : other;
    return fill(f, v ? {n, ...v} : {n});
  }

  // ---------------------------------------------------------------- numbers: one formatter per page load
  const NF = new Intl.NumberFormat(locale);
  const num = v => NF.format(Math.round(v));
  const DEC = {};
  const dec = (v, d = 1) => {           // a fixed number of decimals: 12.5 (en), 12,5 (id, ms)
    if (lang === "en") return Number(v).toFixed(d);
    return (DEC[d] || (DEC[d] = new Intl.NumberFormat(locale, {minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false}))).format(v);
  };

  // ---------------------------------------------------------------- line breaking and widths
  const THAI_MARK = /[ัิ-ฺ็-๎]/g;
  const width = s => { s = String(s); return [...s].length - (lang === "th" || /[฀-๿]/.test(s) ? (s.match(THAI_MARK) || []).length : 0); };
  let SEG = null;
  function words(s) {                    // Latin: the words between spaces; Thai: dictionary words (the spaces stay as tokens)
    s = String(s);
    if (!/[฀-๿]/.test(s)) return s.split(" ");
    if (!SEG) SEG = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("th", {granularity: "word"}) : null;
    return SEG ? Array.from(SEG.segment(s), x => x.segment) : s.split(/(\s+)/);
  }
  function wrap(s, n) {                  // lines of at most n visible cells (one long word stays whole)
    s = String(s);
    const out = [];
    let line = "";
    if (!/[฀-๿]/.test(s)) {    // the same breaks the game always made
      for (const w of s.split(" ")) { if ((line + " " + w).trim().length > n) { out.push(line); line = w; } else line = (line + " " + w).trim(); }
    } else {
      for (const w of words(s)) {
        if (line && width(line + w) > n) { out.push(line.trim()); line = /^\s+$/.test(w) ? "" : w; } else line += w;
      }
      line = line.trim();
    }
    if (line) out.push(line);
    return out;
  }
  // the pixel font's letters: accents off, smart quotes straight, × spelled (Ñ -> N, Ö -> O); & becomes "and" in English
  // only (another language keeps the sign, drawn as a symbol, rather than an English word in its sentence)
  const AMP = lang === "en" ? "and" : "&";
  const clean = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[“”"‘’]/g, "'").replace(/&/g, AMP).replace(/×/g, "x");
  const SCRIPT_STACK = '"Noto Sans Thai", "Leelawadee UI", Thonburi, Tahoma, sans-serif';   // canvas text the pixel font can't draw
  const svgFont = lang === "th" ? `Pixelify Sans, Noto Sans Thai, Leelawadee UI, Thonburi, Tahoma, monospace` : "Pixelify Sans, monospace";

  // ---------------------------------------------------------------- static HTML: data-t (the text) and data-t-attr (attribute names)
  function apply(root) {
    if (lang === "en") return;           // the English is already on the page
    for (const el of (root || document).querySelectorAll("[data-t]")) {
      if (el.dataset.tDone) continue;
      el.dataset.tDone = "1";
      el.textContent = t(el.getAttribute("data-t") || el.textContent.trim());
    }
    for (const el of (root || document).querySelectorAll("[data-t-attr]")) {
      if (el.dataset.taDone) continue;
      el.dataset.taDone = "1";
      for (const a of el.getAttribute("data-t-attr").split(/\s+/)) if (a && el.hasAttribute(a)) el.setAttribute(a, t(el.getAttribute(a)));
    }
  }
  document.addEventListener("DOMContentLoaded", () => apply(document));   // anything added to the HTML later; the page calls apply() before app.js too

  // ---------------------------------------------------------------- the picker: first run on the boot screen, and More > LANGUAGE
  const name = c => (LANGS.find(x => x[0] === c) || LANGS[0])[1];
  const HEAD = "LANGUAGE · BAHASA · WIKA";          // always readable, whatever was picked by mistake
  const globe = () => { try { return `<img src="${icoSrc("globe")}" alt="">`; } catch { return ""; } };
  function buttons(attr) {
    return LANGS.filter(([c]) => c !== "th").map(([c, n]) => `<button class="btn${c === lang ? " on" : ""}" ${attr}="${c}" lang="${c}">${globe()} ${n}</button>`).join("");
  }
  const bootRow = () => (firstRun ? `<div id="langPick" class="langPick" role="group" aria-label="${HEAD}">${buttons("data-lang")}</div>` : "");
  const moreSection = () => `<h3>${HEAD}</h3><div class="sheet-grid langGrid">${buttons('data-act="lang" data-v')}</div>`;
  function confirmFirst() {              // the guess stands: kept quietly once the game starts
    if (!firstRun) return;
    firstRun = false; put(lang);
    const row = document.getElementById("langPick");
    if (row) row.remove();
  }
  function ask(text, yes, no) {          // a small window over everything: yes or no (the ✕, tap-out, Escape and Android back all mean no)
    return new Promise(done => {
      const d = document.createElement("div");
      d.id = "langAsk"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
      d.setAttribute("aria-labelledby", "langAskT"); d.setAttribute("aria-describedby", "langAskP");
      d.innerHTML = `<div class="win"><div class="winHead"><b class="winTitle" id="langAskT">${HEAD}</b><button class="btn icon winX" data-a="0" style="min-width:var(--tap)">✕</button></div>`
        + `<div class="winBody"><p id="langAskP"></p></div><div class="winFoot"><button class="btn go" data-a="1"></button><button class="btn" data-a="0"></button></div></div>`;
      d.querySelector(".winX").setAttribute("aria-label", t("Close"));
      d.querySelector("p").textContent = text;
      d.querySelector('.winFoot [data-a="1"]').textContent = yes;
      d.querySelector('.winFoot [data-a="0"]').textContent = no;
      const L = self.UI && UI.layer;
      let over = false;
      const end = ok => {
        if (over) return; over = true;
        d.remove(); removeEventListener("keydown", key, true);
        if (L) L.pop("langAsk");
        done(ok);
      };
      const key = e => { if (e.key === "Escape" && !L) { e.preventDefault(); e.stopImmediatePropagation(); end(false); } };   // without ui.js only
      d.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b) end(b.dataset.a === "1"); else if (e.target === d) end(false); });
      addEventListener("keydown", key, true);
      document.body.appendChild(d);
      if (L) L.push("langAsk", {el: d, close: () => end(false), focus: '.winFoot [data-a="1"]'});
      else d.querySelector('.winFoot [data-a="1"]').focus();
    });
  }
  let switching = false;
  function pick(code, confirm) {         // store the language, let the page save the farm, start again in it
    if (!LOCALE[code] || switching) return;
    if (code === lang) { confirmFirst(); return; }
    const go = () => {
      switching = true; put(code);
      const reload = () => location.reload();
      if (I18N.flush) { try { I18N.flush(reload); } catch { reload(); } } else reload();
    };
    if (!confirm) { go(); return; }
    ask(t("Switch to {lang}? The game restarts; your farm is kept.", {lang: name(code)}), t("Switch"), t("Cancel")).then(ok => ok && go());
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("#langPick [data-lang]");
    if (b) pick(b.dataset.lang, false);
  });

  return {
    lang, locale, LANGS, get firstRun() { return firstRun; }, t, tn, num, dec, words, width, wrap, clean, apply, plural: n => PR.select(n),
    name, bootRow, moreSection, pick, ask, confirmFirst, SCRIPT_STACK, svgFont, flush: null,
  };
})();
const t = I18N.t, tn = I18N.tn;
