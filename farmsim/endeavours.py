"""Endeavours (a game layer, like crops.py): the empang, a fishing spot on the pond, and a petting zoo at the barn.

Both earn from visitors each morning, by the season, the weather and the day of the week (the last two days of each
seven-day season are the weekend). Pak Budi puts up half the cost once he is your partner.
"""
from __future__ import annotations

from .i18n import localize

# id: area, title, what it does, cost, level, what must come first (a pen, a keepsake or another endeavour)
# each pays back in about a week of guests, like a greenhouse bed does
ENDEAVOURS = {
    "jetty": ("empang", "A bigger pond with a jetty",
              "Doubles the fish pond and adds a jetty: fish from it yourself once a day.", 8000, 7, ("pen:pond", "keep:empang_plan")),
    "hut": ("empang", "The fishing hut", "Anglers pay to fish at your empang every day: most in the dry season and at weekends.",
            15000, 8, ("jetty",)),
    "zoo": ("zoo", "The petting zoo", "Goats and rabbits by the barn. Visitors pay at the gate, more at weekends; a clean barn keeps them coming.",
            15000, 8, ("pen:barn",)),
}
ENDEAVOURS = localize("endeavours.ENDEAVOURS", ENDEAVOURS)
PARTNER = "budi_partner"         # Pak Budi's keepsake: he pays half
PARTNER_SHARE = 0.5
WEEKEND = (5, 6)                 # days of the season (0-based) when the village has time off
WEEKEND_K = 1.8

ANGLERS = 8                      # anglers on an ordinary day
ANGLER_FEE = 300
ANGLER_SEASON = {"dry": 1.3, "to_wet": 1.0, "wet": 0.6, "to_dry": 1.0}
WEATHER_K = {"clear": 1.0, "cloudy": 1.0, "rain": 0.5, "storm": 0.0}
FISH_CATCH = 2                   # fish you keep from your own daily cast

ZOO_VISITORS = 12                # petting-zoo visitors on an ordinary day
ZOO_FEE = 200
SCHOOL_DAY = 2                   # Bu Guru Ernita's class comes on this day of the season, once she's given you the drawings
SCHOOL_KIDS, SCHOOL_FEE = 20, 100
CALF_K = 1.2                     # Ita's calf, once she's promised to stay, draws a crowd
DIRTY_BELOW = 50.0               # a barn dirtier than this halves the zoo's visitors

# the story's two funds that bring guests each morning (doubled on a festival day): income id -> (fee, guests a day)
# placeholders until the pacing bot sets them
TURTLE_FEE, TURTLE_VISITORS = 200, 10      # turtle nights at Pantai Penyu (the ladu_beach path)
GUEST_FEE, ROOMS = 500, 6                  # Pak Budi's six rooms behind the terminal (the ladu_budi path)
STORY_INCOME = {"turtle_watch": (TURTLE_FEE, TURTLE_VISITORS), "rumah_singgah": (GUEST_FEE, ROOMS)}
