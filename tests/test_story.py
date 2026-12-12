"""The story: Grandpa's notebook chapters, each villager's story steps, keepsakes and letters (STY)."""
import json
import math

from farmsim.crops import CROPS
from farmsim.dialogue import flags_known
from farmsim.endeavours import ENDEAVOURS
from farmsim.progress import BEAT, CO, FRIEND_PTS, GIFT_ONLY, IT, LEVELS, NB, PENS, PLOTS, PT, UP, Farm, meta
from farmsim.projects import PROJECTS
from farmsim.webdemo import TICKS_PER_MIN
from farmsim.story import (BEATS, CHAINS, CHAPTERS, FUNDS, INTRO, INTRO_OLD, INTRO_PANELS, KEEPSAKES, LETTER_RULES, LETTERS,
                           NENEK_VISITS, NOTE_EVENTS, NOTES, SECOND_NOTEBOOK, STORY_FLAGS)
from farmsim.story import CHOICES as STORY_CHOICES

MOODS = {"happy", "laugh", "thinking", "proud", "nervous", "sad", "crying", "shocked", "starstruck", "confused", "determined", "sleepy"}
FARMER_ONLY = {"wave_hat", "wipe_sweat"}
SPEAKERS = set(NB) | {"me", "aminah", "ita", "rozi", "lina", "dodo_kid", "ina_yasokhi", "ahmad"}


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def friends(f, who, hearts):
    f.friends[who] = hearts * FRIEND_PTS


GATES = (                                                   # the pacing gates, frozen: a silent edit is caught here
    (("harvests", 3), ("hearts", "faogoli", 1)),
    (("upgrade", "solar"), ("beds", 4), ("hearts", "yuni", 2), ("level", 4)),
    (("land", "coop"), ("land", "pond"), ("hearts", "zebua", 3), ("level", 5)),
    (("friends", 3, 5), ("level", 6), ("projects", 2)),
    (("upgrade", "robot"), ("upgrade", "cool"), ("houses", 3), ("level", 8), ("projects", 8)),
    (("keep", "promise_yuni"), ("keep", "promise_ita"), ("keep", "promise_halawa"), ("level", 9), ("projects", 14)),
    (("handsoff",), ("vehicle", "car"), ("project", "road", 3), ("projects", 18)),
)
NEED_KINDS = {"level", "harvests", "beds", "houses", "upgrade", "land", "pen", "pens", "hearts", "friends", "crop", "keep",
              "soon", "give", "parts", "pay", "vehicle", "handsoff", "projects", "project",
              "flag", "chose", "fund", "chapter", "venture", "beat", "ended"}
TRIGGER_KEYS = {"ch", "ch_min", "slot", "open", "after", "need", "half", "ready", "flag", "noflag", "storm", "festival",
                "ended", "returns", "fund", "letter", "beat", "weather", "event"}
INERT: set = set()   # talk flags the dialogue owners have yet to ship: silent till then


