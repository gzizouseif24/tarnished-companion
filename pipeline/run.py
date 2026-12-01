"""Run the full data pipeline: fetch (cached) → build → verify → audit.

Map images are separate (large, never committed): run fetch_maps.py once to download and tile them."""
import subprocess, sys
from pathlib import Path
HERE = Path(__file__).parent
steps = ["fetch_bosses.py", "build_bosses.py", "verify_bosses.py", "build_items.py", "build_map.py", "build_world.py", "build_map_places.py", "build_hints.py", "audit.py"]
for s in steps:
    print(f"\n=== {s}", flush=True)
    r = subprocess.run([sys.executable, str(HERE / s)], cwd=HERE)
    if r.returncode: sys.exit(f"{s} failed with exit code {r.returncode}")
