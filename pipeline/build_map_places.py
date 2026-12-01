"""Place dungeons and NPCs (first/initial location) on the world map. Runs after build_world.py and build_map.py.

Dungeons: exact match in CreateDDy dungeon/evergaol positions (MIT) -> same-name Site of Grace ->
          centre of the graces inside that dungeon (legacy dungeons such as Stormveil Castle).
NPCs:     first location in the NPC's wiki infobox (CC BY-SA). Placed only when it names a specific place
          on the map: a Site of Grace, a dungeon, a sub-area with its own graces, or a place whose graces are
          named after it ("Redmane Castle" -> "Redmane Castle Plaza"). Regions and large areas are not pinned.
Unplaced records keep no position and are listed in pipeline/reports/map_places.json.
"""
import json, re, urllib.parse
from lib import OUT, REPORTS, SOURCES, git_source, fandom_pages, template_calls, template_params, strip_wiki, LINK, now
from build_bosses import MAJOR

def nk(s): return re.sub(r"[^a-z0-9]", "", s.lower().replace("’", "'").replace("'s ", " "))

# Too broad to pin an NPC on: regions and large areas.
REGION_LEVEL = {nk(x) for x in set(MAJOR.values()) | {
    "Stormhill", "Bellum Highway", "Moonlight Altar", "Greyoll's Dragonbarrow", "Dragonbarrow", "Capital Outskirts", "Swamp of Aeonia",
    "Forbidden Lands", "Flame Peak", "Siofra River", "Ainsel River", "Ainsel River Main", "Lake of Rot", "Deeproot Depths", "Realm of Shadow",
    "Lands Between", "Scaduview", "Foot of the Jagged Peak", "Charo's Hidden Grave", "Rauh Base", "Underground", "Sites of Grace", "Limgrave (west)",
    "Liurnia of the Lakes (west)", "Weeping Peninsula"}}

def project_factory():
    from build_map import solve3, image_dims  # reuse the calibrated transforms
    import build_map
    return build_map

def createddy_points():
    """name -> list of (layer, raw x, raw y, kind) from CreateDDy location files."""
    D = git_source("createddy") / "DATA"
    out = {}
    for f, kind in (("locations/dungeons.json", "dungeon"), ("locations/evergaols.json", "evergaol")):
        for layer, regs in json.load(open(D / f, encoding="utf-8")).items():
            for lst in (regs.values() if isinstance(regs, dict) else [regs]):
                for p in lst: out.setdefault(nk(p["name_en"]), []).append((layer, p["x"], p["y"], kind))
    return out

