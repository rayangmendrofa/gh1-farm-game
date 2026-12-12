"""The plot between the notebook's pages: beats, margin notes, the storm, the choices, funds, letters, Pak Budi away,
Nenek's visits and saves from before the plot (STY, continued from test_story.py)."""
import json

from farmsim.progress import FRIEND_PTS, LEVELS, NB, SEASON_DAYS, Farm
from farmsim.projects import PROJECTS
from farmsim.story import CHAINS, CHAPTERS, DECLINE
from farmsim.story import CHOICES as STORY_CHOICES
from farmsim.vehicles import WEEK_DAYS


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def friends(f, who, hearts):
    f.friends[who] = hearts * FRIEND_PTS


def notebook(chapter=0, clock="09:00"):
    f = Farm(clock, seed=1)
    cmd(f, cmd="story", action="begin")
    f.chapter = chapter
    return f


def at(f, h):
    """Set the farm's clock to absolute hour h, as the plot sees it."""
    f._day, f._hour = divmod(h, 24)


def walk(f, h):
    """The plot's clock catches up to absolute hour h, one hour at a time."""
    at(f, h)
    f._story_tick()


def played(f, kind="beat"):
    return [e["id"] for e in f.events if e["type"] == kind]


def test_sty07_beats_come_in_order_one_an_hour():
    f = notebook(chapter=3)
    d = f._day + 1
    f.plot["opened"] = f.plot["clock"] = d * 24 + 14                  # the land page done at 14:00
    f.events.clear()
    walk(f, d * 24 + 18)
    assert played(f) == []
    walk(f, d * 24 + 19)
    assert played(f) == ["ch3_papa_call"] and f.events[-1]["phone"] and f.events[-1]["lines"][0][0] == "ahmad"
    walk(f, (d + 1) * 24 + 7)
    assert played(f) == ["ch3_papa_call", "ch3_zalukhu_pipe"], "the pegs wait: one beat an hour"
    walk(f, (d + 2) * 24 + 7)
    assert played(f)[-1] == "ch4_pegs"
    for w in ("sari", "darto", "yuni"):
        friends(f, w, 5)
    walk(f, (d + 4) * 24 + 9)                                         # two days at once: still one beat a slot
    assert played(f).count("ch4_nenek_arrives") == 1 and f.chapter == 3, "the Sowuli page is handed over, not turned"


def test_sty07b_a_beat_the_next_page_waits_for_is_late_never_lost():
    f = notebook(chapter=2)                                           # the water page went by before Pak Budi's 07:00
    d = f._day + 1
    f.plot["opened"] = f.plot["clock"] = d * 24 + 1
    f.land += ["coop", "pond"]
    friends(f, "zebua", 3)
    f.xp = LEVELS[4]
    walk(f, d * 24 + 6)
    assert f.chapter == 2 and "ch1_budi_gate" not in f.plot["beats"]
    walk(f, d * 24 + 7)
    assert "ch1_budi_gate" in played(f) and f.chapter == 2, "never on the day it opened"
    walk(f, (d + 1) * 24 + 1)
    assert f.chapter == 3


def test_sty08_a_skipped_night_walks_every_hour():
    f = Farm("18:30", seed=1)
    cmd(f, cmd="story", action="begin")
    seen, beats = [], f._beats
    f._beats = lambda h: (seen.append(h), beats(h))[1]
    for h in f.houses:
        h.b.plant.set_clock("19:00")
    f.run(1)
    cmd(f, cmd="skip_night")
    f.run(1)                                                          # 05:50 the next morning
    assert {h % 24 for h in seen} >= {20, 21, 22, 23, 0, 1, 2, 3, 4, 5} and 6 not in {h % 24 for h in seen}
    for h in f.houses:
        h.b.plant.set_clock("06:00")
    f.run(1)
    assert seen[-1] % 24 == 6 and seen == list(range(seen[0], seen[-1] + 1)), "each hour once, in order"


def storm_ready(f):
    f.upgrades += ["robot", "cool"]
    f.houses = [f.houses[0]] * 3                                     # three greenhouses, as the gate counts them
    f.open_beds = [2, 2, 2]
    f.xp, f.projects = LEVELS[7], {p: 2 for p in PROJECTS}
    f.plot["beats"] += ["ch5_papa_call", "ch5_budi_clock"]


