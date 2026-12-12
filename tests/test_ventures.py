"""Endeavours: the empang (a bigger pond, a jetty, a fishing hut) and the petting zoo (VEN)."""
import json

from farmsim.endeavours import ANGLER_FEE, ENDEAVOURS, FISH_CATCH, SCHOOL_DAY, SCHOOL_FEE, SCHOOL_KIDS, ZOO_FEE
from farmsim.progress import ACH_BONUS, LEVELS, SEASON_DAYS, Farm, meta


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def ranch_farm(*pens, level=8):
    f = Farm(seed=1)
    f.xp, f.coins = LEVELS[level - 1], 100000
    for pid in pens:
        f.land.append({"pond": "pond", "barn": "barn"}[pid])
        f.parts.update(lumber=5, pipe_kit=5)
        f.tools += ["wrench", "ladder"]
        assert cmd(f, cmd="build", item="pen:" + pid)["ok"], pid
    return f


def morning(f, day, weather="clear"):
    """Run the visitor count for a given day of the season."""
    f._day = day
    f.today.update(weather=weather, festival=None)
    f.events.clear()
    f._guests()
    return next((e for e in f.events if e["type"] == "guests"), None)


def test_ven01_described_and_locked_in_order():
    m = json.loads(meta())
    assert set(m["ventures"]) == set(ENDEAVOURS)
    f = ranch_farm("pond")
    assert "Ama Dodo" in cmd(f, cmd="venture", action="build", id="jetty")["error"], "needs the empang plan"
    assert "jetty" in cmd(f, cmd="venture", action="build", id="hut")["error"]
    assert "cow barn" in cmd(f, cmd="venture", action="build", id="zoo")["error"]


def test_ven02_the_jetty_doubles_the_pond_and_you_can_fish_once_a_day():
    f = ranch_farm("pond")
    f.keeps.append("empang_plan")
    c = f.coins
    assert cmd(f, cmd="venture", action="build", id="jetty")["ok"] and f.coins == c - ENDEAVOURS["jetty"][3]
    assert "stock" in cmd(f, cmd="venture", action="fish")["error"]
    assert cmd(f, cmd="animals", action="buy", pen="pond")["ok"] and f.ranch.pens["pond"].n == 60
    fish = f.produce["fish"]
    assert cmd(f, cmd="venture", action="fish")["ok"] and f.produce["fish"] == fish + FISH_CATCH
    assert "today" in cmd(f, cmd="venture", action="fish")["error"]
    g = Farm(save=json.loads(f.save()))
    assert g.ranch.pens["pond"].n == 60 and g.ventures == ["jetty"], "a saved big pond keeps all its fish"
    assert "today" in cmd(g, cmd="venture", action="fish")["error"], "a reload keeps today's cast used"


def test_ven03_anglers_pay_by_season_weekend_and_weather():
    f = ranch_farm("pond")
    f.keeps.append("empang_plan")
    for v in ("jetty", "hut"):
        cmd(f, cmd="venture", action="build", id=v)
    assert "host" in f.ach
    assert morning(f, 0) is None, "no fish in the pond, no anglers"
    cmd(f, cmd="animals", action="buy", pen="pond")
    dry_wk, dry_end, wet = morning(f, 0), morning(f, 5), morning(f, 2 * SEASON_DAYS)
    assert dry_wk["hut"] == dry_wk["anglers"] * ANGLER_FEE > 0
    assert dry_end["anglers"] > dry_wk["anglers"] and wet["anglers"] < dry_wk["anglers"]
    assert morning(f, 0, "storm") is None, "nobody fishes in a storm"


def test_ven04_the_petting_zoo_school_trips_and_a_dirty_barn():
    f = ranch_farm("barn")
    assert cmd(f, cmd="venture", action="build", id="zoo")["ok"]
    a = morning(f, 0)
    assert a["visitors"] > 0 and a["school"] == 0
    f.keeps.append("drawings")
    s = morning(f, SCHOOL_DAY)
    assert s["school"] == SCHOOL_KIDS and s["zoo"] == s["visitors"] * ZOO_FEE + SCHOOL_KIDS * SCHOOL_FEE
    f.ranch.pens["barn"].clean = 10
    assert morning(f, 0)["visitors"] < a["visitors"], "a dirty barn keeps people away"
    f.ranch.pens["barn"].clean = 100
    f.guests["visitors"] = 199
    morning(f, 1)
    assert "zookeeper" in f.ach


def test_ven05_pak_budi_pays_half():
    f = ranch_farm("barn")
    f.keeps.append("budi_partner")
    c = f.coins
    assert cmd(f, cmd="venture", action="build", id="zoo")["ok"] and f.coins == c - ENDEAVOURS["zoo"][3] // 2
    assert json.loads(f.state())["farm"]["venture_cost"]["hut"] == ENDEAVOURS["hut"][3] // 2
