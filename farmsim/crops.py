"""Crop catalogue and growth layer for the browser demo (a game layer, not part of the tested plant model).

Each crop has a recipe (what the PLC should hold for it) and a comfort range (what it tolerates).
Growth integrates per simulated minute: light x the worst of temperature, root-zone EC/pH and water.
Crop clock: one simulated minute of full daylight in ideal conditions = one growing day.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from .i18n import localize, tr

GROW_DAYS_PER_MIN = 1.0      # shortcut: accelerated crop clock so a visitor sees a harvest; real crops take weeks

# crop: name, short (one word for tight labels, max 9 cells), colour, recipe (ec, ph, shot L, vent C, cool C, rh max %),
#       comfort (t_min, t_lo, t_hi, t_max, ec_lo, ec_hi), variants (name, days to harvest, kg/m2, heat tolerance C)
CROPS = {
    "tomato": dict(name="Tomato", short="Tomato", colour="#d8432f", recipe=(3.0, 5.8, 60, 26.0, 30.0, 85.0),
                   comfort=(10, 20, 28, 35, 2.4, 3.6),
                   variants=[("Cherry", 70, 3.0, 1.0), ("Beefsteak", 90, 4.5, 0.0)]),
    "chili": dict(name="Chili", short="Chili", colour="#b5201c", recipe=(2.4, 6.0, 45, 28.0, 32.0, 85.0),
                  comfort=(15, 22, 30, 37, 1.8, 3.0),
                  variants=[("Cayenne", 80, 1.5, 0.0), ("Bird's eye", 95, 1.2, 2.0)]),
    "lettuce": dict(name="Lettuce", short="Lettuce", colour="#7cc242", recipe=(1.4, 6.0, 25, 24.0, 27.0, 85.0),
                    comfort=(5, 18, 27, 34, 0.9, 2.0),         # grows in a house the pads and fans keep cool, not in an open one
                    variants=[("Butterhead", 35, 3.0, 0.0), ("Romaine", 45, 3.5, 1.0)]),
    "cucumber": dict(name="Cucumber", short="Cucumber", colour="#3f8f3a", recipe=(2.2, 5.8, 70, 27.0, 31.0, 88.0),
                     comfort=(12, 22, 30, 36, 1.6, 2.8),
                     variants=[("Mini", 45, 5.0, 0.0), ("English", 60, 7.0, 0.0)]),
    "melon": dict(name="Melon", short="Melon", colour="#e6b43c", recipe=(2.5, 6.0, 55, 29.0, 33.0, 80.0),
                  comfort=(15, 25, 32, 38, 1.8, 3.2),
                  variants=[("Rock melon", 75, 3.0, 0.0), ("Golden", 85, 3.5, 1.0)]),
    "kangkung": dict(name="Water spinach", short="Kangkung", colour="#4fb06a", recipe=(1.6, 6.2, 40, 30.0, 34.0, 90.0),
                     comfort=(18, 26, 34, 40, 1.0, 2.4),
                     variants=[("Kangkung", 25, 2.5, 0.0)]),
    "strawberry": dict(name="Strawberry", short="Strawberry", colour="#e0405e", recipe=(1.5, 5.8, 30, 22.0, 26.0, 80.0),
                       comfort=(5, 18, 27, 34, 1.0, 2.0),      # survives a cooled house, like lettuce
                       variants=[("Day-neutral", 60, 2.0, 0.0)]),
    "amaranth": dict(name="Amaranth", short="Amaranth", colour="#c43a6a", recipe=(1.8, 6.2, 35, 30.0, 34.0, 90.0),
                     comfort=(18, 25, 34, 40, 1.2, 2.6),
                     variants=[("Green bayam", 25, 2.2, 1.0), ("Red bayam", 28, 2.0, 1.0)]),
    "pakchoi": dict(name="Pak choi", short="Pak", colour="#8fd35a", recipe=(1.8, 6.2, 30, 26.0, 30.0, 85.0),
                    comfort=(10, 18, 29, 35, 1.2, 2.4),
                    variants=[("Green pak choi", 30, 3.0, 0.0), ("Baby pak choi", 22, 2.0, 1.0)]),
    "longbean": dict(name="Long bean", short="Long", colour="#5aa83a", recipe=(2.0, 6.2, 45, 29.0, 33.0, 85.0),
                     comfort=(16, 24, 33, 38, 1.4, 2.6),
                     variants=[("Yard-long", 55, 2.5, 1.0)]),
    "eggplant": dict(name="Eggplant", short="Eggplant", colour="#6a2a8a", recipe=(2.6, 6.0, 55, 28.0, 32.0, 85.0),
                     comfort=(16, 24, 32, 38, 2.0, 3.4),
                     variants=[("Long purple", 70, 4.0, 1.0), ("Round green", 75, 4.5, 0.0)]),
    "shallot": dict(name="Shallot", short="Shallot", colour="#b0506a", recipe=(2.0, 6.4, 35, 29.0, 33.0, 80.0),
                    comfort=(15, 24, 33, 38, 1.4, 2.8),
                    variants=[("Brebes", 60, 1.8, 1.0)]),
    "paprika": dict(name="Bell pepper", short="Bell", colour="#e0402e", recipe=(2.6, 6.0, 50, 25.0, 28.0, 85.0),
                    comfort=(12, 20, 29, 35, 2.0, 3.2),        # a cooled house is enough, even in a heatwave
                    variants=[("Red", 90, 4.0, 0.0), ("Yellow", 95, 3.8, 0.0)]),
    # long crops: weeks of care, a bigger harvest per day of growing
    "rice": dict(name="Rice", short="Rice", colour="#e8c35a", recipe=(1.6, 6.0, 60, 30.0, 34.0, 90.0),   # aerobic rice on drip lines
                 comfort=(20, 26, 35, 40, 1.0, 2.2),
                 variants=[("IR64", 110, 0.7, 1.0), ("Pandan wangi", 125, 0.65, 0.0)]),
    "corn": dict(name="Sweet corn", short="Sweet", colour="#f2d04a", recipe=(2.2, 6.2, 60, 30.0, 34.0, 80.0),
                 comfort=(15, 24, 33, 38, 1.6, 3.0),
                 variants=[("Sweet", 85, 1.2, 1.0)]),
    "ginger": dict(name="Ginger", short="Ginger", colour="#d8a860", recipe=(2.0, 6.2, 45, 28.0, 32.0, 85.0),
                   comfort=(18, 24, 32, 36, 1.4, 2.6),
                   variants=[("Jahe merah", 240, 3.0, 0.0)]),
    "cassava": dict(name="Cassava", short="Cassava", colour="#a8784a", recipe=(1.6, 6.2, 40, 31.0, 35.0, 80.0),
                    comfort=(18, 25, 35, 40, 1.0, 2.4),
                    variants=[("Singkong", 270, 4.0, 1.0)]),
    "sugarcane": dict(name="Sugarcane", short="Sugarcane", colour="#8a5a8a", recipe=(2.4, 6.4, 70, 31.0, 35.0, 80.0),
                      comfort=(18, 26, 36, 40, 1.6, 3.0),
                      variants=[("Tebu", 300, 8.0, 1.0)]),
    # the second wave: vines, roots and the island's own cash crops
    "okra": dict(name="Okra", short="Okra", colour="#6aa84a", recipe=(2.2, 6.2, 50, 29.0, 33.0, 85.0),
                 comfort=(18, 25, 34, 39, 1.6, 2.8),
                 variants=[("Green okra", 55, 2.0, 1.0), ("Red okra", 60, 1.8, 1.0)]),
    "bittergourd": dict(name="Bitter gourd", short="Bitter", colour="#4f9a3a", recipe=(2.2, 6.0, 55, 29.0, 33.0, 85.0),
                        comfort=(18, 24, 33, 38, 1.6, 2.8),
                        variants=[("Pare", 60, 2.5, 1.0)]),
    "pumpkin": dict(name="Pumpkin", short="Pumpkin", colour="#e8862c", recipe=(2.4, 6.2, 60, 29.0, 33.0, 80.0),
                    comfort=(15, 22, 32, 37, 1.8, 3.0),
                    variants=[("Labu kuning", 100, 4.0, 1.0)]),
    "watermelon": dict(name="Watermelon", short="Watermelon", colour="#3a8a3a", recipe=(2.4, 6.0, 70, 30.0, 34.0, 80.0),
                       comfort=(18, 25, 34, 40, 1.8, 3.0),
                       variants=[("Red flesh", 80, 5.0, 1.0), ("Yellow flesh", 85, 4.6, 1.0)]),
    "sweetpotato": dict(name="Sweet potato", short="Sweet", colour="#9a4a8a", recipe=(1.8, 6.0, 40, 30.0, 34.0, 85.0),
                        comfort=(18, 24, 34, 39, 1.2, 2.6),
                        variants=[("Ubi ungu", 120, 3.0, 1.0)]),
    "patchouli": dict(name="Patchouli", short="Patchouli", colour="#3e7a3a", recipe=(1.8, 6.2, 45, 28.0, 32.0, 90.0),
                      comfort=(18, 23, 32, 36, 1.2, 2.6),
                      variants=[("Nilam Aceh", 180, 0.9, 0.0)]),
    "pineapple": dict(name="Pineapple", short="Pineapple", colour="#e8b83a", recipe=(1.6, 5.6, 35, 31.0, 35.0, 80.0),
                      comfort=(18, 25, 35, 40, 1.0, 2.4),
                      variants=[("Nanas madu", 280, 5.0, 1.0)]),
    # update 2: the island's orchard and spice crops; the heirlooms come from the villagers' stories
    "lemongrass": dict(name="Lemongrass", short="Lemongrass", colour="#9ac85a", recipe=(1.6, 6.2, 35, 30.0, 34.0, 85.0),
                       comfort=(18, 24, 35, 40, 1.0, 2.4),
                       variants=[("Serai dapur", 90, 2.5, 1.0)]),
    "torchginger": dict(name="Torch ginger", short="Torch", colour="#e0406a", recipe=(1.8, 6.0, 45, 28.0, 32.0, 90.0),
                        comfort=(18, 23, 32, 36, 1.2, 2.6),
                        variants=[("Kecombrang", 140, 1.2, 0.0)]),
    "papaya": dict(name="Papaya", short="Papaya", colour="#f29a3a", recipe=(2.0, 6.2, 55, 30.0, 34.0, 85.0),
                   comfort=(18, 25, 35, 40, 1.4, 2.8),
                   variants=[("Calina", 180, 8.0, 1.0)]),
    "banana": dict(name="Banana", short="Banana", colour="#f2d04a", recipe=(2.2, 6.0, 65, 30.0, 34.0, 88.0),
                   comfort=(18, 25, 34, 39, 1.6, 2.8),
                   variants=[("Pisang barangan", 240, 6.0, 1.0)]),
    "dragonfruit": dict(name="Dragon fruit", short="Dragon", colour="#d8306a", recipe=(1.4, 6.2, 30, 31.0, 35.0, 80.0),
                        comfort=(18, 25, 36, 41, 0.8, 2.2),
                        variants=[("Buah naga merah", 150, 3.0, 1.0)]),
    "red_rice": dict(name="Red rice", short="Red", colour="#a8402a", recipe=(1.6, 6.0, 60, 30.0, 34.0, 90.0),
                     comfort=(20, 26, 35, 40, 1.0, 2.2),
                     variants=[("Padi merah Hulayo", 120, 0.6, 1.0)]),
    "coffee": dict(name="Coffee", short="Coffee", colour="#8a2a2a", recipe=(1.8, 5.8, 45, 27.0, 31.0, 85.0),
                   comfort=(15, 20, 29, 34, 1.2, 2.4),
                   variants=[("Robusta", 220, 0.8, 1.0)]),
    "cocoa": dict(name="Cocoa", short="Cocoa", colour="#c8742a", recipe=(1.8, 6.0, 50, 28.0, 32.0, 88.0),
                  comfort=(18, 23, 32, 36, 1.2, 2.6),
                  variants=[("Kakao lindak", 200, 0.9, 0.0)]),
    "vanilla": dict(name="Vanilla", short="Vanilla", colour="#5a7a2a", recipe=(1.4, 6.0, 35, 27.0, 31.0, 90.0),
                    comfort=(18, 22, 30, 34, 0.8, 2.0),
                    variants=[("Vanili", 300, 0.15, 0.0)]),
    "durian": dict(name="Durian", short="Durian", colour="#9aa83a", recipe=(2.2, 6.0, 70, 30.0, 34.0, 88.0),
                   comfort=(20, 25, 34, 38, 1.6, 2.8),
                   variants=[("Durian Hulayo", 360, 2.5, 0.0)]),
}
CROPS = localize("crops.CROPS", CROPS)
ZONE_M2 = 250.0
STAGES = ("seedling", "growing", "flowering", "ripe")
PEST_DAMAGE = 0.4            # health per simulated minute


def _ramp(x, lo0, lo1, hi1, hi0):
    """1 between lo1 and hi1, falling linearly to 0 at lo0 and hi0."""
    if x <= lo0 or x >= hi0:
        return 0.0
    if x < lo1:
        return (x - lo0) / (lo1 - lo0)
    if x > hi1:
        return (hi0 - x) / (hi0 - hi1)
    return 1.0


@dataclass
class Bed:
    crop: str | None = None
    variant: int = 0
    days: float = 0.0            # growing days accumulated
    health: float = 100.0
    stress: dict = field(default_factory=dict)
    last_ec: float | None = None  # EC of the last water this zone received
    last_ph: float | None = None
    pest: bool = False           # an outbreak eats health until it is sprayed

    @property
    def spec(self):
        return CROPS[self.crop] if self.crop else None

    @property
    def target_days(self) -> float:
        return self.spec["variants"][self.variant][1]

    @property
    def maturity(self) -> float:
        return min(100.0, 100.0 * self.days / self.target_days) if self.crop else 0.0

    @property
    def stage(self) -> str:
        if not self.crop:
            return "empty"
        if self.health <= 0:
            return "dead"
        m = self.maturity
        return STAGES[0 if m < 15 else 1 if m < 55 else 2 if m < 100 else 3]

    def plant(self, crop: str, variant: int = 0):
        if crop not in CROPS or not 0 <= variant < len(CROPS[crop]["variants"]):
            raise ValueError(tr("unknown crop {crop}/{variant}", crop=repr(crop), variant=variant))
        self.__init__(crop, variant)

    def harvest(self) -> float:
        """kg harvested (0 if not ripe); the bed is cleared."""
        kg = 0.0
        if self.stage == "ripe":
            kg = self.spec["variants"][self.variant][2] * ZONE_M2 * self.health / 100.0
        self.__init__()
        return kg

    def step_minute(self, t_in, rad_in, deficit_l, light_floor=0.0, growth=1.0):
        """Advance one simulated minute with the conditions the crop actually saw."""
        if not self.crop or self.health <= 0 or self.stage == "ripe":
            return
        if self.pest:
            self.health = max(0.0, self.health - PEST_DAMAGE)
        t_min, t_lo, t_hi, t_max, ec_lo, ec_hi = self.spec["comfort"]
        heat_tol = self.spec["variants"][self.variant][3]
        f_t = _ramp(t_in, t_min, t_lo, t_hi + heat_tol, t_max + heat_tol)
        f_ec = 1.0 if self.last_ec is None else _ramp(self.last_ec, ec_lo - 1.0, ec_lo, ec_hi, ec_hi + 1.0)
        f_ph = 1.0 if self.last_ph is None else _ramp(self.last_ph, 4.6, 5.4, 6.6, 7.4)
        f_w = _ramp(deficit_l, -1.0, 0.0, 60.0, 220.0)
        f_light = max(light_floor, min(1.0, rad_in / 300.0))
        worst = min(f_t, f_ec, f_ph, f_w)
        self.stress = {k: round(v, 2) for k, v in (("heat" if t_in > t_hi else "cold", f_t), ("ec", f_ec),
                                                     ("ph", f_ph), ("water", f_w)) if v < 0.8}
        self.days += GROW_DAYS_PER_MIN * f_light * worst * growth
        if worst < 0.3:
            self.health = max(0.0, self.health - 2.0 * (0.3 - worst) / 0.3)
        elif self.health < 100:
            self.health = min(100.0, self.health + 0.05)


def house_recipe(beds: list[Bed]) -> dict | None:
    """Set points for the whole house: the mean of the planted crops' recipes (one dosing line, one
    climate) and each zone's own shot size."""
    live = [b for b in beds if b.crop and b.health > 0]
    if not live:
        return None
    mean = lambda i: sum(b.spec["recipe"][i] for b in live) / len(live)  # noqa: E731
    vent = round(mean(3), 1)
    sp = {"SP_EC": round(mean(0), 2), "SP_PH": round(mean(1), 2), "SP_VENT_T": vent,
          "SP_COOL_T": max(round(mean(4), 1), vent + 1.0), "SP_RH_MAX": round(mean(5), 1)}
    for i, b in enumerate(beds):
        sp[f"SP_SHOT_Z{i + 1}"] = b.spec["recipe"][2] if b.crop else 10
    sp["SP_ZONE_EN"] = sum(1 << i for i, b in enumerate(beds) if b.crop and b.health > 0)
    return sp
