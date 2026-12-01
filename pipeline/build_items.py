"""Build item datasets from CyberGiant7 game-ID lists (MIT), verified by ID against in-game text,
with armor-set grouping and key items from the Elden Ring Wiki on Fandom (CC BY-SA 3.0)."""
import re, json, collections
from lib import git_source, load_json_any, write_out, now, fandom_pages, LINK, strip_wiki, fandom_url, slug, REPORTS, SOURCES
from fmg import names, split_id

J = lambda: git_source("cybergiant7") / "assets/json"
CG_SRC = SOURCES["git"]["cybergiant7"]["url"] + "@" + SOURCES["git"]["cybergiant7"]["commit"][:10]
FANDOM = "Elden Ring Wiki on Fandom (CC BY-SA 3.0)"

def nk(s): return re.sub(r"[^a-z0-9+]", "", s.lower().replace("é", "e").replace("’", "'"))

def game_name(hexid, fallback):
    """Prefer the exact in-game spelling for the same game ID; keep the dataset name when the game text disagrees materially."""
    try:
        kind, i = split_id(hexid)
    except KeyError:
        return fallback, None
    nm = names(kind)[0].get(i)
    if nm: return nm, True  # the in-game text for this exact ID is authoritative
    return fallback, None

def records(category, src_items, dlc, sub_key=None, sub_value=None, id_is_flag=False):
    out = []
    for hexid, v in src_items.items():
        if id_is_flag:
            name, verified = v["name"], None
            gid = int(hexid)
        else:
            name, verified = game_name(hexid, v["name"])
            gid = int(hexid, 16)
        r = {"id": f"{slug(category)}-{gid}", "gameId": gid, "name": name, "category": category, "dlc": dlc, "sources": ["cybergiant7"]}
        sub = v.get(sub_key) if sub_key else sub_value
        if sub: r["subcategory"] = sub
        if verified is True:
            r["verifiedName"] = "game-text"
            if nk(name) != nk(v["name"]): r["sourceName"] = v["name"]
        out.append(r)
    return out

def armor_sets():
    page = fandom_pages(["Armor Sets"])["Armor Sets"]
    text = page["wikitext"]
    sets = []
    for line in text.splitlines():
        m = re.match(r"\*\s*\[\[([^\]|]+)", line)
        if m and "Set" in m.group(1): sets.append((m.group(1).strip(), "{{cut}}" in line))
    pages = fandom_pages([s for s, _ in sets])
    out = {}
    for s, cut in sets:
        p = pages[s]
        if p["missing"] or cut: continue
        pieces = []
        for m in LINK.finditer(p["wikitext"]):
            t = m.group(1).strip()
            if t and not t.startswith(("File:", "Category:")): pieces.append(t)
        out[p["title"]] = {"pieces": pieces, "revid": p["revid"]}
    return out

def key_items():
    page = fandom_pages(["Key Items"])["Key Items"]
    text = page["wikitext"]
    start = text.index("==List of Key Items==")
    gallery_tab = text[start:]
    gallery_tab = gallery_tab[:gallery_tab.index("|-|", gallery_tab.index("|-|Gallery") + 5)] if "|-|Gallery" in gallery_tab else gallery_tab
    group, out = None, []
    for line in gallery_tab.splitlines():
        h = re.match(r"!\s*'''\s*\[\[([^\]|]+)(?:\|([^\]]*))?\]\]'''|!\s*'''([^']+)'''", line)
        if h: group = strip_wiki(h.group(0).lstrip("! ")).replace(" (SotE)", ""); continue
        m = re.match(r"[^|]+\.(?:png|jpg|webp)\s*\|\s*\[\[([^\]|]+)", line, re.I)
        if m and "#" not in m.group(1): out.append((group, m.group(1).strip()))
    return out, page["revid"]

