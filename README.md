# Tarnished Companion

A local-first, offline-capable Elden Ring playthrough companion. Player data stays in the browser and can be exported as JSON.

## Set up on a new computer

These steps take you from an empty Windows PC to the running app. Run every command in **PowerShell**. (macOS/Linux differences are noted at the end.)

### 1. Install the tools (once per computer)

You need Git, Node.js 20 or newer, and Python 3.9 or newer. The quickest way is `winget`, which is built into Windows 10 and 11:

```powershell
winget install --id Git.Git -e
```

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

```powershell
winget install --id Python.Python.3.12 -e
```

Or download the installers from git-scm.com, nodejs.org (LTS) and python.org. With the Python installer, tick **"Add python.exe to PATH"**.

**Close and reopen PowerShell** afterwards so it picks up the new tools, then check them:

```powershell
git --version
```

```powershell
node --version
```

```powershell
py --version
```

### 2. Get the code

Go to the folder where you keep projects (any folder works), then clone:

```powershell
git clone https://github.com/gzizouseif24/tarnished-companion.git
```

```powershell
cd tarnished-companion
```

### 3. Install dependencies

```powershell
npm install
```

```powershell
py -m pip install pillow
```

### 4. Download the world map (once)

```powershell
npm run maps
```

This takes about a minute and about 50 MB of disk. It downloads the three map images from the Elden Ring Wiki and cuts them into tiles in `public/maps/`. The images are FromSoftware artwork, so they stay on your computer and are never committed.

If it prints *"The wiki's image server refused the download"*:

1. Open each printed link in your browser.
2. Right-click the image and choose **Save image as** into the `maps-download` folder, using the name it shows. `.jpg` and `.webp` both work.
3. Run `npm run maps` again.

### 5. Start the app

```powershell
npm run dev
```

Open the address it prints, normally http://localhost:5173. Stop the server with `Ctrl + C`.

Because the dev server listens on your network, you can also open the "Network" address it prints from your phone on the same Wi-Fi.

## Bring your progress to this computer

Progress is saved in the browser, not in the repository, so a fresh clone starts empty. To carry it over:

1. On the old computer: **Settings → Backup → Export backup**. This saves `tarnished-companion-backup.json`.
2. Copy that file to the new computer (USB stick, cloud drive, email).
3. On the new computer: **Settings → Backup → Restore backup** and pick the file.

Do this whenever you switch computers. Each computer and browser keeps its own copy.

## Update to the latest version

From the project folder:

```powershell
git pull origin main
```

```powershell
npm install
```

```powershell
npm run dev
```

You don't need to run `npm run maps` again unless the map changes; running it again is harmless.

## Troubleshooting (Windows)

- **`npm.ps1 cannot be loaded because running scripts is disabled`:** allow local scripts for your user once:

  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
  ```

- **`'py' is not recognized` or "Python 3.9+ was not found":** reinstall Python with **Add python.exe to PATH** ticked, then reopen PowerShell.
- **"Pillow is not installed":** run the exact command it prints (normally `py -m pip install pillow`).
- **`npm run maps` says `Missing script`:** your copy is out of date. Run `git pull origin main`, then `npm install`.
- **`git pull` refuses because of local changes:** if you didn't change anything on purpose, discard them with `git restore .`, then pull again.
- **`npm run dev` or the first page load feels slow:** the first start after `npm install` does a one-time "optimizing dependencies" step, which can take 10–30 seconds on Windows. Later starts take a few seconds. Dev mode also serves the app unbundled (about 50 files, including the game data), so the first page load takes a moment. For the fastest load, use `npm run build` then `npm run preview`. If it stays slow, add the project folder to Windows Defender's exclusions (Windows Security → Virus & threat protection → Exclusions), because scanning the 6,000 map tiles slows things down.
- **Port 5173 is already in use:** another dev server is running. Close that window, or use the address Vite prints (it picks the next free port).

## macOS / Linux

The steps are the same, except:

- Install Git, Node.js and Python with your package manager (for example `brew install git node python`).
- Use `python3 -m pip install pillow` instead of `py -m pip install pillow`.

## Production build and offline use

```powershell
npm run build
```

```powershell
npm run preview
```

The installed app works offline after its first successful load: use the browser's **Install app** action. The world map works offline for the areas you have already viewed.

## Game data

The app bundles 217 boss encounters, 2,124 items, 407 Sites of Grace (all placed on the map), 107 dungeons, 182 NPCs, 43 questlines, 189 collectible locations and 42 achievements. This covers the base game and *Shadow of the Erdtree*. All of it is generated from pinned, licensed sources by the pipeline in `pipeline/`:

```powershell
py pipeline/run.py
```

(`python3 pipeline/run.py` on macOS/Linux.) This fetches the sources (cached), builds the datasets, verifies them, and rewrites `DATA_COVERAGE.md`. See `DATA_SOURCES.md` for sources and licences, and `DATA_COVERAGE.md` for what is complete, what is partial, and why.

## Verification

- `npm run build` — type-check and production build
- `npm test` — unit tests (data integrity, save migration, backup validation, progress tracking)
- `py pipeline/run.py` (Windows) or `python3 pipeline/run.py` — rebuild and re-audit the reference data. You only need this to regenerate the data; the app already includes it.