def main():
    graces = json.loads((OUT / "graces.json").read_text())["records"]
    report = json.loads((REPORTS / "map.json").read_text())
    cal = SOURCES["maps"]["calibration"]["dlc"]
    # Recover the surface transform from a placed grace pair is not possible; reuse build_map's fit directly.
    import build_map
    fit = fit_surface(build_map)
    def project(layer, x, y):
        if layer == "dlc": return round(cal["scale"] * x + cal["tx"]), round(cal["scale"] * y + cal["ty"])
        cx, cy = fit
        return round(cx[0]*x + cx[1]*y + cx[2]), round(cy[0]*x + cy[1]*y + cy[2])

    # ---- gazetteer: place name -> map position ----
    gaz = {}   # key -> list of candidate places (several when a name repeats, e.g. two "Artist's Shack")
    def add(name, pos, src, region=None):
        lst = gaz.setdefault(nk(name), [])
        if not any(e["x"] == pos["x"] and e["y"] == pos["y"] for e in lst):
            lst.append({**pos, "place": name, "src": src, "region": region})
    for g in graces: add(g["name"], {"layer": g["map"]["layer"], "x": g["map"]["x"], "y": g["map"]["y"]}, "grace", g["region"])
    cdd = createddy_points()
    by_area = {}
    for g in graces: by_area.setdefault(nk(g["area"]), []).append(g)

    # ---- dungeons ----
    dpath = OUT / "dungeons.json"; ddata = json.loads(dpath.read_text())
    d_unplaced = []
    for d in ddata["records"]:
        d.pop("map", None)
        key = nk(d["name"]); pos = None
        opts = [o for o in cdd.get(key, []) if (o[0] == "dlc") == d["dlc"]]
        if len(opts) >= 1:
            layer, x, y, _ = opts[0]; X, Y = project(layer, x, y); pos = {"layer": layer, "x": X, "y": Y, "how": "position data"}
        elif len(gaz.get(key, [])) == 1 and gaz[key][0]["src"] == "grace":
            g = gaz[key][0]; pos = {"layer": g["layer"], "x": g["x"], "y": g["y"], "how": "Site of Grace of the same name"}
        elif by_area.get(key):
            gs = by_area[key]; layer = gs[0]["map"]["layer"]
            gs = [g for g in gs if g["map"]["layer"] == layer]
            pos = {"layer": layer, "x": round(sum(g["map"]["x"] for g in gs) / len(gs)), "y": round(sum(g["map"]["y"] for g in gs) / len(gs)),
                   "how": f"centre of its {len(gs)} Sites of Grace"}
        if pos:
            if pos["layer"] == "dlc": pos["approx"] = True
            d["map"] = pos; add(d["name"], {k: pos[k] for k in ("layer", "x", "y")}, "dungeon", d["region"])
        else: d_unplaced.append(d["name"])
    dpath.write_text(json.dumps(ddata, ensure_ascii=False, indent=1) + "\n")

    # ---- NPCs: first listed location ----
    npath = OUT / "npcs.json"; ndata = json.loads(npath.read_text())
    titles = [urllib.parse.unquote(n["wiki"].split("/wiki/")[1]).replace("_", " ") for n in ndata["records"]]
    pages = fandom_pages(titles)
    regions = REGION_LEVEL - {nk(d["name"]) for d in ddata["records"] if d["type"] == "Legacy dungeon"}  # e.g. Enir-Ilim is specific enough
    # sub-areas with their own graces (e.g. Castle Morne) -> centre of those graces
    for key, gs in by_area.items():
        if key in regions or key in gaz: continue
        layer = gs[0]["map"]["layer"]; gs = [g for g in gs if g["map"]["layer"] == layer]
        add(gs[0]["area"], {"layer": layer, "x": round(sum(g["map"]["x"] for g in gs) / len(gs)), "y": round(sum(g["map"]["y"] for g in gs) / len(gs))}, "area", gs[0]["region"])
    def first_segment(raw):
        return next((s for s in re.split(r"<br\s*/?>|;|\n|^\s*[*#]|\s[*#]\s", raw) if strip_wiki(s).strip(" *#")), raw)

    names = sorted(gaz, key=len, reverse=True)
    n_unplaced = []
    for n, t in zip(ndata["records"], titles):
        n.pop("map", None); n.pop("firstLocation", None)
        pg = pages.get(t); raw = None
        if pg and not pg["missing"]:
            for _, body in template_calls(pg["wikitext"], r"Infobox[ _][^|}\n]+"):
                prm = template_params(body)
                raw = next((prm[k] for k in ("location", "locations", "found") if prm.get(k)), None)
                if raw: break
        if not raw: n_unplaced.append({"name": n["name"], "reason": "no location on wiki page"}); continue
        first = first_segment(raw)
        text = re.sub(r"[†‡]|-->|<!--", "", strip_wiki(first)).strip(" *#")
        n["firstLocation"] = text
        def pick(k):
            """The unique place for a key, or the one in the NPC's region when the name repeats."""
            c = gaz.get(k, [])
            if len(c) == 1: return c[0]
            same = [e for e in c if n.get("region") and e["region"] == n.get("region")]
            return same[0] if len(same) == 1 else None
        hit = None
        for m in LINK.finditer(first):  # linked place pages first
            k = nk(m.group(1))
            if k in gaz and k not in regions and pick(k): hit = pick(k); break
        if not hit:
            k = nk(text)
            hit = pick(k) if k not in regions else None
        if not hit:  # a known place name mentioned inside the text, e.g. "South of Dragon-Burnt Ruins"
            hit = next((pick(k) for k in names if len(k) > 5 and k in nk(text) and k not in regions and pick(k)), None)
        if not hit:  # a place whose graces are named after it, e.g. "Redmane Castle" -> "Redmane Castle Plaza"
            for part in [text] + [x.strip() for x in re.split(r",|\(", text)]:
                k = nk(part)
                if len(k) < 6 or k in regions: continue
                inside = [g for g in graces if nk(g["name"]).startswith(k) and nk(g["name"]) != k]
                if inside and len({g["map"]["layer"] for g in inside}) == 1:
                    hit = {"layer": inside[0]["map"]["layer"], "x": round(sum(g["map"]["x"] for g in inside) / len(inside)),
                           "y": round(sum(g["map"]["y"] for g in inside) / len(inside)), "place": part, "src": "graces-named-after-place"}
                    break
        if not hit:  # spelling variants, e.g. "Three Paths Cross" vs "Three-Path Cross"
            import difflib
            for part in [x.strip() for x in re.split(r",|\(", text)]:
                m = difflib.get_close_matches(nk(part), [k for k in gaz if k not in regions], n=1, cutoff=0.9)
                if m and pick(m[0]): hit = pick(m[0]); break
        if not hit: n_unplaced.append({"name": n["name"], "reason": f"first location not a specific mapped place: {text}"}); continue
        n["map"] = {"layer": hit["layer"], "x": hit["x"], "y": hit["y"], "near": hit["place"], "via": hit["src"]} | ({"approx": True} if hit["layer"] == "dlc" else {})
    npath.write_text(json.dumps(ndata, ensure_ascii=False, indent=1) + "\n")
    placed_d = sum(1 for d in ddata["records"] if d.get("map")); placed_n = sum(1 for n in ndata["records"] if n.get("map"))
    (REPORTS / "map_places.json").write_text(json.dumps({"generated": now(), "dungeonsPlaced": placed_d, "dungeonsTotal": len(ddata["records"]),
        "dungeonsUnplaced": d_unplaced, "npcsPlaced": placed_n, "npcsTotal": len(ndata["records"]), "npcsUnplaced": n_unplaced}, indent=1, ensure_ascii=False))
    print(f"dungeons placed {placed_d}/{len(ddata['records'])}; NPCs placed {placed_n}/{len(ndata['records'])}")
    print("unplaced dungeons:", d_unplaced)
    for u in n_unplaced: print("  npc:", u["name"], "|", u["reason"][:90])

def fit_surface(build_map):
    """Re-run build_map's anchor fit (same inputs, deterministic) and return (cx, cy)."""
    import json as _j
    from lib import _get
    raw = _j.load(open(git_source("createddy") / "DATA/graces.json", encoding="utf-8"))
    cands = {}
    for layer, regs in raw.items():
        if layer == "Hub": continue
        for lst in regs.values():
            for p in lst: cands.setdefault(nk(p["name_en"]), []).append((layer, p["x"], p["y"]))
    page = _j.loads(_get({"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main", "titles": SOURCES["maps"]["anchors"]})
                    ["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"])
    Hs = build_map.image_dims()["surface"][1]
    A, bx, by = [], [], []
    for m in page["markers"]:
        c = [x for x in cands.get(nk(m["popup"]["title"]), []) if x[0] == "surface"]
        if len(c) == 1: A.append((c[0][1], c[0][2], 1)); bx.append(m["position"][0]); by.append(Hs - m["position"][1])
    return build_map.solve3(A, bx), build_map.solve3(A, by)

if __name__ == "__main__":
    main()