def build():
    a = load_json_any(J() / "all_items.json"); d = load_json_any(J() / "dlc_items.json")
    alt = load_json_any(J() / "altered_armor.json")
    data = {}
    def add(key, recs): data.setdefault(key, []).extend(recs)
    for src, dlc in ((a, False), (d, True)):
        add("weapons", records("Weapon", src["armament"], dlc, "class"))
        add("armor", records("Armor", src["armor"], dlc, "category"))
        add("ashes_of_war", records("Ash of War", src["ashesOfWar"], dlc, "category"))
        add("spells", records("Spell", src["magic"], dlc, "category"))
        add("spirit_ashes", records("Spirit Ash", src["spiritAshes"], dlc))
        add("talismans", records("Talisman", src["talisman"], dlc))
    armor_alt = records("Armor", alt, False, "category")
    for r in armor_alt: r["altered"] = True
    dlc_alt = [r for r in armor_alt if r["gameId"] & 0x0FFFFFFF >= 5000000]  # no DLC altered pieces in source; flag stays base
    data["armor"] += armor_alt
    for r in data["weapons"]:
        sc = r.get("subcategory", "")
        r["group"] = "Shields" if "Shield" in sc else "Catalysts" if sc in ("Glintstone Staff", "Sacred Seal") else "Ranged" if sc in ("Light Bow", "Bow", "Greatbow", "Crossbow", "Ballista") else "Melee armaments"
    g = load_json_any(J() / "gestures.json")
    data["gestures"] = records("Gesture", g["gestures"], False) + records("Gesture", g["default"], False) + records("Gesture", d["gestures"], True)
    for r in data["gestures"][len(g["gestures"]):len(g["gestures"]) + len(g["default"])]: r["default"] = True
    data["cookbooks"] = records("Cookbook", load_json_any(J() / "cookbooks.json")["cookbooks"], False, id_is_flag=True) + records("Cookbook", d["cookbooks"], True, id_is_flag=True)
    data["bell_bearings"] = records("Bell Bearing", load_json_any(J() / "bell_bearings.json")["bell_bearings"], False, id_is_flag=True) + records("Bell Bearing", d["bell_bearings"], True, id_is_flag=True)
    data["crystal_tears"] = records("Crystal Tear", load_json_any(J() / "crystal_tears.json")["crystal_tears"], False) + records("Crystal Tear", d["crystal_tears"], True)
    data["whetblades"] = records("Whetblade", load_json_any(J() / "whetblades.json")["whetblades"], False, id_is_flag=True)
    data["graces"] = records("Site of Grace", load_json_any(J() / "graces.json")["graces"], False, "subcategory", id_is_flag=True) + records("Site of Grace", d["graces"], True, "subcategory", id_is_flag=True)
    from build_bosses import MAJOR, AREA_FIXES
    for r in data["graces"]:
        r["id"] = f"grace-{r['gameId']}"; r["flagType"] = "event-flag"
        area = AREA_FIXES.get(r.get("subcategory") or "Roundtable Hold", r.get("subcategory") or "Roundtable Hold")
        r["area"] = area; r["region"] = MAJOR[area]; r.pop("subcategory", None)
    for k in ("cookbooks", "bell_bearings", "whetblades"):
        for r in data[k]: r["flagType"] = "event-flag"
    # Cookbook names: normalise CyberGiant7's casing against the game text where an identical name exists.
    goods = {nk(v): v for v in names("GoodsName")[0].values()}
    for r in data["cookbooks"]:
        fixed = goods.get(nk(r["name"]))
        if fixed: r["name"] = fixed; r["verifiedName"] = "game-text"

    # Flag-keyed records: verify by exact name against in-game text (goods / place names).
    place_names = {nk(v) for v in names("PlaceName")[0].values()} | {nk(v) for v in names("NpcName")[0].values()}
    goods_names = {nk(v) for v in names("GoodsName")[0].values()}
    for k, pool in (("bell_bearings", goods_names), ("whetblades", goods_names), ("graces", place_names)):
        for r in data[k]:
            if nk(r["name"]) in pool: r["verifiedName"] = "game-text-by-name"
    import difflib
    place_full = sorted(set(names("PlaceName")[0].values()))
    corrections = []
    for r in data["graces"]:
        if r.get("verifiedName"): continue
        m = difflib.get_close_matches(r["name"], place_full, n=1, cutoff=0.88)
        if m: corrections.append((r["name"], m[0])); r["sourceName"] = r["name"]; r["name"] = m[0]; r["verifiedName"] = "game-text-corrected"
    # Armor sets (Fandom)
    sets = armor_sets()
    by_name = collections.defaultdict(list)
    for r in data["armor"]: by_name[nk(r["name"])].append(r)
    set_hits = 0
    for sname, s in sets.items():
        for piece in s["pieces"]:
            for r in by_name.get(nk(piece), []):
                if "set" not in r: r["set"] = sname; set_hits += 1
    # Key items (Fandom list; verified against in-game goods names)
    ki, ki_rev = key_items()
    goods_by = {}
    for gid, nm in names("GoodsName")[0].items(): goods_by.setdefault(nk(nm), gid)
    tools = {nk(v["name"]): (int(k, 16) & 0xFFFFFFF, False) for k, v in load_json_any(J() / "tools.json")["tools"].items()}
    tools.update({nk(v["name"]): (int(k, 16) & 0xFFFFFFF, True) for k, v in d["tools"].items()})
    separate = {nk(r["name"]) for k in ("cookbooks", "bell_bearings", "crystal_tears", "whetblades") for r in data[k]}
    dlc_goods = names("GoodsName")[2]
    key = []; ki_unverified = []
    seen = set()
    for group, title in ki:
        n = nk(title)
        if n in seen: continue
        seen.add(n)
        if n in separate or (group or "").lower() in ("crafting tools", "cookbooks", "bell bearings", "crystal tears", "whetblades"): continue
        gid = goods_by.get(n)
        r = {"id": "key-" + (str(gid) if gid else slug(title)), "gameId": gid, "name": title, "category": "Key Item",
             "subcategory": group or "Other", "dlc": bool(gid in dlc_goods) if gid else (n in {k for k, v in tools.items() if v[1]}),
             "sources": ["fandom-key-items"], "wiki": fandom_url(title)}
        if gid: r["verifiedName"] = "game-text"
        else: ki_unverified.append(title)
        key.append(r)
    data["key_items"] = key

    source_dupes = []
    for k, v in data.items():  # same game ID listed twice in the source (e.g. in both base and DLC files): keep first (base)
        seen_ids, keep = set(), []
        for r in v:
            if r["id"] in seen_ids: source_dupes.append((k, r["name"], r["dlc"])); continue
            seen_ids.add(r["id"]); keep.append(r)
        data[k] = keep
    meta = {"generated": now(), "sources": {"cybergiant7": CG_SRC, "fandom": FANDOM},
            "license": "Item names and game IDs are factual game identifiers (list compiled by CyberGiant7, MIT). Set membership and key-item lists: CC BY-SA 3.0, Elden Ring Wiki on Fandom contributors.",
            "notes": "Upgrade-level talismans (+1, +2, +3) are distinct items in-game and are listed separately."}
    report = {"generated": now(), "graceNameCorrections": corrections, "sourceDuplicatesRemoved": source_dupes, "armorSetsParsed": len(sets), "armorPiecesWithSet": set_hits,
              "keyItemsListed": len(ki), "keyItemsWithoutGameTextMatch": ki_unverified,
              "renamedToGameText": {k: [(r["sourceName"], r["name"]) for r in v if r.get("sourceName")] for k, v in data.items()},
              "unverifiedNames": {k: sum(1 for r in v if not r.get("verifiedName")) for k, v in data.items()}}
    for k, v in data.items():
        ids = collections.Counter(r["id"] for r in v)
        dup = [i for i, c in ids.items() if c > 1]
        assert not dup, (k, dup[:5])
        write_out(k, {"meta": {**meta, "dataset": k}, "records": v})
    (REPORTS / "items.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
    return data, report

if __name__ == "__main__":
    data, rep = build()
    for k, v in data.items():
        c = collections.Counter("dlc" if r["dlc"] else "base" for r in v)
        print(f"{k:14} total {len(v):4}  base {c['base']:4}  dlc {c['dlc']:4}")
    print("armor sets", rep["armorSetsParsed"], "pieces with set", rep["armorPiecesWithSet"])
    print("key items listed", rep["keyItemsListed"], "unverified", len(rep["keyItemsWithoutGameTextMatch"]), rep["keyItemsWithoutGameTextMatch"][:30])
    print("renamed", {k: len(v) for k, v in rep["renamedToGameText"].items() if v}); print("unverified names", rep["unverifiedNames"])
