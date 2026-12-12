"""Group A cutscenes: heart events for the neighbours and the elders (Bu Sari, Pak Darto, Kak Yuni, Ama Faogöli, Ama
Yasokhi's household, Ama Dodo and little Dodo). See cutscenes.py for the format. Each one deepens the person around their
story chain without retelling a step: a watch wound at noon, a ditch that thinks, a swarm that moves next door, a lamp
that must not go out, a wire that was too short, two cups and three Olayo answers, a phone that keeps the words but not
the pauses, a paper read upside down, a leak left alone, the swell felt at the knees, a turtle nobody sees. Three of them
come in two versions, and exactly one of each pair plays: sari_h4 if you were told why she rests at noon
(sari_noon_told), yuni_h7 if you told her you need her (yuni_needed), yasokhi_h7 if you told him he loved the field
louder than his son (yasokhi_softened).
"""
from .i18n import localize

# ---------------------------------------------------------------- Bu Sari, 4 hearts: the noon hour at her pondok
# The bamboo pondok stands west of the road at about (1216, 321); the paddies start east of the road (x 1313).
_SARI_H4_OPEN = (
    ("light", "day"),
    ("prop", "mat", 1214, 338), ("prop", "cup", 1228, 337),     # a second cup, already poured: she expected you
    ("at", "sari", 1204, 336, "down"),
    ("at", "me", 1292, 404, "up"),
    ("wait", 600),
    ("walk", "me", 1262, 352, 1300), ("wait", 0), ("face", "me", "left"),
    ("say", "me", "wipe_sweat", "Bu Sari! The north beds are drying out, the pump's making a noise, and I still haven't even..."),
    ("wait", 1500),                                              # she says nothing at all
    ("say", "me", "confused", "...Bu Sari?"),
    ("say", "sari", "thinking", "It's twelve."),
    ("sfx", "step"), ("wait", 350), ("sfx", "step"),             # she pats the mat beside her
    ("say", "sari", "happy", "Molombase, nak. The beds will still be dry at one. Dry is very patient."),
    ("face", "me", "right"), ("wait", 900),                      # half a step back to work...
    ("walk", "me", 1278, 354, 500), ("wait", 0), ("wait", 1000),
    ("face", "me", "left"), ("walk", "me", 1236, 342, 1300), ("wait", 0),   # ...and back. You sit.
    ("face", "me", "down"),
    ("wait", 2400),
    ("emote", "me", "zzz"), ("wait", 2000),
    ("say", "sari", "laugh", "Eh, eh, eh. Two minutes. Jakarta fell asleep sitting up. Sensible."),
    ("say", "me", "nervous", "I wasn't asleep. I was listening to the ducks. Very closely."),
    ("unprop", "cup"), ("hold", "me", "cup"), ("sfx", "collect"),
    ("say", "sari", "thinking", "See this cigarette tin? He carried the red rice north in it, in 1988. The rice lives in your tin now. Mouse-proof."),
    ("say", "sari", "happy", "So his tin was empty, and an empty tin is a sad thing. I gave it his watch. I wind it at noon. Twelve turns."),
    ("sfx", "click"), ("wait", 450), ("sfx", "click"), ("wait", 450), ("sfx", "click"), ("wait", 1400),
    ("say", "me", "thinking", "Does it still keep time?"),
    ("say", "sari", "proud", "To the minute. He'd be furious. Something in this house is finally on time."),
    ("wait", 1000),
)
_SARI_H4_PLAIN = (
    ("say", "sari", "determined", "Every noon you're on this road, you sit here. Not for you."),
    ("say", "me", "happy", "...For you?"),
    ("face", "sari", "right"),
    ("say", "sari", "laugh", "For the ducks. They worry. Drink your tea."),
    ("emote", "sari", "heart"), ("wait", 1400),
)
_SARI_H4_TOLD = (                                                # she told you, at two hearts, why noon
    ("say", "sari", "thinking", "You know why I stop at noon. I told you once. That's the good thing about telling someone once."),
    ("say", "sari", "happy", "After that you don't have to say it again. You can just sit. Like this."),
    ("wait", 1600),
    ("say", "me", "happy", "Same time tomorrow, then?"),
    ("face", "sari", "right"),
    ("say", "sari", "laugh", "Same time. Bring your own cup. The ducks drank out of that one."),
    ("emote", "sari", "heart"), ("wait", 1400),
)

