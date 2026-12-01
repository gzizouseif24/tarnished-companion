"""One-off calibration of the Realm of Shadow grace positions onto the wiki DLC map image.

Needs numpy + Pillow and the downloaded image (run fetch_maps.py first). Writes the result into
sources.json → maps.calibration.dlc, so build_map.py stays stdlib-only and reproducible.

Method: a similarity transform (uniform scale + offset). Among all transforms that put every DLC grace
on land (land = not sea/cloud in the map art), keep the largest scale band, then pick the one closest to
the wiki's Furnace Golem markers that stand next to named graces. Typical residual is a few hundred
image pixels (~2-3% of the map width), so DLC positions are flagged as approximate.
"""
import json
import numpy as np
from PIL import Image, ImageFilter
from lib import ROOT, git_source, _get

Image.MAX_IMAGE_PIXELS = None
K = 8  # work on a 1/8 downscale
GOLEM_ANCHORS = {  # wiki golem marker title -> nearest named grace in the position data
    "Furnace Golem (Gravesite Plain)": "Scorched Ruins", "Furnace Golem (Ellac River Downstream)": "Ellac River Downstream",
    "Furnace Golem (Scadu Altus)": "Scadu Altus, West", "Furnace Golem (Rauh Ancient Ruins)": "Rauh Ancient Ruins, West",
}

def main():
    img = Image.open(ROOT / ".cache/maps/dlc.img")
    H_full = img.height
    a = np.asarray(img.reduce(K)).astype(int)
    r, b = a[..., 0], a[..., 2]
    bright = a.mean(axis=2)
    land = ~((b >= r - 6) & (bright < 185)) & (bright < 185)
    land[: 3040 // K] = False  # the Scadutree artwork above the island
    m = Image.fromarray((land * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    land = np.asarray(m) > 0
    H, W = land.shape
    graces = json.load(open(git_source("createddy") / "DATA/graces.json", encoding="utf-8"))["dlc"]
    named = {p["name_en"]: (p["x"], p["y"]) for l in graces.values() for p in l}
    P = np.array(list(named.values()), float)
    page = json.loads(_get({"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main",
                            "titles": "Map:Enemy Location - Furnace Golem"})["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"])
    anchors = [(named[g], (m_["position"][0], H_full - m_["position"][1])) for m_ in page["markers"]
               for t, g in GOLEM_ANCHORS.items() if m_["popup"]["title"] == t]
    best = None
    for s in np.arange(1.80, 2.40, 0.01):
        for tx in np.arange(-2000, 2500, 10.0):
            X = ((s * P[:, 0] + tx) / K).astype(int)
            if X.min() < 0 or X.max() >= W: continue
            for ty in np.arange(-2500, 2500, 10.0):
                Y = ((s * P[:, 1] + ty) / K).astype(int)
                if Y.min() < 0 or Y.max() >= H or not land[Y, X].all(): continue
                err = float(np.mean([np.hypot(s * x + tx - X_, s * y + ty - Y_) for (x, y), (X_, Y_) in anchors]))
                if best is None or err < best[0]: best = (err, float(s), float(tx), float(ty))
    err, s, tx, ty = best
    src = json.loads((ROOT / "sources.json").read_text())
    src["maps"]["calibration"]["dlc"].update({"scale": round(s, 4), "tx": round(tx, 1), "ty": round(ty, 1), "anchorErrorPx": round(err)})
    (ROOT / "sources.json").write_text(json.dumps(src, indent=2, ensure_ascii=False) + "\n")
    print(f"DLC calibration: scale={s:.3f} tx={tx:.0f} ty={ty:.0f} (mean anchor distance {err:.0f}px, {len(anchors)} anchors)")

if __name__ == "__main__":
    main()
