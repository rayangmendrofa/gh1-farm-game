"""Languages for the sim's text: English is the source, the other languages are catalogs applied at import.

The worker calls load(lang, catalog) before it imports farmsim.progress, so every data table that ends with
    X = localize("module.X", X)
is translated once, where it is defined, and meta(), state(), the error messages and the story logic all read
one language. Runtime messages go through tr("harvest {crop} first", crop=...). In English (the default, and
what the tests run) localize() returns the very same object and tr() is str.format: nothing changes.

A catalog is {key(english): translation}; key() is the first 12 hex digits of the text's SHA-1 (UTF-8), the
same function tools/i18n_build.py uses. Missing or empty entries fall back to English.

The paths in i18n_schema.SCHEMA say which leaves of a table are text (see that module for the grammar).
"""
import hashlib

LANG = "en"
CAT = {}
LANGS = ("en", "id", "ms", "fil", "th")


def load(lang: str, cat: dict) -> None:
    """Switch the sim to `lang` with `cat` ({key: text}). Must run before the data modules are imported."""
    global LANG, CAT
    LANG, CAT = (lang or "en"), dict(cat or {})


def key(s: str) -> str:
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:12]


def L(s):
    """One string in the current language (English when there is no translation)."""
    if LANG == "en" or not s or not isinstance(s, str):
        return s
    return CAT.get(key(s)) or s


def tr(msg: str, **kw) -> str:
    """A runtime message: tr("harvest {crop} first", crop=name). Named {placeholders} only.
    A translation whose placeholders do not fit falls back to the English template."""
    s = L(msg)
    if not kw:
        return s
    try:
        return s.format(**kw)
    except (KeyError, IndexError, ValueError):
        return msg.format(**kw)


def trn(one: str, other: str, n, **kw) -> str:
    """A counted message: trn("{n} bag", "{n} bags", n). The catalog keys it by `other`; none of the target
    languages inflects nouns after a number, so a translation is one string."""
    if LANG == "en":
        return (one if n == 1 else other).format(n=n, **kw)
    return tr(other, n=n, **kw)


# ---------------------------------------------------------------- tables
def parse(path: str) -> list:
    """'*.scene.*#2' -> [('any',), ('key', 'scene', False), ('any',), ('pos', 2)]"""
    steps = []
    if path == "":
        return steps
    for seg in path.split("."):
        i = 0
        while i < len(seg) and seg[i] not in "#[":
            i += 1
        base, ops = seg[:i], seg[i:]
        if base == "*":
            steps.append(("any",))
        elif base.startswith("?"):
            steps.append(("key", base[1:], True))
        elif base:
            steps.append(("key", base, False))
        while ops:
            if ops[0] == "#":
                j = 1
                while j < len(ops) and ops[j].isdigit():
                    j += 1
                if j == 1:
                    raise ValueError(f"bad path {path!r}: '#' needs a number")
                steps.append(("pos", int(ops[1:j])))
                ops = ops[j:]
            elif ops[0] == "[":
                j = ops.index("]")
                steps.append(("filter", ops[1:j]))
                ops = ops[j + 1:]
            else:
                raise ValueError(f"bad path {path!r}")
    return steps


def _apply(node, steps, i, fn, ref, parent, pos, strict):
    if i == len(steps):
        if isinstance(node, str):
            return fn(node, ref, parent, pos)
        if strict and node is not None:
            raise TypeError(f"{ref}: a path ends on {type(node).__name__}, not text")
        return node
    st = steps[i]
    kind = st[0]
    if kind == "filter":                                 # [say]: only steps whose first item is "say"
        if isinstance(node, (list, tuple)) and node and node[0] == st[1]:
            return _apply(node, steps, i + 1, fn, ref, parent, pos, strict)
        return node
    if kind == "any":
        if isinstance(node, dict):
            for k in list(node):
                node[k] = _apply(node[k], steps, i + 1, fn, f"{ref}.{k}", node, k, strict)
            return node
        if isinstance(node, list):
            for j in range(len(node)):
                node[j] = _apply(node[j], steps, i + 1, fn, f"{ref}.{j}", node, j, strict)
            return node
        if isinstance(node, tuple):
            new = tuple(_apply(v, steps, i + 1, fn, f"{ref}.{j}", node, j, strict) for j, v in enumerate(node))
            return node if all(a is b for a, b in zip(new, node)) else new
        if strict:
            raise TypeError(f"{ref}: '*' on {type(node).__name__}")
        return node
    k = st[1]                                            # 'key' or 'pos'
    optional = kind == "key" and st[2]
    if isinstance(node, dict):
        if k not in node and isinstance(k, str) and k.isdigit() and int(k) in node:
            k = int(k)
        if k in node:
            node[k] = _apply(node[k], steps, i + 1, fn, f"{ref}.{k}", node, k, strict)
            return node
    elif isinstance(node, (list, tuple)):
        if isinstance(k, str) and k.isdigit():
            k = int(k)
        if isinstance(k, int) and -len(node) <= k < len(node):
            old = node[k]
            new = _apply(old, steps, i + 1, fn, f"{ref}.{k}", node, k, strict)
            if isinstance(node, list):
                node[k] = new
                return node
            return node if new is old else node[:k] + (new,) + node[k + 1:]
    if optional:
        return node
    if strict:
        raise KeyError(f"{ref}: no {k!r} here")
    return node


def walk(table_id: str, obj, fn, strict: bool = False, schema=None):
    """Call fn(text, ref, parent, pos) on every text leaf of the table and put back what it returns."""
    if schema is None:
        from .i18n_schema import SCHEMA as schema
    for path in schema.get(table_id, ()):
        obj = _apply(obj, parse(path), 0, fn, table_id, None, None, strict)
    return obj


def localize(table_id: str, obj):
    """The table in the current language. English: the identical object, untouched."""
    if LANG == "en":
        return obj
    return walk(table_id, obj, lambda s, ref, parent, pos: L(s))
