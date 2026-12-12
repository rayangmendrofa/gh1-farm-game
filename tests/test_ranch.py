"""Browser demo ranch: pens, feeding, cleaning, sickness, production, compost, the pond (RAN)."""
import json

from farmsim.progress import LEVELS, PLOTS, Farm
from farmsim.webdemo import TICKS_PER_MIN


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def hours(f, h, t_out=30.0):
    """Step only the ranch (the PLC and plant are not needed for its rules)."""
    for _ in range(int(h * 60)):
        f.ranch.minute(t_out)


def farm(level_xp=LEVELS[5]):                           # level 6: the coop, the pond and the barn
    f = Farm("10:00", seed=1)
    f.coins, f.xp = 20000, level_xp
    f.tools = ["wrench", "multimeter", "ladder"]
    f.parts = {k: 3 for k in f.parts}
    f.land = list(PLOTS)
    return f


def test_ran01_build_and_stock_the_coop():
    f = Farm("10:00", seed=1)
    f.coins, f.xp = 5000, 0
    r = cmd(f, cmd="build", item="land:coop")
    assert not r["ok"] and "level 4" in r["error"]
    f.xp = LEVELS[3]
    assert "cannot build" in cmd(f, cmd="build", item="pen:coop")["error"], "the west field is not ours yet"
    assert cmd(f, cmd="build", item="land:coop")["ok"] and "coop" in f.land and f.coins == 3500
    assert "Timber" in cmd(f, cmd="build", item="pen:coop")["error"]
    f.parts["lumber"] = 1
    assert cmd(f, cmd="build", item="pen:coop")["ok"] and f.parts["lumber"] == 0
    assert not cmd(f, cmd="animals", action="buy", pen="coop", n=9)["ok"], "the coop holds 8"
    assert cmd(f, cmd="animals", action="buy", pen="coop", n=6)["ok"] and f.coins == 3500 - 2000 - 900 + 100
    assert json.loads(f.state())["farm"]["ranch"]["coop"]["n"] == 6 and "rancher" in f.ach


def test_ran02_fed_hens_lay_and_manure_becomes_compost():
    f = farm()
    cmd(f, cmd="build", item="pen:coop")
    cmd(f, cmd="animals", action="buy", pen="coop", n=6)
    f.run(TICKS_PER_MIN)                                 # the real farm steps the ranch each minute
    assert f.ranch.pens["coop"].feed < 100
    hours(f, 1)
    pen = f.ranch.pens["coop"]
    assert 5.0 < pen.stock <= 6.3 and 70 < pen.feed < 80 and pen.clean < 90
    f.ranch.pens["coop"].manure = 12.0
    coins, tea = f.coins, f.items["tea"]
    r = cmd(f, cmd="animals", action="collect", pen="coop")
    assert r["product"] == "egg" and r["units"] >= 5 and f.coins == coins, "eggs go into the basket"
    assert f.produce["egg"] == r["units"] and r["value"] == r["units"] * 25
    assert f.items["tea"] == tea + 2 and r["tea"] == 2, "12 manure makes 2 compost teas"
    assert not cmd(f, cmd="sell", product="egg", n=99)["ok"]
    s = cmd(f, cmd="sell", product="egg", n=2)
    assert s["coins"] == 50 and f.produce["egg"] == r["units"] - 2 and f.coins == coins + 50
    assert cmd(f, cmd="sell", product="egg", n="all")["sold"] == r["units"] - 2 and f.produce["egg"] == 0


def test_ran03_hunger_dirt_sickness_and_the_vet():
    f = farm()
    cmd(f, cmd="build", item="pen:coop")
    cmd(f, cmd="animals", action="buy", pen="coop", n=2)
    pen = f.ranch.pens["coop"]
    pen.feed = 0.0
    hours(f, 0.5)
    assert pen.stock == 0 and pen.health < 100, "hungry hens do not lay"
    assert cmd(f, cmd="animals", action="feed", pen="coop")["ok"] and pen.feed == 100 and f.parts["grain"] == 2
    pen.clean = 10.0
    f.rng.random = lambda: 0.0                           # the dirty pen gets sick
    hours(f, 1 / 60)
    f.events += f.ranch.events
    assert pen.sick and any(e["type"] == "animal_sick" for e in json.loads(f.state())["farm"]["events"])
    assert cmd(f, cmd="animals", action="treat", pen="coop")["ok"] and not pen.sick and f.parts["vet_kit"] == 2
    cmd(f, cmd="animals", action="clean", pen="coop")
    assert pen.clean == 100
    pen.feed, pen.health = 0.0, 0.02
    hours(f, 1 / 60)
    assert pen.n == 1, "a neglected hen is lost"


