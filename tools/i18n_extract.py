"""Collect every translatable string into the translator files.

    py tools/i18n_extract.py              write i18n/en/<chunk>.json, merge into i18n/<lang>/*.json, rebuild i18n/dnt.txt
    py tools/i18n_extract.py --dry-run    only print what each chunk would hold
    py tools/i18n_extract.py --init id    also start empty i18n/id/<chunk>.json files (tr "") for a new language

Sources:
  sim     the leaves farmsim/i18n_schema.SCHEMA names (modules imported in English), and every tr("...") /
          trn("...", "...") / L("...") call in farmsim/*.py
  client  every t("...") / tn("...", "...") call in site/*.js (plus the few v10 aliases in JS_ALIASES), and the
          data-t / data-t-attr text of site/index.html
An entry: {"en", "ref" (where), "who"/"mood" (the speaker, for tone), "max" (a length budget), "tr"}; plus "one"
(the singular of a tn/trn pair), "ctx": "px" (drawn in the pixel font), "also" (other places with the same text).
A string is listed once per side (sim, client), in the first chunk that uses it.

Merging into a language: a translation is kept while its English is unchanged; when the English at the same ref
changed, the old translation stays with "stale": true and "was" (the old English), so it is not shipped until a
translator looks again; new strings come in with tr "".
The chunk ids are fixed (CHUNKS); which chunk a string lands in follows the table below, not line numbers,
except app.js, which is split at APP_SPLIT (the neighbour-talk table, so U1 and U2 hold about half the words each).
"""
import argparse
import ast
import difflib
import importlib
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
I18N = ROOT / "i18n"
LANGS = ("id", "ms", "fil", "th")
CHUNKS = ("S1", "S2", "S3", "S4", "T1", "T2a", "T2b", "T3", "T4", "T5", "T6", "C1", "C2", "C3", "C4", "F1", "W1",
          "U1", "U2", "U3", "U4")
CLIENT = {"U1", "U2", "U3", "U4"}

# ---------------------------------------------------------------- where each string goes
STORY_S1 = {"INTRO", "INTRO_OLD", "INTRO_TOAST", "CHAPTERS", "CARD", "KEEPSAKES", "LETTERS", "LETTER_RULES", "NENEK_LETTERS",
            "FLAG_LABEL", "CHOICE_LABEL", "FUNDS", "NOTES"}               # everything else in story.py: S4
CHAINS_S2 = {"sari", "darto", "yuni", "faogoli", "yasokhi", "dodo", "zebua", "hendra", "mawar"}   # the other villagers: S3
MODULE_CHUNK = {"talk_neighbours": "T1", "talk_market": "T3", "talk_road": "T4", "talk_faith": "T5", "talk_outsiders": "T6",
                "cuts_village": "C1", "cuts_market_road": "C2", "cuts_neighbours_elders": "C3", "cuts_faith_outsiders": "C4",
                "cuts_example": "C4", "cutscenes": "C4", "faults": "F1", "diagnose": "F1"}   # anything else: W1
APP_SPLIT = "const NB_TALK = {"                                                # app.js: U1 above, U2 from here
CLIENT_FILE = {"interiors.js": "U3", "player.js": "U3"}                    # app.js: U1/U2; everything else: U4
JS_ALIASES = {"notify.js": ("L",), "diagnose.js": ("L",), "app.js": ("qtT",)}   # v10 helpers that already route to t()
SIM_SKIP = {"i18n", "i18n_schema"}
BUDGETS = ROOT / "tools" / "i18n_budgets.json"
SHORT_MAX = 9                                                               # the `short` field of crops, items, pens


def sim_chunk(module, table=None, ref=None):
    if module == "story":
        if table == "CHAINS" and ref and ref.count(".") >= 2:
            return "S2" if ref.split(".")[2] in CHAINS_S2 else "S3"
        return "S1" if table is None or table in STORY_S1 else "S4"         # tr() in story's code: S1
    if module == "talk_elders":
        return "T2a" if table == "POOLS" else "T2b"
    if module in MODULE_CHUNK:
        return MODULE_CHUNK[module]
    return "C4" if module.startswith("cuts_") else "W1"


def client_chunk(fname, line, split_line):
    if fname == "app.js":
        return "U1" if line < split_line else "U2"
    return CLIENT_FILE.get(fname, "U4")


# ---------------------------------------------------------------- sim
ID_LIKE = re.compile(r"^[a-z][a-z0-9_:!\-]*$")


