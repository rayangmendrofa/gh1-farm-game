"""Mushrooms for the browser demo (a game layer, like ranch.py): a kumbung, the bamboo mushroom house.

The house holds racks of baglogs: bags of sawdust and bran, sterilised and seeded with spawn. Each bag
runs through the same cycle on the accelerated clock (simulated hours):

    spawn run  ->  fruiting  ->  ready to pick  ->  rest  ->  fruiting ... (a few flushes)  ->  spent

The mycelium runs best in its species' temperature band. Pins only form and grow in humid air: below the
species' humidity they dry out and lose ground, and above 97 % mould loves it. Stale air (CO2 building up
from the mycelium) makes leggy, light mushrooms. Hygiene slips a little every hour; a dirty house lets
green mould into the bags, and a mouldy bag left in the rack spreads it to its neighbours. Spent bags go
on the compost: every four make a sack of fertilizer for the crops.

Inside, the air follows the weather outside: the thick thatch shades it three degrees, misting
raises the humidity (it dries out again over a few hours) and an evaporative cooler takes off five more.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

from .i18n import localize, tr

# species: name, baglog price, pack price, flushes, packs per flush (mean), spawn-run hours, fruiting hours,
#          temperature band (C), lowest humidity for pins (%), how it is unlocked
# a pack sells for about a kilo of crops at that tier: picking, misting and sweeping are work, and should pay like it
SPECIES = {
    "oyster": dict(name="Oyster mushroom", local="Jamur tiram", bag=50, sell=64, flushes=4, packs=1.5,
                   spawn_h=8.0, fruit_h=3.0, t=(22.0, 30.0), rh=80.0, unlock=("build", None)),
    "woodear": dict(name="Wood ear", local="Jamur kuping", bag=60, sell=80, flushes=5, packs=1.2,
                    spawn_h=10.0, fruit_h=3.0, t=(24.0, 32.0), rh=82.0, unlock=("level", 7)),
    "straw": dict(name="Straw mushroom", local="Jamur merang", bag=80, sell=112, flushes=2, packs=2.0,
                  spawn_h=5.0, fruit_h=2.0, t=(28.0, 35.0), rh=85.0, unlock=("crop", "rice")),
    "shiitake": dict(name="Shiitake", local="Jamur shiitake", bag=140, sell=224, flushes=3, packs=1.3,
                     spawn_h=14.0, fruit_h=4.0, t=(16.0, 24.0), rh=80.0, unlock=("upgrade", "cooler")),
    "lionsmane": dict(name="Lion's mane", local="Jamur pom-pom", bag=200, sell=360, flushes=2, packs=1.5,
                      spawn_h=12.0, fruit_h=4.0, t=(18.0, 25.0), rh=88.0, unlock=("level", 9)),
}
SPECIES = localize("mushroom.SPECIES", SPECIES)
# upgrade: title, what it does, coins, farm level
UPGRADES = {
    "rack2": ("Second rack", "Room for 12 more baglogs.", 3000, 7),
    "rack3": ("Third rack", "Room for 12 more baglogs.", 5000, 9),
    "humidistat": ("Humidistat and misters", "A humidity switch runs the misting nozzles whenever the air drops below 86 %.", 4000, 8),
    "fan": ("Fresh-air fan", "A timer airs the house every couple of hours, so CO2 never builds up.", 3000, 8),
    "cooler": ("Evaporative cooler", "A wet pad and a fan take five degrees off the air. Shiitake needs it.", 6000, 9),
}
UPGRADES = localize("mushroom.UPGRADES", UPGRADES)
BUILD_COST, BUILD_LEVEL = 4000, 5
RACK = 12                        # baglogs per rack
SHADE_C, COOLER_C = 3.0, 5.0     # degrees taken off the outside air
MIST_RH, MIST_MAX = 25.0, 40.0   # one misting adds this much humidity, up to this much over the outside air
MIST_DRY_PER_H = 8.0             # the extra humidity fades by this much an hour
AUTO_MIST_BELOW = 86.0
CO2_PER_H = 9.0                  # per rack full of bags, %-points of "stale air" an hour; airing resets it
LEGGY_CO2 = 60.0                 # above this the mushrooms grow leggy: a third lighter
DIRT_PER_H = 1.2                 # hygiene lost per hour while there are bags in the house
MOULD_BASE, MOULD_DIRT, MOULD_WET = 0.002, 0.012, 0.006   # per bag per hour: always, x dirt, when over 97 %
SPREAD_PER_H = 0.04              # chance a mouldy bag infects each neighbour every hour
READY_SPORE_H, READY_ROT_H = 3.0, 7.0   # ready mushrooms drop spores (half the packs) and then rot away
REST_H = 2.0
COMPOST_PER_SACK = 4


@dataclass
class Bag:
    sp: str
    stage: str = "spawn"         # spawn, fruit, ready, rest, spent, mould
    p: float = 0.0               # progress through the stage, 0..1 (for "ready": hours waiting)
    flush: int = 0               # flushes picked so far
    packs: int = 0               # packs of mushrooms on it now, when ready
    spored: bool = False         # left too long: it dropped its spores


class Kumbung:
    def __init__(self, rng):
        self.rng = rng
        self.built = False
        self.upgrades: list[str] = []
        self.bags: list[Bag] = []
        self.clean = 100.0
        self.boost = 0.0             # humidity from misting, over what the outside air gives
        self.co2 = 0.0
        self.t = 28.0
        self.rh = 80.0
        self.compost = 0             # spent bags waiting to make a full sack
        self.picked = 0              # packs picked, all time
        self.events: list[dict] = []
        self._fan_h = 0.0

    # ------------------------------------------------------------------ the air inside
    def capacity(self) -> int:
        return RACK * (1 + ("rack2" in self.upgrades) + ("rack3" in self.upgrades)) if self.built else 0

    def _air(self, t_out: float, rh_out: float):
        self.t = t_out - SHADE_C - (COOLER_C if "cooler" in self.upgrades else 0.0) - self.boost * 0.08   # misting cools a little
        cool_wet = 8.0 if "cooler" in self.upgrades else 0.0            # the wet pad also adds moisture
        self.rh = min(99.0, rh_out * 0.92 + self.boost + cool_wet)

    @staticmethod
    def _band(x: float, lo: float, hi: float, soft: float = 5.0) -> float:
        """1 inside the band, falling to 0 over `soft` degrees outside it."""
        d = lo - x if x < lo else x - hi if x > hi else 0.0
        return max(0.0, 1.0 - d / soft)

    # ------------------------------------------------------------------ one simulated minute
    def minute(self, t_out: float, rh_out: float):
        if not self.built:
            return
        h = 1 / 60
        self.boost = max(0.0, self.boost - MIST_DRY_PER_H * h)
        if "humidistat" in self.upgrades and self.rh < AUTO_MIST_BELOW and self.bags:
            self.boost = min(MIST_MAX, self.boost + MIST_RH)
        self._air(t_out, rh_out)
        live = [b for b in self.bags if b.stage in ("spawn", "fruit", "ready", "rest")]
        self.co2 = min(100.0, self.co2 + CO2_PER_H * h * len(live) / RACK)
        if "fan" in self.upgrades:
            self._fan_h += h
            if self._fan_h >= 2.0:
                self._fan_h, self.co2 = 0.0, 0.0
        if self.bags:
            self.clean = max(0.0, self.clean - DIRT_PER_H * h)
        dried = False
        for b in self.bags:
            s = SPECIES[b.sp]
            warm = self._band(self.t, *s["t"])
            if b.stage == "spawn":
                b.p += h / s["spawn_h"] * warm
                if b.p >= 1:
                    b.stage, b.p = "fruit", 0.0
            elif b.stage == "fruit":
                if self.rh < s["rh"]:                                   # pins dry out and shrink back
                    b.p = max(0.0, b.p - h / s["fruit_h"] * 0.5)
                    dried = dried or b.p > 0
                else:
                    b.p += h / s["fruit_h"] * warm
                    if b.p >= 1:
                        packs = max(1, round(self.rng.gauss(s["packs"], s["packs"] * 0.3)))
                        if self.co2 > LEGGY_CO2:
                            packs = max(1, round(packs * 0.66))
                        b.stage, b.p, b.packs = "ready", 0.0, packs
                        self.events.append({"type": "shroom_ready", "sp": b.sp})
            elif b.stage == "ready":
                b.p += h
                if b.p >= READY_ROT_H:                                  # left too long: the flush rots away
                    b.packs = 0
                    self._next_flush(b)
                elif b.p >= READY_SPORE_H and not b.spored:
                    b.packs, b.spored = b.packs // 2, True
            elif b.stage == "rest":
                b.p += h / REST_H
                if b.p >= 1:
                    b.stage, b.p = "fruit", 0.0
        if dried:
            self.events.append({"type": "shroom_dry"})
        self._mould(h)

    def _next_flush(self, b: Bag):
        b.flush += 1
        b.stage, b.p, b.packs, b.spored = ("spent" if b.flush >= SPECIES[b.sp]["flushes"] else "rest"), 0.0, 0, False

    def _mould(self, h: float):
        r = self.rng
        p = (MOULD_BASE + MOULD_DIRT * (100.0 - self.clean) / 100.0 + (MOULD_WET if self.rh > 97.0 else 0.0)) * h
        for i, b in enumerate(self.bags):
            if b.stage in ("spawn", "rest", "fruit") and r.random() < p:
                b.stage, b.p, b.packs = "mould", 0.0, 0
                self.events.append({"type": "shroom_mould"})
        for i, b in enumerate(self.bags):                               # green mould spreads along the rack
            if b.stage != "mould":
                continue
            for j in (i - 1, i + 1):
                if 0 <= j < len(self.bags) and self.bags[j].stage in ("spawn", "rest", "fruit") and r.random() < SPREAD_PER_H * h:
                    self.bags[j].stage, self.bags[j].p = "mould", 0.0

    # ------------------------------------------------------------------ what the farmer does
    def build(self):
        if self.built:
            raise ValueError(tr("the mushroom house is already built"))
        self.built = True

    def buy(self, sp: str, n: int):
        if sp not in SPECIES:
            raise ValueError(tr("no species {sp}", sp=repr(sp)))
        room = self.capacity() - len(self.bags)
        if n < 1 or n > room:
            raise ValueError(tr("room for {n} more baglogs", n=room))
        self.bags += [Bag(sp) for _ in range(n)]

    def mist(self):
        if self.boost >= MIST_MAX - 1:
            raise ValueError(tr("the air is already dripping"))
        self.boost = min(MIST_MAX, self.boost + MIST_RH)

    def air(self):
        self.co2 = 0.0

    def sweep(self):
        self.clean = 100.0

    def harvest(self) -> dict:
        """Pick every ready bag: packs per species."""
        got: dict[str, int] = {}
        for b in self.bags:
            if b.stage == "ready":
                if b.packs:
                    got[b.sp] = got.get(b.sp, 0) + b.packs
                self._next_flush(b)
        if not got:
            raise ValueError(tr("nothing ready to pick"))
        self.clean = max(0.0, self.clean - 2.0)
        self.picked += sum(got.values())
        return got

    def clear(self) -> dict:
        """Take out spent and mouldy bags: spent ones go on the compost."""
        spent = sum(b.stage == "spent" for b in self.bags)
        mould = sum(b.stage == "mould" for b in self.bags)
        if not spent and not mould:
            raise ValueError(tr("nothing to take out"))
        self.bags = [b for b in self.bags if b.stage not in ("spent", "mould")]
        self.compost += spent
        sacks, self.compost = divmod(self.compost, COMPOST_PER_SACK)
        return {"spent": spent, "mould": mould, "sacks": sacks}

    # ------------------------------------------------------------------ the page and the save
    def state(self) -> dict:
        count = {}
        for b in self.bags:
            count[b.stage] = count.get(b.stage, 0) + 1
        return {"built": self.built, "cap": self.capacity(), "upgrades": self.upgrades, "t": round(self.t, 1),
                "rh": round(self.rh, 1), "co2": round(self.co2), "clean": round(self.clean), "compost": self.compost,
                "count": count, "ready": sum(b.packs for b in self.bags if b.stage == "ready"),
                "bags": [[b.sp, b.stage, round(b.p, 2), b.flush] for b in self.bags]}

    def save(self) -> dict:
        return {"built": self.built, "upgrades": self.upgrades, "clean": self.clean, "boost": self.boost,
                "co2": self.co2, "compost": self.compost, "picked": self.picked,
                "bags": [{k: v for k, v in asdict(b).items()} for b in self.bags]}

    def load(self, d: dict):
        self.built = bool(d.get("built"))
        self.upgrades = [u for u in d.get("upgrades", []) if u in UPGRADES]
        self.clean, self.boost, self.co2 = float(d.get("clean", 100)), float(d.get("boost", 0)), float(d.get("co2", 0))
        self.compost, self.picked = int(d.get("compost", 0)), int(d.get("picked", 0))
        self.bags = [Bag(**b) for b in d.get("bags", []) if b.get("sp") in SPECIES][:self.capacity()]
