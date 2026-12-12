"""Troubleshooting as an investigation: assemblies, inspect methods, clues, hints and the score (DG)."""
import json
import time

import pytest

from farmsim import diagnose as dg
from farmsim.faults import FAULT_INFO
from farmsim.plant import FAULTS
from farmsim.progress import CALLOUT_FEE, SLEUTH_BONUS, Farm
from farmsim.webdemo import TICKS_PER_MIN, WEB_FAULTS, Demo, meta


def cmd(o, **m):
    return json.loads(o.command(json.dumps(m)))


def rig(fault, clock="11:00"):
    """A demo with ``fault`` hidden as a challenge (any of the 48, not only the page's 20)."""
    d = Demo(clock, seed=2)
    for z in range(4):
        d.b.setpoint(f"SP_SHOT_Z{z + 1}", 10)
    d._challenge("start", "p201_trip")
    d.b.plant.faults.clear()
    d.b.fault(fault)
    d.challenge["fault"] = fault
    d.run(200)
    if fault == "clock_frozen":
        d.run(3 * TICKS_PER_MIN)
    return d


def run_test(d, asm, read=None):
    """Give ``asm`` a test run; returns (a reading taken half way, the clue it left)."""
    while True:
        try:
            d._start_test(asm)
            break
        except ValueError:
            d.run(TICKS_PER_MIN)                      # a shot is running: wait for it
    d.run(220)
    mid = dg.reading(d, *read) if read else None
    d.run(300)
    assert d.test is None
    clue = next((c for c in d.challenge["clues"] if c["id"] == f"{asm}.test"), None) if d.challenge else None
    return mid, clue


def check(d, asm, how):
    """The reading of a check, with what it needs first (water moving, a shot on record)."""
    if how == "test":
        return run_test(d, asm)[1]
    r = dg.reading(d, asm, how)
    if r["pending"] or r["k"].endswith(".open"):         # the return valve only tells while it is shut under pressure
        if asm in dg.TESTS:
            return run_test(d, asm, (asm, how))[0]
        run_test(d, "z1")
        r = dg.reading(d, asm, how)
    return r


# ------------------------------------------------------------------ the tables
def test_dg01_every_fault_has_a_place_a_mode_and_a_proof():
    assert set(dg.DIAG) == set(FAULTS) and len(dg.DIAG) == 48
    pairs = set()
    for f, d in dg.DIAG.items():
        assert d["asm"] in dg.ASSEMBLIES, f
        assert d["mode"] in dict(dg.MODES[d["asm"]]), f
        assert (d["asm"], d["mode"]) not in pairs
        pairs.add((d["asm"], d["mode"]))
        for a, h in d["decisive"] + d["support"]:
            assert h in dg.ASSEMBLIES[a][3] and (a, h) in dg.READ, (f, a, h)
        assert len(d["why"]) == 3 and all(0 < len(x) <= 140 for x in d["why"]), f
        assert d["par"] in (1, 2)
    for a, modes in dg.MODES.items():
        assert [m[1] for m in modes] == sorted(m[1] for m in modes), f"{a}: alphabetical, so the order never hints"
    text = json.dumps([dg.ASSEMBLIES, dg.MODES, {k: v["why"] for k, v in dg.DIAG.items()}, dg.AREA_HINT])
    assert "Nias" not in text and "Niha" not in text


@pytest.mark.parametrize("clock", ["07:00", "13:00", "22:00"])
def test_dg02_a_healthy_plant_gives_no_false_clues(clock):
    d = Demo(clock, seed=1)
    for z in range(4):
        d.b.setpoint(f"SP_SHOT_Z{z + 1}", 10)
    cmd(d, cmd="hmi", name="irrigate_now")
    d.run(4 * TICKS_PER_MIN)
    bad = [(a, h, r["text"]) for (a, h) in dg.READ for r in [dg.reading(d, a, h)] if r["flag"] != dg.OK]
    assert not bad


def test_dg03_every_fault_is_provable():
    t0 = time.perf_counter()
    for f in FAULTS:
        d = rig(f)
        for a, h in dg.DIAG[f]["decisive"]:
            r = check(d, a, h)
            assert r and r["flag"] in (dg.BAD, dg.ODD) and not r["pending"], (f, a, h, r)
    assert time.perf_counter() - t0 < 240


@pytest.mark.parametrize("a,b", [("xv301_passing", "ft201_reads_high"), ("ec_reads_high", "stock_a_weak"),
                                 ("vent_stuck", "m511_overload"), ("net_stuck", "m521_overload"),
                                 ("fog_inlet_low", "p541_trip"), ("p531_trip", "pad_sump_low"),
                                 ("ph_b_drift", "ph_b_break"), ("tt501_reads_low", "tt501_break"),
                                 ("rain_wire_break", "st101_break")])
def test_dg04_confusable_pairs_are_told_apart(a, b):
    for x, y in ((a, b), (b, a)):
        d = rig(y)
        for asm, how in dg.DIAG[x]["decisive"]:
            r = check(d, asm, how)
            assert r["flag"] == dg.OK, (x, "under", y, asm, how, r["text"])


