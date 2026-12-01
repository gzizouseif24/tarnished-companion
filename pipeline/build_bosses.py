"""Build the boss-encounter dataset.

Identity  : game boss-defeat event flags (TGA flag registry ∪ CyberGiant7 flags ∪ GameAreaParam rows).
Labels    : Fandom 'Bosses' encounter list + per-boss pages (CC BY-SA 3.0).
Output    : src/data/generated/bosses.json + pipeline/reports/bosses_match.json
"""
import re, json, collections
from lib import fandom_pages, template_calls, template_params, strip_wiki, fandom_url, slug, write_out, REPORTS, now, SOURCES
from boss_sources import gamearea, tga, cybergiant7
from fandom_boss_list import listed_encounters

MAJOR = {  # subregion -> major region (Fandom region hierarchy)
    "Limgrave": "Limgrave", "Stormhill": "Limgrave", "Stormveil Castle": "Limgrave", "Weeping Peninsula": "Weeping Peninsula",
    "Stranded Graveyard": "Limgrave", "Chapel of Anticipation": "Limgrave",
    "Liurnia of the Lakes": "Liurnia of the Lakes", "Bellum Highway": "Liurnia of the Lakes", "Moonlight Altar": "Liurnia of the Lakes",
    "Academy of Raya Lucaria": "Liurnia of the Lakes", "Caelid": "Caelid", "Greyoll's Dragonbarrow": "Caelid", "Dragonbarrow": "Caelid",
    "Redmane Castle": "Caelid", "Swamp of Aeonia": "Caelid", "Altus Plateau": "Altus Plateau", "Capital Outskirts": "Altus Plateau",
    "Leyndell, Royal Capital": "Leyndell", "Subterranean Shunning-Grounds": "Leyndell", "Mt. Gelmir": "Mt. Gelmir", "Volcano Manor": "Mt. Gelmir",
    "Forbidden Lands": "Mountaintops of the Giants", "Mountaintops of the Giants": "Mountaintops of the Giants", "Flame Peak": "Mountaintops of the Giants",
    "Consecrated Snowfield": "Consecrated Snowfield", "Miquella's Haligtree": "Miquella's Haligtree", "Crumbling Farum Azula": "Crumbling Farum Azula",
    "Leyndell, Capital of Ash": "Leyndell", "Leyndell, Ashen Capital": "Leyndell", "Underground": "Underground",
    "Siofra River": "Underground", "Nokron, Eternal City": "Underground", "Mohgwyn Palace": "Underground", "Ainsel River": "Underground",
    "Lake of Rot": "Underground", "Deeproot Depths": "Underground",
    "Gravesite Plain": "Gravesite Plain", "Belurat, Tower Settlement": "Gravesite Plain", "Castle Ensis": "Gravesite Plain",
    "Scadu Altus": "Scadu Altus", "Shadow Keep": "Scadu Altus", "Scaduview": "Scadu Altus", "Jagged Peak": "Jagged Peak",
    "Foot of the Jagged Peak": "Jagged Peak", "Charo's Hidden Grave": "Gravesite Plain", "Cerulean Coast": "Cerulean Coast",
    "Stone Coffin Fissure": "Cerulean Coast", "Abyssal Woods": "Abyssal Woods", "Rauh Base": "Rauh Base",
    "Ancient Ruins of Rauh": "Rauh Base", "Enir-Ilim": "Enir-Ilim",
}
AREA_NAMES = set(MAJOR)  # names treated as area-level (not a specific location) when choosing a boss location
MAJOR |= {
    # sub-areas used by the Sites of Grace list (several are specific dungeons, so they are not area-level names)
    "Ainsel River Main": "Underground", "Elphael, Brace of the Haligtree": "Miquella's Haligtree", "Stone Platform": "Leyndell",
    "Forbidden Lands": "Mountaintops of the Giants", "Ruin-Strewn Precipice": "Liurnia of the Lakes",
    "Shadow Keep, Church District": "Scadu Altus", "Specimen Storehouse": "Scadu Altus", "Midra's Manse": "Abyssal Woods",
    "Roundtable Hold": "Roundtable Hold",
}
AREA_FIXES = {"Forbiden Lands": "Forbidden Lands"}  # source typos
REGION_ORDER = ["Roundtable Hold", "Limgrave", "Weeping Peninsula", "Liurnia of the Lakes", "Caelid", "Altus Plateau", "Mt. Gelmir", "Leyndell",
                "Underground", "Mountaintops of the Giants", "Consecrated Snowfield", "Miquella's Haligtree", "Crumbling Farum Azula",
                "Gravesite Plain", "Scadu Altus", "Cerulean Coast", "Jagged Peak", "Abyssal Woods", "Rauh Base", "Enir-Ilim"]
