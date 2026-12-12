"""Browser demo progress layer: coins, levels, building, upgrades, market, problems and repairs, save (PRG)."""
import json

from farmsim.progress import CLEAN_FIX_XP, FIX, GROUPS, LEVELS, REPAIR_XP, Farm, meta
from farmsim.decor import DECOR
from farmsim.webdemo import TICKS_PER_MIN, WEB_FAULTS


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def ripen(f, house, zone):
    bed = f.houses[house].beds[zone]
    bed.days = bed.target_days


def stock_up(f, n=5):
    f.tools = ["wrench", "multimeter", "ladder"]
    f.parts = {k: n for k in f.parts}


def test_prg01_new_farm_starts_simple():
    f = Farm("10:30", seed=1)
    s = json.loads(f.state())
    h = s["houses"][0]
    assert [z["locked"] for z in h["zones"]] == [False, False, True, True]
    assert h["zones"][0]["crop"] == "kangkung" and s["farm"]["level"] == 1
    assert s["farm"]["crops"] == ["kangkung"] and s["farm"]["crop_locks"]["chili"] == "harvest water spinach first"
    assert s["farm"]["tools"] == ["wrench", "multimeter"] and s["farm"]["parts"]["drippers"] == 1, "starter kit"
    assert s["farm"]["parts"]["fertilizer"] == 1 and s["farm"]["parts"]["cable"] == 1
    assert not cmd(f, cmd="plant", house=0, zone=2, crop="kangkung")["ok"], "bed 3 is not built"
    assert not cmd(f, cmd="plant", house=0, zone=1, crop="chili")["ok"], "chili comes after a kangkung harvest"
    assert cmd(f, cmd="plant", house=0, zone=1, crop="kangkung")["ok"]
    vm = f.houses[0].b.vm
    assert vm["SP_ZONE_EN"] == 0b11
    assert (vm["SP_COOL_T"], vm["SP_SCREEN_RAD"], vm["SP_RAD_SUM"]) == (400, 1000, 300), "hardware not installed"
    assert not cmd(f, cmd="setpoint", house=0, name="SP_COOL_T", value=30)["ok"]
    assert sorted(GROUPS["water"] + GROUPS["beds"] + GROUPS["feed"] + GROUPS["climate"]) == sorted(WEB_FAULTS)
    assert sorted(FIX) == sorted(WEB_FAULTS), "every fault has a repair"
    m = json.loads(meta())
    assert len(m["achievements"]) == 57 and len(m["upgrades"]) == 7 and len(m["cosmetics"]) == 30 + len(DECOR)   # 30: with the GH-1 door's names


def test_prg02_harvest_pays_and_unlocks():
    f = Farm("10:30", seed=1)
    ripen(f, 0, 0)
    r = cmd(f, cmd="harvest", house=0, zone=0)
    assert r["kg"] > 0 and r["coins"] == round(r["kg"] * 0.6)
    assert r["xp"] == round(r["kg"] * 0.6 * 2), "xp is what the harvest is worth, double for a crop's first harvest"
    s = json.loads(f.state())["farm"]
    assert s["harvests"] == 1 and "first_harvest" in s["ach"]
    assert not any(e["type"] == "unlock" for e in s["events"]), "amaranth and chili wait for level 2"
    assert json.loads(f.state())["farm"]["events"] == [], "events are sent once"
    f.xp = LEVELS[1] - 1
    cmd(f, cmd="plant", house=0, zone=0, crop="kangkung")
    ripen(f, 0, 0)
    cmd(f, cmd="harvest", house=0, zone=0)
    ev = json.loads(f.state())["farm"]["events"]
    assert any(e["type"] == "level" and e["level"] == 2 and e["house"] == "Hut with a porch" for e in ev)
    assert {"type": "unlock", "crops": ["amaranth", "chili"]} in ev, "level 2 opens the next crops"


