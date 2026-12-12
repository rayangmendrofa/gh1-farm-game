"""Staged cutscenes: short plays acted out by the villagers' own sprites over the village, the farm or a room.

The page plays them (site/stage.js); the farm only remembers which ones you have seen, gives their friendship points
and sets their flag. Writers' modules (cuts_<group>.py) each define CUTS; this one merges them and refuses a repeated id.

CUTS[id] = {
  "who": (id, ...)        the cast. The first one is the cut's owner: ("hearts", n) counts their hearts, and a
                          "talk:<who>" trigger names them. "me" is the farmer and is never listed here.
  "where": place          "village", "farm", or "in:<room>" (a room of interiors.js, or "in:home", the farmhouse)
  "cam": (x, y)           where the camera starts: the centre of the 320 x 180 view, in that place's pixels
  "trigger": when it may start by itself
      "talk:<who>"        you walk up to them and talk (played instead of their usual line)
      "enter:village" | "enter:farm" | "enter:home"   a moment after you arrive there
      "morning"           once a morning, 06:00-09:00, wherever you are
      "festival"          on a festival day, in the village or on the farm (put ("festival", id) in "when")
      "story:<who>:<k>" | "story:ch:<k>"   a hand staging of that story scene (played by the story, never by itself)
  "when": (clause, ...)   as dialogue.py; all must hold
  "pts": {who: n}         friendship points when it plays, 0-3 each
  "flag": name | None     set when it is seen, so lines and later cuts can react
  "title": text           a short name (40 characters at most)
  "script": (step, ...)   see STEPS
}

STEPS (name: arguments). x, y are in the place's pixels; the feet of an actor, the foot of a prop.
  ["cam", x, y, ms]          pan the camera to centre on x, y over ms (0: cut there). Does not wait.
  ["at", who, x, y, dir]     put someone on stage, facing dir: "up", "down", "left", "right"
  ["walk", who, x, y, ms]    walk there in ms. Does not wait: follow with ["wait", 0] to let everyone arrive
  ["face", who, dir]         turn
  ["emote", who, kind]       a bubble over their head for a moment: see EMOTES
  ["say", who, mood, text]   a line in the speech box with their portrait; waits for the player's tap
  ["wait", ms]               a pause; ["wait", 0] waits until every walk and camera move has finished
  ["sfx", name]              a sound: see SFX
  ["fade", "out" | "in"]     to black and back (half a second)
  ["prop", id, x, y]         put a prop down (or move it): id is a kind from PROPS, or "kind:tag" for a second one
  ["unprop", id]             take it away
  ["hold", who, kind]        something in their hand (an umbrella over their head); "" for empty hands
  ["leave", who]             off stage (walk them out of view first)
  ["light", kind]            "day", "dusk", "night", "rain" or "storm"
  ["shake", ms]              the camera shakes
  ["title", kick, big]       a title card over the scene (the story moments' look), for a couple of seconds
"""
import importlib
import re

from . import cuts_example

GROUPS = [cuts_example]
for _name in ("cuts_neighbours_elders", "cuts_market_road", "cuts_faith_outsiders", "cuts_village"):   # the writers' groups, as they arrive
    try:
        GROUPS.append(importlib.import_module(f".{_name}", __package__))
    except ModuleNotFoundError as e:
        if e.name != f"{__package__}.{_name}":
            raise

STEPS = {"cam": ("x", "y", "ms"), "at": ("who", "x", "y", "dir"), "walk": ("who", "x", "y", "ms"), "face": ("who", "dir"),
         "emote": ("who", "kind"), "say": ("who", "mood", "text"), "wait": ("ms",), "sfx": ("name",), "fade": ("dir",),
         "prop": ("id", "x", "y"), "unprop": ("id",), "hold": ("who", "kind"), "leave": ("who",), "light": ("kind",),
         "shake": ("ms",), "title": ("kick", "big")}
