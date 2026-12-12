"""Check the translations (and the source's i18n hygiene) before they ship.

    py tools/i18n_check.py                       every language, every chunk
    py tools/i18n_check.py --lang id --chunk S2  one translator file
    py tools/i18n_check.py --strict              release: missing / stale / obsolete entries are errors too
    py tools/i18n_check.py -v                    list every warning, not just the counts

Checks (design section 8):
  1 coverage      every English entry is in the language's file; % translated, stale, empty
  2 placeholders  the {name}s of tr equal en's; no new braces; the counts of % \\n ▸ × ♪ are kept
  3 markup        the sequence of <b> </b> <i> </i> <br> is identical
  4 DNT           every do-not-translate term (i18n/dnt.txt) found in en is in tr, exactly (accents too)
  5 forbidden     the two forbidden words (glossary.md) appear nowhere: error, also in the English
  6 budgets       I18N.width(tr) <= max (Thai counts 0.85 a cell); "soft" budgets warn
  7 pixel charset ctx "px": for id/ms/fil every letter after clean() is in the pixel font (FONT5 in app.js);
                  Thai goes to the fallback path (warning when one word mixes scripts)
  8 untranslated  tr == en with 3+ English words (DNT terms don't count): warning
  9 schema drift  f-strings left in raise ValueError(...) / return in *_lock and _need_why / _log(...); tr() or t()
                  with no literal text; localize() ids missing from the schema. Errors for modules no longer in
                  PENDING, warnings for those still waiting to be wrapped. Plus visible sim strings no schema path
                  and no tr() covers (warning, file:line with -v)
 10 Thai hygiene  no ASCII space between two Thai letters in a short run (a split word), no doubled tone marks
Exit status 1 when there is an error.
"""
import argparse
import ast
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))
import i18n_extract as X                                   # noqa: E402

# farmsim modules whose text is not wrapped yet (Phase B): their drift findings are warnings. A wrapping task
# removes its modules from this set when it is done, and from then on new English in them fails the check.
PENDING = set()
DNT_ALT = {"Little Dodo": ("Dodo",)}                       # glossary: one local form per language, it keeps "Dodo"
COUNTED = ("%", "\n", "▸", "×", "♪")
TAG = re.compile(r"</?(?:b|i)>|<br\s*/?>")
PH = re.compile(r"\{(\w*)\}")
THAI = re.compile(r"[฀-๿]")
THAI_MARK = re.compile(r"[ัิ-ฺ็-๎]")
TONE = re.compile(r"([่-๋])[่-๋]")


def width(s, lang):
    n = len(s) - (len(THAI_MARK.findall(s)) if THAI.search(s) else 0)
    return n * 0.85 if lang == "th" else n


def clean(s):
    s = unicodedata.normalize("NFD", s)
    s = re.sub(r"[̀-ͯ]", "", s)
    return re.sub(r"[“”\"‘’]", "'", s).replace("×", "x")      # (& stays: site/i18n.js spells it only in English)


def font5():
    src = (ROOT / "site" / "app.js").read_text(encoding="utf-8")
    m = re.search(r"const FONT5 = \{(.*?)\};", src, re.S)
    keys = set()
    for k in re.finditer(r'(?:"((?:[^"\\]|\\.)*)"|(?<![\w"])(\w))\s*:\s*"', m.group(1)):
        keys.add(k.group(1) if k.group(1) is not None else k.group(2))
    return keys


def dnt_re(terms):
    return [(t, re.compile(r"(?<![\w])" + re.escape(t) + r"(?![\w])")) for t in terms]


def forms(tr):
    return list(tr.values()) if isinstance(tr, dict) else [tr]


class Report:
    def __init__(self, verbose=False):
        self.errors, self.warnings, self.verbose = [], [], verbose

    def err(self, where, msg):
        self.errors.append(f"{where}: {msg}")

    def warn(self, where, msg):
        self.warnings.append(f"{where}: {msg}")