def test_prg03_builds_need_parts_and_a_roadblock_needs_a_repair():
    f = Farm("10:30", seed=1)
    f.tools = ["wrench"]                                 # leave the starter multimeter at home: the repair needs it
    assert not cmd(f, cmd="build", item="bed:0:2")["ok"], "no coins yet"
    f.coins = 5000
    assert cmd(f, cmd="build", item="bed:0:2")["built"] == "bed:0:2" and f.coins == 4200
    assert f.parts["drippers"] == 0, "the bed used the dripper kit"
    f.xp = LEVELS[1]
    r = cmd(f, cmd="build", item="bed:0:3")
    assert not r["ok"] and "Dripper kit" in r["error"]
    assert cmd(f, cmd="buy", item="drippers")["ok"] and f.coins == 4120
    r = cmd(f, cmd="build", item="bed:0:3")
    assert r["roadblock"] and f.houses[0].challenge["fault"] == "p201_trip" and f.open_beds[0] == 3
    f.run(40)
    assert json.loads(f.state())["houses"][0]["field"]["pump_trip"], "the problem shows in the field"
    cmd(f, cmd="challenge", action="answer", fault="z3_clogged")         # wrong: fixed for you, no build
    assert f.trouble is None and not f.repairs and f.open_beds[0] == 3
    assert "p201_trip" not in f.houses[0].b.plant.faults
    cmd(f, cmd="build", item="bed:0:3")
    r = cmd(f, cmd="challenge", action="answer", fault="p201_trip")
    assert r["result"]["correct"] and f.open_beds[0] == 3, "found, but not repaired yet"
    assert "p201_trip" in f.houses[0].b.plant.faults and f.repairs[0]["fault"] == "p201_trip"
    r = cmd(f, cmd="repair", house=0, fault="p201_trip")
    assert not r["ok"] and "Multimeter" in r["error"]
    cmd(f, cmd="buy", item="multimeter")
    coins = f.coins
    assert cmd(f, cmd="repair", house=0, fault="p201_trip")["ok"]
    assert f.open_beds[0] == 4 and "p201_trip" not in f.houses[0].b.plant.faults and f.parts["drippers"] == 0
    assert f.coins == coins - 2000 + 2 * 100, "built on repair, plus handy and full house"
    assert {"detective", "sharp_eye", "handy", "full_house"} <= set(f.ach)


def test_prg04_second_greenhouse_runs_the_same_program():
    f = Farm("10:30", seed=1)
    f.coins, f.xp, f.cleared = 20000, LEVELS[4], ["house:1"]
    f.land.append("gh2")                                 # GH-2 stands on its own plot
    assert "Ladder" in cmd(f, cmd="build", item="house:1")["error"]
    stock_up(f)
    assert cmd(f, cmd="build", item="house:1")["built"] == "house:1"
    assert len(f.houses) == 2 and "scale_out" in f.ach
    assert f.houses[1].b.vm is not f.houses[0].b.vm and f.houses[1].park == f.houses[0].park
    cmd(f, cmd="plant", house=1, zone=0, crop="kangkung")
    f.run(40)
    s = json.loads(f.state())
    assert s["houses"][1]["zones"][0]["crop"] == "kangkung" and s["houses"][0]["zones"][0]["crop"] == "kangkung"
    assert f.houses[0].ticks == f.houses[1].ticks
    assert not cmd(f, cmd="weather", scenario="storm")["ok"], "the weather follows the seasons"
    assert len({h.b.plant.weather.scenario for h in f.houses}) == 1, "one sky over the farm"


def test_prg05_upgrades_unpark_the_plc_functions():
    f = Farm("10:30", seed=1)
    f.coins, f.xp = 20000, LEVELS[4]
    assert "Ladder" in cmd(f, cmd="build", item="up:net")["error"]
    stock_up(f, 1)
    for u in ("solar", "net", "film", "cool"):
        assert cmd(f, cmd="build", item="up:" + u)["built"] == "up:" + u
    assert f.parts["cable"] == 0 and f.parts["pipe_kit"] == 0
    vm = f.houses[0].b.vm
    assert vm["SP_RAD_SUM"] == 130 and vm["SP_SCREEN_RAD"] == 650 and vm["SP_COOL_T"] == 340
    assert f.houses[0].park == {"SP_VPD_FOG": 2.5} and f.houses[0].b.plant.cfg.transmissivity == 0.75
    assert cmd(f, cmd="setpoint", house=0, name="SP_COOL_T", value=31)["ok"] and "tuner" in f.ach