DIRS = ("up", "down", "left", "right")
EMOTES = ("heart", "heart_break", "music", "sweat", "anger", "question", "exclaim", "idea", "zzz", "tear", "sparkle", "dots")
PROPS = ("lantern", "kite", "basket", "stone", "cup", "letter", "fish", "guitar", "chair", "table", "umbrella", "mat",
         "seedling", "pouch", "bucket")
LIGHTS = ("day", "dusk", "night", "rain", "storm")
SFX = ("click", "coin", "harvest", "plant", "honk", "collect", "build", "fanfare", "alarm", "thunder", "buzz",   # the game's
       "chime", "bell", "gong", "kentongan", "knock", "door", "splash", "pop", "whoosh", "strum", "step", "heart")  # stage.js
FACES = ("ina_yasokhi", "rozi", "lina", "dodo_kid", "ita", "aminah")      # family and kids with a sprite and a portrait
FARMER_MOODS = ("wave_hat", "wipe_sweat")                                 # two more faces only the farmer has
TRIGGERS = re.compile(r"^(talk:[a-z_]+|enter:(village|farm|home)|morning|festival|story:([a-z_]+|ch):\d)$")
VIEW = (320, 180)                                                         # the stage, in game pixels
MAX_SAYS, MAX_STEPS = 16, 120

# the places a cut can be set, and how big they are (pixels): the farm and village maps, and every room (16 px tiles,
# under a 44 px back wall). "in:home" grows with the house: scripts keep to the smallest one.
ROOMS = {"elder": (16, 8), "cottage": (12, 7), "dodo": (10, 6), "ranch": (12, 7), "sari": (10, 6), "hut": (8, 5),
         "jeremy": (12, 7), "toko": (12, 6), "bengkel": (12, 6), "market": (16, 8), "barn": (14, 7), "shop": (8, 5),
         "jgreen": (14, 7), "lumbung": (8, 6), "church": (14, 9), "school": (14, 8), "warung": (10, 6), "mosque": (14, 8),
         "clinic": (12, 6), "home": (10, 6)}
PLACES = {"village": (1600, 1120), "farm": (1056, 720), **{f"in:{k}": (w * 16, 44 + h * 16) for k, (w, h) in ROOMS.items()}}

# named spots for writers (see the contract): where people stand, in each place's pixels
MARKS = {
    "village": {
        "lowato": (1118, 680), "stone_seat": (974, 672), "square": (1050, 676), "elder_door": (1042, 642),
        "terminal_bay": (1203, 726), "bus_stop": (1200, 752), "market_front": (994, 812), "toko_door": (1119, 804),
        "bengkel_door": (898, 804), "warung_front": (1321, 768), "church_steps": (1068, 476), "school_door": (876, 452),
        "pitch": (896, 501), "mosque_step": (512, 624), "clinic_door": (1526, 914), "park_fountain": (1356, 960),
        "park_bench": (1353, 912), "tugu": (1400, 914), "jetty_end": (276, 732), "jetty_foot": (352, 732), "quay": (410, 722),
        "fish_stall": (418, 778), "dodo_door": (446, 674), "lighthouse": (213, 324), "gazebo": (249, 346),
        "cottage_door": (637, 478), "river_bridge": (806, 708), "hut_door": (494, 404), "hives": (580, 316),
        "sari_gate": (1216, 476), "rice_barn": (1163, 470), "paddy_edge": (1306, 300), "jeremi_door": (492, 930),
        "farm_shop": (619, 888), "jgreen_door": (404, 932), "ranch_door": (1108, 890), "pasture_gate": (1064, 982),
        "fanuwo_stop": (1278, 274), "farm_road": (1540, 834), "talewu_stop": (440, 714),
    },
    "farm": {"door": (572, 334), "step": (572, 348), "yard": (520, 380), "truck_bay": (420, 424), "gate": (572, 470),
             "road_west": (380, 476), "road_east": (760, 476), "gh1_front": (870, 452), "west_field": (184, 360),
             "south_field": (528, 592)},
}
for _k, (_w, _h) in ROOMS.items():                                      # every room: the door, the middle, by the back wall
    MARKS[f"in:{_k}"] = {"door": (_w * 8, 44 + _h * 16 - 6), "middle": (_w * 8, 44 + _h * 8), "back": (_w * 8, 54)}