def who_mood(parent, pos, ref):
    who = mood = None
    if isinstance(parent, (tuple, list)) and isinstance(pos, int) and pos >= 1:
        ids = [x for x in parent[:pos] if isinstance(x, str) and ID_LIKE.match(x) and x != "say"]
        who, mood = (ids[0] if ids else None), (ids[1] if len(ids) > 1 else None)
    if who is None and ref.startswith("story.CHAINS."):
        who = ref.split(".")[2]
    return who, mood


def schema_entries():
    """(chunk, entry) for every text leaf the schema names."""
    from farmsim import i18n
    from farmsim.i18n_schema import SCHEMA
    out = []
    for tid in SCHEMA:
        module, name = tid.split(".", 1)
        obj = getattr(importlib.import_module("farmsim." + module), name)

        def rec(s, ref, parent, pos, module=module, name=name):
            if s.strip():
                who, mood = who_mood(parent, pos, ref)
                out.append((sim_chunk(module, name, ref), {"en": s, "ref": ref, "who": who, "mood": mood}))
            return s
        start = len(out)
        i18n.walk(tid, obj, rec)
        mine, first = out[start:], {}                                        # one row (chapter, step...) together:
        for _, e in mine:                                                    # its title, page, goal, scene in order
            first.setdefault(e["ref"][len(tid) + 1:].split(".")[0], len(first))
        mine.sort(key=lambda ce: first[ce[1]["ref"][len(tid) + 1:].split(".")[0]])
        out[start:] = mine
    return out


def _top_names(tree):
    """line -> the top-level assignment name it sits in (None inside functions and classes)."""
    spans = []
    for n in tree.body:
        if isinstance(n, (ast.Assign, ast.AnnAssign)):
            t = n.targets[0] if isinstance(n, ast.Assign) else n.target
            spans.append((n.lineno, n.end_lineno, getattr(t, "id", None)))
    return spans


def call_name(node):
    f = node.func
    return f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else None


def sim_calls(problems=None):
    """(chunk, entry) for tr()/trn()/L() calls with literal text; problems gets (file, line, why) for the others."""
    out = []
    for f in sorted((ROOT / "farmsim").glob("*.py")):
        if f.stem in SIM_SKIP:
            continue
        tree = ast.parse(f.read_text(encoding="utf-8"))
        spans = _top_names(tree)
        for n in ast.walk(tree):
            if not isinstance(n, ast.Call) or call_name(n) not in ("tr", "trn", "L"):
                continue
            name = call_name(n)
            need = 2 if name == "trn" else 1
            args = n.args[:need]
            if len(args) < need or not all(isinstance(a, ast.Constant) and isinstance(a.value, str) for a in args):
                if problems is not None:
                    problems.append((f"farmsim/{f.name}", n.lineno, f"{name}() needs literal text (no f-string, no variable)"))
                continue
            table = next((nm for a, b, nm in spans if a <= n.lineno <= b), None)
            e = {"en": args[-1].value, "ref": f"farmsim/{f.name}:{n.lineno}", "who": None, "mood": None}
            if name == "trn":
                e["one"] = args[0].value
            out.append((sim_chunk(f.stem, table, None), e))
    return out


# ---------------------------------------------------------------- client
def js_string(src, i):
    """Read the JS string literal at src[i] (', " or a backtick without ${}); (text, end) or (None, i)."""
    q = src[i] if i < len(src) else ""
    if q not in "'\"`":
        return None, i
    out, j = [], i + 1
    esc = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}
    while j < len(src):
        c = src[j]
        if c == q:
            return "".join(out), j + 1
        if c == "\\":
            d = src[j + 1]
            if d == "u":
                if src[j + 2] == "{":
                    k = src.index("}", j)
                    out.append(chr(int(src[j + 3:k], 16)))
                    j = k + 1
                else:
                    out.append(chr(int(src[j + 2:j + 6], 16)))
                    j += 6
                continue
            if d == "x":
                out.append(chr(int(src[j + 2:j + 4], 16)))
                j += 4
                continue
            if d == "\n":
                j += 2
                continue
            out.append(esc.get(d, d))
            j += 2
            continue
        if q == "`" and c == "$" and src[j + 1:j + 2] == "{":
            return None, i                                              # a template with ${}: not a key
        if c == "\n" and q != "`":
            return None, i
        out.append(c)
        j += 1
    return None, i


