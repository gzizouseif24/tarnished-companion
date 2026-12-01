"""Download the world-map images from the Elden Ring Wiki and cut them into map tiles for local use.

The images are FromSoftware artwork. They are stored only in pipeline/.cache/maps and public/maps/,
both git-ignored, so they are never committed or published. Requires Pillow.

Usage: python3 pipeline/fetch_maps.py
"""
import json, math, shutil, urllib.request
from pathlib import Path
from PIL import Image
from lib import ROOT, REPO, SOURCES, UA, _get, now

Image.MAX_IMAGE_PIXELS = None
TILE = 256
OUT = REPO / "public" / "maps"
CACHE = ROOT / ".cache" / "maps"

def image_info(file_title):
    p = _get({"action": "query", "titles": file_title, "prop": "imageinfo", "iiprop": "size|url|timestamp|sha1"})["query"]["pages"][0]
    return p["imageinfo"][0]

def download(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=300) as r, open(dest, "wb") as f:
        shutil.copyfileobj(r, f)

def tile(layer, src):
    img = Image.open(src).convert("RGB")
    W, H = img.size
    max_zoom = math.ceil(math.log2(max(W, H) / TILE))
    out = OUT / layer
    if out.exists(): shutil.rmtree(out)
    n = 0
    for z in range(0, max_zoom + 1):
        f = 2 ** (max_zoom - z)
        w, h = math.ceil(W / f), math.ceil(H / f)
        scaled = img.resize((w, h), Image.LANCZOS) if f > 1 else img
        for tx in range(math.ceil(w / TILE)):
            for ty in range(math.ceil(h / TILE)):
                box = (tx * TILE, ty * TILE, min((tx + 1) * TILE, w), min((ty + 1) * TILE, h))
                t = Image.new("RGBA", (TILE, TILE), (0, 0, 0, 0))  # edge tiles: transparent outside the image
                t.paste(scaled.crop(box), (0, 0))
                d = out / str(z) / str(tx); d.mkdir(parents=True, exist_ok=True)
                t.save(d / f"{ty}.webp", "WEBP", quality=72, method=4)
                n += 1
    return {"width": W, "height": H, "maxZoom": max_zoom, "tileSize": TILE, "tiles": n}

def main():
    CACHE.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
    manifest = {"generated": now(), "note": SOURCES["maps"]["note"], "layers": {}}
    for layer, cfg in SOURCES["maps"]["layers"].items():
        info = image_info(cfg["file"])
        src = CACHE / f"{layer}.img"
        stamp = CACHE / f"{layer}.sha1"
        if not src.exists() or not stamp.exists() or stamp.read_text() != info["sha1"]:
            print(f"downloading {cfg['file']} ({info['width']}x{info['height']})", flush=True)
            download(info["url"], src); stamp.write_text(info["sha1"])
        print(f"tiling {layer}…", flush=True)
        meta = tile(layer, src)
        manifest["layers"][layer] = {**meta, "label": cfg["label"], "source": cfg["file"], "revision": info["timestamp"]}
        print(f"  {meta['tiles']} tiles, max zoom {meta['maxZoom']}")
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))

if __name__ == "__main__":
    main()
