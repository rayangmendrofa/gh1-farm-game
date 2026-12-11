"""Browser demo calendar: seasons, weather by season, festivals, merchant, raids, drought, flood (SEA)."""
import json

from farmsim.progress import seed_base, FESTIVALS, SEASON_DAYS, SEASONS, YEAR_DAYS, Farm
from farmsim.webdemo import TICKS_PER_MIN


def cmd(f, **m):
    return json.loads(f.command(json.dumps(m)))


def next_day(f):
    """Jump to the next morning; the farm notices the new day on its next run."""
    cmd(f, cmd="skip_night")
    f.run(20)
    return [e for e in json.loads(f.state())["farm"]["events"] if e["type"] == "new_day"][0]


def test_sea01_calendar_and_seasons():
    f = Farm("10:00", seed=3)
    c = json.loads(f.state())["farm"]["calendar"]
    assert c == {"day": 1, "year": 1, "doy": 0, "season": "dry", "season_day": 1}
    assert f.today["weather"] == "clear" and len(f.forecast) == 3, "the first day is always fair"
    assert [Farm.season_of(d)[0] for d in (0, 7, 14, 21, 28)] == ["dry", "to_wet", "wet", "to_dry", "dry"]
    assert YEAR_DAYS == 4 * SEASON_DAYS == 28 and all(abs(sum(s[2]) - 1) < 1e-9 for s in SEASONS)
    assert not cmd(f, cmd="weather", scenario="rain")["ok"]
    ev = next_day(f)
    assert ev["day"] == 2 and ev["season"] == "dry" and ev["weather"] in ("clear", "cloudy", "rain", "storm")
    assert len(f.forecast) == 3 and f.houses[0].in_season == set(SEASONS[0][4])


def test_sea02_the_wet_season_is_wetter():
    f = Farm("10:00", seed=5)
    rolls = lambda day: [f._roll(day)["weather"] for _ in range(400)]     # noqa: E731
    dry, wet = rolls(2), rolls(16)
    assert dry.count("clear") > 200 and wet.count("clear") < 100
    assert wet.count("rain") + wet.count("storm") > 3 * (dry.count("rain") + dry.count("storm"))


def test_sea03_festivals():
    f = Farm("17:30", seed=1)
    f.coins = 0
    for h in f.houses:
        h.b.plant.day = 5                                 # tomorrow is day 7: the harvest festival
    f._day = 5
    ev = next_day(f)
    assert ev["festival"] == "harvest" and f.price_mult("tomato") >= 1.5 and "festival_goer" in f.ach
    for h in f.houses:
        h.b.plant.day = 19                                # planting day
    f._day = 19
    next_day(f)
    assert f.today["festival"] == "planting" and f.houses[0].growth == 1.3
    for h in f.houses:
        h.b.plant.day = 26                                # lantern night: a gift
    f._day = 26
    coins = f.coins
    next_day(f)
    assert f.today["festival"] == "lantern" and f.coins >= coins + 300
    assert {d % SEASON_DAYS for d in FESTIVALS} <= set(range(SEASON_DAYS))


def test_sea04_merchant_drought_and_flood():
    f = Farm("17:30", seed=1)
    f.coins = 5000
    f.rng.random = lambda: 0.0                            # every chance comes up
    next_day(f)
    m = f.today["merchant"]
    assert m and m.get("seeds"), "every chance comes up, so it's the seed bundle"
    assert m["price"] < 3 * seed_base(m["seeds"])
    n = f.seeds.get(m["seeds"], 0)
    assert cmd(f, cmd="merchant")["ok"] and f.seeds[m["seeds"]] == n + 3 and "bargain" in f.ach and f.today["merchant"] is None
    assert f.today["drought"] and f.houses[0].b.plant.cfg.refill_lph < 3000, "the well refills slowly"
    f.ranch.build("coop")
    f.ranch.pens["coop"].n = 3
    for h in f.houses:
        h.b.plant.day = 15                                # tomorrow is in the wet season
    f._day = 15
    f.forecast[0] = {"weather": "storm", "heat": False}
    next_day(f)
    assert f.today["flood"] and f.ranch.pens["coop"].clean <= 60 and not f.today["drought"]
    assert f.houses[0].b.plant.cfg.refill_lph == 3000


def test_sea05_monitor_lizards_and_the_guard_dog():
    f = Farm("01:59", seed=1)
    f.ranch.build("coop")
    f.ranch.pens["coop"].n = 4
    f.rng.random = lambda: 0.0
    f.run(2 * TICKS_PER_MIN)                              # 02:00
    assert f.ranch.pens["coop"].n == 3 and any(e["type"] == "raid" for e in json.loads(f.state())["farm"]["events"])
    f.style["decor"].append("decor:dog")
    f.houses[0].b.plant.set_clock("01:59")
    f._hour = 1
    f.run(2 * TICKS_PER_MIN)
    assert f.ranch.pens["coop"].n == 3 and "good_dog" in f.ach


def test_sea06_product_orders_and_the_calendar_survives_a_reload():
    f = Farm("17:30", seed=1)
    f.harvests, f.coins = 1, 0
    f.ranch.build("coop")
    f.ranch.pens["coop"].n = 6
    f.rng.random = lambda: 0.0
    next_day(f)
    o = f.order
    assert o and o["product"] == "egg" and o["kg"] >= 5
    f.ranch.pens["coop"].stock = o["kg"]
    r = cmd(f, cmd="animals", action="collect", pen="coop")
    assert r["units"] == o["kg"] and f.order is o, "collected, not delivered yet"
    assert cmd(f, cmd="deliver")["delivered"] == o["kg"] and f.order is None and "trader" in f.ach
    assert f.produce["egg"] == 0
    g = Farm(save=json.loads(f.save()))
    assert g._day == f._day and g.calendar() == f.calendar()
