"""Fetch every Fandom page that documents an Elden Ring / SotE boss encounter."""
import re, json
from lib import fandom_pages, fandom_category, LINK, CACHE

def boss_titles():
    idx = fandom_pages(["Bosses", "Bosses (Shadow of the Erdtree)"], refresh=True)
    titles = set()
    main = idx["Bosses"]["wikitext"]
    lists = main[main.index("==List of bosses in ''Elden Ring''=="):main.index("==List of Unmarked Bosses==")]
    unmarked = main[main.index("==List of Unmarked Bosses=="):main.index("==Notes==")]
    for txt in (lists, unmarked, idx["Bosses (Shadow of the Erdtree)"]["wikitext"]):
        for m in LINK.finditer(txt):
            t = m.group(1).strip()
            if t and not t.startswith(("File:", "Category:")): titles.add(t)
    for cat in ("Bosses", "Remembrance bosses", "Shardbearers", "Minibosses"):
        titles |= {t for t in fandom_category(cat) if not t.startswith("Category:")}
    return sorted(titles)

if __name__ == "__main__":
    titles = boss_titles()
    pages = fandom_pages(titles)
    (CACHE / "boss_titles.json").write_text(json.dumps(titles, indent=1))
    print(len(titles), "titles;", sum(not p["missing"] for p in pages.values()), "pages fetched")
