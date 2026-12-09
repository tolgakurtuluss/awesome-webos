import json
import os
import re
import sys
import urllib.error
import urllib.request
 
README = "README.md"
START = re.compile(r"^#{2,3}\s+Apps\s*$")
END = re.compile(r"^#{2,3}\s+Community\s*$")
HEADING = re.compile(r"^#{2,6}\s+")
ITEM = re.compile(r"^- \[")
NAME = re.compile(r"^- \[([^\]]*)\]")
BADGE = re.compile(r"img\.shields\.io/github/stars/([^/\s)?]+)/([^/\s)?]+)")
LINK = re.compile(r"^- \[[^\]]*\]\(https://github\.com/([^/\s)#?]+)/([^/\s)#?]+)")
TOKEN = os.environ.get("GITHUB_TOKEN")
cache = {}
 
 
def stars_of(block):
    text = "\n".join(block)
    m = BADGE.search(text) or LINK.match(text)
    if not m:
        return -1
    owner, repo = m.group(1), m.group(2)
    key = f"{owner}/{repo}".lower()
    if key in cache:
        return cache[key]
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "awesome-sorter"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    req = urllib.request.Request(f"https://api.github.com/repos/{owner}/{repo}", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            cache[key] = json.load(r)["stargazers_count"]
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print(f"WARN: {key} bulunamadı", file=sys.stderr)
            cache[key] = -1
        else:
            sys.exit(f"API hatası {e.code} ({key}), README değiştirilmedi")
    except urllib.error.URLError as e:
        sys.exit(f"Ağ hatası ({key}): {e}, README değiştirilmedi")
    return cache[key]
 
 
def is_continuation(line):
    s = line.strip()
    return bool(s) and not ITEM.match(line) and not HEADING.match(line) and not s.startswith(">")
 
 
def sort_section(sec, title):
    spans, i = [], 0
    while i < len(sec):
        if ITEM.match(sec[i]):
            j = i + 1
            while j < len(sec) and is_continuation(sec[j]):
                j += 1
            spans.append((i, j))
            i = j
        else:
            i += 1
    if len(spans) < 2:
        return sec
 
    blocks = [sec[a:b] for a, b in spans]
    ordered = sorted(blocks, key=lambda b: -stars_of(b))  # stable: eşitlikte sıra korunur
 
    print(f"== {title}")
    for blk in ordered:
        name = NAME.match(blk[0]).group(1)
        print(f"{stars_of(blk):>8}  {name}")
 
    out, pos = [], 0
    for (a, b), blk in zip(spans, ordered):
        out.extend(sec[pos:a])
        out.extend(blk)
        pos = b
    out.extend(sec[pos:])
    return out
 
 
with open(README, encoding="utf-8", newline="") as f:
    original = f.read().split("\n")
 
out, section, title, in_apps = [], [], "", False
for line in original:
    if START.match(line) or (in_apps and (END.match(line) or HEADING.match(line))):
        out.extend(sort_section(section, title))
        section = []
        title = line.strip("# \r\n")
        in_apps = not END.match(line)
        out.append(line)
    elif in_apps:
        section.append(line)
    else:
        out.append(line)
out.extend(sort_section(section, title))
 
if sorted(original) != sorted(out):
    sys.exit("Güvenlik kontrolü başarısız: satırlar değişti, README yazılmadı")
 
if out != original:
    with open(README, "w", encoding="utf-8", newline="") as f:
        f.write("\n".join(out))
    print("README güncellendi")
else:
    print("Değişiklik yok")
