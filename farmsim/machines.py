"""Machines and hired hands (a game layer, like crops.py): the late game hands every chore over.

Early on the farmer does it all by hand. Each machine takes one chore off them for good, using supplies from the
shed; each hired hand covers a whole area for a daily wage. When every area runs by itself the farm is "hands off".
"""
from __future__ import annotations

from .i18n import localize

# machine: area, title, what it does, cost, level, what must come first (an upgrade, a machine, a pen or the mushroom house)
# levels 6-9: the chores come off your hands one by one in the late game, and the seeder and truck are the last steps to hands off
MACHINES = {
    "sprayer": ("greenhouse", "Pest boom sprayer", "Sprays a pest outbreak the hour it starts, with neem oil from the shed.", 3500, 6, ()),
    "doser": ("greenhouse", "Float valves on the stock tanks",
              "Tops up stock tanks A and B from the shed's fertiliser sacks, and the acid jug from its cans, when they run low.", 4500, 7, ()),
    "seeder": ("greenhouse", "Auto-seeder", "Replants a harvested bed with the same crop, from the shed's seed packets.", 8000, 9, ("robot",)),
    "feeder": ("ranch", "Auto-feeders", "Tops up every pen from the shed's grain, hay, pellets and fertiliser.", 4000, 7, ("pen",)),
    "collector": ("ranch", "Egg belt and milking machine", "Collects eggs, milk, wool, truffles and mangoes into the basket every hour.", 6000, 8, ("pen",)),
    "scraper": ("ranch", "Manure scraper and pond filter", "Cleans each pen when it gets dirty.", 5000, 8, ("pen",)),
    "picker": ("mushroom", "Harvest trolley", "Picks ready mushrooms, takes out spent bags and sweeps the floor.", 4000, 8, ("kumbung",)),
    "truck": ("market", "Pickup truck and a market stall", "Sells the whole basket at the market every evening.", 12000, 9, ()),
}
MACHINES = localize("machines.MACHINES", MACHINES)
AREAS = {"greenhouse": "Greenhouses", "ranch": "Ranch", "mushroom": "Mushroom house", "market": "Selling and the shed",
         "repairs": "Repairs"}
AREAS = localize("machines.AREAS", AREAS)

# hired hand: name, job, what they do, daily wage, the keepsake (their promise) that lets you hire them, areas they cover
STAFF = {
    "yuni": ("Kak Yuni", "Technician", "Finds and fixes a greenhouse fault within the hour, with tools and parts from the shed.",
             120, "promise_yuni", ("repairs",)),
    "ita": ("Ita", "Ranch hand", "Feeds, cleans, pets and treats every pen, and collects what they make.", 90, "promise_ita", ("ranch",)),
    "halawa": ("Pak Halawa", "Farm manager", "Keeps the shed stocked with seed, feed, sacks and neem, and sells the basket every evening.",
               150, "promise_halawa", ("market",)),
}
STAFF = localize("machines.STAFF", STAFF)

SELL_HOUR = 18                   # the truck and the manager sell the basket at this hour
LOW_TANK = 0.25                  # the float valves top up a tank below this share
FEED_BELOW, CLEAN_BELOW = 40.0, 40.0
SHROOM_SWEEP_BELOW = 50.0
RESERVE = 300                    # the manager won't spend the farm below this many coins
KEEP = 3                         # ...and keeps this many of each supply the farm uses
GIFT_KEEP = 2                    # the truck and the manager leave this many of each product a villager likes, for presents
