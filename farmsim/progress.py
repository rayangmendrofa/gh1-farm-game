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
import random

from . import tags
from .crops import CROPS, ZONE_M2
from .plant import PlantConfig
from .mushroom import BUILD_COST as SHROOM_COST, BUILD_LEVEL as SHROOM_LEVEL, SPECIES, UPGRADES as SHROOM_UPS, Kumbung
from .ranch import ANIMALS, FISH_GROW_H, MANURE_PER_TEA, PENS, Ranch
from .webdemo import TICKS_PER_MIN, WEB_FAULTS, Demo

PRICE = {"kangkung": 0.6, "lettuce": 0.8, "tomato": 1.5, "chili": 4.0, "cucumber": 1.0, "strawberry": 4.0,
         "melon": 2.5, "amaranth": 0.7, "pakchoi": 1.0, "longbean": 1.4, "eggplant": 1.3, "shallot": 3.0,
         "paprika": 5.0, "rice": 10.0, "corn": 4.5, "ginger": 6.0, "cassava": 5.0, "sugarcane": 3.0,
         "okra": 2.0, "bittergourd": 2.0, "pumpkin": 1.6, "watermelon": 1.2, "sweetpotato": 4.0, "patchouli": 20.0, "pineapple": 4.5}   # coins per kg
# heat-tolerant crops first: lettuce and strawberry need a cool house, which a tropical one is not
# crop tree: crop -> (level, parent crop to harvest first, upgrade it needs, row, column in the tree view)
CROP_TREE = {
    "kangkung": (1, None, None, 0, 2),
    "amaranth": (1, "kangkung", None, 1, 0), "chili": (1, "kangkung", None, 1, 1),
    "cucumber": (2, "kangkung", "solar", 1, 3), "lettuce": (3, "kangkung", "cool", 1, 4),
    "pakchoi": (2, "amaranth", None, 2, 0), "tomato": (2, "chili", None, 2, 1), "longbean": (2, "chili", None, 2, 2),
    "melon": (3, "cucumber", None, 2, 3), "strawberry": (4, "lettuce", "fog", 2, 4),
    "shallot": (3, "pakchoi", None, 3, 0), "eggplant": (3, "tomato", None, 3, 1), "paprika": (4, "tomato", "cool", 3, 2),
    "rice": (4, "shallot", None, 4, 0), "corn": (3, "eggplant", None, 4, 1), "ginger": (5, "paprika", None, 4, 2),
    "cassava": (4, "melon", None, 3, 3), "sugarcane": (5, "strawberry", None, 3, 4),
    "sweetpotato": (4, "cassava", None, 4, 3), "pineapple": (6, "sugarcane", "fog", 4, 4),
    "patchouli": (6, "rice", None, 5, 0), "okra": (5, "corn", None, 5, 1), "bittergourd": (5, "ginger", None, 5, 2),
    "watermelon": (5, "sweetpotato", "solar", 5, 3), "pumpkin": (7, "pineapple", None, 5, 4),
}
LEVELS = (0, 1200, 4000, 10000, 20000, 35000, 55000, 80000, 115000, 160000)   # xp (= kg harvested) for level 1..10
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
LEVEL_REWARDS = {2: "decor:flowers", 3: "path:brick", 4: "paint:green", 5: "decor:flag", 6: "decor:lanterns",
                 7: "decor:bunting", 8: "outfit:mechanic", 9: "decor:fountain", 10: "decor:windmill"}
HOUSE_NAMES = ("GH-1", "GH-2", "GH-3")
START_BEDS = 2
BED_COST = {2: 800, 3: 2000}                            # bed 3 and bed 4, times the greenhouse number
BED_LEVEL = {2: 1, 3: 2}
HOUSE_COST = {1: 6000, 2: 15000}
HOUSE_LEVEL = {1: 3, 2: 4}
ROADBLOCKS = {                                          # build id -> (house, fault, what the farmer says)
    "bed:0:3": (0, "p201_trip", "The irrigation pump in GH-1 keeps stopping. Bed 4 would need it even more."),
    "house:1": (0, "stock_a_empty", "The crops in GH-1 look hungry. Fix the feed before we copy this house."),
    "house:2": (1, "vent_stuck", "GH-2 is cooking. Find out why before we build GH-3."),
}

# id, title, what it does, cost, level, set points parked while it is NOT installed
UPGRADES = (
    ("solar", "Light-sum watering", "A sun sensor: water when the light has added up, not on a timer.", 400, 1,
     {"SP_RAD_SUM": 300}),
    ("net", "Shade net", "A net rolls over the roof in strong sun.", 900, 1, {"SP_SCREEN_RAD": 1000}),
    ("film", "Clear cover film", "More light through the roof: crops grow faster.", 1500, 2, {}),
    ("cool", "Pad-and-fan cooling", "Wet pads and exhaust fans cool the air on hot afternoons.", 2500, 2,
     {"SP_COOL_T": 40}),
    ("fog", "Fogging", "A fine mist raises the humidity when the air is dry.", 2000, 3, {"SP_VPD_FOG": 2.5}),
    ("robot", "Harvest robot", "Harvests ripe beds on its own.", 3000, 3, {}),
    ("cold", "Cold room", "Produce keeps fresh and sells for 20 % more.", 4000, 3, {}),
)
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
)
IT = {i[0]: i for i in ITEMS}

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
CLEAN_FIX_XP = 20                                       # a repair mini-game won cleanly (no slips, quick)
TECH_FEE = 250                                          # or hire the technician to repair a fault you found