# ---------------------------------------------------------------- Kak Yuni, 7 hearts: soldering at the bengkel
_YUNI_H7_OPEN = (
    ("light", "day"),
    ("at", "yuni", 22, 70, "up"),                                # at the workbench, back wall, left
    ("at", "me", 96, 134, "up"), ("sfx", "door"),
    ("walk", "me", 46, 74, 1600), ("wait", 0), ("face", "me", "up"),
    ("face", "yuni", "right"),
    ("say", "yuni", "happy", "Mendrofa. Today you stop being a client. Iron's hot. Rule one: heat the wire, not the solder."),
    ("say", "yuni", "thinking", "Solder goes where it's warm. Touch the wire, wait, then feed it in. Go."),
    ("face", "yuni", "up"),
    ("wait", 1400), ("sfx", "pop"), ("emote", "me", "sweat"),
    ("say", "me", "shocked", "Ow! It made a little silver ball. It's just sitting there, judging me."),
    ("say", "yuni", "laugh", "Cold joint. Looks connected, isn't. Half the coast is held together with those. Again. Breathe out first."),
    ("wait", 2000), ("sfx", "click"), ("wait", 900), ("sfx", "chime"), ("emote", "me", "sparkle"),
    ("say", "yuni", "proud", "Shiny, like a tiny volcano. That's a joint. Copy?"),
    ("say", "me", "proud", "Copy. I made a volcano."),
    ("wait", 800),
    ("face", "yuni", "down"), ("hold", "yuni", "pouch"), ("wait", 900),
    ("face", "yuni", "right"),
    ("say", "yuni", "thinking", "This came out of your grandpa's cabinet in 2019, the night we typed his program. He cut it, measured twice. Still too short."),
    ("say", "yuni", "laugh", "He held it up and said, 'Good. Now we both know I can be wrong.' I kept it. It comes on every job that scares me."),
)
_YUNI_H7_JOIN = (
    ("say", "yuni", "determined", "It's still too short. Join it to this one. Your joint, his wire."),
    ("face", "yuni", "up"),
    ("wait", 1800), ("sfx", "click"), ("wait", 700), ("sfx", "chime"),
    ("say", "yuni", "happy", "There. Now it reaches."),
    ("face", "yuni", "right"), ("face", "me", "left"),
    ("hold", "yuni", ""), ("hold", "me", "pouch"), ("sfx", "collect"),
)
_YUNI_H7_PLAIN = _YUNI_H7_OPEN + _YUNI_H7_JOIN + (
    ("say", "yuni", "proud", "Keep it. Half his, half yours. When something sparks in Jakarta, you'll know a good joint from a liar."),
    ("emote", "yuni", "heart"), ("wait", 1400),
)
_YUNI_H7_NEEDED = _YUNI_H7_OPEN + (                              # you told her, at six hearts, that you need her
    ("wait", 700),
    ("say", "yuni", "nervous", "You said you need me. Logged. So I'm teaching you to need me a little less. That's how it lasts."),
) + _YUNI_H7_JOIN + (
    ("say", "yuni", "proud", "Keep it. Half his, half yours. And when you need me, call anyway. That part I'm not teaching you out of."),
    ("emote", "yuni", "heart"), ("wait", 1400),
)

# ---------------------------------------------------------------- Ama Yasokhi, 7 hearts: the leak he lets leak
_YASOKHI_H7_OPEN = (
    ("light", "rain"),
    ("prop", "bucket", 650, 488),
    ("at", "yasokhi", 606, 486, "up"), ("at", "rozi", 576, 492, "up"),     # both looking up at the roof
    ("at", "me", 566, 548, "up"),
    ("sfx", "splash"), ("wait", 1000),
    ("say", "rozi", "determined", "Kakek, the bucket's full again. Lina's homework got a drip on it. This week I'm going to be a bucket. Beep."),
    ("walk", "me", 594, 498, 1700), ("wait", 0), ("face", "me", "up"),
    ("say", "yasokhi", "thinking", "Farmer. Good. Hold the ladder, both of you. Rozi, with your hands, not your beeps."),
    ("walk", "yasokhi", 606, 456, 2600), ("wait", 0),            # up the ladder, slowly
    ("wait", 1200), ("sfx", "knock"), ("wait", 1800),
    ("wait", 2600),                                              # one nail, and then nothing
    ("walk", "yasokhi", 606, 486, 2200), ("wait", 0),            # back down
    ("face", "yasokhi", "left"), ("face", "me", "right"),
    ("say", "me", "confused", "Ama? It's one tile. I can see it from here."),
    ("say", "yasokhi", "thinking", "I know which tile. I've known for three years. Ferry fixed it every rain, before anyone asked."),
    ("wait", 1400),
    ("say", "yasokhi", "sad", "I don't know why I leave it."),
    ("wait", 1800),
    ("face", "yasokhi", "up"),
    ("say", "yasokhi", "sad", "Yes, I do."),
    ("wait", 1500),
)
_YASOKHI_H7_CLOSE = (
    ("face", "rozi", "right"),
    ("say", "rozi", "nervous", "Kakek... when I'm big, I'll fix it."),
    ("face", "yasokhi", "left"),
    ("say", "yasokhi", "laugh", "No. You'll be a pilot. Pilots don't fix roofs."),
    ("wait", 900),
    ("say", "yasokhi", "happy", "...Fix it anyway. Pilots can do both."),
    ("walk", "yasokhi", 640, 494, 1000), ("wait", 0), ("face", "yasokhi", "right"),
    ("unprop", "bucket"), ("hold", "yasokhi", "bucket"), ("wait", 500),
    ("face", "yasokhi", "down"), ("sfx", "splash"), ("wait", 700),   # the bucket emptied in the yard
    ("hold", "yasokhi", ""), ("prop", "bucket", 650, 488), ("face", "yasokhi", "left"),
    ("say", "yasokhi", "proud", "When he comes, it will be leaking exactly where he left it. A man should find his work waiting for him."),
    ("emote", "rozi", "heart"), ("wait", 1400),
)
_YASOKHI_H7_PLAIN = _YASOKHI_H7_OPEN + (
    ("say", "yasokhi", "thinking", "If I fix it, there's nothing left on this house that only he could do."),
    ("wait", 1600),
) + _YASOKHI_H7_CLOSE
_YASOKHI_H7_LOUDER = _YASOKHI_H7_OPEN + (                        # you told him he loved the field louder than his son
    ("say", "yasokhi", "thinking", "You said I loved the field louder than him. This leak is the only quiet thing I have left of him. I let it talk."),
    ("wait", 1600),
) + _YASOKHI_H7_CLOSE


