"""Independent checks of the generated boss dataset. Exit code 1 on failure."""
import json, re, sys, collections
from lib import OUT, git_source, REPORTS, now
from boss_sources import tga, cybergiant7, gamearea

recs = json.loads((OUT / "bosses.json").read_text())["records"]
flags = {r["flag"] for r in recs if r["flag"]}
checks = []
def check(name, ok, detail=""):
    checks.append({"check": name, "ok": bool(ok), "detail": detail})

missing_tga = [t["name"] for t in tga() if t["flags"][0] not in flags]
check("Every TGA boss-defeat flag is represented", not missing_tga, f"{len(tga())} flags; missing {missing_tga}")
missing_cg = [n for f, n in cybergiant7().items() if f not in flags]
check("Every CyberGiant7 boss flag is represented", not missing_cg, f"{len(cybergiant7())} flags; missing {missing_cg}")
ach = [r["name"] for r in recs if r.get("achievement")]
check("30 achievement bosses (Fandom 'Achievement bosses')", len(ach) == 30, f"{len(ach)} tagged")
rem = collections.Counter("dlc" if r["dlc"] else "base" for r in recs if r.get("remembrance"))
check("Remembrance bosses: 15 base + 10 DLC", rem["base"] == 15 and rem["dlc"] == 10, dict(rem))
sb = [r["name"] for r in recs if r.get("shardbearer")]
check("7 shardbearer encounters", len(sb) == 7, sb)

# Cross-check against Gobluebro's MIT checklist (independent manual list) by normalized boss name per DLC flag.
s = (git_source("gobluebro") / "data/lists/bosses.ts").read_text()
gb = []
for blk in re.split(r'\n  \{\n    id: "', s)[1:]:
    dlc = "isDLC: true" in blk.split("requirements")[0]
    gb += [(dlc, t) for _, t in re.findall(r'rawHTMLLink\(\s*"([^"]+)",\s*"([^"]+)"\s*\)', blk)]
def key(n): return re.sub(r"[^a-z]", "", re.sub(r"\(.*?\)", "", n.lower()).replace("the", ""))[:14]
# Gobluebro lists second boss phases as separate rows; the game tracks one defeat flag per fight.
ALIASES = {"blackgaolknigh": "knightofsolita", "baseserpentmes": None, "radahnconsorto": None}
ours = collections.Counter()
for r in recs:
    names = {r["name"], *r["gameNames"]}
    names |= {part for n in list(names) for part in re.split(r"\s*(?:&|/|\band\b|\()\s*", n) if part}
    for k in {key(n) for n in names}: ours[(r["dlc"], k)] += 1
theirs = collections.Counter((d, ALIASES.get(key(t), key(t))) for d, t in gb if ALIASES.get(key(t), key(t)))
gb_missing = [f"{'DLC' if d else 'base'}:{k} x{v - ours.get((d, k), 0)}" for (d, k), v in theirs.items() if v > ours.get((d, k), 0)]
check("Gobluebro checklist names all covered (count per name)", not gb_missing, gb_missing)

for r in recs:
    if not (r["id"] and r["name"] and r["region"] and r["location"]): check("required fields", False, r["id"])
check("No duplicate IDs", len({r["id"] for r in recs}) == len(recs))
c = collections.Counter("dlc" if r["dlc"] else "base" for r in recs)
summary = {"generated": now(), "total": len(recs), "base": c["base"], "dlc": c["dlc"], "checks": checks}
(REPORTS / "bosses_verify.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False))
for ch in checks: print("PASS" if ch["ok"] else "FAIL", ch["check"], "" if ch["ok"] else ch["detail"])
sys.exit(0 if all(c["ok"] for c in checks) else 1)
