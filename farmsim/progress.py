"""Progress layer for the browser demo (game only, like crops.py): coins, levels, building beds and more
greenhouses, upgrades, items, achievements, problems and roadblocks.

- Scaling out is real: every greenhouse is its own copy of plc/greenhouse.st (one Demo each), unchanged.
- Upgrades that are PLC functions (shade net, pad-and-fan, fogging, light-sum watering) are in the program
  from the start; until the hardware is bought their set points are parked where they never act.
- Problems and roadblocks are hidden faults in one greenhouse; the visitor diagnoses them on the
  equipment's panel. A roadblock must be solved before a big build goes through.
"""
from __future__ import annotations

import json
import math
import random

from . import tags
from .crops import CROPS, ZONE_M2
from .plant import PlantConfig
from .mushroom import BUILD_COST as SHROOM_COST, BUILD_LEVEL as SHROOM_LEVEL, SPECIES, UPGRADES as SHROOM_UPS, Kumbung
from .ranch import ANIMALS, FISH_GROW_H, MANURE_PER_TEA, PEN_SHORT, PENS, Ranch
from .decor import DECOR, meta as decor_meta
from .endeavours import (ANGLER_FEE, ANGLER_SEASON, ANGLERS, CALF_K, DIRTY_BELOW, ENDEAVOURS, FISH_CATCH, PARTNER,
                         PARTNER_SHARE, SCHOOL_DAY, SCHOOL_FEE, SCHOOL_KIDS, STORY_INCOME, WEATHER_K, WEEKEND, WEEKEND_K,
                         ZOO_FEE, ZOO_VISITORS)
from .vehicles import (BIKE_K, CITY_MARKET_K, NENEK_GIFT, NENEK_XP, VEHICLES, WEEK_DAYS, WHOLESALE_K, WHOLESALE_PACK)
from .machines import (AREAS, CLEAN_BELOW, FEED_BELOW, GIFT_KEEP, KEEP, LOW_TANK, MACHINES, RESERVE, SELL_HOUR,
                       SHROOM_SWEEP_BELOW, STAFF)
from .projects import HARBOUR_FISH_K, PROJECT_PTS, PROJECT_XP_K, PROJECTS
from .story import (BEATS, CARD, CHAINS, CHAPTERS, CHOICE_LABEL, DAY_KEYS, DECLINE, FLAG_LABEL, FUNDS, H1, H1_BITS, INTRO,
                    INTRO_OLD, INTRO_PANELS, INTRO_TOAST, KEEPSAKES, LETTER_RULES, LETTERS, NENEK_LETTERS, NENEK_VISITS, NOTE_EVENTS,
                    NOTES, SECOND_NOTEBOOK, STORY_ACTIVITY, STORY_FOLK)
from .story import CHOICES as STORY_CHOICES      # not dialogue.CHOICES: the story's own decisions
from .dialogue import DISLIKES, Talk
from .dialogue import meta as talk_meta
from . import diagnose as dg
from . import i18n
from .webdemo import TICKS_PER_MIN, WEB_FAULTS, Demo
from .i18n import localize, tr

class _AnyName(dict):
    def __init__(self, v):
        super().__init__()
        self.v = v

    def __missing__(self, k):
        return self.v


def _door_fill(t, names):
    """A closing-card line with the door names in it. The line may be a translation: a placeholder spelt wrong
    still gets the names (it is the only one), and a stray brace leaves the text as it is."""
    try:
        return t.format_map(_AnyName(names))
    except (IndexError, ValueError, AttributeError):
        return t.replace("{door_names}", names)


# coins per kg, set so a bed earns 15 x (1 + 0.1 x (tier - 1)) coins per growing day (x1.15 for an heirloom), where the
# tier is the highest of the crop's level, its parents' levels and the level of the upgrade it needs: crops further up the
# tree pay more per day, from 15 for kangkung to about 31 for the heirlooms. Two significant figures under 10.
PRICE = {"kangkung": 0.6, "lettuce": 1.1, "tomato": 1.8, "chili": 3.5, "cucumber": 0.65, "strawberry": 2.9,
         "melon": 2.1, "amaranth": 0.75, "pakchoi": 0.72, "longbean": 1.7, "eggplant": 1.6, "shallot": 2.8,
         "paprika": 2.2, "rice": 14.0, "corn": 6.4, "ginger": 7.7, "cassava": 6.1, "sugarcane": 3.8,
         "okra": 2.6, "bittergourd": 2.4, "pumpkin": 2.7, "watermelon": 1.6, "sweetpotato": 3.8, "patchouli": 22.0, "pineapple": 6.0,
         "lemongrass": 3.7, "torchginger": 12.0, "papaya": 2.3, "banana": 4.3, "dragonfruit": 5.4,
         "red_rice": 22.0, "coffee": 34.0, "cocoa": 28.0, "vanilla": 248.0, "durian": 18.0}
# heat-tolerant crops first: lettuce and strawberry need a cool house, which a tropical one is not
# crop tree: crop -> (level, parent crop to harvest first, upgrade it needs, row, column in the tree view)
# a few new crops at each level, 2 to 9, so the tree opens at the pace the farm grows (kangkung alone on day one)
CROP_TREE = {
    "kangkung": (1, None, None, 0, 2),
    "amaranth": (2, "kangkung", None, 1, 0), "chili": (2, "kangkung", None, 1, 1),
    "cucumber": (3, "kangkung", "solar", 1, 3), "lettuce": (6, "kangkung", "cool", 1, 4),
    "pakchoi": (3, "amaranth", None, 2, 0), "tomato": (4, "chili", None, 2, 1), "longbean": (4, "chili", None, 2, 2),
    "melon": (5, "cucumber", None, 2, 3), "strawberry": (7, "lettuce", "fog", 2, 4),
    "shallot": (5, "pakchoi", None, 3, 0), "eggplant": (6, "tomato", None, 3, 1), "paprika": (7, "tomato", "cool", 3, 2),
    "rice": (6, "shallot", None, 4, 0), "corn": (6, "eggplant", None, 4, 1), "ginger": (7, "paprika", None, 4, 2),
    "cassava": (6, "melon", None, 3, 3), "sugarcane": (8, "strawberry", None, 3, 4),
    "sweetpotato": (7, "cassava", None, 4, 3), "pineapple": (9, "sugarcane", "fog", 4, 4),
    "patchouli": (9, "rice", None, 5, 0), "okra": (7, "corn", None, 5, 1), "bittergourd": (8, "ginger", None, 5, 2),
    "watermelon": (8, "sweetpotato", "solar", 5, 3), "pumpkin": (9, "pineapple", None, 5, 4),
    "red_rice": (7, "rice", None, 6, 0), "lemongrass": (8, "ginger", None, 6, 1), "torchginger": (8, "ginger", None, 6, 2),
    "papaya": (8, "watermelon", None, 6, 3), "dragonfruit": (9, "pumpkin", None, 6, 4),
    "coffee": (9, "lemongrass", None, 7, 1), "cocoa": (9, "torchginger", None, 7, 2), "banana": (9, "papaya", None, 7, 3),
    "durian": (9, "dragonfruit", None, 7, 4), "vanilla": (9, "cocoa", None, 8, 2),
}
# heirloom seed: crop -> (the keepsake that opens it, whose story gives it)
# Cheats, typed in the More menu's cheat box, are named after island dishes. Each is
# key -> (what it does, the dish's full name, the hint shown in the cheat list).
# Typing the full name works too ("gowi nifufu 5", "kofo-kofo", "ni'owuru").
CHEATS = {
    "harinake": ("coins", "Harinake", "harinake N: a feast's worth of coins, add N (10000)"),
    "fakhe": ("xp", "Fakhe Nifalogu", "fakhe nifalogu N: clay-pot rice, add N xp (1000)"),
    "hambae": ("level", "Hambae Nititi", "hambae nititi N: jump to level N (10)"),
    "niowuru": ("shed", "Ni'owuru", "ni'owuru N: salted stores, N of every part and item, and every tool (10)"),
    "gowi": ("seeds", "Gowi Nifufu", "gowi nifufu N: N seed packets of every open crop (10)"),
    "lehendalo": ("crops", "Lehendalo Nifange", "lehendalo nifange: every crop counts as grown, so the tree opens by level"),
    "nibini": ("keeps", "Nibini Ogo", "nibini ogo: every keepsake, wrapped in banana leaf (opens heirlooms and hires)"),
    "babae": ("hearts", "Babae", "babae NAME N: a villager (or all) to N hearts (10)"),
    "silio": ("grow", "Silio Guro", "silio guro: every growing bed ripe now, as if roasted on the embers"),
    "kofo": ("ranch", "Kofo-kofo", "kofo-kofo: every pen fed, clean and healthy"),
    "gawu": ("fix", "Gawu Sivo", "gawu sivo: clear every fault and problem"),
    "help": ("help", "Help", "help: list the cheats"),
}
HEIRLOOM = {"red_rice": ("red_rice", "Bu Sari"), "coffee": ("seed_counter", "Koh Hendra"), "cocoa": ("seed_counter", "Koh Hendra"),
            "vanilla": ("seed_tip", "Ina Mawar"), "durian": ("blessing", "Ama Faogöli")}
# seed packets: one packet plants one bed
SEED_SHARE = 0.08                                       # a packet costs about this share of what one bed of the crop sells for
SEED_HOT, SEED_GLUT = 1.4, 0.6                          # a crop in demand has dear seed, one in glut cheap seed
RARE_SEED = 1.5                                         # heirloom packets cost more, unless you're Koh Hendra's partner
START_SEEDS = {"kangkung": 3}
OLD_SAVE_SEEDS = 3                                      # packets of every open crop for a farm saved before seed packets
SEED_GIFT = 2                                           # Bu Sari's packets of kangkung when you have no seed and no money
DRIED = ("coffee", "cocoa", "vanilla")                  # crops the drying rack sells for more
DRY_K = 1.5
COAT_BEDS = 3                                           # beds one seed coating covers
COAT_HEAD = 0.25                                        # ...which start this far grown
SPRINKLE_K = 1.25


def seed_base(crop: str) -> int:
    v = CROPS[crop]["variants"][0]
    return max(10, round(v[2] * ZONE_M2 * PRICE[crop] * SEED_SHARE / 5) * 5)
LEVELS = (0, 2600, 20000, 42000, 90000, 270000, 570000, 1050000, 1800000, 2900000)   # xp for level 1..10
OLD_LEVELS = (0, 1200, 4000, 10000, 20000, 35000, 55000, 80000, 115000, 160000)       # when xp was kg harvested ("xpv" 1)


def migrate_xp(old_xp: float) -> float:
    """An xp of the old kind (kg) in the new kind: the same level, and the same share of the way to the next one."""
    lv = sum(1 for t in OLD_LEVELS if old_xp >= t)
    if lv >= len(OLD_LEVELS):
        return LEVELS[-1] + (old_xp - OLD_LEVELS[-1]) * LEVELS[-1] / OLD_LEVELS[-1]
    frac = (old_xp - OLD_LEVELS[lv - 1]) / (OLD_LEVELS[lv] - OLD_LEVELS[lv - 1])
    return LEVELS[lv - 1] + frac * (LEVELS[lv] - LEVELS[lv - 1])


# xp: what the farm makes, at base prices (a crop's coins, an egg's, a guest's fee), plus these for the rest of farm life
FIRST_CROP_K = 1.0                                      # the first harvest of a crop pays its xp twice: a discovery
STEP_XP = (800, 2500, 6000, 10000)                      # finishing step 1, 2, 3, 4 of a villager's story (4th: pacing to tune)
HEART_XP = 150                                          # each time a friendship gains a heart
ORDER_XP, FAVOUR_XP, FESTIVAL_XP = 1000, 500, 2000      # a buyer's order filled, a neighbour's favour done, a festival day
REPAIR_XP = 500                                         # a fault repaired with your own tools (the technician earns you none)
FISH_XP = FISH_CATCH * ANIMALS["fish"]["sell"] * ANIMALS["fish"]["kg"]   # your daily cast from the jetty: what it's worth
# the farmhouse grows with every level (title, what changes)
HOUSE_STAGES = (
    ("Bamboo hut", "A gubuk of bamboo walls under a palm-thatch roof."),
    ("Hut with a porch", "A front porch on posts, and a bench to sit on."),
    ("Wooden house", "Plank walls, a clay-tile roof, two windows and flower pots."),
    ("Limasan house", "A hipped tile roof, a veranda and a water tower."),
    ("Brick house", "White plastered walls, shuttered windows and a picket fence."),
    ("House with a kitchen wing", "A side wing for the kitchen and a solar water heater on the roof."),
    ("Two-storey house", "An upper floor with a balcony over the garden."),
    ("House and pendopo", "An open pavilion for guests beside the house, and stone paving."),
    ("Estate house", "Solar panels on the roof and a garage for the farm truck."),
    ("Grand joglo homestead", "A tiered joglo roof with carved gold trim, lanterns and the farm banner."),
)
HOUSE_STAGES = localize("progress.HOUSE_STAGES", HOUSE_STAGES)
LEVEL_REWARDS = {2: "decor:flowers", 3: "path:brick", 4: "paint:green", 5: "decor:flag", 6: "decor:lanterns",
                 7: "decor:bunting", 8: "outfit:mechanic", 9: "decor:fountain", 10: "decor:windmill"}
HOUSE_NAMES = ("GH-1", "GH-2", "GH-3")
START_BEDS = 2
BED_COST = {2: 800, 3: 2000}                            # bed 3 and bed 4, times the greenhouse number squared
BED_LEVEL = {2: 1, 3: 2}
HOUSE_COST = {1: 12000, 2: 45000}                       # each greenhouse pays back in a day or two of that stage's income
HOUSE_LEVEL = {1: 5, 2: 7}
ROADBLOCKS = {                                          # build id -> (house, fault, what the farmer says)
    "bed:0:3": (0, "p201_trip", "The irrigation pump in GH-1 keeps stopping. Bed 4 would need it even more."),
    "house:1": (0, "stock_a_empty", "The crops in GH-1 look hungry. Fix the feed before we copy this house."),
    "house:2": (1, "vent_stuck", "GH-2 is cooking. Find out why before we build GH-3."),
}
ROADBLOCKS = localize("progress.ROADBLOCKS", ROADBLOCKS)

# id, title, what it does, cost, level, set points parked while it is NOT installed
# (one or two a level from 3 to 7, so the first hour isn't a shopping list)
UPGRADES = (
    ("solar", "Light-sum watering", "A sun sensor: water when the light has added up, not on a timer.", 400, 1,
     {"SP_RAD_SUM": 300}),
    ("net", "Shade net", "A net rolls over the roof in strong sun.", 900, 3, {"SP_SCREEN_RAD": 1000}),
    ("film", "Clear cover film", "More light through the roof: crops grow faster.", 2500, 5, {}),
    ("cool", "Pad-and-fan cooling", "Wet pads and exhaust fans cool the air on hot afternoons.", 4000, 4,
     {"SP_COOL_T": 40}),
    ("fog", "Fogging", "A fine mist raises the humidity when the air is dry.", 6000, 6, {"SP_VPD_FOG": 2.5}),
    ("robot", "Harvest robot", "Harvests ripe beds on its own.", 8000, 6, {}),
    ("cold", "Cold room", "Produce keeps fresh and sells for 20 % more.", 12000, 7, {}),
)
UPGRADES = localize("progress.UPGRADES", UPGRADES)
UP = {u[0]: u for u in UPGRADES}
# upgrade tree: what must be owned (a tool) or installed (an upgrade) first; tools are the roots
UP_AFTER = {"solar": ("multimeter",), "net": ("ladder",), "film": ("net",), "cool": ("net", "wrench"),
            "fog": ("cool",), "robot": ("solar",), "cold": ("cool",)}
UP_POS = {"multimeter": (0, 0), "ladder": (0, 1), "wrench": (0, 2), "solar": (1, 0), "net": (1, 1),
          "robot": (2, 0), "film": (2, 1), "cool": (2, 2), "fog": (3, 1), "cold": (3, 2)}
FILM = (0.62, 0.75)                                     # cover transmissivity before and after the upgrade
# id, title, what it does, cost, simulated minutes (0 = instant)
ITEMS = (
    ("tea", "Compost tea", "Heals every crop by 30 health.", 200, 0),
    ("lamp", "Grow lamps", "Crops grow at night and on dull days, for 6 hours.", 300, 360),
    ("bees", "Bee hive", "25 % more kg from every harvest, for a day.", 400, 1440),
    ("market", "Market day", "Produce sells for 50 % more, for 12 hours.", 500, 720),
    ("coat", "Seed coating", "The next three beds you plant start a quarter grown.", 250, 0),
    ("sprinkler", "Sprinkler line", "A fine overhead spray: crops grow 25 % faster, for 12 hours.", 350, 720),
)
ITEMS = localize("progress.ITEMS", ITEMS)
IT = {i[0]: i for i in ITEMS}
# an item's one-word label in the seed and item boxes (the title's last word in English; max 9 cells)
ITEM_SHORT = {"tea": {"short": "tea"}, "lamp": {"short": "lamps"}, "bees": {"short": "hive"}, "market": {"short": "day"},
              "coat": {"short": "coating"}, "sprinkler": {"short": "line"}}
ITEM_SHORT = localize("progress.ITEM_SHORT", ITEM_SHORT)
# what the machines' log calls a pen's produce ("Ita collected 4 egg"): the product id, as a word
LOG_PRODUCT = {"egg": "egg", "truffle": "truffle", "milk": "milk", "wool": "wool", "fish": "fish", "mango": "mango"}
LOG_PRODUCT = localize("progress.LOG_PRODUCT", LOG_PRODUCT)

# where a fault is diagnosed: the panel of the equipment it belongs to
GROUPS = {
    "water": ("p201_trip", "burst_pipe", "blocked_line", "xv301_passing", "ft201_reads_high"),
    "beds": ("z3_clogged", "z4_leak", "z2_partly_clogged"),
    "feed": ("stock_a_empty", "acid_empty", "stock_a_weak", "ec_reads_high", "ph_b_drift"),
    "climate": ("vent_stuck", "f602_trip", "pad_sump_low", "tt501_break", "tt501_reads_low", "st101_break",
                "rain_wire_break"),
}
# random problems by level: the first ones show in the field, the late ones only in the numbers
PROBLEMS = {1: ("p201_trip", "burst_pipe", "stock_a_empty", "acid_empty", "z3_clogged"),
            2: ("blocked_line", "z4_leak", "vent_stuck", "xv301_passing", "rain_wire_break"),
            3: ("st101_break", "tt501_break", "z2_partly_clogged", "f602_trip", "pad_sump_low", "stock_a_weak"),
            4: ("ec_reads_high", "tt501_reads_low", "ft201_reads_high", "ph_b_drift")}
PROBLEM_BED = {"z2_partly_clogged": 1, "z3_clogged": 2, "z4_leak": 3}
PROBLEM_CHANCE = 0.3                                    # per simulated daylight hour, once the tutorial is past
PROBLEM_REWARD = 150                                    # paid when you repair it yourself
PET_HEALTH = 10.0                                       # a scratch from the farmer, once a day per pen
CALLOUT_FEE = 100                                       # a wrong diagnosis: the technician comes and fixes it
SLEUTH_BONUS = 60                                       # a problem diagnosed in the scene window: up to this, by check efficiency
SLEUTH_XP = 25                                          # practice and roadblocks: xp per star instead
CLEAN_FIX_XP = 300                                      # on top of REPAIR_XP: the repair mini-game won cleanly (no slips, quick)
TECH_FEE = 250                                          # or hire the technician to repair a fault you found

# market: tools are bought once, parts are used up by a repair or a build
TOOLS = (("wrench", "Pipe wrench", "Pipes, valves and the vent drive.", 300),
         ("multimeter", "Multimeter", "Motors, sensors and cables.", 500),
         ("ladder", "Ladder", "Anything on the roof.", 400),
         ("hand_meters", "Hand meters", "Test gauge, EC and pH pens, reference thermometer, clamp-on flowmeter.", 350),
         ("dryer", "Drying rack", "Dries coffee, cocoa and vanilla in the sun: they sell for 50 % more.", 1500))
TOOLS = localize("progress.TOOLS", TOOLS)
PARTS = (("pipe_kit", "Pipe kit", "Fittings, seals and a strainer screen.", 120),
         ("drippers", "Dripper kit", "New drippers for one bed.", 80),
         ("fertilizer", "Fertilizer sack", "Refills or remixes stock tank A.", 100),
         ("acid", "Acid can", "Refills the acid tank.", 60),
         ("cal_kit", "Calibration kit", "Standard solutions for the EC and pH probes.", 90),
         ("cable", "Sensor cable", "A new cable run for one sensor.", 70),
         ("neem", "Neem oil", "Sprays one pest outbreak.", 50),
         ("lumber", "Timber", "Posts and boards for a pen.", 120),
         ("grain", "Grain sack", "Fills the chickens' feeder.", 40),
         ("hay", "Hay bale", "Fills the goats' rack.", 60),
         ("pellets", "Fish pellets", "Feeds the pond.", 50),
         ("vet_kit", "Vet kit", "Treats a sick pen.", 150))
PARTS = localize("progress.PARTS", PARTS)
TL, PT = {t[0]: t for t in TOOLS}, {t[0]: t for t in PARTS}
FIX = {                                                 # fault -> (tools, parts) to repair it
    "p201_trip": (("multimeter",), ()), "f602_trip": (("multimeter",), ()),
    "ft201_reads_high": (("multimeter",), ()), "tt501_reads_low": (("multimeter",), ()),
    "burst_pipe": (("wrench",), ("pipe_kit",)), "blocked_line": (("wrench",), ("pipe_kit",)),
    "xv301_passing": (("wrench",), ("pipe_kit",)), "pad_sump_low": (("wrench",), ("pipe_kit",)),
    "z2_partly_clogged": ((), ("drippers",)), "z3_clogged": ((), ("drippers",)), "z4_leak": ((), ("drippers",)),
    "stock_a_empty": ((), ("fertilizer",)), "stock_a_weak": ((), ("fertilizer",)), "acid_empty": ((), ("acid",)),
    "ec_reads_high": ((), ("cal_kit",)), "ph_b_drift": ((), ("cal_kit",)),
    "vent_stuck": (("wrench", "ladder"), ()),
    "st101_break": (("multimeter",), ("cable",)), "tt501_break": (("multimeter",), ("cable",)),
    "rain_wire_break": (("multimeter",), ("cable",)),
}
NEEDS = {                                               # what a build takes besides coins
    "up:solar": (("multimeter",), ("cable",)), "up:net": (("ladder",), ()), "up:film": (("ladder",), ()),
    "up:cool": (("wrench",), ("pipe_kit",)), "up:fog": (("wrench",), ("pipe_kit",)),
    "up:robot": (("multimeter",), ()), "up:cold": (("wrench",), ()),
    "bed": ((), ("drippers",)), "house": (("wrench", "ladder"), ()),
    **{f"pen:{k}": (v[5], v[6]) for k, v in PENS.items()},
}
# the farm map, 3 x 3 plots: plot -> (column, row, title, land price, level); you buy plots next to ones you own
PLOTS = {
    "pasture": (0, 0, "North-west meadow", 6000, 7), "barn": (1, 0, "North field", 5000, 6), "gh2": (2, 0, "North-east plot", 5000, 5),
    "coop": (0, 1, "West field", 1500, 4), "home": (1, 1, "Homestead", 0, 1), "gh1": (2, 1, "East plot", 0, 1),
    "orchard": (0, 2, "South-west grove", 8000, 8), "pond": (1, 2, "South field", 3000, 4), "gh3": (2, 2, "South-east plot", 20000, 7),
}
PLOTS = localize("progress.PLOTS", PLOTS)
START_LAND = ("home", "gh1")
HOUSE_PLOT = {1: "gh2", 2: "gh3"}

