"""The story: Grandpa's notebook chapters, each villager's story steps, keepsakes and letters (STY)."""
import json

from farmsim.crops import CROPS
from farmsim.progress import CO, FRIEND_PTS, IT, NB, PENS, PLOTS, PT, UP, Farm, meta
from farmsim.webdemo import TICKS_PER_MIN
from farmsim.story import CHAINS, CHAPTERS, INTRO, INTRO_OLD, KEEPSAKES, LETTERS

MOODS = {"happy", "laugh", "thinking", "proud", "nervous", "sad", "crying", "shocked", "starstruck", "confused", "determined", "sleepy"}
FARMER_ONLY = {"wave_hat", "wipe_sweat"}
SPEAKERS = set(NB) | {"me", "aminah", "ita", "rozi", "lina", "dodo_kid", "ina_yasokhi"}


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def friends(f, who, hearts):
    f.friends[who] = hearts * FRIEND_PTS


def test_sty01_story_data_is_consistent():
    f = Farm(seed=1)
    steps = [c for c in CHAPTERS] + [s for ch in CHAINS.values() for s in ch]
    assert set(CHAINS) <= set(NB)
    for st in steps:
        for n in st["needs"]:
            k = n[0]
            assert k in {"level", "harvests", "beds", "houses", "upgrade", "land", "pen", "pens", "hearts", "friends",
                         "crop", "keep", "soon", "give", "parts", "pay", "vehicle", "handsoff"}, n
            if k == "upgrade":
                assert n[1] in UP
            elif k == "land":
                assert n[1] in PLOTS
            elif k == "pen":
                assert n[1] in PENS
            elif k == "crop":
                assert n[1] in CROPS
            elif k == "hearts":
                assert n[1] in NB
            elif k == "give":
                assert n[1] in f.produce
            elif k == "parts":
                assert n[1] in PT
            elif k == "keep":
                assert n[1] in KEEPSAKES and any(("keep", n[1]) == tuple(r) for s in steps for r in s["reward"])
            f._need(n)                                              # every need can be measured
        for kind, *r in st["reward"]:
            assert kind in {"coins", "xp", "item", "part", "produce", "keep", "letter", "seeds", "cosmetic"}
            assert {"item": IT, "part": PT, "produce": f.produce, "keep": KEEPSAKES, "letter": LETTERS, "seeds": CROPS,
                    "cosmetic": CO}.get(kind, {r[0]: 0}).__contains__(r[0])
        for who, mood, line in st["scene"]:
            assert who in SPEAKERS, who
            assert mood in MOODS or (who == "me" and mood in FARMER_ONLY), (who, mood)
            assert 10 < len(line) < 200, line
    for who, mood, _ in INTRO + INTRO_OLD:
        assert who == "me" and mood in MOODS | FARMER_ONLY
    for steps2 in CHAINS.values():
        assert [s["hearts"] for s in steps2] == [2, 5, 8]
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
    assert any(e["type"] == "chapter_done" and e["title"] == "Arrival" for e in ev)
    st = json.loads(f.state())["farm"]["story"]
    assert st["chapter"] == 1 and [n["k"] for n in st["needs"]] == ["upgrade", "beds"]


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
    f = Farm("09:00", seed=1)
    f.harvests = 3
    friends(f, "faogoli", 1)
    f.run(61 * TICKS_PER_MIN)                                            # past the hour: not before the notebook is found
    assert f.chapter == 0
    cmd(f, cmd="story", action="begin")
    f.run(61 * TICKS_PER_MIN)
    assert f.chapter == 1 and f.letters == ["l1"]


def test_sty04_the_people_chapter_needs_three_promises():
    f = Farm("09:00", seed=1)
    f.chapter = 5
    assert not cmd(f, cmd="story", action="chapter")["ok"]
    f.keeps += ["promise_yuni", "promise_ita", "promise_halawa"]
    assert cmd(f, cmd="story", action="chapter")["ok"] and f.chapter == 6 and "good_people" in f.ach
    assert not cmd(f, cmd="story", action="chapter")["ok"]              # the last page opens with a later update


def test_sty05_story_is_saved_and_old_saves_start_it_fresh():
    f = Farm("09:00", seed=1)
    cmd(f, cmd="story", action="begin")
    f.chapter, f.chains["yuni"], f.letters = 2, 1, ["l1", "l2"]
    g = Farm(save=json.loads(f.save()))
    assert (g.chapter, g.chains["yuni"], g.keeps, g.letters) == (2, 1, ["notebook"], ["l1", "l2"])
    old = json.loads(f.save())
    del old["story"]
    h = Farm(save=old)
    assert h.chapter == 0 and h.keeps == [] and all(v == 0 for v in h.chains.values())
    bad = json.loads(f.save())
    bad["story"] = {"chapter": 99, "chains": {"sari": 9, "nobody": 1}, "keeps": ["notebook", "x"], "letters": ["l9"]}
    b = Farm(save=bad)
    assert b.chapter == len(CHAPTERS) and b.chains["sari"] == 3 and b.keeps == ["notebook"] and b.letters == []


def test_sty06_new_villagers_are_neighbours_too():
    f = Farm("09:00", seed=1)
    names = {n["id"]: n["name"] for n in json.loads(meta())["neighbours"]}
    assert names["jeremy"] == "Pak Jeremi" and {"ndruru", "lase", "zalukhu", "ernita", "rina", "budi"} <= set(names)
    assert cmd(f, cmd="neighbour", action="talk", who="rina")["pts"] == 1
    assert cmd(f, cmd="neighbour", action="activity", who="budi")["reward"] == ["coins", 60]