def test_prg06_items_and_robot():
    f = Farm("10:30", seed=1)
    assert not cmd(f, cmd="use", item="tea")["ok"]
    f.coins = 5000
    f.houses[0].beds[0].health = 50
    cmd(f, cmd="buy", item="tea")
    cmd(f, cmd="use", item="tea")
    assert f.houses[0].beds[0].health == 80 and f.items["tea"] == 0
    cmd(f, cmd="buy", item="lamp")
    cmd(f, cmd="use", item="lamp")
    f.run(20)
    assert f.houses[0].light_floor == 0.6 and json.loads(f.state())["farm"]["boosts"]["lamp"] > 300
    cmd(f, cmd="buy", item="market")
    cmd(f, cmd="use", item="market")
    f.upgrades.append("robot")
    ripen(f, 0, 0)
    f.run(TICKS_PER_MIN)
    ev = [e for e in json.loads(f.state())["farm"]["events"] if e["type"] == "auto_harvest"]
    assert ev and ev[0]["coins"] == round(ev[0]["kg"] * 0.6 * 1.5) and f.houses[0].beds[0].crop is None


def test_prg07_problems_are_found_then_repaired():
    f = Farm("10:59", seed=4)
    f.harvests = 1
    f.rng.random = lambda: 0.0                           # a problem every hour
    f.run(2 * TICKS_PER_MIN)
    tr = f.trouble
    assert tr and tr["kind"] == "problem"
    hi, fault = tr["house"], f.houses[tr["house"]].challenge["fault"]
    r = cmd(f, cmd="challenge", action="answer", fault=fault)
    assert r["result"]["correct"] and f.trouble is None and fault in f.houses[hi].b.plant.faults
    f.houses[0].b.plant.set_clock("11:59")
    f.run(2 * TICKS_PER_MIN)
    assert f.trouble is None, "no new problem while a repair is waiting"
    stock_up(f)
    coins = f.coins
    assert cmd(f, cmd="repair", house=hi, fault=fault)["ok"]
    assert f.coins == coins + 150 + 100 and fault not in f.houses[hi].b.plant.faults and not f.repairs
    f.start_trouble(0, "burst_pipe", "problem")
    cmd(f, cmd="challenge", action="answer", fault="burst_pipe")
    f.coins = 300
    assert cmd(f, cmd="repair", house=0, fault="burst_pipe", hire=True)["ok"] and f.coins == 50
    f.start_trouble(0, "acid_empty", "problem")
    f.coins = 50
    cmd(f, cmd="challenge", action="answer", fault="p201_trip")
    assert f.coins == 0 and "acid_empty" not in f.houses[0].b.plant.faults, "a wrong guess: the technician fixes it"
    cmd(f, cmd="problems", on=False)
    f.houses[0].b.plant.set_clock("12:59")
    f.run(2 * TICKS_PER_MIN)
    assert f.trouble is None


def test_prg08_cosmetics():
    f = Farm("10:30", seed=1)
    assert not cmd(f, cmd="cosmetic", id="paint:red")["ok"]
    f.coins = 1000
    assert cmd(f, cmd="cosmetic", id="paint:red")["ok"] and f.style["paint"] == "red"
    assert "stylish" in f.ach and f.coins == 1000 - 500 + 100
    cmd(f, cmd="cosmetic", id="paint:white")
    cmd(f, cmd="cosmetic", id="paint:red")
    assert f.style["paint"] == "red" and f.coins == 600, "owned: wearing it again is free"
    cmd(f, cmd="cosmetic", id="decor:flag")
    cmd(f, cmd="cosmetic", id="decor:flag")
    assert f.style["decor"] == [] and "decor:flag" in f.owned