def check_entry(e, lang, rep, where, dnt, glyphs):
    """Checks 2-8 and 10 on one translated entry."""
    en, tr = e["en"], e.get("tr")
    for s in [en] + forms(tr or ""):
        if X.FORBIDDEN.search(s or ""):
            rep.err(where, "forbidden word")                                  # 5
    if not tr:
        return
    srcs = [en] + ([e["one"]] if e.get("one") else [])
    for f in forms(tr):
        if not isinstance(f, str):
            rep.err(where, "a translation must be text")
            continue
        if sorted(set(PH.findall(f))) != sorted(set(PH.findall(en))) or f.count("{") != f.count("}") \
                or f.count("{") != len(PH.findall(f)):
            rep.err(where, f"placeholders {sorted(set(PH.findall(f)))} != {sorted(set(PH.findall(en)))}")   # 2
        for c in COUNTED:
            if f.count(c) != en.count(c):
                rep.err(where, f"{c!r} appears {f.count(c)}x, the English has {en.count(c)}x")
        if TAG.findall(f) != TAG.findall(en):
            rep.err(where, f"markup {TAG.findall(f)} != {TAG.findall(en)}")   # 3
        for term, rx in dnt:                                                  # 4
            if any(rx.search(s) for s in srcs) and not rx.search(f):
                if not any(a in f for a in DNT_ALT.get(term, ())):
                    rep.err(where, f"keep {term!r} as it is")
        if e.get("max"):                                                      # 6
            w = width(f, lang)
            if w > e["max"]:
                (rep.warn if e.get("soft") else rep.err)(where, f"{w:g} cells, the budget is {e['max']}")
        if e.get("ctx") == "px":                                              # 7
            if lang == "th":
                if any(THAI.search(wd) and re.search(r"[A-Za-z]", wd) for wd in f.split()):
                    rep.warn(where, "a pixel word mixes Thai and Latin")
            else:
                bad = sorted({c for c in clean(PH.sub("", f)).upper() if c not in glyphs})   # {n} is filled in, not drawn
                if bad:
                    rep.err(where, f"the pixel font has no {''.join(bad)!r}")
        if f == en:                                                           # 8
            rest = en
            for term, rx in dnt:
                rest = rx.sub(" ", rest)
            if len(re.findall(r"[A-Za-z]{2,}", rest)) >= 3:
                rep.warn(where, "untranslated (same as the English)")
        if lang == "th":                                                      # 10
            for m in re.finditer(r"[฀-๿]+ [฀-๿]+", f):
                if len(m.group(0).split()) < 3 and len(f.split()) <= 3:
                    rep.warn(where, f"a space inside Thai {m.group(0)!r}: a split word?")
            if TONE.search(f):
                rep.err(where, "doubled tone mark")


def load_chunk(lang, chunk):
    p = X.I18N / lang / f"{chunk}.json"
    return json.loads(p.read_text(encoding="utf-8"))["entries"] if p.exists() else None


def check_lang(lang, chunks, rep, strict=False, en_chunks=None):
    dnt, glyphs = dnt_re(X.dnt_terms()), font5()
    stats = {}
    for c in chunks:
        en = en_chunks[c] if en_chunks is not None else (load_chunk("en", c) or [])
        mine = load_chunk(lang, c)
        bad = rep.err if strict else rep.warn
        if mine is None:
            if en:
                bad(f"{lang}/{c}", f"no file: {len(en)} strings fall back to English")
            stats[c] = (0, len(en), 0)
            continue
        have = {e["en"]: e for e in mine}
        miss = [e for e in en if e["en"] not in have]
        if miss:
            bad(f"{lang}/{c}", f"{len(miss)} entries missing (run tools/i18n_extract.py)")       # 1
        obsolete = [e for e in mine if e["en"] not in {x["en"] for x in en}]
        if obsolete:
            bad(f"{lang}/{c}", f"{len(obsolete)} entries no longer in the source")
        done = stale = 0
        for e in mine:
            where = f"{lang}/{c} {e.get('ref')}"
            if e.get("stale"):
                stale += 1
                bad(where, "stale: the English changed")
                for s in forms(e.get("tr") or ""):
                    if X.FORBIDDEN.search(s or ""):
                        rep.err(where, "forbidden word")
                continue
            if e.get("tr"):
                done += 1
            check_entry(e, lang, rep, where, dnt, glyphs)
        stats[c] = (done, len(en), stale)
    return stats


# ---------------------------------------------------------------- 9: the source
def visible(s):
    s2 = s.strip()
    return bool(s2) and bool(re.search(r"[A-Za-z]{2}", s2)) and not X.ID_LIKE.match(s2) and not re.match(r"^[a-z0-9_:.\-/!<>=#+%*]*$", s2)


