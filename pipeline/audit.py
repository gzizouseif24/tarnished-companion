"""Audit generated datasets against independent sources and write DATA_COVERAGE.md + reports/coverage.json."""
import json, re, collections, subprocess, sys
from lib import OUT, REPORTS, REPO, git_source, SOURCES, now
from fmg import names

def load(n): return json.loads((OUT / f"{n}.json").read_text())["records"]
def nk(s): return re.sub(r"[^a-z0-9+]", "", s.lower())
def split(recs): c = collections.Counter("dlc" if r["dlc"] else "base" for r in recs); return c["base"], c["dlc"]

def tga_cat(c):
    s = (git_source("tga") / "CheatTable/CheatEntries/Open - The Grand Archives - Elden Ring/Event Flags/Event Flag Manager/.cea").read_text()
    return {int(f): re.sub(r"\s*\|.*$", "", n) for n, f in re.findall(r'\{category = "' + re.escape(c) + r'"(?:, subcategory = "[^"]*")?, name = "([^"]+)", flags = \{\s*FLAG\((\d+)', s)}

def game_gaps(dataset, kind, id_ok):
    """IDs named in the in-game text (within an ID family) that the dataset does not contain, classified."""
    txt, _, _ = names(kind)
    have = {r["gameId"] & 0x0FFFFFFF for r in load(dataset)}
    gaps = collections.defaultdict(list)
    for i, n in txt.items():
        if not id_ok(i) or i in have: continue
        if re.search(r"\+\s?\d+$", n): continue                         # upgrade levels of an included item
        if re.search(r"\b(dummy|test|Type \d+)\b|^(Head|Body|Arms|Legs)$|Hairstyle", n, re.I): gaps["placeholder/dummy entries"].append(n); continue
        if re.search(r"\b(Arrow|Bolt|Greatbolt|Great Arrow)s?\b|Radahn's Spear", n) and 50000000 <= i < 54000000: gaps["ammunition (not tracked)"].append(n); continue
        if n.startswith(("About ", "Note: ")): gaps["tutorial notes (not gestures)"].append(n); continue
        gaps["in game text, not imported (cut or unconfirmed)"].append(n)
    return {k: sorted(set(v)) for k, v in gaps.items()}

def graces_note():
    m = json.loads((REPORTS / "map.json").read_text())
    return (f"Every grace shown has a map position ({m['placed']} placed). {len(m['removed'])} graces with no known position were removed: "
            + ", ".join(u["name"] for u in m["removed"]) + f". Lands Between and Underground positions are fitted to the wiki map with a median error of "
            f"{m['surfaceFit']['medianErrorPx']} px over {m['surfaceFit']['anchors']} anchors; Realm of Shadow positions are approximate "
            f"(mean anchor distance {m['dlcFit']['anchorErrorPx']} px on a 9,472 px map).")

