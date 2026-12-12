"""Group C cutscenes: heart events for the faith group and the outsiders (Pendeta Lase, Pak Imam Zalukhu, Bu Guru
Ernita, dr. Rina, Pak Budi). See cutscenes.py for the format. Each deepens the person around their story chain without
retelling a step: a bass line nobody sings, a minute left over, a knot in the corner, a drawing, a phone call, a chair,
a house on Talewu beach, a planting day in Klaten, a drain in the rain. dr. Rina's 7-heart cut comes in two versions:
the second one plays if you told her she wants to knock on that door (rina_door).
"""
from .i18n import localize

# ---------------------------------------------------------------- dr. Rina at 7 hearts: the shared beginning and end
_RINA_OPEN = (
    ("light", "dusk"),
    ("at", "rina", 318, 770, "right"),                     # on the sand, facing the houses, not the sea
    ("at", "me", 352, 736, "down"),
    ("wait", 1600),
    ("walk", "me", 296, 772, 2000), ("wait", 0), ("face", "me", "right"),
    ("wait", 1600),                                        # two people on a beach, both looking the wrong way
    ("say", "rina", "thinking", "Kek mana. Don't say anything clever. I come here on Sundays to look at the sea."),
)
_RINA_TAIL = (
    ("hold", "rina", "letter"), ("wait", 1200),            # Papa's old ID card, out of her pocket
    ("say", "rina", "sad", "Papa's old ID card. Waruwu, Talewu, and a house number nobody here uses. He left in 1986. He said the water was the bluest in the world."),
    ("say", "rina", "thinking", "Every Sunday I come to find out if I'm brave. So far, every Sunday, the answer is: next Sunday."),
    ("hold", "rina", ""),
    ("sfx", "door"), ("prop", "lantern", 462, 808), ("wait", 700), ("sfx", "door"),   # somebody sets a lamp on the step
    ("walk", "rina", 352, 776, 1100), ("wait", 0),
    ("wait", 1800),                                        # three steps toward it, and no more
    ("walk", "rina", 318, 770, 1300), ("wait", 0), ("face", "rina", "right"),
    ("say", "rina", "nervous", "Ya'ahowu. ...Too loud? Too quiet. Ina Mawar says I say it like a prescription."),
    ("face", "me", "left"), ("face", "rina", "left"),
    ("say", "me", "happy", "Next Sunday, then. I'll bring the kopi. You bring the rest."),
    ("say", "rina", "laugh", "Doctor's orders: two kopi, one each. The courage I'll have to borrow. You can put it on my file."),
    ("emote", "rina", "heart"), ("wait", 1400),
)