def client_calls(problems=None):
    out = []
    for f in sorted((ROOT / "site").glob("*.js")):
        src = f.read_text(encoding="utf-8")
        names = ("t", "tn", "I18N.t", "I18N.tn") + JS_ALIASES.get(f.name, ())
        pat = re.compile(r"(?<![\w$.])(" + "|".join(re.escape(x) for x in names) + r")\s*\(\s*")
        split_line = next((k for k, ln in enumerate(src.splitlines(), 1) if ln.startswith(APP_SPLIT)), 10 ** 9)
        for m in pat.finditer(src):
            if src[:m.start()].rstrip().endswith("function"):
                continue                                                    # the helper's own definition
            line = src.count("\n", 0, m.start()) + 1
            s, end = js_string(src, m.end())
            if s is None:
                if problems is not None:
                    why = "a template with ${} cannot be a key: use {name} placeholders" if src[m.end():m.end() + 1] == "`" else "not literal text (fine for keys that come from a table)"
                    problems.append((f"site/{f.name}", line, f"{m.group(1)}(): {why}"))
                continue
            e = {"en": s, "ref": f"site/{f.name}:{line}", "who": None, "mood": None}
            if m.group(1).endswith("tn"):
                k = end
                while k < len(src) and src[k] in " \t\r\n,":
                    k += 1
                other, _ = js_string(src, k)
                if other is None:
                    if problems is not None:
                        problems.append((f"site/{f.name}", line, "tn(): both forms must be literal text"))
                    continue
                e = {"en": other, "ref": e["ref"], "who": None, "mood": None, "one": s}
            out.append((client_chunk(f.name, line, split_line), e))
    return out + html_entries()


