"""Position Sites of Grace on the world-map images; graces with no known position are removed.

Positions: CreateDDy/EldenRing_MapInteractive (MIT), pixel coordinates on the official map images.
Surface/underground: affine transform fitted here to the wiki's 'Map:Lands Between' grace markers.
DLC: similarity transform from sources.json (calibrate_dlc.py) — flagged approximate.
Run after build_items.py (it rewrites src/data/generated/graces.json in place).
"""
import json, re, statistics
from lib import OUT, REPORTS, SOURCES, git_source, write_out, now, _get
from build_bosses import MAJOR

def nk(s): return re.sub(r"[^a-z0-9]", "", s.lower().replace("’", "'"))

def solve3(A, b):
    """Least squares for 3 unknowns via normal equations (stdlib)."""
    M = [[sum(r[i] * r[j] for r in A) for j in range(3)] for i in range(3)]
    v = [sum(r[i] * y for r, y in zip(A, b)) for i in range(3)]
    for c in range(3):  # Gaussian elimination
        p = max(range(c, 3), key=lambda r: abs(M[r][c])); M[c], M[p] = M[p], M[c]; v[c], v[p] = v[p], v[c]
        for r in range(3):
            if r != c:
                f = M[r][c] / M[c][c]; M[r] = [a - f * bb for a, bb in zip(M[r], M[c])]; v[r] -= f * v[c]
    return [v[i] / M[i][i] for i in range(3)]

def image_dims():
    dims = {}
    for layer, cfg in SOURCES["maps"]["layers"].items():
        ii = _get({"action": "query", "titles": cfg["file"], "prop": "imageinfo", "iiprop": "size"})["query"]["pages"][0]["imageinfo"][0]
        dims[layer] = (ii["width"], ii["height"])
    return dims

def main():
    D = git_source("createddy") / "DATA"
    raw = json.load(open(D / "graces.json", encoding="utf-8"))
    cands = {}  # normalized name -> [(layer, cdRegion, x, y, kind)]
    for layer, regs in raw.items():
        if layer == "Hub": continue
        for reg, lst in regs.items():
            for p in lst: cands.setdefault(nk(p["name_en"]), []).append((layer, reg, p["x"], p["y"], "grace"))
    for f in ("locations/dungeons.json", "locations/evergaols.json"):
        for layer, regs in json.load(open(D / f, encoding="utf-8")).items():
            for reg, lst in (regs.items() if isinstance(regs, dict) else [("", regs)]):
                for p in lst: cands.setdefault(nk(p["name_en"]), []).append((layer, reg, p["x"], p["y"], "dungeon"))
    dims = image_dims()

    # surface/underground: fit affine to the wiki's grace markers
    page = json.loads(_get({"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main", "titles": SOURCES["maps"]["anchors"]})
                      ["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"])
    Hs = dims["surface"][1]
    A, bx, by = [], [], []
    for m in page["markers"]:
        c = [x for x in cands.get(nk(m["popup"]["title"]), []) if x[0] == "surface" and x[4] == "grace"]
        if len(c) == 1:
            A.append((c[0][2], c[0][3], 1)); bx.append(m["position"][0]); by.append(Hs - m["position"][1])
    cx, cy = solve3(A, bx), solve3(A, by)
    res = [((cx[0]*a + cx[1]*b + cx[2] - X) ** 2 + (cy[0]*a + cy[1]*b + cy[2] - Y) ** 2) ** .5 for (a, b, _), X, Y in zip(A, bx, by)]
    cal = SOURCES["maps"]["calibration"]["dlc"]
    def project(layer, x, y):
        if layer == "dlc": return cal["scale"] * x + cal["tx"], cal["scale"] * y + cal["ty"]
        return cx[0]*x + cx[1]*y + cx[2], cy[0]*x + cy[1]*y + cy[2]

    path = OUT / "graces.json"
    data = json.loads(path.read_text())
    placed, unplaced = [], []
    for g in data["records"]:
        if g.get("map"): placed.append(g); continue  # already positioned (re-run)
        opts = cands.get(nk(g["name"]), [])
        expected_layer = "dlc" if g["dlc"] else None
        opts = [o for o in opts if (o[0] == "dlc") == g["dlc"]]
        if len(opts) > 1:  # same name in several places: keep the one in the same area/region
            area_keys = {nk(g["area"]), nk(g["region"]), nk(MAJOR.get(g["area"], ""))}
            same = [o for o in opts if nk(o[1].replace("_", " ")) in area_keys or nk(MAJOR.get(o[1].replace("_", " "), "")) == nk(g["region"])]
            if len(same) == 1: opts = same
            elif len({(o[2], o[3]) for o in opts}) == 1: opts = opts[:1]
        if len(opts) != 1:
            unplaced.append({"id": g["id"], "name": g["name"], "region": g["region"], "reason": "no position in source" if not opts else "ambiguous name"}); continue
        layer, _, x, y, kind = opts[0]
        X, Y = project(layer, x, y)
        W, H = dims[layer]
        if not (0 <= X < W and 0 <= Y < H):
            unplaced.append({"id": g["id"], "name": g["name"], "region": g["region"], "reason": "position outside map image"}); continue
        g["map"] = {"layer": layer, "x": round(X), "y": round(Y)} | ({"approx": True} if layer == "dlc" else {}) | ({"from": "dungeon-entrance"} if kind == "dungeon" else {})
        placed.append(g)
    data["records"] = placed
    data["meta"]["sources"]["positions"] = SOURCES["git"]["createddy"]["url"] + "@" + SOURCES["git"]["createddy"]["commit"][:10] + " (MIT)"
    data["meta"]["notes"] = "Only graces with a known map position are included; see pipeline/reports/map.json for the removed ones."
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    write_out("map", {"meta": {"dataset": "map", "generated": now(), "note": SOURCES["maps"]["note"]},
                      "layers": {k: {"label": v["label"], "width": dims[k][0], "height": dims[k][1], "approximate": k == "dlc"} for k, v in SOURCES["maps"]["layers"].items()}})
    report = {"generated": now(), "placed": len(placed), "removed": unplaced,
              "surfaceFit": {"anchors": len(A), "medianErrorPx": round(statistics.median(res), 1), "maxErrorPx": round(max(res), 1)},
              "dlcFit": {k: cal[k] for k in ("scale", "tx", "ty", "anchorErrorPx")}}
    (REPORTS / "map.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
    assert statistics.median(res) < 30, "surface calibration drifted"
    print(f"placed {len(placed)}, removed {len(unplaced)}; surface fit median {statistics.median(res):.1f}px over {len(A)} anchors")
    for u in unplaced: print("  removed:", u["name"], "|", u["region"], "|", u["reason"])

if __name__ == "__main__":
    main()