def test_sty09_the_storm_the_kentongan_and_dawn():
    f = notebook(chapter=4)
    d = f._day + 1
    f.plot["opened"] = f.plot["clock"] = (d - 1) * 24 + 8
    storm_ready(f)
    at(f, d * 24 + 8)
    assert "storm" in cmd(f, cmd="story", action="chapter")["error"]
    walk(f, d * 24 + 9)
    assert f.plot["storm_day"] == d + 1 and f.forecast[0]["weather"] == "storm"
    g = Farm(save=json.loads(f.save()))                               # a reload the night before keeps the storm
    assert g._day == d and g.plot["storm_day"] == d + 1 and g.forecast[0]["weather"] == "storm"
    f.events.clear()
    walk(f, (d + 1) * 24)
    assert played(f) == ["ch5_storm_night"] and f.plot["choice"] == "kentongan" and f.events[-1]["night"]
    assert f.chapter == 4
    at(f, (d + 1) * 24 + 1)
    assert not cmd(f, cmd="story", action="choose", id="deposit", pick=0)["ok"]
    r = cmd(f, cmd="story", action="choose", id="kentongan", pick=0)
    assert r["ok"] and r["next"] is None and {"kentongan", "receipt"} <= set(f.talk["flags"]) and f.plot["choice"] is None
    assert f.chapter == 4, "the page waits for dawn"
    walk(f, (d + 1) * 24 + 5)
    assert f.chapter == 4
    walk(f, (d + 1) * 24 + 6)
    assert f.chapter == 5 and "mn_receipt" in played(f, "note") and f.plot["opened"] == (d + 1) * 24 + 6


def test_sty09b_a_kentongan_rung_after_dawn_turns_the_page_at_once():
    f = notebook(chapter=4)
    d = f._day + 1
    f.plot["opened"] = f.plot["clock"] = (d - 1) * 24 + 8
    storm_ready(f)
    f.plot.update(storm_day=d, choice="kentongan")
    at(f, d * 24 + 8)
    f.plot["clock"] = f._abs()
    assert cmd(f, cmd="story", action="choose", id="kentongan", pick=0)["ok"] and f.chapter == 5


def test_sty10_the_deposit_molao_helps_and_the_door_remembers():
    f = notebook(chapter=5)
    f.coins = 200000
    names = ["sari", "darto", "yuni", "faogoli", "dodo", "zebua", "mawar"]
    for i, w in enumerate(names):
        friends(f, w, 4 + i % 3)
    f.plot["choice"] = "deposit"
    st = json.loads(f.state())["farm"]["story"]
    assert st["fund_cost"]["tanda_jadi"] == 120000 and not st["fund_open"]["tanda_jadi"]
    r = cmd(f, cmd="story", action="choose", id="deposit", pick=1)
    assert r["ok"] and "deposit_village" in f.talk["flags"] and f.plot["days"]["deposit"] == f._day
    door = f.plot["door_names"]
    assert len(door) == 7 and door[0] in (NB["yuni"][1], NB["dodo"][1]) and NB["sari"][1] in door
    st = json.loads(f.state())["farm"]["story"]
    assert st["fund_cost"]["tanda_jadi"] == 60000 and st["fund_open"]["tanda_jadi"]
    assert "8 friends at 4 hearts" in st["fund_locks"]["tanda_jadi"]
    assert "8 friends" in cmd(f, cmd="story", action="fund", id="tanda_jadi")["error"]
    friends(f, "halawa", 9)
    assert json.loads(f.state())["farm"]["story"]["fund_locks"]["tanda_jadi"] == ""
    assert f.plot["door_names"] == door, "the door was painted the evening you asked"
    c = f.coins
    r = cmd(f, cmd="story", action="fund", id="tanda_jadi")
    assert r["ok"] and r["cost"] == 60000 and f.coins == c - 60000 and f.plot["funds"] == ["tanda_jadi"]
    assert any(e["type"] == "fund" and e["cost"] == 60000 for e in f.events)
    assert "already" in cmd(f, cmd="story", action="fund", id="tanda_jadi")["error"]
    g = notebook(chapter=5)                                           # away villagers aren't asked
    for w in ("sari", "budi"):
        friends(g, w, 9)
    g.flag("ladu_beach")
    g.plot.update(beats=["ch7_budi_after"], choice="deposit")
    cmd(g, cmd="story", action="choose", id="deposit", pick=1)
    assert g.plot["door_names"] == [NB["sari"][1]]


