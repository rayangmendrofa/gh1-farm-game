"""Vehicles (a game layer, like crops.py): a motorbike for getting about faster, and the car, the dearest thing in the game.

The car opens day trips to Gawalo: Nenek Aminah's house, the big market and the seed wholesaler. And it is the car
for the last page of Grandpa's notebook, the drive to Toyawa airport.
"""
from __future__ import annotations

from .i18n import localize

# id: title, what it does, cost, level, keepsake needed first
VEHICLES = {
    "bike": ("Motorbike", "A second-hand motorbike, Pak Halawa's choice. Ride at three times walking speed on the farm and in the village.",
             80000, 9, "ride"),
    "car": ("Car", "A sturdy old family car. Drive to Gawalo for Nenek, the big market and the seed wholesaler, and one day to the airport.",
            250000, 10, None),
}
VEHICLES = localize("vehicles.VEHICLES", VEHICLES)
BIKE_K = 3.0                     # riding speed over walking

# Gawalo by car: each stop once a day (Nenek once a season)
CITY_MARKET_K = 1.25             # the big market pays a quarter more for the basket
WHOLESALE_K = 0.7                # the wholesaler sells packets in tens at 30 % off
WHOLESALE_PACK = 10
NENEK_GIFT = (("item", "tea", 2), ("item", "coat", 1))   # she sends you home with her ginger tea and some seed coating
NENEK_XP = 3000                  # a visit to Nenek: about a late harvest's worth of xp
WEEK_DAYS = 7                    # after the ending, Pak Halawa's report comes once a week