def main():
    rows, checks = [], []
    def row(**kw): rows.append(kw)
    # ---------- bosses ----------
    b = load("bosses"); bv = json.loads((REPORTS / "bosses_verify.json").read_text()); br = json.loads((REPORTS / "bosses.json").read_text())
    flagged = [x for x in b if x["flag"]]; wiki_only = [x for x in b if not x["flag"]]
    fb, fd = split(flagged)
    row(cat="Boss encounters", expected=f"{len(flagged)} registered boss-defeat flags ({fb} base / {fd} DLC) — union of TGA flag table (207), CyberGiant7 flags (167) and GameAreaParam arena rows (210); Fandom lists {br['fandomListed']['base']} base + {br['fandomListed']['dlc']} DLC",
        actual=len(b), base=split(b)[0], dlc=split(b)[1],
        missing=f"None of the registered flags. {len(wiki_only)} DLC fights without a defeat flag are included from Fandom (Furnace Golems ×7, Tibia Mariner at Charo's Hidden Grave). Fandom's {len(br['excludedUnmarked'])} 'unmarked' special enemies are not boss-bar encounters and are excluded.",
        sources="TGA (audit), CyberGiant7 (MIT), Paramdex GameAreaParam (audit), Fandom Bosses + boss pages (CC BY-SA)",
        limits=f"Runes/drops attached to {sum(1 for x in b if x.get('runes') or x.get('drops'))}/{len(b)} encounters (only where the wiki gives per-location or single-encounter values). Some DLC field bosses resolve only to region level. Two-phase fights are one encounter.",
        status="Complete (registered encounters)" if all(c["ok"] for c in bv["checks"]) else "Failing checks")
    for c in bv["checks"]: checks.append(("Bosses", c["check"], c["ok"], c.get("detail", "")))
    # ---------- ID-verified equipment ----------
    fam = {"weapons": ("WeaponName", lambda i: i % 10000 == 0 and i >= 1000000), "armor": ("ProtectorName", lambda i: True),
           "talismans": ("AccessoryName", lambda i: True), "ashes_of_war": ("GemName", lambda i: True),
           "spells": ("GoodsName", lambda i: 4000 <= i < 8000 or 2004000 <= i < 2008000),
           "spirit_ashes": ("GoodsName", lambda i: 200000 <= i < 300000 or 2200000 <= i < 2300000),
           "crystal_tears": ("GoodsName", lambda i: (11000 <= i < 12000 or 2011000 <= i < 2012000)),
           "gestures": ("GoodsName", lambda i: 9000 <= i < 9100 or 2009000 <= i < 2009100)}
    label = {"weapons": "Weapons & shields", "armor": "Armor pieces", "talismans": "Talismans", "ashes_of_war": "Ashes of War", "spells": "Sorceries & incantations",
             "spirit_ashes": "Spirit Ashes", "crystal_tears": "Crystal Tears", "gestures": "Gestures"}
    for ds, (kind, ok) in fam.items():
        recs = load(ds); g = game_gaps(ds, kind, ok)
        unconf = g.get("in game text, not imported (cut or unconfirmed)", [])
        miss = "; ".join(f"{k}: {len(v)}" + (f" ({', '.join(v[:12])}{'…' if len(v) > 12 else ''})" if k.startswith("in game") else "") for k, v in g.items()) or "None"
        extra = ""
        if ds == "spells":
            c = collections.Counter(r.get("subcategory") for r in recs); extra = f" Sorceries {c['Sorcery']}, incantations {c['Incantation']}."
        if ds == "armor":
            extra = f" Includes {sum(1 for r in recs if r.get('altered'))} altered pieces; {sum(1 for r in recs if r.get('set'))} pieces grouped into {len({r['set'] for r in recs if r.get('set')})} Fandom armor sets."
        if ds == "ashes_of_war":
            t = tga_cat("Ash of War (Duplication Menu)"); extra = f" TGA duplication-menu flags: {len(t)}."
        row(cat=label[ds], expected=f"Every obtainable {label[ds].lower()} ID named in the in-game text", actual=len(recs), base=split(recs)[0], dlc=split(recs)[1],
            missing=miss, sources="CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)",
            limits="No per-item acquisition location (wiki infoboxes do not provide it in structured form)." + extra,
            status="Complete (ID-verified)" if not unconf else f"Complete vs source; {len(unconf)} unconfirmed")
        checks.append((label[ds], "Every record's name matches in-game text for its game ID", all(r.get("verifiedName") for r in recs), ""))
    # ---------- flag-keyed collections ----------
    for ds, lab, tcat, stated in (("graces", "Sites of Grace", "Grace", None), ("cookbooks", "Cookbooks", "Cookbook", (59, 45)),
                                  ("bell_bearings", "Bell Bearings", "Bell Bearings", (51, 10)), ("whetblades", "Whetblades", "Whetblades", None)):
        recs = load(ds); t = tga_cat(tcat)
        ours_ids = {r["gameId"] for r in recs}; ours_names = {nk(r["name"]) for r in recs}
        import difflib
        def known(n): return nk(n) in ours_names or difflib.get_close_matches(nk(n), list(ours_names), n=1, cutoff=0.85)
        if ds == "graces":  # graces removed for lack of a map position still count as known (by flag id)
            ours_ids |= {int(u["id"].split("-")[1]) for u in json.loads((REPORTS / "map.json").read_text())["removed"]}
        tga_missing = [n for f, n in t.items() if f not in ours_ids and not known(n) and n not in ("Crafting Unlocked",)]
        checks.append((lab, f"Matches TGA flag table ({len(t)} entries)", not tga_missing, tga_missing))
        exp = f"TGA flag table: {len(t)}" + (f"; Fandom states {stated[0]} base + {stated[1]} DLC" if stated else "") + (f" (all {len(t)} present before map filtering)" if ds == "graces" else "")
        row(cat=lab, expected=exp, actual=len(recs), base=split(recs)[0], dlc=split(recs)[1], missing=", ".join(tga_missing) or "None",
            sources="CyberGiant7 (MIT); cross-checked against TGA flags (audit only)" + ("; Fandom" if stated else ""),
            limits={"graces": graces_note(), "bell_bearings": "Fandom's base count (51) differs by one from the game flag tables (52)."}.get(ds, ""),
            status=("Complete (flag-verified)" if ds != "graces" else f"On map: {len(recs)} of {len(t)}") if not tga_missing else "Partial")
    # ---------- key items ----------
    k = load("key_items"); kr = json.loads((REPORTS / "items.json").read_text())
    row(cat="Key items", expected="No complete independent count available; Fandom 'Key Items' list used", actual=len(k), base=split(k)[0], dlc=split(k)[1],
        missing=f"Not verified against game data for: {', '.join(kr['keyItemsWithoutGameTextMatch']) or 'none'}. Cookbooks, bell bearings, crystal tears and whetblades are tracked as their own categories.",
        sources="Fandom Key Items (CC BY-SA); names verified against in-game goods text", limits="Coverage equals the Fandom list; generic consumable keys (e.g. Stonesword Key) are not tracked as unique items.",
        status="Partial (source-limited)")
    # ---------- world ----------
    d = load("dungeons"); wr = json.loads((REPORTS / "world.json").read_text())
    mp = json.loads((REPORTS / "map_places.json").read_text())
    wiki_only_d = [i["dungeon"] for i in wr["issues"] if "dungeon" in i and "category only" in i["issue"]]
    row(cat="Dungeons", expected="In-game place-name table: map IDs m10–m43 + evergaol names; plus Fandom dungeon categories", actual=len(d), base=split(d)[0], dlc=split(d)[1],
        missing="None found in the game map registry. Fandom-only (overworld-tile) entries kept: " + ", ".join(wiki_only_d),
        sources="In-game place names (audit), Fandom dungeon categories (CC BY-SA); map positions from CreateDDy (MIT)",
        limits=f"On the map: {mp['dungeonsPlaced']} of {mp['dungeonsTotal']} (not placed: {', '.join(mp['dungeonsUnplaced'])}). Legacy dungeons are pinned at the centre of their own Sites of Grace. Minor landmarks (ruins, churches, shacks) are not treated as dungeons. Region derived from Sites of Grace, boss locations or wiki infobox.",
        status="Complete (game registry)")
    n = load("npcs")
    row(cat="NPCs", expected="No authoritative total; Fandom 'NPCs' list (named characters)", actual=len(n), base=split(n)[0], dlc=split(n)[1],
        missing="Generic enemies, spirit summons and cut characters are excluded.", sources="Fandom NPCs (CC BY-SA)",
        limits=f"On the map at their first wiki-listed location: {mp['npcsPlaced']} of {mp['npcsTotal']}. Not pinned when that location is a whole region or area ({sum(1 for u in mp['npcsUnplaced'] if 'specific' in u['reason'])}, including Roundtable Hold residents) or missing ({sum(1 for u in mp['npcsUnplaced'] if 'no location' in u['reason'])}). Region known for {sum(1 for x in n if x.get('region'))}/{len(n)} NPCs (Fandom only maps prominent NPCs to locations). DLC NPC list is shorter on Fandom than in the game.",
        status="Partial (source-limited)")
    q = load("quests")
    row(cat="NPC questlines & endings", expected="No authoritative total; Gobluebro checklist", actual=len(q), base=split(q)[0], dlc=split(q)[1],
        missing="Minor NPC interactions without a multi-step quest are not listed.", sources="Gobluebro/Elden-Ring-Checklist (MIT)",
        limits=f"{sum(len(x['steps']) for x in q)} manual steps. Failure conditions are described in step text but are not modelled as rules.",
        status="Partial (source-limited)")
    a = load("achievements")
    row(cat="Achievements", expected="Fandom states 42 (Shadow of the Erdtree added none)", actual=len(a), base=len(a), dlc=0, missing="None" if len(a) == 42 else "Mismatch",
        sources="Fandom Achievements and Trophies (CC BY-SA); legendary item requirements from Gobluebro (MIT)", limits="", status="Complete" if len(a) == 42 else "Partial")
    checks.append(("Achievements", "42 achievements", len(a) == 42, len(a)))
    checks.append(("Achievements", "All boss achievements linked to a boss encounter", not [i for i in wr["issues"] if "achievement" in i and "boss" in i["issue"]], ""))
    c = load("collectibles")
    agg = collections.OrderedDict()
    for x in c: agg.setdefault(x["kind"], [0, 0, 0]); agg[x["kind"]][0] += 1; agg[x["kind"]][1 if not x["dlc"] else 2] += x["quantity"]
    summary = "; ".join(f"{kk}: {v[1] + v[2]} ({v[0]} locations)" for kk, v in agg.items())
    row(cat="Major collectibles", expected="Fandom states 10 Hefty Cracked Pots and 9 Prattling Pates; no stated totals for the others", actual=len(c), base=split(c)[0], dlc=split(c)[1],
        missing="Talisman Pouches, Stonesword Keys and Larval Tears are not tracked as collectible locations.", sources="Gobluebro upgrade & collectable lists (MIT)",
        limits=summary + ". Counted as quantity per pickup location.", status="Partial (source-limited)")
    # ---------- write ----------
    for r in rows:
        if r["status"].startswith("Complete") and ("sample" in r["status"].lower()): raise SystemExit("sample data marked complete")
    sha = subprocess.run(["git", "-C", str(REPO), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    md = ["# Dataset coverage", "", f"Generated {now()} by `pipeline/audit.py`. Do not edit by hand: run `python3 pipeline/run.py`.", "",
          "**Status vocabulary**", "",
          "- **Complete (…-verified):** every entry the independent reference contains is present. The reference type is named in brackets.",
          "- **Complete vs source:** all source entries are present, but some game-text entries remain unconfirmed and are listed.",
          "- **Partial (source-limited):** no authoritative total exists in the sources available to this pipeline, so completeness cannot be claimed.", "",
          "| Category | Status | Imported | Base | DLC | Expected / reference |", "|---|---|---:|---:|---:|---|"]
    for r in rows: md.append(f"| {r['cat']} | {r['status']} | {r['actual']} | {r['base']} | {r['dlc']} | {r['expected']} |")
    md += ["", "## Missing entries, sources and limitations", ""]
    for r in rows:
        md += [f"### {r['cat']}", "", f"- **Missing / excluded:** {r['missing']}", f"- **Sources:** {r['sources']}"] + ([f"- **Known limitations:** {r['limits']}"] if r["limits"] else []) + [""]
    md += ["## Automated checks", "", "| Dataset | Check | Result |", "|---|---|---|"]
    for ds, ch, ok, det in checks: md.append(f"| {ds} | {ch} | {'PASS' if ok else 'FAIL: ' + str(det)[:200]} |")
    md += ["", "## Not available in this release", "",
           "- **World map tiles and marker coordinates:** no openly licensed source with verified coordinates was found.",
           "- **Per-item acquisition locations:** the wiki keeps these as prose, not structured fields, and they are not inferred.",
           "- **Merchant inventories, upgrade-material calculator, derived stat formulas:** not yet ingested.", "",
           "Source licences and pinned revisions are listed in `DATA_SOURCES.md` and `pipeline/sources.json`."]
    (REPO / "DATA_COVERAGE.md").write_text("\n".join(md) + "\n")
    (REPORTS / "coverage.json").write_text(json.dumps({"generated": now(), "rows": rows, "checks": [dict(zip(("dataset", "check", "ok", "detail"), c)) for c in checks]}, indent=1, ensure_ascii=False, default=str))
    (OUT / "coverage.json").write_text(json.dumps({"generated": now(), "rows": [{k: r[k] for k in ("cat", "status", "actual", "base", "dlc", "expected", "missing", "limits")} for r in rows],
        "checksPassed": sum(1 for c in checks if c[2]), "checksTotal": len(checks)}, ensure_ascii=False, indent=1) + "\n")
    failed = [c for c in checks if not c[2]]
    for c in failed: print("FAIL", c)
    print(f"{len(rows)} categories audited, {len(checks)} checks, {len(failed)} failed")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main())
