"""Parse the Fandom 'Bosses' page lists into one record per listed encounter."""
import re
from lib import fandom_pages, LINK, strip_wiki

def listed_encounters():
    w = fandom_pages(["Bosses"])["Bosses"]
    text = w["wikitext"]
    out = []
    sections = [("base", "==List of bosses in ''Elden Ring''==", "==List of bosses in ''Shadow of the Erdtree''=="),
                ("dlc", "==List of bosses in ''Shadow of the Erdtree''==", "==List of Unmarked Bosses=="),
                ("unmarked", "==List of Unmarked Bosses==", "==Notes==")]
    for game, a, b in sections:
        block = text[text.index(a):text.index(b)]
        heading = None
        for line in block.splitlines():
            h = re.match(r";\s*<u>\[\[([^\]|]+)(?:\|[^\]]*)?\]\]</u>", line)
            if h: heading = h.group(1).strip(); continue
            if not line.startswith("*"): continue
            links = [(m.group(1).strip(), (m.group(2) or "").lstrip("#").strip(" )"), (m.group(3) or m.group(1)).strip()) for m in LINK.finditer(line)]
            out.append({"game": game, "heading": heading, "label": strip_wiki(line.lstrip("* ")),
                        "links": links, "revid": w["revid"]})
    return out

if __name__ == "__main__":
    e = listed_encounters()
    import collections
    print(collections.Counter(x["game"] for x in e))
