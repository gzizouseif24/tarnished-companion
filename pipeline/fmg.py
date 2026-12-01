"""In-game text (FMG XML dumps) lookup, used to verify names by game ID. Not redistributed."""
import re, html
from functools import lru_cache
from lib import git_source

MSG = "GameText/GR/data/INTERROOT_win64/msg/engUS"

def _parse(path):
    out = {}
    if not path.exists(): return out
    for m in re.finditer(r'<text id="(-?\d+)">(.*?)</text>', path.read_text(encoding="utf-8"), re.S):
        t = html.unescape(m.group(2)).strip()
        if t and t not in ("%null%", "[ERROR]") and not t.startswith("[ERROR]"): out[int(m.group(1))] = t
    return out

@lru_cache(None)
def names(kind):
    """kind: WeaponName, ProtectorName, AccessoryName, GoodsName, GemName, MagicName, NpcName, PlaceName."""
    base = _parse(git_source("carian") / MSG / f"{kind}.fmg.xml")
    dlc = {}
    for suf in ("_dlc01", "_dlc02"):
        dlc.update(_parse(git_source("impalers") / MSG / f"{kind}{suf}.fmg.xml"))
    merged = {**base, **dlc}
    return merged, set(base), set(dlc) - set(base)

KIND_BY_PREFIX = {0x0: "WeaponName", 0x1: "ProtectorName", 0x2: "AccessoryName", 0x4: "GoodsName", 0x8: "GemName"}

def split_id(hexid):
    v = int(hexid, 16)
    return KIND_BY_PREFIX[v >> 28], v & 0x0FFFFFFF
