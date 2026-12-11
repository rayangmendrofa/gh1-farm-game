"""Vehicles (a game layer, like crops.py): a motorbike for getting about faster, and the car, the dearest thing in the game.

The car opens day trips to Gunungsitoli: Nenek Aminah's house, the big market and the seed wholesaler. And it is the car
for the last page of Grandpa's notebook, the drive to Binaka airport.
"""
from __future__ import annotations

# id: title, what it does, cost, level, keepsake needed first
VEHICLES = {
    "bike": ("Motorbike", "A second-hand Honda, Pak Halawa's choice. Ride at three times walking speed on the farm and in the village.",
             25000, 8, "ride"),
    "car": ("Car", "A sturdy old Kijang. Drive to Gunungsitoli for Nenek, the big market and the seed wholesaler, and one day to the airport.",
            60000, 10, None),
}
BIKE_K = 3.0                     # riding speed over walking

# Gunungsitoli by car: each stop once a day (Nenek once a season)
CITY_MARKET_K = 1.25             # the big market pays a quarter more for the basket
WHOLESALE_K = 0.7                # the wholesaler sells packets in tens at 30 % off
WHOLESALE_PACK = 10
NENEK_GIFT = (("item", "tea", 2), ("item", "coat", 1))   # she sends you home with her ginger tea and some seed coating
NENEK_XP = 30
WEEK_DAYS = 7                    # after the ending, Pak Halawa's report comes once a week