# market: tools are bought once, parts are used up by a repair or a build
TOOLS = (("wrench", "Pipe wrench", "Pipes, valves and the vent drive.", 300),
         ("multimeter", "Multimeter", "Motors, sensors and cables.", 500),
         ("ladder", "Ladder", "Anything on the roof.", 400))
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
    "pasture": (0, 0, "North-west meadow", 3000, 3), "barn": (1, 0, "North field", 2500, 3), "gh2": (2, 0, "North-east plot", 4000, 3),
    "coop": (0, 1, "West field", 1000, 2), "home": (1, 1, "Homestead", 0, 1), "gh1": (2, 1, "East plot", 0, 1),
    "orchard": (0, 2, "South-west grove", 3500, 4), "pond": (1, 2, "South field", 2000, 3), "gh3": (2, 2, "South-east plot", 9000, 4),
}
START_LAND = ("home", "gh1")
HOUSE_PLOT = {1: "gh2", 2: "gh3"}

STARTER = (("wrench",), {"drippers": 1, "fertilizer": 1})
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
)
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
    ("window", "Window", 0, 2, 1, "wall"), ("picture_sea", "Painting: Lahewa bay", 200, 1, 1, "wall"),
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
FU = {f[0]: f for f in FURNITURE}
HOME_LOOKS = (("wall:plaster", "Lime plaster", 0), ("wall:bamboo", "Woven bamboo", 250), ("wall:wood", "Timber boards", 300),
              ("wall:blue", "Sky blue paint", 300), ("wall:flowers", "Flower wallpaper", 350), ("wall:brick", "Bare brick", 450),
              ("floor:planks", "Wood planks", 0), ("floor:bamboo", "Split bamboo", 250), ("floor:tiles", "Patterned tiles", 350),
              ("floor:stone", "Flagstones", 400), ("floor:carpet", "Carpet", 450))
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
YEAR_DAYS = SEASON_DAYS * len(SEASONS)
HEATWAVE_C = 4.0                                         # degC added outside on a heatwave day
FESTIVALS = {                                            # day of the year (0-based) -> id, title, what it does
    6: ("harvest", "Harvest festival", "Crops sell for 50 % more today."),
    13: ("kites", "Kite day", "Windy fun: the village pays 300 coins to every farm with a scarecrow or a flag up."),
    20: ("planting", "Planting day", "Every crop grows 30 % faster today."),
    24: ("fair", "Village fair", "Eggs, milk, wool, truffles, fish and mangoes sell for double today."),
    27: ("lantern", "Lantern night", "The village gives every farm a 300-coin gift for the new year."),
}
FESTIVAL_GIFT = 300
DROUGHT_CHANCE, DROUGHT_REFILL = 0.3, 0.4                # dry season: chance per day, the well's refill rate left
FLOOD_DIRT = 40.0                                        # a wet-season storm muddies every pen
MERCHANT_CHANCE, MERCHANT_DISCOUNT = 0.25, 0.6
RAID_CHANCE = 0.15                                       # a monitor lizard at the coop, once a night
MARKET_UP, MARKET_DOWN = 1.8, 0.6                       # today's price for the crop in demand / in glut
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
    ("yuni", "Mbak Yuni", "Electrician from town who wires half the village.", ("truffle", "wool"), (
        (2, "lamp", "Street lamp", "A lamp post at the gate that lights up at dusk.", ("part", "cable", 2)),
        (5, "solar_pole", "Solar light", "A little solar panel and light on the yard.", ("part", "cal_kit", 1)),
        (8, "weather_mast", "Weather mast", "A village weather mast with a wind vane, on your land.", ("coins", 800)))),
)
# the people of the village (Lotu, Lahewa harbour, Tuhemberua): same layout, but their milestones are presents, not buildings
TOWNSFOLK = (
    ("faogoli", "Ama Faogöli", "The salawa, Lotu's village elder. He keeps the old stories and the stone-jumping tower.", ("truffle", "mango"), (
        (3, "welcome", "Village welcome", "The elder welcomes you to the village with a purse of coins.", ("coins", 300)),
        (6, "blessing", "Market blessing", "A blessing for your next market day.", ("item", "market", 1)))),
    ("yasokhi", "Ama & Ina Yasokhi", "An old couple in the cottage by the river. Their grandkids Rozi and Lina are visiting.", ("egg", "mango"), (
        (3, "ginger_tea", "Grandma's ginger tea", "Two jars of Ina Yasokhi's tea, good for tired crops.", ("item", "tea", 2)),
        (6, "compost", "Grandpa's compost", "Three sacks of the compost Ama Yasokhi swears by.", ("part", "fertilizer", 3)))),
    ("dodo", "Ama Dodo", "Fisherman at Lahewa harbour. His son Dodo wants to be a captain.", ("egg", "mango"), (
        (3, "driftwood", "Driftwood planks", "Planks he pulled from the sea after a storm.", ("part", "lumber", 2)),
        (6, "good_catch", "A share of a good catch", "A record catch, and your share of the money.", ("coins", 500)))),
    ("zebua", "The Zebua family", "Ranchers south of Lotu with pigs, cows and hens. Ita, their daughter, does the milking.", ("fish", "mango"), (
        (3, "hay_bales", "Hay bales", "Three bales from their barn.", ("part", "hay", 3)),
        (6, "vet_box", "Ranch medicine box", "Two vet kits from their own cupboard.", ("part", "vet_kit", 2)))),
    ("hendra", "Koh Hendra", "Merchant from the city with a trading post in Lotu. Buys low, sells high, smiles always.", ("truffle", "wool"), (
        (3, "discount", "Regular's purse", "A thank-you for a good customer.", ("coins", 300)),
        (6, "stall_pass", "Market stall pass", "A pass for a busy market day.", ("item", "market", 1)))),
    ("mawar", "Ina Mawar", "Runs the busiest stall at Pasar Lotu, the local market. Knows every price and every rumour.", ("egg", "milk"), (
        (3, "market_day", "Market day", "She saves you a spot for a busy market day.", ("item", "market", 1)),
        (6, "grain_sacks", "Sacks of grain", "Three sacks of chicken grain from her stall.", ("part", "grain", 3)))),
    ("jeremy", "Pak Jeremy", "A tall, loud Englishman who used to present a car show on TV, bought the hill farm and a tractor far too big for it.", ("milk", "truffle"), (
        (3, "spare_cable", "A cable he swears he doesn't need", "Spare cable from his shed. He bought far too much.", ("part", "cable", 1)),
        (6, "farm_shop_cut", "Farm-shop takings", "He insists you take a cut of his farm shop. It's the best farm shop in the world, he says.", ("coins", 600)))),
    ("halawa", "Pak Halawa", "Drives the village bus from the Lotu terminal round the north coast.", ("fish", "egg"), (
        (3, "free_bus", "Free bus pass", "Friends ride free on his bus.", ("perk", "free_bus")),
        (6, "bus_tip", "Shortcut gossip", "He shares the market gossip he hears on his route, and a tip.", ("coins", 300)))),
)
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
    "jeremy": ("tractor", "Help start the giant tractor", ("pts", 2)),
    "hendra": ("stock", "Sort the new stock with Koh Hendra", ("coins", 80)),
    "mawar": ("stall", "Serve customers at Ina Mawar's stall", ("pts", 2)),
    "halawa": ("route", "Ride along and call the stops", ("pts", 2)),
}
BUS_FARE = 15
FRIEND_PTS = 3                                          # friendship points per heart; 10 hearts at most
TALK_PTS, GIFT_PTS, LIKED_PTS, FAVOUR_PTS = 1, 1, 2, 3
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
    ("sharp_eye", "Sharp eye", "Diagnose a fault without inspecting."),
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
    ("rich", "Well off", "Have 50,000 coins at once."),
    ("grand_home", "Grand homestead", "Reach level 10: the joglo homestead."),
)
ACH_IDS = [a[0] for a in ACHIEVEMENTS]