def test_sty11_four_endings_one_film_each():
    seen = set()
    for dep in ("deposit_self", "deposit_village"):
        for ladu in ("ladu_beach", "ladu_budi"):
            f = Farm(seed=1)
            f.chapter = len(CHAPTERS) - 1
            f.flag(dep)
            f.flag(ladu)
            f.plot["door_names"] = ["Bu Sari", "Pak Darto"]
            e = json.loads(f.state())["farm"]["story"]["ending"]
            assert len(e["panels"]) == len(e["lines"]) and e["card"][0] == "GH-1 runs on." and len(e["card"]) == 3
            assert ("Names on the door: Bu Sari, Pak Darto" in e["card"]) == (dep == "deposit_village")
            assert ("ahmad" in [ln[0] for ln in e["lines"]])
            seen.add((json.dumps(e["lines"]), json.dumps(e["card"])))
            f.flag("stone_carried")
            assert json.loads(f.state())["farm"]["story"]["ending"]["card"][-1] == "A stone carried."
    assert len(seen) == 4


def test_sty12_margin_notes_once_each():
    f = notebook()
    f.harvests = 1
    d = f._day + 1
    f.plot["clock"] = d * 24 + 9
    f.events.clear()
    walk(f, d * 24 + 10)
    assert played(f, "note") == ["mn_kangkung"]
    walk(f, (d + 2) * 24 + 20)
    notes = played(f, "note")
    assert notes.count("mn_lamp") == 1 and len(notes) == len(set(notes)), "each once"
    ev = next(e for e in f.events if e["type"] == "note" and e["id"] == "mn_lamp")
    assert ev["n"] == 1 and "Aminah" in ev["text"]
    assert "no such note" in cmd(f, cmd="story", action="note", id="mn_receipt")["error"]
    assert cmd(f, cmd="story", action="note", id="lowato")["ok"] and "mn_stone" in f.plot["notes"]
    f.repairs.append({"house": 0, "fault": "p201_trip", "kind": "problem", "item": None})
    f.houses[0].b.fault("p201_trip", True)
    cmd(f, cmd="repair", house=0, fault="p201_trip", hire=True)
    assert "mn_fault" not in f.plot["notes"], "the technician's repair isn't yours"
    f.repairs.append({"house": 0, "fault": "p201_trip", "kind": "problem", "item": None})
    f.houses[0].b.fault("p201_trip", True)
    assert cmd(f, cmd="repair", house=0, fault="p201_trip")["ok"] and "mn_fault" in f.plot["notes"]
    assert cmd(f, cmd="story", action="grave")["ok"] and "grave_jambu" in f.keeps and "grave" in f.talk["flags"]
    assert "already" in cmd(f, cmd="story", action="grave")["error"]


