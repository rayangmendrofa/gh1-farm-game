"""Staged cutscenes: the data is sound, the farm plays each one once, and saves keep (and clean) what you've seen (CUT)."""
import json

from farmsim import cutscenes
from farmsim.cutscenes import CUTS, EMOTES, LIGHTS, PLACES, PROPS, SFX, STEPS, VIEW
from farmsim.dialogue import CLAUSES, MOODS, flags_known
from farmsim.progress import FRIEND_PTS, NB, Farm, meta


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def playable():
    return [k for k, c in CUTS.items() if not c["trigger"].startswith("story:")]


def test_cut01_every_cutscene_is_valid():
    assert CUTS, "no cutscenes"
    assert cutscenes.problems() == []


def test_cut02_the_validator_catches_mistakes(monkeypatch):
    good = CUTS["darto_h4"]
    broken = {**good, "script": good["script"] + (
        ("say", "darto", "grumpy", "A mood the portraits don't have."),            # mood
        ("emote", "darto", "rainbow"),                                              # emote kind
        ("walk", "darto", 99999, 10, 500),                                          # off the map
        ("say", "darto", "happy", "Short."),                                        # too short
        ("face", "yuni", "up"),                                                     # not in the cast
        ("prop", "piano", 10, 10),                                                  # no such prop
        ("wait",),                                                                  # arity
        ("dance", "darto"),                                                         # no such step
    ), "when": (("hearts",),), "flag": "darto_fourth_box"}
    monkeypatch.setitem(CUTS, "zz_broken", broken)
    out = "\n".join(cutscenes.problems(["zz_broken"]))
    for bit in ("mood 'grumpy'", "emote 'rainbow'", "outside village", "10-200", "not in the cast", "prop 'piano'",
                "wait takes", "unknown step", "clause", "already set by"):
        assert bit in out, (bit, out)


def test_cut03_data_is_plain_and_inside_the_stage():
    for cid, c in CUTS.items():
        json.dumps(c)                                                               # the page gets it as JSON
        W, H = PLACES[c["where"]]
        assert 0 <= c["cam"][0] <= W and 0 <= c["cam"][1] <= H, cid
        for cl in c["when"]:
            assert cl[0] in CLAUSES and len(cl) == 1 + CLAUSES[cl[0]], (cid, cl)
        for s in c["script"]:
            assert s[0] in STEPS and len(s) == 1 + len(STEPS[s[0]]), (cid, s)
            if s[0] == "say":
                assert s[2] in MOODS or (s[1] == "me" and s[2] in cutscenes.FARMER_MOODS), (cid, s)
                assert 10 <= len(s[3]) <= 200, (cid, s)
            if s[0] == "emote":
                assert s[2] in EMOTES
            if s[0] == "light":
                assert s[1] in LIGHTS
            if s[0] == "sfx":
                assert s[1] in SFX
            if s[0] in ("prop", "unprop"):
                assert s[1].split(":")[0] in PROPS
        assert set(c["pts"]) <= set(NB) and set(c["who"][:1]) <= set(NB), cid
    assert VIEW == (320, 180)
    assert json.loads(meta())["talk"]["cuts"].keys() == CUTS.keys()
    assert {c["flag"] for c in CUTS.values() if c["flag"]} <= flags_known()


def test_cut04_a_cut_plays_once_and_gives_its_points():
    cid = "darto_h4"
    c = CUTS[cid]
    f = Farm("09:00", seed=1)
    assert not cmd(f, cmd="talk", action="cut", node=cid)["ok"]                    # 4 hearts first
    f.friends["darto"] = 4 * FRIEND_PTS
    assert not cmd(f, cmd="talk", action="cut", node=cid)["ok"]                    # and his first story step
    f.chains["darto"] = 1
    before = f.friends["darto"]
    r = cmd(f, cmd="talk", action="cut", node=cid)
    assert r["ok"] and r["seen"] == cid
    assert f.friends["darto"] == before + c["pts"]["darto"]
    assert f.talk["seen"] == [cid] and c["flag"] in f.talk["flags"]
    assert not cmd(f, cmd="talk", action="cut", node=cid)["ok"]                    # once only
    assert not cmd(f, cmd="talk", action="cut", node="no_such_cut")["ok"]
    assert json.loads(f.state())["farm"]["talk"]["seen"] == [cid]


def test_cut05_page_only_clauses_are_left_to_the_page():
    f = Farm("09:00", seed=1)                                                      # weather and festivals: the page checks
    for who in ("lase", "zalukhu"):
        f.friends[who] = 3 * FRIEND_PTS
    assert cmd(f, cmd="talk", action="cut", node="pair_lase_zalukhu_umbrella")["ok"]
    assert f.friends["zalukhu"] == 3 * FRIEND_PTS + 1


def test_cut06_saves_keep_what_you_saw_and_drop_the_rest():
    f = Farm("09:00", seed=1)
    for k in playable():
        c = CUTS[k]
        for w in c["who"]:
            if w in NB:
                f.friends[w] = 9 * FRIEND_PTS
        f.chains = {w: 3 for w in f.chains}
        f.chapter = 6
        for cl in c["when"]:
            if cl[0] == "flag":
                f.flag(cl[1])
        cmd(f, cmd="talk", action="cut", node=k)
    assert f.talk["seen"]
    g = Farm(save=json.loads(f.save()))
    assert g.talk == f.talk
    bad = json.loads(f.save())
    bad["talk"]["seen"] = ["made_up", f.talk["seen"][0], f.talk["seen"][0], 7]
    assert Farm(save=bad).talk["seen"] == [f.talk["seen"][0]]
    bad["talk"]["seen"] = "garbage"
    assert Farm(save=bad).talk["seen"] == []


def test_cut07_old_saves_have_seen_nothing():
    f = Farm("09:00", seed=1)
    old = json.loads(f.save())
    old["talk"].pop("seen", None)
    assert Farm(save=old).talk["seen"] == []
    del old["talk"]
    assert Farm(save=old).talk == {"flags": [], "done": [], "heard": [], "seen": []}


def test_cut08_story_stagings_are_not_played_by_the_farm():
    f = Farm("09:00", seed=1)
    for k, c in CUTS.items():
        if c["trigger"].startswith("story:"):
            assert not cmd(f, cmd="talk", action="cut", node=k)["ok"]
    assert isinstance(cutscenes.staged_story(), dict)
