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
ITEM = re.compile(r"^- \[([^\]]*)\]\(([^)\s]+)\)")
BADGE = re.compile(r"img\.shields\.io/github/stars/([^/\s)?]+)/([^/\s)?]+)")
LINK = re.compile(r"https://github\.com/([^/\s)#?]+)/([^/\s)#?]+)")
TOKEN = os.environ.get("GITHUB_TOKEN")
LIMIT = int(os.environ.get("LIMIT", "0"))  # test için: ilk N repo
 
 
def http_json(url):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "awesome-webos-discover"}
    if TOKEN and "api.github.com" in url:
        headers["Authorization"] = f"Bearer {TOKEN}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        sys.exit(f"API hatası {e.code}: {url}")
 
 
def parse_readme():
    entries, cat, in_apps = [], "", False
    lines = open(README, encoding="utf-8").read().split("\n")
    for i, line in enumerate(lines):
        if START.match(line):
            in_apps = True
        elif in_apps and END.match(line):
            break
        elif in_apps and HEADING.match(line):
            cat = line.strip("# ")
        elif in_apps and ITEM.match(line):
            block = [line]
            for nxt in lines[i + 1:]:
                if nxt.strip() and not nxt.startswith(("- [", "#", ">")):
                    block.append(nxt)
                else:
                    break
            name, url = ITEM.match(line).groups()
            m = BADGE.search("\n".join(block)) or LINK.search(url)
            repo = f"{m.group(1)}/{m.group(2)}" if m else None
            text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", " ".join(x.strip() for x in block))
            desc = re.sub(r"^- \[[^\]]*\]\([^)]*\)\s*-?\s*", "", text).strip()
            entries.append({"category": cat, "name": name, "url": url, "repo": repo, "desc": desc})
    return entries
 
 
def ipk_assets(release):
    return [
        {"name": a["name"], "id": a["id"], "size": a["size"], "digest": a.get("digest"), "url": a["browser_download_url"]}
        for a in release.get("assets", [])
        if a["name"].lower().endswith(".ipk")
    ]
 
 
def inspect(repo):
    latest = http_json(f"https://api.github.com/repos/{repo}/releases/latest")
    if latest and ipk_assets(latest):
        return "latest", latest
    recent = http_json(f"https://api.github.com/repos/{repo}/releases?per_page=10") or []
    recent = [r for r in recent if not r.get("draft")]
    for r in recent:
        if ipk_assets(r):
            return "fallback", r
    if latest or recent:
        return "no_ipk", latest or recent[0]
    return "no_release", None
 
 
def ipk_downloads(repo):
    """Total downloads of every .ipk in every release, as GitHub counts them (all sources)."""
    total, page = 0, 1
    while page <= 5:
        rels = http_json(f"https://api.github.com/repos/{repo}/releases?per_page=100&page={page}") or []
        for r in rels:
            total += sum(a.get("download_count", 0) for a in r.get("assets", []) if a["name"].lower().endswith(".ipk"))
        if len(rels) < 100:
            break
        page += 1
    return total


def official_repos():
    try:
        data = http_json("https://repo.webosbrew.org/api/apps.json")
        packages = data.get("packages", data) if isinstance(data, dict) else data
        found = set()
        for p in packages:
            for m in LINK.finditer(json.dumps(p)):
                found.add(f"{m.group(1)}/{m.group(2)}".lower())
        return found
    except Exception as e:  # en iyi çaba
        print(f"WARN: resmi katalog okunamadı: {e}", file=sys.stderr)
        return set()
 
 
entries = parse_readme()
official = official_repos()
cache, count, downloads, meta = {}, 0, {}, {}
for e in entries:
    if not e["repo"]:
        e["status"] = "not_github"
        continue
    key = e["repo"].lower()
    if key not in cache:
        if LIMIT and count >= LIMIT:
            cache[key] = ("skipped", None)
        else:
            cache[key] = inspect(e["repo"])
            count += 1
    source, rel = cache[key]
    e["in_official"] = key in official
    if source in ("no_release", "skipped") or rel is None:
        e["status"] = source
        continue
    assets = ipk_assets(rel)
    e["tag"] = rel.get("tag_name")
    e["published"] = rel.get("published_at")
    e["notes"] = (rel.get("body") or "")[:3000]
    e["prerelease"] = rel.get("prerelease", False)
    e["source"] = source
    e["ipks"] = assets
    e["status"] = "no_ipk" if not assets else ("ok" if len(assets) == 1 else "multiple")
    if assets:
        if key not in downloads:
            downloads[key] = ipk_downloads(e["repo"])
        e["downloads"] = downloads[key]
        if key not in meta:
            info = http_json(f"https://api.github.com/repos/{e['repo']}") or {}
            meta[key] = {"stars": info.get("stargazers_count"), "pushed": info.get("pushed_at"),
                         "license": (info.get("license") or {}).get("spdx_id")}
        e.update({k: v for k, v in meta[key].items() if v is not None})
 
order = ["ok", "multiple", "no_ipk", "no_release", "not_github", "skipped"]
titles = {
    "ok": "Tek .ipk var (otomatik alınabilir)",
    "multiple": "Birden fazla .ipk (overrides gerekir)",
    "no_ipk": "Release var ama .ipk yok",
    "no_release": "Hiç release yok",
    "not_github": "GitHub dışı / repo bulunamadı",
    "skipped": "Atlandı (LIMIT)",
}
md = ["# .ipk keşif raporu", ""]
md.append("| Durum | Adet |\n|---|---|")
for s in order:
    n = sum(1 for e in entries if e["status"] == s)
    if n:
        md.append(f"| {titles[s]} | {n} |")
md.append("")
for s in order:
    group = [e for e in entries if e["status"] == s]
    if not group:
        continue
    md += [f"## {titles[s]} ({len(group)})", ""]
    for e in group:
        extra = ""
        if e.get("ipks"):
            extra = f" `{e['tag']}`" + (" (pre-release)" if e["prerelease"] else "")
            extra += (" (son release'te değil)" if e["source"] == "fallback" else "")
            extra += " — " + ", ".join(a["name"] for a in e["ipks"])
        if e.get("in_official"):
            extra += " ⚠️ resmi katalogda var"
        md.append(f"- **{e['name']}** ({e['category']}){extra}")
    md.append("")
 
with open("report.json", "w", encoding="utf-8") as f:
    json.dump(entries, f, indent=2, ensure_ascii=False)
with open("report.md", "w", encoding="utf-8") as f:
    f.write("\n".join(md))
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
        f.write("\n".join(md))
print("\n".join(md[:12]))