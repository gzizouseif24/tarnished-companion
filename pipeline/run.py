"""Run the full data pipeline: fetch (cached) → build → verify → audit."""
import subprocess, sys
from pathlib import Path
HERE = Path(__file__).parent
steps = ["fetch_bosses.py", "build_bosses.py", "verify_bosses.py", "build_items.py", "build_world.py", "audit.py"]
for s in steps:
    print(f"\n=== {s}", flush=True)
    r = subprocess.run([sys.executable, str(HERE / s)], cwd=HERE)
    if r.returncode: sys.exit(f"{s} failed with exit code {r.returncode}")