def test_sty01_story_data_is_consistent():
    f = Farm(seed=1)
    known = flags_known() | INERT
    steps = list(CHAPTERS) + [s for ch in CHAINS.values() for s in ch]
    overrides = [o for s in steps for o in s.get("if", {}).values()]
    rewards = ([r for s in steps + overrides for r in s["reward"]] + [r for c in CHAPTERS for v in c.get("reward_if", {}).values() for r in v]
               + [r for b in BEATS for r in b.get("reward", ())] + [r for v in NENEK_VISITS for r in v["reward"]]
               + [r for p in SECOND_NOTEBOOK for r in p["reward"]])
    needs = ([n for s in steps + overrides for n in s.get("needs", ())] + [n for c in CHAPTERS for n in c.get("plot", ())]
             + [n for c in CHAPTERS for v in c.get("plot_if", {}).values() for n in v]
             + [x["open"] for x in FUNDS.values()] + [n for x in FUNDS.values() for v in x.get("needs_if", {}).values() for n in v]
             + [n for v in NENEK_VISITS for n in v["gate"]] + [n for p in SECOND_NOTEBOOK for n in p["needs"]])
    triggers = [t for b in BEATS for t in (b["trigger"] if isinstance(b["trigger"], tuple) else (b["trigger"],))]
    triggers += [t for _x, tr in NOTES.values() for t in (tr if isinstance(tr, tuple) else (tr,))]
    needs += [n for t in triggers for n in t.get("need", ())]
    assert set(CHAINS) <= set(NB) and set(STORY_FLAGS) <= flags_known()
    for n in needs:
        k = n[0]
        assert k in NEED_KINDS, n
        ids = {"upgrade": UP, "land": PLOTS, "pen": PENS, "crop": CROPS, "hearts": NB, "give": f.produce, "parts": PT,
               "flag": STORY_FLAGS, "chose": STORY_CHOICES, "fund": FUNDS, "venture": ENDEAVOURS, "beat": BEAT, "keep": KEEPSAKES}
        if k in ids:
            assert n[1] in ids[k], n
        if k == "project":
            assert n[1] in PROJECTS and n[2] <= len(PROJECTS[n[1]][2])
        if k == "keep":
            assert ("keep", n[1]) in [tuple(r) for r in rewards], f"nobody gives {n[1]}"
        f._need(n)                                              # every need can be measured
    for kind, *r in rewards:
        assert kind in {"coins", "xp", "item", "part", "produce", "keep", "letter", "seeds", "cosmetic"}
        assert {"item": IT, "part": PT, "produce": f.produce, "keep": KEEPSAKES, "letter": LETTERS, "seeds": CROPS,
                "cosmetic": CO}.get(kind, {r[0]: 0}).__contains__(r[0]), (kind, r)
    for t in triggers:
        assert set(t) <= TRIGGER_KEYS, t
        assert t.get("after", "ch1_grave") in BEAT and t.get("event", "lowato") in ("grave", "town", "repair") + NOTE_EVENTS
    lines = ([ln for s in steps + overrides for ln in s.get("scene", ())] + [ln for b in BEATS for ln in b["lines"]]
             + [ln for v in NENEK_VISITS for ln in v["scene"]])
    for c in STORY_CHOICES.values():
        lines += [c["prompt"]] if c["prompt"] else []
        lines += [ln for o in c["options"] for ln in ([o["line"]] if o["line"] else []) + list(o["after"])]
        lines += list(c.get("close", ()))
        assert all(s in STORY_FLAGS for o in c["options"] for s in o["sets"])
    for t in lines:
        who, mood, line = t[:3]
        assert who in SPEAKERS, who
        assert mood in MOODS or (who == "me" and mood in FARMER_ONLY), (who, mood)
        assert 10 < len(line) < 200, line
        if len(t) == 4:
            cond = t[3].lstrip("!")
            assert cond in STORY_FLAGS or cond in known or (cond.startswith("pen:") and cond[4:] in PENS), cond
    for who, mood, _ in INTRO + INTRO_OLD:
        assert who == "me" and mood in MOODS | FARMER_ONLY
    assert len(INTRO_PANELS) == len(INTRO)
    for steps2 in CHAINS.values():
        assert [s["hearts"] for s in steps2] == [2, 5, 8, 10]
    end = CHAPTERS[-1]
    assert len(end["panels"]) == len(end["scene"]), "the film: one panel a line"
    assert tuple(c["needs"] for c in CHAPTERS) == GATES
    assert [c["id"] for c in CHAPTERS] == ["arrival", "water", "land", "village", "machines", "people", "road"]
    assert set(NOTE_EVENTS) <= {"lowato"}
    assert all(r[1] in flags_known() | set(LETTERS) | set(KEEPSAKES) for r in LETTER_RULES.values())
    assert "decor:door_names" in CO and "decor:door_names" in GIFT_ONLY and "decor:door_names" not in f.owned
    assert json.loads(meta())["story"]["chapters"][0]["id"] == "arrival"


def test_sty02_intro_once_then_the_first_chapter():
    f = Farm("09:00", seed=1)
    assert cmd(f, cmd="story", action="begin")["scene"] == "intro" and "notebook" in f.ach
    assert cmd(f, cmd="story", action="begin")["scene"] is None
    assert f.keeps == ["notebook"]
    r = cmd(f, cmd="story", action="chapter")
    assert not r["ok"] and "not ready" in r["error"]
    f.harvests = 3
    friends(f, "faogoli", 1)
    coins = f.coins
    assert cmd(f, cmd="story", action="chapter")["ok"]
    assert f.chapter == 1 and f.letters == ["l1"] and f.coins == coins + 300 + 100     # and the "Start small" achievement
    assert "first_page" in f.ach
    ev = json.loads(f.state())["farm"]["events"]
    assert any(e["type"] == "chapter_done" and e["title"] == CHAPTERS[0]["title"] for e in ev)
    st = json.loads(f.state())["farm"]["story"]
    assert st["chapter"] == 1 and [n["k"] for n in st["needs"]] == ["upgrade", "beds", "hearts", "level"]