CUTS = {
    # ================================================================ Bu Sari
    "sari_h4": {
        "who": ("sari",), "where": "village", "cam": (1232, 338),
        "trigger": "talk:sari", "when": (("hearts", 4), ("step", 1), ("noflag", "sari_noon_told"), ("noflag", "sari_watch_told")),
        "pts": {"sari": 2}, "flag": "sari_watch",
        "title": "Twelve turns at noon",
        "script": _SARI_H4_OPEN + _SARI_H4_PLAIN,
    },
    "sari_h4_told": {
        "who": ("sari",), "where": "village", "cam": (1232, 338),
        "trigger": "talk:sari", "when": (("hearts", 4), ("step", 1), ("flag", "sari_noon_told"), ("noflag", "sari_watch")),
        "pts": {"sari": 2}, "flag": "sari_watch_told",
        "title": "Twelve turns at noon",
        "script": _SARI_H4_OPEN + _SARI_H4_TOLD,
    },

    "sari_h7": {
        "who": ("sari",), "where": "village", "cam": (1342, 312),
        "trigger": "talk:sari", "when": (("hearts", 7), ("step", 2)), "pts": {"sari": 3}, "flag": "sari_hat_nail",
        "title": "Crooked water thinks",
        "script": (
            ("light", "rain"),
            ("at", "sari", 1342, 311, "right"),                  # out on the bund in the rain, her back to the road
            ("at", "me", 1288, 396, "up"), ("hold", "me", "umbrella"),
            ("walk", "me", 1302, 318, 2200), ("wait", 0), ("face", "me", "right"),
            ("say", "me", "nervous", "Bu Sari, you're soaked through. Even the ducks went inside."),
            ("say", "sari", "thinking", "The ducks have no interest in engineering. Come and look at the water."),
            ("wait", 1600),
            ("say", "sari", "proud", "See it bend, and bend again? At every bend the water stops to think. Straight water runs. Crooked water thinks."),
            ("face", "sari", "left"),
            ("say", "sari", "happy", "Eleven bends. He counted them out loud at dinner, every rain. Eleven arguments with the north, and he won them all."),
            ("wait", 900), ("face", "sari", "right"),
            ("walk", "sari", 1392, 311, 2800), ("wait", 0),       # she walks the ditch alone
            ("wait", 2600),                                      # and stands at one bend, a long time
            ("face", "me", "left"), ("wait", 1800),              # you look away and let her
            ("walk", "sari", 1342, 311, 2600), ("wait", 0), ("face", "sari", "left"), ("face", "me", "right"),
            ("say", "sari", "sad", "The sixth bend. That's where. At noon. I walk it when it rains. The rain makes it shorter, somehow."),
            ("walk", "me", 1318, 312, 800), ("wait", 0), ("face", "me", "right"),
            ("hold", "me", ""), ("hold", "sari", "umbrella"), ("sfx", "collect"),
            ("say", "sari", "shocked", "Eh! Now you're the wet one. Sensible child, no sense at all."),
            ("wait", 800),
            ("say", "sari", "thinking", "I brought his hat out for you today. I had it in my hand at the door. Then the nail looked at me."),
            ("say", "me", "confused", "...The nail?"),
            ("say", "sari", "laugh", "The nail it hangs on. Three years that nail has had a hat. So it stays. Next rain, maybe. Or the one after."),
            ("say", "me", "wave_hat", "It can stay on the nail. I've got a hat."),
            ("walk", "sari", 1336, 311, 400), ("wait", 0), ("sfx", "click"),
            ("say", "sari", "laugh", "You do. Crooked. Come here. ...Eh, eh, eh. There. Sensible."),
            ("emote", "sari", "heart"), ("wait", 1400),
        ),
    },

    # ================================================================ Pak Darto (darto_h4 is in cuts_example.py)
    "darto_h7": {
        "who": ("darto",), "where": "village", "cam": (574, 322),
        "trigger": "talk:darto", "when": (("hearts", 7), ("step", 2)), "pts": {"darto": 3}, "flag": "darto_queen",
        "title": "The old queen moves next door",
        "script": (
            ("light", "dusk"),
            ("at", "darto", 548, 318, "up"), ("hold", "darto", "basket"),   # at the first hive's door, a swarm basket in hand
            ("at", "me", 514, 374, "up"),
            ("walk", "me", 574, 322, 2000), ("wait", 0), ("face", "me", "up"),
            ("say", "darto", "thinking", "Shh. Come, but slowly. Don't talk. Watch the door of the hive and tell me where they go."),
            ("wait", 2600), ("sfx", "buzz"), ("wait", 1600),     # a long watch
            ("say", "me", "confused", "They're going... everywhere? That one just flew in a circle."),
            ("say", "darto", "laugh", "That one's showing off. Look past the show-offs. The ones that go straight, come back, and go straight again."),
            ("wait", 2600), ("sfx", "buzz"), ("wait", 900), ("emote", "me", "idea"), ("wait", 600),
            ("say", "me", "shocked", "That way. All the straight ones. Down the hill, east... toward our farm?"),
            ("walk", "darto", 644, 316, 1900), ("walk", "me", 668, 320, 2400), ("cam", 612, 322, 1600), ("wait", 0),
            ("face", "darto", "right"), ("face", "me", "right"),
            ("say", "darto", "happy", "Toward your grandfather's mango, by the step. The scouts have been dancing about that tree for three days, lah."),
            ("say", "darto", "thinking", "A full hive splits. Half go off with the old queen to a new house. The young queen stays home and runs things."),
            ("wait", 1800),
            ("say", "darto", "sad", "The old one leaves, and the young one keeps the house. Bees knew that before I did."),
            ("face", "me", "left"),
            ("say", "me", "thinking", "Will the old one ever come back?"),
            ("face", "darto", "right"),
            ("say", "darto", "happy", "No. But she's only going next door. Next door is not Sabah. Steady, steady."),
            ("hold", "darto", ""), ("hold", "me", "basket"), ("sfx", "collect"),
            ("say", "darto", "proud", "Swarm basket. Hang it in the mango tonight; if she likes it, she moves in. A queen in a new house needs a name. You name her, boss."),
            ("wait", 1400),
            ("say", "me", "happy", "Steady. Her name is Steady."),
            ("emote", "darto", "music"),
            ("say", "darto", "laugh", "Steady! Alamak. Now every time I calm myself down, I'm calling your bees."),
            ("say", "darto", "happy", "Go slowly, lah. She's watching you carry her house."),
            ("emote", "darto", "heart"),
            ("face", "me", "right"), ("walk", "me", 684, 340, 1200), ("wait", 0),   # down the hill, slowly
        ),
    },

    # ================================================================ Kak Yuni
    "yuni_h4": {
        "who": ("yuni",), "where": "in:bengkel", "cam": (96, 92),
        "trigger": "talk:yuni", "when": (("hearts", 4), ("step", 1)), "pts": {"yuni": 2}, "flag": "yuni_lamp_timer",
        "title": "A light kept working",
        "script": (
            ("light", "night"),
            ("at", "yuni", 30, 70, "up"),                        # at the bench, her back to the door
            ("sfx", "click"), ("wait", 700), ("sfx", "click"), ("wait", 900),
            ("at", "me", 96, 134, "up"), ("sfx", "door"),
            ("walk", "me", 60, 98, 1500), ("wait", 0), ("face", "me", "left"),
            ("say", "me", "happy", "Kak Yuni? Yours is the only light on in Molaö. I followed it like a moth."),
            ("say", "yuni", "thinking", "Not the only one. Mine works. This one doesn't. Small screwdriver, by your foot. No. The small one."),
            ("walk", "me", 54, 74, 700), ("wait", 0), ("face", "me", "left"), ("sfx", "collect"),
            ("wait", 1400), ("sfx", "click"), ("wait", 500), ("sfx", "click"), ("wait", 1200),
            ("say", "me", "thinking", "That's an old lamp. Whose is it?"),
            ("wait", 1600),                                      # she doesn't answer that
            ("say", "yuni", "thinking", "Okay, so— it's a rocker switch from the nineties. The spring's tired. Springs get tired, holding one position for years."),
            ("wait", 1200),
            ("say", "me", "sad", "...How many years?"),
            ("face", "yuni", "right"),
            ("say", "yuni", "sad", "Eighteen. Mama sets it on the porch every night, facing the sea. For Bapak. Batam, since 2008."),
            ("say", "yuni", "nervous", "If it won't light, she sits up with it till it does. Last week, till four. Her foot hates four."),
            ("face", "yuni", "up"),
            ("say", "yuni", "determined", "So it gets a timer. On at dusk, off at eleven. She'll think it got tired. She'll go to bed."),
            ("sfx", "click"), ("wait", 700), ("prop", "lantern", 12, 58), ("sfx", "chime"), ("wait", 1600),   # it lights
            ("emote", "me", "sparkle"), ("wait", 600),
            ("face", "yuni", "right"),
            ("say", "yuni", "proud", "Eighteen years she's kept a light on for him. I only keep the light working."),
            ("unprop", "lantern"), ("hold", "yuni", "lantern"),
            ("walk", "yuni", 96, 116, 1600), ("wait", 0), ("face", "yuni", "left"), ("face", "me", "right"),
            ("say", "yuni", "nervous", "Back on the porch before she wakes. She doesn't know it ever went out. Don't tell her."),
            ("say", "me", "happy", "Copy. Not a word."),
            ("say", "yuni", "laugh", "Don't steal my words, client. ...Thanks. Really."),
            ("emote", "yuni", "heart"), ("wait", 800),
            ("walk", "yuni", 96, 134, 700), ("wait", 0), ("sfx", "door"), ("leave", "yuni"), ("wait", 900),
        ),
    },
    "yuni_h7": {
        "who": ("yuni",), "where": "in:bengkel", "cam": (96, 92),
        "trigger": "talk:yuni", "when": (("hearts", 7), ("step", 2), ("chapter", 2), ("noflag", "yuni_needed"), ("noflag", "yuni_solder_needed")),
        "pts": {"yuni": 3}, "flag": "yuni_solder",
        "title": "Now it reaches",
        "script": _YUNI_H7_PLAIN,
    },
    "yuni_h7_needed": {
        "who": ("yuni",), "where": "in:bengkel", "cam": (96, 92),
        "trigger": "talk:yuni", "when": (("hearts", 7), ("step", 2), ("chapter", 2), ("flag", "yuni_needed"), ("noflag", "yuni_solder")),
        "pts": {"yuni": 3}, "flag": "yuni_solder_needed",
        "title": "Now it reaches",
        "script": _YUNI_H7_NEEDED,
    },

    # ================================================================ Ama Faogöli
    "faogoli_h4": {
        "who": ("faogoli",), "where": "in:elder", "cam": (128, 104),
        "trigger": "talk:faogoli", "when": (("hearts", 4), ("step", 1)), "pts": {"faogoli": 2}, "flag": "faogoli_two_cups",
        "title": "Water first, then the talk",
        "script": (
            ("light", "day"),
            ("prop", "cup:water", 116, 106), ("prop", "cup:kopi", 132, 106),   # the Folowi tray, set before you arrive
            ("at", "faogoli", 152, 120, "left"),
            ("at", "me", 128, 166, "up"), ("sfx", "door"),
            ("walk", "me", 102, 122, 1600), ("wait", 0), ("face", "me", "right"),
            ("say", "faogoli", "happy", "Sit. Not there, that's my deaf side. There. The cups were here before you, so they go first."),
            ("walk", "me", 124, 120, 600), ("wait", 0), ("face", "me", "up"),   # a hand goes straight for the coffee
            ("say", "faogoli", "determined", "Böi. Not that one, cucu. Water first."),
            ("walk", "me", 114, 120, 400), ("wait", 0), ("face", "me", "up"),
            ("say", "faogoli", "thinking", "Water for the road behind you. Coffee for the talk ahead. You may refuse the talk. Nobody refuses the road."),
            ("unprop", "cup:water"), ("hold", "me", "cup"), ("sfx", "collect"), ("face", "me", "right"),
            ("wait", 1800),                                      # you drink it all
            ("say", "me", "confused", "It's... just water, Ama."),
            ("say", "faogoli", "laugh", "It is the road from Jakarta. A long road. Finish it. ...Good. Now you have arrived."),
            ("unprop", "cup:kopi"), ("sfx", "collect"), ("wait", 600),
            ("say", "faogoli", "proud", "Now the talk. A short story, the old way, spoken. When I stop, you answer 'Olayo'. That is your whole job."),
            ("say", "faogoli", "thinking", "In seventy-two a thin boy climbed a porch in the rain / his hair combed with water, then combed with it again."),
            ("wait", 2200), ("emote", "faogoli", "dots"), ("wait", 1200),   # the pause where you answer. You don't.
            ("say", "me", "shocked", "...Oh! Olayo!"),
            ("say", "faogoli", "laugh", "Late, like the rain. Again. Her mother brought two cups, the water and the brew / the boy drank the coffee first. The way that you did too."),
            ("say", "me", "laugh", "Olayo! That's slander, Ama."),
            ("say", "faogoli", "happy", "The girl said nothing. She laughed into her sleeve / fifty-four years, cucu, and she still won't let me leave."),
            ("say", "me", "happy", "Olayo, Ama! Olayo!"),
            ("wait", 900),
            ("say", "faogoli", "proud", "Good. You answered in the right places. Most answer in the wrong ones. Ina Faogöli does it on purpose."),
            ("say", "faogoli", "happy", "Come back when the cup is empty. The road gets shorter every time. That one is mine, not the ancestors'."),
            ("emote", "faogoli", "heart"), ("wait", 1400),
        ),
    },
    "faogoli_h7": {
        "who": ("faogoli",), "where": "village", "cam": (1068, 650),
        "trigger": "talk:faogoli", "when": (("hearts", 7), ("step", 2)), "pts": {"faogoli": 3}, "flag": "faogoli_pauses",
        "title": "Somebody keeps the pauses",
        "script": (
            ("light", "night"),
            ("prop", "lantern", 1026, 648),                      # a lamp on his step, the Löwatö across the square
            ("at", "faogoli", 1044, 649, "down"),
            ("at", "me", 1112, 722, "up"),
            ("walk", "me", 1068, 656, 1900), ("wait", 0), ("face", "me", "left"), ("face", "faogoli", "right"),
            ("say", "faogoli", "confused", "Cucu. Good, a young thumb. Nando left me his phone. He said: press the red one and talk. Which one is the red one?"),
            ("walk", "me", 1060, 652, 400), ("wait", 0), ("sfx", "click"), ("wait", 500),
            ("say", "me", "happy", "This one. There, it's recording. What does he want on it?"),
            ("say", "faogoli", "thinking", "A story, for when he's away. He's nineteen. At nineteen everyone is away, even at the table."),
            ("face", "faogoli", "down"), ("wait", 1200),
            ("say", "faogoli", "proud", "Long ago a sister and brother were fishing past the reef / when the storm put the stars out, and the dark was a thief."),
            ("wait", 1400),                                      # this time you know where the pause is
            ("say", "me", "thinking", "Olayo, Ama."),
            ("face", "faogoli", "right"), ("wait", 900), ("face", "faogoli", "down"),
            ("say", "faogoli", "happy", "They called till their voices broke, and out of the black / came a voice: 'Olayo! Here!' And the island called back."),
            ("wait", 1000),
            ("say", "me", "starstruck", "Olayo! Here!"),
            ("wait", 2600),                                      # nobody says anything; the sea does
            ("sfx", "splash"), ("wait", 1200),
            ("face", "faogoli", "right"),
            ("say", "faogoli", "thinking", "Hear that? Nothing going into the phone now. Only the sea, and you. The phone keeps the words. Somebody has to keep the pauses."),
            ("say", "faogoli", "laugh", "When Nando plays it, he'll hear an old man, and then a Jakarta voice answering. He'll laugh. Then one day he'll answer too."),
            ("say", "me", "nervous", "Should I stop it? The red one again?"),
            ("say", "faogoli", "happy", "Stop it. Some of tonight should stay out here, with us."),
            ("sfx", "click"),
            ("face", "me", "down"), ("face", "faogoli", "down"),
            ("wait", 2400),                                      # two people under one lamp, not talking
            ("say", "faogoli", "laugh", "Ama Dodo says it was a very loud goat. Don't tell Nando. The phone doesn't need everything."),
            ("emote", "faogoli", "heart"), ("wait", 1400),
        ),
    },

    # ================================================================ Ama Yasokhi and his household
    "yasokhi_h4": {
        "who": ("yasokhi", "ina_yasokhi", "rozi", "lina"), "where": "village", "cam": (650, 492),
        "trigger": "talk:yasokhi", "when": (("hearts", 4), ("step", 1)), "pts": {"yasokhi": 2}, "flag": "yasokhi_paper",
        "title": "Sunday, seven o'clock",
        "script": (
            ("light", "dusk"),
            ("prop", "chair", 652, 494),
            ("at", "yasokhi", 652, 497, "down"), ("hold", "yasokhi", "letter"),   # the newspaper. Upside down.
            ("at", "ina_yasokhi", 626, 495, "right"), ("hold", "ina_yasokhi", "pouch"),   # weaving a Kawöla
            ("at", "lina", 678, 498, "left"), ("at", "rozi", 692, 502, "left"),   # Batam on the phone
            ("wait", 900),
            ("say", "lina", "happy", "Papa! It's me, Lina. I'm doing my rounds. Kakek's pulse is very old but still going."),
            ("say", "rozi", "proud", "Beep! Papa, this week I'm going to be a ship. A big one. With you on it. Beep."),
            ("at", "me", 606, 572, "up"), ("hold", "me", "basket"),
            ("walk", "me", 640, 520, 1900), ("wait", 0), ("face", "me", "up"),
            ("face", "ina_yasokhi", "down"),
            ("say", "ina_yasokhi", "happy", "Sit, sit. Shh. Sunday, seven o'clock, Batam's on the line. Eggs on the step. Thank you."),
            ("hold", "me", ""), ("prop", "basket", 628, 514), ("sfx", "collect"),
            ("say", "me", "thinking", "Who's the pouch for, Ina?"),
            ("say", "ina_yasokhi", "thinking", "Whoever leaves next. There's always a next. I keep one ready, like rice."),
            ("face", "ina_yasokhi", "right"),
            ("wait", 1400), ("sfx", "whoosh"), ("wait", 1400),   # he turns a page he isn't reading
            ("say", "me", "thinking", "Ama. Your paper's upside down."),
            ("say", "yasokhi", "proud", "In my day the news was the right way up. Now it's this way. I'm keeping up."),
            ("say", "lina", "happy", "Papa says hello to Nenek Ina. And to the farmer! Papa, the line's going crackly..."),
            ("wait", 1200),
            ("hold", "yasokhi", ""), ("face", "yasokhi", "right"),   # the paper comes down
            ("say", "yasokhi", "nervous", "Does he say hello to anyone else?"),
            ("wait", 1600),
            ("say", "lina", "confused", "He said 'tell Kakek the roof', and then it went. Just went. Is 'the roof' a code?"),
            ("face", "yasokhi", "up"), ("wait", 2400),           # an old carpenter looks at his own roof
            ("say", "ina_yasokhi", "thinking", "'Tell Kakek the roof.' Four words. That's four more than last Sunday."),
            ("walk", "yasokhi", 668, 508, 900), ("wait", 0), ("face", "yasokhi", "left"),
            ("say", "yasokhi", "happy", "Farmer. Sit in that chair. I made it for Ferry when he was ten. Somebody should sit in it on a Sunday."),
            ("walk", "me", 652, 497, 1000), ("wait", 0), ("face", "me", "down"),
            ("say", "rozi", "happy", "Beep. The farmer's in Papa's chair. This week I'm going to be a chair. Beep."),
            ("emote", "yasokhi", "heart"), ("emote", "ina_yasokhi", "music"), ("wait", 1400),
        ),
    },
    "yasokhi_h7": {
        "who": ("yasokhi", "rozi"), "where": "village", "cam": (624, 474),
        "trigger": "talk:yasokhi", "when": (("hearts", 7), ("step", 2), ("noflag", "yasokhi_softened"), ("noflag", "yasokhi_leak_louder")),
        "pts": {"yasokhi": 3}, "flag": "yasokhi_leak",
        "title": "The leak he lets leak",
        "script": _YASOKHI_H7_PLAIN,
    },
    "yasokhi_h7_louder": {
        "who": ("yasokhi", "rozi"), "where": "village", "cam": (624, 474),
        "trigger": "talk:yasokhi", "when": (("hearts", 7), ("step", 2), ("flag", "yasokhi_softened"), ("noflag", "yasokhi_leak")),
        "pts": {"yasokhi": 3}, "flag": "yasokhi_leak_louder",
        "title": "The leak he lets leak",
        "script": _YASOKHI_H7_LOUDER,
    },

    # ================================================================ Ama Dodo and little Dodo
    "dodo_h4": {
        "who": ("dodo", "dodo_kid"), "where": "village", "cam": (330, 708),
        "trigger": "talk:dodo", "when": (("hearts", 4), ("step", 1)), "pts": {"dodo": 2}, "flag": "dodo_swell",
        "title": "The swell, felt at the knees",
        "script": (
            ("light", "dusk"),                                   # before the sun is up
            ("at", "dodo_kid", 300, 731, "up"),                  # on the jetty, legs dangling
            ("at", "dodo", 348, 702, "left"),
            ("at", "me", 404, 726, "left"),
            ("walk", "me", 364, 708, 1300), ("wait", 0), ("face", "me", "left"),
            ("say", "dodo", "thinking", "Farmer. Shoes off. The sea doesn't like shoes. Neither does my wife's floor."),
            ("walk", "dodo", 330, 700, 1400), ("walk", "me", 312, 704, 1900), ("wait", 0),
            ("face", "dodo", "left"), ("face", "me", "left"), ("sfx", "splash"),
            ("say", "dodo", "thinking", "Close your eyes. Don't look at the water, water lies to eyes. Listen with your knees."),
            ("wait", 2600), ("sfx", "splash"), ("wait", 1400),
            ("say", "me", "nervous", "I feel... wet. Cold. Something just touched my foot."),
            ("say", "dodo", "laugh", "A fish. Ignore him, he's nosy. Again. Out, and back. Out, and back. Which way does it lean?"),
            ("wait", 2800), ("sfx", "splash"), ("wait", 700), ("emote", "me", "idea"), ("wait", 500),
            ("say", "me", "shocked", "It pulls out, then back. And every time, a little bit... that way. Left."),
            ("say", "dodo", "proud", "South-west. Tomorrow the sea says no. The sea decides, but it tells you first, if you stand still long enough."),
            ("say", "dodo", "thinking", "My father taught me that on the turtle beach. Standing just like this. He never said one word more than he needed."),
            ("say", "dodo_kid", "laugh", "Papa! Why are you only in up to your knees? You're always only in up to your knees!"),
            ("wait", 1000),
            ("face", "dodo", "down"),
            ("say", "dodo", "nervous", "The swell is felt in the knees, Ridho. Everybody knows that. Go and fold the net."),
            ("emote", "dodo_kid", "music"), ("walk", "dodo_kid", 372, 740, 1800),
            ("light", "day"),                                    # the sun comes up over Talewu
            ("walk", "dodo", 346, 704, 1300), ("walk", "me", 332, 712, 1500), ("wait", 0),
            ("face", "dodo", "left"), ("face", "me", "right"), ("face", "dodo_kid", "up"),
            ("hold", "dodo", "fish"), ("wait", 500),
            ("say", "dodo", "happy", "Your grandfather got the first fish every Friday. He never once stood in the water for it."),
            ("hold", "dodo", ""), ("hold", "me", "fish"), ("sfx", "collect"),
            ("say", "dodo", "laugh", "You did. So you get the second fish. The second one is the honest one. The first is for showing off."),
            ("emote", "me", "sparkle"), ("wait", 1400),
        ),
    },
    "dodo_h7": {
        "who": ("dodo", "dodo_kid"), "where": "village", "cam": (250, 786),
        "trigger": "talk:dodo", "when": (("hearts", 7), ("step", 2)), "pts": {"dodo": 3}, "flag": "dodo_turtle_dark",
        "title": "Lamps out for the turtles",
        "script": (
            ("light", "night"),
            ("at", "dodo", 300, 758, "down"), ("hold", "dodo", "lantern"),
            ("at", "dodo_kid", 314, 764, "down"),
            ("at", "me", 290, 748, "down"),
            ("walk", "dodo", 232, 790, 2600), ("walk", "dodo_kid", 272, 776, 2600), ("walk", "me", 252, 782, 2600), ("wait", 0),
            ("face", "dodo", "left"), ("face", "me", "left"), ("face", "dodo_kid", "left"),
            ("say", "dodo", "thinking", "Here. Now the lamp goes out. Turtles climb toward the dark. A lamp tells them this beach is a road."),
            ("hold", "dodo", ""), ("sfx", "whoosh"), ("wait", 2600),   # dark
            ("say", "me", "nervous", "It's very dark. How long do we wait?"),
            ("say", "dodo", "happy", "Until they come, or the sun does. Either way, a good night."),
            ("wait", 2600), ("emote", "dodo_kid", "zzz"), ("wait", 1600),
            ("say", "me", "laugh", "Your captain's asleep on watch."),
            ("say", "dodo", "thinking", "Like his father at his age. My father let me sleep too. He woke me only for the turtles."),
            ("wait", 2600), ("sfx", "splash"), ("wait", 600), ("emote", "dodo", "exclaim"),
            ("say", "dodo", "shocked", "There. By the dark patch, left of the foam. See her head?"),
            ("say", "me", "confused", "Where? ...I can't see anything. Just foam."),
            ("wait", 1800), ("sfx", "splash"), ("wait", 1400),
            ("say", "dodo", "happy", "Gone. She looked at the beach and decided: not tonight. The sea decides. Turtles too."),
            ("say", "me", "sad", "We missed her."),
            ("say", "dodo", "thinking", "You didn't see her. She didn't see you. You were both here anyway. On this beach, that's enough."),
            ("wait", 1200), ("face", "dodo", "right"), ("wait", 1400),   # he looks at his sleeping son
            ("say", "dodo", "happy", "Some things you only get by sitting still in the dark. Fish. Turtles. Sons."),
            ("wait", 1000),
            ("say", "dodo", "laugh", "Ridho. Up, Kapten. Home."),
            ("say", "dodo_kid", "sleepy", "Siap, Kapten... Did it come? Did the turtle come?"),
            ("say", "dodo", "happy", "It came. You slept through it. Next year I'll wake you."),
            ("walk", "dodo", 296, 760, 2200), ("walk", "dodo_kid", 312, 766, 2200), ("walk", "me", 284, 752, 2200), ("wait", 0),
            ("hold", "dodo", "lantern"), ("sfx", "click"), ("wait", 1400),   # off the sand, the lamp comes back
        ),
    },
}
CUTS = localize("cuts_neighbours_elders.CUTS", CUTS)
