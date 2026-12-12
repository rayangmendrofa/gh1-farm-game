"""Which leaves of each sim table are text to translate (everything else, ids above all, is left alone).

One entry per table, keyed "module.NAME", the same id the module passes to localize():
    CHAPTERS = localize("story.CHAPTERS", CHAPTERS)        # right under the literal, in its own module

Path grammar (farmsim.i18n.parse):
    ""        the table itself is one string                        "story.INTRO_TOAST": [""]
    key       a dict key (or a list index written as digits)        "*.title"
    ?key      an optional key: skipped where it is missing          "*.?goal_if.*"
    *         every key of a dict, every item of a list or tuple    "*.scene.*#2"
    #n        position n of a tuple or list (glued to a segment)    "*#1"  (the 2nd item of each row)
    [word]    only rows whose first item == word (glued, before #n) "*.script.*[say]#3"
    .         steps one level down
A path must end on a string (None is skipped). tests/test_i18n.py walks every path against the real table and
fails a path that reaches no string; a path without '?' is walked strictly, so a missing key or a non-string leaf
fails too (a '?' path is walked leniently: check its fixed parts by hand). Nothing can tell an id from text when
both are strings: a path that lands on an id ("*#1" of a trigger row) passes, so read the table before adding one.

Never list: ids, moods, speaker ids, flags, product/crop/npc keys, panel names, PLC tags, cheat names, words or
descriptions ("progress.CHEATS" stays out on purpose). Speaker lines are (who, mood, text[, cond]): only #2.
Chunk assignment (which translator file an entry lands in) is in tools/i18n_extract.py, not here.
"""

