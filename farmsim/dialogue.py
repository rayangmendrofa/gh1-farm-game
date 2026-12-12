"""What the villagers say, and what they remember of you.

The page picks each line (weather, season, hour, festival, hearts, story, flags); the farm keeps what needs saving:
the replies you chose, the flags they set and the exchanges between neighbours you have overheard. Data plus the few
rules both sides share, so tests can check every line.

A condition ("when") is a tuple of clauses that must all hold:
  ("weather", "clear"|"cloudy"|"rain"|"storm")  ("heat",)  ("season", "dry"|"to_wet"|"wet"|"to_dry")  ("festival", id)
  ("night",) 19:00-05:00  ("morning",) 05:00-10:00  ("hearts", n) with the speaker  ("step", n) of their story done
  ("chapter", n) notebook chapters finished  ("flag", name)  ("noflag", name)  ("ended",) after the drive to the airport
The farm checks only the clauses it can know for sure when the reply arrives (hearts, step, chapter, flags, ended);
the page checks all of them before it offers anything.

POOLS[who]: greet (four tiers: 0, 2, 6 and 9 hearts), chat, lines ((when, text), ...), love/like/dislike (gift
reactions), topics {key: (label, mood, (lines...))}, ask/thanks (favours) and act (the outing). KIDS[face] the same,
smaller: chat and lines. DISLIKES[who]: a basket product they'd rather not get.
CHOICES[id]: who, when, mood, line, opts: ((label, farmer's line, ((mood, reply), ...), points, flag or None), ...)
BANTER[id]: who (a, b), where ("village" or a room id), when, lines: ((speaker, mood, text), ...)
CUTS (cutscenes.py): staged scenes the page acts out; the farm remembers which you have seen (talk["seen"]).
"""

MOODS = ("happy", "laugh", "thinking", "proud", "nervous", "sad", "crying", "shocked", "starstruck", "confused",
         "determined", "sleepy")                                    # the portraits' faces (portraits.js)
MOOD_ALIAS = {"surprised": "shocked", "worried": "nervous", "shy": "nervous", "angry": "determined"}   # writers' words
CLAUSES = {"weather": 1, "heat": 0, "season": 1, "festival": 1, "night": 0, "morning": 0, "hearts": 1, "step": 1,
           "chapter": 1, "flag": 1, "noflag": 1, "ended": 0}
SURE = ("hearts", "step", "chapter", "flag", "noflag", "ended")   # what the farm itself checks
TIERS = (0, 2, 6, 9)                                                # greeting tiers by hearts
MAX_FLAGS, MAX_DONE, MAX_SEEN = 200, 400, 300                       # save caps

from .i18n import tr  # noqa: E402
from .talkdata import BANTER, CHOICES, DISLIKES, KIDS, POOLS  # noqa: E402  the words themselves
from .cutscenes import CUTS  # noqa: E402  and the little plays
from .cutscenes import flags as cut_flags  # noqa: E402


def flags_known() -> set:
    """Every flag a reply, a cutscene or a story event can set: the only ones a save may carry."""
    from . import story                                             # late: story.py may lean on this module
    return {o[4] for c in CHOICES.values() for o in c["opts"] if o[4]} | cut_flags() | set(getattr(story, "STORY_FLAGS", ()))


def holds(when, ctx) -> bool:
    """ctx(kind, arg) answers one clause; None means 'can't tell here', which counts as holding."""
    for cl in when or ():
        ok = ctx(cl[0], cl[1] if len(cl) > 1 else None)
        if ok is False:
            return False
    return True


