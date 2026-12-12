"""Cheats: island dishes typed in the More menu (or cheat("...") in the browser console) for testing and for fun (CHT)."""
import json

from farmsim.progress import CHEATS, FRIEND_PTS, LEVELS, Farm, meta
from farmsim.story import KEEPSAKES


def cheat(f, text):
    return json.loads(f.command(json.dumps({"cmd": "cheat", "text": text})))


def test_cht01_money_xp_and_level():
    f = Farm(seed=1)
    c = f.coins
    assert cheat(f, "harinake 5000")["ok"] and f.coins == c + 5000 and f.cheated
    assert cheat(f, "hambae nititi 5")["ok"] and f.level == 5 and any(e["type"] == "level" for e in f.events)
    assert cheat(f, "FAKHE 10")["ok"], "case doesn't matter"
    assert cheat(f, "hambae 99")["ok"] and f.level == len(LEVELS)


def test_cht02_shed_seeds_crops_and_keepsakes():
    f = Farm(seed=1)
    cheat(f, "ni'owuru 4")
    assert min(f.parts.values()) >= 4 and min(f.items.values()) >= 4
    cheat(f, "hambae 10")
    cheat(f, "lehendalo nifange")
    assert "vanilla" not in f.crops_open(), "heirlooms still need their keepsake"
    cheat(f, "nibini ogo")
    assert set(KEEPSAKES) <= set(f.keeps) and "vanilla" in f.crops_open()
    cheat(f, "gowi nifufu 6")
    assert all(f.seeds[c] >= 6 for c in f.crops_open())
    cheat(f, "harinake 500")
    assert json.loads(f.command(json.dumps({"cmd": "staff", "action": "hire", "who": "yuni"})))["ok"], "keepsakes include her promise"


def test_cht03_hearts_grow_ranch_and_fix():
    f = Farm(seed=1)
    assert cheat(f, "babae sari 7")["ok"] and f.hearts("sari") == 7
    assert cheat(f, "babae all")["ok"] and all(v == 10 * FRIEND_PTS for v in f.friends.values())
    assert "nobody" in cheat(f, "babae santa 3")["error"]
    b = f.houses[0].beds[0]
    cheat(f, "silio guro")
    assert b.days >= b.target_days and b.stage == "ripe"
    f.start_trouble(0, "burst_pipe", "problem")
    assert cheat(f, "gawu sivo")["ok"] and f.trouble is None and not f.repairs


def test_cht04_bad_input_and_save():
    f = Farm(seed=1)
    assert "unknown cheat" in cheat(f, "warp 9")["error"] and not f.cheated
    assert "not a number" in cheat(f, "harinake lots")["error"]
    assert set(cheat(f, "help")["cheats"]) == set(CHEATS) and not f.cheated, "asking for help isn't cheating"
    assert "unknown" in cheat(f, "coins 5")["error"], "the cheats are island dishes now"
    assert cheat(f, "gowi 3")["ok"] and cheat(f, "Gowi Nifufu 3")["ok"], "short or full name"
    cheat(f, "kofo-kofo")
    assert Farm(save=json.loads(f.save())).cheated and json.loads(f.state())["farm"]["cheated"]
    assert set(json.loads(meta())["cheats"]) == set(CHEATS)
