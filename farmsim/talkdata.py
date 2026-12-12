"""The villagers' words: see dialogue.py for the shape of each table.

Each group of villagers lives in its own module (talk_<group>.py); this one merges them into the five tables the
farm and the page read, and refuses two groups writing the same key.
"""
from . import talk_elders, talk_faith, talk_market, talk_neighbours, talk_outsiders, talk_road

GROUPS = (talk_neighbours, talk_elders, talk_market, talk_road, talk_faith, talk_outsiders)


def _merge(name: str) -> dict:
    out: dict = {}
    for g in GROUPS:
        part = getattr(g, name)
        clash = set(out) & set(part)
        assert not clash, f"{name}: {g.__name__} repeats {sorted(clash)}"
        out.update(part)
    return out


POOLS = _merge("POOLS")
KIDS = _merge("KIDS")
DISLIKES = _merge("DISLIKES")
CHOICES = _merge("CHOICES")
BANTER = _merge("BANTER")
