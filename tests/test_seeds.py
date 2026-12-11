"""The seed trade: packets used per planting, prices that move with the market, heirloom seed from the story (SED)."""
import json

from farmsim.crops import CROPS
from farmsim.progress import (CO, CROP_TREE, HEIRLOOM, LEVELS, OLD_SAVE_SEEDS, PRICE, SEED_GIFT, START_SEEDS, Farm,
                              meta, seed_base)


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def test_sed01_every_crop_is_priced_drawn_in_the_tree_and_sold():
    assert set(CROP_TREE) == set(CROPS) == set(PRICE)
    spots = [(v[3], v[4]) for v in CROP_TREE.values()]
    assert len(spots) == len(set(spots)), "two crops on one spot of the tree"
    for c, (lv, parent, *_x) in CROP_TREE.items():
        assert parent is None or parent in CROP_TREE
        assert seed_base(c) >= 10
    m = json.loads(meta())
    assert sum(1 for n in m["crop_tree"] if n["heirloom"]) == len(HEIRLOOM) == 5


def test_sed02_planting_uses_a_packet_and_needs_one():
    f = Farm(seed=1)
    assert f.seeds == START_SEEDS
    n = f.seeds["kangkung"]
    assert cmd(f, cmd="plant", house=0, zone=1, crop="kangkung")["ok"] and f.seeds["kangkung"] == n - 1
    f.seeds["kangkung"] = 0
    cmd(f, cmd="harvest", house=0, zone=1)
    r = cmd(f, cmd="plant", house=0, zone=1, crop="kangkung")
    assert not r["ok"] and "seed" in r["error"] and f.houses[0].beds[1].crop is None


def test_sed03_buying_packets_costs_todays_price():
    f = Farm(seed=2)
    f.coins = 1000
    p = f.seed_price("kangkung")
    assert cmd(f, cmd="seeds", crop="kangkung", n=4)["ok"] and f.coins == 1000 - 4 * p and f.seeds["kangkung"] == START_SEEDS["kangkung"] + 4
    assert not cmd(f, cmd="seeds", crop="chili", n=1)["ok"], "chili is still locked"
    f.coins = 0
    assert not cmd(f, cmd="seeds", crop="kangkung", n=1)["ok"]


def test_sed04_seed_is_dear_when_the_crop_is_in_demand_and_cheap_in_a_glut():
    f = Farm(seed=3)
    f.today["hot"], f.today["glut"] = None, None
    base = f.seed_price("kangkung")
    f.today["hot"] = "kangkung"
    hot = f.seed_price("kangkung")
    f.today["hot"], f.today["glut"] = None, "kangkung"
    assert hot > base > f.seed_price("kangkung")


def test_sed05_heirloom_seed_comes_from_the_story():
    f = Farm(seed=4)
    f.xp = LEVELS[7]
    f.crops_done = list(CROP_TREE)
    assert "Bu Sari" in f.crop_lock("red_rice")
    f.keeps.append("red_rice")
    assert f.crop_lock("red_rice") == ""
    rare = f.seed_price("red_rice")
    f.keeps.append("seed_counter")
    assert f.seed_price("red_rice") < rare, "Koh Hendra's partner buys rare seed at cost"


def test_sed06_old_saves_get_a_starter_stock_and_seeds_are_saved():
    f = Farm(seed=5)
    f.seeds = {"kangkung": 7}
    f.coated = 2
    g = Farm(save=json.loads(f.save()))
    assert g.seeds == {"kangkung": 7} and g.coated == 2
    d = json.loads(f.save())
    del d["seeds"]
    old = Farm(save=d)
    assert old.seeds == {c: OLD_SAVE_SEEDS for c in old.crops_open()}


def test_sed07_coated_seed_starts_ahead_and_the_warrior_costume_is_a_gift():
    f = Farm(seed=6)
    f.items["coat"] = 1
    assert cmd(f, cmd="use", item="coat")["ok"] and f.coated == 3
    assert cmd(f, cmd="plant", house=0, zone=1, crop="kangkung")["ok"]
    b = f.houses[0].beds[1]
    assert b.days >= 0.25 * b.target_days - 0.01 and f.coated == 2
    f.coins = 10000
    assert not cmd(f, cmd="cosmetic", id="outfit:warrior")["ok"]
    assert "outfit:warrior" in CO


def test_sed08_bu_sari_helps_when_you_have_no_seed_and_no_money():
    f = Farm(seed=7)
    for b in f.houses[0].beds:
        b.crop = None
    f.seeds, f.coins = {}, 0
    f._new_day()
    assert f.seeds["kangkung"] == SEED_GIFT and any(e["type"] == "seed_gift" for e in f.events)
