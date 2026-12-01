"""Shared helpers for the Tarnished Companion data pipeline (stdlib only)."""
from __future__ import annotations
import json, os, re, subprocess, time, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

# Always read/write text as UTF-8 (Windows would otherwise default to cp1252 and fail on names like "Dessì").
_read_text, _write_text = Path.read_text, Path.write_text
Path.read_text = lambda self, encoding="utf-8", errors=None, **kw: _read_text(self, encoding=encoding, errors=errors, **kw)
Path.write_text = lambda self, data, encoding="utf-8", errors=None, newline=None: _write_text(self, data, encoding=encoding, errors=errors, newline=newline)

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
CACHE = ROOT / ".cache"
RAW_GIT = CACHE / "git"
RAW_FANDOM = CACHE / "fandom"
OUT = REPO / "src" / "data" / "generated"
REPORTS = ROOT / "reports"
SOURCES = json.loads((ROOT / "sources.json").read_text())
UA = "tarnished-companion-data-pipeline/0.2 (open-source offline companion)"

def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

# ---------- git sources (pinned commits) ----------
def git_source(key: str) -> Path:
    """Return a checkout of a pinned git source, cloning it (sparse) if needed."""
    src = SOURCES["git"][key]
    dest = RAW_GIT / key
    if not (dest / ".git").exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "clone", "-q", "--filter=blob:none", "--no-checkout", src["url"], str(dest)], check=True)
        subprocess.run(["git", "-C", str(dest), "sparse-checkout", "set", "--no-cone", *src["paths"]], check=True)
    head = subprocess.run(["git", "-C", str(dest), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    if head != src["commit"]:
        subprocess.run(["git", "-C", str(dest), "fetch", "-q", "--depth", "1", "origin", src["commit"]], check=False)
    if head != src["commit"] or not any(dest.joinpath(sp).exists() for sp in src["paths"]):
        subprocess.run(["git", "-C", str(dest), "checkout", "-q", src["commit"]], check=True)
    return dest

def load_json_any(path: Path):
    b = path.read_bytes()
    for enc in ("utf-8-sig", "utf-16"):
        try:
            return json.loads(b.decode(enc))
        except (UnicodeDecodeError, json.JSONDecodeError):
            continue
    raise ValueError(f"cannot decode {path}")

# ---------- Fandom MediaWiki API (cached) ----------
def _get(params: dict) -> dict:
    url = SOURCES["fandom"]["api"] + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": "2"})
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode())
        except Exception as e:  # network retry with backoff
            if attempt == 4:
                raise
            time.sleep(2 ** attempt)
    raise RuntimeError("unreachable")

def fandom_pages(titles: list[str], refresh: bool = False) -> dict[str, dict]:
    """Fetch wikitext for titles (following redirects). Returns {requested_title: {title, revid, wikitext}}."""
    RAW_FANDOM.mkdir(parents=True, exist_ok=True)
    out: dict[str, dict] = {}
    todo = []
    for t in titles:
        f = RAW_FANDOM / (re.sub(r"[^\w.-]+", "_", t) + ".json")
        if f.exists() and not refresh:
            out[t] = json.loads(f.read_text())
        else:
            todo.append(t)
    for i in range(0, len(todo), 40):
        batch = todo[i:i + 40]
        d = _get({"action": "query", "prop": "revisions", "rvprop": "content|ids|timestamp", "rvslots": "main",
                  "redirects": 1, "titles": "|".join(batch)})
        q = d.get("query", {})
        alias = {}
        for n in q.get("normalized", []): alias[n["from"]] = n["to"]
        redir = {r["from"]: r["to"] for r in q.get("redirects", [])}
        pages = {p["title"]: p for p in q.get("pages", [])}
        for t in batch:
            tt = alias.get(t, t); tt = redir.get(tt, tt)
            p = pages.get(tt)
            rec = {"requested": t, "title": tt, "missing": True}
            if p and not p.get("missing") and not p.get("invalid") and p.get("revisions"):
                rev = p["revisions"][0]
                rec = {"requested": t, "title": tt, "missing": False, "pageid": p["pageid"], "revid": rev["revid"],
                       "timestamp": rev["timestamp"], "retrieved": now(), "wikitext": rev["slots"]["main"]["content"]}
            (RAW_FANDOM / (re.sub(r"[^\w.-]+", "_", t) + ".json")).write_text(json.dumps(rec))
            out[t] = rec
        time.sleep(0.5)
    return out

def fandom_category(cat: str) -> list[str]:
    titles, cont = [], {}
    while True:
        d = _get({"action": "query", "list": "categorymembers", "cmtitle": f"Category:{cat}", "cmlimit": 500, **cont})
        titles += [m["title"] for m in d["query"]["categorymembers"]]
        if "continue" not in d: return titles
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}

def fandom_url(title: str) -> str:
    return "https://eldenring.fandom.com/wiki/" + urllib.parse.quote(title.replace(" ", "_"))

# ---------- wikitext helpers ----------
LINK = re.compile(r"\[\[([^\]|#]*)(#[^\]|]*)?(?:\|([^\]]*))?\]\]")

def strip_wiki(s: str) -> str:
    s = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"<br\s*/?>", "; ", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = LINK.sub(lambda m: m.group(3) or m.group(1), s)
    s = re.sub(r"\{\{(?:nowrap|nw)\|([^}]*)\}\}", r"\1", s, flags=re.I)
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"'''?", "", s)
    s = s.replace("&nbsp;", " ").replace("<nowiki>", "").replace("</nowiki>", "")
    return re.sub(r"\s+", " ", s).strip(" ;,")

def template_calls(text: str, name_re: str) -> list[tuple[str, str]]:
    """Return (template_name, body) for each top-level template whose name matches name_re (balanced braces)."""
    res, i = [], 0
    pat = re.compile(r"\{\{\s*(" + name_re + r")\s*(?=\||\}\})", re.I)
    while True:
        m = pat.search(text, i)
        if not m: return res
        depth, j = 0, m.start()
        while j < len(text):
            if text.startswith("{{", j): depth += 1; j += 2; continue
            if text.startswith("}}", j):
                depth -= 1; j += 2
                if depth == 0: break
                continue
            j += 1
        res.append((m.group(1), text[m.end():j - 2]))
        i = j

def template_params(body: str) -> dict[str, str]:
    """Split a template body on top-level pipes into named params."""
    parts, depth, cur, k = [], 0, [], 0
    while k < len(body):
        two = body[k:k + 2]
        if two in ("{{", "[["): depth += 1; cur.append(two); k += 2; continue
        if two in ("}}", "]]"): depth -= 1; cur.append(two); k += 2; continue
        if body[k] == "|" and depth == 0: parts.append("".join(cur)); cur = []; k += 1; continue
        cur.append(body[k]); k += 1
    parts.append("".join(cur))
    out = {}
    for idx, p in enumerate(parts):
        if "=" in p:
            a, b = p.split("=", 1); out[a.strip().lower()] = b.strip()
        else:
            out[f"_{idx}"] = p.strip()
    return out

def slug(s: str) -> str:
    s = s.lower().replace("’", "'").replace("'", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

def write_out(name: str, payload) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / f"{name}.json"
    p.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n")
    return p