# GameAreaParam rows whose ID differs from the defeat flag and are not mapped by tile prefix.
GA_ALIAS = {1044320340: 1044320800, 1052380800: 1252380800, 1052520800: 1252520800, 1054560800: 1254560800,
            1041520800: 1037510800}  # Lansseax second arena -> same defeat flag
# Registry-only encounters (not in TGA) that the game tracks with their own defeat flag.
EXTRA = {31000800: "Limgrave", 1034500800: "Liurnia of the Lakes"}
DLC_FLAG = re.compile(r"^(2\d{7}|4\d{7}|20\d{8})$")

def norm(s): return re.sub(r"[^a-z0-9]", "", s.lower().replace("’", "'"))
def words(s): return set(re.findall(r"[a-z0-9]+", s.lower())) - {"the", "of", "and", "duo", "boss", "a"}

def registry():
    ga, tg, cg = gamearea(), tga(), cybergiant7()
    enc = {}
    for t in tg:
        f = t["flags"][0]
        enc[f] = {"flag": f, "area": t["region"], "names": [t["name"]], "places": [], "gaIds": [], "src": ["tga"]}
    for f, reg in EXTRA.items():
        enc[f] = {"flag": f, "area": reg, "names": [], "places": [], "gaIds": [], "src": []}
    for f, nm in cg.items():
        if f in enc: enc[f]["names"].append(nm); enc[f]["src"].append("cybergiant7")
    unmatched = []
    for k, v in ga.items():
        f = GA_ALIAS.get(k, k)
        if f not in enc:
            pre = [x for x in enc if str(x)[:-3] == str(k)[:-3]]
            f = pre[0] if len(pre) == 1 else None
        if f is None: unmatched.append(k); continue
        e = enc[f]; e["gaIds"].append(k); e["places"].append(v["place"]); e["names"].append(v["name"]); e["src"].append("gamearea")
    for e in enc.values():
        e["src"] = sorted(set(e["src"])); e["dlc"] = bool(DLC_FLAG.match(str(e["flag"])))
    return enc, unmatched

def place_parts(p):
    if " - " in p: a, b = p.split(" - ", 1); return a.strip(), b.strip()
    return None, p.strip()

def match(enc, listed):
    """Greedy best-score assignment of Fandom list bullets to registry encounters."""
    cands = []
    for i, L in enumerate(listed):
        if L["game"] == "unmarked": continue
        ltxt = " ".join([L["label"]] + [t for t, _, _ in L["links"]])
        lw = words(ltxt); anchors = {a for _, a, _ in L["links"] if a}
        for f, e in enc.items():
            if e["dlc"] != (L["game"] == "dlc"): continue
            ew = set().union(*(words(n) for n in e["names"])) if e["names"] else set()
            nscore = len(lw & ew) / max(1, len(words(L["links"][0][0]) if L["links"] else lw))
            if nscore < 0.5: continue
            locs = {e["area"], MAJOR.get(e["area"], "")} | {x for p in e["places"] for x in place_parts(p) if x}
            locw = set().union(*(words(x) for x in locs))
            hw = words(L["heading"] or "") | set().union(*(words(a) for a in anchors)) if anchors else words(L["heading"] or "")
            lscore = len(hw & locw) / max(1, len(hw))
            if MAJOR.get(L["heading"], L["heading"]) == MAJOR.get(e["area"], e["area"]): lscore += 0.5
            if any(norm(a) and any(norm(a) in norm(p) for p in locs) for a in anchors): lscore += 1
            cands.append((nscore * 2 + lscore, i, f))
    cands.sort(reverse=True)
    used_l, used_f, pairs = set(), set(), {}
    for s, i, f in cands:
        if i in used_l or f in used_f or s < 1.4: continue
        used_l.add(i); used_f.add(f); pairs[f] = (i, s)
    return pairs


