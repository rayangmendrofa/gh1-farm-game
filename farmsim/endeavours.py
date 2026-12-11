"""Endeavours (a game layer, like crops.py): the empang, a fishing spot on the pond, and a petting zoo at the barn.

Both earn from visitors each morning, by the season, the weather and the day of the week (the last two days of each
seven-day season are the weekend). Pak Budi puts up half the cost once he is your partner.
"""
from __future__ import annotations

# id: area, title, what it does, cost, level, what must come first (a pen, a keepsake or another endeavour)
ENDEAVOURS = {
    "jetty": ("empang", "A bigger pond with a jetty",
              "Doubles the fish pond and adds a jetty: fish from it yourself once a day.", 4000, 5, ("pen:pond", "keep:empang_plan")),
    "hut": ("empang", "The fishing hut", "Anglers pay to fish at your empang every day: most in the dry season and at weekends.",
            6000, 6, ("jetty",)),
    "zoo": ("zoo", "The petting zoo", "Goats and rabbits by the barn. Visitors pay at the gate, more at weekends; a clean barn keeps them coming.",
            5000, 6, ("pen:barn",)),
}
PARTNER = "budi_partner"         # Pak Budi's keepsake: he pays half
PARTNER_SHARE = 0.5
WEEKEND = (5, 6)                 # days of the season (0-based) when the village has time off
WEEKEND_K = 1.8

ANGLERS = 6                      # anglers on an ordinary day
ANGLER_FEE = 30
ANGLER_SEASON = {"dry": 1.3, "to_wet": 1.0, "wet": 0.6, "to_dry": 1.0}
WEATHER_K = {"clear": 1.0, "cloudy": 1.0, "rain": 0.5, "storm": 0.0}
FISH_CATCH = 2                   # fish you keep from your own daily cast

ZOO_VISITORS = 8                     # petting-zoo visitors on an ordinary day
ZOO_FEE = 15
SCHOOL_DAY = 2                   # Bu Guru Ernita's class comes on this day of the season, once she's given you the drawings
SCHOOL_KIDS, SCHOOL_FEE = 20, 10
CALF_K = 1.2                     # Ita's calf, once she's promised to stay, draws a crowd
DIRTY_BELOW = 50.0               # a barn dirtier than this halves the zoo's visitors