def test_prg09_save_and_load():
    f = Farm("10:30", seed=1)
    f.coins, f.xp, f.ach, f.upgrades, f.items["bees"] = 1234, LEVELS[1], ["tuner"], ["net"], 2
    f.tools, f.parts["cable"] = ["wrench", "ladder"], 3
    f.owned.append("outfit:pajama")
    f.style["outfit"] = "pajama"
    cmd(f, cmd="plant", house=0, zone=1, crop="kangkung")
    f.houses[0].beds[1].days, f.houses[0].beds[1].health = 7.5, 80
    f.start_trouble(0, "z4_leak", "problem")
    cmd(f, cmd="challenge", action="answer", fault="z4_leak")
    g = Farm(save=json.loads(f.save()))
    assert (g.coins, g.level, g.ach[0], g.open_beds, g.upgrades, g.items["bees"]) == (1434, 2, "tuner", [2], ["net"], 2)
    assert g.tools == ["wrench", "ladder"] and g.parts["cable"] == 3 and g.style["outfit"] == "pajama"
    assert g.repairs[0]["fault"] == "z4_leak" and "z4_leak" in g.houses[0].b.plant.faults, "still broken"
    b = g.houses[0].beds[1]
    assert (b.crop, b.days, b.health) == ("kangkung", 7.5, 80)
    assert g.houses[0].b.vm["SP_ZONE_EN"] == 0b11 and g.houses[0].b.vm["SP_SCREEN_RAD"] == 650


def test_prg13_ten_levels_grow_the_farmhouse_and_bring_gifts():
    from farmsim.progress import HOUSE_STAGES, LEVEL_REWARDS, LEVELS
    assert len(LEVELS) == len(HOUSE_STAGES) == 10 and list(LEVELS) == sorted(LEVELS)
    f = Farm("10:30", seed=1)
    f.owned.append("decor:flag")                         # already bought: the level 5 gift is skipped, not doubled
    f.xp = LEVELS[8] - 1
    f.houses[0].beds[0].plant("vanilla")
    ripen(f, 0, 0)
    cmd(f, cmd="harvest", house=0, zone=0)               # a first vanilla harvest: from level 8 to 9 in one go
    assert f.level == 9
    f.xp = LEVELS[9] - 1
    f.houses[0].beds[0].plant("kangkung")
    ripen(f, 0, 0)
    cmd(f, cmd="harvest", house=0, zone=0)
    assert f.level == 10 and "grand_home" in f.ach
    f2 = Farm("10:30", seed=1)
    f2.owned.append("decor:flag")
    f2.xp = LEVELS[-1]
    f2._levelled(1)
    ev = [e for e in json.loads(f2.state())["farm"]["events"] if e["type"] == "level"]
    assert [e["level"] for e in ev] == list(range(2, 11)) and ev[-1]["house"] == "Grand joglo homestead"
    assert [e["gift"] for e in ev if e["level"] == 5] == [None], "no second flag"
    assert set(LEVEL_REWARDS.values()) - {"decor:flag"} <= set(f2.owned) and f2.owned.count("decor:flag") == 1
    s = json.loads(f2.state())["farm"]
    assert s["level"] == 10 and s["level_to"] is None
    old = json.loads(Farm("10:30", seed=1).save())
    old["xp"] = 4000                                     # an older save at level 3, from before the gifts (and the new xp)
    del old["xpv"]
    g = Farm(save=old)
    assert {"decor:flowers", "path:brick"} <= set(g.owned) and "paint:green" not in g.owned


def test_prg12_long_crops_pay_more_per_day():
    from farmsim.crops import CROPS
    from farmsim.progress import PRICE
    per_day = lambda c: CROPS[c]["variants"][0][2] * PRICE[c] / CROPS[c]["variants"][0][1]   # noqa: E731
    assert all(CROPS[c]["variants"][0][1] >= 85 for c in ("rice", "corn", "ginger", "cassava", "sugarcane"))
    assert per_day("sugarcane") > per_day("ginger") > per_day("tomato"), "patience pays"
    f = Farm("10:30", seed=1)
    f.xp, f.crops_done = LEVELS[5], ["kangkung", "amaranth", "pakchoi", "shallot"]
    f._check_unlocks()
    assert "rice" in f.crops_open() and f.crop_lock("sugarcane") == "harvest strawberry first"