class _HTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.found, self.stack = [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        line = self.getpos()[0]
        for name in (a.get("data-t-attr") or "").split():
            if a.get(name):
                self.found.append((a[name], line))
        if "data-t" in a:
            if a["data-t"]:
                self.found.append((a["data-t"], line))
            else:
                self.stack.append([tag, "", line])

    def handle_data(self, data):
        for s in self.stack:
            s[1] += data

    def handle_endtag(self, tag):
        if self.stack and self.stack[-1][0] == tag:
            t, text, line = self.stack.pop()
            if text.strip():
                self.found.append((text.strip(), line))


def html_entries():
    p = _HTML()
    p.feed((ROOT / "site" / "index.html").read_text(encoding="utf-8"))
    return [("U4", {"en": s, "ref": f"site/index.html:{line}", "who": None, "mood": None}) for s, line in p.found]


# ---------------------------------------------------------------- putting it together
def collect(problems=None):
    """{chunk: [entry, ...]} in CHUNKS order, each English text once per side."""
    budgets = json.loads(BUDGETS.read_text(encoding="utf-8")) if BUDGETS.exists() else {}
    raw = schema_entries() + sim_calls(problems) + client_calls(problems)
    order = {c: i for i, c in enumerate(CHUNKS)}
    raw.sort(key=lambda ce: order[ce[0]])                                    # stable: source order inside a chunk
    seen, chunks = {}, {c: [] for c in CHUNKS}
    for chunk, e in raw:
        side = "client" if chunk in CLIENT else "sim"
        k = (side, e["en"])
        if k in seen:
            first = seen[k]
            if e["ref"] != first["ref"] and e["ref"] not in first.setdefault("also", []):
                first["also"].append(e["ref"])
            continue
        b = budgets.get(e["en"], {})
        ent = {"en": e["en"], "ref": e["ref"], "who": e["who"], "mood": e["mood"],
               "max": b.get("max", SHORT_MAX if e["ref"].endswith(".short") else None)}
        for f in ("one",):
            if f in e:
                ent[f] = e[f]
        for f in ("ctx", "soft"):
            if f in b:
                ent[f] = b[f]
        ent["tr"] = ""
        seen[k] = ent
        chunks[chunk].append(ent)
    for ents in chunks.values():
        for ent in ents:
            if not ent.get("also"):
                ent.pop("also", None)
    return chunks


def source_rev():
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    except OSError:
        return ""


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


KEEP = ("tr", "stale", "was", "note")


def merge(en_entries, old_entries):
    """The language's entries for one chunk, from the English ones and what the translator had."""
    return merge_all({"_": en_entries}, {"_": old_entries})[0]["_"]


def _home(ref):
    """Where a string lives, without the parts that shift: 'farmsim/x.py:120' -> 'farmsim/x.py', 'a.scene.4.2' -> 'a.scene.#.#'."""
    ref = str(ref or "")
    if ":" in ref:
        return ref.split(":")[0]
    return ".".join("#" if x.isdigit() else x for x in ref.split("."))


def merge_all(chunks, olds):
    """Every chunk of one language at once, so a string that moved to another chunk keeps its translation.
    chunks: {chunk: English entries}; olds: {chunk: the file's entries + its 'retired' ones}.
    1. the same English anywhere in the language: kept as it was;
    2. else an unclaimed old translation at the same ref, or at the same place in the same file/table with
       close English (line numbers shift): kept, marked stale, with what it was;
    3. translations nothing claims are kept in the chunk's 'retired' list (never silently lost).
    Returns ({chunk: entries}, {chunk: retired})."""
    pool = [(c, o) for c, ents in olds.items() for o in ents]
    by_en = {}
    for c, o in pool:
        if o.get("en") not in by_en or (o.get("tr") and not by_en[o["en"]][1].get("tr")):
            by_en[o.get("en")] = (c, o)
    claimed, out, todo = set(), {}, []
    for c, ents in chunks.items():
        out[c] = []
        for e in ents:
            n = dict(e)
            hit = by_en.get(e["en"])
            if hit is not None:
                claimed.add(id(hit[1]))
                for k in KEEP:
                    if k in hit[1]:
                        n[k] = hit[1][k]
            else:
                todo.append(n)
            out[c].append(n)
    free = [o for _c, o in pool if id(o) not in claimed and o.get("tr")]
    for n in todo:
        best, score = None, 0.0
        for o in free:
            if id(o) in claimed:
                continue
            same_ref, same_home = o.get("ref") == n["ref"], _home(o.get("ref")) == _home(n["ref"])
            if not (same_ref or same_home):
                continue
            r = difflib.SequenceMatcher(None, o["en"], n["en"]).ratio()
            if same_ref:
                r += 1.0                                   # the same place: wins over a look-alike elsewhere
            elif r < 0.6:
                continue
            if r > score:
                best, score = o, r
        if best is not None:
            claimed.add(id(best))
            n["tr"], n["stale"], n["was"] = best["tr"], True, best.get("was") if best.get("stale") and best.get("was") else best["en"]
            if "note" in best:
                n["note"] = best["note"]
    retired = {c: [] for c in chunks}
    for c, o in pool:
        if id(o) not in claimed and o.get("tr") and c in retired:
            retired[c].append({k: o[k] for k in ("en", "ref", "tr", "note") if k in o})
    return out, retired


# ---------------------------------------------------------------- the do-not-translate list
SEED_DNT = """Pak Bu Kak Koh Ci Bang Ama Ina Nenek Kakek Papa Mama Akong Pendeta dr. Kapten Si
Pak Imam|Bu Guru|Pak Gubernur|Si Gajah|Si Biru|Si Tua|Little Dodo|Ci Ling|Jeremi Gulö|Budi Santoso
Sari Darto Yuni Faogöli Yasokhi Rozi Lina Dodo Zebua Ita Marta Yoel Hendra Cindy Mawar Halawa Ndruru Lase Zalukhu Ernita
Rina Aminah Ahmad Mendrofa Nando Debora Halimah Rahmah Lusi Kevin Sara Yos Alidar Daniel Wiryo Nur
Hulayo|Hulayo Utara|Molaö|Talewu|Fanuwö|Gawalo|Toyawa|Tanjung Faya|Sungai Maö|Pasar Molaö|Gereja Molaö|Masjid Talewu
SD Molaö|Puskesmas Molaö|Balai Desa|Toko Hendra|Samudera Hindia|Jakarta|Medan|Klaten|Batam|Pekanbaru|Sabah
Hari Sowaya|Hari Ulayang|Hari Sowuli|Pekan Talewu|Malam Sinaru|Olayo|Sotali|Löwatö|Ya'ahowu|Hadia duria|Saohagölö
Kawöla|Ladunö|Odulö|Böi|Mofanö|Assalamualaikum|Alhamdulillah|Natal|Bos|Haiya
PLC HMI ST RESET START STOP AUTO MAN E-stop GH-1 GH-2 GH-3 T-101 P-201 XV-201 LT-201 LSL-201 TT-501 FT-201 F-602 ST-101
BAKSO AMBIL PANCING BUNGA HULAYO MOLAO TALEWU FANUWO TOYAWA"""
ENGLISH_CAPS = set("""I I'm I'll I've I'd OK Okay Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March
April May June July August September October November December God Grandpa Grandma English Christmas Easter Mr Mrs Ms""".split())
FORBIDDEN = re.compile(r"\bNias\b|Li\s+Niha", re.I)


def seed_terms():
    terms = []
    for line in SEED_DNT.splitlines():
        terms += line.split("|") if "|" in line else line.split()
    return [x.strip() for x in terms if x.strip()]


def read_dnt(path=None):
    """(manual terms, removed terms, auto terms) from i18n/dnt.txt."""
    path = path or I18N / "dnt.txt"
    manual, removed, auto, sec = [], set(), [], None
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.startswith("## "):
                sec = "auto" if "auto" in line else "manual"
                continue
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("-"):
                removed.add(line[1:].strip())
            elif sec == "auto":
                auto.append(line)
            else:
                manual.append(line)
    return manual, removed, auto


def dnt_terms(path=None):
    manual, removed, auto = read_dnt(path)
    return sorted({x for x in manual + auto if x not in removed}, key=lambda s: (-len(s), s))


def build_dnt(chunks):
    """Capitalised words of the source that never appear in lower case and are not English: likely names."""
    texts = [e["en"] for ents in chunks.values() for e in ents]
    lower, caps = set(), {}
    for s in texts:
        for m in re.finditer(r"[^\W\d_][\w'’\-]*", s):
            w = re.sub(r"['’]s$", "", m.group(0)).rstrip("'’-")                # Sari's -> Sari
            if not w:
                continue
            if w[0].islower():
                lower.add(w.lower())
            elif not (len(w) > 1 and w.isupper()):                         # headings and panel words: not names
                before = s[:m.start()].rstrip()
                mid = bool(before) and before[-1] not in ".!?:\"“‘'(—–-…▸"   # not just the start of a sentence
                caps[w] = caps.get(w, False) or mid
    auto = sorted(w for w, mid in caps.items() if mid and w.lower() not in lower and w not in ENGLISH_CAPS and w[:-1] not in ENGLISH_CAPS)
    manual, removed, _ = read_dnt()
    first = not (I18N / "dnt.txt").exists()
    if first:
        manual = seed_terms()
    auto = [w for w in auto if w not in set(manual) and w not in removed]
    head = ["# Do not translate: names, honorifics, places, festivals, island words, PLC and panel words (glossary.md, DNT).",
            "# tools/i18n_check.py: a term found in an English entry must appear, exactly, in its translation.",
            "# Never add the two forbidden words (see glossary.md). '## manual' is kept on every run; a line '-Term' there",
            "# removes an auto term for good. '## auto' is rebuilt by tools/i18n_extract.py: review it once by hand.", ""]
    body = ["## manual"] + manual + [f"-{x}" for x in sorted(removed)] + ["", "## auto"] + auto
    bad = [x for x in body if FORBIDDEN.search(x)]
    body = [x for x in body if x not in bad]
    dump_text(I18N / "dnt.txt", "\n".join(head + body) + "\n")


def dump_text(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--init", action="append", default=[], choices=LANGS, help="start empty files for this language")
    a = ap.parse_args(argv)
    problems = []
    chunks = collect(problems)
    for c in CHUNKS:
        n, w = len(chunks[c]), sum(len(re.findall(r"[^\W\d_]+", e["en"])) for e in chunks[c])
        print(f"{c:4} {n:5} strings {w:6} words")
    for f, line, why in problems:
        print(f"  note {f}:{line}: {why}")
    if a.dry_run:
        return 0
    rev = source_rev()
    for c in CHUNKS:
        dump(I18N / "en" / f"{c}.json", {"_meta": {"chunk": c, "lang": "en", "source_rev": rev}, "entries": chunks[c]})
    for lang in LANGS:
        files = {c: I18N / lang / f"{c}.json" for c in CHUNKS}
        if not any(p.exists() for p in files.values()) and lang not in a.init:
            continue
        olds = {}
        for c, p in files.items():
            d = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
            olds[c] = d.get("entries", []) + d.get("retired", [])
        new, retired = merge_all(chunks, olds)
        for c, p in files.items():
            if not p.exists() and lang not in a.init:
                continue
            doc = {"_meta": {"chunk": c, "lang": lang, "source_rev": rev}, "entries": new[c]}
            if retired[c]:
                doc["retired"] = retired[c]                    # translations no English needs now: kept, for a string that comes back
            dump(p, doc)
            stale = sum(1 for e in new[c] if e.get("stale"))
            if stale or retired[c]:
                print(f"  {lang}/{c}: {stale} stale, {len(retired[c])} retired")
    build_dnt(chunks)
    print(f"wrote i18n/en/*.json ({sum(len(v) for v in chunks.values())} strings) and i18n/dnt.txt")
    return 0


if __name__ == "__main__":
    sys.exit(main())
