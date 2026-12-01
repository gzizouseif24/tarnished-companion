"""Download the world-map images from the Elden Ring Wiki and cut them into map tiles for local use.

The images are FromSoftware artwork. They are stored only in pipeline/.cache/maps and public/maps/,
both git-ignored, so they are never committed or published. Requires Pillow.

Usage: python3 pipeline/fetch_maps.py
"""
import json, math, shutil, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image
from lib import ROOT, REPO, SOURCES, UA, _get, now

Image.MAX_IMAGE_PIXELS = None
TILE = 256
OUT = REPO / "public" / "maps"
CACHE = ROOT / ".cache" / "maps"
MANUAL = REPO / "maps-download"   # fallback: images saved here by hand from a browser (git-ignored)
MANUAL_NAMES = {"surface": "lands-between", "underground": "underground", "dlc": "realm-of-shadow"}

def image_info(file_title):
    p = _get({"action": "query", "titles": file_title, "prop": "imageinfo", "iiprop": "size|url|timestamp|sha1"})["query"]["pages"][0]
    return p["imageinfo"][0]

def download(url, file_title, dest):
    """Try the CDN URL, then the wiki's own file redirect. Returns an error string, or None on success."""
    headers = {"User-Agent": UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8", "Referer": "https://eldenring.fandom.com/"}
    name = file_title.split(":", 1)[1].replace(" ", "_")
    urls = [url, url.split("?")[0], "https://eldenring.fandom.com/wiki/Special:FilePath/" + urllib.parse.quote(name)]
    err = None
    for u in urls:
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=headers), timeout=300) as r, open(dest, "wb") as f:
                shutil.copyfileobj(r, f)
            return None
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            err = str(e)
            if dest.exists(): dest.unlink()
    return err

def manual_file(layer):
    for ext in (".jpg", ".jpeg", ".webp", ".png"):
        f = MANUAL / (MANUAL_NAMES[layer] + ext)
        if f.exists(): return f
    return None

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
    infos = {layer: image_info(cfg["file"]) for layer, cfg in SOURCES["maps"]["layers"].items()}
    blocked = []
    for layer, cfg in SOURCES["maps"]["layers"].items():
        info = infos[layer]
        src, stamp = CACHE / f"{layer}.img", CACHE / f"{layer}.sha1"
        if src.exists() and stamp.exists() and stamp.read_text() == info["sha1"]: continue
        manual = manual_file(layer)
        if manual:
            with Image.open(manual) as im: size = im.size
            if size != (info["width"], info["height"]):
                sys.exit(f"{manual.name} is {size[0]}x{size[1]}, but the wiki image is {info['width']}x{info['height']}. Save the full-size original (not a preview).")
            shutil.copyfile(manual, src); stamp.write_text(info["sha1"]); print(f"using {manual.name}"); continue
        print(f"downloading {cfg['file']} ({info['width']}x{info['height']})", flush=True)
        err = download(info["url"], cfg["file"], src)
        if err: blocked.append((layer, cfg, info, err))
        else: stamp.write_text(info["sha1"])
    if blocked:
        MANUAL.mkdir(exist_ok=True)
        print("\nThe wiki's image server refused the download from this network (" + blocked[0][3] + ").")
        print("Download the images in your browser instead (open each link, then right-click > Save image as):\n")
        for layer, cfg, info, _ in blocked:
            print(f"  {info['url'].split('?')[0]}\n     save as: {MANUAL / (MANUAL_NAMES[layer] + '.jpg')}\n")
        print("Then run  npm run maps  again.")
        sys.exit(1)
    for layer, cfg in SOURCES["maps"]["layers"].items():
        info = infos[layer]; src = CACHE / f"{layer}.img"
        print(f"tiling {layer}…", flush=True)
        meta = tile(layer, src)
        manifest["layers"][layer] = {**meta, "label": cfg["label"], "source": cfg["file"], "revision": info["timestamp"]}
        print(f"  {meta['tiles']} tiles, max zoom {meta['maxZoom']}")
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))

if __name__ == "__main__":
    main()
