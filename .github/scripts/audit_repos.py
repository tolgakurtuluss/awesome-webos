import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone

README = "README.md"
START = re.compile(r"^#{2,3}\s+Apps\s*$")
END = re.compile(r"^#{2,3}\s+Community\s*$")
HEADING = re.compile(r"^#{2,6}\s+")
ITEM = re.compile(r"^- \[([^\]]*)\]\(([^)\s]+)\)")
BADGE = re.compile(r"img\.shields\.io/github/stars/([^/\s)?]+)/([^/\s)?]+)")
LINK = re.compile(r"https://github\.com/([^/\s)#?]+)/([^/\s)#?]+)")
TOKEN = os.environ.get("GITHUB_TOKEN")
STALE_DAYS = int(os.environ.get("STALE_DAYS", "365"))
LIMIT = int(os.environ.get("LIMIT", "0"))


def api(repo):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "awesome-webos-audit"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code in (404, 451):
            return None
        sys.exit(f"API hatası {e.code}: {repo}")


def entries():
    out, cat, in_apps = [], "", False
    lines = open(README, encoding="utf-8").read().split("\n")
    for i, line in enumerate(lines):
        if START.match(line):
            in_apps = True
        elif in_apps and END.match(line):
            break
        elif in_apps and HEADING.match(line):
            cat = line.strip("# \r")
        elif in_apps and ITEM.match(line):
            block = line + "\n" + (lines[i + 1] if i + 1 < len(lines) and lines[i + 1].strip().startswith("![") else "")
            name, url = ITEM.match(line).groups()
            m = BADGE.search(block) or LINK.search(url)
            out.append((cat, name, f"{m.group(1)}/{m.group(2)}" if m else None))
    return out


now = datetime.now(timezone.utc)
archived, missing, stale, renamed, nolic, nongh = [], [], [], [], [], []
seen = {}
for n, (cat, name, repo) in enumerate(entries()):
    if not repo:
        nongh.append(f"{name} ({cat})")
        continue
    if repo.lower() in seen:
        continue
    if LIMIT and len(seen) >= LIMIT:
        break
    data = api(repo)
    seen[repo.lower()] = True
    if data is None:
        missing.append(f"{name} (`{repo}`)")
        continue
    if data.get("archived"):
        archived.append(f"{name} (`{repo}`)")
    if data.get("disabled"):
        missing.append(f"{name} (`{repo}`) — disabled")
    pushed = datetime.fromisoformat(data["pushed_at"].replace("Z", "+00:00"))
    age = (now - pushed).days
    if age > STALE_DAYS:
        stale.append(f"{name} (`{repo}`) — son push {age} gün önce")
    if data["full_name"].lower() != repo.lower():
        renamed.append(f"{name}: `{repo}` → `{data['full_name']}`")
    if not data.get("license"):
        nolic.append(f"{name} (`{repo}`)")

sections = [
    ("Arşivlenmiş (listeden çıkarılmalı)", archived),
    ("Bulunamayan / devre dışı", missing),
    (f"{STALE_DAYS} günden uzun süredir güncellenmeyen", stale),
    ("Taşınmış / yeniden adlandırılmış (linki güncelle)", renamed),
    ("Lisans dosyası bulunmayan (bilgi)", nolic),
    ("GitHub dışı (otomatik denetlenemedi)", nongh),
]
md = [f"# Repo sağlık denetimi ({len(seen)} repo)", ""]
for title, items in sections:
    md += [f"## {title} ({len(items)})", ""] + [f"- {x}" for x in items] + [""]
text = "\n".join(md)
open("audit-report.md", "w", encoding="utf-8").write(text)
if os.environ.get("GITHUB_STEP_SUMMARY"):
    open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write(text)
# Archived, missing and moved repos need a fix in the README; the workflow opens an issue for them.
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        f.write(f"actionable={len(archived) + len(missing) + len(renamed)}\n")
print(text[:1500])