def test_sty03_a_villagers_story_opens_with_hearts_and_hands_things_over():
    f = Farm("09:00", seed=1)
    f.coins = 1000
    r = cmd(f, cmd="story", action="step", who="sari")
    assert not r["ok"] and "2 hearts" in r["error"]
    friends(f, "sari", 1)
    f._befriend("sari", FRIEND_PTS)                                       # 1 -> 2 hearts: the first step opens
    assert any(e["type"] == "story_open" and e["who"] == "sari" for e in f.events)
    assert cmd(f, cmd="story", action="step", who="sari")["ok"]
    assert f.coins == 950 and "listener" in f.ach and f.items["tea"] >= 1 and "sari_tin" in f.keeps and f.chains["sari"] == 1
    friends(f, "sari", 5)
    f.parts["drippers"] = 1
    assert not cmd(f, cmd="story", action="step", who="sari")["ok"]     # one pack short: nothing is taken
    assert f.parts["drippers"] == 1
    f.parts["drippers"] = 3
    assert cmd(f, cmd="story", action="step", who="sari")["ok"]
    assert f.parts["drippers"] == 1 and f.chains["sari"] == 2
    st = json.loads(f.state())["farm"]["story"]["chains"]["sari"]
    assert st == {"done": 2, "open": False, "needs": [{"k": "crop", "a": ["rice"], "have": 0, "need": 1}]}


def test_sty03b_pages_turn_by_themselves_once_the_story_has_begun():
    f = Farm("16:50", seed=1)
    f.harvests = 3
    friends(f, "faogoli", 1)
    f.run(61 * TICKS_PER_MIN)                                            # past the hour: not before the notebook is found
    assert f.chapter == 0
    cmd(f, cmd="story", action="begin")
    f.plot["opened"] -= 48                                               # found two days ago
    f._turn_page(f._abs() - 8)                                           # 10:00: the first page waits for the evening
    assert f.chapter == 0
    f.run(61 * TICKS_PER_MIN)                                            # 18:00: Ama Faogöli on the step
    assert f.chapter == 1 and f.letters == ["l1"]
    assert any(e["type"] == "chapter_done" and e["scene"] for e in f.events)


def test_sty04_the_people_chapter_needs_three_promises_and_the_ladunoe():
    f = Farm("09:00", seed=1)
    f.chapter = 5
    assert not cmd(f, cmd="story", action="chapter")["ok"]
    f.keeps += ["promise_yuni", "promise_ita", "promise_halawa"]
    f.xp, f.projects = LEVELS[8], {p: 2 for p in PROJECTS}
    r = cmd(f, cmd="story", action="chapter")
    assert not r["ok"] and "Ladunö" in r["error"], "Molaö decides that page"
    assert not cmd(f, cmd="story", action="choose", id="ladunoe", pick=0)["ok"], "nothing to decide yet"
    f.flag("deposit_self")
    f.flag("nenek_town")
    f.plot["funds"] = ["tanda_jadi"]
    f.plot["beats"] += ["ch6_deposit"]
    f.plot["choice"] = "ladunoe"
    r = cmd(f, cmd="story", action="choose", id="ladunoe", pick=0)
    assert r["ok"] and r["next"] is None and f.chapter == 6 and "good_people" in f.ach and f.plot["choice"] is None
    assert {"cord_knot", "turtle_watch"} <= set(f.keeps) and "budi_partner" not in f.keeps and "p1_self" in f.letters
    ev = next(e for e in f.events if e["type"] == "chapter_done")
    assert ev["played"] and ev["chapter"] == 5
    assert "ladu_beach" in f.talk["flags"] and f.plot["days"]["ladu"] == f._day
    assert not cmd(f, cmd="story", action="chapter")["ok"]              # the last page is the drive to the airport


def test_sty05_story_is_saved_and_old_saves_start_it_fresh():
    f = Farm("09:00", seed=1)
    cmd(f, cmd="story", action="begin")
    f.chapter, f.chains["yuni"], f.letters = 2, 1, ["l1", "l2"]
    g = Farm(save=json.loads(f.save()))
    assert (g.chapter, g.chains["yuni"], g.keeps, g.letters) == (2, 1, ["notebook"], ["l1", "l2"])
    old = json.loads(f.save())
    del old["story"]
    h = Farm(save=old)
    assert h.chapter == 0 and h.keeps == [] and all(v == 0 for v in h.chains.values()) and h.plot["beats"] == []
    bad = json.loads(f.save())
    bad["story"] = {"chapter": 99, "chains": {"sari": 9, "nobody": 1}, "keeps": ["notebook", "x"], "letters": ["l9"], "beats": []}
    b = Farm(save=bad)
    assert b.chapter == len(CHAPTERS) and b.chains["sari"] == 4 and b.keeps == ["notebook"] and b.letters == []