def test_sty13_letters_come_by_rule():
    f = notebook()
    d = f._day
    f._settle((), (("keep", "promise_yuni"),))
    assert f.plot["days"]["promise_yuni"] == d
    at(f, (d + 9) * 24)
    f._letters()
    assert "y1" not in f.letters
    at(f, (d + 10) * 24)
    f._letters()
    assert "y1" in f.letters and f.events[-1] == {"type": "letter", "id": "y1", "from": "Kak Yuni"}
    f.ended, f.chapter = True, len(CHAPTERS)
    f.flag("ladu_beach")
    friends(f, "budi", 8)
    mon = ((d + 10) // WEEK_DAYS + 1) * WEEK_DAYS
    at(f, (mon - 1) * 24)
    f._letters()
    assert "b1_beach" not in f.letters
    at(f, mon * 24)
    f._letters()
    assert "b1_beach" in f.letters and "b2_beach" not in f.letters, "the second parcel waits a week"
    at(f, (mon + WEEK_DAYS) * 24)
    f._letters()
    assert "b2_beach" in f.letters and "b1_budi" not in f.letters
    f.flag("ndruru_penpal")
    f._stamp_days()
    f._letters()
    assert "ndruru_penpal" not in f.letters
    at(f, (mon + WEEK_DAYS + 1) * 24)
    f._letters()
    assert "ndruru_penpal" in f.letters


def test_sty14_pak_budi_away_his_story_by_post():
    f = notebook(chapter=6)
    f.flag("ladu_beach")
    friends(f, "budi", 8)
    f.chains["budi"] = 2
    assert cmd(f, cmd="neighbour", action="talk", who="budi")["ok"], "still here the night of the Ladunö"
    f.plot["beats"].append("ch7_budi_after")
    assert "Klaten" in cmd(f, cmd="neighbour", action="talk", who="budi")["error"]
    assert "Klaten" in cmd(f, cmd="neighbour", action="activity", who="budi")["error"]
    for w in NB:
        friends(f, w, 5)
    assert f._need(("friends", 1, 5))[0] == len(NB) - 1
    assert "post" in cmd(f, cmd="story", action="step", who="budi")["error"]
    assert not json.loads(f.state())["farm"]["story"]["chains"]["budi"]["open"]
    f.letters.append("b1_beach")
    f._post_steps()
    ev = next(e for e in f.events if e["type"] == "story_step")
    assert f.chains["budi"] == 3 and ev["post"] and ev["scene"] == [] and ev["step"] == 2
    f.chains.update({w: len(CHAINS[w]) for w in CHAINS if w != "budi"})
    f._story_awards()
    assert "whole_coast" in f.ach, "his letter counts as his story told"
    f.letters.append("b2_beach")
    f._post_steps()
    assert f.chains["budi"] == 4 and "budi_shoes" in f.keeps and len(f.events[-1]["scene"]) == 1


def test_sty15_an_old_save_with_three_steps_hears_of_the_fourth_once():
    f = notebook(chapter=2)
    f.chains.update(sari=3, darto=3)
    friends(f, "sari", 10)
    friends(f, "darto", 6)
    old = json.loads(f.save())
    old["story"] = {k: old["story"][k] for k in ("chapter", "chains", "keeps", "letters")}
    g = Farm(save=old)
    opens = [e for e in g.events if e["type"] == "story_open"]
    assert [(e["who"], e["step"]) for e in opens] == [("sari", 3)]
    assert [e for e in json.loads(g.state())["farm"]["events"] if e["type"] == "story_open"] == opens
    assert not [e for e in Farm(save=json.loads(g.save())).events if e["type"] == "story_open"], "once"


def test_sty16_nenek_in_gawalo_once_a_season():
    f = Farm(seed=1)
    f.xp, f.coins = LEVELS[9], 500000
    assert cmd(f, cmd="vehicle", id="car")["ok"]
    f.keeps += ["notebook", "cake_tin"]
    f.chapter, f.produce["mango"] = 1, 3
    r = cmd(f, cmd="city", action="nenek")
    assert r["visit"] == "v1" and f.produce["mango"] == 0 and "mangga_tin" in f.keeps
    f._day += SEASON_DAYS
    assert "visit" not in cmd(f, cmd="city", action="nenek"), "the next visit waits for Papa's call"
    f.chapter = 3
    f.plot["beats"].append("ch3_papa_call")
    f._day += SEASON_DAYS
    assert cmd(f, cmd="city", action="nenek")["visit"] == "v2"
    f.chapter = 5
    f._day += SEASON_DAYS
    f.events.clear()
    r = cmd(f, cmd="city", action="nenek")
    assert r["beat"] == "ch6_nenek_town" and "visit" not in r and "nenek_town" in f.talk["flags"]
    assert played(f) == ["ch6_nenek_town"] and f.events[-1]["where"] == "road"
    f.chapter = 6
    f._day += SEASON_DAYS
    assert cmd(f, cmd="city", action="nenek")["visit"] == "v3" and f.plot["visits"] == ["v1", "v2", "v3"]
    g = notebook(chapter=5, clock="14:00")
    assert "morning" in cmd(g, cmd="story", action="town")["error"]
    g._hour = 9
    assert cmd(g, cmd="story", action="town")["ok"] and "nenek_town" in g.talk["flags"]
    assert not cmd(g, cmd="story", action="town")["ok"]


def test_sty17_the_sowuli_meal_is_kept_back_and_funds_open_in_turn():
    f = Farm(seed=1)
    base = f.keep_back()
    f.keeps.append("notebook")
    f.chapter = 3
    kb = f.keep_back()
    assert kb["fish"] == base["fish"] + 4 and kb["egg"] == base["egg"] + 6, "Nenek's fish and eggs stay in the basket"
    assert "no fund" in cmd(f, cmd="story", action="fund", id="castle")["error"]
    assert "tanda jadi" in cmd(f, cmd="story", action="fund", id="tanda_jadi")["error"]
    assert not cmd(f, cmd="story", action="fund", id="pantai_penyu")["ok"]
    assert "Toyawa" in cmd(f, cmd="story", action="fund", id="sowahau")["error"]
    for w in ("sari", "darto", "yuni"):
        friends(f, w, 5)
    f.xp, f.projects = LEVELS[5], {"harbour": 1, "road": 1}
    f.produce.update(fish=4, egg=6)
    f.plot["opened"] = -100
    f._turn_page()
    assert f.chapter == 3, "handed over, never turned by itself"
    st = json.loads(f.state())["farm"]["story"]
    assert st["waiting"], "the coast still has its beats to play"
    assert "coast" in cmd(f, cmd="story", action="chapter")["error"] and f.chapter == 3
    f.plot["beats"] += ["ch3_papa_call", "ch3_zalukhu_pipe", "ch4_pegs", "ch4_nenek_arrives"]
    assert not json.loads(f.state())["farm"]["story"]["waiting"]
    assert cmd(f, cmd="story", action="chapter")["ok"] and f.chapter == 4 and f.produce["fish"] == 0 and f.produce["egg"] == 0


def test_sty18_turtle_nights_pay_and_a_truffle_is_declined():
    f = Farm(seed=1)
    f.plot["funds"] = ["pantai_penyu"]
    f.today.update(festival=None)
    c = f.coins
    f._guests()
    ev = next(e for e in f.events if e["type"] == "guests")
    assert ev["turtle"] > 0 and ev["rooms"] == 0 and f.coins == c + ev["story"] > c
    f.produce["truffle"] = 1
    r = cmd(f, cmd="neighbour", action="gift", who="darto", product="truffle")
    assert r["declined"] and r["pts"] == 0 and r["line"] == DECLINE["darto"] and f.produce["truffle"] == 1
    assert cmd(f, cmd="neighbour", action="gift", who="darto", product="truffle")["declined"], "today's present not used up"
    assert cmd(f, cmd="neighbour", action="gift", who="sari", product="truffle")["ok"] and f.produce["truffle"] == 0


def test_sty19_the_sowuli_waits_for_the_coast_then_nenek_visits_twice():
    f = notebook(chapter=3, clock="10:00")
    for w in ("sari", "darto", "yuni"):
        friends(f, w, 5)
    f.xp, f.projects = LEVELS[5], {"harbour": 1, "road": 1}
    f.produce.update(fish=4, egg=6)
    h0 = f._abs()
    f.plot["opened"] = f.plot["clock"] = h0
    for h in range(h0 + 1, h0 + 4 * 24):
        walk(f, h)
        if not json.loads(f.state())["farm"]["story"]["waiting"]:
            break
    assert {"ch3_papa_call", "ch3_zalukhu_pipe", "ch4_pegs", "ch4_nenek_arrives"} <= set(f.plot["beats"])
    assert cmd(f, cmd="story", action="chapter")["ok"] and f.chapter == 4


def test_sty20_a_flag_set_the_evening_before_a_skipped_night_is_dated_that_evening():
    f = notebook(clock="19:20")
    d = f._day
    f.flag("ndruru_penpal")
    walk(f, (d + 1) * 24 + 6)                    # the night skipped: the evening is walked after _day moved on
    assert f.plot["days"]["ndruru_penpal"] == d
    assert "ndruru_penpal" in f.letters, "the next day's letter came at the first midnight"


def test_sty21_pak_budi_gone_before_his_first_steps_tells_them_by_letter():
    f = notebook(chapter=6)
    f.flag("ladu_beach")
    f.plot["beats"].append("ch7_budi_after")
    assert f.chains["budi"] == 0 and f.hearts("budi") == 0
    f.chains.update({w: len(CHAINS[w]) for w in CHAINS if w != "budi"})
    f.letters.append("b1_beach")
    f._story_awards()
    assert "whole_coast" not in f.ach, "not told while his first steps wait"
    for _ in range(3):
        f._post_steps()
    assert f.chains["budi"] == 3 and "whole_coast" in f.ach
    ev = [e for e in f.events if e["type"] == "story_step"]
    assert [e["step"] for e in ev] == [0, 1, 2] and all(e["post"] and not e["scene"] for e in ev)
    assert json.loads(f.state())["farm"]["story"]["posted"] == ["budi:0", "budi:1", "budi:2"]
    f.ended = True
    mon = (f._day // WEEK_DAYS + 1) * WEEK_DAYS
    at(f, mon * 24)
    f._letters()
    assert "b2_beach" in f.letters, "away, his hearts can't grow: the parcel comes anyway"
    f._post_steps()
    assert f.chains["budi"] == 4 and "budi_shoes" in f.keeps
    assert Farm(save=json.loads(f.save())).plot["posted"] == ["budi:0", "budi:1", "budi:2"]


def test_sty22_an_old_save_gets_the_pages_keepsakes_and_loses_a_partner_on_the_beach():
    f = notebook(chapter=7)
    f.ended = True
    old = json.loads(f.save())
    old["story"] = {k: old["story"][k] for k in ("chapter", "chains", "keeps", "letters")}
    g = Farm(save=old)
    assert {"santoso_map", "sowuli_row", "folowi_tray", "cord_knot", "kawola"} <= set(g.keeps)
    f = notebook(chapter=4)
    f.keeps.append("budi_partner")
    old = json.loads(f.save())
    old["story"] = {k: old["story"][k] for k in ("chapter", "chains", "keeps", "letters")}
    g = Farm(save=old)
    assert {"santoso_map", "sowuli_row"} <= set(g.keeps) and "folowi_tray" not in g.keeps
    g.chapter, g.plot["choice"] = 5, "ladunoe"
    g._met_all = lambda needs: True
    g._turn = lambda *a, **k: None               # the page itself is test_sty04's
    opts = STORY_CHOICES["ladunoe"]["options"]
    pick = next(i for i, o in enumerate(opts) if "ladu_beach" in o["sets"])
    assert cmd(g, cmd="story", action="choose", id="ladunoe", pick=pick)["ok"]
    assert "budi_partner" not in g.keeps


def test_sty23_review_fixes_reload_limits_away_rewards_early_hooks_and_the_second_notebook():
    f = notebook(chapter=3)
    f.today["fished"] = True
    assert Farm(save=json.loads(f.save())).today.get("fished"), "a reload keeps today's cast from the jetty"
    friends(f, "jeremy", 9)
    friends(f, "halawa", 7)
    f.chains.update(jeremy=3, halawa=2)
    assert f._step("jeremy", 3)["hearts"] == 10 and f._step("halawa", 2)["hearts"] == 8
    f.talk["flags"] += ["jeremy_molao", "halawa_farm"]                 # the flags the shipped replies set
    assert f._step("jeremy", 3)["hearts"] == 9 and f._step("halawa", 2)["hearts"] == 7
    g = notebook(chapter=6)
    g.talk["flags"].append("ladu_beach")
    friends(g, "budi", 8)
    g.chains["budi"] = 2
    assert "after he has gone home" in cmd(g, cmd="story", action="step", who="budi")["error"], "still here: not 'away'"
    g.plot["beats"].append("ch7_budi_after")
    assert g.away() == {"budi"} and "is away" in cmd(g, cmd="story", action="step", who="budi")["error"]
    pts = g.friends["budi"]
    assert not cmd(g, cmd="talk", action="choose", node="budi_amplop", pick=2)["ok"]
    assert not cmd(g, cmd="talk", action="cut", node="pair_halawa_budi_fare")["ok"]
    assert g.friends["budi"] == pts, "away, his hearts can't grow by any road"
    h = notebook(chapter=len(CHAPTERS))
    h.ended = True
    h.chains.update({w: len(CHAINS[w]) for w in CHAINS})
    assert h.keep_back()["egg"] >= 6, "the second notebook's eggs stay in the basket"
    h.plot["pages"].append("sn_red_rice")
    assert h.keep_back()["egg"] < 6