STARTER = (("wrench", "multimeter"), {"drippers": 1, "fertilizer": 1, "cable": 1})   # the sun sensor's tool and cable too
START_MAX_INT = 45                                      # minutes: a new farm's watering timer until the sun sensor is in
# id, slot, title, cost: outfit, paint and path are worn one at a time; decor can be switched on and off
COSMETICS = (
    ("outfit:farmer", "outfit", "Farmer outfit", 0), ("outfit:mechanic", "outfit", "Mechanic overalls", 600),
    ("outfit:pajama", "outfit", "Pajamas", 400),
    ("paint:white", "paint", "White frame", 0), ("paint:green", "paint", "Forest green frame", 500),
    ("paint:red", "paint", "Barn red frame", 500), ("paint:blue", "paint", "Sky blue frame", 500),
    ("path:gravel", "path", "Concrete path", 0), ("path:brick", "path", "Brick path", 400),
    ("path:planks", "path", "Wooden boardwalk", 400),
    ("decor:flowers", "decor", "Flower border", 300), ("decor:scarecrow", "decor", "Scarecrow", 350),
    ("decor:lanterns", "decor", "Night lanterns", 450), ("decor:flag", "decor", "Farm flag", 250),
    ("paint:yellow", "paint", "Sunflower yellow frame", 500), ("paint:purple", "paint", "Ube purple frame", 600),
    ("path:stone", "path", "Stepping-stone path", 450),
    ("decor:dog", "decor", "Guard dog", 800), ("decor:windmill", "decor", "Windmill", 900),
    ("decor:fountain", "decor", "Fountain", 700), ("decor:ducks", "decor", "Ducks on the pond", 400),
    ("decor:bunting", "decor", "Festival bunting", 300),
    ("outfit:batik", "outfit", "Batik shirt and peci", 700), ("outfit:raincoat", "outfit", "Raincoat and caping", 500),
    ("outfit:warrior", "outfit", "Löwatö festival costume", 1500),
    ("paint:teal", "paint", "Lagoon teal frame", 550), ("paint:orange", "paint", "Papaya orange frame", 550),
    ("decor:hombo", "decor", "A promise stone, a little Löwatö for the yard", 1200), ("decor:lights", "decor", "Garden lights", 400),
)
COSMETICS = localize("progress.COSMETICS", COSMETICS)
COSMETICS += tuple((d[0], "decor", d[2], d[3]) for d in DECOR)   # decorations for the pens, pond, greenhouses, meadow and grove
COSMETICS += (("decor:door_names", "decor", tr("The GH-1 door, with everyone's names"), 0),)   # the story's gotong royong ending
GIFT_ONLY = {"outfit:warrior": "Ama Faogöli's story",     # cosmetics you're given, not sold
             "decor:door_names": "Molaö's gotong royong"}
GIFT_ONLY = localize("progress.GIFT_ONLY", GIFT_ONLY)
CO = {c[0]: c for c in COSMETICS}

# the farmhouse inside: furniture you buy once and place on a grid of floor tiles (or on the back wall)
# id, title, cost, w, h (tiles), layer: floor pieces block each other, rugs lie under them, wall pieces hang on the back wall
FURNITURE = (
    ("bed", "Wooden bed", 0, 2, 3, "floor"), ("desk", "Desk with the farm book", 0, 2, 1, "floor"),
    ("chair", "Chair", 60, 1, 1, "floor"), ("chest", "Storage chest", 0, 1, 1, "floor"),
    ("bed2", "Double bed", 600, 3, 3, "floor"), ("table", "Dining table", 250, 2, 2, "floor"),
    ("table_long", "Long table", 400, 3, 2, "floor"), ("stool", "Stool", 40, 1, 1, "floor"),
    ("bench", "Bench", 150, 3, 1, "floor"), ("sofa", "Sofa", 550, 3, 1, "floor"),
    ("shelf", "Bookshelf", 300, 2, 1, "floor"), ("cupboard", "Cupboard", 350, 2, 1, "floor"),
    ("stove", "Wood stove", 300, 2, 1, "floor"), ("jar", "Water jar", 90, 1, 1, "floor"),
    ("fridge", "Fridge", 650, 1, 1, "floor"), ("plant", "Potted plant", 70, 1, 1, "floor"),
    ("palm", "Potted palm", 140, 1, 1, "floor"), ("lamp", "Floor lamp", 120, 1, 1, "floor"),
    ("radio", "Radio", 180, 1, 1, "floor"), ("tv", "Television", 900, 2, 1, "floor"),
    ("fan", "Electric fan", 200, 1, 1, "floor"), ("guitar", "Guitar", 350, 1, 1, "floor"),
    ("aquarium", "Aquarium", 700, 2, 1, "floor"), ("cat", "Cat bed (and a cat)", 400, 1, 1, "floor"),
    ("gong", "Gong", 800, 1, 1, "floor"),
    ("mat", "Sleeping mat", 80, 2, 3, "rug"), ("rug_red", "Red rug", 150, 3, 2, "rug"),
    ("rug_blue", "Blue rug", 150, 3, 2, "rug"), ("rug_green", "Woven pandan mat", 120, 3, 2, "rug"),
    ("window", "Window", 0, 2, 1, "wall"), ("picture_sea", "Painting: Talewu bay", 200, 1, 1, "wall"),
    ("picture_farm", "Painting: the farm", 200, 1, 1, "wall"), ("clock", "Wall clock", 150, 1, 1, "wall"),
    ("shelfwall", "Wall shelf", 120, 2, 1, "wall"), ("calendar", "Calendar", 40, 1, 1, "wall"),
    ("mirror", "Mirror", 180, 1, 1, "wall"), ("fish", "Mounted fish", 260, 1, 1, "wall"),
    ("poster", "PLC poster", 90, 1, 1, "wall"),
    ("galon", "Water dispenser", 150, 1, 1, "floor"), ("dapur", "Kitchen counter with sink", 700, 3, 1, "floor"),
    ("netbed", "Bed with a mosquito net", 750, 2, 3, "floor"), ("vitrine", "Glass display cabinet", 500, 2, 1, "floor"),
    ("birdcage", "Songbird in a cage", 300, 1, 1, "floor"), ("sewing", "Sewing machine", 450, 2, 1, "floor"),
    ("shoerack", "Shoe rack", 120, 2, 1, "floor"), ("laundry", "Laundry rack", 90, 2, 1, "floor"), ("toys", "Toy box", 80, 1, 1, "floor"),
    ("photos", "Family photos", 120, 2, 1, "wall"), ("caping", "Woven farm hat", 60, 1, 1, "wall"), ("bunting", "Red and white bunting", 90, 3, 1, "wall"),
)
FURNITURE = localize("progress.FURNITURE", FURNITURE)
FU = {f[0]: f for f in FURNITURE}
HOME_LOOKS = (("wall:plaster", "Lime plaster", 0), ("wall:bamboo", "Woven bamboo", 250), ("wall:wood", "Timber boards", 300),
              ("wall:blue", "Sky blue paint", 300), ("wall:flowers", "Flower wallpaper", 350), ("wall:brick", "Bare brick", 450),
              ("floor:planks", "Wood planks", 0), ("floor:bamboo", "Split bamboo", 250), ("floor:tiles", "Patterned tiles", 350),
              ("floor:stone", "Flagstones", 400), ("floor:carpet", "Carpet", 450))
HOME_LOOKS = localize("progress.HOME_LOOKS", HOME_LOOKS)
HL = {c[0]: c for c in HOME_LOOKS}
HOME_KEEP = ("bed", "desk")                      # you can move these, not put the last one away


def home_size(level: int) -> tuple[int, int]:
    """The farmhouse's room, in floor tiles: it grows with the house."""
    return (10, 6) if level <= 2 else (12, 7) if level <= 4 else (14, 8) if level <= 7 else (16, 9)


def new_home() -> dict:
    return {"wall": "plaster", "floor": "planks", "looks": ["wall:plaster", "floor:planks"], "box": {},
            "items": [["bed", 0, 0], ["desk", 4, 0], ["chair", 4, 1], ["chest", 9, 0], ["window", 2, -1], ["window", 6, -1]]}

# the farm year: 4 seasons of 7 days, as in Indonesia (dry, the change to wet, wet, the change back)
SEASON_DAYS = 7
SEASONS = (
    # id, title, weather odds (clear, cloudy, rain, storm), heatwave chance on a clear day, crops that grow faster
    ("dry", "Dry season (kemarau)", (0.65, 0.25, 0.07, 0.03), 0.35, ("chili", "tomato", "melon", "shallot", "eggplant", "paprika", "corn", "cassava", "watermelon", "pineapple")),
    ("to_wet", "Pancaroba: rains coming", (0.30, 0.30, 0.22, 0.18), 0.15, ("longbean", "lettuce", "strawberry", "ginger", "okra", "sweetpotato")),
    ("wet", "Wet season (hujan)", (0.15, 0.30, 0.40, 0.15), 0.0, ("kangkung", "amaranth", "pakchoi", "cucumber", "longbean", "rice", "bittergourd", "patchouli")),
    ("to_dry", "Pancaroba: rains ending", (0.35, 0.30, 0.20, 0.15), 0.10, ("lettuce", "strawberry", "amaranth", "sugarcane", "pumpkin")),
)
SEASONS = localize("progress.SEASONS", SEASONS)
YEAR_DAYS = SEASON_DAYS * len(SEASONS)
HEATWAVE_C = 4.0                                         # degC added outside on a heatwave day
FESTIVALS = {                                            # day of the year (0-based) -> id, title, what it does
    6: ("harvest", "Hari Sowaya", "Full-basket day at Pasar Molaö: crops sell for 50 % more today."),
    13: ("kites", "Hari Ulayang", "Kites over the Löwatö: the village pays 300 coins to every farm flying a scarecrow or a flag."),
    20: ("planting", "Hari Sowuli", "The island plants together: every crop grows 30 % faster today."),
    24: ("fair", "Pekan Talewu", "The harbour fair at Talewu: eggs, milk, wool, truffles, fish and mangoes sell for double today."),
    27: ("lantern", "Malam Sinaru", "Lamps for the ones away: the village gives every farm a 300-coin gift for the new year."),
}
FESTIVALS = localize("progress.FESTIVALS", FESTIVALS)
FESTIVAL_GIFT = 300
DROUGHT_CHANCE, DROUGHT_REFILL = 0.3, 0.4                # dry season: chance per day, the well's refill rate left
FLOOD_DIRT = 40.0                                        # a wet-season storm muddies every pen
MERCHANT_CHANCE, MERCHANT_DISCOUNT = 0.25, 0.6
MERCHANT_SEEDS = 0.4                                    # of the merchant's days, the share he sells seed instead
RAID_CHANCE = 0.15                                       # a monitor lizard at the coop, once a night
MARKET_UP, MARKET_DOWN = 1.8, 0.6                       # today's price for the crop in demand / in glut
HOT_BEDS = 2                                            # ...in demand for the first this many beds a day, then the buyers have enough
ORDER_CHANCE, ORDER_DAYS = 0.5, 3
PEST_CHANCE, BIRD_CHANCE = 0.12, 0.35                   # per simulated daylight hour
BIRD_BITE = 15.0                                        # health a flock takes from a ripe fruit bed
FRUIT = ("tomato", "chili", "cucumber", "melon", "strawberry")
ACH_BONUS = 100
# neighbour farmers: id, name, who they are, basket products they love, and what they build for a friend
#   project: (hearts, id, title, what it is, gift (kind, id, n) or ("coins", n))
NEIGHBOURS = (
    ("sari", "Bu Sari", "Rice farmer from the paddies east of the road.", ("egg", "fish"), (
        (2, "bench", "Bamboo bench", "A bamboo bench by the gate, for a rest in the shade.", ("part", "neem", 2)),
        (5, "ditch", "Ditch and footbridge", "A ditch beside the road takes the rain away, with a plank bridge over it.", ("part", "drippers", 2)),
        (8, "lumbung", "Rice barn", "The village raises a rice barn on stilts beside your homestead.", ("coins", 800)))),
    ("darto", "Pak Darto", "Beekeeper with a mango grove up the hill.", ("mango", "milk"), (
        (2, "wildflowers", "Wildflower strip", "Wildflowers along the yard for his bees, and yours.", ("item", "bees", 1)),
        (5, "hives", "Bee boxes", "Three bee boxes at the edge of the yard.", ("part", "fertilizer", 3)),
        (8, "shade_trees", "Shade trees", "A row of young trees along the road.", ("part", "lumber", 4)))),
    ("yuni", "Kak Yuni", "Electrician from town who wires half the village.", ("truffle", "wool"), (
        (2, "lamp", "Street lamp", "A lamp post at the gate that lights up at dusk.", ("part", "cable", 2)),
        (5, "solar_pole", "Solar light", "A little solar panel and light on the yard.", ("part", "cal_kit", 1)),
        (8, "weather_mast", "Weather mast", "A village weather mast with a wind vane, on your land.", ("coins", 800)))),
)
NEIGHBOURS = localize("progress.NEIGHBOURS", NEIGHBOURS)
# the people of the village (Molaö, Talewu harbour, Fanuwö): same layout, but their milestones are presents, not buildings
TOWNSFOLK = (
    ("faogoli", "Ama Faogöli", "The Sotali, Molaö's elder. He keeps the village cord, the old stories and the Löwatö.", ("truffle", "mango"), (
        (3, "welcome", "Village welcome", "The elder welcomes you to the village with a purse of coins.", ("coins", 300)),
        (6, "blessing", "Market blessing", "A blessing for your next market day.", ("item", "market", 1)))),
    ("yasokhi", "Ama & Ina Yasokhi", "An old couple in the cottage by the river. Their grandkids Rozi and Lina are visiting.", ("egg", "mango"), (
        (3, "ginger_tea", "Grandma's ginger tea", "Two jars of Ina Yasokhi's tea, good for tired crops.", ("item", "tea", 2)),
        (6, "compost", "Grandpa's compost", "Three sacks of the compost Ama Yasokhi swears by.", ("part", "fertilizer", 3)))),
    ("dodo", "Ama Dodo", "Fisherman at Talewu harbour. His son Dodo wants to be a captain.", ("egg", "mango"), (
        (3, "driftwood", "Driftwood planks", "Planks he pulled from the sea after a storm.", ("part", "lumber", 2)),
        (6, "good_catch", "A share of a good catch", "A record catch, and your share of the money.", ("coins", 500)))),
    ("zebua", "The Zebua family", "Ranchers south of Molaö with pigs, cows and hens. Ita, their daughter, does the milking.", ("fish", "mango"), (
        (3, "hay_bales", "Hay bales", "Three bales from their barn.", ("part", "hay", 3)),
        (6, "vet_box", "Ranch medicine box", "Two vet kits from their own cupboard.", ("part", "vet_kit", 2)))),
    ("hendra", "Koh Hendra", "Merchant from the city with a trading post in Molaö. Buys low, sells high, smiles always.", ("truffle", "wool"), (
        (3, "discount", "Regular's purse", "A thank-you for a good customer.", ("coins", 300)),
        (6, "stall_pass", "Market stall pass", "A pass for a busy market day.", ("item", "market", 1)))),
    ("mawar", "Ina Mawar", "Runs the busiest stall at Pasar Molaö, the local market. Knows every price and every rumour.", ("egg", "oyster"), (
        (3, "market_day", "Market day", "She saves you a spot for a busy market day.", ("item", "market", 1)),
        (6, "grain_sacks", "Sacks of grain", "Three sacks of chicken grain from her stall.", ("part", "grain", 3)))),
    ("jeremy", "Pak Jeremi", "Jeremi Gulö, a retired radio DJ from Medan. He bought the hill farm and Si Gajah, a secondhand tractor far too big for it, and adores them both.", ("milk", "wool"), (
        (3, "spare_cable", "A cable he swears he doesn't need", "Spare cable from his shed. He bought far too much.", ("part", "cable", 1)),
        (6, "farm_shop_cut", "Farm-shop takings", "He insists you take a cut of his farm shop. The best farm shop in the world, he announces, in his old radio voice.", ("coins", 600)))),
    ("halawa", "Pak Halawa", "Drives the village bus from the Molaö terminal round the north coast.", ("fish", "egg"), (
        (3, "free_bus", "Free bus pass", "Friends ride free on his bus.", ("perk", "free_bus")),
        (6, "bus_tip", "Shortcut gossip", "He shares the market gossip he hears on his route, and a tip.", ("coins", 300)))),
)
TOWNSFOLK = localize("progress.TOWNSFOLK", TOWNSFOLK)
TOWNSFOLK += STORY_FOLK
NPCS = NEIGHBOURS + TOWNSFOLK
NB = {n[0]: n for n in NPCS}
VISITORS = BUILDERS = ("sari", "darto", "yuni")       # the neighbours who drop by the farm, and build there
ACTIVITY = {                                            # something to do with each of them, once a day: (id, label, reward)
    "sari": ("rice", "Help plant rice", ("pts", 2)),
    "darto": ("honey", "Taste the honey", ("item", "tea", 1)),
    "yuni": ("ladder", "Hold the ladder for Yuni", ("pts", 2)),
    "faogoli": ("story", "Listen to a story", ("pts", 2)),
    "yasokhi": ("kite", "Fly the kite with Rozi and Lina", ("pts", 2)),
    "dodo": ("fishing", "Go fishing with Ama Dodo", ("produce", "fish", 2)),
    "zebua": ("milking", "Help Ita with the milking", ("produce", "milk", 2)),
    "jeremy": ("tractor", "Help start Si Gajah, his giant tractor", ("pts", 2)),
    "hendra": ("stock", "Sort the new stock with Koh Hendra", ("coins", 80)),
    "mawar": ("stall", "Serve customers at Ina Mawar's stall", ("pts", 2)),
    "halawa": ("route", "Ride along and call the stops", ("pts", 2)),
}
ACTIVITY = localize("progress.ACTIVITY", ACTIVITY)
ACTIVITY.update(STORY_ACTIVITY)
BUS_FARE = 15
FRIEND_PTS = 3                                          # friendship points per heart; 10 hearts at most
TALK_PTS, GIFT_PTS, LIKED_PTS, FAVOUR_PTS = 1, 1, 2, 3
ACTIVITY_PTS = 2                                        # an activity whose reward is a thing (fish, tea, coins) is time together too
VISIT_CHANCE = 0.7                                      # a neighbour drops by most mornings
FAVOUR_DAYS = 2
ACHIEVEMENTS = (
    ("first_harvest", "First harvest", "Harvest a ripe bed."),
    ("regular", "Market regular", "Harvest 10 times."),
    ("tonne", "One tonne", "Harvest 1,000 kg in total."),
    ("ten_tonnes", "Ten tonnes", "Harvest 10,000 kg in total."),
    ("catalogue", "Full catalogue", "Harvest every crop at least once."),
    ("perfect", "Picture perfect", "Harvest a bed at 95 % health or better."),
    ("weathered", "Weathered", "Harvest while it rains or storms."),
    ("full_house", "Full house", "Open all four beds in a greenhouse."),
    ("scale_out", "Scaled out", "Build a second greenhouse: the same PLC program, copied."),
    ("estate", "Estate", "Run three greenhouses."),
    ("engineer", "Engineer", "Install every upgrade."),
    ("detective", "Detective", "Diagnose a fault correctly."),
    ("sharp_eye", "Sharp eye", "Diagnose a fault in no more checks than a pro would."),
    ("by_the_book", "By the book", "Prove a no-alarm fault with a reference instrument."),
    ("tuner", "Tuner", "Change a set point yourself."),
    ("night_shift", "Night shift", "Skip a night."),
    ("lesson", "Lesson learned", "Lose a crop. It happens."),
    ("handy", "Handy", "Repair something with your own tools."),
    ("stylish", "Stylish", "Buy a cosmetic from the market."),
    ("trader", "Trader", "Fill a buyer's order."),
    ("pest_control", "Pest control", "Spray a pest outbreak."),
    ("rancher", "Rancher", "Build a pen and keep animals."),
    ("egg_basket", "Egg basket", "Collect 50 eggs."),
    ("full_barn", "Full barn", "Build every pen: coop, sty, barn, meadow, pond and grove."),
    ("landowner", "Landowner", "Own all nine plots of the farm."),
    ("full_year", "A full year", "See all four seasons come round."),
    ("festival_goer", "Festival goer", "Be on the farm for a village festival."),
    ("bargain", "Bargain hunter", "Buy from the travelling merchant."),
    ("good_dog", "Good dog", "Your guard dog chases off a monitor lizard."),
    ("mycelium", "Mycelium", "Build the mushroom house."),
    ("forager", "Forager", "Pick 100 packs of mushrooms."),
    ("dry_spell", "Dry spell", "Harvest on a drought day."),
    ("shepherd", "Shepherd", "Collect 20 bundles of wool."),
    ("dairy", "Dairy farmer", "Collect 100 L of milk."),
    ("angler", "Angler", "Harvest the fish pond three times."),
    ("fashionable", "Fashionable", "Own ten cosmetics."),
    ("seed_trader", "Seed trader", "Buy 50 packets of seed."),
    ("heirloom", "Heirloom grower", "Harvest a crop grown from heirloom seed."),
    ("first_machine", "Labour saver", "Buy your first farm machine."),
    ("first_hire", "Boss", "Hire your first farm hand."),
    ("hands_off", "Hands off", "Every part of the farm runs by itself."),
    ("host", "Empang host", "Open the fishing hut."),
    ("zookeeper", "Zookeeper", "Welcome 200 visitors to the petting zoo."),
    ("biker", "Easy rider", "Buy the motorbike."),
    ("driver", "Road trip", "Buy the car."),
    ("come_back", "Come back often", "Finish Grandpa's notebook."),
    # the story
    ("notebook", "Grandpa's notebook", "Find Grandpa's notebook."),
    ("first_page", "Start small", "Finish the first page of the notebook."),
    ("halfway", "Halfway home", "Finish three pages of the notebook."),
    ("good_people", "Good people", "Win the promise of three people to keep the farm."),
    ("listener", "Good listener", "Finish a part of someone's story."),
    ("historian", "Village historian", "Hear the whole story of five people."),
    ("whole_coast", "The whole coast", "Hear every story on the coast."),
    ("keepsakes", "Keepsakes", "Collect ten keepsakes."),
    ("pen_pal", "Pen pal", "Get three letters from Grandma."),
    ("best_friend", "Best friends", "Reach 10 hearts with someone."),
    ("rich", "Well off", "Have 50,000 coins at once."),
    ("grand_home", "Grand homestead", "Reach level 10: the joglo homestead."),
)
ACHIEVEMENTS = localize("progress.ACHIEVEMENTS", ACHIEVEMENTS)
ACH_IDS = [a[0] for a in ACHIEVEMENTS]

