import os, re, sys, json, urllib.request, urllib.error
 
README = "README.md"
START = re.compile(r"^#{2,3}\s+Apps\s*$")
END = re.compile(r"^#{2,3}\s+Community\s*$")
HEADING = re.compile(r"^#{2,6}\s+")
ITEM = re.compile(r"^- \[")
REPO = re.compile(r"^- \[[^\]]*\]\(https://github\.com/([^/\s)]+)/([^/\s)#?]+)")
TOKEN = os.environ.get("GITHUB_TOKEN")
cache = {}
 
def get_stars(line):
    m = REPO.match(line)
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
    return cache[key]
 
with open(README, encoding="utf-8") as f:
    lines = f.read().split("\n")
 
slots = []
 
def flush():
    if len(slots) > 1:
        items = sorted((lines[i] for i in slots), key=lambda l: -get_stars(l))  # stable sort
        for i, l in zip(slots, items):
            lines[i] = l
    slots.clear()
 
in_apps = False
for i, line in enumerate(lines):
    if START.match(line):
        in_apps = True
    elif in_apps and END.match(line):
        flush()
        in_apps = False
    elif in_apps and HEADING.match(line):
        flush()
    elif in_apps and ITEM.match(line):
        slots.append(i)
flush()
 
with open(README, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))