def test_prg10_crop_tree_and_upgrade_tree():
    f = Farm("10:30", seed=1)
    f.coins, f.xp, f.crops_done = 50000, LEVELS[5], ["kangkung", "chili"]
    f._check_unlocks()
    f.state()                                            # send the events so far
    assert f.crops_open() == ["kangkung", "amaranth", "chili", "tomato", "longbean"], "level alone is not enough"
    assert f.crop_lock("cucumber") == "needs light-sum watering" and f.crop_lock("melon") == "harvest cucumber first"
    stock_up(f)
    r = cmd(f, cmd="build", item="up:fog")
    assert not r["ok"] and "Pad-and-fan cooling" in r["error"], "fogging comes after cooling"
    assert not cmd(f, cmd="build", item="up:cool")["ok"], "cooling comes after the shade net"
    for u in ("net", "cool", "solar", "fog"):
        assert cmd(f, cmd="build", item="up:" + u)["ok"], u
    ev = [e for e in json.loads(f.state())["farm"]["events"] if e["type"] == "unlock"]
    assert [c for e in ev for c in e["crops"]] == ["lettuce", "cucumber"]
    assert f.crop_lock("strawberry") == "harvest lettuce first"
    m = json.loads(meta())
    assert {n["id"] for n in m["up_tree"]} == {u for u in ("multimeter", "ladder", "wrench")} | {u["id"] for u in m["upgrades"]}
    assert all(n["after"] in [c["id"] for c in m["crop_tree"]] for n in m["crop_tree"] if n["after"])


def test_prg11_dynamic_days_market_orders_pests_and_birds():
    f = Farm("17:30", seed=2)
    f.harvests, f.coins = 1, 1000
    f.rng.random = lambda: 0.0                           # every chance comes up
    f.forecast[0] = {"weather": "clear", "heat": True}   # tomorrow: a dry-season heatwave
    cmd(f, cmd="skip_night")
    f.run(20)                                            # the farm notices the new day
    ev = [e for e in json.loads(f.state())["farm"]["events"] if e["type"] == "new_day"][0]
    assert ev["weather"] == "clear" and ev["heat"] and f.houses[0].b.plant.weather.heat == 4.0, "a heatwave"
    assert ev["hot"] is None and f.price_mult("kangkung") == 1.0, "a lone crop never swings in price"
    o = f.order
    assert o and o["crop"] == "kangkung" and o["kg"] >= 600 and o["due"] == f._day + 3
    f.houses[0].b.plant.set_clock("10:59")
    ripen(f, 0, 0)
    cmd(f, cmd="plant", house=0, zone=1, crop="kangkung")
    f.run(2 * TICKS_PER_MIN)
    ev = json.loads(f.state())["farm"]["events"]
    assert any(e["type"] == "pest" for e in ev) and f.houses[0].beds[1].pest, "pests on the growing bed"
    assert not cmd(f, cmd="spray", house=0, zone=1)["ok"], "needs neem oil"
    cmd(f, cmd="buy", item="neem")
    assert cmd(f, cmd="spray", house=0, zone=1)["ok"] and not f.houses[0].beds[1].pest and "pest_control" in f.ach
    o["kg"], coins, n_ach = 100, f.coins, len(f.ach)
    f.favour = None                                      # a neighbour's request would pay for this harvest too
    r = cmd(f, cmd="harvest", house=0, zone=0)
    assert f.order is None and "trader" in f.ach
    assert f.coins == coins + r["coins"] + o["bonus"] + 100 * (len(f.ach) - n_ach), "harvest, bonus and awards"
    f.houses[0].beds[0].plant("tomato")
    ripen(f, 0, 0)
    f.houses[0].b.plant.set_clock("11:59")
    f.run(2 * TICKS_PER_MIN)
    assert f.houses[0].beds[0].health == 85, "birds pecked the ripe tomatoes"
    f.style["decor"].append("decor:scarecrow")
    f.houses[0].b.plant.set_clock("12:59")
    f.run(2 * TICKS_PER_MIN)
    assert f.houses[0].beds[0].health == 85, "the scarecrow keeps them off"


def test_prg14_refills_take_a_sack_and_watering_needs_a_built_bed():
    f = Farm("10:30", seed=1)
    f.parts["fertilizer"] = 0
    f.houses[0].b.plant.stock["a"] = 20.0
    assert "Fertilizer" in cmd(f, cmd="refill", house=0, tank="a")["error"]
    f.parts["fertilizer"] = 1
    assert cmd(f, cmd="refill", house=0, tank="a")["ok"] and f.parts["fertilizer"] == 0
    assert f.houses[0].b.plant.stock["a"] == f.houses[0].b.plant.cfg.stock_l
    assert not cmd(f, cmd="water", house=0, zone=2)["ok"], "bed 3 is not built"
    assert cmd(f, cmd="water", house=0, zone=0)["ok"]


