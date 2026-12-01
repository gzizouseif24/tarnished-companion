"""Data-only parser for Gobluebro's TypeScript checklist modules (MIT). Never executes source code."""
import re, json
from lib import git_source

STR = re.compile(r'"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`|\'((?:[^\'\\]|\\.)*)\'', re.S)

def _unescape(s): return json.loads('"' + s.replace('"', '\\"').replace("\\'", "'").replace("\\`", "`").replace("\n", "\\n") + '"') if "\\" in s else s

def eval_concat(expr):
    """Evaluate an expression made only of string literals, '+' and rawHTMLLink(href, text) calls → plain text."""
    out, i = [], 0
    expr = expr.strip()
    while i < len(expr):
        if expr[i] in " \n\t+(),": i += 1; continue
        if expr.startswith("rawHTMLLink", i):
            j = expr.index("(", i); depth, k = 0, j
            while True:
                if expr[k] == "(": depth += 1
                elif expr[k] == ")":
                    depth -= 1
                    if depth == 0: break
                k += 1
            args = [next(g for g in m.groups() if g is not None) for m in STR.finditer(expr[j:k])]
            out.append(_unescape(args[1]) if len(args) > 1 else ""); i = k + 1; continue
        m = STR.match(expr, i)
        if m: out.append(_unescape(next(g for g in m.groups() if g is not None))); i = m.end(); continue
        raise ValueError(f"unsupported token near: {expr[i:i+40]!r}")
    return re.sub(r"\s+", " ", "".join(out)).strip()

def _field(block, name):
    m = re.search(name + r":\s*((?:rawHTMLLink\((?:[^()]|\([^()]*\))*\)|\"(?:[^\"\\]|\\.)*\"|`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*'|\s*\+\s*|\s)+)", block, re.S)
    return eval_concat(m.group(1)) if m else None

def parse_list(name):
    src = (git_source("gobluebro") / "data/lists" / f"{name}.ts").read_text()
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    src = re.sub(r"^\s*//.*$", "", src, flags=re.M)  # line comments (never inside string literals at line start)
    body = src[src.index("= [") + 3:]
    groups, depth, start = [], 0, None
    # split top-level objects
    i = 0
    while i < len(body):
        c = body[i]
        if c in "\"'`":
            m = STR.match(body, i); i = m.end(); continue
        if c == "{":
            if depth == 0: start = i
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0: groups.append(body[start:i + 1])
        elif c == "]" and depth == 0: break
        i += 1
    out = []
    for g in groups:
        head, _, reqs = g.partition("requirements:")
        rec = {"id": _field(head, "id"), "name": _field(head, "name"), "url": _field(head, "url"), "isDLC": "isDLC: true" in head, "requirements": []}
        for rm in re.finditer(r"\{(.*?)\}\s*,?\s*(?=\{|\]|$)", reqs, re.S):
            rb = rm.group(1)
            rec["requirements"].append({"id": _field(rb, "id"), "text": _field(rb, "description"), "isDLC": "isDLC: true" in rb})
        out.append(rec)
    return out

if __name__ == "__main__":
    for n in ("quests", "achievements", "bosses", "graces"):
        L = parse_list(n)
        print(n, len(L), sum(len(x["requirements"]) for x in L), "dlc groups", sum(x["isDLC"] for x in L), "dlc reqs", sum(r["isDLC"] for x in L for r in x["requirements"]))
    q = parse_list("quests")
    print([(x["name"], len(x["requirements"]), x["isDLC"]) for x in q])
    print(q[0]["requirements"][:3])