SCHEMA = {
    # story.py (chunk S1): the notebook's pages. The example for P2: title, page, goal, the scene's text, the extra goals.
    "story.CHAPTERS": ["*.title", "*.page", "*.goal", "*.scene.*#2", "*.?goal_if.*", "*.?handover"],

    # ======================================================================== story, talk, cutscenes, faults
    # (wrap task: story.py, talk_*.py, cuts_*.py, faults.py; talkdata.py and cutscenes.py only merge these)
    # story.py: the opening, the end card (row 0 is text, the rest are (flag, text)), keepsakes, letters
    "story.INTRO": ["*#2"],
    "story.INTRO_OLD": ["*#2"],
    "story.INTRO_TOAST": [""],
    "story.CARD": ["0", "1#1", "2#1", "3#1", "4#1", "5#1"],
    "story.CHAINS": ["*.*.title", "*.*.ask", "*.*.scene.*#2", "*.*.?if.*.?ask", "*.*.?if.*.?scene.*#2"],
    "story.KEEPSAKES": ["*#0", "*#1"],
    "story.LETTERS": ["*#0", "*#1", "i1#2"],              # #2 is the sender's name: only "Ita, from Medan" has words
    "story.H1": [""],                                     # Halawa's weekly note: {n} {hh_mm} {kg} {bit}
    "story.H1_BITS": ["*"],
    "story.FLAG_LABEL": ["*"],
    "story.CHOICE_LABEL": ["*"],
    "story.FUNDS": ["*.title", "*.?where"],
    "story.NOTES": ["*#0"],                               # #1 is the trigger
    "story.CHOICES": ["*.options.*.label", "*.options.*.after.*#2", "*.?close.*#2",
                      "deposit.prompt#2", "ladunoe.prompt#2", "deposit.options.*.line#2", "ladunoe.options.*.line#2"],
    "story.BEATS": ["*.?title", "*.?lines.*#2"],
    "story.NENEK_VISITS": ["*.title", "*.scene.*#2"],
    "story.SECOND_NOTEBOOK": ["*.title", "*.page"],
    "story.STORY_FOLK": ["*#2", "*#4.*#2", "*#4.*#3"],     # (id, name, blurb, likes, ((hearts, id, title, text, reward), ...))
    "story.STORY_ACTIVITY": ["*#1"],
    "story.DECLINE": ["*"],
    # talk_*.py (dialogue.py has the shapes). Localized in each module, before talkdata merges them.
    **{f"{m}.POOLS": ["*.greet.*.*", "*.chat.*", "*.lines.*#1", "*.?love", "*.?like", "*.?dislike",
                      "*.?topics.*#0", "*.?topics.*#2.*", "*.?ask", "*.?thanks", "*.?act"]
       for m in ("talk_neighbours", "talk_elders", "talk_market", "talk_road", "talk_faith", "talk_outsiders")},
    **{f"{m}.KIDS": ["*.chat.*", "*.lines.*#1"] for m in ("talk_elders", "talk_market")},
    **{f"{m}.CHOICES": ["*.line", "*.opts.*#0", "*.opts.*#1", "*.opts.*#2.*#1"]
       for m in ("talk_neighbours", "talk_elders", "talk_market", "talk_road", "talk_faith", "talk_outsiders")},
    **{f"{m}.BANTER": ["*.lines.*#2"]
       for m in ("talk_neighbours", "talk_elders", "talk_market", "talk_road", "talk_faith", "talk_outsiders")},
    # cuts_*.py (cutscenes.py has the shapes): the title, the spoken lines, a title card's big line (#1 is a festival name)
    **{f"{m}.CUTS": ["*.title", "*.script.*[say]#3"]
       for m in ("cuts_example", "cuts_market_road", "cuts_neighbours_elders", "cuts_faith_outsiders")},
    "cuts_village.CUTS": ["*.title", "*.script.*[say]#3", "*.script.*[title]#2"],
    # faults.py (chunk F1): the troubleshooting trainer's cards
    "faults.FAULT_INFO": ["*.title", "*.symptoms", "*.checks", "*.cause", "*.fix"],
    # ======================================================================== end of story, talk, cutscenes, faults

    # ======================================================================== game layer (W1) and diagnose (F1)
    # (wrap task: progress, crops, machines, ranch, mushroom, decor, projects, endeavours, vehicles, dialogue, webdemo,
    # diagnose)
    # crops.py: the crop's name, its one-word label (9 cells) and its varieties' names
    "crops.CROPS": ["*.name", "*.short", "*.variants.*#0"],
    # machines.py: machine (area, title, desc, ...), the areas' headings, the hired hands (name, job, desc, ...): name is DNT
    "machines.MACHINES": ["*#1", "*#2"],
    "machines.AREAS": ["*"],
    "machines.STAFF": ["*#1", "*#2"],
    # vehicles.py: title, desc
    "vehicles.VEHICLES": ["*#0", "*#1"],
    # endeavours.py: (area, title, desc, ...)
    "endeavours.ENDEAVOURS": ["*#1", "*#2"],
    # projects.py: title, then each stage's title, line and the patron's thanks (#4 is (patron id, text))
    "projects.PROJECTS": ["*#0", "*#2.*#2", "*#2.*#3", "*#2.*#4#1"],
    # decor.py: the Farm book headings; each decoration's title and line
    "decor.PLACES": ["*"],
    "decor.DECOR": ["*#2", "*#4"],
    # ranch.py: pen titles, the pen's one-word stake label (9 cells), animal names
    "ranch.PENS": ["*#0"],
    "ranch.PEN_SHORT": ["*.short"],
    "ranch.ANIMALS": ["*.name"],
    # mushroom.py: species name and its local name; the kumbung's upgrades (title, desc, ...)
    "mushroom.SPECIES": ["*.name", "*.local"],
    "mushroom.UPGRADES": ["*#0", "*#1"],
    # progress.py: the farm's catalogues. Ids, slots, layers, parked set points and CHEATS stay out
    "progress.HOUSE_STAGES": ["*#0", "*#1"],
    "progress.ROADBLOCKS": ["*#2"],                       # (house, fault id, what the farmer says)
    "progress.UPGRADES": ["*#1", "*#2"],
    "progress.ITEMS": ["*#1", "*#2"],
    "progress.ITEM_SHORT": ["*.short"],                   # the item box's one-word label (9 cells)
    "progress.LOG_PRODUCT": ["*"],                        # a pen's produce in the machines' log ("Ita collected 4 egg")
    "progress.TOOLS": ["*#1", "*#2"],
    "progress.PARTS": ["*#1", "*#2"],
    "progress.PLOTS": ["*#2"],
    "progress.COSMETICS": ["*#2"],
    "progress.GIFT_ONLY": ["*"],
    "progress.FURNITURE": ["*#1"],
    "progress.HOME_LOOKS": ["*#1"],
    "progress.SEASONS": ["*#1"],
    "progress.FESTIVALS": ["*#2"],                        # #1 is the festival's name (DNT)
    # villagers: (id, name, who they are, likes, ((hearts, id, title, text, gift), ...)); names are DNT except the family
    "progress.NEIGHBOURS": ["*#2", "*#4.*#2", "*#4.*#3"],
    "progress.TOWNSFOLK": ["*#2", "*#4.*#2", "*#4.*#3", "3#1"],
    "progress.ACTIVITY": ["*#1"],
    "progress.ACHIEVEMENTS": ["*#1", "*#2"],
    # diagnose.py (chunk F1): the parts' names (tags inside stay), the ways to check, the failure modes' labels,
    # each fault's (cause, mechanism, symptom), Kak Yuni's first and second hints ({part} is a part's name)
    "diagnose.ASSEMBLIES": ["*#0"],
    "diagnose.METHODS": ["*"],
    "diagnose.MODES": ["*.*#1"],
    "diagnose.DIAG": ["*.why.*"],
    "diagnose.AREA_HINT": ["*"],
    "diagnose.HOW_HINT": ["*"],
    # ======================================================================== end of game layer and diagnose
}