def test_dg05_the_state_never_names_the_answer():
    for f in WEB_FAULTS:
        d = Demo("11:00", seed=3)
        cmd(d, cmd="challenge", action="start")
        d.challenge["fault"] = f
        d.b.plant.faults.clear()
        d.b.fault(f)
        d.run(400)
        for a, h in dg.DIAG[f]["decisive"] + dg.DIAG[f]["support"][:1]:
            if h != "test":
                cmd(d, cmd="challenge", action="inspect", asm=a, how=h)
        s = json.loads(d.state())
        blob = json.dumps(s["challenge"])
        assert f not in blob and FAULT_INFO[f]["title"] not in blob, f
        assert s["faults"] == [] and s["result"] is None
        named = {c["asm"] for c in s["challenge"]["clues"]}
        assert {o["asm"] for o in s["challenge"]["options"] if not o["alarm"]} == named
    m = json.dumps(json.loads(meta())["diag"])
    assert "decisive" not in m and "p201_trip" not in m and "why" not in m


# ------------------------------------------------------------------ the flow in the demo
def test_dg06_inspect_dedupes_tests_run_in_man_and_come_back():
    d = rig("xv301_passing", "22:00")                  # night: no watering, the line has no pressure
    r = cmd(d, cmd="challenge", action="inspect", asm="p201", how="meter")
    assert r["ok"] and r["clue"]["flag"] == dg.OK and r["n"] == 1
    assert cmd(d, cmd="challenge", action="inspect", asm="p201", how="meter")["n"] == 1, "a re-check replaces the clue"
    assert not cmd(d, cmd="challenge", action="inspect", asm="p201", how="bucket")["ok"]
    r = cmd(d, cmd="challenge", action="inspect", asm="xv301", how="listen")
    assert r["clue"]["pending"] and r["n"] == 1, "no pressure on the line: not a check yet"
    while not cmd(d, cmd="challenge", action="test", asm="xv301")["ok"]:
        d.run(TICKS_PER_MIN)
    assert json.loads(d.state())["challenge"]["testing"] == "xv301"
    d.run(30)
    assert d.b.status["irr_flags"]["manual"], "the test runs in MAN"
    d.run(500)
    st = d.b.status
    assert not st["irr_flags"]["manual"] and d.test is None, "back in AUTO"
    clue = next(c for c in d.challenge["clues"] if c["id"] == "xv301.test")
    assert clue["flag"] == dg.BAD and "return" in clue["text"]
    d2 = rig("estop")
    _mid, clue = run_test(d2, "p201")
    assert clue["flag"] == dg.BAD and "safety circuit" in clue["text"]


def test_dg07_hints_close_answers_and_the_score():
    d = rig("ft201_reads_high")
    h1 = cmd(d, cmd="challenge", action="hint")["hint"]
    assert h1["rung"] == 1 and "water" in h1["text"]
    h2 = cmd(d, cmd="challenge", action="hint")["hint"]
    assert (h2["asm"], h2["how"]) == ("ft201", "gauge")
    h3 = cmd(d, cmd="challenge", action="hint")["hint"]
    assert h3["lend"] and d.challenge["lend"]
    assert not cmd(d, cmd="challenge", action="hint")["ok"], "rung 4 is the technician"
    r = cmd(d, cmd="challenge", action="answer", asm="ft201", mode="loop")
    assert r["close"] and d.challenge, "right part, wrong failure: one more look"
    r = cmd(d, cmd="challenge", action="answer", asm="ft201", mode="high")["result"]
    assert r["correct"] and r["score"]["close_k"] == 0.7 and r["score"]["rung_k"] == 0.75 and r["score"]["stars"] < 3
    assert r["why"][1].startswith("FT-201 counts")
    sc = dg.score("p201_trip", [{"id": "p201.meter", "asm": "p201", "how": "meter", "flag": "bad"}], 0, 0, ["p201.meter"])
    assert sc["stars"] == 3 and sc["eff"] == 1.0 and sc["decisive_hit"] and sc["ev_k"] == 1.1
    many = [{"id": f"x{i}", "asm": "cab", "how": "plc", "flag": "ok"} for i in range(4)]
    assert dg.score("p201_trip", many, 0, 0)["eff"] == 0.7 and dg.score("p201_trip", many, 0, 0)["stars"] == 1
    # a blind guess (no deciding clue) is capped: never 3 stars, never full pay
    assert dg.score("p201_trip", [], 2, 0)["k"] == 0.72 and dg.score("p201_trip", [], 0, 1)["k"] == 0.56
    assert dg.score("p201_trip", [], 0, 0)["stars"] == 2
    d = rig("vent_stuck")
    r = cmd(d, cmd="challenge", action="answer", asm="fans", mode="f602")["result"]
    assert not r["correct"], "the wrong part ends it at once"