LEGACY = {"Stormveil Castle", "Academy of Raya Lucaria", "Leyndell, Royal Capital", "Leyndell, Ashen Capital", "Leyndell, Capital of Ash",
          "Volcano Manor", "Miquella's Haligtree", "Elphael, Brace of the Haligtree", "Crumbling Farum Azula", "Stone Platform",
          "Shadow Keep", "Specimen Storehouse", "Belurat, Tower Settlement", "Enir-Ilim", "Castle Ensis", "Stranded Graveyard",
          "Chapel of Anticipation", "Mohgwyn Palace", "Nokron, Eternal City", "Redmane Castle", "Castle Sol", "Caria Manor", "Midra's Manse"}

def site_kind(place, area):
    p = place or ""
    for key, kind in (("Evergaol", "Evergaol"), ("Catacombs", "Catacombs"), ("Hero's Grave", "Hero's Grave"), ("Side Tomb", "Catacombs"),
                      ("Hidden Path", "Catacombs"), ("Cave", "Cave"), ("Grotto", "Cave"), ("Hideaway", "Cave"), ("Tunnel", "Tunnel"),
                      ("Gaol", "Gaol"), ("Divine Tower", "Divine Tower"), ("Dragon's Pit", "Cave"), ("Fissure", "Dungeon"),
                      ("Shunning-Grounds", "Dungeon"), ("Precipice", "Dungeon"), ("Finger Birthing", "Dungeon")):
        if key in p: return kind
    if p in LEGACY or area in LEGACY: return "Legacy dungeon"
    return "Field"

def enemy_rows(wikitext):
    rows = []
    for _, body in template_calls(wikitext, r"Enemy table"):
        prm = template_params(body)
        pos = [v for k, v in prm.items() if k.startswith("_") and v.strip()]
        if pos and pos[0].strip() in ("row", "expanded row") and prm.get("zone"):
            rows.append({"zone": strip_wiki(prm["zone"]), "hp": strip_wiki(prm.get("hp", "")), "runes": strip_wiki(prm.get("runes", "")),
                         "drops": [d for d in (clean_drop(strip_wiki(x)) for x in re.split(r"<br\s*/?>|\n", prm.get("drops", ""))) if d]})
    return rows

def to_int(s):
    m = re.fullmatch(r"\s*([\d,]+)\s*", s or "")
    return int(m.group(1).replace(",", "")) if m else None

def infobox(wikitext, keys=()):
    """Choose the Boss/Enemy infobox with numeric runes that best matches the encounter location."""
    boxes = [template_params(b) for n, b in template_calls(wikitext, r"Infobox[ _](?:Boss|Enemy)")]
    boxes = [b for b in boxes if to_int(b.get("runes", "")) is not None]
    if len(boxes) <= 1: return boxes[0] if boxes else {}
    kw = set().union(*(words(k) for k in keys if k)) if keys else set()
    sc = sorted(((len(words(strip_wiki(b.get("location", "") + " " + b.get("title", ""))) & kw), i) for i, b in enumerate(boxes)), reverse=True)
    return boxes[sc[0][1]] if sc[0][0] > sc[1][0] else {}

def clean_drop(d):
    return re.sub(r"^[*#:\s]+", "", d).strip()

def best_row(rows, keys):
    kw = set().union(*(words(k) for k in keys if k)) if keys else set()
    scored = sorted(((len(words(r["zone"]) & kw), i) for i, r in enumerate(rows)), reverse=True)
    if scored and scored[0][0] > 0 and (len(scored) == 1 or scored[0][0] > scored[1][0]): return rows[scored[0][1]]
    return None

def clean_label(label):
    label = re.sub(r"\s*\((?:duo|Duo)\)\s*$", "", label).strip()
    label = re.sub(r"\s+x2$", " (duo)", label)
    return label