class Talk:
    """Mixed into progress.Farm: the memory of conversations, and the two commands that add to it."""

    def _talk_init(self):
        self.talk = {"flags": [], "done": [], "heard": [], "seen": []}

    def _talk_ctx(self, who):
        def ctx(kind, arg):
            if kind not in SURE:
                return None
            if kind == "hearts":
                return self.hearts(who) >= arg
            if kind == "step":
                return self.chains.get(who, 0) >= arg
            if kind == "chapter":
                return self.chapter >= arg
            if kind == "flag":
                return arg in self.talk["flags"]
            if kind == "noflag":
                return arg not in self.talk["flags"]
            return bool(self.ended)
        return ctx

    def talk_cmd(self, action: str, node: str, pick=None):
        if action == "choose":                           # you answered them: their reaction, a little friendship, maybe a flag
            c = CHOICES.get(node)
            if not c:
                raise ValueError(tr("no conversation {node}", node=repr(node)))
            if node in self.talk["done"]:
                raise ValueError(tr("you've had that conversation"))
            if c["who"] in self.away():                  # gone home: no chat, so no hearts either (as neighbour talk)
                raise ValueError(tr("they are away"))
            if not holds(c["when"], self._talk_ctx(c["who"])):
                raise ValueError(tr("not now"))
            if not isinstance(pick, int) or not 0 <= pick < len(c["opts"]):
                raise ValueError(tr("pick one of the replies"))
            _label, _say, _reply, pts, flag = c["opts"][pick]
            self.talk["done"].append(node)
            if flag and flag not in self.talk["flags"]:
                self.talk["flags"].append(flag)
            if pts > 0:
                self._befriend(c["who"], pts)
            elif pts < 0:
                self.friends[c["who"]] = max(0, self.friends[c["who"]] + pts)
            return {"pts": pts, "flag": flag}
        if action == "heard":                            # you walked past two neighbours talking
            b = BANTER.get(node)
            if not b:
                raise ValueError(tr("no exchange {node}", node=repr(node)))
            if node not in self.talk["heard"]:
                self.talk["heard"].append(node)
            return {"heard": node}
        if action == "cut":                              # a cutscene played: once only, its friendship and its flag
            c = CUTS.get(node)
            if not c or c["trigger"].startswith("story:"):
                raise ValueError(tr("no cutscene {node}", node=repr(node)))
            if node in self.talk["seen"]:
                raise ValueError(tr("you've seen that"))
            if set(c["who"]) & self.away():               # someone in it has gone home: it can't play
                raise ValueError(tr("not now: someone in it is away"))
            if not holds(c["when"], self._talk_ctx(c["who"][0])):
                raise ValueError(tr("not now"))
            self.talk["seen"].append(node)
            if c["flag"] and c["flag"] not in self.talk["flags"]:
                self.talk["flags"].append(c["flag"])
            for who, pts in c["pts"].items():
                if pts > 0:
                    self._befriend(who, pts)
            return {"seen": node, "flag": c["flag"], "pts": c["pts"]}
        raise ValueError(tr("unknown talk action {action}", action=repr(action)))

    def _talk_save(self) -> dict:
        return {k: list(v) for k, v in self.talk.items()}

    def _talk_load(self, d):
        if not isinstance(d, dict):
            return
        known = flags_known()
        pick = lambda k, ok, cap: [x for x in dict.fromkeys(x for x in (d.get(k) if isinstance(d.get(k), list) else [])
                                                            if isinstance(x, str)) if ok(x)][:cap]
        self.talk = {"flags": pick("flags", lambda x: x in known, MAX_FLAGS),
                     "done": pick("done", lambda x: x in CHOICES, MAX_DONE),
                     "heard": pick("heard", lambda x: x in BANTER, MAX_DONE),
                     "seen": pick("seen", lambda x: x in CUTS, MAX_SEEN)}

    def flag(self, name: str):
        """Story events may set a flag too."""
        if name not in self.talk["flags"]:
            self.talk["flags"].append(name)


def meta() -> dict:
    return {"pools": POOLS, "kids": KIDS, "dislikes": DISLIKES, "choices": CHOICES, "banter": BANTER, "tiers": TIERS, "cuts": CUTS}