def _merge() -> dict:
    out: dict = {}
    for g in GROUPS:
        clash = set(out) & set(g.CUTS)
        assert not clash, f"CUTS: {g.__name__} repeats {sorted(clash)}"
        out.update(g.CUTS)
    return out


CUTS = _merge()


def flags() -> set:
    """The flags cutscenes set."""
    return {c["flag"] for c in CUTS.values() if c.get("flag")}


def staged_story() -> dict:
    """Hand stagings of story scenes: {"<who>:<k>" or "ch:<k>": cut id}."""
    return {c["trigger"][6:]: k for k, c in CUTS.items() if c["trigger"].startswith("story:")}


def seconds(c) -> float:
    """A rough running time: the pauses, the moves, and about 3 s of reading per line."""
    t = 0.0
    for s in c["script"]:
        if s[0] == "say":
            t += 1.5 + len(s[3]) / 25
        elif s[0] == "wait":
            t += s[1] / 1000 or 1.0
        elif s[0] in ("fade",):
            t += 0.5
        elif s[0] == "title":
            t += 2.4
    return round(t, 1)


def problems(only=None) -> list:
    """Everything wrong with the cuts (or just the ones named): [] when they are all good."""
    from .dialogue import CLAUSES, MOODS, flags_known
    from .progress import NB
    known = flags_known()                                               # replies, cutscenes and story events
    cast_ok = set(NB) | set(FACES)
    out, owner = [], {}
    for cid, c in CUTS.items():                                         # who sets each flag (one cut each)
        if isinstance(c, dict) and c.get("flag"):
            owner.setdefault(c["flag"], []).append(cid)
    for cid, c in CUTS.items():
        if only and cid not in only:
            continue
        bad = lambda msg: out.append(f"{cid}: {msg}")
        if not re.fullmatch(r"[a-z0-9_]+", cid):
            bad("ids are lower case, digits and _")
        keys = {"who", "where", "cam", "trigger", "when", "pts", "flag", "title", "script"}
        if set(c) != keys:
            bad(f"keys must be exactly {sorted(keys)} (missing {sorted(keys - set(c))}, extra {sorted(set(c) - keys)})")
            continue
        who = tuple(c["who"])
        if not who or not set(who) <= cast_ok:
            bad(f"cast {who} must be villager ids or {FACES}")
        if who and who[0] not in NB:
            bad("the first of the cast must be a villager (their hearts count)")
        if c["where"] not in PLACES:
            bad(f"where {c['where']!r} is not one of {sorted(PLACES)}")
            continue
        W, H = PLACES[c["where"]]
        inside = lambda x, y: isinstance(x, (int, float)) and isinstance(y, (int, float)) and 0 <= x <= W and 0 <= y <= H
        if not (isinstance(c["cam"], (tuple, list)) and len(c["cam"]) == 2 and inside(*c["cam"])):
            bad(f"cam {c['cam']} must be (x, y) inside {W} x {H}")
        trig = c["trigger"]
        if not isinstance(trig, str) or not TRIGGERS.match(trig):
            bad(f"trigger {trig!r}")
        elif trig.startswith("talk:") and trig[5:] not in who[:1]:
            bad("a talk trigger names the first of the cast")
        elif trig == "festival" and not any(cl[0] == "festival" for cl in c["when"]):
            bad("a festival cut needs a ('festival', id) clause")
        for cl in c["when"]:
            if not (isinstance(cl, tuple) and cl and cl[0] in CLAUSES and len(cl) == 1 + CLAUSES[cl[0]]):
                bad(f"clause {cl!r}")
            elif cl[0] in ("flag", "noflag") and cl[1] not in known | flags():
                bad(f"no reply or story event sets the flag {cl[1]!r}")
            elif cl[0] == "festival" and cl[1] not in ("harvest", "kites", "planting", "fair", "lantern"):
                bad(f"festival {cl[1]!r}")
        if not isinstance(c["pts"], dict) or any(w not in NB or not isinstance(n, int) or not 0 <= n <= 3 for w, n in c["pts"].items()):
            bad("pts: {villager: 0-3}")
        f = c["flag"]
        if f is not None:
            if not (isinstance(f, str) and re.fullmatch(r"[a-z0-9_]+", f)):
                bad(f"flag {f!r}")
            elif len(owner.get(f, ())) > 1:
                bad(f"flag {f!r} is already set by {[k for k in owner[f] if k != cid]}")
        if not (isinstance(c["title"], str) and 3 <= len(c["title"]) <= 40):
            bad("title: 3-40 characters")
        script = c["script"]
        if not isinstance(script, tuple) or not 4 <= len(script) <= MAX_STEPS:
            bad(f"script: a tuple of 4-{MAX_STEPS} steps")
            continue
        on, says = set(), 0
        for i, s in enumerate(script):
            at = f"step {i} {s!r}"
            if not (isinstance(s, tuple) and s and s[0] in STEPS):
                bad(f"{at}: unknown step")
                continue
            k, a = s[0], s[1:]
            if len(a) != len(STEPS[k]):
                bad(f"{at}: {k} takes {STEPS[k]}")
                continue
            arg = dict(zip(STEPS[k], a))
            if "who" in arg:
                w = arg["who"]
                if w != "me" and w not in who:
                    bad(f"{at}: {w!r} is not in the cast")
                elif k == "at":
                    on.add(w)
                elif k != "say" and w not in on:                 # a voice may come from off stage
                    bad(f"{at}: put {w!r} on stage with 'at' first")
                if k == "leave":
                    on.discard(w)
            if "x" in arg and not inside(arg["x"], arg["y"]):
                bad(f"{at}: ({arg['x']}, {arg['y']}) is outside {c['where']} ({W} x {H})")
            if "ms" in arg and not (isinstance(arg["ms"], int) and 0 <= arg["ms"] <= 8000):
                bad(f"{at}: ms is a whole number 0-8000")
            if "dir" in arg and arg["dir"] not in (DIRS if k != "fade" else ("out", "in")):
                bad(f"{at}: direction {arg['dir']!r}")
            if k == "emote" and arg["kind"] not in EMOTES:
                bad(f"{at}: emote {arg['kind']!r}")
            if k == "hold" and arg["kind"] not in PROPS + ("",):
                bad(f"{at}: prop {arg['kind']!r}")
            if k in ("prop", "unprop") and not (isinstance(arg["id"], str) and arg["id"].split(":")[0] in PROPS):
                bad(f"{at}: prop {arg['id']!r}")
            if k == "light" and arg["kind"] not in LIGHTS:
                bad(f"{at}: light {arg['kind']!r}")
            if k == "sfx" and arg["name"] not in SFX:
                bad(f"{at}: sound {arg['name']!r}")
            if k == "title" and not all(isinstance(t, str) and 1 <= len(t) <= 40 for t in a):
                bad(f"{at}: title words, 1-40 characters each")
            if k == "say":
                says += 1
                ok_moods = MOODS + (FARMER_MOODS if arg["who"] == "me" else ())
                if arg["mood"] not in ok_moods:
                    bad(f"{at}: mood {arg['mood']!r}")
                t = arg["text"]
                if not (isinstance(t, str) and 10 <= len(t) <= 200):
                    bad(f"{at}: a line is 10-200 characters")
                elif re.search(r"\bNias\b|Li Niha|Ono Niha|Tanö Niha|[‘’“”]", t):
                    bad(f"{at}: banned word or curly quote")
        if not 1 <= says <= MAX_SAYS:
            bad(f"{says} lines: 1-{MAX_SAYS}")
    return out


if __name__ == "__main__":                                              # py -m farmsim.cutscenes [id ...]
    import sys
    ids = sys.argv[1:]
    for p in problems(ids or None):
        print(p)
    for cid, c in CUTS.items():
        if not ids or cid in ids:
            print(f"{cid:34} {c['trigger']:18} {sum(s[0] == 'say' for s in c['script']):2} lines  ~{seconds(c):5.1f} s  {c['title']}")