def build():
    enc, ga_unmatched = registry()
    listed = listed_encounters()
    pairs = match(enc, listed)
    bosses_page = fandom_pages(["Bosses"])["Bosses"]["wikitext"]
    ach_block = bosses_page[bosses_page.index("===Achievement bosses==="):bosses_page.index("==List of bosses")]
    ach_titles = [m.group(1).strip() for m in re.finditer(r"^\* \[\[([^\]|#]+)", ach_block, re.M)]
    from lib import fandom_category
    remembrance = set(fandom_category("Remembrance bosses")); shard = set(fandom_category("Shardbearers"))
    page_titles = sorted({t for L in listed for t, _, _ in L["links"]})
    pages = fandom_pages(page_titles)
    def resolved(t): return pages[t]["title"] if t in pages and not pages[t]["missing"] else t

    out, issues = [], []
    primary_use = collections.Counter(listed[i]["links"][0][0] for i, _ in pairs.values() if listed[i]["links"])
    primary_use.update(L["links"][0][0] for i, L in enumerate(listed) if L["game"] != "unmarked" and L["links"] and i not in {j for j, _ in pairs.values()})
    used_rows = collections.Counter()
    def enrich(rec, links, keys):
        rec["wiki"] = [fandom_url(resolved(t)) + (("#" + a.replace(" ", "_")) if a else "") for t, a, _ in links[:3]]
        primary = links[0][0] if links else None
        if not primary or pages.get(primary, {}).get("missing", True): return
        w = pages[primary]["wikitext"]; rows = enemy_rows(w); r = best_row(rows, keys) if rows else None
        rec["wikiRevision"] = pages[primary]["revid"]
        if r:
            rec["runes"] = to_int(r["runes"]); rec["hp"] = to_int(r["hp"]); rec["drops"] = r["drops"]; rec["enrichment"] = "fandom-location-row"
        elif primary_use[primary] == 1:  # page-wide infobox only when the page documents a single encounter
            ib = infobox(w, keys)
            if to_int(ib.get("runes", "")) is not None:
                rec["runes"] = to_int(ib.get("runes")); rec["hp"] = to_int(ib.get("hp", ""))
                rec["drops"] = [d for d in (clean_drop(strip_wiki(x)) for x in re.split(r"<br\s*/?>|\n", ib.get("drops", ""))) if d and d.lower() != "various"]
                rec["enrichment"] = "fandom-infobox"
        for k in ("runes", "hp"):
            if rec.get(k) is None: rec.pop(k, None)
        if not rec.get("drops"): rec.pop("drops", None)
        rec["_links"] = links

    for f, e in sorted(enc.items(), key=lambda x: (x[1]["dlc"], MAJOR.get(x[1]["area"], x[1]["area"]), x[1]["area"])):
        L = listed[pairs[f][0]] if f in pairs else None
        place = None
        for p in e["places"]:
            a, b = place_parts(p)
            if b not in AREA_NAMES or a: place = b
            break
        if L and not place:
            anchors = [a for _, a, _ in L["links"] if a]; place = anchors[0] if anchors else L["heading"]
        if place in ("Hinterland",) and e["area"] == "Scaduview": pass
        name = clean_label(L["label"]) if L else e["names"][0]
        if e["area"] == "Underground" and L: e = {**e, "area": L["heading"]}
        rec = {"id": f"boss-{f}", "flag": f, "name": name, "region": MAJOR.get(e["area"], e["area"]), "area": e["area"],
               "location": place or e["area"], "site": site_kind(place, e["area"]), "dlc": e["dlc"],
               "sources": e["src"] + (["fandom-list"] if L else []), "verification": "game-flag" + ("+wiki" if L else ""),
               "gameNames": sorted(set(e["names"]))}
        if L: rec["wikiSection"] = L["heading"]
        enrich(rec, L["links"] if L else [], [place, e["area"]] + [x for p in e["places"] for x in place_parts(p) if x])
        if not L: issues.append({"flag": f, "issue": "No Fandom list entry; name/location from game registries only", "names": e["names"]})
        if f not in pairs: rec.setdefault("remembrance", False); rec.setdefault("shardbearer", False); rec.setdefault("achievement", False)
        out.append(rec)

    matched = {i for i, _ in pairs.values()}
    for i, L in enumerate(listed):
        if L["game"] == "unmarked" or i in matched: continue
        primary = L["links"][0][0]; w = pages.get(primary, {}).get("wikitext", "")
        rows = enemy_rows(w)
        region_rows = [r for r in rows if L["game"] == "dlc"] or [None]
        if primary == "Tibia Mariner": region_rows = [best_row(rows, [L["heading"]])]
        for r in region_rows:
            loc = r["zone"] if r else L["heading"]
            rec = {"id": "boss-wiki-" + slug(f"{primary}-{loc}"), "flag": None, "name": clean_label(L["label"]), "region": MAJOR.get(L["heading"], L["heading"]),
                   "area": L["heading"], "location": loc, "site": site_kind(loc, L["heading"]), "dlc": L["game"] == "dlc",
                   "sources": ["fandom-list"], "verification": "wiki-only", "gameNames": [], "wikiSection": L["heading"]}
            enrich(rec, L["links"], [loc])
            if r:
                rec["runes"] = to_int(r["runes"]); rec["hp"] = to_int(r["hp"]); rec["drops"] = r["drops"]; rec["enrichment"] = "fandom-location-row"
                for k in ("runes", "hp"):
                    if rec.get(k) is None: rec.pop(k)
            issues.append({"id": rec["id"], "issue": "Listed by Fandom but no boss-defeat flag in TGA/CyberGiant7/GameAreaParam"})
            out.append(rec)

    # ---- tags: match link targets exactly as written (redirects merge distinct encounters) ----
    def written_keys(links):
        ks = set()
        for t, a, _ in links:
            ks.add(t)
            if a: ks.add(f"{t} ({a})")
        return ks
    def tag(name, titles, overrides):
        hits = collections.defaultdict(list)
        for r in out:
            ks = written_keys(r.get("_links", []))
            for t in titles:
                if t in ks or t.rstrip("s") in ks: hits[t].append(r)
        for r in out: r[name] = False
        for t, rs in hits.items():
            if t in overrides: rs = [r for r in rs if r["flag"] == overrides[t]]
            if len(rs) > 1:
                unanchored = [r for r in rs if t in {x for x, a, _ in r["_links"] if not a}]
                if len(unanchored) == 1: rs = unanchored
            if len(rs) != 1: issues.append({"issue": f"ambiguous {name} tag", "title": t, "candidates": [r["id"] for r in rs]}); continue
            rs[0][name] = True
        for t in titles:
            if t not in hits: issues.append({"issue": f"{name} title not matched", "title": t})
    # Pages covering several encounters: the remembrance belongs to one specific fight.
    tag("remembrance", [t for t in remembrance if t != "Remembrance Bosses"],
        {"Godfrey, First Elden Lord": 11050800, "Divine Beast Dancing Lion": 20000800, "Starscourge Radahn": 1252380800})
    tag("shardbearer", [t for t in shard if not t.startswith("Shardbearer")], {})
    for r in out:  # data-driven tags from drops (union with category tags)
        drops = " ".join(r.get("drops", []))
        if re.search(r"\bRemembrance of\b", drops): r["remembrance"] = True
        if re.search(r"Great Rune", drops): r["shardbearer"] = True
    tag("achievement", ach_titles, {})
    for r in out: r.pop("_links", None)
    unmarked = [{"label": L["label"], "page": L["links"][0][0] if L["links"] else None} for L in listed if L["game"] == "unmarked"]
    ids = collections.Counter(r["id"] for r in out)
    dup = [k for k, v in ids.items() if v > 1]
    assert not dup, dup
    for r in out:
        assert r["name"] and r["region"] and r["location"], r
    meta = {"dataset": "bosses", "version": 1, "generated": now(),
            "identity": "One record per boss encounter. Primary key is the game's boss-defeat event flag where one exists.",
            "sources": {k: SOURCES["git"][k]["url"] + "@" + SOURCES["git"][k]["commit"][:10] for k in ("tga", "cybergiant7", "paramdex")} |
                       {"fandom": "https://eldenring.fandom.com/wiki/Bosses (CC BY-SA 3.0)"},
            "license": "Encounter names/locations are factual game data; wiki-derived fields (drops, runes, HP, links) are CC BY-SA 3.0, Elden Ring Wiki on Fandom contributors."}
    write_out("bosses", {"meta": meta, "records": out})
    REPORTS.mkdir(exist_ok=True)
    (REPORTS / "bosses.json").write_text(json.dumps({"generated": now(), "registry": len(enc), "fandomListed": {g: sum(L["game"] == g for L in listed) for g in ("base", "dlc", "unmarked")},
        "matched": len(pairs), "gameAreaUnmatched": ga_unmatched, "issues": issues, "excludedUnmarked": unmarked}, indent=1, ensure_ascii=False))
    return out, issues

if __name__ == "__main__":
    out, issues = build()
    c = collections.Counter(("dlc" if r["dlc"] else "base", r["verification"]) for r in out)
    print(len(out), dict(c))
    print("enrichment", collections.Counter(r.get("enrichment", "none") for r in out))
    for i in issues: print("ISSUE", i)