def test_sty05b_the_plot_round_trips_and_bad_values_are_dropped():
    f = Farm("09:00", seed=1)
    cmd(f, cmd="story", action="begin")
    f.chapter = 5
    f.flag("deposit_village")
    f.plot.update(beats=["ch1_budi_gate", "ch5_notice"], notes=["mn_lamp"], funds=["tanda_jadi"], door_names=["Bu Sari", "Pak Darto"],
                  days={"deposit": 40, "promise_yuni": 12}, choice="sit", storm_day=33, returns=2, opened=800, slot_done=801,
                  visits=["v1"], pages=["sn_jetty"], week_kg=12.5, vent_min=311)
    d = json.loads(f.save())
    assert "beats" in d["story"] and d["story"]["vent_min"] == 311          # a mid-day reload keeps the weekly vent time
    g = Farm(save=d)
    for k in ("beats", "notes", "funds", "door_names", "days", "choice", "storm_day", "returns", "opened", "slot_done",
              "visits", "pages", "week_kg", "vent_min"):
        assert g.plot[k] == f.plot[k], k
    assert "deposit_village" in g.talk["flags"]
    d["story"].update(beats=["ch1_budi_gate", "made_up", 7, ["x"]], funds=["castle", "tanda_jadi"], notes="lots",
                      door_names=["Bu Sari", "x" * 31, 5], days={"deposit": 3, "birthday": 4, "ended": "soon"},
                      choice="ladunoe", storm_day="tomorrow", returns=-3, week_kg=-1)
    d["talk"]["flags"] += ["not_a_flag"]
    b = Farm(save=d)
    assert b.plot["beats"] == ["ch1_budi_gate"] and b.plot["funds"] == ["tanda_jadi"] and b.plot["notes"] == []
    assert b.plot["door_names"] == ["Bu Sari"] and b.plot["days"] == {"deposit": 3}
    assert b.plot["choice"] == "ladunoe" and b.plot["storm_day"] == -1 and b.plot["returns"] == 0 and b.plot["week_kg"] == 0.0
    assert "not_a_flag" not in b.talk["flags"]
    d["talk"]["flags"] += ["ladu_beach"]
    assert Farm(save=d).plot["choice"] is None, "a decision already made isn't asked again"


def test_sty05d_junk_numbers_in_a_save_load_as_defaults_instead_of_throwing():
    f = Farm("09:00", seed=1)
    d = json.loads(f.save())
    d["story"].update(storm_day=float("inf"), clock=float("nan"), opened=float("-inf"), week_kg=float("inf"),
                      days={"deposit": float("inf")})
    d.update(xpv=None, projects={"well": float("inf")})
    d["talk"]["flags"] = [["x"], {"y": 1}, 3]
    d["talk"]["done"] = [["x"]]
    g = Farm(save=json.loads(json.dumps(d)))                 # Python's json keeps Infinity/NaN through the round trip
    assert g.plot["storm_day"] == -1 and math.isfinite(g.plot["clock"]) and g.plot["opened"] == 0 and g.plot["week_kg"] == 0.0
    assert g.plot["days"] == {} and g.projects == {} and g.talk["flags"] == [] and g.talk["done"] == []


def test_sty05c_saves_from_before_the_plot_catch_up_quietly():
    f = Farm("09:00", seed=1)
    cmd(f, cmd="story", action="begin")
    f.chapter = 6
    f.keeps += ["promise_yuni", "promise_ita", "promise_halawa"]
    old = json.loads(f.save())
    old["story"] = {k: old["story"][k] for k in ("chapter", "chains", "keeps", "letters")}   # a v2 save from before the plot
    g = Farm(save=old)
    assert {"ladu_beach", "deposit_self"} <= set(g.talk["flags"]) and "ladu_budi" not in g.talk["flags"]
    assert {"cord_knot", "turtle_watch"} <= set(g.keeps) and "p1_self" in g.letters and "tanda_jadi" in g.plot["funds"]
    assert "ch5_notice" in g.plot["beats"] and "ch1_grave" not in g.plot["beats"] and "ch7_stone" not in g.plot["beats"]
    assert {"kentongan", "receipt", "nenek_town"} <= set(g.talk["flags"]), "the one-way choices of the past were made"
    assert not [e for e in g.events if e["type"] in ("beat", "note", "letter")], "quietly"
    assert g.plot["opened"] == (g._day - 1) * 24 and g.plot["clock"] == g._abs()
    old["story"]["keeps"] = ["notebook", "budi_partner"]
    h = Farm(save=old)
    assert "ladu_budi" in h.talk["flags"] and "turtle_watch" not in h.keeps
    again = Farm(save=json.loads(g.save()))
    assert again.talk["flags"] == g.talk["flags"] and again.plot["beats"] == g.plot["beats"], "migrated once"


def test_sty06_new_villagers_are_neighbours_too():
    f = Farm("09:00", seed=1)
    names = {n["id"]: n["name"] for n in json.loads(meta())["neighbours"]}
    assert names["jeremy"] == "Pak Jeremi" and {"ndruru", "lase", "zalukhu", "ernita", "rina", "budi"} <= set(names)
    assert cmd(f, cmd="neighbour", action="talk", who="rina")["pts"] == 1
    assert cmd(f, cmd="neighbour", action="activity", who="budi")["reward"] == ["coins", 60]
