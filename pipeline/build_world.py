"""Dungeons, NPCs, questlines and achievements."""
import re, json, collections
from lib import fandom_pages, fandom_category, template_calls, template_params, strip_wiki, fandom_url, slug, write_out, now, LINK, REPORTS, OUT, SOURCES
from fmg import names
from build_bosses import MAJOR, AREA_FIXES
from gobluebro import parse_list

FANDOM = "Elden Ring Wiki on Fandom (CC BY-SA 3.0)"
GB = SOURCES["git"]["gobluebro"]["url"] + "@" + SOURCES["git"]["gobluebro"]["commit"][:10]
def nk(s): return re.sub(r"[^a-z0-9]", "", s.lower().replace("’", "'").replace("'s ", " "))
def load(name): return json.loads((OUT / f"{name}.json").read_text())["records"]

FAMILY = {10: "Legacy dungeon", 11: "Legacy dungeon", 12: "Underground", 13: "Legacy dungeon", 14: "Legacy dungeon", 15: "Legacy dungeon",
          16: "Legacy dungeon", 18: "Legacy dungeon", 19: "Legacy dungeon", 20: "Legacy dungeon", 21: "Legacy dungeon", 22: "Legacy dungeon",
          25: "Legacy dungeon", 28: "Legacy dungeon", 30: "Catacombs", 31: "Cave", 32: "Tunnel", 34: "Divine Tower", 35: "Legacy dungeon",
          39: "Legacy dungeon", 40: "Catacombs", 41: "Gaol", 42: "Forge", 43: "Cave"}
CATS = {"Legacy Dungeons": "Legacy dungeon", "Catacombs": "Catacombs", "Caves": "Cave", "Tunnels": "Tunnel", "Evergaols": "Evergaol",
        "Hero's Graves": "Hero's Grave", "Gaols": "Gaol", "Divine Towers": "Divine Tower", "Forges": "Forge"}
NOT_DUNGEONS = {"Roundtable Hold", "Spirit Shelter", "Cave of Knowledge"}  # hub / tutorial spaces