CUTS = {
    # ---------------------------------------------------------------- Pendeta Lase at 4 hearts: the bass part
    "lase_h4": {
        "who": ("lase", "halawa"), "where": "in:church", "cam": (112, 110),
        "trigger": "talk:lase", "when": (("hearts", 4), ("step", 1)), "pts": {"lase": 2}, "flag": "lase_bass_amen",
        "title": "The bass part",
        "script": (
            ("light", "night"),
            ("prop", "lantern", 86, 96),
            ("at", "lase", 112, 90, "down"), ("hold", "lase", "letter"),   # alone at the front, a hymn book open
            ("wait", 800), ("emote", "lase", "music"), ("wait", 1000),
            ("say", "lase", "determined", "Lo-o-ord, hear our... no. Lower. Lo-o-o-ord... lower still. Where does a bass keep his voice? In his shoes?"),
            ("at", "me", 112, 182, "up"), ("sfx", "door"),
            ("walk", "me", 100, 130, 1700), ("wait", 0), ("face", "me", "up"),
            ("emote", "lase", "exclaim"), ("wait", 600),
            ("say", "lase", "shocked", "Ah! You heard that. Three things. One: you heard nothing. Two: you heard even less than nothing. Three: sit down."),
            ("say", "me", "confused", "Was that the bass part, Pendeta? Or a prayer for one?"),
            ("say", "lase", "sad", "Both. Pak Halawa is our only bass, and his bus is late. Ina Debora sent the choir home and told me to find a bass by Sunday."),
            ("face", "lase", "up"), ("wait", 1800),                       # his back to you, the book held up to the altar
            ("say", "lase", "nervous", "Sixteen years I've held the hymn books so nobody hears me. Just once I'd like to... no. Not 'just'. Once. Once I'd like to be the voice underneath."),
            ("sfx", "door"), ("at", "halawa", 112, 182, "up"),
            ("walk", "halawa", 124, 136, 1100), ("wait", 0), ("face", "halawa", "up"),
            ("say", "halawa", "nervous", "Sorry, Pendeta! Pak Gubernur held me up. Pothole twelve, by the bridge. He sends his regards. No apology."),
            ("face", "lase", "down"),
            ("say", "lase", "proud", "You missed the whole choir. But not the Amen. I kept the Amen warm for a real bass."),
            ("walk", "me", 90, 100, 900), ("wait", 0), ("unprop", "lantern"), ("hold", "me", "lantern"), ("sfx", "collect"),
            ("face", "me", "right"),
            ("walk", "halawa", 132, 92, 1400), ("wait", 0), ("face", "halawa", "down"),
            ("say", "halawa", "laugh", "Then sing it with me, Pendeta. Low and slow, like parking a bus. All the way down to the kerb. Next stop: Amen."),
            ("wait", 700), ("emote", "halawa", "music"), ("emote", "lase", "music"), ("sfx", "chime"), ("wait", 2200),
            ("say", "lase", "starstruck", "...Amen. That was me! Under him, but me. Did you hear it? Tell me you heard it."),
            ("say", "me", "happy", "I heard two Amens. One of them was very low, and one of them was very brave."),
            ("say", "lase", "laugh", "Three things. One: don't tell Ina Debora. Two: do tell Ina Debora. Three: I'll tell her myself on Sunday. Very low."),
            ("emote", "lase", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- Pendeta Lase at 7 hearts: the far end of the jetty
    "lase_h7": {
        "who": ("lase",), "where": "village", "cam": (322, 726),
        "trigger": "talk:lase", "when": (("hearts", 7), ("step", 2)), "pts": {"lase": 3}, "flag": "lase_far_end",
        "title": "The far end",
        "script": (
            ("light", "day"),
            ("at", "lase", 356, 732, "left"),                   # at the foot of the jetty, looking down it, not walking it
            ("at", "me", 432, 716, "left"),
            ("wait", 1300),
            ("walk", "me", 374, 730, 1700), ("wait", 0), ("face", "me", "left"),
            ("say", "lase", "thinking", "dr. Rina's orders: walk to the harbour. The harbour, she says, is the destination. Here I am. In the harbour. Technically."),
            ("say", "me", "happy", "The jetty's part of the harbour too, Pendeta. The end of it especially."),
            ("face", "lase", "right"),
            ("say", "lase", "shocked", "...You've been talking to her. She has spies. She has a whole congregation of spies."),
            ("face", "lase", "left"),
            # you walk on, and wait; he follows a few planks at a time
            ("walk", "me", 334, 732, 1300), ("wait", 0), ("face", "me", "right"), ("wait", 1000),
            ("walk", "lase", 346, 732, 1500), ("wait", 0), ("wait", 900),
            ("walk", "me", 304, 732, 1100), ("wait", 0), ("face", "me", "right"), ("wait", 800),
            ("walk", "lase", 320, 732, 2400), ("wait", 0),
            ("say", "lase", "nervous", "Talk to me about something. Anything. Tomatoes. Tell me about the moral life of tomatoes."),
            ("say", "me", "laugh", "They're doing fine. The ones by the door are a bit proud of themselves."),
            ("walk", "me", 280, 732, 1000), ("walk", "lase", 298, 732, 1700), ("wait", 0),
            ("face", "me", "left"), ("face", "lase", "left"),
            ("wait", 2400),                                     # the end of the jetty, and the whole sea
            ("say", "lase", "thinking", "Every Pekan Talewu I bless these boats from the foot of this jetty. Twenty-three boats. I know every name painted on every bow."),
            ("face", "lase", "right"), ("wait", 1000),          # for the first time, he looks back at the land
            ("say", "lase", "starstruck", "Look. The mosque, the road, Bu Rahmah's stall. And up on the hill, if you squint, my roof. Leaking, probably."),
            ("say", "lase", "happy", "Sixteen years I've blessed the boats. I never once saw what they look back at. It's us. Small, on the land, waving."),
            ("face", "lase", "left"), ("wait", 1600),           # and back to the water, which he does not like
            ("say", "lase", "nervous", "Three things about the sea. One: it is very large. Two: it is very deep. Three... I'll tell you the third one another day."),
            ("walk", "lase", 354, 732, 1300), ("wait", 0), ("face", "lase", "left"),    # back to the foot, briskly
            ("say", "lase", "laugh", "Same time tomorrow? Not the end. Halfway. Halfway is a very respectable place for a pastor."),
            ("emote", "lase", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- Pak Imam Zalukhu at 4 hearts: his minute
    "zalukhu_h4": {
        "who": ("zalukhu",), "where": "village", "cam": (520, 642),
        "trigger": "talk:zalukhu", "when": (("hearts", 4), ("step", 1)), "pts": {"zalukhu": 2}, "flag": "zalukhu_his_minute",
        "title": "His minute",
        "script": (
            ("light", "day"),
            ("at", "zalukhu", 504, 628, "down"), ("hold", "zalukhu", "basket"),   # on the mosque step, after the noon prayer
            ("at", "me", 556, 694, "up"),
            ("wait", 900),
            ("walk", "me", 528, 630, 1700), ("wait", 0), ("face", "me", "left"), ("face", "zalukhu", "right"),
            ("say", "me", "wave_hat", "Pak Imam! I came to check the tap's still running clear. And the drain. And whatever else needs..."),
            ("say", "zalukhu", "happy", "Molombase: sit, rest first. The tap is clear, the drain is a drain. Here. Dates, from Ilham's last parcel."),
            ("hold", "zalukhu", ""), ("hold", "me", "basket"), ("sfx", "collect"),
            ("say", "zalukhu", "thinking", "Slowly. A date has a stone in the middle. So does hurry. Bite too fast and you find it with your teeth."),
            ("face", "zalukhu", "down"), ("wait", 1400),        # he looks at the harbour
            ("walk", "me", 552, 642, 900), ("wait", 0), ("face", "me", "right"), ("wait", 1400),   # you look up the road to the farm
            ("face", "me", "left"), ("wait", 700),
            ("walk", "me", 528, 630, 900), ("wait", 0), ("face", "me", "down"),
            ("wait", 1800),                                     # two people watching boats come in
            ("fade", "out"), ("wait", 700), ("fade", "in"),
            ("say", "zalukhu", "happy", "There. Four boats in, and you didn't stand up once. That's new."),
            ("say", "zalukhu", "thinking", "After Jumat your grandfather sat just there, where you are. Ten minutes, never eleven. Then up he got: 'The farm is waiting.'"),
            ("wait", 900), ("face", "me", "right"),             # you start to get up
            ("say", "me", "sad", "...That's about ten minutes. Should I go?"),
            ("face", "zalukhu", "right"),
            ("say", "zalukhu", "sad", "Sit. He always left one minute early. Take his minute, child. He won't be needing it."),
            ("face", "me", "down"), ("face", "zalukhu", "down"),
            ("wait", 2400),                                     # the minute
            ("say", "me", "nervous", "...Ow. Found the stone."),
            ("say", "zalukhu", "laugh", "With your teeth? Good. Now you know where hurry lives."),
            ("emote", "zalukhu", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- Pak Imam Zalukhu at 7 hearts: two knots in a corner
    "zalukhu_h7": {
        "who": ("zalukhu",), "where": "village", "cam": (396, 718),
        "trigger": "talk:zalukhu", "when": (("hearts", 7), ("step", 2)), "pts": {"zalukhu": 3}, "flag": "zalukhu_two_knots",
        "title": "Two knots in a corner",
        "script": (
            ("light", "dusk"),                                  # before sunrise on the quay
            ("prop", "mat", 398, 728), ("prop", "lantern", 370, 716),
            ("at", "zalukhu", 384, 724, "right"),
            ("at", "me", 464, 698, "left"),
            ("wait", 1000),
            ("say", "zalukhu", "happy", "Subuh is prayed, the sea is still choosing its colour, and the net with the big hole has been waiting for you. Come."),
            ("walk", "me", 412, 724, 1600), ("wait", 0), ("face", "me", "left"),
            ("say", "zalukhu", "thinking", "Ama Dodo's boy put a propeller through it. Mend it, and I'll watch. I won't help. Much."),
            ("wait", 1600), ("emote", "me", "sweat"), ("wait", 900),   # your knot slips
            ("say", "me", "nervous", "It slipped. Again. How do yours stay put?"),
            ("say", "zalukhu", "laugh", "Twice round, through, and pull like you mean it. Not like you're apologising to the string."),
            ("wait", 1800),                                     # the hole gets smaller
            ("walk", "me", 406, 732, 700), ("wait", 0), ("face", "me", "up"),
            ("say", "me", "confused", "There's a knot in this corner that isn't like the others. Old, and fat. Should I cut it out?"),
            ("face", "zalukhu", "down"), ("wait", 1500),        # his hands stop
            ("say", "zalukhu", "sad", "No. Your grandfather tied that one, the week we laid the pipe. 1990. He tied it like a wire in a plug. An electrician's knot."),
            ("say", "zalukhu", "happy", "Wrong knot for a net. I told him so. It has held for thirty-six years. I stopped telling him."),
            ("wait", 900),
            ("say", "me", "determined", "Show me how he tied it."),
            ("face", "zalukhu", "right"),
            ("say", "zalukhu", "laugh", "It's wrong, you know. ...Twice round like a wire, through like a fish, and pull as if the whole harbour were watching."),
            ("wait", 1200), ("light", "day"), ("wait", 2200),  # the sun comes up on two wrong knots, side by side
            ("say", "zalukhu", "thinking", "A net is mostly holes, child. What matters is who tied the string between them. Now there are two of you in that corner."),
            ("emote", "zalukhu", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- Bu Guru Ernita at 4 hearts: two farmers
    "ernita_h4": {
        "who": ("ernita", "rozi", "lina"), "where": "in:school", "cam": (112, 100),
        "trigger": "talk:ernita", "when": (("hearts", 4), ("step", 1)), "pts": {"ernita": 2}, "flag": "ernita_two_farmers",
        "title": "Two farmers",
        "script": (
            ("light", "night"),
            ("prop", "lantern", 128, 66),
            ("at", "ernita", 112, 68, "down"), ("hold", "ernita", "letter"),   # marking by lamplight
            ("wait", 1000),
            ("at", "rozi", 104, 166, "up"), ("at", "lina", 120, 166, "up"),
            ("walk", "rozi", 102, 92, 2600), ("walk", "lina", 122, 92, 2600), ("wait", 0),   # tiptoe
            ("prop", "letter:drawing", 112, 76), ("wait", 600),
            ("say", "ernita", "thinking", "Böi. I can hear you breathing, Rozi Yasokhi. You breathe like a goat with a secret."),
            ("say", "rozi", "laugh", "It's not a secret, Bu Guru, it's a present! Lina, run!"),
            ("walk", "rozi", 104, 166, 900), ("walk", "lina", 120, 166, 1000), ("wait", 0),
            ("leave", "rozi"), ("leave", "lina"),
            ("at", "me", 112, 166, "up"), ("emote", "me", "question"),
            ("walk", "me", 112, 106, 1700), ("wait", 0),
            ("say", "me", "laugh", "Rozi and Lina just shot past me like they'd robbed a bank. Is everything all right?"),
            ("say", "ernita", "proud", "They robbed my evening. Twenty essays on 'My Best Day' to mark, and now a present. Let's see."),
            ("unprop", "letter:drawing"), ("hold", "ernita", "letter"),
            ("wait", 1700), ("emote", "ernita", "dots"), ("wait", 900),   # she looks at it a long time
            ("hold", "ernita", ""), ("prop", "letter:drawing", 102, 76),  # and puts it face down
            ("say", "ernita", "thinking", "It's a drawing. Of you. Mostly of you."),
            ("say", "me", "confused", "Mostly? Who else is in it?"),
            ("say", "ernita", "sad", "Someone next to you, taller, in a hat. And a caption, in Lina's spelling: 'Our farmer and the old farmer. The old one is in charge of the sun.'"),
            ("say", "ernita", "nervous", "I'm sorry. I'll talk to them tomorrow. Children don't know where the edges are yet."),
            ("wait", 1300),
            ("say", "me", "happy", "Don't. Pin it up. He argued with the sun for fifty years. Let him be in charge of it for once."),
            ("unprop", "letter:drawing"), ("hold", "ernita", "letter"),
            ("walk", "ernita", 146, 66, 900), ("wait", 0), ("walk", "ernita", 184, 58, 1100), ("wait", 0), ("face", "ernita", "up"),
            ("hold", "ernita", ""), ("prop", "letter:drawing", 170, 36), ("sfx", "pop"), ("wait", 1000),
            ("say", "ernita", "happy", "There. Next to Ita's drawing of his pump. Your grandfather's on my wall twice now. He'd say that's once too many."),
            ("face", "ernita", "down"),
            ("say", "ernita", "laugh", "Who can tell me why a grown teacher cries at a drawing with no perspective? Nobody? Good. Go home. It's late."),
            ("emote", "ernita", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- Bu Guru Ernita at 7 hearts: forty minutes
    "ernita_h7": {
        "who": ("ernita",), "where": "village", "cam": (900, 500),
        "trigger": "talk:ernita", "when": (("hearts", 7), ("step", 2)), "pts": {"ernita": 3}, "flag": "ernita_forty_minutes",
        "title": "Forty minutes",
        "script": (
            ("light", "day"),
            ("at", "ernita", 900, 500, "right"),                # Sunday, on the centre line, the phone at her ear, pacing
            ("at", "me", 880, 562, "up"), ("hold", "me", "basket"),
            ("walk", "ernita", 930, 500, 1600), ("wait", 0), ("face", "ernita", "left"),
            ("say", "ernita", "happy", "Yes, Ma. No, Ma. The goats are fine, Ma. No, they haven't eaten the school fence. They've eaten a different fence."),
            ("walk", "me", 878, 522, 1300), ("walk", "ernita", 902, 502, 1400), ("wait", 0), ("face", "ernita", "down"),
            ("emote", "ernita", "exclaim"),
            ("say", "ernita", "nervous", "One minute. ...No, Ma, not you. You're never one minute. Somebody's brought eggs for the school lunch. Yes. The greenhouse one."),
            ("face", "ernita", "right"), ("walk", "ernita", 932, 500, 1600), ("wait", 0),
            ("say", "ernita", "thinking", "Soon, Ma. ...Yes, I said soon at Christmas. Soon is a longer word up here in the north. It has more letters."),
            # forty minutes
            ("fade", "out"), ("light", "dusk"),
            ("hold", "me", ""), ("prop", "basket", 876, 526), ("at", "me", 864, 522, "right"),
            ("at", "ernita", 918, 506, "left"),
            ("fade", "in"),
            ("emote", "me", "zzz"), ("wait", 1800),             # the basket on the grass, the farmer nearly asleep
            ("say", "ernita", "shocked", "He's what? Since when? ...To a girl from the next village. The nice son. Your nice son, Ma. With the nice family."),
            ("wait", 1100),
            ("say", "ernita", "happy", "No, Ma, I'm not upset. ...No. ...I'm laughing because the line is bad. Yes. Next Sunday, four o'clock. Love you."),
            ("wait", 1000), ("face", "ernita", "down"), ("wait", 900),   # the phone comes down; she stands there
            ("emote", "ernita", "music"),
            ("say", "ernita", "laugh", "Forty minutes! Thirty-nine on the price of rice, and one on the nice son, who is now somebody else's nice son."),
            ("face", "me", "right"),
            ("say", "me", "happy", "You look like someone who just got out of a wedding."),
            ("say", "ernita", "proud", "In the south we leap off stones. Apparently the nice sons leap too. Into other people's families. Bless him."),
            ("walk", "ernita", 890, 518, 1300), ("wait", 0), ("face", "ernita", "left"),
            ("unprop", "basket"), ("hold", "ernita", "basket"), ("sfx", "collect"),
            ("say", "ernita", "thinking", "Who can tell me why I'm not sad? ...Don't answer. Teachers only ask questions they already know the answer to."),
            ("emote", "ernita", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- dr. Rina at 4 hearts: sitting down
    "rina_h4": {
        "who": ("rina",), "where": "in:clinic", "cam": (96, 92),
        "trigger": "talk:rina", "when": (("hearts", 4), ("step", 1)), "pts": {"rina": 2}, "flag": "rina_sat_down",
        "title": "Sitting down",
        "script": (
            ("light", "night"),
            ("at", "rina", 104, 76, "right"), ("hold", "rina", "cup"),   # writing at the desk, standing, cold kopi
            ("at", "me", 96, 134, "up"), ("sfx", "door"),
            ("wait", 900),
            ("say", "rina", "thinking", "Mm. Come in. Don't sit, the benches are for patients. Kek mana? Talk while I write. I'm on page forty."),
            ("walk", "me", 88, 104, 1300), ("wait", 0), ("face", "me", "up"), ("hold", "me", "basket"),
            ("say", "me", "happy", "I brought dinner. Rice, two eggs from my hens, and greens Ina Mawar swore on her mother were fresh."),
            ("face", "rina", "down"),
            ("say", "rina", "shocked", "Dinner? Who told you I... Ita. It was Ita, wasn't it. She translates everything, including me."),
            ("say", "rina", "determined", "Fine. Hand it over. I'll eat here at the desk, five minutes. Standing is faster. Sitting is for patients."),
            ("wait", 800),
            ("walk", "me", 140, 112, 1500), ("wait", 0), ("face", "me", "down"),   # you don't hand it over: you sit on the bench
            ("wait", 1000),
            ("say", "me", "nervous", "Doctor, I have a complaint. A pain, right here. Every time I see somebody eat standing up."),
            ("say", "rina", "laugh", "That's blackmail. I taught Pendeta Lase that one. I didn't know it was contagious."),
            ("hold", "rina", ""), ("prop", "cup", 132, 70),
            ("walk", "rina", 104, 100, 800), ("wait", 0), ("walk", "rina", 162, 112, 1700), ("wait", 0), ("face", "rina", "down"),
            ("hold", "me", ""), ("hold", "rina", "basket"), ("sfx", "collect"),
            ("wait", 2600),                                     # the first time she has sat down since half past seven
            ("say", "rina", "sleepy", "Oh. Oh no. My feet just found out what time it is."),
            ("say", "rina", "thinking", "I tell thirty people a day to sit down at noon. I've never once checked if it actually works."),
            ("face", "me", "right"),
            ("say", "me", "happy", "And? Does it work?"),
            ("say", "rina", "happy", "It works. Don't tell my patients. I'll never get any of them to stand up again."),
            ("emote", "rina", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- dr. Rina at 7 hearts: next Sunday (two versions)
    "rina_h7": {
        "who": ("rina",), "where": "village", "cam": (384, 766),
        "trigger": "talk:rina", "when": (("hearts", 7), ("step", 2), ("noflag", "rina_door")), "pts": {"rina": 3},
        "flag": "rina_next_sunday", "title": "Next Sunday",
        "script": _RINA_OPEN + (
            ("say", "me", "thinking", "You're facing the wrong way for the sea."),
            ("wait", 900), ("face", "rina", "left"), ("wait", 800), ("face", "rina", "right"),   # the sea; then the house again
            ("say", "rina", "sad", "...I know. That one. With the washing on the line. Small shirts. I counted them last Sunday: six."),
        ) + _RINA_TAIL,
    },
    "rina_h7_door": {
        "who": ("rina",), "where": "village", "cam": (384, 766),
        "trigger": "talk:rina", "when": (("hearts", 7), ("step", 2), ("flag", "rina_door"), ("noflag", "rina_next_sunday")),
        "pts": {"rina": 3}, "flag": "rina_thirteenth_walk", "title": "The thirteenth time",
        "script": _RINA_OPEN + (
            ("say", "me", "thinking", "Third house past the well. You told me."),
            ("wait", 900), ("face", "rina", "left"), ("wait", 800), ("face", "rina", "right"),
            ("say", "rina", "sad", "...You remembered. Twelve times I've walked past it. This is thirteen. Today I sat down, at least. Look: small shirts on the line."),
        ) + _RINA_TAIL,
    },

    # ---------------------------------------------------------------- Pak Budi at 4 hearts: the planting day
    "budi_h4": {
        "who": ("budi",), "where": "in:warung", "cam": (80, 92),
        "trigger": "talk:budi", "when": (("hearts", 4), ("step", 1), ("chapter", 3)), "pts": {"budi": 2}, "flag": "budi_planting_day",
        "title": "The planting day",
        "script": (
            ("light", "day"),
            ("at", "budi", 120, 58, "up"), ("hold", "budi", "cup"),   # early, alone, at the window, the phone at his ear
            ("at", "me", 80, 134, "up"),
            ("wait", 1000),
            ("say", "budi", "happy", "Nggih, Bu. Nggih. ...No, Bu, the rain here comes up from the south, not over the mountain. Everything is the other way round."),
            ("walk", "me", 72, 100, 1400), ("wait", 0), ("face", "me", "right"),
            ("say", "budi", "sad", "...Nggih. I know which day it is. Bapak always soaked the seed today. You don't have to tell me, Bu. I remember."),
            ("wait", 1200),
            ("say", "budi", "thinking", "They plant by a box here, Bu. A computer in a box. ...No, it doesn't know the old calendar. ...I'll ask it. Sugeng enjang, Bu."),
            ("wait", 1800),                                     # the phone down; he stays at the window a while
            ("face", "budi", "down"), ("emote", "budi", "exclaim"), ("wait", 500),
            ("say", "budi", "laugh", "Bos! Kopi? My treat. You heard nothing. That was a conference call. With a very senior client."),
            ("say", "me", "thinking", "Your very senior client says today's the day for soaking seed?"),
            ("wait", 900),
            ("say", "budi", "thinking", "Seventy-six, and she still plants by the stars and the old calendar. She asked me who your box asks."),
            ("say", "me", "happy", "My grandfather. He wrote down when, and it still does what he said."),
            ("walk", "budi", 88, 94, 1200), ("wait", 0), ("face", "budi", "left"),
            ("hold", "budi", ""), ("hold", "me", "cup"), ("sfx", "collect"),
            ("say", "budi", "nervous", "Then your box and my mother agree with each other more than I agree with either. Drink. Quickly. Before I get sentimental. It's bad for business."),
            ("emote", "budi", "heart"), ("wait", 1400),
        ),
    },

    # ---------------------------------------------------------------- Pak Budi at 7 hearts: reading water
    "budi_h7": {
        "who": ("budi",), "where": "farm", "cam": (584, 452),
        "trigger": "talk:budi", "when": (("hearts", 7), ("step", 2), ("chapter", 3)), "pts": {"budi": 3}, "flag": "budi_read_water",
        "title": "Reading water",
        "script": (
            ("light", "rain"),
            ("prop", "bucket", 540, 458),
            ("at", "me", 552, 456, "left"),                     # clearing the drain under the gate
            ("at", "budi", 704, 474, "left"), ("hold", "budi", "umbrella"),
            ("wait", 1000),
            ("walk", "budi", 598, 474, 2900), ("wait", 0), ("face", "budi", "left"), ("face", "me", "right"),
            ("say", "budi", "nervous", "Bos! Good news and bad news. Good news: I came to see you. Bad news: my car came too, and it's staying."),
            ("say", "me", "wipe_sweat", "The drain under the gate's blocked. Till it's clear the whole hill runs onto the road. Bucket's there, if you want to help."),
            ("say", "budi", "proud", "I'll supervise. I'm a development director. Directing is the job. Developing, occasionally."),
            ("face", "me", "left"), ("wait", 1400), ("sfx", "splash"), ("emote", "me", "sweat"), ("wait", 900),   # you dig; the water ignores you
            ("walk", "budi", 568, 464, 1400), ("wait", 0), ("face", "budi", "left"),
            ("say", "budi", "thinking", "You're fighting it. Don't fight water, Bos. Water is lazy, like a board of directors. Show it the easy way once and it goes."),
            ("wait", 800),
            ("hold", "budi", ""), ("hold", "me", "umbrella"), ("sfx", "collect"),   # he hands you the umbrella, and steps into the mud
            ("walk", "me", 566, 448, 600),
            ("walk", "budi", 542, 464, 700), ("wait", 0), ("unprop", "bucket"), ("hold", "budi", "bucket"), ("sfx", "splash"),
            ("walk", "budi", 530, 472, 500), ("wait", 0), ("sfx", "splash"),
            ("walk", "budi", 546, 462, 500), ("wait", 0), ("sfx", "splash"),
            ("face", "me", "left"), ("emote", "me", "exclaim"), ("wait", 800),
            ("say", "budi", "determined", "Cut the mouth wider, here. Lift the silt out, don't push it. ...There. Listen. Hear that? It's going."),
            ("wait", 1600),                                     # the road stops being a river
            ("say", "me", "shocked", "Pak Budi. You've done this before."),
            ("hold", "budi", ""), ("prop", "bucket", 534, 466), ("face", "budi", "down"),
            ("wait", 1800),                                     # he looks at his shoes
            ("say", "budi", "nervous", "...I saw a video. On the internet. Very educational."),
            ("say", "me", "laugh", "A video taught you to read water?"),
            ("face", "budi", "right"),
            ("say", "budi", "sad", "Please don't tell Jakarta I can do that. And never, ever tell Klaten that I did."),
            ("wait", 900),
            ("say", "budi", "happy", "Keep the umbrella. I'm wet already. Win-win, Bos."),
            ("emote", "budi", "heart"),
            ("walk", "budi", 590, 476, 1300), ("wait", 0), ("walk", "budi", 760, 476, 4200), ("wait", 0), ("leave", "budi"),
            ("wait", 900),
        ),
    },
}
CUTS = localize("cuts_faith_outsiders.CUTS", CUTS)