def test_ran04_heat_halves_production():
    f = farm()
    cmd(f, cmd="build", item="pen:coop")
    cmd(f, cmd="animals", action="buy", pen="coop", n=6)
    hours(f, 1, t_out=36.0)                              # above the hens' 32 degC
    assert 2.0 < f.ranch.pens["coop"].stock < 3.5


def test_ran05_the_pond_grows_and_is_harvested():
    f = farm()
    cmd(f, cmd="build", item="pen:pond")
    assert cmd(f, cmd="animals", action="buy", pen="pond")["ok"] and f.ranch.pens["pond"].n == 30
    assert not cmd(f, cmd="animals", action="collect", pen="pond")["ok"], "too small yet"
    f.ranch.pens["pond"].stock = 5.99
    hours(f, 0.5)
    xp = f.xp
    r = cmd(f, cmd="animals", action="collect", pen="pond")
    assert r["ok"] and r["units"] == 30 and f.ranch.pens["pond"].n == 0 and f.xp == xp + 30 * 40, "xp: what the catch is worth"
    assert cmd(f, cmd="sell", product="fish", n="all")["coins"] == 30 * 40, "a 0.8 kg catfish fetches 40 coins"


def test_ran06_save_and_load_keep_the_animals():
    f = farm()
    assert cmd(f, cmd="build", item="pen:barn")["ok"]
    cmd(f, cmd="animals", action="buy", pen="barn", n=3)
    f.ranch.pens["barn"].sick = True
    f.ranch.collected["milk"] = 12
    f.produce["milk"] = 7
    g = Farm(save=json.loads(f.save()))
    p = g.ranch.pens["barn"]
    assert (p.n, p.sick, g.ranch.collected["milk"], g.produce["milk"]) == (3, True, 12, 7) and sorted(g.land) == sorted(f.land)


def test_ran07_the_farm_grows_in_every_direction():
    f = Farm("10:00", seed=1)
    f.coins, f.xp = 50000, LEVELS[7]
    assert sorted(f.land_for_sale()) == ["barn", "coop", "gh2", "gh3", "pond"], "next to the homestead and GH-1"
    assert not cmd(f, cmd="build", item="land:pasture")["ok"], "not next to land we own"
    assert "house:1" not in [i["id"] for i in f.shop()], "GH-2 needs its plot first"
    for pl in ("barn", "pasture", "coop", "orchard", "pond", "gh2", "gh3"):
        assert cmd(f, cmd="build", item="land:" + pl)["ok"], pl
    assert "landowner" in f.ach and not f.land_for_sale()
    assert "house:1" in [i["id"] for i in f.shop()]
    f.ranch.build("orchard")
    p = f.ranch.pens["orchard"]
    cmd(f, cmd="animals", action="buy", pen="orchard", n=2)
    p.sick, f.parts["neem"] = True, 1
    assert cmd(f, cmd="animals", action="treat", pen="orchard")["ok"] and f.parts["neem"] == 0, "trees are sprayed"


def test_ran08_a_scratch_a_day():
    f = farm()
    cmd(f, cmd="build", item="land:coop")
    f.ranch.build("coop")
    assert not cmd(f, cmd="animals", action="pet", pen="coop")["ok"], "no hens yet"
    cmd(f, cmd="animals", action="buy", pen="coop", n=2)
    f.ranch.pens["coop"].health = 50.0
    assert cmd(f, cmd="animals", action="pet", pen="coop")["ok"] and f.ranch.pens["coop"].health == 60.0
    assert not cmd(f, cmd="animals", action="pet", pen="coop")["ok"], "once a day"
    f._new_day()
    assert cmd(f, cmd="animals", action="pet", pen="coop")["ok"]
    g = Farm("10:00", save=json.loads(f.save()), seed=1)
    assert g.ranch.pens["coop"].petted, "kept in the save"