def level_of(xp: float) -> int:
    return sum(1 for t in LEVELS if xp >= t)


def needs_of(item: str):
    return NEEDS.get(item) or NEEDS.get(item.split(":")[0]) or ((), ())


def sp_default(name: str) -> float:
    _mw, raw, scale = tags.SP[name]
    return raw / scale


class Farm:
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
        self.owned = [c[0] for c in COSMETICS if c[3] == 0]
        self.style = {"outfit": "farmer", "paint": "white", "path": "gravel", "decor": []}
        self.home = new_home()
        self.repairs: list[dict] = []                    # faults found but not fixed yet
        self.today = {"weather": "clear", "heat": False, "hot": None, "glut": None, "festival": None,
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
        if save:
            self._load(save)
        else:
            self.houses = [Demo(clock, seed=seed, beds=(("kangkung", 0),))]
            self.open_beds = [START_BEDS]
        for h in self.houses:
            self._hardware(h)
            self._sky(h)
        self._lost_seen = self._lost_total()
        self._open = set(self.crops_open())
        self._day = self.houses[0].b.plant.day
        self.forecast = [self._roll(self._day + k) for k in (1, 2, 3)]
        self._apply_day()
        self._hour = self.houses[0].b.plant.clock_min // 60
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
        day = self.houses[0].b.plant.day
        if day != self._day:                                            # a new day: weather, market, buyers
            self._day = day
            self._new_day()
        hour = self.houses[0].b.plant.clock_min // 60
        if hour != self._hour:                                          # a new hour has started
            self._hour = hour
            self._maybe_problem()
            self._maybe_critters()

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
            h.growth = 1.3 if fest and fest[0] == "planting" else 1.0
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
        merchant = None
        offer = [c for c in COSMETICS if c[3] > 0 and c[0] not in self.owned]
        if offer and r.random() < MERCHANT_CHANCE:
            c = r.choice(offer)
            merchant = {"id": c[0], "title": c[2], "price": round(c[3] * MERCHANT_DISCOUNT, -1)}
        self.today = {**wx, "hot": hot, "glut": glut, "festival": fest[0] if fest else None,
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
        self.events.append({"type": "new_day", **self.calendar(), **self.today, "order": new_order,
                            "season_title": self.season_of(self._day)[1],
                            "festival_title": fest[1] if fest else None, "festival_desc": fest[2] if fest else None})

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
            raise ValueError("no pests on that bed")
        if self.parts["neem"] < 1:
            raise ValueError("needs Neem oil")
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

    def start_trouble(self, hi: int, fault: str, kind: str, item=None, title=None):
        self.houses[hi]._challenge("start", fault)
        self.trouble = {"house": hi, "kind": kind, "item": item, "title": title}
        self.events.append({"type": kind, "house": hi, "item": item, "title": title})

    @property
    def level(self) -> int:
        return level_of(self.xp)

    def _award(self, ach: str):
        if ach not in self.ach:
            self.ach.append(ach)
            self.coins += ACH_BONUS
            self.events.append({"type": "achievement", "id": ach})

    def price_mult(self, crop=None) -> float:
        news = MARKET_UP if crop and crop == self.today["hot"] else MARKET_DOWN if crop and crop == self.today["glut"] else 1.0
        fest = self.today.get("festival")
        fest_k = 1.5 if fest == "harvest" and crop else 2.0 if fest == "fair" and crop is None else 1.0
        return (1.2 if "cold" in self.upgrades else 1.0) * (1.5 if "market" in self.boosts else 1.0) * news * fest_k

    def _harvest(self, hi: int, z: int) -> dict:
        h = self.houses[hi]
        bed = h.beds[z]
        crop, health, ripe = bed.crop, bed.health, bed.stage == "ripe"
        look = json.loads(h.state())["weather"]["look"] if ripe else ""
        kg = h.beds[z].harvest()
        if ripe:
            h.harvested_kg += kg
            h.harvests += 1
        h.apply_recipe()
        if kg <= 0:
            return {"kg": 0}
        kg *= 1.25 if "bees" in self.boosts else 1.0
        coins = kg * PRICE[crop] * self.price_mult(crop)
        self._gain(kg, coins, crop, health, look)
        if self.today.get("drought"):
            self._award("dry_spell")
        o = self.order
        if o and o.get("crop") == crop:
            o["got"] = round(o["got"] + kg)
            if o["got"] >= o["kg"]:
                self.coins += o["bonus"]
                self.order = None
                self.events.append({"type": "order_done", **o})
                self._award("trader")
        fv = self.favour
        if fv and fv.get("crop") == crop:                 # a neighbour's request counts harvests too
            fv["got"] = round(fv["got"] + kg)
            if fv["got"] >= fv["n"]:
                self._favour_done()
        return {"kg": round(kg), "coins": round(coins), "crop": crop}

    def _gain(self, kg, coins, crop, health, look):
        before = self.level
        self.kg += kg
        self.xp += kg
        self.coins += coins
        self.harvests += 1
        if crop not in self.crops_done:
            self.crops_done.append(crop)
        self._award("first_harvest")
        for n, a in ((self.harvests >= 10, "regular"), (self.kg >= 1000, "tonne"), (self.kg >= 10000, "ten_tonnes"),
                     (len(self.crops_done) == len(CROPS), "catalogue"), (health >= 95, "perfect"),
                     (look in ("rain", "storm"), "weathered")):
            if n:
                self._award(a)
        self._levelled(before)
        self._check_unlocks()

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
        if parent and parent not in self.crops_done:
            return f"harvest {CROPS[parent]['name'].lower()} first"
        if up and up not in self.upgrades:
            return f"needs {UP[up][1].lower()}"
        if self.level < lv:
            return f"needs level {lv}"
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
                items.append({"id": f"bed:{h}:{n}", "title": f"{HOUSE_NAMES[h]} bed {n + 1}",
                              "cost": BED_COST[n] * (h + 1), "level": BED_LEVEL[n]})
        n = len(self.houses)
        if n < len(HOUSE_NAMES) and HOUSE_PLOT[n] in self.land:
            items.append({"id": f"house:{n}", "title": f"Greenhouse {HOUSE_NAMES[n]}",
                          "cost": HOUSE_COST[n], "level": HOUSE_LEVEL[n]})
        for pl in self.land_for_sale():
            c, r, title, cost, lv = PLOTS[pl]
            items.append({"id": f"land:{pl}", "title": f"Land: {title}", "cost": cost, "level": lv})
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
            raise ValueError(f"cannot build {item!r} now")
        if self.trouble:
            raise ValueError("sort out the problem on the farm first")
        if it["locked_by"]:
            raise ValueError("build " + " and ".join(UP[a][1] for a in it["locked_by"]) + " first")
        if self.level < it["level"]:
            raise ValueError(f"needs level {it['level']}")
        if self.coins < it["cost"]:
            raise ValueError(f"needs {it['cost']} coins")
        if it["missing"]:
            raise ValueError("needs " + ", ".join(self._name(x) for x in it["missing"]))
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
            if len(self.upgrades) == len(UPGRADES):
                self._award("engineer")
            self._check_unlocks()
        self.events.append(ev)

    def buy(self, item: str):
        spec = IT.get(item) or TL.get(item) or PT.get(item)
        if spec is None:
            raise ValueError(item)
        if item in TL and item in self.tools:
            raise ValueError("you already have one")
        if self.coins < spec[3]:
            raise ValueError(f"needs {spec[3]} coins")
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
            raise ValueError("the merchant is not here today")
        if m["id"] in self.owned:
            raise ValueError("you already have it")
        if self.coins < m["price"]:
            raise ValueError(f"needs {m['price']} coins")
        self.coins -= m["price"]
        self.owned.append(m["id"])
        self.today["merchant"] = None
        self._award("bargain")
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
            if self.coins < cost:
                raise ValueError(f"needs {cost} coins")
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
                raise ValueError(f"needs {cost} coins")
            self.coins -= cost
            hm["box"][fid] = hm["box"].get(fid, 0) + 1
            return {"bought": fid}
        if a == "look":
            lid = m["id"]
            cost = HL[lid][2]
            if lid not in hm["looks"]:
                if self.coins < cost:
                    raise ValueError(f"needs {cost} coins")
                self.coins -= cost
                hm["looks"].append(lid)
            slot, name = lid.split(":")
            hm[slot] = name
            return None
        if a == "place":
            fid, x, y = m["id"], int(m["x"]), int(m["y"])
            if hm["box"].get(fid, 0) < 1:
                raise ValueError("you don't have one in the box")
            if not self._fits(fid, x, y):
                raise ValueError("it doesn't fit there")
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
                raise ValueError("it doesn't fit there")
            hm["items"][i] = [fid, x, y]
            return None
        if a == "take":
            if fid in HOME_KEEP and sum(1 for it in hm["items"] if it[0] == fid) == 1:
                raise ValueError(f"the house needs its {FU[fid][1].lower()}")
            hm["items"].pop(i)
            hm["box"][fid] = hm["box"].get(fid, 0) + 1
            return None
        raise ValueError(a)

    def repair(self, hi: int, fault: str, hire: bool, clean: bool = False):
        rep = next((r for r in self.repairs if r["house"] == hi and r["fault"] == fault), None)
        if rep is None:
            raise ValueError("nothing to repair there")
        if hire:
            if self.coins < TECH_FEE:
                raise ValueError(f"the technician wants {TECH_FEE} coins")
            self.coins -= TECH_FEE
        else:
            miss = self.missing(FIX[fault])
            if miss:
                raise ValueError("needs " + ", ".join(self._name(x) for x in miss))
            for x in FIX[fault][1]:
                self.parts[x] -= 1
            self._award("handy")
            if rep["kind"] == "problem":
                self.coins += PROBLEM_REWARD
            if clean:
                self.xp += CLEAN_FIX_XP
        self.repairs.remove(rep)
        self.houses[hi].b.fault(fault, False)
        self.events.append({"type": "repaired", "house": hi, "fault": fault, "hired": hire, "kind": rep["kind"]})
        if rep["kind"] == "roadblock":
            self.cleared.append(rep["item"])
            it = next((i for i in self.shop() if i["id"] == rep["item"]), None)
            if it and it["ok"]:
                self._finish(it)
        return {"xp": CLEAN_FIX_XP if clean and not hire else 0}

    def animals(self, action: str, pid: str, n: int = 1):
        """Look after a pen: buy animals, feed, clean, treat, collect what they made."""
        if pid not in self.ranch.pens:
            raise ValueError("build that pen first")
        p, a = self.ranch.pens[pid], self.ranch.animal(pid)
        if action == "buy":
            if pid == "pond":
                if p.n:
                    raise ValueError("harvest the pond before you stock it again")
                n = PENS[pid][2]
            if n < 1:
                raise ValueError("buy at least one")
            if p.n + n > PENS[pid][2]:
                raise ValueError(f"the {PENS[pid][0].lower()} holds {PENS[pid][2]}")
            if self.coins < a["price"] * n:
                raise ValueError(f"needs {a['price'] * n} coins")
            self.coins -= a["price"] * n
            p.n += n
            if pid == "pond":
                p.stock = 0.0
            self._award("rancher")
        elif action == "feed":
            if self.parts[a["feed"]] < 1:
                raise ValueError("needs " + self._name(a["feed"]))
            self.parts[a["feed"]] -= 1
            p.feed = 100.0
        elif action == "clean":
            p.clean = 100.0
        elif action == "pet":                            # once a day: happier animals heal a little
            if not p.n or pid == "pond":
                raise ValueError("nobody to pet here")
            if p.petted:
                raise ValueError("they have had their scratch today")
            p.petted, p.health = True, min(100.0, p.health + PET_HEALTH)
            return {"pen": pid}
        elif action == "treat":
            if not p.sick:
                raise ValueError("nobody is sick")
            if self.parts[a["medicine"]] < 1:
                raise ValueError("needs " + self._name(a["medicine"]))
            self.parts[a["medicine"]] -= 1
            p.sick, p.health = False, min(100.0, p.health + 30.0)
        elif action == "collect":
            if not self.ranch.ready(pid):
                raise ValueError("nothing to collect yet")
            if pid == "pond":
                units, p.n, p.stock = p.n, 0, 0.0
            else:
                units = int(p.stock)
                p.stock -= units
            kg = units * a["kg"]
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
            before = self.level
            self.xp += kg
            if self.ranch.collected["egg"] >= 50:
                self._award("egg_basket")
            if self.level > before:
                self._levelled(before)
                self._check_unlocks()
            return {"units": units, "product": a["product"], "value": round(units * self.unit_price(a["product"])),
                    "tea": tea}
        else:
            raise ValueError(f"unknown action {action!r}")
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

    def _favour_done(self):
        f = self.favour
        self.coins += f["coins"]
        self.favour = None
        self.events.append({"type": "favour_done", **f})
        self._befriend(f["who"], FAVOUR_PTS)

    def neighbour(self, action: str, who: str, product=None):
        if who not in NB:
            raise ValueError(f"no neighbour {who!r}")
        if action == "favour":                           # hand over basket items for their request
            f = self.favour
            if not f or f["who"] != who or "product" not in f:
                raise ValueError("they have not asked for anything from the basket")
            n = min(self.produce[f["product"]], f["n"] - f["got"])
            if n < 1:
                raise ValueError("nothing in the basket for this")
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
                raise ValueError("one present a day is plenty")
            if self.produce.get(product, 0) < 1:
                raise ValueError("none of that in the basket")
            self.produce[product] -= 1
            t["gifted"].append(who)
            pts = LIKED_PTS if product in NB[who][3] else GIFT_PTS
            self._befriend(who, pts)
            return {"pts": pts, "liked": product in NB[who][3]}
        if action == "activity":
            if who not in ACTIVITY:
                raise ValueError("nothing to do together")
            if who in t["did"]:
                raise ValueError("once a day is enough")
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
            return {"activity": aid, "reward": [kind, *rest]}
        if action == "ride":                             # the village bus
            if who != "halawa":
                raise ValueError("only Pak Halawa drives the bus")
            fare = 0 if "free_bus" in self.world else BUS_FARE
            if self.coins < fare:
                raise ValueError(f"the fare is {BUS_FARE} coins")
            self.coins -= fare
            return {"fare": fare}
        raise ValueError(f"unknown action {action!r}")

    # ------------------------------------------------------------------ the mushroom house
    def shroom_lock(self, sp: str):
        """None when this species can be grown, else what it still needs."""
        kind, need = SPECIES[sp]["unlock"]
        if not self.shroom.built:
            return "build the mushroom house first"
        if kind == "level" and self.level < need:
            return f"reach level {need}"
        if kind == "crop" and need not in self.crops_done:
            return f"harvest {CROPS[need]['name'].lower()} once (for the straw)"
        if kind == "upgrade" and need not in self.shroom.upgrades:
            return f"needs the {SHROOM_UPS[need][0].lower()}"
        return None

    def mushrooms(self, action: str, sp=None, n=1, uid=None):
        k = self.shroom
        if action == "build":
            if self.level < SHROOM_LEVEL:
                raise ValueError(f"reach level {SHROOM_LEVEL} first")
            self._pay(SHROOM_COST)
            k.build()
            self._award("mycelium")
            return {"built": True}
        if not k.built:
            raise ValueError("build the mushroom house first")
        if action == "upgrade":
            if uid not in SHROOM_UPS or uid in k.upgrades:
                raise ValueError("no such upgrade to buy")
            title, _d, cost, lv = SHROOM_UPS[uid]
            if self.level < lv:
                raise ValueError(f"reach level {lv} first")
            if uid == "rack3" and "rack2" not in k.upgrades:
                raise ValueError("put in the second rack first")
            self._pay(cost)
            k.upgrades.append(uid)
            return {"upgrade": uid}
        if action == "buy":
            if sp not in SPECIES or self.shroom_lock(sp):
                raise ValueError(self.shroom_lock(sp) if sp in SPECIES else "no such mushroom")
            room = k.capacity() - len(k.bags)
            if n < 1 or n > room:
                raise ValueError(f"room for {room} more baglogs")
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
            return {"got": got}
        if action == "clear":
            r = k.clear()
            self.parts["fertilizer"] = self.parts.get("fertilizer", 0) + r["sacks"]
            return r
        raise ValueError(f"unknown action {action!r}")

    def _pay(self, cost: float):
        if self.coins < cost:
            raise ValueError(f"needs {round(cost)} coins")
        self.coins -= cost

    def unit_price(self, product: str) -> float:
        """Today's price for one egg, litre, bundle, truffle, fish, mango or pack of mushrooms."""
        if product in SPECIES:
            return SPECIES[product]["sell"] * self.price_mult()
        a = next(x for x in ANIMALS.values() if x["product"] == product)
        return a["sell"] * (a["kg"] if product == "fish" else 1) * self.price_mult()

    def sell(self, product: str, n):
        if product not in self.produce:
            raise ValueError(product)
        have = self.produce[product]
        n = have if n == "all" else int(n)
        if n < 1 or n > have:
            raise ValueError("not that many in the basket")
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
            raise ValueError("no order for animal produce right now")
        n = min(self.produce[o["product"]], o["kg"] - o["got"])
        if n < 1:
            raise ValueError("nothing in the basket for this order")
        self.produce[o["product"]] -= n
        o["got"] += n
        if o["got"] >= o["kg"]:
            self.coins += o["bonus"]
            self.order = None
            self.events.append({"type": "order_done", **o})
            self._award("trader")
        return {"delivered": n}

    def use(self, item: str):
        if self.items.get(item, 0) < 1:
            raise ValueError("none left: buy one first")
        self.items[item] -= 1
        mins = IT[item][4]
        if item == "tea":
            for h in self.houses:
                for b in h.beds:
                    if b.crop and b.health > 0:
                        b.health = min(100.0, b.health + 30.0)
        else:
            self.boosts[item] = max(self.boosts.get(item, 0), self.houses[0].ticks) + mins * TICKS_PER_MIN
        self.events.append({"type": "used", "item": item})

    # ------------------------------------------------------------------ visitor actions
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
            raise ValueError("the weather follows the seasons now")
        if c == "merchant":
            return self.buy_from_merchant()
        if c == "sell":
            return self.sell(m["product"], m.get("n", 1))
        if c == "deliver":
            return self.deliver()
        if c == "neighbour":
            return self.neighbour(m["action"], m["who"], m.get("product"))
        if c in ("skip_night",):                         # one clock over the whole farm
            for h in self.houses:
                r = self._call(h, m)
            if c == "skip_night":
                self._award("night_shift")
            return r
        hi = int(m.get("house", 0))
        if not 0 <= hi < len(self.houses):
            raise ValueError("no such greenhouse")
        house = self.houses[hi]
        if c == "plant":
            z, crop = int(m["zone"]), m["crop"]
            if z >= self.open_beds[hi]:
                raise ValueError("this bed is not built yet")
            if crop not in CROP_TREE:
                raise ValueError(f"unknown crop {crop!r}")
            why = self.crop_lock(crop)
            if why:
                raise ValueError(f"{CROPS[crop]['name']} is locked: {why}")
        if c == "harvest":
            return self._harvest(hi, int(m["zone"]))
        if c == "water" and int(m["zone"]) >= self.open_beds[hi]:
            raise ValueError("this bed is not built yet")
        if c == "refill":
            part = "acid" if m["tank"] == "acid" else "fertilizer"
            if self.parts[part] < 1:
                raise ValueError("needs " + self._name(part))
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
                raise ValueError("a problem is already running")
            self.start_trouble(hi, self.rng.choice(WEB_FAULTS), "practice")
            return None
        if not self.trouble:
            raise ValueError("nothing to diagnose right now")
        tr = self.trouble
        r = self._call(self.houses[tr["house"]], {**m, "house": tr["house"]})
        if "result" not in r:
            return r
        self.trouble = None
        res = r["result"]
        if res["correct"]:
            self._award("detective")
            if not res["hints"]:
                self._award("sharp_eye")
        fault = self.houses[tr["house"]].challenge_fault
        ev = {"type": tr["kind"] + ("_solved" if res["correct"] else "_failed"), "house": tr["house"],
              "item": tr["item"], "title": tr["title"], "fault": res["title"]}
        if res["correct"]:                               # found it: it stays broken until it is repaired
            self.houses[tr["house"]].b.fault(fault, True)
            self.repairs.append({"house": tr["house"], "fault": fault, "kind": tr["kind"], "item": tr["item"]})
            ev["needs"] = self.missing(FIX[fault])
        elif tr["kind"] == "problem":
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
                "crops_done": self.crops_done, "today": self.today, "order": self.order,
                "calendar": self.calendar(), "forecast": self.forecast, "produce": self.produce,
                "produce_price": {k: round(self.unit_price(k), 1) for k in self.produce},
                "ranch": self.ranch.state(), "collected": self.ranch.collected, "land": self.land,
                "shroom": {**self.shroom.state(), "locks": {s2: self.shroom_lock(s2) for s2 in SPECIES}},
                "prices_now": {c: round(PRICE[c] * self.price_mult(c), 2) for c in CROP_TREE},
                "ach": self.ach, "trouble": self.trouble, "problems_on": self.problems_on,
                "friends": self.friends, "hearts": {n: self.hearts(n) for n in NB}, "world": self.world, "favour": self.favour,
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
            "v": 2, "coins": self.coins, "xp": self.xp, "kg": self.kg, "harvests": self.harvests,
            "lost": self.lost, "ach": self.ach, "cleared": self.cleared, "crops_done": self.crops_done,
            "upgrades": self.upgrades, "items": self.items, "problems_on": self.problems_on,
            "ranch": self.ranch.save(), "land": self.land, "shroom": self.shroom.save(),
            "tools": self.tools, "parts": self.parts, "owned": self.owned, "style": self.style, "home": self.home,
            "repairs": self.repairs, "order": self.order, "today": self.today, "day": self._day,
            "ponds": getattr(self.ranch, "ponds", 0), "produce": self.produce,
            "friends": self.friends, "world": self.world, "favour": self.favour,
            "clock": self.houses[0].b.plant.clock_min, "open_beds": self.open_beds,
            "beds": [[{"crop": b.crop, "variant": b.variant, "days": b.days, "health": b.health, "pest": b.pest}
                      for b in h.beds] for h in self.houses],
        })

    def _load(self, d: dict):
        if d.get("v") not in (1, 2):
            raise ValueError("unknown save version")
        self.coins, self.xp, self.kg = float(d["coins"]), float(d["xp"]), float(d["kg"])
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
                               "glut": t.get("glut") if t.get("glut") in CROPS else None,
                               "festival": t.get("festival") if t.get("festival") in [f[0] for f in FESTIVALS.values()] else None,
                               "drought": bool(t.get("drought")), "flood": bool(t.get("flood")),
                               "merchant": m if isinstance(m, dict) and m.get("id") in CO else None})
            if t.get("visitor") in VISITORS:
                ls = lambda k: [x for x in t.get(k, []) if x in NB] if isinstance(t.get(k), list) else []   # older saves kept booleans
                self.today.update({"visitor": t["visitor"], "talked": ls("talked"), "gifted": ls("gifted"), "did": ls("did")})
        self.ranch.ponds = int(d.get("ponds", 0))
        self.friends.update({k: max(0, min(10 * FRIEND_PTS, int(v))) for k, v in d.get("friends", {}).items() if k in NB})
        built = {pr[1] for n in NPCS for pr in n[4]}
        self.world = [w for w in d.get("world", []) if w in built]
        fv = d.get("favour")
        if isinstance(fv, dict) and fv.get("who") in NB and (fv.get("crop") in CROPS or fv.get("product") in self.produce):
            self.favour = {k: fv[k] for k in ("who", "crop", "product") if k in fv}
            self.favour.update({k: int(fv[k]) for k in ("n", "got", "due", "coins")})
        self.produce.update({k: max(0, int(v)) for k, v in d.get("produce", {}).items() if k in self.produce})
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
        for h in self.houses:
            h.b.plant.day = day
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
              "crop_tree": [{"id": c, "level": v[0], "after": v[1], "up": v[2], "row": v[3], "col": v[4]}
                            for c, v in CROP_TREE.items()],
              "up_tree": [{"id": k, "row": r, "col": c, "after": UP_AFTER.get(k, ()), "tool": k in TL}
                          for k, (r, c) in UP_POS.items()],
              "achievements": [{"id": i, "title": t, "desc": d} for i, t, d in ACHIEVEMENTS],
              "upgrades": [{"id": u[0], "title": u[1], "desc": u[2], "cost": u[3], "level": u[4],
                            "parks": sorted(u[5])} for u in UPGRADES],
              "items": [{"id": i[0], "title": i[1], "desc": i[2], "cost": i[3], "minutes": i[4]} for i in ITEMS],
              "groups": GROUPS, "ach_bonus": ACH_BONUS, "problem_reward": PROBLEM_REWARD,
              "callout_fee": CALLOUT_FEE, "tech_fee": TECH_FEE, "clean_fix_xp": CLEAN_FIX_XP, "fix": FIX,
              "tools": [{"id": t[0], "title": t[1], "desc": t[2], "cost": t[3]} for t in TOOLS],
              "parts": [{"id": t[0], "title": t[1], "desc": t[2], "cost": t[3]} for t in PARTS],
              "cosmetics": [{"id": c[0], "slot": c[1], "title": c[2], "cost": c[3]} for c in COSMETICS],
              "furniture": [{"id": f[0], "title": f[1], "cost": f[2], "w": f[3], "h": f[4], "layer": f[5]} for f in FURNITURE],
              "home_looks": [{"id": c[0], "title": c[1], "cost": c[2]} for c in HOME_LOOKS],
              "pens": {k: {"title": v[0], "animal": v[1], "cap": v[2], "cost": v[3], "level": v[4]} for k, v in PENS.items()},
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
                             for n in NPCS]})
    return json.dumps(m)
