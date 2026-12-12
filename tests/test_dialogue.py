"""Conversations: the villagers' lines, replies you choose, and what they remember (TLK)."""
import json

from farmsim import dialogue
from farmsim.dialogue import BANTER, CHOICES, CLAUSES, DISLIKES, KIDS, MOODS, POOLS, flags_known
from farmsim.progress import FRIEND_PTS, NB, Farm, meta

FACES = {"ina_yasokhi", "ita", "rozi", "lina", "dodo_kid", "aminah"}


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def lines_ok(t):
    assert isinstance(t, str) and 10 <= len(t) <= 200, t


def when_ok(w):
    for cl in w:
        assert cl[0] in CLAUSES and len(cl) == 1 + CLAUSES[cl[0]], cl


def test_tlk01_talk_data_is_consistent():
    assert set(POOLS) <= set(NB) and set(DISLIKES) <= set(NB) and set(KIDS) <= FACES
    for who, p in POOLS.items():
        for key in ("chat",):
            for t in p.get(key, ()):
                lines_ok(t)
        for tier in p.get("greet", ()):
            for t in (tier if isinstance(tier, (list, tuple)) else (tier,)):
                lines_ok(t)
        for w, t in p.get("lines", ()):
            when_ok(w)
            lines_ok(t)
        for k in ("love", "like", "dislike", "act", "thanks"):
            if k in p:
                lines_ok(p[k])
        for k, (label, mood, ls) in p.get("topics", {}).items():
            assert mood in MOODS and label and ls
            for t in ls:
                lines_ok(t)
    for face, p in KIDS.items():
        for t in p.get("chat", ()):
            lines_ok(t)
        for w, t in p.get("lines", ()):
            when_ok(w)
            lines_ok(t)
    for prod in DISLIKES.values():
        assert prod in Farm(seed=1).produce, prod
    for cid, c in CHOICES.items():
        assert c["who"] in NB and c["mood"] in MOODS, cid
        when_ok(c["when"])
        lines_ok(c["line"])
        assert 2 <= len(c["opts"]) <= 3, cid
        for label, farmer, reply, pts, flag in c["opts"]:
            assert 0 < len(label) <= 40, label
            lines_ok(farmer)
            assert reply and -3 <= pts <= 3
            for m, t in reply:
                assert m in MOODS, (cid, m)
                lines_ok(t)
    for bid, b in BANTER.items():
        assert len(b["who"]) == 2 and set(b["who"]) <= set(NB), bid
        when_ok(b["when"])
        for w, m, t in b["lines"]:
            assert w in b["who"] or w in FACES, (bid, w)
            assert m in MOODS, (bid, m)
            lines_ok(t)
    assert json.loads(meta())["talk"]["choices"].keys() == CHOICES.keys()


def test_tlk02_a_reply_is_remembered_once_and_moves_hearts():
    f = Farm("09:00", seed=1)
    cid, c = next(iter(CHOICES.items()))
    who, need = c["who"], max([cl[1] for cl in c["when"] if cl[0] == "hearts"] or [0])
    if need:
        r = cmd(f, cmd="talk", action="choose", node=cid, pick=0)
        assert not r["ok"]                               # not until you know them well enough
    f.friends[who] = need * FRIEND_PTS
    best = max(range(len(c["opts"])), key=lambda i: c["opts"][i][3])
    before = f.friends[who]
    r = cmd(f, cmd="talk", action="choose", node=cid, pick=best)
    assert r["ok"] and f.friends[who] == before + c["opts"][best][3]
    if c["opts"][best][4]:
        assert c["opts"][best][4] in f.talk["flags"]
    assert not cmd(f, cmd="talk", action="choose", node=cid, pick=0)["ok"]     # once only
    assert not cmd(f, cmd="talk", action="choose", node="nobody", pick=0)["ok"]
    g = Farm(save=json.loads(f.save()))
    assert g.talk == f.talk
    assert json.loads(g.state())["farm"]["talk"] == g.talk


def test_tlk03_overheard_and_old_or_bad_saves():
    f = Farm("09:00", seed=1)
    bid = next(iter(BANTER))
    assert cmd(f, cmd="talk", action="heard", node=bid)["ok"]
    assert f.talk["heard"] == [bid]
    old = json.loads(f.save())
    del old["talk"]
    assert Farm(save=old).talk == {"flags": [], "done": [], "heard": [], "seen": []}
    bad = json.loads(f.save())
    bad["talk"] = {"flags": ["made_up", *flags_known()][:3], "done": ["nope"], "heard": [bid, bid, "x"]}
    b = Farm(save=bad)
    assert "made_up" not in b.talk["flags"] and b.talk["done"] == [] and b.talk["heard"] == [bid]
    bad["talk"] = "garbage"
    assert Farm(save=bad).talk == {"flags": [], "done": [], "heard": [], "seen": []}


def test_tlk04_a_disliked_present_earns_nothing():
    who, prod = next(iter(DISLIKES.items()))
    f = Farm("09:00", seed=1)
    f.produce[prod] = 2
    r = cmd(f, cmd="neighbour", action="gift", who=who, product=prod)
    assert r["ok"] and r["pts"] == 0 and r["disliked"] and f.friends[who] == 0
