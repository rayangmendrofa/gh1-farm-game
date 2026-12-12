"""Machines and hired hands: each chore handed over for good, until the farm is hands off (MCH)."""
import json

from farmsim.machines import AREAS, KEEP, MACHINES, RESERVE, SELL_HOUR, STAFF
from farmsim.progress import ACH_BONUS, LEVELS, Farm, meta
from farmsim.story import KEEPSAKES


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def rich(seed=1, level=10):
    f = Farm(seed=seed)
    f.xp, f.coins = LEVELS[level - 1], 100000
    return f


def test_mch01_every_machine_and_hand_is_described():
    m = json.loads(meta())
    assert set(m["machines"]) == set(MACHINES) and set(m["staff"]) == set(STAFF)
    for area, *_x in MACHINES.values():
        assert area in AREAS
    for name, job, desc, wage, promise, areas in STAFF.values():
        assert promise in KEEPSAKES and wage > 0 and set(areas) <= set(AREAS)


def test_mch02_machines_are_bought_once_by_level_and_switched_off_and_on():
    f = Farm(seed=1)
    f.coins = 100000
    r = cmd(f, cmd="machine", action="buy", id="sprayer")
    assert not r["ok"] and "level" in r["error"]
    f.xp = LEVELS[MACHINES["sprayer"][4] - 1]
    assert cmd(f, cmd="machine", action="buy", id="sprayer")["ok"] and f.machines == {"sprayer": True}
    assert "first_machine" in f.ach and f.coins == 100000 - MACHINES["sprayer"][3] + ACH_BONUS
    assert not cmd(f, cmd="machine", action="buy", id="sprayer")["ok"], "only one"
    assert cmd(f, cmd="machine", action="toggle", id="sprayer")["on"] is False
    f.xp = LEVELS[9]
    assert "robot" in cmd(f, cmd="machine", action="buy", id="seeder")["error"], "the seeder comes after the harvest robot"
    assert "pen" in cmd(f, cmd="machine", action="buy", id="feeder")["error"]


def test_mch03_the_sprayer_uses_neem_and_says_when_it_runs_out():
    f = rich()
    f.machines["sprayer"] = True
    b = f.houses[0].beds[0]
    b.pest, f.parts["neem"] = True, 1
    f._automate(10)
    assert not b.pest and f.parts["neem"] == 0 and f.auto_log
    b.pest = True
    f._automate(11)
    f._automate(12)
    assert b.pest and sum(e["type"] == "auto_short" and e["what"] == "neem" for e in f.events) == 1, "told once a day"


def test_mch04_float_valves_top_up_low_tanks_from_the_shed():
    f = rich()
    f.machines["doser"] = True
    p = f.houses[0].b.plant
    p.stock["a"] = 0.0
    f.parts["fertilizer"] = 2
    f._automate(9)
    assert p.stock["a"] == p.cfg.stock_l and f.parts["fertilizer"] == 1


def test_mch05_the_auto_seeder_replants_with_a_packet():
    f = rich()
    f.upgrades.append("robot")
    f.machines["seeder"] = True
    b = f.houses[0].beds[0]
    b.days = b.target_days                                  # ripe
    n = f.seeds["kangkung"]
    assert cmd(f, cmd="harvest", house=0, zone=0)["ok"]
    assert b.crop == "kangkung" and f.seeds["kangkung"] == n - 1
    f.seeds["kangkung"] = 0
    b.days = b.target_days
    cmd(f, cmd="harvest", house=0, zone=0)
    assert b.crop is None and any(e["type"] == "auto_short" for e in f.events)


def test_mch06_ranch_machines_feed_clean_and_collect():
    f = rich()
    f.land.append("coop")
    f.parts["lumber"] = 1
    assert cmd(f, cmd="build", item="pen:coop")["ok"]
    assert cmd(f, cmd="animals", action="buy", pen="coop", n=4)["ok"]
    for m in ("feeder", "collector", "scraper"):
        assert cmd(f, cmd="machine", action="buy", id=m)["ok"]
    p = f.ranch.pens["coop"]
    p.feed, p.clean, p.stock = 10.0, 10.0, 3.0
    f.parts["grain"] = 1
    f._automate(10)
    assert p.feed == 100 and p.clean == 100 and f.produce["egg"] == 3 and f.parts["grain"] == 0
    assert f.coverage()["ranch"]


def test_mch07_hands_are_hired_after_their_promise_and_paid_daily():
    f = rich()
    r = cmd(f, cmd="staff", action="hire", who="yuni")
    assert not r["ok"] and "promise" in r["error"]
    f.keeps.append("promise_yuni")
    c = f.coins
    assert cmd(f, cmd="staff", action="hire", who="yuni")["ok"] and f.coins == c - STAFF["yuni"][3] + ACH_BONUS and "first_hire" in f.ach
    f._new_day()
    assert f.paid == ["yuni"]
    f.coins = 0
    f._new_day()
    assert f.paid == [] and any(e["type"] == "staff_unpaid" for e in f.events), "no pay, no work"


def test_mch08_mbak_yuni_finds_and_fixes_a_fault():
    f = rich()
    f.keeps.append("promise_yuni")
    cmd(f, cmd="staff", action="hire", who="yuni")
    f.start_trouble(0, "burst_pipe", "problem")
    f.parts["pipe_kit"] = 1
    f._automate(10)
    assert f.trouble is None and not f.repairs and f.parts["pipe_kit"] == 0
    assert any(e["type"] == "repaired" and e.get("by") == "yuni" for e in f.events)


def test_mch09_pak_halawa_stocks_the_shed_and_sells_the_basket():
    f = rich()
    f.keeps.append("promise_halawa")
    cmd(f, cmd="staff", action="hire", who="halawa")
    f.parts["neem"], f.seeds["kangkung"] = 0, 0
    f._automate(7)
    assert f.parts["neem"] == KEEP and f.seeds["kangkung"] == KEEP, "kangkung is growing in bed 1"
    f.produce["egg"] = 10
    c = f.coins
    f._automate(SELL_HOUR)
    assert f.produce["egg"] == f.keep_back()["egg"] > 0 and f.coins > c, "sold, all but a present and what stories need"
    f.coins = RESERVE
    f.parts["neem"] = 0
    f._automate(7)
    assert f.parts["neem"] == 0, "never spends the farm's last coins"


def test_mch10_hands_off_when_every_area_runs_itself():
    f = rich()
    f.upgrades.append("robot")
    for m in ("sprayer", "doser", "seeder"):
        cmd(f, cmd="machine", action="buy", id=m)
    f.keeps += ["promise_yuni", "promise_halawa"]
    cmd(f, cmd="staff", action="hire", who="yuni")
    assert "hands_off" not in f.ach and not f.coverage()["market"]
    cmd(f, cmd="staff", action="hire", who="halawa")
    assert all(f.coverage().values()) and "hands_off" in f.ach


def test_mch11_machines_and_hands_are_saved():
    f = rich()
    f.machines = {"sprayer": False, "truck": True}
    f.keeps.append("promise_ita")
    cmd(f, cmd="staff", action="hire", who="ita")
    g = Farm(save=json.loads(f.save()))
    assert g.machines == {"sprayer": False, "truck": True} and g.staff == ["ita"] and g.paid == ["ita"]
    d = json.loads(f.save())
    d["machines"], d["staff"] = {"warp_drive": True}, ["nobody"]
    g = Farm(save=d)
    assert g.machines == {} and g.staff == []
