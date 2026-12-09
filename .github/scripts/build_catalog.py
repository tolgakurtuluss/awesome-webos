import hashlib
import json
import os
import re
import shutil
import sys
import tarfile
import tempfile
import urllib.request
 
REPORT = "report.json"
OVERRIDES = ".github/catalog-overrides.json"
SITE = "site"
CACHE = ".cache"
BASE = os.environ.get("CATALOG_BASE_URL", "https://tolgakurtuluss.github.io/awesome-webos")
 
 
def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default
 
 
def download(url, dest):
    h = hashlib.sha256()
    req = urllib.request.Request(url, headers={"User-Agent": "awesome-webos-catalog"})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, "wb") as f:
        while chunk := r.read(1 << 20):
            h.update(chunk)
            f.write(chunk)
    return h.hexdigest()
 
 
def ar_members(path):
    with open(path, "rb") as f:
        if f.read(8) != b"!<arch>\n":
            return None
        out = []
        while True:
            hdr = f.read(60)
            if len(hdr) < 60:
                break
            name = hdr[:16].decode(errors="replace").strip().rstrip("/")
            size = int(hdr[48:58])
            out.append((name, f.tell(), size))
            f.seek(size + (size & 1), 1)
        return out
 
 
def extract_data_tar(ipk, tmp):
    out = os.path.join(tmp, "data.tar")
    members = ar_members(ipk)
    if members is not None:  # klasik ar biçimi
        for name, off, size in members:
            if name.startswith("data.tar"):
                with open(ipk, "rb") as src, open(out, "wb") as dst:
                    src.seek(off)
                    left = size
                    while left:
                        b = src.read(min(1 << 20, left))
                        dst.write(b)
                        left -= len(b)
                return out
    else:  # tar.gz sarmalı ipk
        with tarfile.open(ipk, "r:*") as outer:
            for m in outer.getmembers():
                if os.path.basename(m.name).startswith("data.tar"):
                    with outer.extractfile(m) as src, open(out, "wb") as dst:
                        shutil.copyfileobj(src, dst)
                    return out
    raise ValueError("data.tar bulunamadı")
 
 
def read_appinfo(ipk, icon_dir):
    with tempfile.TemporaryDirectory() as tmp:
        with tarfile.open(extract_data_tar(ipk, tmp), "r:*") as tar:
            files = {os.path.normpath(m.name): m for m in tar.getmembers() if m.isfile()}
            key = next((k for k in files if k.endswith("appinfo.json") and "applications" in k), None)
            if not key:
                raise ValueError("appinfo.json yok")
            info = json.load(tar.extractfile(files[key]))
            icon = None
            for field in ("largeIcon", "icon"):
                if info.get(field):
                    cand = os.path.normpath(os.path.join(os.path.dirname(key), info[field]))
                    if cand in files:
                        ext = os.path.splitext(cand)[1] or ".png"
                        icon = f"{info['id']}{ext}"
                        with tar.extractfile(files[cand]) as src, open(os.path.join(icon_dir, icon), "wb") as dst:
                            shutil.copyfileobj(src, dst)
                        break
            return info, icon
 
 