# ------------------------------------------------------------------ the farm: tools, rewards, saves
def test_dg08_tools_bonus_callout_and_achievements():
    f = Farm("11:00", seed=5)
    f.start_trouble(0, "stock_a_weak", "problem")
    f.run(100)
    r = cmd(f, cmd="challenge", action="inspect", asm="tka", how="gauge")
    assert not r["ok"] and "hand meters" in r["error"]
    for _ in range(3):
        cmd(f, cmd="challenge", action="hint")
    r = cmd(f, cmd="challenge", action="inspect", asm="tka", how="gauge")
    assert r["ok"] and r["clue"]["flag"] == dg.BAD, "Kak Yuni lends her hand meters once"
    assert not cmd(f, cmd="challenge", action="inspect", asm="tkb", how="gauge")["ok"], "only once"
    coins = f.coins
    r = cmd(f, cmd="challenge", action="answer", asm="tka", mode="weak", evidence=["tka.gauge"])["result"]
    assert r["correct"] and r["bonus"] == round(SLEUTH_BONUS * 0.75 * 1.1)
    assert f.coins == coins + r["bonus"] + 2 * 100 and {"detective", "by_the_book"} <= set(f.ach)
    assert "sharp_eye" not in f.ach and f.repairs[0]["fault"] == "stock_a_weak"
    f.repairs.clear()
    f.houses[0].b.plant.faults.clear()
    f.start_trouble(0, "p201_trip", "problem")
    f.run(100)
    cmd(f, cmd="challenge", action="inspect", asm="p201", how="meter")
    coins = f.coins
    r = cmd(f, cmd="challenge", action="answer", asm="p201", mode="trip")["result"]
    assert r["score"]["stars"] == 3 and r["bonus"] == SLEUTH_BONUS and "sharp_eye" in f.ach
    assert f.coins == coins + SLEUTH_BONUS + 100
    f.repairs.clear()
    f.houses[0].b.plant.faults.clear()
    f.start_trouble(0, "vent_stuck", "problem")
    f.coins = 500
    assert cmd(f, cmd="challenge", action="answer", asm="vent", mode="trip")["close"]
    r = cmd(f, cmd="challenge", action="answer", asm="vent", mode="limit")["result"]
    assert not r["correct"] and f.coins == 500 - CALLOUT_FEE and f.trouble is None and not f.repairs
    f.start_trouble(0, "z3_clogged", "practice")
    xp = f.xp
    cmd(f, cmd="challenge", action="inspect", asm="z3", how="look")
    r = cmd(f, cmd="challenge", action="answer", asm="z3", mode="clog")["result"]
    assert r["xp"] == 75 and f.xp >= xp + 75 and "bonus" not in r, "practice: xp, no coins"


def test_dg09_a_running_problem_survives_a_reload():
    f = Farm("11:00", seed=6)
    f.tools.append("hand_meters")
    f.start_trouble(0, "xv301_passing", "problem")
    f.run(100)
    for a, h in (("p201", "meter"), ("cab", "plc"), ("tka", "gauge")):
        cmd(f, cmd="challenge", action="inspect", asm=a, how=h)
    cmd(f, cmd="challenge", action="hint")
    cmd(f, cmd="challenge", action="answer", asm="xv301", mode="stuck")
    g = Farm(save=json.loads(f.save()))
    ch = g.houses[0].challenge
    assert g.trouble == {"house": 0, "kind": "problem", "item": None, "title": None}
    assert ch["fault"] == "xv301_passing" and "xv301_passing" in g.houses[0].b.plant.faults
    assert [c["id"] for c in ch["clues"]] == ["p201.meter", "cab.plc", "tka.gauge"] and ch["hints"] == 1 and ch["attempts"] == 1
    assert not g.events, "a reload does not announce the problem again"
    old = json.loads(f.save())
    old.pop("trouble")
    assert Farm(save=old).trouble is None, "an old save has no running problem"
    r = cmd(g, cmd="challenge", action="answer", fault="xv301_passing")["result"]   # Kak Yuni's way still works
    assert r["correct"] and g.repairs[0]["fault"] == "xv301_passing"


def test_dg10_the_trend_costs_little():
    d = Demo("11:00", seed=1)
    d.run(TICKS_PER_MIN)
    assert d.trend_n == 1 and len(d.trend) == 30 and all(len(r) == 12 for r in d.trend)
    t0 = time.perf_counter()              # one sample a sim minute: it must cost next to nothing (not the wall clock of a busy run)
    for _ in range(200):
        d._trend_sample(d.b.plant)
    assert (time.perf_counter() - t0) / 200 < 0.002


def test_dg11_a_test_run_on_a_dead_pump_says_so():
    d = rig("p201_trip", "22:00")
    for asm in ("xv301", "z2"):
        c = run_test(d, asm)[1]
        assert c["k"] == f"dg.{asm}.test.nostart" and c["flag"] == "odd", c
    d.challenge["fault"] = "xv301_passing"
    sc = dg.score("xv301_passing", d.challenge["clues"] + [c], 0, 0)
    assert not sc["decisive_hit"] and sc["your_clues"] == []