# the plot between the chapters (story.py): beats, Nenek's visits in Gawalo and the second notebook's pages, by id
BEAT = {b["id"]: b for b in BEATS}
VISIT = {v["id"]: v for v in NENEK_VISITS}
PAGE = {p["id"]: p for p in SECOND_NOTEBOOK}
STORM_CH = next(i for i, c in enumerate(CHAPTERS) if c.get("turn") == "storm")   # the page that turns after the storm
LADU_CH = next(i for i, c in enumerate(CHAPTERS) if c.get("manual"))             # the page Molaö decides at the Ladunö
MAX_DOOR_NAMES, DOOR_NAME_LEN = 24, 30               # the names painted on the GH-1 door (gotong royong)
DOOR_HEARTS = 4                                      # ...everyone at this many hearts when you ask Molaö for help
STORY_WALK_H = 48                                    # the plot's clock catches up at most this many hours at once
POST_AWAY = "Klaten"                                 # where an away villager is (Pak Budi, after the Ladunö on the beach path)


def new_plot() -> dict:
    """The plot's state: what has happened between the chapters. Its flags live in talk["flags"] (Farm.flag)."""
    return {"beats": [], "notes": [], "funds": [], "door_names": [], "days": {}, "choice": None, "storm_day": -1,
            "returns": 0, "opened": 0, "clock": -1, "slot_done": -1, "visits": [], "pages": [], "week_kg": 0.0,
            "vent_min": -1, "posted": []}


def level_of(xp: float) -> int:
    return sum(1 for t in LEVELS if xp >= t)


def needs_of(item: str):
    return NEEDS.get(item) or NEEDS.get(item.split(":")[0]) or ((), ())


def sp_default(name: str) -> float:
    _mw, raw, scale = tags.SP[name]
    return raw / scale


