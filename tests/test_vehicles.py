"""Vehicles, Gawalo and the ending: the motorbike, the car, the city trip, and the drive to the airport (VEH)."""
import json

from farmsim.progress import LEVELS, SEASON_DAYS, Farm
from farmsim.projects import PROJECTS
from farmsim.story import CHAPTERS
from farmsim.vehicles import CITY_MARKET_K, NENEK_GIFT, VEHICLES, WEEK_DAYS, WHOLESALE_PACK


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def rich(level=10):
    f = Farm(seed=1)
    f.xp, f.coins = LEVELS[level - 1], 500000
    return f


def story_done(f):
    """The plot's part of the last page: Papa called, the deposit paid back alone, the beach kept and its share paid."""
    for x in ("papa_called", "deposit_self", "ladu_beach"):
        f.flag(x)
    f.plot["funds"] += ["pantai_penyu"]


def hands_off(f):
    f.upgrades.append("robot")
    f.machines = {"sprayer": True, "doser": True, "seeder": True}
    f.staff = ["yuni", "halawa"]
    assert all(f.coverage().values())


def test_veh01_the_bike_needs_riding_lessons_the_car_level_10():
    f = rich(9)
    assert "riding" in cmd(f, cmd="vehicle", id="bike")["error"]
    assert "level 10" in cmd(f, cmd="vehicle", id="car")["error"]
    f.keeps.append("ride")
    c = f.coins
    assert cmd(f, cmd="vehicle", id="bike")["ok"] and f.vehicles == ["bike"] and "biker" in f.ach
    assert f.coins < c - VEHICLES["bike"][2] + 1000, "paid for it (plus an achievement bonus)"
    assert not cmd(f, cmd="vehicle", id="bike")["ok"]


def test_veh02_gunungsitoli_needs_the_car():
    f = rich()
    assert "car" in cmd(f, cmd="city", action="market")["error"]
    cmd(f, cmd="vehicle", id="car")
    f.produce["egg"] = 10
    c, price = f.coins, f.unit_price("egg")
    r = cmd(f, cmd="city", action="market")
    assert r["ok"] and f.produce["egg"] == 0 and abs(f.coins - c - 10 * price * CITY_MARKET_K) < 1
    f.produce["egg"] = 1
    assert "today" in cmd(f, cmd="city", action="market")["error"], "the big market once a day"


def test_veh03_nenek_once_a_season_and_the_wholesaler():
    f = rich()
    cmd(f, cmd="vehicle", id="car")
    tea = f.items["tea"]
    assert cmd(f, cmd="city", action="nenek")["ok"] and f.items["tea"] == tea + NENEK_GIFT[0][2]
    assert "season" in cmd(f, cmd="city", action="nenek")["error"]
    f._day += SEASON_DAYS
    assert cmd(f, cmd="city", action="nenek")["ok"]
    n = f.seeds["kangkung"]
    r = cmd(f, cmd="city", action="seeds", crop="kangkung")
    assert r["ok"] and f.seeds["kangkung"] == n + WHOLESALE_PACK and r["paid"] < f.seed_price("kangkung") * WHOLESALE_PACK
    assert cmd(f, cmd="city", action="seeds", crop="kangkung")["ok"], "the wholesaler: as often as you like"
    assert "heirloom" in cmd(f, cmd="city", action="seeds", crop="vanilla")["error"]


def test_veh04_the_last_page_is_yours_to_turn():
    f = rich()
    f.keeps.append("notebook")
    f.chapter = len(CHAPTERS) - 1
    assert not cmd(f, cmd="story", action="leave")["ok"]
    hands_off(f)
    f.projects = {p: 3 for p in PROJECTS}                # the south road tarred, and the village built
    cmd(f, cmd="vehicle", id="car")
    f._turn_page()
    assert f.chapter == len(CHAPTERS) - 1, "the drive to the airport waits for you"
    assert "airport" in cmd(f, cmd="story", action="chapter")["error"], "only the drive turns the last page"
    assert not cmd(f, cmd="story", action="leave")["ok"], "and the story's own needs: Papa, the beach"
    story_done(f)
    assert cmd(f, cmd="story", action="leave")["ok"]
    assert f.ended and f.chapter == len(CHAPTERS) and "l7" in f.letters and "come_back" in f.ach
    end = next(e for e in f.events if e["type"] == "chapter_done" and e.get("ending"))
    assert len(end["scene"]) == len(end["panels"]) and end["card"][0] == "GH-1 runs on." and f.plot["days"]["ended"] == f._day
    g = Farm(save=json.loads(f.save()))
    assert g.ended and g.vehicles == ["car"]


def test_veh05_pak_halawas_weekly_report_after_the_ending():
    f = rich()
    f.keeps.append("notebook")
    f.chapter = len(CHAPTERS) - 1
    hands_off(f)
    f.projects = {p: 3 for p in PROJECTS}
    cmd(f, cmd="vehicle", id="car")
    story_done(f)
    assert cmd(f, cmd="story", action="leave")["ok"]
    f.plot["funds"].remove("pantai_penyu")              # no turtle nights in this sum (STY tests count them)
    f.coins += 1234
    f._day = WEEK_DAYS * 3 - 1
    f.events.clear()
    f._new_day()
    assert not any(e["type"] == "weekly" for e in f.events), "only once a week"
    f._day += 1
    f._new_day()
    rep = next(e for e in f.events if e["type"] == "weekly")
    assert 900 < rep["earned"] < 1234 and f.week_from == f.coins, "the 1234 coins, less two days' wages"
    assert rep["n"] == 3 and rep["hh_mm"] == "06:30" and rep["kg"] == 0 and rep["bit"]
