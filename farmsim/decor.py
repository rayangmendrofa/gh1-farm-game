"""Decorations for the pens, the pond, the greenhouses, the meadow and the grove (game only, like crops.py).

Every entry is a "decor" cosmetic: bought once in the Farm book, then switched on and off like the farmyard ones.
The place says where it is drawn (site/decor*.js): coop, pigs, barn, pasture, pond, orchard, or gh (every greenhouse).
"""
from __future__ import annotations

from .i18n import localize

# place key (as the client draws it) -> heading in the Farm book
PLACES = {"coop": "Coop", "pigs": "Pig sty", "barn": "Barn", "pond": "Pond", "gh": "Greenhouses",
          "pasture": "Meadow", "orchard": "Grove"}
PLACES = localize("decor.PLACES", PLACES)

# id, place, title, cost, one line for the Farm book
DECOR = (
    # the coop
    ("decor:coop_dustbath", "coop", "Dust-bath tyre", 900,
     "An old motorbike tyre full of sand and stove ash. One hen always gets there first."),
    ("decor:coop_chime", "coop", "Bamboo wind chime", 1500,
     "Cut from the clump by Sungai Maö. It knocks softly whenever the sea breeze turns."),
    ("decor:coop_ladder", "coop", "Grandpa's perch ladder", 2400,
     "His old mango ladder, now a roost. Whoever sits on the top rung rules the yard that day."),
    ("decor:coop_baskets", "coop", "Pandan nest baskets", 3800,
     "Woven by Ina Yasokhi between pouches. Hens lay better in a nest that smells of the market."),
    ("decor:coop_vane", "coop", "Rooster weathervane", 8500,
     "Beaten from a biscuit tin by a smith in Talewu. It points wherever the rain is coming from."),
    # the pig sty
    ("decor:sty_wallow", "pigs", "Clay-lined wallow", 1000,
     "Dug deeper and lined with clay from the paddy edge. In the rain it turns into a pig spa."),
    ("decor:sty_post", "pigs", "Coconut scratching post", 1400,
     "A coconut stump wrapped in old rope. Itchy backs come from the whole sty."),
    ("decor:sty_shade", "pigs", "Banana-leaf shade", 2800,
     "Four bamboo poles and fresh leaves every market day. The coolest spot on the farm at noon."),
    ("decor:sty_radio", "pigs", "Transistor radio", 4800,
     "Tuned to Radio Hulayo. The pigs settle for dangdut and fidget through the fish prices."),
    ("decor:sty_shower", "pigs", "Bamboo shower", 9500,
     "On hot afternoons a split-bamboo pipe trickles cool water into a stone basin."),
    # the barn
    ("decor:barn_hay", "barn", "Haystack and fork", 1200,
     "Rice straw from Fanuwö, stacked the way the paddy farmers do it. Sparrows think it's theirs."),
    ("decor:barn_swallows", "barn", "Swallow nests", 2000,
     "Mud cups under the eaves. They leave at dawn and come home just before the bus does."),
    ("decor:barn_brush", "barn", "Coconut-husk cow brush", 4200,
     "A husk brush on a post. The cows queue for it like the bus at Simpang Mangga."),
    ("decor:barn_lantern", "barn", "Storm lantern", 5500,
     "A hurricane lamp by the barn door, lit at dusk. Moths come from three fields away."),
    ("decor:barn_mural", "barn", "Barn mural", 15000,
     "Painted by the kids of SD Molaö: the sea, the hill, the blue bus, and a lamp facing the water."),
    # the pond
    ("decor:pond_lotus", "pond", "Lotus patch", 1400,
     "Pink lotus that open with the sun and close at dusk. A frog has claimed the biggest pad."),
    ("decor:pond_spout", "pond", "Bamboo spout", 2200,
     "A split-bamboo pipe that pours spring water into the pond. In the rain it really sings."),
    ("decor:pond_bench", "pond", "Folowi bench", 3000,
     "A bench with two cups on a tray: water for the road behind you, coffee for the talk ahead."),
    ("decor:pond_egret", "pond", "Egret perch", 5200,
     "A bamboo stake in the shallows. A white egret visits most mornings and judges your fish."),
    ("decor:pond_lamps", "pond", "Floating lamps", 9000,
     "Coconut-shell lamps that drift on the water at night. On Malam Sinaru there are many more."),
    ("decor:pond_wheel", "pond", "Bamboo water wheel", 18000,
     "A creaking kincir that lifts water to aerate the pond. Ama Dodo says the fish like the noise."),
    # the greenhouses (every greenhouse wears them)
    ("decor:gh_orchids", "gh", "Orchid rack", 1800,
     "Moon orchids in coconut-husk pots, hung on the shady wall where the fans breathe out."),
    ("decor:gh_barrel", "gh", "Rain barrel", 2600,
     "Fed from the gutter. It fills in the rain and slowly empties on the dry days."),
    ("decor:gh_cat", "gh", "Greenhouse cat", 4000,
     "A ginger stray who took the warmest roof on the coast. Yuni calls her the cooling inspector."),
    ("decor:gh_lights", "gh", "String lights", 7500,
     "Warm bulbs along the eaves, lit after dark. The geckos come for the moths."),
    ("decor:gh_board", "gh", "Carved name-board", 13000,
     "A plank carved in the Sowahau style: the house's name and the year its first pump ran."),
    # the meadow
    ("decor:meadow_flowers", "pasture", "Wildflower patches", 900,
     "Clumps of yellow and purple the sheep politely walk around. The bees don't."),
    ("decor:meadow_bell", "pasture", "Lead ewe's bell", 1600,
     "A little brass bell for the ewe who leads. You can find the flock in any fog."),
    ("decor:meadow_kite", "pasture", "Kite on a stake", 3200,
     "Left over from Hari Ulayang. It climbs with the wind and sulks on the grass when it rains."),
    ("decor:meadow_mat", "pasture", "Stargazing mat", 5500,
     "A pandan mat on the hump of the meadow, for dry-season nights when the sky is full."),
    ("decor:meadow_ketapang", "pasture", "Ketapang shade tree", 16000,
     "A sea-almond with a tyre swing. Its leaves go red before the rains, then grow back."),
    # the grove
    ("decor:grove_basket", "orchard", "Mangoes for passers-by", 1000,
     "A basket by the gate. As we say here, who plants a mango plants for a stranger."),
    ("decor:grove_hive", "orchard", "Log beehive", 2400,
     "A hollow log hive, hung the way Darto learned it in Sabah. Mango flowers set better with bees."),
    ("decor:grove_hammock", "orchard", "Hammock", 4400,
     "Slung between a mango and a post. Officially for checking the fruit."),
    ("decor:grove_owl", "orchard", "Owl box", 6500,
     "A nest box on a pole. The barn owl who lives there keeps the rats out of the mangoes."),
    ("decor:grove_lanterns", "orchard", "Grove lanterns", 11000,
     "A lamp in every tree after dark. On Malam Sinaru, Kawöla pouches hang beside them."),
    ("decor:grove_hut", "orchard", "Watch hut", 25000,
     "A thatched hut on stilts with a mat, a kettle and the best view of the grove."),
)
DECOR = localize("decor.DECOR", DECOR)
DE = {d[0]: d for d in DECOR}
assert len(DE) == len(DECOR) and all(d[1] in PLACES for d in DECOR)


def meta() -> dict:
    """What the client needs: the headings in shop order, and for each decoration its place and its line."""
    return {"decor_places": [[k, v] for k, v in PLACES.items()], "decor": {d[0]: {"place": d[1], "desc": d[4]} for d in DECOR}}