def test_prg15_a_clean_fix_in_the_repair_game_earns_xp():
    f = Farm("10:30", seed=2)
    stock_up(f)
    for fault, clean, hire, gain in (("burst_pipe", True, False, REPAIR_XP + CLEAN_FIX_XP), ("p201_trip", False, False, REPAIR_XP),
                                     ("acid_empty", True, True, 0)):
        f.start_trouble(0, fault, "practice")
        assert cmd(f, cmd="challenge", action="answer", fault=fault)["result"]["correct"]
        f.coins, xp = 1000, f.xp
        r = cmd(f, cmd="repair", house=0, fault=fault, clean=clean, hire=hire)
        assert r["ok"] and r["xp"] == gain and f.xp == xp + gain, fault
        assert fault not in f.houses[0].b.plant.faults and not f.repairs


def test_prg16_neighbours_visit_befriend_and_build():
    f = Farm("10:30", seed=3)
    s = json.loads(f.state())["farm"]
    assert s["today"]["visitor"] == "sari" and set(s["hearts"].values()) == {0} and len(s["hearts"]) == 17, "Bu Sari says hello on day one"
    assert cmd(f, cmd="neighbour", action="talk", who="sari")["pts"] == 1
    assert cmd(f, cmd="neighbour", action="talk", who="sari")["pts"] == 0, "one chat a day counts"
    assert not cmd(f, cmd="neighbour", action="talk", who="nobody")["ok"]
    assert not cmd(f, cmd="neighbour", action="gift", who="sari", product="egg")["ok"], "the basket is empty"
    f.produce["egg"] = 2
    r = cmd(f, cmd="neighbour", action="gift", who="sari", product="egg")
    assert r["ok"] and r["liked"] and r["pts"] == 2 and f.produce["egg"] == 1
    assert not cmd(f, cmd="neighbour", action="gift", who="sari", product="egg")["ok"], "one gift a day"
    assert f.hearts("sari") == 1 and not f.world
    neem = f.parts["neem"]
    f.today["talked"] = []
    f.friends["sari"] = 5
    cmd(f, cmd="neighbour", action="talk", who="sari")
    assert f.world == ["bench"] and f.parts["neem"] == neem + 2, "two hearts: she builds a bench and brings neem oil"
    ev = json.loads(f.state())["farm"]["events"]
    assert any(e["type"] == "neighbour_built" and e["id"] == "bench" for e in ev)


def test_prg17_a_favour_pays_and_counts_harvests_or_the_basket():
    f = Farm("10:30", seed=3)
    f.favour = {"who": "darto", "product": "milk", "n": 3, "got": 0, "due": 5, "coins": 200}
    f.produce["milk"] = 2
    coins = f.coins
    assert cmd(f, cmd="neighbour", action="favour", who="darto")["gave"] == 2 and f.favour["got"] == 2
    f.produce["milk"] = 4
    cmd(f, cmd="neighbour", action="favour", who="darto")
    assert f.favour is None and f.coins == coins + 200 and f.friends["darto"] == 3 and f.produce["milk"] == 3
    f.favour = {"who": "yuni", "crop": "kangkung", "n": 1, "got": 0, "due": 5, "coins": 90}
    ripen(f, 0, 0)
    assert cmd(f, cmd="harvest", house=0, zone=0)["kg"] > 0
    assert f.favour is None and f.friends["yuni"] == 3, "the harvest filled her request"
    f.friends["yuni"] = 14
    f.favour = {"who": "yuni", "crop": "kangkung", "n": 9, "got": 0, "due": 5, "coins": 90}
    g = Farm(save=json.loads(f.save()))
    assert g.friends["yuni"] == 14 and g.favour == f.favour and g.today["visitor"] == f.today["visitor"]
    assert sum(n["builds"] for n in json.loads(meta())["neighbours"]) == 3