def dungeons(issues):
    place, _, dlc_place = names("PlaceName")
    graces = {nk(g["name"]): g for g in load("graces")}
    bosses = load("bosses")
    reg = {}
    for i, nm in place.items():
        if 10000 <= i < 50000 and i % 10 == 0 and (i // 1000) in FAMILY and nm not in NOT_DUNGEONS:
            t = FAMILY[i // 1000]
            if "Hero's Grave" in nm: t = "Hero's Grave"
            if nm.endswith("Tunnel") and t == "Divine Tower": t = "Tunnel"
            reg[nk(nm)] = {"name": nm, "type": t, "map": f"m{i // 1000:02d}_{(i // 10) % 100:02d}", "dlc": i // 1000 >= 20 and i // 1000 not in (30, 31, 32, 34, 35, 39), "sources": ["game-place-name"]}
        elif nm.endswith("Evergaol"):
            reg.setdefault(nk(nm), {"name": nm, "type": "Evergaol", "dlc": False, "sources": ["game-place-name"]})
    titles = {}
    for cat, t in CATS.items():
        for p in fandom_category(cat):
            if p.startswith("Category:") or p == cat or p in NOT_DUNGEONS: continue
            titles.setdefault(p, t)
    pages = fandom_pages(sorted(titles))
    for title, t in titles.items():
        pg = pages[title]
        if pg["missing"]: continue
        w = pg["wikitext"]
        if re.search(r"\{\{\s*cut\b|\[\[Category:Unused Content", w, re.I): continue
        ib = template_calls(w, r"Infobox[ _](?:Location|Evergaol|Dungeon|legacy dungeon)")
        prm = template_params(ib[0][1]) if ib else {}
        if strip_wiki(prm.get("type", "")).lower() == "grace": continue
        title = pg["title"]
        r = reg.setdefault(nk(title), {"name": title, "type": t, "dlc": bool(re.search(r"\{\{\s*(SotE|SOTE)\s*\}\}|shadow", w[:600] + prm.get("type", ""), re.I)), "sources": []})
        r["sources"].append("fandom-category")
        r["wiki"] = fandom_url(pg["title"]); r["wikiRevision"] = pg["revid"]
        r["_wikiRegion"] = strip_wiki(prm.get("region", ""))
    need = [r["name"] for r in reg.values() if "_wikiRegion" not in r]
    extra = fandom_pages(need)
    for r in reg.values():
        pg = extra.get(r["name"])
        if pg and not pg["missing"] and "_wikiRegion" not in r:
            ib = template_calls(pg["wikitext"], r"Infobox[ _](?:Location|Evergaol|Dungeon|legacy dungeon)")
            if ib: r["_wikiRegion"] = strip_wiki(template_params(ib[0][1]).get("region", ""))
            r.setdefault("wiki", fandom_url(pg["title"]))
    out = []
    for k, r in reg.items():
        g = graces.get(k)
        bz = [b for b in bosses if nk(b["location"]) == k]
        if g: area = g["area"]; how = "site-of-grace"
        elif bz: area = bz[0]["area"]; how = "boss-location"
        elif r.get("_wikiRegion"): area = AREA_FIXES.get(r["_wikiRegion"], r["_wikiRegion"]); how = "wiki-infobox"
        else: area = None; how = None
        region = MAJOR.get(area) if area else None
        if area and not region: region = MAJOR.get(r["name"]) or area
        if "game-place-name" not in r["sources"]: issues.append({"dungeon": r["name"], "issue": "Listed by Fandom category only (no matching in-game place name)"})
        if not region: issues.append({"dungeon": r["name"], "issue": "region unknown"})
        rec = {"id": "dungeon-" + slug(r["name"]), "name": r["name"], "type": r["type"], "region": region or "Unknown", "area": area or "Unknown",
               "dlc": r["dlc"], "sources": sorted(set(r["sources"])), "regionFrom": how,
               "bosses": [b["id"] for b in bz]}
        for f in ("map", "wiki"):
            if r.get(f): rec[f] = r[f]
        out.append(rec)
    return sorted(out, key=lambda x: (x["dlc"], x["region"], x["type"], x["name"]))

def npcs(issues):
    pg = fandom_pages(["NPCs"])["NPCs"]; w = pg["wikitext"]
    by_name = w[w.index("===Sorted by name==="):w.index("===Sorted by location===")]
    by_loc = w[w.index("===Sorted by location==="):w.index("==Friendly NPCs")]
    loc_of, cur, top = {}, None, None
    for line in by_loc.splitlines():
        h = re.match(r"(=+)\s*\[\[([^\]|]+)", line)
        if h:
            cur = h.group(2).strip()
            if len(h.group(1)) == 4: top = cur
            continue
        if line.lstrip().startswith(("*", "<", "{", "|")) and not re.match(r"[^|]+\.(png|jpg|webp)\|", line, re.I): continue
        m = LINK.search(line)
        if m: loc_of.setdefault(m.group(1).strip(), (cur, top))
    out = []
    for line in by_name.splitlines():
        if not line.startswith("*"): continue
        cut = "{{cut}}" in line.lower()
        m = LINK.search(line)
        if not m or cut: continue
        title = m.group(1).strip(); label = (m.group(3) or title).strip()
        area, top = loc_of.get(title, (None, None))
        dlc = top == "Realm of Shadow" or bool(re.search(r"\{\{\s*SOTE", line, re.I))
        rec = {"id": "npc-" + slug(title), "name": label, "dlc": dlc, "wiki": fandom_url(title), "sources": ["fandom-npcs"]}
        if area and area != "Realm of Shadow":
            rec["area"] = area; rec["region"] = MAJOR.get(area, area)
        elif dlc: rec["region"] = "Realm of Shadow"
        out.append(rec)
    have = {r["id"] for r in out}
    for title, (area, top) in loc_of.items():  # NPCs only listed in the location galleries (notably Realm of Shadow)
        rid = "npc-" + slug(title)
        if rid in have or title.startswith(("File:", "Category:")): continue
        dlc = top == "Realm of Shadow" or area == "Realm of Shadow"
        rec = {"id": rid, "name": title, "dlc": dlc, "wiki": fandom_url(title), "sources": ["fandom-npcs-gallery"]}
        if area and area != "Realm of Shadow": rec["area"] = area; rec["region"] = MAJOR.get(area, area)
        elif dlc: rec["region"] = "Realm of Shadow"
        out.append(rec); have.add(rid)
    ids = collections.Counter(r["id"] for r in out)
    return [r for i, r in enumerate(out) if ids[r["id"]] == 1 or out.index(r) == i], pg["revid"]

def quests(npc_recs):
    raw = parse_list("quests")
    out = []
    for q in raw:
        steps = [{"id": s["id"], "text": s["text"]} | ({"dlc": True} if s["isDLC"] and not q["isDLC"] else {}) for s in q["requirements"] if s["text"]]
        kind = "Ending" if q["name"].startswith("Ending:") else "NPC questline"
        related = [n["id"] for n in npc_recs if nk(n["name"].split(",")[0]) and nk(n["name"].split(",")[0]) in nk(q["name"])]
        out.append({"id": "quest-" + slug(q["name"]), "name": q["name"], "kind": kind, "dlc": q["isDLC"], "steps": steps, "npcs": related[:6],
                    "sources": ["gobluebro"], "sourceId": q["id"]})
    return out

def achievements(issues):
    pg = fandom_pages(["Achievements and Trophies"])["Achievements and Trophies"]
    rows = re.findall(r'data-row-id="(\d+)"\s*\|\s*\[\[File:[^\]]*\]\]\s*\|\|\s*(.*?)\s*\|\|\s*(.*?)\s*\|\|\s*(\w+)\s*\|\|\s*(\d+)', pg["wikitext"])
    bosses = load("bosses"); items = {nk(r["name"]): r["id"] for k in ("weapons", "spirit_ashes", "spells", "talismans") for r in load(k)}
    for r in load("spirit_ashes"): items.setdefault(nk(re.sub(r"\s*Ashes$", "", r["name"])), r["id"])
    gb = {nk(a["name"]): a for a in parse_list("achievements")}
    out = []
    for rid, name, desc, trophy, score in rows:
        nm = strip_wiki(name); d = strip_wiki(desc)
        rec = {"id": "ach-" + slug(nm), "name": nm, "description": d, "trophy": trophy, "gamerscore": int(score), "dlc": False, "sources": ["fandom-achievements"]}
        key = nk(re.sub(r"^Shardbearer\s+", "", nm)).rstrip("s")
        tb = [b["id"] for b in bosses if b.get("achievement") and key in nk(b["name"])]
        if d.startswith("Defeated"):
            rec["bosses"] = tb[:1]
            if not tb: issues.append({"achievement": nm, "issue": "boss achievement not linked to a boss record"})
        g = gb.get(nk(nm))
        if g:
            req = []
            for s in g["requirements"]:
                iid = items.get(nk(s["text"]))
                if iid: req.append(iid)
                else: issues.append({"achievement": nm, "issue": "requirement not matched to item", "text": s["text"]})
            rec["items"] = req; rec["sources"].append("gobluebro")
        out.append(rec)
    return out, pg["revid"]

COLLECTABLE_GROUPS = {"Cracked Pot": "Cracked Pot", "Ritual Pot": "Ritual Pot", "Perfume Bottle": "Perfume Bottle", "Hefty Cracked Pot": "Hefty Cracked Pot",
                      "Deathroot": "Deathroot", "Memory Stone": "Memory Stone", "Prattling Pates": "Prattling Pate"}
UPGRADE_PREFIX = re.compile(r"^(Golden Seed|Sacred Tear|Scadutree Fragment|Revered Spirit Ash)s?\s*[-–:]\s*(.*)$", re.S)

def collectibles(issues):
    """Per-pickup collectible locations (Gobluebro MIT lists)."""
    out = []
    def qty(text):
        m = re.search(r"\(x\s*(\d+)\)|\b(?:Purchase|Found|Find) (\d+)\b", text)
        if m: return int(m.group(1) or m.group(2))
        return int(m.group(1)) if m else 1
    for grp in parse_list("upgrades"):
        area = {"Nokstella, Eternal City": "Ainsel River", "Rauh Ancient Ruins": "Ancient Ruins of Rauh", "Belurat": "Belurat, Tower Settlement",
                "Character Creation": None}.get(grp["name"], grp["name"])
        for r in grp["requirements"]:
            m = UPGRADE_PREFIX.match(r["text"] or "")
            if not m: issues.append({"collectible": r["text"], "issue": "unrecognised upgrade entry"}); continue
            kind, where = m.group(1), m.group(2).strip()
            rec = {"id": "col-" + r["id"], "name": kind, "kind": kind, "quantity": qty(where), "where": where,
                   "dlc": grp["isDLC"] or r["isDLC"], "sources": ["gobluebro"]}
            if area: rec["area"] = area; rec["region"] = MAJOR.get(area, area)
            else: rec["region"] = "Character creation"; rec["keepsake"] = True
            out.append(rec)
    for grp in parse_list("collectables"):
        kind = COLLECTABLE_GROUPS.get(grp["name"])
        if not kind: continue
        for r in grp["requirements"]:
            t = r["text"] or ""
            rec = {"id": "col-" + r["id"], "name": kind if kind != "Prattling Pate" else f'Prattling Pate "{t}"', "kind": kind, "quantity": qty(t),
                   "where": t if kind != "Prattling Pate" else "", "dlc": grp["isDLC"] or r["isDLC"], "sources": ["gobluebro"]}
            for reg in sorted(set(MAJOR), key=len, reverse=True):
                if reg in t: rec["area"] = reg; rec["region"] = MAJOR[reg]; break
            out.append(rec)
    return out

def build():
    issues = []
    c = collectibles(issues)
    write_out("collectibles", {"meta": {"dataset": "collectibles", "generated": now(), "sources": {"gobluebro": GB},
              "license": "Location descriptions © Griffin Strayer and contributors, MIT License (Gobluebro/Elden-Ring-Checklist)."}, "records": c})
    d = dungeons(issues)
    n, npc_rev = npcs(issues)
    q = quests(n)
    a, ach_rev = achievements(issues)
    meta = lambda name, extra: {"dataset": name, "generated": now(), **extra}
    write_out("dungeons", {"meta": meta("dungeons", {"sources": {"game": "In-game place-name table (map IDs m10–m43, evergaol names)", "fandom": FANDOM + " — dungeon categories"},
                "license": "Dungeon names/map IDs are factual game identifiers; wiki links CC BY-SA 3.0."}), "records": d})
    write_out("npcs", {"meta": meta("npcs", {"sources": {"fandom": FANDOM + f" — NPCs (rev {npc_rev})"}, "license": "CC BY-SA 3.0, Elden Ring Wiki on Fandom contributors."}), "records": n})
    write_out("quests", {"meta": meta("quests", {"sources": {"gobluebro": GB}, "license": "Quest step text © Griffin Strayer and contributors, MIT License (Gobluebro/Elden-Ring-Checklist)."}), "records": q})
    write_out("achievements", {"meta": meta("achievements", {"sources": {"fandom": FANDOM + f" — Achievements and Trophies (rev {ach_rev})", "gobluebro": GB},
                "license": "CC BY-SA 3.0 (Fandom) / MIT (Gobluebro requirement lists)."}), "records": a})
    (REPORTS / "world.json").write_text(json.dumps({"generated": now(), "issues": issues}, indent=1, ensure_ascii=False))
    return d, n, q, a, issues

if __name__ == "__main__":
    d, n, q, a, issues = build()
    print("dungeons", len(d), collections.Counter((x["dlc"], x["type"]) for x in d))
    print("npcs", len(n), "dlc", sum(x["dlc"] for x in n), "with region", sum("region" in x for x in n))
    print("quests", len(q), "dlc", sum(x["dlc"] for x in q), "steps", sum(len(x["steps"]) for x in q))
    print("achievements", len(a))
    c = json.loads((OUT / "collectibles.json").read_text())["records"]
    agg = collections.defaultdict(lambda: [0, 0, 0])
    for x in c: agg[x["kind"]][0] += 1; agg[x["kind"]][1 if not x["dlc"] else 2] += x["quantity"]
    print("collectibles", {k: f"{v[0]} spots, base qty {v[1]}, dlc qty {v[2]}" for k, v in agg.items()}, "with region", sum("region" in x for x in c), "/", len(c))
    for i in issues: print("ISSUE", i)
