# Tarnished Companion

A local-first, offline-capable Elden Ring playthrough companion. Player data stays in the browser and can be exported as JSON.

## Windows setup

1. Install Node.js 20 or newer from nodejs.org.
2. Open PowerShell in this folder.
3. Run `npm install`.
4. Run `npm run dev` and open the displayed local address.
5. To create a production build, run `npm run build`, then `npm run preview`.

The installed PWA works offline after its first successful load. Use the browser's **Install app** action to add it to Windows.

## Privacy and backups

Progress is stored in local browser storage. Use **Data & Settings → Export backup** regularly, especially before clearing browser data or changing browsers.

## World map (one-time setup)

The Sites of Grace map uses the official world-map images from the Elden Ring Wiki. They are FromSoftware artwork, so they are downloaded to your computer only and never committed to the repository. Run this once (it needs Python 3.9+ with Pillow; on Windows: `py -m pip install pillow`, elsewhere `python3 -m pip install pillow`):

```
npm run maps
```

This downloads the three maps (Lands Between, Underground, Realm of Shadow) and cuts them into about 6,000 tiles (around 50 MB) in `public/maps/`.

If the wiki's image server refuses the download from your network (HTTP 403), the command prints three links instead. Open each one in your browser, save the image into the `maps-download` folder under the name it gives, and run `npm run maps` again. Until you run it, the Places page shows instructions and the List view still works.

## Game data

The app bundles 217 boss encounters, 2,124 items, 419 Sites of Grace, 107 dungeons, 182 NPCs, 43 questlines, 189 collectible locations and 42 achievements. This covers the base game and *Shadow of the Erdtree*. All of it is generated from pinned, licensed sources by the pipeline in `pipeline/`:

```
python3 pipeline/run.py
```

This fetches the sources (cached), builds the datasets, verifies them, and rewrites `DATA_COVERAGE.md`. See `DATA_SOURCES.md` for sources and licences, and `DATA_COVERAGE.md` for what is complete, what is partial, and why.

## Verification

- `npm run build` — type-check and production build
- `npm test` — unit tests (data integrity, save migration, backup validation, progress tracking)
- `python3 pipeline/run.py` — rebuild and re-audit the reference data