def test_prg18_villagers_activities_presents_and_the_bus():
    f = Farm("10:30", seed=4)
    stock_up(f, 0)
    r = cmd(f, cmd="neighbour", action="activity", who="dodo")
    assert r["ok"] and r["reward"] == ["produce", "fish", 2] and f.produce["fish"] == 2, "fishing with Ama Dodo"
    assert not cmd(f, cmd="neighbour", action="activity", who="dodo")["ok"], "once a day"
    c0 = f.coins
    assert cmd(f, cmd="neighbour", action="activity", who="hendra")["ok"] and f.coins == c0 + 80, "sorting stock pays"
    assert not cmd(f, cmd="neighbour", action="activity", who="sari_nobody")["ok"]
    cmd(f, cmd="neighbour", action="activity", who="yasokhi")
    assert f.friends["yasokhi"] == 2
    f.friends["zebua"] = 8
    assert cmd(f, cmd="neighbour", action="talk", who="zebua")["pts"] == 1
    assert "hay_bales" in f.world and f.parts["hay"] == 3, "three hearts: the Zebuas give hay"
    ev = json.loads(f.state())["farm"]["events"]
    assert any(e["type"] == "npc_gift" and e["id"] == "hay_bales" for e in ev)
    f.coins = 20
    assert cmd(f, cmd="neighbour", action="ride", who="halawa")["fare"] == 15 and f.coins == 5
    assert not cmd(f, cmd="neighbour", action="ride", who="halawa")["ok"], "can't pay the fare"
    f.friends["halawa"] = 8
    cmd(f, cmd="neighbour", action="talk", who="halawa")
    assert cmd(f, cmd="neighbour", action="ride", who="halawa")["fare"] == 0 and f.coins == 5, "friends ride free"
    g = Farm(save=json.loads(f.save()))
    assert g.today["did"] == ["dodo", "hendra", "yasokhi"] and "free_bus" in g.world
    m = json.loads(meta())
    assert len(m["neighbours"]) == 17 and sum(n["visits"] for n in m["neighbours"]) == 3


def test_prg19_the_mushroom_house_grows_flushes_and_moulds():
    import random
    from farmsim.mushroom import Kumbung
    f = Farm("09:00", seed=6)
    assert not cmd(f, cmd="shroom", action="build")["ok"], "level 5 first"
    f.xp, f.coins = LEVELS[4], 10000
    assert cmd(f, cmd="shroom", action="build")["ok"] and "mycelium" in f.ach
    assert not cmd(f, cmd="shroom", action="buy", sp="shiitake", n=2)["ok"], "shiitake needs the cooler"
    assert not cmd(f, cmd="shroom", action="buy", sp="oyster", n=13)["ok"], "one rack holds 12"
    c0 = f.coins
    assert cmd(f, cmd="shroom", action="buy", sp="oyster", n=12)["ok"] and f.coins == c0 - 12 * 50
    assert not cmd(f, cmd="shroom", action="harvest")["ok"], "nothing ready yet"
    g = Farm(save=json.loads(f.save()))
    assert g.shroom.built and len(g.shroom.bags) == 12 and json.loads(g.state())["farm"]["shroom"]["cap"] == 12
    k = Kumbung(random.Random(1))                       # the cycle itself, hour by hour in humid, aired, clean air
    k.build(); k.buy("oyster", 12)
    picked = 0
    for hr in range(40):
        if hr % 3 == 0:
            k.mist()
        k.air(); k.sweep()
        for _ in range(60):
            k.minute(29.0, 78.0)
        if any(b.stage == "ready" for b in k.bags):
            picked += sum(k.harvest().values())
    assert picked >= 40 and all(b.stage in ("spent", "mould") for b in k.bags), "four flushes, then spent"
    r = k.clear()
    assert r["spent"] + r["mould"] == 12 and r["sacks"] == r["spent"] // 4
    dry = Kumbung(random.Random(2))                     # in dry air the pins never make it
    dry.build(); dry.buy("oyster", 6)
    for _ in range(20 * 60):
        dry.minute(32.0, 60.0)
    assert not any(b.stage == "ready" for b in dry.bags) and any(b.stage == "fruit" for b in dry.bags)
    dirty = Kumbung(random.Random(3))                   # a filthy, soaking house goes green
    dirty.build(); dirty.buy("oyster", 12); dirty.clean = 0.0
    for _ in range(30 * 60):
        dirty.boost = 40.0
        dirty.minute(28.0, 95.0)
        dirty.clean = 0.0
    assert sum(b.stage == "mould" for b in dirty.bags) >= 3
    m = json.loads(meta())
    assert set(m["shrooms"]) == {"oyster", "woodear", "straw", "shiitake", "lionsmane"} and "humidistat" in m["shroom_ups"]


