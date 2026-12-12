"""Languages: the sim's catalog machinery (farmsim/i18n.py, i18n_schema.py), the translator tools (tools/i18n_*.py)
and every committed catalog (checks 2-5 and 9 of tools/i18n_check.py). English must be untouched; no test depends
on a real catalog's content, only on the 3-entry test catalog in tests/fixtures/i18n."""
import ast
import importlib
import json
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
FIX = ROOT / "tests" / "fixtures" / "i18n"
sys.path.insert(0, str(ROOT / "tools"))

import i18n_build  # noqa: E402
import i18n_check  # noqa: E402
import i18n_extract as X  # noqa: E402
from farmsim import i18n  # noqa: E402
from farmsim.i18n_schema import SCHEMA  # noqa: E402


@pytest.fixture
def as_lang():
    """Switch farmsim.i18n for one test and always put English back (other tests share the process)."""
    old = (i18n.LANG, i18n.CAT)
    yield lambda lang, cat: i18n.load(lang, cat)
    i18n.LANG, i18n.CAT = old


# ---------------------------------------------------------------- English is untouched
def test_english_is_the_identical_object():
    from farmsim import story
    assert i18n.LANG == "en"
    assert i18n.localize("story.CHAPTERS", story.CHAPTERS) is story.CHAPTERS
    obj = {"a": ("x", "y")}
    assert i18n.localize("story.CHAPTERS", obj) is obj
    assert i18n.tr("harvest {crop} first", crop="kale") == "harvest kale first"
    assert i18n.tr("100% {sure}") == "100% {sure}"                      # no vars: never formatted
    assert i18n.trn("{n} bag", "{n} bags", 1) == "1 bag" and i18n.trn("{n} bag", "{n} bags", 3) == "3 bags"


def test_translated_lookup_and_fallbacks(as_lang):
    as_lang("id", {i18n.key("harvest {crop} first"): "panen {crop} dulu", i18n.key("broken {x}"): "rusak {y}",
                   i18n.key("{n} bags"): "{n} karung"})
    assert i18n.tr("harvest {crop} first", crop="kangkung") == "panen kangkung dulu"
    assert i18n.tr("broken {x}", x=1) == "broken 1"                      # bad placeholders: the English template
    assert i18n.tr("not in the catalog") == "not in the catalog"
    assert i18n.trn("{n} bag", "{n} bags", 1) == "1 karung"
    assert i18n.key("Ama Ahmad's Farm") == i18n.key("Ama Ahmad's Farm") and len(i18n.key("x")) == 12


# ---------------------------------------------------------------- the schema
def test_path_grammar():
    assert i18n.parse("*.scene.*#2") == [("any",), ("key", "scene", False), ("any",), ("pos", 2)]
    assert i18n.parse("*.?goal_if.*") == [("any",), ("key", "goal_if", True), ("any",)]
    assert i18n.parse("*.script.*[say]#3") == [("any",), ("key", "script", False), ("any",), ("filter", "say"), ("pos", 3)]
    assert i18n.parse("") == []
    table = ({"t": "A", "s": (("me", "sad", "B"), ("say", "x", "y", "C")), "o": {"f": "D"}}, {"t": "E", "s": ()})
    seen = []
    schema = {"x.T": ["*.t", "*.s.*#2", "*.?o.*", "*.s.*[say]#3"]}
    i18n.walk("x.T", table, lambda s, ref, p, pos: seen.append(ref) or s, strict=True, schema=schema)
    assert seen == ["x.T.0.t", "x.T.1.t", "x.T.0.s.0.2", "x.T.0.s.1.2", "x.T.0.o.f", "x.T.0.s.1.3"]
    out = i18n.walk("x.T", table, lambda s, *a: s.lower(), schema={"x.T": ["*.s.*#2"]})
    assert out[0]["s"][0] == ("me", "sad", "b") and out[0]["s"][0][0] == "me"   # ids untouched, tuples rebuilt


def test_every_schema_path_resolves_strictly():
    for tid, paths in SCHEMA.items():
        module, name = tid.split(".", 1)
        obj = getattr(importlib.import_module("farmsim." + module), name)
        for p in paths:
            got = []
            i18n.walk(tid, obj, lambda s, ref, *a: got.append(ref) or s, strict=not p.startswith("?") and "?" not in p,
                      schema={tid: [p]})
            assert got, f"{tid}: {p!r} reaches no text"


def test_localize_calls_and_schema_agree():
    calls = {}
    for f in (ROOT / "farmsim").glob("*.py"):
        for n in ast.walk(ast.parse(f.read_text(encoding="utf-8"))):
            if isinstance(n, ast.Call) and X.call_name(n) == "localize" and n.args and isinstance(n.args[0], ast.Constant):
                calls[n.args[0].value] = f.stem
    for tid, mod in calls.items():
        assert tid in SCHEMA, f"localize({tid!r}) in {mod}.py has no schema entry"
        assert tid.split(".")[0] == mod, f"localize({tid!r}) belongs in {tid.split('.')[0]}.py"
    for tid in SCHEMA:
        assert tid in calls, f"{tid} is in the schema but its module never calls localize() on it"
    assert "progress.CHEATS" not in SCHEMA                                 # cheats stay English and hidden


