"""Two-step hints (general area, then exact acquisition) for key items and legendary items.

Source: the 'Acquisition' / 'Location' section of each item's page on the Elden Ring Wiki (CC BY-SA 3.0).
The area hint is taken from an explicit 'Location: X' label in that section, or the first known
region/place name the text mentions. Nothing is inferred beyond the wiki text.
"""
import json, re
from lib import OUT, REPORTS, fandom_pages, fandom_url, strip_wiki, write_out, now, LINK
from build_bosses import MAJOR

SECTION = re.compile(r"^(==+)\s*(Acquisition|Location|Locations|Where to find|How to obtain|Obtained|Availability)\s*\1\s*$", re.M | re.I)

def section(wikitext):
    m = SECTION.search(wikitext)
    if not m: return None
    level = len(m.group(1))
    rest = wikitext[m.end():]
    nxt = re.search(r"^={2,%d}[^=].*?=+\s*$" % level, rest, re.M)
    return rest[: nxt.start()] if nxt else rest

def clean(raw):
    raw = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>|<!--.*?-->", "", raw, flags=re.S)
    raw = re.sub(r"<gallery.*?</gallery>|\{\|.*?\|\}", "", raw, flags=re.S | re.I)   # galleries and tables
    raw = re.sub(r"\[\[(?:File|Image):[^\]]*\]\]", "", raw)
    lines = []
    for line in raw.splitlines():
        line = line.strip()
        if not line: continue
        bullet = line.startswith(("*", "#", ":"))
        head = re.match(r"^=+\s*(.*?)\s*=+$", line)
        text = strip_wiki(head.group(1) if head else line.lstrip("*#: "))
        if not text or text in ("•",): continue
        lines.append(("• " if bullet else "") + text + (":" if head and not text.endswith(":") else ""))
    return lines

def area_of(lines, places):
    joined = " ".join(lines)
    labels = re.findall(r"\bLocation(?: [A-Z])?\s*:\s*([^*•.;]+?)(?:\s+\*|\s*•|\.|;|$)", joined)
    labels = [l.strip() for l in labels if 2 < len(l.strip()) < 60]
    if labels: return " / ".join(dict.fromkeys(labels))
    hits = [(joined.find(p), p) for p in places if p in joined]
    return min(hits)[1] if hits else None

def build():
    key = json.loads((OUT / "key_items.json").read_text())["records"]
    ach = json.loads((OUT / "achievements.json").read_text())["records"]
    items = {r["id"]: r for f in ("weapons", "talismans", "spells", "spirit_ashes") for r in json.loads((OUT / f"{f}.json").read_text())["records"]}
    targets = [(r["id"], r["name"], "Key item") for r in key]
    for a in ach:
        for iid in a.get("items", []):
            targets.append((iid, items[iid]["name"], a["name"]))
    places = sorted({*MAJOR, *MAJOR.values(), *(d["name"] for d in json.loads((OUT / "dungeons.json").read_text())["records"]),
                     *(g["name"] for g in json.loads((OUT / "graces.json").read_text())["records"])}, key=len, reverse=True)
    pages = fandom_pages(sorted({n for _, n, _ in targets}))
    out, missing = {}, []
    for iid, name, why in targets:
        pg = pages.get(name)
        sec = section(pg["wikitext"]) if pg and not pg["missing"] else None
        lines = clean(sec) if sec else []
        if not lines: missing.append({"id": iid, "name": name, "why": "no page" if not pg or pg["missing"] else "no acquisition section"}); continue
        text = "\n".join(lines)
        if len(text) > 900: text = text[:900].rsplit("\n", 1)[0] + "\n…"
        out[iid] = {"area": area_of(lines, places), "text": text, "group": why, "wiki": fandom_url(pg["title"]), "revision": pg["revid"]}
    write_out("hints", {"meta": {"dataset": "hints", "generated": now(), "source": "Elden Ring Wiki on Fandom, item 'Acquisition' sections",
                                 "license": "CC BY-SA 3.0, Elden Ring Wiki on Fandom contributors"}, "hints": out})
    (REPORTS / "hints.json").write_text(json.dumps({"generated": now(), "targets": len(targets), "withHint": len(out),
        "withArea": sum(1 for h in out.values() if h["area"]), "missing": missing}, indent=1, ensure_ascii=False))
    return targets, out, missing

if __name__ == "__main__":
    t, out, missing = build()
    print(f"{len(out)}/{len(t)} items have hints; {sum(1 for h in out.values() if h['area'])} with an area hint")
    for m in missing: print("  missing:", m)
    import random; random.seed(1)
    for k in random.sample(list(out), 6): print("\n##", k, "| area:", out[k]["area"], "\n", out[k]["text"][:300])