def test_prg20_the_second_wave_of_crops_sits_in_the_tree():
    from farmsim.crops import CROPS
    from farmsim.progress import CROP_TREE, PRICE
    new = ("okra", "bittergourd", "pumpkin", "watermelon", "sweetpotato", "patchouli", "pineapple")
    assert all(c in CROPS and c in CROP_TREE and c in PRICE for c in new)
    spots = [(v[3], v[4]) for v in CROP_TREE.values()]
    assert len(spots) == len(set(spots)), "one crop per spot in the tree"
    assert all(CROP_TREE[c][1] in CROP_TREE for c in new), "each grows from a crop you already know"
    f = Farm("09:00", seed=2)
    assert f.crop_lock("pineapple") and f.crop_lock("okra")


def test_prg_home_furnish_place_move_and_save():
    f = Farm("10:30", seed=1)
    s = json.loads(f.state())["farm"]["home"]
    assert s["size"] == [10, 6] and [it[0] for it in s["items"]][:2] == ["bed", "desk"]
    f.coins = 1000
    assert cmd(f, cmd="home", action="buy", id="sofa")["ok"] and f.coins == 450
    assert not cmd(f, cmd="home", action="place", id="sofa", x=4, y=5)["ok"], "the doorway stays clear"
    assert not cmd(f, cmd="home", action="place", id="sofa", x=0, y=1)["ok"], "the bed is there"
    assert not cmd(f, cmd="home", action="place", id="sofa", x=8, y=0)["ok"], "off the edge"
    assert cmd(f, cmd="home", action="place", id="sofa", x=6, y=3)["ok"] and f.home["box"] == {}
    i = len(f.home["items"]) - 1
    assert cmd(f, cmd="home", action="move", i=i, x=6, y=4)["ok"] and f.home["items"][i] == ["sofa", 6, 4]
    assert not cmd(f, cmd="home", action="take", i=0)["ok"], "the only bed stays"
    assert cmd(f, cmd="home", action="take", i=i)["ok"] and f.home["box"] == {"sofa": 1}
    assert not cmd(f, cmd="home", action="place", id="window", x=3, y=-1)["ok"], "a window already hangs there"
    assert cmd(f, cmd="home", action="look", id="floor:tiles")["ok"] and f.home["floor"] == "tiles" and f.coins == 100
    assert not cmd(f, cmd="home", action="look", id="wall:brick")["ok"], "too dear"
    g = Farm("10:30", seed=1)
    g._load(json.loads(f.save()))
    assert g.home["floor"] == "tiles" and g.home["box"] == {"sofa": 1} and g.home["items"] == f.home["items"]
    assert {x["id"] for x in json.loads(meta())["furniture"]} >= {"bed", "sofa", "window", "rug_red"}


def test_prg_decor_places():
    """Decorations for the pens, pond, greenhouses, meadow and grove: sold as decor, listed by place, toggled like the rest."""
    from farmsim.decor import PLACES
    m = json.loads(meta())
    assert [p for p, _ in m["decor_places"]] == list(PLACES) and len(m["decor"]) == len(DECOR)
    shop = {c["id"]: c for c in m["cosmetics"]}
    for did, place, title, cost, desc in DECOR:
        assert shop[did]["slot"] == "decor" and shop[did]["cost"] == cost and m["decor"][did] == {"place": place, "desc": desc}
        assert 800 <= cost <= 25000 and desc.endswith(".")
    f = Farm("10:30", seed=1)
    f.coins = 2000
    assert cmd(f, cmd="cosmetic", id="decor:coop_dustbath")["ok"] and "decor:coop_dustbath" in f.style["decor"]
    assert cmd(f, cmd="cosmetic", id="decor:coop_dustbath")["ok"] and "decor:coop_dustbath" not in f.style["decor"]
    assert not cmd(f, cmd="cosmetic", id="decor:grove_hut")["ok"], "too dear"
