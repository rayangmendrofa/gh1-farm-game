"""Three cutscenes that set the bar for the writers: a heart event, two neighbours, a festival.

See cutscenes.py for the format. Staging first: a turned back, a pause, a shared umbrella say as much as a line.
"""
from .i18n import localize

CUTS = {
    # ---------------------------------------------------------------- a heart event: Pak Darto at 4 hearts
    "darto_h4": {
        "who": ("darto",), "where": "village", "cam": (560, 322),
        "trigger": "talk:darto", "when": (("hearts", 4), ("step", 1)), "pts": {"darto": 2}, "flag": "darto_fourth_box",
        "title": "The fourth box",
        "script": (
            ("at", "darto", 566, 318, "up"),                     # his back to you, at the hives
            ("at", "me", 496, 372, "right"),
            ("walk", "me", 540, 338, 1800), ("wait", 0), ("face", "me", "up"),
            ("wait", 600), ("sfx", "buzz"), ("emote", "me", "sweat"),
            ("say", "darto", "thinking", "Shh. Don't move. They're deciding whether you're a person or a fence post."),
            ("say", "me", "nervous", "And if I'm a fence post?"),
            ("say", "darto", "laugh", "Then they ignore you. Fence posts have very peaceful lives."),
            ("wait", 800), ("face", "darto", "left"),
            ("say", "darto", "happy", "Three of these boxes came up this hill on your grandfather's motorbike. I'd been back from Sabah a week, sand in my pockets."),
            ("say", "darto", "sad", "He never asked for a jar. Not one. I tried to pay him once and he looked at me like I'd insulted his mango tree."),
            ("walk", "darto", 599, 318, 1500), ("wait", 0), ("face", "darto", "up"),
            ("wait", 1600),                                      # the last box, and a long look at it
            ("say", "me", "thinking", "That last box. There's nobody in it."),
            ("face", "darto", "left"),
            ("say", "darto", "proud", "Built it myself, from Pak Jeremi's teak off-cuts. It's for the next one who comes home with sand in his pockets."),
            ("say", "darto", "thinking", "You can't pay back a man like that. You pass it along. So the box waits here, empty, until somebody needs it."),
            ("prop", "stone", 522, 352),
            ("say", "darto", "happy", "Bring me that stone for the lid. The wind up here takes lids to Sumatra."),
            ("walk", "me", 526, 354, 700), ("wait", 0), ("unprop", "stone"), ("hold", "me", "stone"), ("sfx", "collect"),
            ("walk", "me", 586, 320, 1300), ("wait", 0), ("face", "me", "right"),
            ("hold", "me", ""), ("prop", "stone", 599, 300), ("sfx", "pop"),
            ("wait", 700), ("sfx", "buzz"), ("emote", "me", "exclaim"),
            ("say", "darto", "laugh", "Look at that. A scout, on your hat. Steady. They only sting people in a hurry, and you're not in a hurry. Are you?"),
            ("say", "me", "shocked", "Why is it on my hat?!"),
            ("say", "darto", "happy", "Deciding. ...There. Not a fence post. A neighbour. Go home slowly, neighbour."),
            ("emote", "darto", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- two neighbours: one umbrella at the church steps
    "pair_lase_zalukhu_umbrella": {
        "who": ("lase", "zalukhu"), "where": "village", "cam": (1078, 486),
        "trigger": "enter:village", "when": (("weather", "rain"), ("hearts", 3)), "pts": {"lase": 1, "zalukhu": 1},
        "flag": "lase_zalukhu_umbrella", "title": "One umbrella",
        "script": (
            ("light", "rain"),
            ("at", "lase", 1062, 482, "up"),                     # in the rain, looking up at his roof
            ("prop", "bucket", 1088, 478),
            ("wait", 1400),
            ("say", "lase", "thinking", "Three things about this roof. One: it leaks. Two: it leaks. Three, briefly..."),
            ("at", "zalukhu", 1118, 590, "up"), ("hold", "zalukhu", "umbrella"),
            ("walk", "zalukhu", 1094, 506, 2200), ("wait", 0),
            ("walk", "zalukhu", 1076, 484, 900), ("wait", 0), ("face", "zalukhu", "up"),
            ("wait", 900),                                       # two men looking up at a roof
            ("say", "zalukhu", "happy", "Three: you are counting the rain, Pendeta, when you could be standing out of it."),
            ("face", "lase", "right"),
            ("say", "lase", "laugh", "Pak Imam! You walked up from the harbour in this?"),
            ("face", "zalukhu", "left"),
            ("say", "zalukhu", "thinking", "Bu Rahmah said the church roof sings louder than your choir when it rains. Go and look, she said. So I am looking."),
            ("hold", "zalukhu", ""), ("prop", "umbrella", 1069, 483),   # without a word, the umbrella covers both
            ("wait", 1500), ("emote", "lase", "heart"),
            ("at", "me", 1150, 590, "up"), ("walk", "me", 1096, 488, 2400), ("wait", 0), ("face", "me", "left"),
            ("say", "me", "happy", "I saw one umbrella and two people from the road. Can I help?"),
            ("say", "lase", "proud", "You can hold the bucket. It's a ministry. I've held it for sixteen wet seasons."),
            ("unprop", "bucket"), ("hold", "me", "bucket"), ("sfx", "splash"),
            ("say", "zalukhu", "laugh", "The mosque ladder is free on Thursday, after catur. If you lose gracefully, I'll even hold it for you."),
            ("say", "lase", "determined", "I never lose gracefully. I lose with dignity. It's a different thing entirely."),
            ("wait", 900),
            ("say", "zalukhu", "sad", "Your grandfather held that ladder for both of us: our dome in the dry season, your roof in the wet. He said a roof doesn't ask who is under it."),
            ("say", "lase", "happy", "Then he stayed for coffee and told us we were both wrong about something. Usually football."),
            ("wait", 700),
            ("say", "me", "laugh", "Thursday, then. I'll bring the coffee, and you can both be wrong."),
            ("emote", "zalukhu", "music"), ("emote", "lase", "music"), ("sfx", "chime"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- a festival: the Olayo ring at Hari Sowaya
    "fest_harvest": {
        "who": ("mawar", "jeremy", "hendra", "sari"), "where": "village", "cam": (994, 810),
        "trigger": "festival", "when": (("festival", "harvest"), ("hearts", 2)), "pts": {"mawar": 2, "jeremy": 1, "hendra": 1},
        "flag": "sowaya_verse", "title": "The Sowaya verse",
        "script": (
            ("light", "day"),
            # a ring of five in front of Pasar Molaö, the biggest basket in the middle; one gap, for you
            ("at", "jeremy", 969, 828, "right"), ("at", "mawar", 979, 814, "down"), ("at", "hendra", 1009, 814, "down"),
            ("at", "sari", 1019, 828, "left"), ("prop", "basket", 994, 826),
            ("at", "me", 1064, 866, "left"), ("walk", "me", 994, 838, 1800), ("wait", 0), ("face", "me", "up"),
            ("say", "mawar", "proud", "Hari Sowaya! Biggest basket gets a verse, smallest basket gets two. Ring up, ring up, the Mendrofa farm is late!"),
            ("say", "mawar", "laugh", "Koh Hendra counts his change twice and his sugar three times / he'd charge the moon rent if it parked by his signs!"),
            # the ring answers: Olayo! and one step round
            ("emote", "sari", "music"), ("emote", "jeremy", "music"), ("emote", "me", "music"), ("sfx", "strum"),
            ("walk", "me", 969, 828, 600), ("walk", "jeremy", 979, 814, 600), ("walk", "mawar", 1009, 814, 600),
            ("walk", "hendra", 1019, 828, 600), ("walk", "sari", 994, 838, 600), ("wait", 0),
            ("face", "me", "right"), ("face", "jeremy", "down"), ("face", "mawar", "down"), ("face", "hendra", "left"), ("face", "sari", "up"),
            ("say", "hendra", "determined", "Slander. The moon has never once parked. ...Olayo."),
            ("say", "jeremy", "starstruck", "My turn! Ahem. Good aaafternoon, Pasar Molaö, you're on the Sowaya frequency, and this verse goes out to..."),
            ("wait", 1700), ("emote", "mawar", "dots"), ("emote", "hendra", "dots"), ("wait", 900),
            ("say", "mawar", "confused", "Two lines, Pak Jeremi. Two. You've spent one on the weather and one on yourself."),
            ("say", "hendra", "laugh", "Rounding is theft. That verse was ninety-nine lines."),
            ("say", "jeremy", "sad", "The gaps are the best part of radio. Nobody here appreciates a gap."),
            ("face", "mawar", "left"),
            ("say", "mawar", "happy", "Then you, farmer. Two lines, true ones, about somebody in this ring. We're all listening. Especially me."),
            ("wait", 1000),
            ("say", "me", "nervous", "Ina Mawar sells greens like she's reading the news / and all of Molaö buys them, since nobody dares refuse!"),
            ("emote", "sari", "music"), ("emote", "jeremy", "music"), ("emote", "hendra", "music"), ("emote", "mawar", "sparkle"),
            ("sfx", "fanfare"),
            ("walk", "me", 979, 814, 600), ("walk", "jeremy", 1009, 814, 600), ("walk", "mawar", 1019, 828, 600),
            ("walk", "hendra", 994, 838, 600), ("walk", "sari", 969, 828, 600), ("wait", 0),
            ("face", "me", "down"), ("face", "jeremy", "down"), ("face", "mawar", "left"), ("face", "hendra", "up"), ("face", "sari", "right"),
            ("say", "jeremy", "starstruck", "OLAYO! Now that is a broadcast."),
            ("say", "mawar", "laugh", "True, short, and about me. Perfect. Your grandfather took three Sowayas to make one that good."),
            ("walk", "mawar", 1000, 826, 700), ("wait", 0), ("unprop", "basket"), ("hold", "mawar", "basket"),
            ("walk", "mawar", 990, 818, 600), ("wait", 0), ("face", "mawar", "left"), ("face", "me", "right"),
            ("hold", "mawar", ""), ("hold", "me", "basket"), ("sfx", "collect"),
            ("say", "mawar", "proud", "Smallest basket gets two verses, but the best verse gets the biggest basket. Market rules. Don't tell Koh Hendra."),
            ("say", "hendra", "happy", "I heard that. ...I'll allow it. Once."),
            ("emote", "me", "sparkle"), ("wait", 1400),
        ),
    },
}
CUTS = localize("cuts_example.CUTS", CUTS)