def drift(rep, covered=None):
    """Check 9. covered: the English texts the schema and tr() already reach (computed when None)."""
    from farmsim.i18n_schema import SCHEMA
    if covered is None:
        covered = {e["en"] for ents in X.collect().values() for e in ents}
    problems = []
    X.sim_calls(problems)
    X.client_calls(problems)
    for f, line, why in problems:
        if "${}" in why or "both forms" in why:
            rep.err(f"{f}:{line}", why)
        elif f.startswith("farmsim/"):
            (rep.warn if Path(f).stem in PENDING else rep.err)(f"{f}:{line}", why)
    calls, uncovered = set(), {}
    for p in sorted((ROOT / "farmsim").glob("*.py")):
        mod = p.stem
        if mod in X.SIM_SKIP or mod in {"stvm", "softplc", "modbus", "tags", "plant", "plant_server", "bench", "hmi", "weather", "__main__", "__init__"}:
            continue
        tree = ast.parse(p.read_text(encoding="utf-8"))
        say = rep.warn if mod in PENDING else rep.err
        docs = {id(n.body[0].value) for n in ast.walk(tree) if isinstance(n, (ast.Module, ast.FunctionDef, ast.ClassDef, ast.AsyncFunctionDef))
                and n.body and isinstance(n.body[0], ast.Expr) and isinstance(n.body[0].value, ast.Constant)}
        inside = set()                                                        # constants already under tr()/L()
        cheats = set()
        for n in ast.walk(tree):
            if isinstance(n, ast.Call) and X.call_name(n) in ("tr", "trn", "L", "localize"):
                for a in ast.walk(n):
                    inside.add(id(a))
                if X.call_name(n) == "localize" and n.args and isinstance(n.args[0], ast.Constant):
                    tid = n.args[0].value
                    calls.add(tid)
                    if tid not in SCHEMA:
                        rep.err(f"farmsim/{p.name}:{n.lineno}", f"localize({tid!r}): no schema entry")
            if isinstance(n, ast.Assign) and any(getattr(t, "id", "") == "CHEATS" for t in n.targets):
                cheats |= {id(a) for a in ast.walk(n)}                        # cheats stay English and hidden
            if isinstance(n, ast.Raise) and n.exc is not None and isinstance(n.exc, ast.Call) and X.call_name(n.exc) == "ValueError":
                if any(isinstance(a, ast.JoinedStr) for a in n.exc.args):
                    say(f"farmsim/{p.name}:{n.lineno}", "f-string in raise ValueError: use tr()")
                for a in n.exc.args:                                          # "needs " + name: English glued around a name
                    if isinstance(a, (ast.BinOp, ast.Call)) and not (isinstance(a, ast.Call) and X.call_name(a) in ("tr", "trn", "L")):
                        wrapped = {id(c) for k in ast.walk(a) if isinstance(k, ast.Call) and X.call_name(k) in ("tr", "trn", "L") for c in ast.walk(k)}
                        glued = [c for c in ast.walk(a) if isinstance(c, ast.BinOp) and any(
                            isinstance(o, ast.Constant) and isinstance(o.value, str) and any(ch.isalpha() for ch in o.value) and id(o) not in wrapped
                            for o in (c.left, c.right))]
                        if glued:
                            say(f"farmsim/{p.name}:{n.lineno}", "English pieces glued together in raise ValueError: use tr()")
            if isinstance(n, ast.Call) and X.call_name(n) in ("_log", "log") and any(isinstance(a, ast.JoinedStr) for a in n.args):
                say(f"farmsim/{p.name}:{n.lineno}", "f-string in a log line: use tr()")
            if isinstance(n, ast.FunctionDef) and (n.name.endswith("_lock") or n.name == "_need_why"):
                for r in ast.walk(n):
                    if isinstance(r, ast.Return) and isinstance(r.value, ast.JoinedStr):
                        say(f"farmsim/{p.name}:{r.lineno}", f"f-string returned from {n.name}: use tr()")
        for n in ast.walk(tree):
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs and id(n) not in inside \
                    and id(n) not in cheats and visible(n.value) and n.value not in covered:
                uncovered.setdefault(mod, []).append(n.lineno)
    for tid in SCHEMA:
        if tid not in calls:
            rep.warn(f"schema {tid}", "no localize() line in its module: the table is extracted but never translated")
    for mod, lines in uncovered.items():
        msg = f"{len(lines)} visible strings not reached by the schema or tr()"
        if rep.verbose:
            ls = sorted(set(lines))
            msg += ": lines " + ", ".join(map(str, ls[:40])) + (" ..." if len(ls) > 40 else "")
        rep.warn(f"farmsim/{mod}.py", msg)


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):              # messages quote Thai, ▸ and ♪: a redirected Windows console is cp1252
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--lang", choices=X.LANGS, action="append")
    ap.add_argument("--chunk", choices=X.CHUNKS, action="append")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--no-source", action="store_true", help="skip check 9 (the source scan)")
    ap.add_argument("-v", "--verbose", action="store_true")
    a = ap.parse_args(argv)
    rep = Report(a.verbose)
    langs, chunks = a.lang or list(X.LANGS), a.chunk or list(X.CHUNKS)
    for c in chunks:                                                          # 5 on the source too
        for e in load_chunk("en", c) or []:
            if X.FORBIDDEN.search(e["en"]):
                rep.err(f"en/{c} {e['ref']}", "forbidden word in the English")
    for lang in langs:
        stats = check_lang(lang, chunks, rep, a.strict)
        for c, (done, total, stale) in stats.items():
            if total and (a.chunk or done or stale):
                print(f"{lang} {c:4} {done:5}/{total:<5} translated ({100 * done // max(1, total):3}%), {stale} stale")
    if not a.no_source:
        drift(rep)
    if a.verbose:
        for w in rep.warnings:
            print("warning", w)
    else:
        print(f"{len(rep.warnings)} warnings (-v lists them)")
    for e in rep.errors:
        print("ERROR", e)
    print(f"{len(rep.errors)} errors")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
