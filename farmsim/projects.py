"""Village projects (a game layer, like crops.py): what the farm's money builds for Molaö and the coast.

Each project is funded in three stages, from a new pump to a water tower. A stage costs coins, needs a farm level,
and its patrons, the villagers who care most about it, count it as a friendship. Late-game money then has a goal
at every step, and the last pages of Grandpa's notebook ask for a share of it.
"""
from __future__ import annotations

from .i18n import localize

# id: title, patrons (villager ids), stages: (coins, level, title, one line about it, (patron, what they say when it's done))
PROJECTS = {
    "well": ("The village well", ("sari", "darto", "faogoli"), (
        (5000, 5, "A new pump on the old well", "No more cranking the handle at dawn: Bu Sari says her shoulders thank you.",
         ("sari", "The new pump! I filled two buckets before the rooster had finished. My shoulders send their thanks.")),
        (50000, 6, "Pipes to every yard", "Clean water at every back door in Molaö, and the queue at the well becomes a chat by the tap.",
         ("darto", "A tap in every yard. My bees found the new one before I did. They have taste, those bees.")),
        (200000, 8, "A water tower for Molaö", "A tank on stilts above the roofs, full through the driest kemarau.",
         ("faogoli", "Your grandfather carried water up this hill every morning for forty years. Now nobody has to.")))),
    "school": ("SD Molaö's school garden", ("ernita", "yuni", "yasokhi"), (
        (5000, 6, "Raised beds and seed", "Twenty children, one bed each, and a fierce contest over the biggest kangkung.",
         ("ernita", "Raised beds! The children have named every seedling already. One of them is called Pak Halawa.")),
        (50000, 6, "A little greenhouse with a PLC", "Kak Yuni wires it, Bu Guru Ernita teaches it: the class learns how machines think.",
         ("yuni", "A greenhouse with a PLC, in a primary school. I'll teach them ladder logic. Bu Guru says no shouting at relays.")),
        (200000, 8, "A science room", "Microscopes, a weather station and a shelf of books from Gawalo, for the whole school.",
         ("yasokhi", "Rozi looked at a drop of river water under the microscope and won't drink from Sungai Maö again. Lina wants to be a scientist now. Or a kite.")))),
    "church": ("Gereja Molaö's roof", ("lase", "yasokhi", "ndruru"), (
        (8000, 6, "Patch the leaks", "No more buckets in the aisle on Sunday: the choir sings dry.",
         ("lase", "Dry pews on Sunday! The choir sang so loud the buckets would have rattled, if we still needed any.")),
        (60000, 7, "New zinc over the nave", "A roof that still roars in the rain, but keeps every drop of it outside.",
         ("yasokhi", "New zinc on the church. Ina says the rain on it sounds like applause now, and she's not wrong.")),
        (250000, 9, "The bell tower", "A bell the whole valley hears, rung for weddings, for storms and for the boats coming home.",
         ("ndruru", "The bell rang this morning and every dog from here to Talewu answered. I'm writing it in every letter I carry.")))),
    "market": ("Pasar Molaö's market hall", ("mawar", "hendra", "sari", "jeremy"), (
        (10000, 6, "A roof over the stalls", "Ina Mawar's tarps retire: Monday market goes on, rain or shine.",
         ("mawar", "A roof over the stalls! Rain or shine, Pasar Senin goes on. And under a roof I hear every rumour twice.")),
        (70000, 7, "A cold counter", "Fish, milk and greens stay fresh till closing, and nobody sells at a loss by noon.",
         ("hendra", "A cold counter. Fresh till closing means fair prices all day. Good for the village; very good for business.")),
        (300000, 9, "A hall and a weigh-house", "Honest scales and a proper hall: buyers come from all along the coast.",
         ("jeremy", "A proper market hall! The best market hall in the world, I announced from the steps. Nobody asked, but they clapped.")))),
    "clinic": ("Puskesmas Molaö", ("rina", "zebua", "zalukhu"), (
        (10000, 7, "A first-aid room", "dr. Rina gets a room with a door, and the farmers get stitched up without a bus ride.",
         ("rina", "A room with a door! Splinters, stitches, sunburn: bring them all to me. And wear a hat, please.")),
        (70000, 7, "A vet corner for the ranchers", "Ita brings the calves in herself: the whole south road's animals are looked after.",
         ("zebua", "A vet corner! Ita carried the first calf in herself. From the whole Zebua family: thank you.")),
        (300000, 9, "An ambulance boat", "A fast boat at Talewu for the nights the road to Gawalo is too slow.",
         ("zalukhu", "An ambulance boat at Talewu. The fastest thing on the coast, the fishermen say. May it be needed rarely.")))),
    "harbour": ("Talewu harbour", ("dodo", "zalukhu", "hendra"), (
        (12000, 7, "A new slipway", "Ama Dodo hauls his boat up without the whole family pulling on the rope.",
         ("dodo", "A slipway! The boat comes up like butter on a hot plate. My son already wants to be its captain.")),
        (80000, 8, "An ice house for the catch", "Fish keeps on ice till market, so the boats sell it at a fair price.",
         ("zalukhu", "An ice house for the catch. The boats can wait for a fair price now, instead of selling in a hurry.")),
        (350000, 9, "A breakwater", "A wall of stone against the storm swell: the boats sleep safe in the bay.",
         ("hendra", "A breakwater! The boats sleep safe and the fish price climbs. Everyone wins. Me especially.")))),
    "road": ("The south road", ("halawa", "budi", "jeremy", "ndruru"), (
        (15000, 8, "Fill the potholes through Molaö", "Pak Halawa's bus stops rattling, and so do his passengers.",
         ("halawa", "No more potholes through Molaö! My passengers have stopped holding on to their teeth.")),
        (100000, 8, "A bridge over the Sungai Maö", "No more waiting for the river to drop after the rain: the road stays open all year.",
         ("budi", "A bridge over the Sungai Maö. Good roads are good business. For everyone, I suppose.")),
        (500000, 10, "Tar all the way to Gawalo", "Thirty-four smooth kilometres to the city, the airport and Nenek's gate.",
         ("halawa", "Tar all the way to Gawalo! Thirty years of potholes and now the bus purrs. Your Nenek is an hour away.")))),
}
PROJECTS = localize("projects.PROJECTS", PROJECTS)
PROJECT_PTS = 3                  # friendship points for each patron when a stage is funded (one heart); the last stage, twice
PROJECT_XP_K = 0.25              # xp per coin spent: building the village is how the farm grows, too
HARBOUR_FISH_K = (1.0, 1.1, 1.25, 1.5)   # the fish price by harbour stages done: the slipway, the ice house, the breakwater