# ---------------------------------------------------------------- end to end: catalog -> build -> sim
def test_fixture_catalog_builds(tmp_path):
    i18n_build.build(FIX, tmp_path, quiet=True)
    sim = json.loads((tmp_path / "py" / "i18n" / "id.json").read_text(encoding="utf-8"))
    assert sim == {i18n.key("Ama Ahmad's Farm"): "Kebun Ama Ahmad"}
    ui = (tmp_path / "i18n" / "ui.id.js").read_text(encoding="utf-8")
    assert ui.splitlines()[1].startswith("self.UI_CAT = ") and '"Switch": "Ganti"' in ui
    for lang in X.LANGS:                                                    # every language gets both files
        assert (tmp_path / "py" / "i18n" / f"{lang}.json").exists() and (tmp_path / "i18n" / f"ui.{lang}.js").exists()


def test_translated_farm_in_a_fresh_interpreter():
    code = f"""
import json, sys
sys.path.insert(0, {str(ROOT)!r}); sys.path.insert(0, {str(ROOT / 'tools')!r})
from pathlib import Path
from i18n_build import catalogs
import farmsim.i18n as I
I.load("id", catalogs(Path({str(FIX)!r}), "id")[0])
from farmsim.progress import Farm, meta
m = json.loads(meta())
f = Farm("07:00"); f.run(5); json.loads(f.state())
print(json.dumps([c["title"] for c in m["story"]["chapters"][:2]]))
"""
    r = subprocess.run([sys.executable, "-c", code], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    assert r.returncode == 0, r.stderr
    assert json.loads(r.stdout.strip().splitlines()[-1]) == ["Kebun Ama Ahmad", "Borrowed Water"]   # the rest falls back


def test_extractor_finds_the_infra_strings():
    ch = X.collect()
    client = {e["en"] for c in X.CLIENT for e in ch[c]}
    assert {"Switch to {lang}? The game restarts; your farm is kept.", "Switch", "Cancel", "Loading Python (Pyodide)…",
            "Starting the PLC…", "Sim error: {err}"} <= client
    s1 = {e["ref"]: e for e in ch["S1"]}
    assert s1["story.CHAPTERS.0.title"]["en"] == "Ama Ahmad's Farm"
    assert s1["story.CHAPTERS.0.scene.0.2"]["who"] == "faogoli"
    assert all(len(ents) == len({e["en"] for e in ents}) for ents in ch.values())
    assert not any(X.FORBIDDEN.search(e["en"]) for ents in ch.values() for e in ents)


def test_merge_keeps_marks_stale_and_adds():
    en = [{"en": "Same", "ref": "a", "tr": ""}, {"en": "New text", "ref": "b", "tr": ""}, {"en": "Brand new", "ref": "c", "tr": ""}]
    old = [{"en": "Same", "ref": "a", "tr": "Sama"}, {"en": "Old text", "ref": "b", "tr": "Teks lama"}]
    out = X.merge(en, old)
    assert out[0]["tr"] == "Sama" and "stale" not in out[0]
    assert out[1]["tr"] == "Teks lama" and out[1]["stale"] and out[1]["was"] == "Old text"
    assert out[2]["tr"] == ""


# ---------------------------------------------------------------- the validator
def _errors(entry, lang="id"):
    rep = i18n_check.Report()
    i18n_check.check_entry(entry, lang, rep, "t", i18n_check.dnt_re(X.dnt_terms() or ["Molaö"]), i18n_check.font5())
    return rep.errors


def test_validator_catches_the_classic_mistakes():
    assert _errors({"en": "Bring {n} eggs to Molaö", "tr": "Bawa {n} telur ke Molaö"}) == []
    assert _errors({"en": "Bring {n} eggs", "tr": "Bawa {jumlah} telur"})                 # placeholder renamed
    assert _errors({"en": "<b>Hi</b> there", "tr": "Halo <b>di sana</b> <i>x</i>"})      # markup changed
    assert _errors({"en": "Walk to Molaö", "tr": "Jalan ke Molao"})                      # DNT accent dropped
    assert _errors({"en": "Hello", "tr": "Halo " + "Ni" + "as"})                         # forbidden word (spelled apart here)
    assert _errors({"en": "MARKET", "tr": "PASAR€", "ctx": "px"})                        # not in the pixel font
    assert _errors({"en": "Farm", "tr": "Perkebunan besar", "max": 8})                   # over budget
    assert _errors({"en": "Farm", "tr": "ฟาร์ม", "max": 8}, "th") == []
    assert i18n_check.width("ที่นี่", "th") < len("ที่นี่")


def test_committed_catalogs_pass_checks_2_to_5():
    rep = i18n_check.Report()
    dnt, glyphs = i18n_check.dnt_re(X.dnt_terms()), i18n_check.font5()
    for lang in X.LANGS:
        for f in sorted((X.I18N / lang).glob("*.json")) if (X.I18N / lang).is_dir() else []:
            for e in json.loads(f.read_text(encoding="utf-8"))["entries"]:
                if e.get("stale"):
                    continue
                e = {k: v for k, v in e.items() if k not in ("max", "ctx")}       # budgets and charset: check 6, 7 (CLI)
                i18n_check.check_entry(e, lang, rep, f"{lang}/{f.stem} {e.get('ref')}", dnt, glyphs)
    assert rep.errors == []


def test_source_drift_check_9():
    rep = i18n_check.Report()
    i18n_check.drift(rep)
    assert rep.errors == []
