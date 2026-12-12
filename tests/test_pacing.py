"""The pacing redesign: value-based xp and its save migration, village projects, friendship from shared work,
the gift reserve, the market's hot beds and the day-one watering timer (PACE)."""
import json

import pytest

from farmsim.machines import GIFT_KEEP
from farmsim.progress import (ACTIVITY_PTS, HEART_XP, LEVELS, OLD_LEVELS, START_MAX_INT, Farm, meta, migrate_xp,
                              sp_default)
from farmsim.projects import HARBOUR_FISH_K, PROJECT_PTS, PROJECT_XP_K, PROJECTS
from farmsim.story import CHAPTERS


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def old_save(xp, **extra):
    """A save from before the value-based xp: no "xpv" key, xp counted in kg."""
    d = json.loads(Farm("10:30", seed=1).save())
    del d["xpv"]
    d.update(xp=xp, **extra)
    return d


def test_pace01_migration_keeps_the_level_and_the_way_through_it():
    for old in (0, 600, 1200, 2600, 9999, 55000, 159999):
        lv = sum(1 for t in OLD_LEVELS if old >= t)
        new = migrate_xp(old)
        assert sum(1 for t in LEVELS if new >= t) == lv, old
        if lv < len(LEVELS):
            frac = (old - OLD_LEVELS[lv - 1]) / (OLD_LEVELS[lv] - OLD_LEVELS[lv - 1])
            assert (new - LEVELS[lv - 1]) / (LEVELS[lv] - LEVELS[lv - 1]) == pytest.approx(frac), old
    assert migrate_xp(2600) == pytest.approx(2600 + 0.5 * (20000 - 2600)), "halfway through level 2 stays halfway"
    assert migrate_xp(200000) == pytest.approx(200000 * LEVELS[-1] / OLD_LEVELS[-1]), "past the top: scaled"
    g = Farm(save=old_save(2600))
    assert g.level == 2 and g.xp == pytest.approx(migrate_xp(2600))
    d = json.loads(g.save())
    assert d["xpv"] == 2 and d["v"] == 2
    h = Farm(save=d)
    assert h.xp == pytest.approx(g.xp), "a migrated save is not migrated twice"
    assert Farm(save=old_save(50000)).level == sum(1 for t in OLD_LEVELS if 50000 >= t)


def test_pace02_crops_already_grown_stay_open_when_they_move_up_a_level():
    f = Farm(save=old_save(1500, crops_done=["kangkung", "chili", "tomato"]))
    assert f.level == 2
    assert f.crop_lock("tomato") == "", "grown before: grandfathered"
    assert f.crop_lock("longbean") == "needs level 4", "never grown: waits for its level"


def test_pace03_xp_comes_from_value_friends_and_repairs():
    f = Farm("10:30", seed=3)
    xp = f.xp
    f.friends["sari"] = 2
    cmd(f, cmd="neighbour", action="talk", who="sari")   # the third point is a heart
    assert f.hearts("sari") == 1 and f.xp == xp + HEART_XP
    f.gain_xp(LEVELS[1] - f.xp)
    ev = json.loads(f.state())["farm"]["events"]
    assert f.level == 2 and any(e["type"] == "level" and e["level"] == 2 for e in ev), "one door for every xp source"


def test_pace04_village_projects_fund_lock_and_befriend():
    f = Farm("10:30", seed=1)
    m = json.loads(meta())
    assert [p["id"] for p in m["projects"]] == list(PROJECTS) and m["harbour_fish_k"] == list(HARBOUR_FISH_K)
    assert all(len(p["stages"]) == 3 and all(s["desc"] for s in p["stages"]) for p in m["projects"])
    assert f.project_lock("well") == "needs level 5"
    assert not cmd(f, cmd="project", id="well")["ok"]
    assert not cmd(f, cmd="project", id="castle")["ok"], "no such project"
    f.coins, f.xp = 1_000_000, LEVELS[4]
    s = json.loads(f.state())["farm"]
    assert s["project_locks"]["well"] == "" and s["project_locks"]["school"] == "needs level 6"
    c0, x0 = f.coins, f.xp
    r = cmd(f, cmd="project", id="well")
    assert r["ok"] and r["tier"] == 1 and f.projects == {"well": 1}
    cost = PROJECTS["well"][2][0][0]
    assert f.coins == c0 - cost and f.xp >= x0 + cost * PROJECT_XP_K
    assert all(f.friends[w] == PROJECT_PTS for w in PROJECTS["well"][1]), "a heart for every patron"
    ev = [e for e in json.loads(f.state())["farm"]["events"] if e["type"] == "project"]
    assert ev and ev[0]["id"] == "well" and ev[0]["tier"] == 1 and not ev[0]["done"] and ev[0]["thanks"][0] in PROJECTS["well"][1]
    assert "level 6" in cmd(f, cmd="project", id="well")["error"], "the next stage waits for its level"
    f.xp = LEVELS[-1]
    cmd(f, cmd="project", id="well")
    before = dict(f.friends)
    assert cmd(f, cmd="project", id="well")["tier"] == 3
    assert all(f.friends[w] == min(30, before[w] + 2 * PROJECT_PTS) for w in PROJECTS["well"][1]), "the last stage counts twice"
    assert f.project_lock("well") == "finished" and not cmd(f, cmd="project", id="well")["ok"]
    f.coins = 0
    assert not cmd(f, cmd="project", id="road")["ok"], "too dear"


