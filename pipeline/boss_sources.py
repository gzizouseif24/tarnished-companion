"""Loaders for the boss-encounter registries (game-derived IDs)."""
import re
from lib import git_source, load_json_any

def gamearea():
    p = git_source("paramdex") / "ER/Names/GameAreaParam.txt"
    rows = {}
    for line in p.read_text(encoding="utf-8").splitlines():
        m = re.match(r"(\d+)\s+\[([^\]]+)\]\s*(.*)", line.strip())
        if m: rows[int(m.group(1))] = {"place": m.group(2).strip(), "name": m.group(3).strip()}
    return rows

def tga():
    base = git_source("tga") / "CheatTable/CheatEntries/Open - The Grand Archives - Elden Ring/Event Flags/Event Flag Manager/.cea"
    s = base.read_text(encoding="utf-8")
    out = []
    for sub, name, body in re.findall(r'\{category = "Bosses", subcategory = "([^"]+)", name = "([^"]+)", flags = \{(.*?)\n    \}\}', s, re.S):
        if sub == "TEST": continue
        flags = [int(f) for f in re.findall(r"^\s*FLAG\((\d+)", body, re.M)]
        out.append({"region": sub, "name": re.sub(r"\s*\|\s*Defeated$", "", name), "flags": flags})
    return out

def cybergiant7():
    d = load_json_any(git_source("cybergiant7") / "assets/json/bosses.json")
    return {int(k): v["name"] for k, v in d["bosses"].items()}