class Farm(Talk):
    def __init__(self, clock="07:00", save: dict | None = None, seed=None):
        self.seed = seed
        self.rng = random.Random(seed)
        self.coins, self.xp, self.kg, self.harvests, self.lost = 0.0, 0.0, 0.0, 0, 0
        self.ach: list[str] = []
        self.cleared: list[str] = []                     # roadblocks already passed
        self.crops_done: list[str] = []
        self.upgrades: list[str] = []
        self.items = {i: 0 for i in IT}
        self.boosts: dict[str, int] = {}                 # item -> tick (of GH-1) it runs out
        self.trouble = None                              # the one hidden fault running: problem / roadblock / practice
        self.problems_on = True
        self.tools: list[str] = list(STARTER[0])
        self.parts = {k: STARTER[1].get(k, 0) for k in PT}
        self.owned = [c[0] for c in COSMETICS if c[3] == 0 and c[0] not in GIFT_ONLY]
        self.style = {"outfit": "farmer", "paint": "white", "path": "gravel", "decor": []}
        self.home = new_home()
        self.repairs: list[dict] = []                    # faults found but not fixed yet
        self.today = {"weather": "clear", "heat": False, "hot": None, "hot_left": HOT_BEDS, "glut": None, "festival": None,
                      "drought": False, "flood": False, "merchant": None}
        self.forecast: list[dict] = []                   # the next three days' weather
        self.order = None                                # a buyer's order: crop, kg, got, due day, bonus
        self.ranch = Ranch(self.rng)
        self.produce = {a["product"]: 0 for a in ANIMALS.values()}   # the basket: what the animals made, to sell
        self.produce.update({sp: 0 for sp in SPECIES})              # and packs of mushrooms
        self.shroom = Kumbung(random.Random(None if seed is None else seed + 29))
        self.land: list[str] = list(START_LAND)
        self.events: list[dict] = []
        self.nrng = random.Random(None if seed is None else seed + 17)   # its own dice, so the rest of the farm rolls as before
        self.friends = {n: 0 for n in NB}                # friendship points
        self.world: list[str] = []                       # what neighbours built on the farm
        self.favour = None                               # a neighbour's request: crop kg or basket items, by a day
        self.chapter = 0                                 # notebook chapters finished
        self.chains = {n: 0 for n in CHAINS}             # steps of each villager's story finished
        self.plot = new_plot()                           # the plot between the chapters: beats, notes, funds, choices
        self._plot_migrate = False                       # a save from before the plot: fill in what already happened
        self._talk_init()                                # what they remember of your conversations
        self.keeps: list[str] = []                       # keepsakes
        self.letters: list[str] = []                     # Grandma's letters
        self.seeds = dict(START_SEEDS)                   # seed packets in the shed: crop -> packets
        self.packets = 0                                 # packets ever bought
        self.coated = 0                                  # beds still to plant with coated seed
        self.machines: dict[str, bool] = {}              # machines bought: id -> switched on
        self.staff: list[str] = []                       # hired hands
        self.paid: list[str] = []                        # ...paid today, so they come to work
        self.auto_log: list[str] = []                    # what the machines and hands did lately, newest first
        self._short: set[str] = set()                    # supplies already reported missing today
        self.cheated = False                             # a cheat was used on this farm
        self.ventures: list[str] = []                    # endeavours built: the jetty, the fishing hut, the petting zoo
        self.guests = {"anglers": 0, "visitors": 0, "school": 0, "earned": 0}   # all time
        self.vehicles: list[str] = []
        self.city = {"day": -1, "done": [], "nenek_season": -1}   # today's stops in Gawalo
        self.ended = False                               # you drove to the airport: the farm runs on, you visit
        self.week_from = 0.0                             # coins at the start of the week, for Pak Halawa's report
        self.projects: dict[str, int] = {}               # village projects: id -> stages funded
        if save:
            self._load(save)
        else:
            self.houses = [Demo(clock, seed=seed, beds=(("kangkung", 0),))]
            self.open_beds = [START_BEDS]
        for h in self.houses:
            self._hardware(h)
            self._sky(h)
            if "solar" not in self.upgrades:              # on a timer alone, 120 minutes dries the first beds out by noon
                h.b.setpoint("SP_MAX_INT", START_MAX_INT)
        self._lost_seen = self._lost_total()
        self._open = set(self.crops_open())
        self._day = self.houses[0].b.plant.day
        self.forecast = [self._roll(self._day + k) for k in (1, 2, 3)]
        self._apply_day()
        self._hour = self.houses[0].b.plant.clock_min // 60
        self._plot_after_load()                          # the day is known now: the storm, the clock, an old save's plot
        if "visitor" not in self.today:
            self._neighbour_day(first=not save)

    # ------------------------------------------------------------------ hardware
    def _hardware(self, house: Demo):
        """Park the set points of hardware not bought yet; restore the rest; then the crop recipe."""
        house.park = {n: v for u in UPGRADES if u[0] not in self.upgrades for n, v in u[5].items()}
        for u in UPGRADES:
            for n in u[5]:
                if n not in house.park:
                    house.b.setpoint(n, sp_default(n))
        house.b.plant.cfg.transmissivity = FILM["film" in self.upgrades]
        house.apply_recipe()

    def _sky(self, h: Demo):
        """One sky over the farm: today's weather and heatwave."""
        h.b.plant.weather.scenario = self.today["weather"]
        h.b.plant.weather.heat = HEATWAVE_C if self.today["heat"] else 0.0

    # ------------------------------------------------------------------ simulation
    def run(self, n: int):
        lamp = 0.6 if "lamp" in self.boosts else 0.0
        for h in self.houses:
            h.light_floor = lamp
            h.growth = getattr(h, "day_growth", 1.0) * (SPRINKLE_K if "sprinkler" in self.boosts else 1.0)
            h.run(n)
        t = self.houses[0].ticks
        for k, until in list(self.boosts.items()):
            if t >= until:
                del self.boosts[k]
                self.events.append({"type": "boost_end", "item": k})
        lost = self._lost_total()
        if lost > self._lost_seen:
            self.lost += lost - self._lost_seen
            self._lost_seen = lost
            self.events.append({"type": "lost"})
            self._award("lesson")
        if t // TICKS_PER_MIN != (t - n) // TICKS_PER_MIN:          # once per simulated minute
            for _ in range(t // TICKS_PER_MIN - (t - n) // TICKS_PER_MIN):   # every minute this call crossed
                wx = self.houses[0].b.plant.wx
                self.ranch.minute(wx.t_out)
                self.shroom.minute(wx.t_out, wx.rh_out)
            self.events += self.ranch.events
            self.ranch.events = []
            seen = set()                                                # one toast per kind of mushroom news
            for e in self.shroom.events:
                k = e["type"] + e.get("sp", "")
                if k not in seen:
                    seen.add(k)
                    self.events.append(e)
            self.shroom.events = []
            if "robot" in self.upgrades:
                for hi, h in enumerate(self.houses):
                    for z, bed in enumerate(h.beds):
                        if bed.stage == "ripe":
                            r = self._harvest(hi, z)
                            self.events.append({"type": "auto_harvest", "house": hi, "zone": z, **r})
                            if self.ended:                             # for Pak Halawa's Monday report
                                self.plot["week_kg"] += r.get("kg", 0)
            p0 = self.houses[0].b.plant
            if self.ended and self.plot["vent_min"] < 0 and p0.clock_min >= 5 * 60 and p0.vent_pos > 25:
                self.plot["vent_min"] = p0.clock_min                    # GH-1's vents first opened today
        day = self.houses[0].b.plant.day
        if day != self._day:                                            # a new day: weather, market, buyers
            self._day = day
            self._new_day()
        hour = self.houses[0].b.plant.clock_min // 60
        if hour != self._hour:                                          # a new hour has started
            self._hour = hour
            self._maybe_problem()
            self._maybe_critters()
            self._automate(hour)
            self._story_tick()                                          # every hour since the last: notes, beats, pages

    @staticmethod
    def season_of(day: int):
        return SEASONS[(day % YEAR_DAYS) // SEASON_DAYS]

    def calendar(self) -> dict:
        d = self._day
        return {"day": d + 1, "year": d // YEAR_DAYS + 1, "doy": d % YEAR_DAYS, "season": self.season_of(d)[0],
                "season_day": d % SEASON_DAYS + 1}

    def _roll(self, day: int) -> dict:
        """One day's weather, from that day's season."""
        sid, _t, odds, heat_p, _c = self.season_of(day)
        x, sc = self.rng.random(), "storm"
        for name, p in zip(("clear", "cloudy", "rain", "storm"), odds):
            if x < p:
                sc = name
                break
            x -= p
        return {"weather": sc, "heat": sc == "clear" and self.rng.random() < heat_p}

    def _apply_day(self):
        """Put today's sky, season and festival on every greenhouse."""
        season = self.season_of(self._day)
        fest = FESTIVALS.get(self._day % YEAR_DAYS)
        for h in self.houses:
            self._sky(h)
            h.in_season = set(season[4])
            h.day_growth = h.growth = 1.3 if fest and fest[0] == "planting" else 1.0
            h.b.plant.cfg.refill_lph = PlantConfig().refill_lph * (DROUGHT_REFILL if self.today["drought"] else 1.0)

    def _new_day(self):
        r = self.rng
        wx = self.forecast.pop(0) if self.forecast else self._roll(self._day)
        self.forecast.append(self._roll(self._day + 3))
        sid = self.season_of(self._day)[0]
        fest = FESTIVALS.get(self._day % YEAR_DAYS)
        opens = self.crops_open()
        hot = r.choice(opens)
        glut = r.choice([c for c in opens if c != hot]) if len(opens) > 1 else None
        if len(opens) < 3:                               # with one or two crops open, the market news would be the same every day
            hot = glut = None
        merchant = None
        offer = [c for c in COSMETICS if c[3] > 0 and c[0] not in self.owned and c[0] not in GIFT_ONLY]
        seedy = r.random() < MERCHANT_SEEDS                 # the merchant's other trade: rare packets
        if (offer or seedy) and r.random() < MERCHANT_CHANCE:
            if seedy or not offer:
                c = r.choice(sorted(opens, key=lambda k: -seed_base(k))[:6])
                merchant = {"id": "seeds:" + c, "title": tr("Three packets of {crop} seed", crop=CROPS[c]['name'].lower()), "seeds": c, "n": 3,
                            "price": round(3 * seed_base(c) * MERCHANT_DISCOUNT, -1)}
            else:
                c = r.choice(offer)
                merchant = {"id": c[0], "title": c[2], "price": round(c[3] * MERCHANT_DISCOUNT, -1)}
        self.today = {**wx, "hot": hot, "hot_left": HOT_BEDS, "glut": glut, "festival": fest[0] if fest else None,
                      "drought": sid == "dry" and r.random() < DROUGHT_CHANCE,
                      "flood": sid in ("wet", "to_wet") and wx["weather"] == "storm", "merchant": merchant}
        self._apply_day()
        for h in self.houses:
            h.b.plant.weather.override.clear()
        for p in self.ranch.pens.values():
            p.petted = False
        if self.today["flood"]:
            for p in self.ranch.pens.values():
                p.clean = max(0.0, p.clean - FLOOD_DIRT)
        if fest:
            self._award("festival_goer")
            if fest[0] == "lantern":
                self.coins += FESTIVAL_GIFT
            if fest[0] == "kites" and ({"decor:scarecrow", "decor:flag"} & set(self.style["decor"])):
                self.coins += FESTIVAL_GIFT
        if self._day >= YEAR_DAYS:
            self._award("full_year")
        if self.order and self._day > self.order["due"]:
            self.events.append({"type": "order_failed", **self.order})
            self.order = None
        new_order = None
        if not self.order and self.harvests >= 1 and r.random() < ORDER_CHANCE:
            stocked = [ANIMALS[PENS[pid][1]] for pid, p in self.ranch.pens.items() if p.n and pid != "pond"]
            if stocked and r.random() < 0.4:                 # a neighbour wants eggs, milk, wool...
                a = r.choice(stocked)
                qty = max(5, round(a["per_h"] * 24 / 5) * 5)
                new_order = {"product": a["product"], "kg": qty, "got": 0, "due": self._day + ORDER_DAYS,
                             "bonus": round(qty * a["sell"] * 0.6 + 200, -1)}
            else:
                crop = r.choice(opens)
                kg = round(CROPS[crop]["variants"][0][2] * ZONE_M2 * r.choice((1, 1.5, 2)) / 50) * 50
                new_order = {"crop": crop, "kg": kg, "got": 0, "due": self._day + ORDER_DAYS,
                             "bonus": round(kg * PRICE[crop] * 0.6 + 200, -1)}
            self.order = new_order
        if self.favour and self._day > self.favour["due"]:
            self.events.append({"type": "favour_failed", **self.favour})
            self.favour = None
        self._neighbour_day()
        self._short.clear()
        self._guests()
        self.paid = []
        for sid in self.staff:                           # wages: a hand you can't pay stays home today
            wage = STAFF[sid][3]
            if self.coins >= wage:
                self.coins -= wage
                self.paid.append(sid)
            else:
                self.events.append({"type": "staff_unpaid", "who": sid, "wage": wage})
        pl = self.plot
        if self.ended and self._day % WEEK_DAYS == 0:     # Pak Halawa's weekly report, once you've gone home
            n, vm = self._day // WEEK_DAYS, pl["vent_min"]
            self.events.append({"type": "weekly", "earned": round(self.coins - self.week_from), "coins": round(self.coins),
                                "n": n, "kg": round(pl["week_kg"]), "hh_mm": f"{vm // 60:02d}:{vm % 60:02d}" if vm >= 0 else "06:30",
                                "bit": H1_BITS[n % len(H1_BITS)]})
            self.week_from = self.coins
            pl["week_kg"] = 0.0
        pl["vent_min"] = -1
        if self.ended and self.today.get("festival"):    # a feast day after the ending: you came home for it
            pl["returns"] += 1
        if (not any(self.seeds.values()) and not any(b.crop for h in self.houses for b in h.beds)
                and self.coins < self.seed_price("kangkung")):        # no seed, nothing growing and no money: never stuck
            self.seeds["kangkung"] = SEED_GIFT
            self.events.append({"type": "seed_gift", "crop": "kangkung", "n": SEED_GIFT})
        self.events.append({"type": "new_day", **self.calendar(), **self.today, "order": new_order,
                            "season_title": self.season_of(self._day)[1],
                            "festival_title": fest[1] if fest else None, "festival_desc": fest[2] if fest else None})
        if fest:
            self.gain_xp(FESTIVAL_XP)

    def _night_raid(self):
        coop = self.ranch.pens.get("coop")
        if not coop or coop.n == 0 or self.rng.random() >= RAID_CHANCE:
            return
        if "decor:dog" in self.style["decor"]:
            self.events.append({"type": "raid_scared"})
            self._award("good_dog")
        else:
            coop.n -= 1
            self.events.append({"type": "raid"})

    def _maybe_critters(self):
        p = self.houses[0].b.plant
        if p.clock_min // 60 == 2:                       # 02:00, when the monitor lizards come
            self._night_raid()
        if self.harvests < 1 or not 7 * 60 <= p.clock_min < 17 * 60:
            return
        beds = [(hi, z, b) for hi, h in enumerate(self.houses) for z, b in enumerate(h.beds) if b.crop and b.health > 0]
        pests = [x for x in beds if not x[2].pest and x[2].stage != "ripe"]
        if pests and self.rng.random() < PEST_CHANCE:
            hi, z, b = self.rng.choice(pests)
            b.pest = True
            self.events.append({"type": "pest", "house": hi, "zone": z, "crop": b.crop})
        fruit = [x for x in beds if x[2].stage == "ripe" and x[2].crop in FRUIT]
        if fruit and self.rng.random() < BIRD_CHANCE:
            hi, z, b = self.rng.choice(fruit)
            if "decor:scarecrow" in self.style["decor"]:
                self.events.append({"type": "birds_scared", "house": hi, "zone": z})
            else:
                b.health = max(1.0, b.health - BIRD_BITE)
                self.events.append({"type": "birds", "house": hi, "zone": z, "crop": b.crop})

    def spray(self, hi: int, z: int):
        bed = self.houses[hi].beds[z]
        if not bed.pest:
            raise ValueError(tr("no pests on that bed"))
        if self.parts["neem"] < 1:
            raise ValueError(tr("needs Neem oil"))
        self.parts["neem"] -= 1
        bed.pest = False
        self._award("pest_control")
        self.events.append({"type": "sprayed", "house": hi, "zone": z})

    def _lost_total(self):
        return sum(h.lost for h in self.houses)

    def _maybe_problem(self):
        p = self.houses[0].b.plant
        if not self.problems_on or self.trouble or self.repairs or self.harvests < 1 or not 7 * 60 <= p.clock_min < 17 * 60:
            return
        if self.rng.random() >= PROBLEM_CHANCE:
            return
        hi = self.rng.randrange(len(self.houses))
        h = self.houses[hi]
        pool = [f for lv in range(1, self.level + 1) for f in PROBLEMS.get(lv, ())
                if (f not in PROBLEM_BED or h.beds[PROBLEM_BED[f]].crop)
                and (f not in ("f602_trip", "pad_sump_low") or "cool" in self.upgrades)]
        if pool:
            self.start_trouble(hi, self.rng.choice(pool), "problem")

    def start_trouble(self, hi: int, fault: str, kind: str, item=None, title=None, quiet=False):
        self.houses[hi]._challenge("start", fault)
        self.trouble = {"house": hi, "kind": kind, "item": item, "title": title}
        if not quiet:
            self.events.append({"type": kind, "house": hi, "item": item, "title": title})

    @property
    def level(self) -> int:
        return level_of(self.xp)

    def gain_xp(self, n: float):
        """The one way xp comes in: a level gained here grows the farmhouse and opens what it opens."""
        if n <= 0:
            return
        before = self.level
        self.xp += n
        if self.level > before:
            self._levelled(before)
            self._check_unlocks()

    def _award(self, ach: str):
        if ach not in self.ach:
            self.ach.append(ach)
            self.coins += ACH_BONUS
            self.events.append({"type": "achievement", "id": ach})

    def price_mult(self, crop=None) -> float:
        hot = crop and crop == self.today["hot"] and self.today.get("hot_left", HOT_BEDS) > 0
        news = MARKET_UP if hot else MARKET_DOWN if crop and crop == self.today["glut"] else 1.0
        fest = self.today.get("festival")
        fest_k = 1.5 if fest == "harvest" and crop else 2.0 if fest == "fair" and crop is None else 1.0
        return (1.2 if "cold" in self.upgrades else 1.0) * (1.5 if "market" in self.boosts else 1.0) * news * fest_k

    def seed_price(self, crop: str) -> int:
        """Today's price of one packet: dearer when the crop is in demand, cheaper in a glut, and a little drift."""
        k = SEED_HOT if crop == self.today["hot"] else SEED_GLUT if crop == self.today["glut"] else 1.0
        drift = 0.9 + 0.2 * ((self._day * 7919 + sum(map(ord, crop)) * 104729) % 1000) / 1000
        rare = RARE_SEED if crop in HEIRLOOM and "seed_counter" not in self.keeps else 1.0
        return max(5, round(seed_base(crop) * k * drift * rare / 5) * 5)

    def buy_seeds(self, crop: str, n=1) -> dict:
        if crop not in CROP_TREE:
            raise ValueError(tr("unknown crop {crop}", crop=repr(crop)))
        why = self.crop_lock(crop)
        if why:
            raise ValueError(tr("{crop} is locked: {why}", crop=CROPS[crop]['name'], why=why))
        n = max(1, min(99, int(n)))
        cost = self.seed_price(crop) * n
        if self.coins < cost:
            raise ValueError(tr("needs {n} coins", n=cost))
        self.coins -= cost
        self.seeds[crop] = self.seeds.get(crop, 0) + n
        self.packets += n
        if self.packets >= 50:
            self._award("seed_trader")
        return {"crop": crop, "n": n, "cost": cost}

    def _harvest(self, hi: int, z: int) -> dict:
        h = self.houses[hi]
        bed = h.beds[z]
        crop, health, ripe = bed.crop, bed.health, bed.stage == "ripe"
        look = json.loads(h.state())["weather"]["look"] if ripe else ""
        variant = bed.variant
        kg = h.beds[z].harvest()
        if ripe:
            h.harvested_kg += kg
            h.harvests += 1
        h.apply_recipe()
        if ripe and self.machines.get("seeder"):           # the auto-seeder puts the same crop straight back in
            self._reseed(hi, z, crop, variant)
        if kg <= 0:
            return {"kg": 0}
        kg *= 1.25 if "bees" in self.boosts else 1.0
        coins = kg * PRICE[crop] * self.price_mult(crop) * (DRY_K if crop in DRIED and "dryer" in self.tools else 1.0)
        if crop == self.today["hot"]:
            self.today["hot_left"] = max(0, self.today.get("hot_left", HOT_BEDS) - 1)
        xp = self._gain(kg, coins, crop, health, look)
        if self.today.get("drought"):
            self._award("dry_spell")
        o = self.order
        if o and o.get("crop") == crop:
            o["got"] = round(o["got"] + kg)
            if o["got"] >= o["kg"]:
                self.coins += o["bonus"]
                self.order = None
                self.events.append({"type": "order_done", **o})
                self.gain_xp(ORDER_XP)
                self._award("trader")
        fv = self.favour
        if fv and fv.get("crop") == crop:                 # a neighbour's request counts harvests too
            fv["got"] = round(fv["got"] + kg)
            if fv["got"] >= fv["n"]:
                self._favour_done()
        return {"kg": round(kg), "coins": round(coins), "crop": crop, "xp": round(xp)}

    def _gain(self, kg, coins, crop, health, look) -> float:
        """A harvest: kg, coins, achievements, and xp worth its base price (twice for a crop's first harvest)."""
        first = crop not in self.crops_done
        self.kg += kg
        self.coins += coins
        self.harvests += 1
        if first:
            self.crops_done.append(crop)
        self._award("first_harvest")
        for n, a in ((self.harvests >= 10, "regular"), (self.kg >= 1000, "tonne"), (self.kg >= 10000, "ten_tonnes"),
                     (len(self.crops_done) == len(CROPS), "catalogue"), (health >= 95, "perfect"),
                     (look in ("rain", "storm"), "weathered"), (crop in HEIRLOOM, "heirloom")):
            if n:
                self._award(a)
        xp = kg * PRICE[crop] * (1 + (FIRST_CROP_K if first else 0))
        self.gain_xp(xp)
        self._check_unlocks()
        return xp

    def _levelled(self, before: int):
        """Every level gained: the farmhouse grows a stage, and a cosmetic arrives as a gift."""
        for lv in range(before + 1, self.level + 1):
            gift = LEVEL_REWARDS.get(lv)
            if gift in self.owned:
                gift = None
            elif gift:
                self.owned.append(gift)
            self.events.append({"type": "level", "level": lv, "house": HOUSE_STAGES[lv - 1][0],
                                "house_desc": HOUSE_STAGES[lv - 1][1], "gift": gift})
            if lv == len(LEVELS):
                self._award("grand_home")

    # ------------------------------------------------------------------ the crop tree
    def crop_lock(self, crop: str) -> str:
        """Why a crop is still locked ('' when it is open)."""
        lv, parent, up, *_ = CROP_TREE[crop]
        if crop in HEIRLOOM and HEIRLOOM[crop][0] not in self.keeps:
            return tr("heirloom seed: a gift from {who}'s story", who=HEIRLOOM[crop][1])
        if parent and parent not in self.crops_done:
            return tr("harvest {crop} first", crop=CROPS[parent]['name'].lower())
        if up and up not in self.upgrades:
            return tr("needs {thing}", thing=UP[up][1].lower())
        if self.level < lv and crop not in self.crops_done:     # a crop grown before it moved up a level stays open
            return tr("needs level {n}", n=lv)
        return ""

    def crops_open(self) -> list[str]:
        return [c for c in CROP_TREE if not self.crop_lock(c)]

    def _check_unlocks(self):
        now = set(self.crops_open())
        new = [c for c in CROP_TREE if c in now - self._open]
        self._open = now
        if new:
            self.events.append({"type": "unlock", "crops": new})

    # ------------------------------------------------------------------ building, upgrades, items
    def shop(self) -> list[dict]:
        """What can be built next: the next bed in each greenhouse, then the next greenhouse."""
        items = []
        for h, n in enumerate(self.open_beds):
            if n < 4:
                items.append({"id": f"bed:{h}:{n}", "title": tr("{house} bed {n}", house=HOUSE_NAMES[h], n=n + 1),
                              "cost": BED_COST[n] * (h + 1) ** 2, "level": BED_LEVEL[n]})
        n = len(self.houses)
        if n < len(HOUSE_NAMES) and HOUSE_PLOT[n] in self.land:
            items.append({"id": f"house:{n}", "title": tr("Greenhouse {house}", house=HOUSE_NAMES[n]),
                          "cost": HOUSE_COST[n], "level": HOUSE_LEVEL[n]})
        for pl in self.land_for_sale():
            c, r, title, cost, lv = PLOTS[pl]
            items.append({"id": f"land:{pl}", "title": tr("Land: {plot}", plot=title), "cost": cost, "level": lv})
        for u in UPGRADES:
            if u[0] not in self.upgrades:
                items.append({"id": f"up:{u[0]}", "title": u[1], "cost": u[3], "level": u[4],
                              "after": UP_AFTER.get(u[0], ())})
        for pid, pen in PENS.items():
            if pid not in self.ranch.pens and pen[7] in self.land:
                items.append({"id": f"pen:{pid}", "title": pen[0], "cost": pen[3], "level": pen[4]})
        for it in items:
            tools, parts = needs_of(it["id"])
            it["roadblock"] = it["id"] in ROADBLOCKS and it["id"] not in self.cleared
            it["tools"], it["parts"], it["missing"] = tools, parts, self.missing((tools, parts))
            it["locked_by"] = [a for a in it.get("after", ()) if a in UP and a not in self.upgrades]
            it["ok"] = (self.coins >= it["cost"] and self.level >= it["level"] and not self.trouble
                        and not it["missing"] and not it["locked_by"])
        return items

    def land_for_sale(self) -> list[str]:
        """Plots next to land you own (up, down, left or right)."""
        own = {PLOTS[p][:2] for p in self.land}
        return [p for p, (c, r, *_x) in PLOTS.items() if p not in self.land
                and any((c + dc, r + dr) in own for dc, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)))]

    def missing(self, need) -> list[str]:
        tools, parts = need
        return [t for t in tools if t not in self.tools] + [x for x in parts if self.parts.get(x, 0) < 1]

    def build(self, item: str):
        it = next((i for i in self.shop() if i["id"] == item), None)
        if it is None:
            raise ValueError(tr("cannot build {item} now", item=repr(item)))
        if self.trouble:
            raise ValueError(tr("sort out the problem on the farm first"))
        if it["locked_by"]:
            names = [UP[a][1] for a in it["locked_by"]]
            what = names[0]
            for nm in names[1:]:
                what = tr("{a} and {b}", a=what, b=nm)
            raise ValueError(tr("build {thing} first", thing=what))
        if self.level < it["level"]:
            raise ValueError(tr("needs level {n}", n=it['level']))
        if self.coins < it["cost"]:
            raise ValueError(tr("needs {n} coins", n=it['cost']))
        if it["missing"]:
            raise ValueError(tr("needs {what}", what=", ".join(self._name(x) for x in it["missing"])))
        if it["roadblock"]:
            hi, fault, why = ROADBLOCKS[item]
            self.start_trouble(hi, fault, "roadblock", item, it["title"])
            self.events[-1]["why"] = why
            return {"roadblock": True, "house": hi}
        self._finish(it)
        return {"built": item}

    def _name(self, x):
        return (TL.get(x) or PT.get(x))[1]

    def _finish(self, it):
        self.coins -= it["cost"]
        for x in needs_of(it["id"])[1]:
            self.parts[x] -= 1
        kind, *rest = it["id"].split(":")
        ev = {"type": "built", "item": it["id"], "title": it["title"]}
        if kind == "bed":
            h, z = int(rest[0]), self.open_beds[int(rest[0])]
            self.open_beds[h] += 1
            ev.update(house=h, zone=z)
            if self.open_beds[h] == 4:
                self._award("full_house")
        elif kind == "house":
            clock = self.houses[0].b.plant.clock_min
            h = Demo(f"{clock // 60:02d}:{clock % 60:02d}", seed=self.seed, beds=())
            self._sky(h)
            self._hardware(h)
            self.houses.append(h)
            self.open_beds.append(START_BEDS)
            ev["house"] = len(self.houses) - 1
            self._award("scale_out")
            if len(self.houses) == 3:
                self._award("estate")
        elif kind == "land":
            self.land.append(rest[0])
            ev["plot"] = rest[0]
            if len(self.land) == len(PLOTS):
                self._award("landowner")
        elif kind == "pen":
            self.ranch.build(rest[0])
            ev["pen"] = rest[0]
            if len(self.ranch.pens) == len(PENS):
                self._award("full_barn")
        else:
            self.upgrades.append(rest[0])
            for h in self.houses:
                self._hardware(h)
                if rest[0] == "solar" and h.b.vm["SP_MAX_INT"] == round(START_MAX_INT * tags.SP["SP_MAX_INT"][2]):
                    h.b.setpoint("SP_MAX_INT", sp_default("SP_MAX_INT"))   # the sensor takes over: an untouched timer goes back
            if len(self.upgrades) == len(UPGRADES):
                self._award("engineer")
            self._check_unlocks()
        self.events.append(ev)

    def buy(self, item: str):
        spec = IT.get(item) or TL.get(item) or PT.get(item)
        if spec is None:
            raise ValueError(item)
        if item in TL and item in self.tools:
            raise ValueError(tr("you already have one"))
        if self.coins < spec[3]:
            raise ValueError(tr("needs {n} coins", n=spec[3]))
        self.coins -= spec[3]
        if item in IT:
            self.items[item] += 1
        elif item in TL:
            self.tools.append(item)
        else:
            self.parts[item] += 1

    def buy_from_merchant(self):
        m = self.today.get("merchant")
        if not m:
            raise ValueError(tr("the merchant is not here today"))
        if m["id"] in self.owned:
            raise ValueError(tr("you already have it"))
        if self.coins < m["price"]:
            raise ValueError(tr("needs {n} coins", n=m['price']))
        self.coins -= m["price"]
        self.today["merchant"] = None
        self._award("bargain")
        if m.get("seeds"):                               # a bundle of seed packets
            self.seeds[m["seeds"]] = self.seeds.get(m["seeds"], 0) + m["n"]
            return {"bought": m["id"]}
        self.owned.append(m["id"])
        self._award("stylish")
        self._after_cosmetic()
        return {"bought": m["id"]}

    def _after_cosmetic(self):
        if len([c for c in self.owned if CO[c][3] > 0]) >= 10:
            self._award("fashionable")

    def cosmetic(self, cid: str):
        """Buy a cosmetic the first time, then wear it (or switch a decoration on and off)."""
        if cid not in CO:
            raise ValueError(cid)
        _, slot, _title, cost = CO[cid]
        if cid not in self.owned:
            if cid in GIFT_ONLY:
                raise ValueError(tr("not for sale: a gift from {source}", source=GIFT_ONLY[cid]))
            if self.coins < cost:
                raise ValueError(tr("needs {n} coins", n=cost))
            self.coins -= cost
            self.owned.append(cid)
            self._award("stylish")
            self._after_cosmetic()
        if slot == "decor":
            d = self.style["decor"]
            if cid in d:
                d.remove(cid)
            else:
                d.append(cid)
        else:
            self.style[slot] = cid.split(":")[1]

    # ------------------------------------------------------------------ the farmhouse inside
    def _fits(self, fid: str, x: int, y: int, skip: int = -1) -> bool:
        w, h = home_size(self.level)
        _, _t, _c, fw, fh, layer = FU[fid]
        if layer == "wall":
            if y != -1 or not 0 <= x <= w - fw:
                return False
        elif not (0 <= x <= w - fw and 0 <= y <= h - fh):
            return False
        if layer == "floor" and y + fh == h and x <= w // 2 and x + fw > w // 2 - 1:
            return False                                                   # the doorway stays clear
        for i, (oid, ox, oy) in enumerate(self.home["items"]):
            o = FU[oid]
            if i == skip or o[5] != layer:
                continue
            if x < ox + o[3] and ox < x + fw and (layer == "wall" or (y < oy + o[4] and oy < y + fh)):
                return False
        return True

    def home_action(self, m: dict):
        """Buy, place, move and put away furniture; choose the walls and the floor."""
        a, hm = m["action"], self.home
        if a == "buy":
            fid = m["id"]
            cost = FU[fid][2]
            if self.coins < cost:
                raise ValueError(tr("needs {n} coins", n=cost))
            self.coins -= cost
            hm["box"][fid] = hm["box"].get(fid, 0) + 1
            return {"bought": fid}
        if a == "look":
            lid = m["id"]
            cost = HL[lid][2]
            if lid not in hm["looks"]:
                if self.coins < cost:
                    raise ValueError(tr("needs {n} coins", n=cost))
                self.coins -= cost
                hm["looks"].append(lid)
            slot, name = lid.split(":")
            hm[slot] = name
            return None
        if a == "place":
            fid, x, y = m["id"], int(m["x"]), int(m["y"])
            if hm["box"].get(fid, 0) < 1:
                raise ValueError(tr("you don't have one in the box"))
            if not self._fits(fid, x, y):
                raise ValueError(tr("it doesn't fit there"))
            hm["box"][fid] -= 1
            if not hm["box"][fid]:
                del hm["box"][fid]
            hm["items"].append([fid, x, y])
            return None
        i = int(m["i"])
        if not 0 <= i < len(hm["items"]):
            raise IndexError(i)
        fid = hm["items"][i][0]
        if a == "move":
            x, y = int(m["x"]), int(m["y"])
            if not self._fits(fid, x, y, skip=i):
                raise ValueError(tr("it doesn't fit there"))
            hm["items"][i] = [fid, x, y]
            return None
        if a == "take":
            if fid in HOME_KEEP and sum(1 for it in hm["items"] if it[0] == fid) == 1:
                raise ValueError(tr("the house needs its {thing}", thing=FU[fid][1].lower()))
            hm["items"].pop(i)
            hm["box"][fid] = hm["box"].get(fid, 0) + 1
            return None
        raise ValueError(a)

    def repair(self, hi: int, fault: str, hire: bool, clean: bool = False):
        rep = next((r for r in self.repairs if r["house"] == hi and r["fault"] == fault), None)
        if rep is None:
            raise ValueError(tr("nothing to repair there"))
        if hire:
            if self.coins < TECH_FEE:
                raise ValueError(tr("the technician wants {n} coins", n=TECH_FEE))
            self.coins -= TECH_FEE
        else:
            miss = self.missing(FIX[fault])
            if miss:
                raise ValueError(tr("needs {what}", what=", ".join(self._name(x) for x in miss)))
            for x in FIX[fault][1]:
                self.parts[x] -= 1
            self._award("handy")
            if rep["kind"] == "problem":
                self.coins += PROBLEM_REWARD
        self.repairs.remove(rep)
        self.houses[hi].b.fault(fault, False)
        self.events.append({"type": "repaired", "house": hi, "fault": fault, "hired": hire, "kind": rep["kind"]})
        if rep["kind"] == "roadblock":
            self.cleared.append(rep["item"])
            it = next((i for i in self.shop() if i["id"] == rep["item"]), None)
            if it and it["ok"]:
                self._finish(it)
        xp = 0 if hire else REPAIR_XP + (CLEAN_FIX_XP if clean else 0)
        self.gain_xp(xp)
        if not hire:
            self._story_event("repair")                  # Grandpa's margin note about faults
        return {"xp": xp}

    def animals(self, action: str, pid: str, n: int = 1):
        """Look after a pen: buy animals, feed, clean, treat, collect what they made."""
        if pid not in self.ranch.pens:
            raise ValueError(tr("build that pen first"))
        p, a = self.ranch.pens[pid], self.ranch.animal(pid)
        if action == "buy":
            if pid == "pond":
                if p.n:
                    raise ValueError(tr("harvest the pond before you stock it again"))
                n = self.ranch.cap(pid)
            if n < 1:
                raise ValueError(tr("buy at least one"))
            if p.n + n > self.ranch.cap(pid):
                raise ValueError(tr("the {pen} holds {n}", pen=PENS[pid][0].lower(), n=self.ranch.cap(pid)))
            if self.coins < a["price"] * n:
                raise ValueError(tr("needs {n} coins", n=a['price'] * n))
            self.coins -= a["price"] * n
            p.n += n
            if pid == "pond":
                p.stock = 0.0
            self._award("rancher")
        elif action == "feed":
            if self.parts[a["feed"]] < 1:
                raise ValueError(tr("needs {what}", what=self._name(a["feed"])))
            self.parts[a["feed"]] -= 1
            p.feed = 100.0
        elif action == "clean":
            p.clean = 100.0
        elif action == "pet":                            # once a day: happier animals heal a little
            if not p.n or pid == "pond":
                raise ValueError(tr("nobody to pet here"))
            if p.petted:
                raise ValueError(tr("they have had their scratch today"))
            p.petted, p.health = True, min(100.0, p.health + PET_HEALTH)
            return {"pen": pid}
        elif action == "treat":
            if not p.sick:
                raise ValueError(tr("nobody is sick"))
            if self.parts[a["medicine"]] < 1:
                raise ValueError(tr("needs {what}", what=self._name(a["medicine"])))
            self.parts[a["medicine"]] -= 1
            p.sick, p.health = False, min(100.0, p.health + 30.0)
        elif action == "collect":
            if not self.ranch.ready(pid):
                raise ValueError(tr("nothing to collect yet"))
            if pid == "pond":
                units, p.n, p.stock = p.n, 0, 0.0
            else:
                units = int(p.stock)
                p.stock -= units
            self.produce[a["product"]] += units
            self.ranch.collected[a["product"]] += units
            if pid == "pond":
                self.ranch.ponds = getattr(self.ranch, "ponds", 0) + 1
                if self.ranch.ponds >= 3:
                    self._award("angler")
            if self.ranch.collected.get("wool", 0) >= 20:
                self._award("shepherd")
            if self.ranch.collected.get("milk", 0) >= 100:
                self._award("dairy")
            tea = int(p.manure // MANURE_PER_TEA)
            p.manure -= tea * MANURE_PER_TEA
            self.items["tea"] += tea
            if self.ranch.collected["egg"] >= 50:
                self._award("egg_basket")
            xp = units * a["sell"] * (a["kg"] if a["product"] == "fish" else 1)     # at the base price, like a harvest
            self.gain_xp(xp)
            return {"units": units, "product": a["product"], "value": round(units * self.unit_price(a["product"])),
                    "tea": tea, "xp": round(xp)}
        else:
            raise ValueError(tr("unknown action {action}", action=repr(action)))
        return None

    # ------------------------------------------------------------------ neighbours
    def _neighbour_day(self, first=False):
        """Who drops by today, and maybe what they'd like you to do for them."""
        r = self.nrng
        who = "sari" if first else (r.choice(VISITORS) if r.random() < VISIT_CHANCE else None)
        self.today.update({"visitor": who, "talked": [], "gifted": [], "did": []})
        if who and not self.favour and not first:
            stocked = [ANIMALS[PENS[pid][1]]["product"] for pid, p in self.ranch.pens.items() if p.n]
            if stocked and r.random() < 0.5:
                prod = r.choice(stocked)
                n = r.choice((2, 3, 4))
                self.favour = {"who": who, "product": prod, "n": n, "got": 0, "due": self._day + FAVOUR_DAYS,
                               "coins": round(n * self.unit_price(prod) * 1.5 + 60, -1)}
            elif self.harvests:
                crop = r.choice(self.crops_open())
                kg = max(5, round(CROPS[crop]["variants"][0][2] * ZONE_M2 * 0.3 / 5) * 5)
                self.favour = {"who": who, "crop": crop, "n": kg, "got": 0, "due": self._day + FAVOUR_DAYS,
                               "coins": round(kg * PRICE[crop] * 0.8 + 60, -1)}

    def hearts(self, who: str) -> int:
        return min(10, self.friends[who] // FRIEND_PTS)

    def _befriend(self, who: str, pts: int):
        before = self.hearts(who)
        self.friends[who] = min(10 * FRIEND_PTS, self.friends[who] + pts)
        for need, pid, title, desc, gift in NB[who][4]:
            if before < need <= self.hearts(who) and pid not in self.world:
                self.world.append(pid)                   # buildings, presents and perks, each once
                kind, *rest = gift
                if kind == "coins":
                    self.coins += rest[0]
                elif kind == "part":
                    self.parts[rest[0]] += rest[1]
                elif kind == "item":
                    self.items[rest[0]] += rest[1]
                self.events.append({"type": "neighbour_built" if who in BUILDERS else "npc_gift",
                                    "who": who, "id": pid, "title": title, "desc": desc, "gift": gift})
        if self.hearts(who) > before:
            self.events.append({"type": "friendship", "who": who, "hearts": self.hearts(who)})
            self.gain_xp(HEART_XP)
            if self.hearts(who) >= 10:
                self._award("best_friend")
            k = self.chains.get(who, 99)
            st = self._step(who, k) if who in CHAINS else None
            if st and not st.get("post") and before < st["hearts"] <= self.hearts(who):
                self.events.append({"type": "story_open", "who": who, "step": k, "title": st["title"]})

    def _favour_done(self):
        f = self.favour
        self.coins += f["coins"]
        self.favour = None
        self.events.append({"type": "favour_done", **f})
        self.gain_xp(FAVOUR_XP)
        self._befriend(f["who"], FAVOUR_PTS)

    def neighbour(self, action: str, who: str, product=None):
        if who not in NB:
            raise ValueError(tr("no neighbour {who}", who=repr(who)))
        if who in self.away() and action in ("talk", "gift", "activity", "favour"):
            raise ValueError(tr("{name} is away in {place}", name=NB[who][1], place=POST_AWAY))
        if action == "favour":                           # hand over basket items for their request
            f = self.favour
            if not f or f["who"] != who or "product" not in f:
                raise ValueError(tr("they have not asked for anything from the basket"))
            n = min(self.produce[f["product"]], f["n"] - f["got"])
            if n < 1:
                raise ValueError(tr("nothing in the basket for this"))
            self.produce[f["product"]] -= n
            f["got"] += n
            if f["got"] >= f["n"]:
                self._favour_done()
            return {"gave": n}
        t = self.today
        if action == "talk":                             # the page only offers these when you stand next to them
            pts = 0 if who in t["talked"] else TALK_PTS
            if pts:
                t["talked"].append(who)
                self._befriend(who, pts)
            return {"pts": pts}
        if action == "gift":
            if who in t["gifted"]:
                raise ValueError(tr("one present a day is plenty"))
            if self.produce.get(product, 0) < 1:
                raise ValueError(tr("none of that in the basket"))
            if who in DECLINE and product == "truffle":  # pork-raised: turned down kindly, kept, and today's present unused
                return {"pts": 0, "declined": True, "line": DECLINE[who], "liked": False, "disliked": True}
            self.produce[product] -= 1
            t["gifted"].append(who)
            disliked = DISLIKES.get(who) == product      # they'd rather not, and say so kindly: no friendship for it
            pts = 0 if disliked else LIKED_PTS if product in NB[who][3] else GIFT_PTS
            self._befriend(who, pts)
            return {"pts": pts, "liked": product in NB[who][3], "disliked": disliked}
        if action == "activity":
            if who not in ACTIVITY:
                raise ValueError(tr("nothing to do together"))
            if who in t["did"]:
                raise ValueError(tr("once a day is enough"))
            aid, _label, (kind, *rest) = ACTIVITY[who]
            t["did"].append(who)
            if kind == "pts":
                self._befriend(who, rest[0])
            elif kind == "produce":
                self.produce[rest[0]] += rest[1]
            elif kind == "coins":
                self.coins += rest[0]
            else:
                self.items[rest[0]] += rest[1]
            if kind != "pts":
                self._befriend(who, ACTIVITY_PTS)
            return {"activity": aid, "reward": [kind, *rest], "pts": rest[0] if kind == "pts" else ACTIVITY_PTS}
        if action == "ride":                             # the village bus
            if who != "halawa":
                raise ValueError(tr("only Pak Halawa drives the bus"))
            fare = 0 if "free_bus" in self.world else BUS_FARE
            if self.coins < fare:
                raise ValueError(tr("the fare is {n} coins", n=BUS_FARE))
            self.coins -= fare
            return {"fare": fare}
        raise ValueError(tr("unknown action {action}", action=repr(action)))

    # ------------------------------------------------------------------ the mushroom house
    def shroom_lock(self, sp: str):
        """None when this species can be grown, else what it still needs."""
        kind, need = SPECIES[sp]["unlock"]
        if not self.shroom.built:
            return tr("build the mushroom house first")
        if kind == "level" and self.level < need:
            return tr("reach level {n}", n=need)
        if kind == "crop" and need not in self.crops_done:
            return tr("harvest {crop} once (for the straw)", crop=CROPS[need]['name'].lower())
        if kind == "upgrade" and need not in self.shroom.upgrades:
            return tr("needs the {thing}", thing=SHROOM_UPS[need][0].lower())
        return None

    def mushrooms(self, action: str, sp=None, n=1, uid=None):
        k = self.shroom
        if action == "build":
            if self.level < SHROOM_LEVEL:
                raise ValueError(tr("reach level {n} first", n=SHROOM_LEVEL))
            self._pay(SHROOM_COST)
            k.build()
            self._award("mycelium")
            return {"built": True}
        if not k.built:
            raise ValueError(tr("build the mushroom house first"))
        if action == "upgrade":
            if uid not in SHROOM_UPS or uid in k.upgrades:
                raise ValueError(tr("no such upgrade to buy"))
            title, _d, cost, lv = SHROOM_UPS[uid]
            if self.level < lv:
                raise ValueError(tr("reach level {n} first", n=lv))
            if uid == "rack3" and "rack2" not in k.upgrades:
                raise ValueError(tr("put in the second rack first"))
            self._pay(cost)
            k.upgrades.append(uid)
            return {"upgrade": uid}
        if action == "buy":
            if sp not in SPECIES or self.shroom_lock(sp):
                raise ValueError(self.shroom_lock(sp) if sp in SPECIES else tr("no such mushroom"))
            room = k.capacity() - len(k.bags)
            if n < 1 or n > room:
                raise ValueError(tr("room for {n} more baglogs", n=room))
            self._pay(SPECIES[sp]["bag"] * n)
            k.buy(sp, n)
            return {"bought": n, "sp": sp}
        if action == "mist":
            k.mist()
            return {"rh": round(k.rh)}
        if action == "air":
            k.air()
            return {}
        if action == "sweep":
            k.sweep()
            return {}
        if action == "harvest":
            got = k.harvest()
            for s2, packs in got.items():
                self.produce[s2] += packs
            if k.picked >= 100:
                self._award("forager")
            xp = sum(SPECIES[s2]["sell"] * packs for s2, packs in got.items())
            self.gain_xp(xp)
            return {"got": got, "xp": round(xp)}
        if action == "clear":
            r = k.clear()
            self.parts["fertilizer"] = self.parts.get("fertilizer", 0) + r["sacks"]
            return r
        raise ValueError(tr("unknown action {action}", action=repr(action)))

    def _pay(self, cost: float):
        if self.coins < cost:
            raise ValueError(tr("needs {n} coins", n=round(cost)))
        self.coins -= cost

    def unit_price(self, product: str) -> float:
        """Today's price for one egg, litre, bundle, truffle, fish, mango or pack of mushrooms."""
        if product in SPECIES:
            return SPECIES[product]["sell"] * self.price_mult()
        a = next(x for x in ANIMALS.values() if x["product"] == product)
        if product == "fish":                            # the harbour's slipway, ice house and breakwater raise the price
            return a["sell"] * a["kg"] * self.price_mult() * HARBOUR_FISH_K[self.projects.get("harbour", 0)]
        return a["sell"] * self.price_mult()

    def sell(self, product: str, n):
        if product not in self.produce:
            raise ValueError(product)
        have = self.produce[product]
        n = have if n == "all" else int(n)
        if n < 1 or n > have:
            raise ValueError(tr("not that many in the basket"))
        coins = n * self.unit_price(product)
        self.produce[product] -= n
        self.coins += coins
        if self.coins >= 50000:
            self._award("rich")
        return {"sold": n, "product": product, "coins": round(coins)}

    def deliver(self):
        """Hand the buyer what the basket holds for their order."""
        o = self.order
        if not o or "product" not in o:
            raise ValueError(tr("no order for animal produce right now"))
        n = min(self.produce[o["product"]], o["kg"] - o["got"])
        if n < 1:
            raise ValueError(tr("nothing in the basket for this order"))
        self.produce[o["product"]] -= n
        o["got"] += n
        if o["got"] >= o["kg"]:
            self.coins += o["bonus"]
            self.order = None
            self.events.append({"type": "order_done", **o})
            self.gain_xp(ORDER_XP)
            self._award("trader")
        return {"delivered": n}

    def use(self, item: str):
        if self.items.get(item, 0) < 1:
            raise ValueError(tr("none left: buy one first"))
        self.items[item] -= 1
        mins = IT[item][4]
        if item == "coat":
            self.coated += COAT_BEDS
        elif item == "tea":
            for h in self.houses:
                for b in h.beds:
                    if b.crop and b.health > 0:
                        b.health = min(100.0, b.health + 30.0)
        else:
            self.boosts[item] = max(self.boosts.get(item, 0), self.houses[0].ticks) + mins * TICKS_PER_MIN
        self.events.append({"type": "used", "item": item})

    # ------------------------------------------------------------------ visitor actions
    # ------------------------------------------------------------------ endeavours: the empang and the petting zoo
    def venture_cost(self, vid: str) -> int:
        cost = ENDEAVOURS[vid][3]
        return round(cost * (1 - PARTNER_SHARE)) if PARTNER in self.keeps else cost

    def venture_lock(self, vid: str) -> str:
        *_x, lv, after = ENDEAVOURS[vid]
        for a in after:
            kind, _s, what = a.partition(":")
            if kind == "pen" and what not in self.ranch.pens:
                return tr("build the {pen} first", pen=PENS[what][0].lower())
            if kind == "keep" and what not in self.keeps:
                return tr("needs {thing}", thing=KEEPSAKES[what][0])
            if not what and a not in self.ventures:
                return tr("build {thing} first", thing=ENDEAVOURS[a][1].lower())
        return tr("needs level {n}", n=lv) if self.level < lv else ""

    def venture(self, action: str, vid=None):
        if action == "build":
            if vid not in ENDEAVOURS:
                raise ValueError(tr("no such endeavour {vid}", vid=repr(vid)))
            if vid in self.ventures:
                raise ValueError(tr("it's already built"))
            why = self.venture_lock(vid)
            if why:
                raise ValueError(why)
            self._pay(self.venture_cost(vid))
            self.ventures.append(vid)
            self.ranch.big_pond = "jetty" in self.ventures
            if vid == "hut":
                self._award("host")
            self.events.append({"type": "venture", "id": vid, "partner": PARTNER in self.keeps})
            return {"built": vid}
        if action == "fish":                             # your own cast from the jetty, after the fishing game: once a day
            if "jetty" not in self.ventures:
                raise ValueError(tr("build the jetty first"))
            if not self.ranch.pens["pond"].n:
                raise ValueError(tr("stock the pond first"))
            if self.today.get("fished"):
                raise ValueError(tr("you've had your fishing for today"))
            self.today["fished"] = True
            self.produce["fish"] += FISH_CATCH
            self.gain_xp(FISH_XP)
            return {"fish": FISH_CATCH, "xp": round(FISH_XP)}
        raise ValueError(tr("unknown action {action}", action=repr(action)))

    def _guests(self):
        """The morning's visitors: anglers at the fishing hut, families and school trips at the petting zoo, and the
        story's turtle nights or guesthouse rooms once their fund is paid."""
        story = [FUNDS[f]["income"] for f in self.plot["funds"] if FUNDS[f].get("income") in STORY_INCOME]
        if not {"hut", "zoo"} & set(self.ventures) and not story:
            return
        day = self._day % SEASON_DAYS
        wk = WEEKEND_K if day in WEEKEND else 1.0
        sky = WEATHER_K.get(self.today["weather"], 1.0)
        wobble = 0.8 + 0.4 * ((self._day * 6151) % 1000) / 1000
        fest = 2.0 if self.today.get("festival") else 1.0
        ev = {"type": "guests", "anglers": 0, "hut": 0, "visitors": 0, "zoo": 0, "school": 0}
        pond = self.ranch.pens.get("pond")
        if "hut" in self.ventures and pond and pond.n:
            n = round(ANGLERS * ANGLER_SEASON[self.season_of(self._day)[0]] * wk * sky * wobble * fest * (0.5 if pond.clean < 40 else 1.0))
            ev.update(anglers=n, hut=n * ANGLER_FEE)
        barn = self.ranch.pens.get("barn")
        if "zoo" in self.ventures and barn:
            k = (0.5 if barn.clean < DIRTY_BELOW or barn.sick else 1.0) * (CALF_K if "promise_ita" in self.keeps else 1.0)
            n = round(ZOO_VISITORS * wk * max(sky, 0.3) * wobble * fest * k)
            kids = SCHOOL_KIDS if day == SCHOOL_DAY and "drawings" in self.keeps and sky > 0 else 0
            ev.update(visitors=n, school=kids, zoo=n * ZOO_FEE + kids * SCHOOL_FEE)
        ev.update(turtle=0, rooms=0, story=0)
        for inc in story:                                # a fixed crowd, doubled on a feast day
            fee, n = STORY_INCOME[inc]
            n = round(n * fest)
            ev["turtle" if inc == "turtle_watch" else "rooms"] = n
            ev["story"] += n * fee
        got = ev["hut"] + ev["zoo"] + ev["story"]
        if not got:
            return
        self.coins += got
        self.guests["anglers"] += ev["anglers"]
        self.guests["visitors"] += ev["visitors"] + ev["school"]
        self.guests["school"] += 1 if ev["school"] else 0
        self.guests["earned"] += got
        if self.guests["visitors"] >= 200:
            self._award("zookeeper")
        self.events.append(ev)
        self.gain_xp(got)

    # ------------------------------------------------------------------ vehicles and Gawalo
    def vehicle_lock(self, vid: str) -> str:
        _t, _d, _c, lv, keep = VEHICLES[vid]
        if keep and keep not in self.keeps:
            return tr("needs {thing} (Pak Halawa's story)", thing=KEEPSAKES[keep][0].lower())
        return tr("needs level {n}", n=lv) if self.level < lv else ""

    def buy_vehicle(self, vid: str):
        if vid not in VEHICLES:
            raise ValueError(tr("no vehicle {vid}", vid=repr(vid)))
        if vid in self.vehicles:
            raise ValueError(tr("you already have one"))
        why = self.vehicle_lock(vid)
        if why:
            raise ValueError(why)
        self._pay(VEHICLES[vid][2])
        self.vehicles.append(vid)
        self._award("biker" if vid == "bike" else "driver")
        self.events.append({"type": "vehicle", "id": vid})
        return {"vehicle": vid}

    def city_stops(self) -> list[str]:
        if self.city["day"] != self._day:
            self.city = {**self.city, "day": self._day, "done": []}
        return self.city["done"]

    def city_trip(self, action: str, crop=None):
        """A day trip to Gawalo by car: the big market once a day, Nenek once a season, the wholesaler any time."""
        if "car" not in self.vehicles:
            raise ValueError(tr("Gawalo is 34 km: you need the car"))
        done = self.city_stops()
        if action in done:
            raise ValueError(tr("you've been there today"))
        if action == "nenek":
            season = self._day // SEASON_DAYS
            if self.city["nenek_season"] == season:
                raise ValueError(tr("you saw Nenek this season: she'll scold you for spending on petrol"))
            self.city["nenek_season"] = season
            for _kind, item, n in NENEK_GIFT:
                self.items[item] += n
            self.gain_xp(NENEK_XP)
            out = {"gift": [list(x) for x in NENEK_GIFT]}
            if self.chapter == 5 and "nenek_town" not in self.talk["flags"] and "notebook" in self.keeps:
                self._story_event("town")                # the visit the notebook asked for: "ask me properly"
                return {**out, "beat": "ch6_nenek_town"}
            v = next((v for v in NENEK_VISITS if v["id"] not in self.plot["visits"] and self._met_all(v["gate"])), None)
            if v:                                        # her seasonal visit: the next one whose time has come
                prod, n = v.get("bring") or (None, 0)
                if prod and self.produce.get(prod, 0) >= n:
                    self.produce[prod] -= n
                self._settle((), v["reward"])
                self.plot["visits"].append(v["id"])
                out["visit"] = v["id"]
            return out
        if action == "market":
            got = 0.0
            for prod, n in list(self.produce.items()):
                if n > 0:
                    got += n * self.unit_price(prod) * CITY_MARKET_K
                    self.produce[prod] = 0
            if not got:
                raise ValueError(tr("the basket is empty"))
            self.coins += got
            done.append(action)
            return {"coins": round(got)}
        if action == "seeds":
            if crop not in CROP_TREE or self.crop_lock(crop):
                raise ValueError(self.crop_lock(crop) if crop in CROP_TREE else tr("no such seed"))
            price = round(self.seed_price(crop) * WHOLESALE_K) * WHOLESALE_PACK
            self._pay(price)
            self.seeds[crop] = self.seeds.get(crop, 0) + WHOLESALE_PACK
            self.packets += WHOLESALE_PACK
            return {"crop": crop, "n": WHOLESALE_PACK, "paid": price}
        raise ValueError(tr("no stop {action} in Gawalo", action=repr(action)))

    # ------------------------------------------------------------------ village projects
    def project_lock(self, pid: str) -> str:
        """Why the next stage of a village project can't be funded yet ('' when it can, money aside)."""
        stages = PROJECTS[pid][2]
        k = self.projects.get(pid, 0)
        if k >= len(stages):
            return "finished"
        lv = stages[k][1]
        return tr("needs level {n}", n=lv) if self.level < lv else ""

    def project(self, pid: str):
        """Fund the next stage: its patrons count it as a friendship, and the farm grows with the village (xp)."""
        if pid not in PROJECTS:
            raise ValueError(tr("no project {pid}", pid=repr(pid)))
        why = self.project_lock(pid)
        if why:
            raise ValueError(why)
        _title, patrons, stages = PROJECTS[pid]
        k = self.projects.get(pid, 0)
        cost, _lv, title, desc, thanks = stages[k]
        self._pay(cost)
        self.projects[pid] = k + 1
        for who in patrons:
            self._befriend(who, PROJECT_PTS * (2 if k == len(stages) - 1 else 1))
        self.gain_xp(cost * PROJECT_XP_K)
        self.events.append({"type": "project", "id": pid, "tier": k + 1, "title": title, "desc": desc,
                            "thanks": list(thanks), "done": k + 1 == len(stages)})
        return {"project": pid, "tier": k + 1}

    def leave(self):
        """The last page: drive to Toyawa airport. The farm runs on; you come back to visit."""
        if self.chapter != len(CHAPTERS) - 1:
            raise ValueError(tr("not yet: Grandpa's notebook isn't at the last page"))
        ch = self._chapter(self.chapter)                 # the gate, the plot's needs and whatever your choices added
        self._settle(ch["needs"], ch["reward"])
        self.chapter += 1
        self.ended = True
        self.week_from = self.coins
        self.plot["days"]["ended"] = self._day
        self.plot["opened"] = self._abs()
        self._award("come_back")
        self._story_awards()
        self.events.append({"type": "chapter_done", "chapter": self.chapter - 1, "title": ch["title"], "reward": ch["reward"], "ending": True,
                            "scene": ch["scene"], "panels": ch["panels"], "card": ch["card"]})
        return {"chapter": self.chapter - 1}

    # ------------------------------------------------------------------ cheats
    def cheat(self, text: str) -> dict:
        """A typed cheat, e.g. "coins 5000" or "hearts sari 8". The farm remembers that it was used."""
        words = str(text).lower().replace("'", "").replace("-", " ").split()
        if not words or words[0] not in CHEATS:
            raise ValueError(tr("unknown cheat: that's not on the menu"))
        key, args = words[0], words[1:]
        rest = CHEATS[key][1].lower().replace("'", "").replace("-", " ").split()[1:]
        if args[:len(rest)] == rest:                     # the dish's full name was typed
            args = args[len(rest):]
        w = CHEATS[key][0]

        def num(i, default):
            try:
                return int(args[i]) if len(args) > i else default
            except ValueError:
                raise ValueError(tr("{word}: {value} is not a number", word=w, value=repr(args[i]))) from None
        if w == "help":
            return {"cheats": {k: v[2] for k, v in CHEATS.items()}}
        before = self.level
        if w == "coins":
            self.coins += num(0, 10000)
        elif w == "xp":
            self.xp += max(0, num(0, 1000))
        elif w == "level":
            lv = max(1, min(len(LEVELS), num(0, len(LEVELS))))
            self.xp = max(self.xp, LEVELS[lv - 1])
        elif w == "shed":
            n = max(0, num(0, 10))
            self.parts.update({k: max(self.parts[k], n) for k in PT})
            self.items.update({k: max(self.items[k], n) for k in IT})
            self.tools += [t[0] for t in TOOLS if t[0] not in self.tools]
        elif w == "seeds":
            n = max(0, num(0, 10))
            for c in self.crops_open():
                self.seeds[c] = max(self.seeds.get(c, 0), n)
        elif w == "crops":                               # every crop counts as grown once, so the whole tree opens by level
            self.crops_done += [c for c in CROP_TREE if c not in self.crops_done]
        elif w == "keeps":
            self.keeps += [k for k in KEEPSAKES if k not in self.keeps]
        elif w == "hearts":
            who = args[0] if args else "all"
            if who != "all" and who not in NB:
                raise ValueError(tr("nobody called {who}: try {names}", who=repr(who), names=", ".join(NB)))
            for n in (NB if who == "all" else [who]):
                self.friends[n] = max(self.friends[n], max(0, min(10, num(1, 10))) * FRIEND_PTS)
        elif w == "grow":                                # every growing bed ripe now
            for h in self.houses:
                for b in h.beds:
                    if b.crop and b.health > 0:
                        b.days = max(b.days, b.target_days)
        elif w == "ranch":                               # every pen fed, clean and well
            for p in self.ranch.pens.values():
                p.feed = p.clean = p.health = 100.0
                p.sick = False
        elif w == "fix":                                 # every fault and problem gone
            for r in self.repairs:
                self.houses[r["house"]].b.fault(r["fault"], False)
            if self.trouble and self.trouble["kind"] == "roadblock":
                self.repairs.append({"item": self.trouble["item"], "kind": "roadblock"})
            self.cleared += [r["item"] for r in self.repairs if r["kind"] == "roadblock" and r["item"] not in self.cleared]
            self.repairs = []
            if self.trouble:
                h = self.houses[self.trouble["house"]]
                h.b.plant.faults.clear()
                h.challenge = None
                self.trouble = None
        self.cheated = True
        if self.level > before:
            self._levelled(before)
        self._check_unlocks()
        self.events.append({"type": "cheat", "text": " ".join(words)})
        return {"cheat": w, "dish": CHEATS[key][1]}

    # ------------------------------------------------------------------ machines and hired hands
    def machine_lock(self, mid: str) -> str:
        *_x, lv, after = MACHINES[mid]
        for a in after:
            if a == "pen" and not self.ranch.pens:
                return tr("build a pen first")
            if a == "kumbung" and not self.shroom.built:
                return tr("build the mushroom house first")
            if a in UP and a not in self.upgrades:
                return tr("needs {thing}", thing=UP[a][1].lower())
        return tr("needs level {n}", n=lv) if self.level < lv else ""

    def machine(self, action: str, mid: str):
        if mid not in MACHINES:
            raise ValueError(tr("no machine {mid}", mid=repr(mid)))
        if action == "buy":
            if mid in self.machines:
                raise ValueError(tr("you already have one"))
            why = self.machine_lock(mid)
            if why:
                raise ValueError(why)
            self._pay(MACHINES[mid][3])
            self.machines[mid] = True
            self._award("first_machine")
            self._hands_off()
            return {"machine": mid}
        if action == "toggle":
            if mid not in self.machines:
                raise ValueError(tr("buy it first"))
            self.machines[mid] = not self.machines[mid]
            return {"on": self.machines[mid]}
        raise ValueError(tr("unknown action {action}", action=repr(action)))

    def staff_action(self, action: str, who: str):
        if who not in STAFF:
            raise ValueError(tr("nobody called {who} works here", who=repr(who)))
        name, _job, _d, wage, promise, _areas = STAFF[who]
        if action == "hire":
            if who in self.staff:
                raise ValueError(tr("{name} already works here", name=name))
            if promise not in self.keeps:
                raise ValueError(tr("{name} hasn't promised yet: finish their story first", name=name))
            self._pay(wage)                              # the first day's wage, now
            self.staff.append(who)
            self.paid.append(who)
            self._award("first_hire")
            self._hands_off()
            return {"hired": who}
        if action == "dismiss":
            if who not in self.staff:
                raise ValueError(tr("{name} doesn't work here", name=name))
            self.staff.remove(who)
            return {"dismissed": who}
        raise ValueError(tr("unknown action {action}", action=repr(action)))

    def coverage(self) -> dict:
        """Which areas run by themselves."""
        on = self.machines.get
        return {"greenhouse": "robot" in self.upgrades and all(on(m) for m in ("sprayer", "doser", "seeder")),
                "repairs": "yuni" in self.staff,
                "ranch": not self.ranch.pens or "ita" in self.staff or all(on(m) for m in ("feeder", "collector", "scraper")),
                "mushroom": not self.shroom.built or (bool(on("picker")) and {"humidistat", "fan"} <= set(self.shroom.upgrades)),
                "market": "halawa" in self.staff}

    def _hands_off(self):
        if all(self.coverage().values()):
            self._award("hands_off")

    def _log(self, line: str):
        self.auto_log.insert(0, f"{self.houses[0].b.plant.clock_min // 60:02d}:00 {line}")
        del self.auto_log[12:]

    def _short_of(self, what: str, who: str):
        """A machine or a hand ran out of something: say so once a day."""
        if what not in self._short:
            self._short.add(what)
            self.events.append({"type": "auto_short", "what": what, "name": self._name(what) if what in PT else
                                tr("{crop} seed", crop=CROPS[what]['name'].lower()) if what in CROPS else what, "who": who})

    def _works(self, who: str) -> bool:
        return who in self.staff and who in self.paid

    def _reseed(self, hi: int, z: int, crop: str, variant: int):
        if not self.seeds.get(crop) and self._works("halawa") and self.coins - self.seed_price(crop) >= RESERVE:
            self.buy_seeds(crop, 1)                      # the manager fetches a packet
        if not self.seeds.get(crop):
            self._short_of(crop, "seeder")
            return
        try:
            self._command({"cmd": "plant", "house": hi, "zone": z, "crop": crop, "variant": variant})
            self._log(tr("Auto-seeder replanted {house} bed {n} with {crop}", house=HOUSE_NAMES[hi], n=z + 1, crop=CROPS[crop]['name'].lower()))
        except ValueError:
            pass

    def _automate(self, hour: int):
        """Once an hour: every machine that is switched on, and every hand at work, does its chores."""
        on = self.machines.get
        if on("sprayer"):
            for hi, h in enumerate(self.houses):
                for z, b in enumerate(h.beds):
                    if b.pest:
                        if self.parts["neem"] < 1:
                            self._short_of("neem", "sprayer")
                            break
                        self.parts["neem"] -= 1
                        b.pest = False
                        self._log(tr("Sprayer cleared pests in {house} bed {n}", house=HOUSE_NAMES[hi], n=z + 1))
        if on("doser"):
            for h in self.houses:
                p, c = h.b.plant, h.b.plant.cfg
                for k, full, part in (("a", c.stock_l, "fertilizer"), ("b", c.stock_l, "fertilizer"), ("acid", c.acid_l, "acid")):
                    if p.stock[k] < LOW_TANK * full:
                        if self.parts[part] < 1:
                            self._short_of(part, "doser")
                            continue
                        self._call(h, {"cmd": "refill", "tank": k})
                        self.parts[part] -= 1
                        self._log(tr("Float valve topped up the acid jug") if k == "acid" else tr("Float valve topped up stock tank {tank}", tank=k.upper()))
        ita = self._works("ita")
        for pid, p in list(self.ranch.pens.items()):
            if not p.n and not (ita and pid == "pond"):
                continue
            a = self.ranch.animal(pid)
            if p.n and (on("feeder") or ita) and p.feed < FEED_BELOW:
                if self.parts[a["feed"]] < 1:
                    self._short_of(a["feed"], "Ita" if ita else "feeder")
                else:
                    self.animals("feed", pid)
            if p.n and (on("scraper") or ita) and p.clean < CLEAN_BELOW:
                self.animals("clean", pid)
            if self.ranch.ready(pid) and (ita or (on("collector") and pid != "pond")):
                r = self.animals("collect", pid)
                self._log(tr("Ita collected {n} {product}", n=r['units'], product=LOG_PRODUCT.get(r['product'], r['product'])) if ita else
                          tr("The belt collected {n} {product}", n=r['units'], product=LOG_PRODUCT.get(r['product'], r['product'])))
            if ita and p.n and pid != "pond" and not p.petted:
                self.animals("pet", pid)
            if ita and p.sick:
                if self.parts[a["medicine"]] < 1:
                    self._short_of(a["medicine"], "Ita")
                else:
                    self.animals("treat", pid)
                    self._log(tr("Ita treated the {pen}", pen=PENS[pid][0].lower()))
            if ita and pid == "pond" and not p.n and self.coins - a["price"] * self.ranch.cap(pid) >= RESERVE:
                self.animals("buy", pid)                 # restock the pond with fingerlings
                self._log(tr("Ita restocked the fish pond"))
        k = self.shroom
        if on("picker") and k.built:
            if any(b.stage == "ready" for b in k.bags):
                self.mushrooms("harvest")
                self._log(tr("The trolley picked the mushrooms"))
            if any(b.stage in ("spent", "mould") for b in k.bags):
                self.mushrooms("clear")
            if k.clean < SHROOM_SWEEP_BELOW:
                self.mushrooms("sweep")
        if self._works("yuni"):
            self._technician()
        if self._works("halawa") and hour == 7:
            self._restock()
        if hour == SELL_HOUR and (on("truck") or self._works("halawa")):
            got, keep = 0.0, self.keep_back()
            for prod, n in list(self.produce.items()):
                n -= keep.get(prod, 0)
                if n > 0:
                    got += self.sell(prod, n)["coins"]
            if got:
                self._log(tr("Pak Halawa sold the basket for {n} coins", n=round(got)) if self._works("halawa") else
                          tr("The truck sold the basket for {n} coins", n=round(got)))
                self.events.append({"type": "auto_sold", "coins": round(got)})

    def keep_back(self) -> dict:
        """What the truck and the manager leave in the basket: what open stories, the order and the favour still need,
        and GIFT_KEEP of everything a villager likes, so there is always a present to hand."""
        want: dict[str, int] = {}
        open_needs = [n for who in CHAINS for st in [self._step(who, self.chains[who])] if st for n in st["needs"]]
        if self.chapter < len(CHAPTERS):                 # and the open page: Nenek's Sowuli meal, the door's favours
            open_needs += self._chapter(self.chapter)["needs"]
        if self.ended:                                   # and the second notebook's unwritten pages
            open_needs += [n for pg in SECOND_NOTEBOOK if pg["id"] not in self.plot["pages"] for n in pg["needs"]]
        for n in open_needs:
            if n[0] == "give":
                want[n[1]] = want.get(n[1], 0) + n[2]
        for x, key in ((self.order, "kg"), (self.favour, "n")):
            if x and "product" in x:
                want[x["product"]] = want.get(x["product"], 0) + x[key] - x.get("got", 0)
        liked = {p for n in NPCS for p in n[3]}
        for p in self.produce:
            if p in liked:
                want[p] = want.get(p, 0) + GIFT_KEEP
        return want

    def _technician(self):
        """Kak Yuni: finds the running fault, then repairs whatever she has the parts for."""
        tb = self.trouble
        if tb and tb["kind"] == "problem" and self.houses[tb["house"]].challenge:
            hi = tb["house"]
            self._challenge(hi, {"cmd": "challenge", "action": "answer", "fault": self.houses[hi].challenge["fault"]})
            self.events[-1]["by"] = "yuni"
        for rep in list(self.repairs):
            if rep["kind"] != "problem":
                continue
            fault, hi = rep["fault"], rep["house"]
            miss = self.missing(FIX[fault])
            if miss:
                for x in miss:
                    self._short_of(x, "Kak Yuni")
                continue
            for x in FIX[fault][1]:
                self.parts[x] -= 1
            self.repairs.remove(rep)
            self.houses[hi].b.fault(fault, False)
            self.events.append({"type": "repaired", "house": hi, "fault": fault, "hired": False, "kind": "problem", "by": "yuni"})
            self._log(tr("Kak Yuni fixed {house}: {fault}", house=HOUSE_NAMES[hi], fault=fault.replace('_', ' ')))

    def _restock(self):
        """Pak Halawa's morning round: bring the shed up to KEEP of everything the farm uses, money allowing."""
        want = {"neem", "fertilizer", "acid"}
        want |= {ANIMALS[PENS[pid][1]]["feed"] for pid, p in self.ranch.pens.items() if p.n} | ({"vet_kit"} if self.ranch.pens else set())
        if "yuni" in self.staff:
            want |= {x for _t, parts in FIX.values() for x in parts}
        bought = []
        for part in sorted(want):
            while self.parts[part] < KEEP and self.coins - PT[part][3] >= RESERVE:
                self.buy(part)
                bought.append(part)
        for crop in {b.crop for h in self.houses for b in h.beds if b.crop}:
            while self.seeds.get(crop, 0) < KEEP and not self.crop_lock(crop) and self.coins - self.seed_price(crop) >= RESERVE:
                self.buy_seeds(crop, 1)
                bought.append(crop)
        if bought:
            self._log(tr("Pak Halawa restocked the shed ({n} things)", n=len(bought)))

    # ------------------------------------------------------------------ the story
    def _need(self, n) -> tuple[int, int]:
        """What the farm has towards one need, and what it takes."""
        k, a = n[0], n[1:]
        has = {"level": lambda: self.level, "harvests": lambda: self.harvests, "beds": lambda: self.open_beds[0],
               "houses": lambda: len(self.houses), "pens": lambda: len(self.ranch.pens),
               "upgrade": lambda: int(a[0] in self.upgrades), "land": lambda: int(a[0] in self.land),
               "pen": lambda: int(a[0] in self.ranch.pens), "crop": lambda: int(a[0] in self.crops_done),
               "keep": lambda: int(a[0] in self.keeps), "hearts": lambda: self.hearts(a[0]),
               "friends": lambda: sum(1 for w in NB if w not in self.away() and self.hearts(w) >= a[1]),
               "give": lambda: self.produce[a[0]], "parts": lambda: self.parts[a[0]], "pay": lambda: int(self.coins),
               "vehicle": lambda: int(a[0] in self.vehicles), "handsoff": lambda: int(all(self.coverage().values())),
               "projects": lambda: sum(self.projects.values()), "project": lambda: self.projects.get(a[0], 0),
               "soon": lambda: 0,
               # the plot's own: checked, never handed over
               "flag": lambda: int(a[0] in self.talk["flags"]),
               "chose": lambda: int(any(s in self.talk["flags"] for o in STORY_CHOICES[a[0]]["options"] for s in o["sets"])),
               "fund": lambda: int(a[0] in self.plot["funds"]), "chapter": lambda: self.chapter,
               "venture": lambda: int(a[0] in self.ventures), "beat": lambda: int(a[0] in self.plot["beats"]),
               "ended": lambda: int(self.ended)}[k]()
        need = {"hearts": a[-1:], "friends": a[:1], "give": a[1:], "parts": a[1:], "project": a[1:]}.get(
            k, a if k in ("level", "harvests", "beds", "houses", "pens", "pay", "projects", "chapter") else (1,))
        return int(has), int(need[0])

    def _needs(self, needs) -> list[dict]:
        out = []
        for n in needs:
            have, need = self._need(n)
            out.append({"k": n[0], "a": list(n[1:]), "have": have, "need": need})
        return out

    # the plot's resolvers: a chapter or a step as it reads now, for the flags you hold
    def _abs(self) -> int:
        """The absolute hour on the farm: the plot's clock."""
        return self._day * 24 + self._hour

    def _has(self, c: str) -> bool:
        """A line's condition: a flag (a leading "!" for not), or "pen:<id>" built."""
        neg = c.startswith("!")
        c = c[1:] if neg else c
        ok = c[4:] in self.ranch.pens if c.startswith("pen:") else c in self.talk["flags"]
        return ok != neg

    def _lines(self, ls) -> list:
        return [list(ln[:3]) for ln in ls if len(ln) < 4 or self._has(ln[3])]

    def _lines_panels(self, ls, ps):
        keep = [len(ln) < 4 or self._has(ln[3]) for ln in ls]
        return [list(ln[:3]) for ln, k in zip(ls, keep) if k], [p for p, k in zip(ps, keep) if k]

    def _met(self, n) -> bool:
        have, need = self._need(n)
        return have >= need

    def _met_all(self, needs) -> bool:
        return all(self._met(n) for n in needs)

    def _chapter(self, i: int) -> dict:
        """A chapter as it reads now: the gate plus the plot's needs, rewards, goal and lines for the flags you hold."""
        raw = CHAPTERS[i]
        on = lambda key: [v for f, v in raw.get(key, {}).items() if self._has(f)]   # noqa: E731
        ch = dict(raw)
        ch["gate"] = tuple(raw["needs"])
        ch["needs"] = tuple(raw["needs"]) + tuple(raw.get("plot", ())) + tuple(n for v in on("plot_if") for n in v)
        ch["reward"] = tuple(raw["reward"]) + tuple(r for v in on("reward_if") for r in v)
        ch["goal"] = " ".join([raw["goal"], *on("goal_if")])
        if "panels" in raw:
            ch["scene"], ch["panels"] = self._lines_panels(raw["scene"], raw["panels"])
        else:
            ch["scene"] = self._lines(raw["scene"])
        if i == len(CHAPTERS) - 1:                       # the closing card
            names = ", ".join(self.plot["door_names"])
            ch["card"] = [CARD[0]] + [_door_fill(t, names) for f, t in CARD[1:] if self._has(f)]
        return ch

    def _step(self, who: str, k: int):
        """Step k of a villager's story as it reads now (None past the last): its "if" for your flags, a heart sooner
        with its "early" flag, and "post" as the letter that finishes it (None when it's told face to face)."""
        steps = CHAINS[who]
        if k >= len(steps):
            return None
        st = dict(steps[k])
        for f, over in st.pop("if", {}).items():
            if self._has(f):
                st.update(over)
                break
        post = st.get("post")
        st["post"] = next((ltr for f, ltr in post.items() if self._has(f)), None) if isinstance(post, dict) else post
        if not st["post"] and who in self.away():        # gone before this was told face to face: it comes with his next letter
            st["post"] = next((sj["post"] for j in range(k + 1, len(steps)) if (sj := self._step(who, j))["post"]), None)
            if st["post"]:
                st["scene"] = ()
        if st.get("early") and self._has(st["early"]):
            st["hearts"] -= 1
        st["scene"] = self._lines(st["scene"])
        return st

    def away(self) -> set:
        """Villagers who have left the coast: Pak Budi goes home after a Ladunö that keeps the beach."""
        return {"budi"} if "ladu_beach" in self.talk["flags"] and "ch7_budi_after" in self.plot["beats"] else set()

    def fund_cost(self, fid: str) -> int:
        f = FUNDS[fid]
        return next((c for fl, c in f.get("cost_if", {}).items() if self._has(fl)), f["cost"])

    def fund_open(self, fid: str) -> bool:
        return self._met(FUNDS[fid]["open"])

    def _need_why(self, n) -> str:
        k = n[0]
        if k == "friends":
            return tr("needs {n} friends at {hearts} hearts", n=n[1], hearts=n[2])
        if k == "hearts":
            return tr("needs {hearts} hearts with {name}", hearts=n[2], name=NB[n[1]][1])
        if k == "chose":
            return CHOICE_LABEL[n[1]] if n[1] in CHOICE_LABEL else tr("decide first")
        if k == "ended":
            return tr("after the drive to Toyawa")
        if k == "flag":
            return FLAG_LABEL[n[1]] if n[1] in FLAG_LABEL else tr("not on this path")
        return tr("not ready yet")

    def fund_lock(self, fid: str) -> str:
        """Why a story fund can't be paid yet ('' when it can, money aside)."""
        if fid in self.plot["funds"]:
            return "paid"
        f = FUNDS[fid]
        if not self.fund_open(fid):
            return self._need_why(f["open"])
        for fl, needs in f.get("needs_if", {}).items():
            if self._has(fl):
                for n in needs:
                    if not self._met(n):
                        return self._need_why(n)
        return ""

    def _story_step(self):
        """Where the notebook is, the plot around it, and each villager's story: what the next step needs."""
        p, i = self.plot, self.chapter
        ch = self._chapter(i) if i < len(CHAPTERS) else None
        chains, steps = {}, {}
        for who in CHAINS:
            k = self.chains[who]
            st = self._step(who, k)
            chains[who] = {"done": k, "open": bool(st) and not st["post"] and self.hearts(who) >= st["hearts"],
                           "needs": self._needs(st["needs"]) if st else []}
            last = CHAINS[who][k - 1] if k else None
            if last and ("if" in last or any(len(ln) > 3 for ln in last["scene"])):
                steps[who] = self._step(who, k - 1)["scene"]          # the last step told, as it was told
        out = {"chapter": i, "needs": self._needs(ch["needs"]) if ch else [], "chains": chains,
               "keeps": self.keeps, "letters": self.letters,
               "goal": ch["goal"] if ch else None, "handover": ch.get("handover") if ch else None,
               "manual": bool(ch and ch.get("manual")), "turn": ch.get("turn") if ch else None,
               "waiting": bool(ch) and self._waiting(ch),
               "beats": p["beats"], "notes": p["notes"], "funds": p["funds"], "choice": p["choice"],
               "door_names": p["door_names"], "visits": p["visits"], "pages": p["pages"], "away": sorted(self.away()),
               "posted": p["posted"],
               "storm_day": p["storm_day"],
               "fund_cost": {f: self.fund_cost(f) for f in FUNDS}, "fund_open": {f: self.fund_open(f) for f in FUNDS},
               "fund_locks": {f: self.fund_lock(f) for f in FUNDS},
               "scenes": {j: self._chapter(j)["scene"] for j in range(min(i, len(CHAPTERS)))
                          if any(len(ln) > 3 for ln in CHAPTERS[j]["scene"])},
               "steps": steps}
        if self.ended:
            out["page_needs"] = {pid: self._needs(pg["needs"]) for pid, pg in PAGE.items()}
        if i >= len(CHAPTERS) - 1:
            e = self._chapter(len(CHAPTERS) - 1)
            out["ending"] = {"lines": e["scene"], "panels": e["panels"], "card": e["card"]}
        return out

    def _settle(self, needs, reward):
        """Check every need, hand over what's handed over, then the reward."""
        for n in needs:
            have, need = self._need(n)
            if have < need:
                raise ValueError(tr("not ready yet"))
        for n in needs:
            if n[0] == "give":
                self.produce[n[1]] -= n[2]
            elif n[0] == "parts":
                self.parts[n[1]] -= n[2]
            elif n[0] == "pay":
                self.coins -= n[1]
        for kind, *r in reward:
            if kind == "coins":
                self.coins += r[0]
            elif kind == "xp":
                self.gain_xp(r[0])
            elif kind == "item":
                self.items[r[0]] += r[1]
            elif kind == "part":
                self.parts[r[0]] += r[1]
            elif kind == "produce":
                self.produce[r[0]] += r[1]
            elif kind == "keep" and r[0] not in self.keeps:
                self.keeps.append(r[0])
                if r[0] in DAY_KEYS:                     # a promise: its letter comes some days later
                    self.plot["days"].setdefault(r[0], self._day)
            elif kind == "letter" and r[0] not in self.letters:
                self.letters.append(r[0])
            elif kind == "seeds":
                self.seeds[r[0]] = self.seeds.get(r[0], 0) + r[1]
            elif kind == "cosmetic" and r[0] not in self.owned:
                self.owned.append(r[0])
        self._check_unlocks()                            # a keepsake can open an heirloom crop

    def _story_awards(self):
        told = sum(1 for w, k in self.chains.items() if k >= len(CHAINS[w]))
        if (self.chains["budi"] == len(CHAINS["budi"]) - 1 and "b1_beach" in self.letters
                and "ladu_beach" in self.talk["flags"]):
            told += 1                                    # Pak Budi's story ends with a letter from Klaten
        for ach, ok in (("first_page", self.chapter >= 1), ("halfway", self.chapter >= 3),
                        ("good_people", all(k in self.keeps for k in ("promise_yuni", "promise_ita", "promise_halawa"))),
                        ("listener", any(self.chains.values())), ("historian", told >= 5), ("whole_coast", told == len(CHAINS)),
                        ("keepsakes", len(self.keeps) >= 10), ("pen_pal", sum(lt in self.letters for lt in NENEK_LETTERS) >= 3)):
            if ok:
                self._award(ach)

    # ------------------------------------------------------------------ the plot's clock: notes, beats, letters, pages
    def _story_tick(self):
        """Once an hour: walk every hour since the last one (a skipped night too), so each hour gets its turn."""
        p, now = self.plot, self._abs()
        if "notebook" not in self.keeps or p["clock"] < 0:
            p["clock"] = now
            return
        for h in range(max(p["clock"] + 1, now - STORY_WALK_H), now + 1):
            self._stamp_days(h // 24)
            self._notes(h)
            if h % 24 == 0:
                self._letters()
            self._beats(h)
            self._storm_check()
            self._turn_page(h)
            self._post_steps()
        p["clock"] = now

    def _stamp_days(self, day=None):
        """The day each dated thing first happened (a promise, a talk flag): some letters count from it. The story
        clock passes the hour it is walking (a skipped night walks the evening after _day has moved on)."""
        d, day = self.plot["days"], self._day if day is None else day
        for k in DAY_KEYS:
            if k not in d and (k in self.talk["flags"] or k in self.keeps):
                d[k] = day

    def _half(self) -> bool:
        gate = CHAPTERS[self.chapter]["needs"] if self.chapter < len(CHAPTERS) else ()
        return bool(gate) and 2 * sum(self._met(n) for n in gate) >= len(gate)

    def _ready(self) -> bool:
        return self.chapter < len(CHAPTERS) and self._met_all(self._chapter(self.chapter)["needs"])

    def _trig(self, t, h: int, event=None) -> bool:
        """Does a beat's or a note's trigger hold at absolute hour h? A tuple of triggers: any one of them. Triggers
        with an "event" hold only for that event (_story_event), the rest never do."""
        if isinstance(t, (tuple, list)):
            return any(self._trig(x, h, event) for x in t)
        if t.get("event") != event:
            return False
        p, fl, today = self.plot, self.talk["flags"], h // 24 == self._day
        fest = self.today.get("festival") if today else None
        checks = {
            "ch": lambda v: self.chapter == v, "ch_min": lambda v: self.chapter >= v,
            "slot": lambda v: v is None or h % 24 == v, "open": lambda v: (h - p["opened"] >= 3) == v,
            "after": lambda v: v in p["beats"], "need": self._met_all,
            "half": lambda v: self._half() == v, "ready": lambda v: self._ready() == v,
            "flag": lambda v: v in fl, "noflag": lambda v: v not in fl,
            "storm": lambda v: (p["storm_day"] >= 0 and h // 24 >= p["storm_day"]) == v,
            "festival": lambda v: bool(fest) and (v is True or fest == v),
            "ended": lambda v: self.ended == v, "returns": lambda v: p["returns"] >= v,
            "fund": lambda v: v in p["funds"], "letter": lambda v: v in self.letters, "beat": lambda v: v in p["beats"],
            "weather": lambda v: today and self.today["weather"] in v, "event": lambda v: True,
        }
        return all(checks[k](v) for k, v in t.items())

    def _notes(self, h: int, event=None):
        """Grandpa's margin notes: each once, when its moment comes."""
        for i, (nid, (text, trig)) in enumerate(NOTES.items()):
            if nid not in self.plot["notes"] and self._trig(trig, h, event):
                self.plot["notes"].append(nid)
                self.events.append({"type": "note", "id": nid, "text": text, "n": i})

    def _beats(self, h: int):
        """The plot between the chapters: at most one beat an hour, the first in order whose moment has come."""
        p = self.plot
        if p["slot_done"] == h:
            return
        b = next((b for b in BEATS if b["id"] not in p["beats"] and self._trig(self._late(b), h)), None)
        if b:
            self._play(b)
            p["slot_done"] = h

    def _waits(self, ch: dict) -> tuple:
        """The beats a page waits for (its "wait_beat": one id or a tuple of them)."""
        w = ch.get("wait_beat") or ()
        return (w,) if isinstance(w, str) else tuple(w)

    def _waiting(self, ch: dict) -> bool:
        """Does this page still wait for a beat the coast hasn't played yet?"""
        return any(b not in self.plot["beats"] for b in self._waits(ch))

    def _late(self, b: dict):
        """A beat the open page waits for (its "wait_beat") whose page went by before it played: late, never lost."""
        t, i = b["trigger"], self.chapter
        if isinstance(t, dict) and t.get("ch", i) < i < len(CHAPTERS) and b["id"] in self._waits(CHAPTERS[i]):
            return {**t, "ch": i}
        return t

    def _play(self, b: dict, quiet=False):
        """A beat happens: its flags, its reward, its choice, and the scene for the page to play (unless quiet)."""
        p = self.plot
        p["beats"].append(b["id"])
        for f in b.get("sets", ()):
            self.flag(f)
        if b.get("reward"):
            self._settle((), b["reward"])
        opts = STORY_CHOICES[b["choice"]]["options"] if b.get("choice") else ()
        if quiet:                                        # an old save: a one-way choice was made back then
            if len(opts) == 1:
                for f in opts[0]["sets"]:
                    self.flag(f)
            return
        if opts:
            p["choice"] = b["choice"]
        self.events.append({"type": "beat", "id": b["id"], "title": b["title"], "where": b["where"],
                            "phone": bool(b.get("phone")), "night": bool(b.get("night")), "rain": bool(b.get("rain")),
                            "lines": self._lines(b["lines"]), "choice": b.get("choice")})

    def _story_event(self, name: str):
        """Something you did (sat at the grave, rode to Gawalo, repaired a fault, stood at the Löwatö): its beats and
        notes happen now, whatever the hour."""
        if "notebook" not in self.keeps:
            return
        h = self._abs()
        self._notes(h, name)
        for b in BEATS:
            if b["id"] not in self.plot["beats"] and self._trig(b["trigger"], h, name):
                self._play(b)

    def _storm_ok(self, h: int) -> bool:
        """The storm page turns at dawn after the storm night, once the kentongan has been rung."""
        sd = self.plot["storm_day"]
        return sd >= 0 and "kentongan" in self.talk["flags"] and (h // 24 > sd or (h // 24 == sd and h % 24 >= 6))

    def _storm_check(self):
        """The storm chapter's needs met and Pak Budi's warning heard: the storm comes tomorrow night."""
        p = self.plot
        if (self.chapter == STORM_CH and p["storm_day"] < 0 and "ch5_budi_clock" in p["beats"]
                and self._met_all(CHAPTERS[STORM_CH]["needs"])):
            p["storm_day"] = self._day + 1
            self._force_storm()

    def _force_storm(self):
        if self.forecast:
            self.forecast[0] = {"weather": "storm", "heat": False}

    def _post_steps(self):
        """A villager away from the coast finishes a story step by letter (Pak Budi, home in Klaten)."""
        for who in CHAINS:
            k = self.chains[who]
            st = self._step(who, k)
            if st and st["post"] and st["post"] in self.letters:
                self._settle((), st["reward"])
                self.chains[who] = k + 1
                scene = [] if "post" in CHAINS[who][k] else list(st["scene"])
                if not scene:
                    self.plot["posted"].append(f"{who}:{k}")    # told by letter: no scene to replay
                self._story_awards()
                self.events.append({"type": "story_step", "who": who, "step": k, "title": st["title"], "reward": st["reward"],
                                    "post": True, "scene": scene})
                self.gain_xp(STEP_XP[min(k, len(STEP_XP) - 1)])

    def _letters(self):
        """Letters that come by rule, at midnight (Nenek's come with the chapters)."""
        d, days, fl, had = self._day, self.plot["days"], self.talk["flags"], set(self.letters)
        monday = d % WEEK_DAYS == 0
        for lid, (kind, key, *rest) in LETTER_RULES.items():
            if lid in had:
                continue
            ok = ((kind == "monday_after_end" and monday and self.ended and key in fl)
                  or (kind == "monday_after_letter" and monday and key in had
                      and (self.hearts(rest[0]) >= rest[1] or rest[0] in self.away()))      # away, his hearts can't grow
                  or (kind == "days_after" and key in days and d >= days[key] + rest[0])
                  or (kind == "next_day_flag" and key in days and d > days[key]))
            if ok:
                self.letters.append(lid)
                self.events.append({"type": "letter", "id": lid, "from": LETTERS[lid][2]})

    def _turn_page(self, h=None):
        """A page of the notebook turns by itself once its goal is met, at its hour, never on the day it opened."""
        if "notebook" not in self.keeps or self.chapter >= len(CHAPTERS):
            return
        h = self._abs() if h is None else h
        p, i = self.plot, self.chapter
        ch = self._chapter(i)
        if ch.get("choose") or ch.get("manual") or ch.get("handover") or not self._met_all(ch["needs"]):
            return
        if h // 24 <= p["opened"] // 24 or self._waiting(ch):
            return
        if ch.get("turn") == "storm":
            if not self._storm_ok(h):
                return
        elif "at" in ch and h % 24 != ch["at"]:
            return
        self._turn(i, ch, h)

    def _turn(self, i: int, ch: dict, h: int, **extra):
        """Page i is finished: settle it, open the next one, and send its scene to the page."""
        self._settle(ch["needs"], ch["reward"])
        self.chapter = i + 1
        self.plot["opened"] = h
        self._story_awards()
        self.events.append({"type": "chapter_done", "chapter": i, "title": ch["title"], "reward": ch["reward"],
                            "scene": ch["scene"], **extra})

    def story(self, action: str, who=None, m=None):
        m, p = m or {}, self.plot
        if action == "begin":                            # the opening scene has played
            if "notebook" in self.keeps:
                return {"scene": None}
            self.keeps.insert(0, "notebook")
            self._award("notebook")
            p["opened"] = p["clock"] = self._abs()
            return {"scene": "intro"}
        if action == "leave":
            return self.leave()
        if action == "chapter":                          # Hand over / turn the page (the hour and day rules are the auto turn's)
            if self.chapter >= len(CHAPTERS):
                raise ValueError(tr("the notebook is finished"))
            i = self.chapter
            ch = self._chapter(i)
            if ch.get("choose"):
                raise ValueError(tr("the last page is yours to turn: drive to the airport from the Story window"))
            if ch.get("manual"):
                raise ValueError(tr("Molaö decides at the Ladunö, one evening soon"))
            if ch.get("turn") == "storm" and self._met_all(ch["needs"]) and not self._storm_ok(self._abs()):
                raise ValueError(tr("not yet: the wet season is coming, wait for the storm"))
            if ch.get("handover") and self._met_all(ch["needs"]) and self._waiting(ch):
                raise ValueError(tr("not yet: the coast has more to tell you before the Sowuli"))
            self._turn(i, ch, self._abs())
            return {"chapter": i}
        if action == "step":
            if who not in CHAINS:
                raise ValueError(tr("no story for {who}", who=repr(who)))
            k = self.chains[who]
            st = self._step(who, k)
            if st is None:
                raise ValueError(tr("their story is told"))
            if st["post"]:                               # still on the coast tonight, or gone already: either way, a letter
                raise ValueError(tr("{name} is away: his news will come by post", name=NB[who][1]) if who in self.away()
                                 else tr("{name} will send this part by post, after he has gone home", name=NB[who][1]))
            if self.hearts(who) < st["hearts"]:
                raise ValueError(tr("needs {n} hearts", n=st['hearts']))
            if st.get("when") == "festival" and not self.today.get("festival"):
                raise ValueError(tr("not today: this part is told on a feast day"))
            self._settle(st["needs"], st["reward"])
            for f in st.get("sets", ()):
                self.flag(f)
            self.chains[who] += 1
            self._story_awards()
            self.events.append({"type": "story_step", "who": who, "step": k, "title": st["title"], "reward": st["reward"],
                                "scene": st["scene"]})
            self.gain_xp(STEP_XP[min(k, len(STEP_XP) - 1)])
            return {"who": who, "step": k}
        if action == "choose":                           # a story decision, answered in the speech box
            cid, pick = m.get("id"), m.get("pick")
            if cid not in STORY_CHOICES or p["choice"] != cid:
                raise ValueError(tr("nothing to decide right now"))
            opts = STORY_CHOICES[cid]["options"]
            if not isinstance(pick, int) or isinstance(pick, bool) or not 0 <= pick < len(opts):
                raise ValueError(tr("pick one of the answers"))
            if cid == "ladunoe" and (self.chapter != LADU_CH or not self._met_all(self._chapter(LADU_CH)["needs"])):
                raise ValueError(tr("not ready yet"))
            for f in opts[pick]["sets"]:
                self.flag(f)
            p["choice"] = None
            if cid == "deposit":
                p["days"]["deposit"] = self._day
                if "deposit_village" in opts[pick]["sets"]:     # the names for the door: everyone who'd carry it with you
                    away = self.away()
                    folk = sorted((w for w in NB if w not in away and self.hearts(w) >= DOOR_HEARTS),
                                  key=lambda w: (-self.hearts(w), NB[w][1]))
                    p["door_names"] = [NB[w][1] for w in folk][:MAX_DOOR_NAMES]
            elif cid == "sit":
                p["choice"] = "ladunoe"
            elif cid == "ladunoe":                       # played live in the speech box: the page turns with it
                p["days"]["ladu"] = self._day
                if "ladu_beach" in self.talk["flags"] and PARTNER in self.keeps:
                    self.keeps.remove(PARTNER)           # an old save's partnership: the beach path ends it
                self._turn(LADU_CH, self._chapter(LADU_CH), self._abs(), played=True)
            elif cid == "kentongan" and self._hour >= 6:
                self._turn_page()
            return {"choice": cid, "pick": pick, "next": p["choice"]}
        if action == "fund":
            fid = m.get("id")
            if fid not in FUNDS:
                raise ValueError(tr("no fund {fid}", fid=repr(fid)))
            why = self.fund_lock(fid)
            if why:
                raise ValueError(tr("already paid") if why == "paid" else why)
            cost = self.fund_cost(fid)
            self._pay(cost)
            p["funds"].append(fid)
            self.events.append({"type": "fund", "id": fid, "title": FUNDS[fid]["title"], "cost": cost})
            return {"fund": fid, "cost": cost}
        if action == "note":                             # the page saw something the farm can't (the Löwatö)
            nid = m.get("id")
            if nid not in NOTE_EVENTS:
                raise ValueError(tr("no such note"))
            self._story_event(nid)
            return {"note": nid}
        if action == "grave":
            if "notebook" not in self.keeps:
                raise ValueError(tr("find Grandpa's notebook first"))
            if "ch1_grave" in p["beats"]:
                raise ValueError(tr("you sat with him already"))
            self._story_event("grave")
            return {"beat": "ch1_grave"}
        if action == "town":                             # Pak Halawa's bus to Gawalo, to see Nenek
            if self.chapter != LADU_CH or "nenek_town" in self.talk["flags"] or "notebook" not in self.keeps:
                raise ValueError(tr("Nenek isn't expecting you in Gawalo just now"))
            if not 5 <= self._hour < 12:
                raise ValueError(tr("Pak Halawa's bus leaves in the morning"))
            self._story_event("town")
            return {"beat": "ch6_nenek_town"}
        if action == "page":                             # the second notebook, after the ending
            pid = m.get("id")
            if not self.ended:
                raise ValueError(tr("the second notebook starts after the drive to Toyawa"))
            if pid not in PAGE:
                raise ValueError(tr("no page {pid}", pid=repr(pid)))
            if pid in p["pages"]:
                raise ValueError(tr("that page is written"))
            pg = PAGE[pid]
            self._settle(pg["needs"], pg["reward"])
            p["pages"].append(pid)
            self.events.append({"type": "page", "id": pid, "title": pg["title"]})
            return {"page": pid}
        raise ValueError(tr("unknown story action {action}", action=repr(action)))

    # ------------------------------------------------------------------ the plot and old saves
    def _plot_after_load(self):
        """In __init__, once the day is known: a storm still coming, the plot's clock, and an old save's plot."""
        p = self.plot
        if p["storm_day"] >= 0 and p["storm_day"] == self._day + 1:
            self._force_storm()                          # the forecast isn't saved: roll the storm back in
        if self._plot_migrate:
            self._migrate_plot()
        if p["clock"] < 0 or self._plot_migrate:
            p["clock"] = self._abs()
        self._plot_migrate = False

    def _migrate_plot(self):
        """A save from before the plot: what already happened has happened, quietly; a step 4 already in reach says so."""
        p, n = self.plot, len(self.events)
        p["opened"] = (self._day - 1) * 24
        for b in BEATS:
            t = b["trigger"]
            c = t.get("ch", t.get("ch_min")) if isinstance(t, dict) else None
            if b["id"] not in ("ch1_grave", "ch7_stone") and c is not None and c < self.chapter:
                self._play(b, quiet=True)
        if self.chapter > LADU_CH and not {"ladu_beach", "ladu_budi"} & set(self.talk["flags"]):
            ladu = "ladu_budi" if PARTNER in self.keeps else "ladu_beach"     # the old story made Pak Budi a partner
            self.flag(ladu)
            self.flag("deposit_self")
            self._settle((), (("keep", "cord_knot"), ("letter", "p1_self"))
                         + ((("keep", "turtle_watch"),) if ladu == "ladu_beach" else ()))
            p["days"].setdefault("ladu", self._day)
            p["days"].setdefault("deposit", self._day)
            if "tanda_jadi" not in p["funds"]:
                p["funds"].append("tanda_jadi")
        self._settle((), tuple(r for j in range(min(self.chapter, len(CHAPTERS)))     # the pages' new keepsakes
                               for r in self._chapter(j)["reward"] if r[0] == "keep"))
        h = self._abs()
        p["notes"] += [nid for nid, (_t, trig) in NOTES.items() if nid not in p["notes"] and self._trig(trig, h)]
        self._stamp_days()
        del self.events[n:]                              # no toast flood
        for who in CHAINS:                               # the fourth step is new: say so once
            st = self._step(who, 3) if self.chains[who] == 3 else None
            if st and not st["post"] and self.hearts(who) >= st["hearts"]:
                self.events.append({"type": "story_open", "who": who, "step": 3, "title": st["title"]})

    def _plot_load(self, sy: dict):
        """The plot's part of a save: each key only if it makes sense, anything unknown dropped. (Its flags come back
        with the talk flags.)"""
        p = self.plot

        def ids(k, ok, cap=999):
            v = sy.get(k)
            return [x for x in dict.fromkeys(x for x in (v if isinstance(v, list) else []) if isinstance(x, str)) if ok(x)][:cap]

        def num(k, lo, default, kind=int):
            v = sy.get(k, default)
            ok = isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)   # a hand-edited Infinity: default
            return max(lo, kind(v)) if ok else default

        p["beats"] = ids("beats", BEAT.__contains__)
        p["notes"] = ids("notes", NOTES.__contains__)
        p["funds"] = ids("funds", FUNDS.__contains__)
        p["visits"] = ids("visits", VISIT.__contains__)
        p["pages"] = ids("pages", PAGE.__contains__)
        p["posted"] = ids("posted", lambda x: x.partition(":")[0] in CHAINS and x.partition(":")[2].isdigit())
        p["door_names"] = ids("door_names", lambda x: 0 < len(x) <= DOOR_NAME_LEN, MAX_DOOR_NAMES)
        days = sy.get("days")
        p["days"] = {k: int(v) for k, v in days.items() if k in DAY_KEYS and isinstance(v, (int, float))
                     and not isinstance(v, bool) and math.isfinite(v)} if isinstance(days, dict) else {}
        c = sy.get("choice")
        fl = self.talk["flags"]
        p["choice"] = c if isinstance(c, str) and c in STORY_CHOICES and not any(
            s in fl for o in STORY_CHOICES[c]["options"] for s in o["sets"]) else None
        p["storm_day"] = num("storm_day", -1, -1)
        p["returns"] = num("returns", 0, 0)
        p["slot_done"] = num("slot_done", -1, -1)
        p["opened"] = num("opened", -10 ** 9, 0)
        p["clock"] = num("clock", -1, -1)
        p["week_kg"] = num("week_kg", 0.0, 0.0, float)
        p["vent_min"] = num("vent_min", -1, -1)         # today's first vent opening, for the weekly report

    def command(self, msg: str) -> str:
        m = json.loads(msg)
        try:
            out = self._command(m)
            return json.dumps({"ok": True, **(out or {})})
        except (KeyError, ValueError, TypeError, IndexError) as e:
            return json.dumps({"ok": False, "error": str(e)})

    def _call(self, house, m):
        r = json.loads(house.command(json.dumps(m)))
        if not r.pop("ok"):
            raise ValueError(r["error"])
        return r

    def _command(self, m):
        c = m["cmd"]
        if c == "build":
            return self.build(m["item"])
        if c == "buy":
            return self.buy(m["item"])
        if c == "use":
            return self.use(m["item"])
        if c == "cosmetic":
            return self.cosmetic(m["id"])
        if c == "home":
            return self.home_action(m)
        if c == "animals":
            return self.animals(m["action"], m["pen"], int(m.get("n", 1)))
        if c == "shroom":
            return self.mushrooms(m["action"], m.get("sp"), int(m.get("n", 1)), m.get("id"))
        if c == "spray":
            return self.spray(int(m["house"]), int(m["zone"]))
        if c == "repair":
            return self.repair(int(m["house"]), m["fault"], bool(m.get("hire")), bool(m.get("clean")))
        if c == "problems":
            self.problems_on = bool(m["on"])
            return None
        if c == "weather":
            raise ValueError(tr("the weather follows the seasons now"))
        if c == "merchant":
            return self.buy_from_merchant()
        if c == "sell":
            return self.sell(m["product"], m.get("n", 1))
        if c == "deliver":
            return self.deliver()
        if c == "neighbour":
            return self.neighbour(m["action"], m["who"], m.get("product"))
        if c == "story":
            return self.story(m["action"], m.get("who"), m)
        if c == "talk":
            return self.talk_cmd(m["action"], m["node"], m.get("pick"))
        if c == "seeds":
            return self.buy_seeds(m["crop"], m.get("n", 1))
        if c == "cheat":
            return self.cheat(m["text"])
        if c == "venture":
            return self.venture(m["action"], m.get("id"))
        if c == "vehicle":
            return self.buy_vehicle(m["id"])
        if c == "project":
            return self.project(m["id"])
        if c == "city":
            return self.city_trip(m["action"], m.get("crop"))
        if c == "machine":
            return self.machine(m["action"], m["id"])
        if c == "staff":
            return self.staff_action(m["action"], m["who"])
        if c in ("skip_night",):                         # one clock over the whole farm
            for h in self.houses:
                r = self._call(h, m)
            if c == "skip_night":
                self._award("night_shift")
            return r
        hi = int(m.get("house", 0))
        if not 0 <= hi < len(self.houses):
            raise ValueError(tr("no such greenhouse"))
        house = self.houses[hi]
        if c == "plant":
            z, crop = int(m["zone"]), m["crop"]
            if z >= self.open_beds[hi]:
                raise ValueError(tr("this bed is not built yet"))
            if crop not in CROP_TREE:
                raise ValueError(tr("unknown crop {crop}", crop=repr(crop)))
            why = self.crop_lock(crop)
            if why:
                raise ValueError(tr("{crop} is locked: {why}", crop=CROPS[crop]['name'], why=why))
            if self.seeds.get(crop, 0) < 1:
                raise ValueError(tr("no {crop} seed: buy a packet at the market", crop=CROPS[crop]['name'].lower()))
            r = self._call(house, m)
            self.seeds[crop] -= 1
            bed = house.beds[z]
            if self.coated and bed.crop == crop:
                self.coated -= 1
                bed.days = COAT_HEAD * bed.target_days
            return r
        if c == "harvest":
            return self._harvest(hi, int(m["zone"]))
        if c == "water" and int(m["zone"]) >= self.open_beds[hi]:
            raise ValueError(tr("this bed is not built yet"))
        if c == "refill":
            part = "acid" if m["tank"] == "acid" else "fertilizer"
            if self.parts[part] < 1:
                raise ValueError(tr("needs {what}", what=self._name(part)))
            r = self._call(house, m)
            self.parts[part] -= 1
            return r
        if c == "setpoint" and m["name"] not in house.park:
            self._award("tuner")
        if c == "challenge":
            return self._challenge(hi, m)
        return self._call(house, m)

    def _challenge(self, hi, m):
        a = m["action"]
        if a == "start":                                 # practice: a random fault, nothing at stake
            if self.trouble:
                raise ValueError(tr("a problem is already running"))
            self.start_trouble(hi, self.rng.choice(WEB_FAULTS), "practice")
            return None
        if not self.trouble:
            raise ValueError(tr("nothing to diagnose right now"))
        tb = self.trouble
        h = self.houses[tb["house"]]
        if a == "inspect":                               # the tools a check needs: the ladder only changes what you see
            need = dg.TOOL_OF.get(m.get("how"))
            lent = False
            if need and need not in self.tools:
                if need == "hand_meters" and h.challenge and h.challenge.get("lend"):
                    lent = True                          # Kak Yuni's hand meters, for this one reading
                else:
                    raise ValueError(tr("needs the {tool} (market)", tool=TL[need][1].lower()))
            m = {**m, "ladder": "ladder" in self.tools}
            r = self._call(h, {**m, "house": tb["house"]})
            if lent and h.challenge:                     # used up only by a reading that went through
                h.challenge["lend"] = False
        else:
            r = self._call(h, {**m, "house": tb["house"]})
        if "result" not in r:
            return r
        self.trouble = None
        res = r["result"]
        sc = res.get("score")
        if res["correct"]:
            self._award("detective")
            if (sc["stars"] if sc else 3 if not res["hints"] else 0) == 3:
                self._award("sharp_eye")
            if sc and res["level"] == 3 and any(c["how"] in ("gauge", "bucket") and c["id"] in sc["your_clues"]
                                                for c in res["clues"]):
                self._award("by_the_book")
        fault = h.challenge_fault
        ev = {"type": tb["kind"] + ("_solved" if res["correct"] else "_failed"), "house": tb["house"],
              "item": tb["item"], "title": tb["title"], "fault": res["title"]}
        if res["correct"]:                               # found it: it stays broken until it is repaired
            h.b.fault(fault, True)
            self.repairs.append({"house": tb["house"], "fault": fault, "kind": tb["kind"], "item": tb["item"]})
            ev["needs"] = self.missing(FIX[fault])
            if sc:                                       # found in the scene window: the sleuth bonus
                ev["stars"] = sc["stars"]
                if tb["kind"] == "problem":
                    bonus = min(SLEUTH_BONUS, round(SLEUTH_BONUS * sc["k"]))
                    self.coins += bonus
                    ev["bonus"] = res["bonus"] = bonus
                else:
                    self.gain_xp(SLEUTH_XP * sc["stars"])
                    ev["xp"] = res["xp"] = SLEUTH_XP * sc["stars"]
        elif tb["kind"] == "problem":
            self.coins = max(0.0, self.coins - CALLOUT_FEE)
        self.events.append(ev)
        return r

    # ------------------------------------------------------------------ snapshot
    def state(self) -> str:
        houses = []
        for hi, h in enumerate(self.houses):
            s = json.loads(h.state())
            for i, z in enumerate(s["zones"]):
                z["locked"] = i >= self.open_beds[hi]
            s["parked"] = sorted(h.park)
            houses.append(s)
        lv, h0, t = self.level, houses[0], self.houses[0].ticks
        out = {
            "clock": h0["clock"], "clock_min": h0["clock_min"], "day": h0["day"], "sim_s": h0["sim_s"],
            "weather": h0["weather"], "houses": houses,
            "farm": {
                "coins": round(self.coins), "xp": round(self.xp), "level": lv,
                "level_from": LEVELS[lv - 1], "level_to": LEVELS[lv] if lv < len(LEVELS) else None,
                "kg": round(self.kg), "harvests": self.harvests, "lost": self.lost,
                "beds": self.open_beds, "shop": self.shop(), "upgrades": self.upgrades,
                "items": self.items, "boosts": {k: (u - t) // TICKS_PER_MIN for k, u in self.boosts.items()},
                "crops": self.crops_open(), "crop_locks": {c: self.crop_lock(c) for c in CROP_TREE},
                "seeds": self.seeds, "seed_price": {c: self.seed_price(c) for c in CROP_TREE}, "coated": self.coated,
                "machines": self.machines, "machine_locks": {m: self.machine_lock(m) for m in MACHINES}, "staff": self.staff,
                "paid": self.paid, "coverage": self.coverage(), "auto_log": self.auto_log, "cheated": self.cheated,
                "ventures": self.ventures, "guests": self.guests, "venture_cost": {v: self.venture_cost(v) for v in ENDEAVOURS},
                "venture_locks": {v: self.venture_lock(v) for v in ENDEAVOURS},
                "vehicles": self.vehicles, "vehicle_locks": {v: self.vehicle_lock(v) for v in VEHICLES}, "ended": self.ended,
                "projects": self.projects, "project_locks": {p: self.project_lock(p) for p in PROJECTS},
                "city": {"done": list(self.city_stops()), "nenek": self.city["nenek_season"] == self._day // SEASON_DAYS,
                         "wholesale": {c: round(self.seed_price(c) * WHOLESALE_K) * WHOLESALE_PACK for c in self.crops_open()}},
                "crops_done": self.crops_done, "today": self.today, "order": self.order,
                "calendar": self.calendar(), "forecast": self.forecast, "produce": self.produce,
                "produce_price": {k: round(self.unit_price(k), 1) for k in self.produce},
                "ranch": self.ranch.state(), "collected": self.ranch.collected, "land": self.land,
                "shroom": {**self.shroom.state(), "locks": {s2: self.shroom_lock(s2) for s2 in SPECIES}},
                "prices_now": {c: round(PRICE[c] * self.price_mult(c), 2) for c in CROP_TREE},
                "ach": self.ach, "trouble": self.trouble, "problems_on": self.problems_on,
                "friends": self.friends, "hearts": {n: self.hearts(n) for n in NB}, "world": self.world, "favour": self.favour,
                "story": self._story_step(), "talk": self.talk,
                "tools": self.tools, "parts": self.parts, "owned": self.owned, "style": self.style,
                "home": {**self.home, "size": home_size(self.level)},
                "repairs": [{**r, "tools": FIX[r["fault"]][0], "parts": FIX[r["fault"]][1],
                             "missing": self.missing(FIX[r["fault"]])} for r in self.repairs],
                "events": self.events,
            },
        }
        self.events = []
        return json.dumps(out, default=str)

    # ------------------------------------------------------------------ save / load (kept by the page)
    def save(self) -> str:
        return json.dumps({
            "v": 2, "xpv": 2, "coins": self.coins, "xp": self.xp, "kg": self.kg, "harvests": self.harvests,
            "lost": self.lost, "ach": self.ach, "cleared": self.cleared, "crops_done": self.crops_done,
            "upgrades": self.upgrades, "items": self.items, "problems_on": self.problems_on,
            "ranch": self.ranch.save(), "land": self.land, "shroom": self.shroom.save(),
            "tools": self.tools, "parts": self.parts, "owned": self.owned, "style": self.style, "home": self.home,
            "repairs": self.repairs, "order": self.order, "today": self.today, "day": self._day,
            "trouble": self._trouble_save(),
            "ponds": getattr(self.ranch, "ponds", 0), "produce": self.produce,
            "friends": self.friends, "world": self.world, "favour": self.favour,
            "story": {"chapter": self.chapter, "chains": self.chains, "keeps": self.keeps, "letters": self.letters,
                      **self.plot},                       # "beats" always: its absence marks an old save
            "seeds": self.seeds, "packets": self.packets, "coated": self.coated,
            "machines": self.machines, "staff": self.staff, "paid": self.paid, "cheated": self.cheated,
            "ventures": self.ventures, "guests": self.guests,
            "vehicles": self.vehicles, "city": self.city, "ended": self.ended, "week_from": self.week_from,
            "projects": self.projects, "talk": self._talk_save(),
            "clock": self.houses[0].b.plant.clock_min, "open_beds": self.open_beds,
            "usual": [list(h.usual) for h in self.houses],
            "beds": [[{"crop": b.crop, "variant": b.variant, "days": b.days, "health": b.health, "pest": b.pest}
                      for b in h.beds] for h in self.houses],
        })

    def _trouble_save(self):
        """A running problem and the clues found so far (the test run is not kept: AUTO comes back on load)."""
        tb = self.trouble
        ch = tb and self.houses[tb["house"]].challenge
        if not ch:
            return None
        # no display strings but the notebook: a roadblock's title is rebuilt from its item on load, and the clue texts
        # carry the language they were read in (read again on load in another language)
        return {**{k: v for k, v in tb.items() if k != "title"}, "fault": ch["fault"], "clues": ch["clues"],
                "rung": ch["hints"], "attempts": ch["attempts"], "lend": ch["lend"], "lang": i18n.LANG}

    @staticmethod
    def _roadblock_title(item):
        """The shop title of a roadblocked build (see shop()), in the current language."""
        if item not in ROADBLOCKS:
            return None
        kind, *rest = item.split(":")
        if kind == "bed":
            return tr("{house} bed {n}", house=HOUSE_NAMES[int(rest[0])], n=int(rest[1]) + 1)
        return tr("Greenhouse {house}", house=HOUSE_NAMES[int(rest[0])])

    def _load_trouble(self, t):
        if not isinstance(t, dict) or t.get("fault") not in WEB_FAULTS or t.get("kind") not in ("problem", "roadblock", "practice"):
            return
        hi = t.get("house")
        if not isinstance(hi, int) or not 0 <= hi < len(self.houses):
            return
        if t["kind"] == "roadblock" and t.get("item") not in ROADBLOCKS:
            return
        self.start_trouble(hi, t["fault"], t["kind"], t.get("item"), self._roadblock_title(t.get("item")), quiet=True)
        house = self.houses[hi]
        ch = house.challenge
        clues = [c for c in t.get("clues") or [] if isinstance(c, dict) and c.get("asm") in dg.ASSEMBLIES
                 and c.get("how") in dg.METHODS and isinstance(c.get("text"), str)]
        if t.get("lang", "en") != i18n.LANG:             # read in another language: check again now, here (a test run is not kept)
            again = []
            for c in clues:
                if c["how"] == "test" or c["how"] not in dg.ASSEMBLIES[c["asm"]][3]:
                    continue
                try:
                    again.append({**c, **dg.reading(house, c["asm"], c["how"])})
                except (KeyError, ValueError, TypeError, IndexError):
                    continue
            clues = again
        ch["clues"] = [{"id": f"{c['asm']}.{c['how']}", "asm": c["asm"], "how": c["how"], "k": str(c.get("k", "")),
                        "v": c.get("v") if isinstance(c.get("v"), dict) else {}, "text": c["text"][:300],
                        "flag": c.get("flag") if c.get("flag") in dg.RANK else dg.OK, "pending": bool(c.get("pending")),
                        "t": int(c.get("t", 0))} for c in clues][-dg.MAX_CLUES:]
        ch["hints"] = max(0, min(3, int(t.get("rung", 0))))
        ch["attempts"] = 1 if t.get("attempts") else 0
        ch["lend"] = bool(t.get("lend"))

    def _load(self, d: dict):
        if d.get("v") not in (1, 2):
            raise ValueError(tr("unknown save version"))
        self.coins, self.xp, self.kg = float(d["coins"]), float(d["xp"]), float(d["kg"])
        xpv = d.get("xpv", 1)
        if not isinstance(xpv, (int, float)) or isinstance(xpv, bool) or xpv < 2:                          # saved when xp was kg harvested: keep the level and the way to the next
            self.xp = migrate_xp(self.xp)
        self.harvests, self.lost = int(d["harvests"]), int(d["lost"])
        self.ach = [a for a in d["ach"] if a in ACH_IDS]
        self.cleared = [c for c in d["cleared"] if c in ROADBLOCKS]
        self.crops_done = [c for c in d["crops_done"] if c in CROPS]
        self.upgrades = [u for u in d.get("upgrades", []) if u in UP]
        self.items.update({k: max(0, int(v)) for k, v in d.get("items", {}).items() if k in IT})
        self.problems_on = bool(d.get("problems_on", True))
        self.ranch.load(d.get("ranch", {}))
        self.shroom.load(d.get("shroom", {}))
        land = [pl for pl in d.get("land", []) if pl in PLOTS]
        land += [HOUSE_PLOT[i] for i in (1, 2) if len(d["beds"]) > i]               # older saves: land under what was built
        land += [PENS[pid][7] for pid in self.ranch.pens]
        self.land = list(dict.fromkeys(list(START_LAND) + land))
        o = d.get("order")
        if isinstance(o, dict) and o.get("crop") in CROPS:
            self.order = {"crop": o["crop"], "kg": int(o["kg"]), "got": int(o["got"]), "due": int(o["due"]),
                          "bonus": int(o["bonus"])}
        t = d.get("today")
        if isinstance(t, dict) and t.get("weather") in ("clear", "cloudy", "rain", "storm"):
            m = t.get("merchant")
            self.today.update({"weather": t["weather"], "heat": bool(t.get("heat")),
                               "hot": t.get("hot") if t.get("hot") in CROPS else None,
                               "hot_left": max(0, min(HOT_BEDS, int(t.get("hot_left", HOT_BEDS)))),
                               "glut": t.get("glut") if t.get("glut") in CROPS else None,
                               "festival": t.get("festival") if t.get("festival") in [f[0] for f in FESTIVALS.values()] else None,
                               "drought": bool(t.get("drought")), "flood": bool(t.get("flood")),
                               "merchant": m if isinstance(m, dict) and m.get("id") in CO else None})
            ls = lambda k: [x for x in t.get(k, []) if x in NB] if isinstance(t.get(k), list) else []   # older saves kept booleans
            self.today.update({"talked": ls("talked"), "gifted": ls("gifted"), "did": ls("did")})   # a reload keeps today's limits
            if t.get("fished"):
                self.today["fished"] = True
            if t.get("visitor") in VISITORS or (t.get("visitor") is None and "visitor" in t):
                self.today["visitor"] = t["visitor"]
        self.ranch.ponds = int(d.get("ponds", 0))
        self.friends.update({k: max(0, min(10 * FRIEND_PTS, int(v))) for k, v in d.get("friends", {}).items() if k in NB})
        built = {pr[1] for n in NPCS for pr in n[4]}
        self.world = [w for w in d.get("world", []) if w in built]
        fv = d.get("favour")
        if isinstance(fv, dict) and fv.get("who") in NB and (fv.get("crop") in CROPS or fv.get("product") in self.produce):
            self.favour = {k: fv[k] for k in ("who", "crop", "product") if k in fv}
            self.favour.update({k: int(fv[k]) for k in ("n", "got", "due", "coins")})
        self.produce.update({k: max(0, int(v)) for k, v in d.get("produce", {}).items() if k in self.produce})
        self._talk_load(d.get("talk"))
        sy = d.get("story")
        if isinstance(sy, dict):
            self.chapter = max(0, min(len(CHAPTERS), int(sy.get("chapter", 0))))
            self.chains.update({k: max(0, min(len(CHAINS[k]), int(v))) for k, v in sy.get("chains", {}).items() if k in CHAINS})
            self.keeps = [k for k in dict.fromkeys(sy.get("keeps", [])) if k in KEEPSAKES]
            self.letters = [k for k in dict.fromkeys(sy.get("letters", [])) if k in LETTERS]
            self._plot_load(sy)
        self._plot_migrate = isinstance(sy, dict) and "beats" not in sy     # saved before the plot (no story at all: a fresh start)
        if isinstance(d.get("seeds"), dict):
            self.seeds = {k: max(0, min(999, int(v))) for k, v in d["seeds"].items() if k in CROP_TREE}
            self.packets = max(0, int(d.get("packets", 0)))
            self.coated = max(0, min(99, int(d.get("coated", 0))))
        else:                                            # saved before seed packets: a starter stock of every open crop
            self.seeds = {c: OLD_SAVE_SEEDS for c in self.crops_open()}
        self.machines = {k: bool(v) for k, v in d.get("machines", {}).items() if k in MACHINES}
        self.staff = [k for k in dict.fromkeys(d.get("staff", [])) if k in STAFF]
        self.paid = [k for k in d.get("paid", []) if k in self.staff]
        self.cheated = bool(d.get("cheated", False))
        self.ventures = [v for v in dict.fromkeys(d.get("ventures", [])) if v in ENDEAVOURS]
        self.guests.update({k: int(v) for k, v in d.get("guests", {}).items() if k in self.guests})
        self.ranch.big_pond = "jetty" in self.ventures
        self.vehicles = [v for v in dict.fromkeys(d.get("vehicles", [])) if v in VEHICLES]
        c = d.get("city", {})
        self.city = {"day": int(c.get("day", -1)), "done": [x for x in c.get("done", []) if x == "market"],
                     "nenek_season": int(c.get("nenek_season", -1))}
        self.ended = bool(d.get("ended", False)) and self.chapter >= len(CHAPTERS)
        pj = d.get("projects")
        self.projects = {k: max(0, min(len(PROJECTS[k][2]), int(v))) for k, v in pj.items()
                         if k in PROJECTS and isinstance(v, (int, float)) and math.isfinite(v)} \
            if isinstance(pj, dict) else {}
        self.week_from = float(d.get("week_from", self.coins))
        if "tools" in d:
            self.tools = [t for t in d["tools"] if t in TL]
            self.parts.update({k: max(0, int(v)) for k, v in d["parts"].items() if k in PT})
            self.owned = sorted(set(self.owned) | {c for c in d["owned"] if c in CO})
            st = d["style"]
            for slot in ("outfit", "paint", "path"):
                if f"{slot}:{st.get(slot)}" in self.owned:
                    self.style[slot] = st[slot]
            self.style["decor"] = [c for c in st.get("decor", []) if c in self.owned and c.startswith("decor:")]
        hm = d.get("home")
        if isinstance(hm, dict):
            self.home = new_home()
            self.home["looks"] = list(dict.fromkeys(self.home["looks"] + [x for x in hm.get("looks", []) if x in HL]))
            for slot in ("wall", "floor"):
                if f"{slot}:{hm.get(slot)}" in self.home["looks"]:
                    self.home[slot] = hm[slot]
            self.home["box"] = {k: int(v) for k, v in hm.get("box", {}).items() if k in FU and int(v) > 0}
            self.home["items"] = []
            for it in hm.get("items", []):                            # anything that no longer fits goes back in the box
                fid, x, y = it[0], int(it[1]), int(it[2])
                if fid not in FU:
                    continue
                if self._fits(fid, x, y):
                    self.home["items"].append([fid, x, y])
                else:
                    self.home["box"][fid] = self.home["box"].get(fid, 0) + 1
            for k in HOME_KEEP:
                if not any(it[0] == k for it in self.home["items"]):
                    self.home["items"] += [it for it in new_home()["items"] if it[0] == k and self._fits(*it)]
        for lv in range(2, level_of(self.xp) + 1):                    # gifts for levels reached before they existed
            if LEVEL_REWARDS.get(lv) and LEVEL_REWARDS[lv] not in self.owned:
                self.owned.append(LEVEL_REWARDS[lv])
        n = max(1, min(len(HOUSE_NAMES), len(d["beds"])))
        self.open_beds = [max(START_BEDS, min(4, int(x))) for x in d["open_beds"][:n]]
        clock = int(d["clock"]) % 1440
        self.houses = []
        for beds in d["beds"][:n]:
            h = Demo(f"{clock // 60:02d}:{clock % 60:02d}", seed=self.seed, beds=())
            for bed, sb in zip(h.beds, beds):
                if sb["crop"] in CROPS:
                    bed.plant(sb["crop"], int(sb["variant"]))
                    bed.days, bed.health = float(sb["days"]), max(0.0, min(100.0, float(sb["health"])))
                    bed.pest = bool(sb.get("pest", False))
            self.houses.append(h)
        day = max(0, int(d.get("day", 0)))                 # the calendar carries on where it was
        for h, u in zip(self.houses, d.get("usual") or []):   # the usual dosing, learnt before any problem
            if isinstance(u, list) and len(u) == 4:
                try:
                    h.usual = [float(u[0]), float(u[1]), float(u[2]), max(0, int(u[3]))]
                except (TypeError, ValueError):
                    pass
        for h in self.houses:
            h.b.plant.day = day
        self._load_trouble(d.get("trouble"))           # first: starting it clears that house's faults
        for r in d.get("repairs", []):                   # a found fault is still broken after a reload
            if r.get("fault") in FIX and 0 <= int(r.get("house", -1)) < n:
                self.repairs.append({"house": int(r["house"]), "fault": r["fault"],
                                     "kind": r.get("kind", "problem"), "item": r.get("item")})
                self.houses[int(r["house"])].b.fault(r["fault"], True)


def meta() -> str:
    from .webdemo import meta as demo_meta
    m = json.loads(demo_meta())
    m.update({"prices": PRICE, "levels": LEVELS, "house_names": HOUSE_NAMES,
              "house_stages": [{"title": t, "desc": d} for t, d in HOUSE_STAGES], "level_rewards": LEVEL_REWARDS,
              "crop_tree": [{"id": c, "level": v[0], "after": v[1], "up": v[2], "row": v[3], "col": v[4], "heirloom": HEIRLOOM.get(c, (None, None))[1]}
                            for c, v in CROP_TREE.items()],
              "up_tree": [{"id": k, "row": r, "col": c, "after": UP_AFTER.get(k, ()), "tool": k in TL}
                          for k, (r, c) in UP_POS.items()],
              "achievements": [{"id": i, "title": t, "desc": d} for i, t, d in ACHIEVEMENTS],
              "upgrades": [{"id": u[0], "title": u[1], "desc": u[2], "cost": u[3], "level": u[4],
                            "parks": sorted(u[5])} for u in UPGRADES],
              "items": [{"id": i[0], "title": i[1], "short": ITEM_SHORT[i[0]]["short"], "desc": i[2], "cost": i[3], "minutes": i[4]}
                        for i in ITEMS],
              "groups": GROUPS, "ach_bonus": ACH_BONUS, "problem_reward": PROBLEM_REWARD,
              "callout_fee": CALLOUT_FEE, "sleuth_bonus": SLEUTH_BONUS, "tech_fee": TECH_FEE, "clean_fix_xp": CLEAN_FIX_XP, "fix": FIX,
              "tools": [{"id": t[0], "title": t[1], "desc": t[2], "cost": t[3]} for t in TOOLS],
              "parts": [{"id": t[0], "title": t[1], "desc": t[2], "cost": t[3]} for t in PARTS],
              "cosmetics": [{"id": c[0], "slot": c[1], "title": c[2], "cost": c[3], "gift": GIFT_ONLY.get(c[0])} for c in COSMETICS],
              **decor_meta(),
              "dried": DRIED, "dry_k": DRY_K,
              "machines": {k: {"area": v[0], "title": v[1], "desc": v[2], "cost": v[3], "level": v[4]} for k, v in MACHINES.items()},
              "staff": {k: {"name": v[0], "job": v[1], "desc": v[2], "wage": v[3], "promise": v[4], "areas": v[5]} for k, v in STAFF.items()},
              "areas": AREAS,
              "ventures": {k: {"area": v[0], "title": v[1], "desc": v[2], "cost": v[3], "level": v[4]} for k, v in ENDEAVOURS.items()},
              "fish_catch": FISH_CATCH, "angler_fee": ANGLER_FEE, "zoo_fee": ZOO_FEE,
              "projects": [{"id": k, "title": v[0], "patrons": v[1], "stages": [dict(zip(("cost", "level", "title", "desc", "thanks"), s))
                                                                              for s in v[2]]} for k, v in PROJECTS.items()],
              "project_pts": PROJECT_PTS, "harbour_fish_k": HARBOUR_FISH_K, "hot_beds": HOT_BEDS,
              "vehicles": {k: {"title": v[0], "desc": v[1], "cost": v[2], "level": v[3], "keep": v[4]} for k, v in VEHICLES.items()},
              "bike_k": BIKE_K, "city_market_k": CITY_MARKET_K, "wholesale_k": WHOLESALE_K, "wholesale_pack": WHOLESALE_PACK, "cheats": {k: v[2] for k, v in CHEATS.items()},
              "furniture": [{"id": f[0], "title": f[1], "cost": f[2], "w": f[3], "h": f[4], "layer": f[5]} for f in FURNITURE],
              "home_looks": [{"id": c[0], "title": c[1], "cost": c[2]} for c in HOME_LOOKS],
              "pens": {k: {"title": v[0], "short": PEN_SHORT[k]["short"], "animal": v[1], "cap": v[2], "cost": v[3], "level": v[4]}
                       for k, v in PENS.items()},
              "shrooms": {k: {kk: v[kk] for kk in ("name", "local", "bag", "sell", "flushes", "spawn_h", "fruit_h", "t", "rh")} for k, v in SPECIES.items()},
              "shroom_ups": {k: {"title": v[0], "desc": v[1], "cost": v[2], "level": v[3]} for k, v in SHROOM_UPS.items()},
              "shroom_build": {"cost": SHROOM_COST, "level": SHROOM_LEVEL},
              "animals": ANIMALS, "fish_grow_h": FISH_GROW_H,
              "seasons": [{"id": s[0], "title": s[1], "odds": s[2], "heat": s[3], "crops": s[4]} for s in SEASONS],
              "season_days": SEASON_DAYS, "year_days": YEAR_DAYS,
              "festivals": {d: {"id": f[0], "title": f[1], "desc": f[2]} for d, f in FESTIVALS.items()},
              "plots": {k: {"col": v[0], "row": v[1], "title": v[2], "cost": v[3], "level": v[4]} for k, v in PLOTS.items()}, "bed_costs": BED_COST, "house_costs": HOUSE_COST,
              "house_levels": HOUSE_LEVEL, "friend_pts": FRIEND_PTS,
              "bus_fare": BUS_FARE,
              "neighbours": [{"id": n[0], "name": n[1], "role": n[2], "likes": n[3], "builds": n[0] in BUILDERS, "visits": n[0] in VISITORS,
                              "activity": dict(zip(("id", "label", "reward"), ACTIVITY[n[0]])) if n[0] in ACTIVITY else None,
                              "projects": [{"hearts": h, "id": i, "title": t, "desc": d, "gift": g} for h, i, t, d, g in n[4]]}
                             for n in NPCS],
              "talk": talk_meta(),
              "story": {"intro": INTRO, "intro_old": INTRO_OLD, "chapters": CHAPTERS, "chains": CHAINS,
                        "keeps": KEEPSAKES, "letters": LETTERS,            # letters: id -> [title, text, from]
                        "intro_panels": INTRO_PANELS, "intro_toast": INTRO_TOAST, "card": CARD, "h1": H1, "h1_bits": H1_BITS,
                        "flag_label": FLAG_LABEL, "choice_label": CHOICE_LABEL,
                        "funds": {k: {"title": v["title"], "where": v["where"]} for k, v in FUNDS.items()},
                        "notes": {k: v[0] for k, v in NOTES.items()},
                        "beats": {b["id"]: {"title": b["title"], "where": b["where"], "phone": bool(b.get("phone")),
                                            "night": bool(b.get("night")), "rain": bool(b.get("rain")), "lines": b["lines"]}
                                  for b in BEATS},
                        "choices": STORY_CHOICES,
                        "visits": {v["id"]: {"title": v["title"], "scene": v["scene"]} for v in NENEK_VISITS},
                        "pages": [{"id": pg["id"], "title": pg["title"], "page": pg["page"]} for pg in SECOND_NOTEBOOK]}})
    return json.dumps(m)