def test_pace05_projects_save_load_and_feed_the_story_and_the_harbour():
    f = Farm("10:30", seed=1)
    f.coins, f.xp = 1_000_000, LEVELS[-1]
    fish = f.unit_price("fish")
    for pid in ("harbour", "harbour", "road"):
        assert cmd(f, cmd="project", id=pid)["ok"]
    assert f.unit_price("fish") == pytest.approx(fish * HARBOUR_FISH_K[2]), "the slipway and the ice house raise the fish price"
    met = lambda n: f._need(n)[0] >= f._need(n)[1]        # noqa: E731
    assert met(("projects", 3)) and not met(("projects", 4))
    assert met(("project", "harbour", 2)) and not met(("project", "road", 3))
    g = Farm(save=json.loads(f.save()))
    assert g.projects == {"harbour": 2, "road": 1}
    d = json.loads(f.save())
    d["projects"] = {"harbour": 9, "road": -2, "castle": 1, "well": "lots"}
    assert Farm(save=d).projects == {"harbour": 3, "road": 0}, "clamped, unknown ones dropped"
    d["projects"] = ["harbour"]
    assert Farm(save=d).projects == {}
    kinds = {n[0] for ch in CHAPTERS for n in ch["needs"]}
    assert {"projects", "project"} <= kinds, "the notebook's last pages ask for village projects"


def test_pace06_shared_work_counts_as_friendship():
    f = Farm("10:30", seed=4)
    c0 = f.coins
    r = cmd(f, cmd="neighbour", action="activity", who="hendra")
    assert r["ok"] and f.coins == c0 + 80 and f.friends["hendra"] == ACTIVITY_PTS, "sorting stock pays and makes a friend"
    cmd(f, cmd="neighbour", action="activity", who="dodo")
    assert f.friends["dodo"] == ACTIVITY_PTS


def test_pace07_the_truck_and_the_manager_keep_a_present_back():
    f = Farm("10:30", seed=1)
    base = f.keep_back()
    assert base["egg"] >= GIFT_KEEP and base["fish"] >= GIFT_KEEP, "something a villager likes stays in the basket"
    f.favour = {"who": "darto", "product": "milk", "n": 5, "got": 1, "due": 5, "coins": 200}
    assert f.keep_back()["milk"] == base["milk"] + 4, "and whatever a favour still needs"


def test_pace08_the_market_pays_high_for_two_beds_and_never_for_a_lone_crop():
    f = Farm("10:30", seed=1)
    f.xp, f.crops_done = LEVELS[3], ["kangkung", "chili"]
    f.today["hot"], f.today["hot_left"], f.today["glut"] = "kangkung", 2, None
    assert f.price_mult("kangkung") == 1.8
    for z in (0, 1):
        f.houses[0].beds[z].plant("kangkung")
        f.houses[0].beds[z].days = f.houses[0].beds[z].target_days
        cmd(f, cmd="harvest", house=0, zone=z)
    assert f.today["hot_left"] == 0 and f.price_mult("kangkung") == 1.0, "the buyers had their fill"


def test_pace09_day_one_waters_on_a_short_timer_until_the_sun_sensor():
    f = Farm("10:30", seed=1)
    assert f.houses[0].b.vm["SP_MAX_INT"] == START_MAX_INT
    f.coins = 5000
    assert cmd(f, cmd="build", item="up:solar")["ok"], "the starter kit holds the sensor's cable and tool"
    assert f.houses[0].b.vm["SP_MAX_INT"] == sp_default("SP_MAX_INT")
    assert Farm(save=json.loads(f.save())).houses[0].b.vm["SP_MAX_INT"] == sp_default("SP_MAX_INT")