def official_ids():
    try:
        req = urllib.request.Request("https://repo.webosbrew.org/api/apps.json", headers={"User-Agent": "awesome-webos-catalog"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
        pk = data.get("packages", data) if isinstance(data, dict) else data
        return {p["id"] for p in pk}
    except Exception as e:
        print(f"WARN: resmi katalog id'leri okunamadı: {e}", file=sys.stderr)
        return set()
 
 
report = load(REPORT, [])
ov = load(OVERRIDES, {})
exclude = {x.lower() for x in ov.get("exclude", [])}
pick = {k.lower(): v for k, v in ov.get("asset", {}).items()}
root = {k.lower(): v for k, v in ov.get("root", {}).items()}
allow_pre = {x.lower() for x in ov.get("allow_prerelease", [])}
state = load(f"{CACHE}/state.json", {})
icon_cache = f"{CACHE}/icons"
os.makedirs(icon_cache, exist_ok=True)
os.makedirs(f"{SITE}/icons", exist_ok=True)
official = official_ids()
 
packages, seen, notes, used = [], {}, [], set()
for e in report:
    if e.get("status") not in ("ok", "multiple"):
        continue
    repo, key = e["repo"], e["repo"].lower()
    why = None
    if key in exclude:
        why = "overrides: exclude"
    elif e.get("in_official"):
        why = "resmi katalogda zaten var"
    elif e.get("prerelease") and key not in allow_pre:
        why = "sadece pre-release (allow_prerelease ile açılabilir)"
    assets = e["ipks"]
    if not why and len(assets) > 1:
        if key not in pick:
            why = "birden fazla .ipk, overrides.asset gerekli: " + ", ".join(a["name"] for a in assets)
        else:
            assets = [a for a in assets if re.search(pick[key], a["name"])]
            if not assets:
                why = "overrides.asset deseni hiçbir dosyayla eşleşmedi"
    if why:
        notes.append(f"- {e['name']} (`{repo}`): atlandı — {why}")
        continue
    a = assets[0]
    try:
        cached = state.get(str(a["id"]))
        if not cached or (cached.get("icon") and not os.path.exists(f"{icon_cache}/{cached['icon']}")):
            with tempfile.TemporaryDirectory() as tmp:
                path = os.path.join(tmp, "app.ipk")
                sha = download(a["url"], path)
                digest = (a.get("digest") or "").removeprefix("sha256:")
                if digest and digest != sha:
                    raise ValueError("sha256, GitHub digest ile uyuşmuyor")
                info, icon = read_appinfo(path, icon_cache)
                cached = {"id": info["id"], "version": info["version"], "title": info.get("title", e["name"]),
                          "type": info.get("type", "web"), "icon": icon, "sha256": sha, "size": os.path.getsize(path)}
            state[str(a["id"])] = cached
    except Exception as ex:
        notes.append(f"- {e['name']} (`{repo}`): atlandı — {ex}")
        continue
    app_id = cached["id"]
    if app_id in official:
        notes.append(f"- {e['name']} (`{repo}`): atlandı — id `{app_id}` resmi katalogda var")
        continue
    if app_id in seen:
        notes.append(f"- {e['name']} (`{repo}`): atlandı — id `{app_id}` zaten **{seen[app_id]}** tarafından kullanılıyor")
        continue
    seen[app_id] = e["name"]
    icon_uri = f"{BASE}/icons/{cached['icon']}" if cached.get("icon") else f"https://github.com/{repo.split('/')[0]}.png"
    if cached.get("icon"):
        used.add(cached["icon"])
    manifest = {
        "id": app_id, "version": cached["version"], "type": cached["type"], "title": cached["title"],
        "iconUri": icon_uri, "sourceUrl": f"https://github.com/{repo}", "ipkUrl": a["url"],
        "ipkHash": {"sha256": cached["sha256"]}, "ipkSize": cached["size"],
    }
    if key in root:
        manifest["rootRequired"] = root[key]
    packages.append({
        "id": app_id, "title": cached["title"], "iconUri": icon_uri,
        "shortDescription": (e.get("desc") or e["name"])[:200], "manifest": manifest,
    })
 
for icon in used:
    shutil.copy(f"{icon_cache}/{icon}", f"{SITE}/icons/{icon}")
live = {str(a["id"]) for e in report for a in e.get("ipks", [])}
state = {k: v for k, v in state.items() if k in live}
with open(f"{CACHE}/state.json", "w", encoding="utf-8") as f:
    json.dump(state, f, indent=1)
with open(f"{SITE}/apps.json", "w", encoding="utf-8") as f:
    json.dump({"paging": {"page": 1, "count": len(packages), "maxPage": 1, "itemsTotal": len(packages)},
               "packages": packages}, f, indent=2, ensure_ascii=False)
with open(f"{SITE}/index.html", "w", encoding="utf-8") as f:
    f.write(f"<!doctype html><meta charset=utf-8><title>Awesome webOS catalog</title>"
            f"<h1>Awesome webOS catalog</h1><p>{len(packages)} apps. Unofficial, not audited.</p>"
            f"<p>Homebrew Channel → Settings → Add repository:</p><pre>{BASE}/apps.json</pre>"
            f"<p><a href='https://github.com/tolgakurtuluss/awesome-webos'>awesome-webos</a></p>")
 
summary = [f"# Katalog: {len(packages)} uygulama", "", f"Atlananlar ({len(notes)}):", ""] + notes
with open("catalog-report.md", "w", encoding="utf-8") as f:
    f.write("\n".join(summary))
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
        f.write("\n".join(summary))
print("\n".join(summary[:30]))