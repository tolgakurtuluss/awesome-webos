import hashlib
import html
import json
import os
import re
import shutil
import sys
import tarfile
import tempfile
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from tv_description import simplify
 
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
 
 
# README başlığı -> (webosbrew kategori slug'ı, görünen ad)
CATEGORIES = {
    "Media and streaming": ("multimedia", "Multimedia"),
    "Games and game streaming": ("game", "Games"),
    "Ambilight and lighting": ("amblight", "Ambient Light"),
    "Screensavers": ("screensaver", "Screensavers"),
    "TV utilities": ("utility", "Utilities"),
    "Privacy and debloating": ("system", "System"),
    "Launchers and home screens": ("launcher", "Launchers"),
    "Browsers": ("internet", "Internet"),
    "Rooting and recovery": ("system", "System"),
    "Remote control": ("utility", "Utilities"),
}
TITLES = dict(CATEGORIES.values()) | {"homemedia": "Home Media", "streaming": "Streaming"}


_readme_cache = {}


def readme_html(repo):
    if repo in _readme_cache:
        return _readme_cache[repo]
    headers = {"Accept": "application/vnd.github.html", "User-Agent": "awesome-webos-catalog"}
    if os.environ.get("GITHUB_TOKEN"):
        headers["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"
    try:
        req = urllib.request.Request(f"https://api.github.com/repos/{repo}/readme", headers=headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            body = r.read().decode("utf-8")
    except Exception as ex:
        print(f"WARN: {repo} README okunamadı: {ex}", file=sys.stderr)
        body = ""
    _readme_cache[repo] = body
    return body


ROOT_TEXT = {True: "required", False: "not required", "optional": "optional"}


def write_description(slug, repo, category, desc, asset, label, root_value):
    os.makedirs(f"{SITE}/apps/{slug}", exist_ok=True)
    head = [f"<p><strong>Category:</strong> {html.escape(TITLES.get(category, category))}</p>",
            f"<p><strong>Package:</strong> {html.escape(asset)}" + (f" ({html.escape(label)})" if label else "") + "</p>"]
    if root_value in ROOT_TEXT:
        head.append(f"<p><strong>Root:</strong> {ROOT_TEXT[root_value]}</p>")
    if label:
        head.append("<p>This app has more than one package. The other one is listed separately.</p>")
    body, cut = simplify(readme_html(repo))
    if not body:
        body = f"<p>{html.escape(desc)}</p>"
    elif cut:
        body += f"<p><em>Shortened. Full README: https://github.com/{html.escape(repo)}</em></p>"
    with open(f"{SITE}/apps/{slug}/full_description.html", "w", encoding="utf-8") as f:
        f.write("\n".join(head) + "\n<hr>\n" + body)



# Pictures for the screenshot strip (site and TV app): images in the project's README, without
# badges, buttons, logos drawn as SVG or tiny icons. GitHub's HTML README serves every image
# through its camo proxy, so the original address is read from data-canonical-src, and each
# candidate's real size is read from the first bytes of the file: badges and "buy me a coffee"
# buttons are small or very wide, screenshots are not.
IMG = re.compile(r"<img\b[^>]*>", re.I)
ATTR = re.compile(r"\b(src|data-canonical-src|width|height|alt)=\"([^\"]*)\"", re.I)
NOT_SHOT = re.compile(r"shields\.io|badge|badgen|\.svg(\?|$)|actions/workflows|buymeacoffee|buy-me-a-coffee|ko-fi|"
                      r"paypal|liberapay|patreon|opencollective|discord|star-history|contrib\.rocks|"
                      r"/logo|logo[-_.]|icon[-_.]|favicon|awesome\.re|forthebadge|hits\.|visitor", re.I)
SHOT_MIN_W, SHOT_MIN_H, SHOT_MAX_RATIO = 400, 220, 3.2
_size_cache = {}


def image_size(url):
    """(width, height) from the start of a PNG, GIF, JPEG or WebP file, or None."""
    if url in _size_cache:
        return _size_cache[url]
    size = None
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "awesome-webos-catalog", "Range": "bytes=0-131071"})
        with urllib.request.urlopen(req, timeout=15) as r:
            data = r.read(131072)
        size = sniff_size(data)
    except Exception as ex:
        print(f"WARN: image size unknown for {url}: {ex}", file=sys.stderr)
    _size_cache[url] = size
    return size


def sniff_size(d):
    import struct
    if d[:8] == b"\x89PNG\r\n\x1a\n" and len(d) >= 24:
        return struct.unpack(">II", d[16:24])
    if d[:6] in (b"GIF87a", b"GIF89a") and len(d) >= 10:
        return struct.unpack("<HH", d[6:10])
    if d[:4] == b"RIFF" and d[8:12] == b"WEBP" and len(d) >= 30:
        kind = d[12:16]
        if kind == b"VP8X":
            return (1 + int.from_bytes(d[24:27], "little"), 1 + int.from_bytes(d[27:30], "little"))
        if kind == b"VP8 " and len(d) >= 30:
            w, h = struct.unpack("<HH", d[26:30])
            return (w & 0x3FFF, h & 0x3FFF)
        if kind == b"VP8L" and len(d) >= 25:
            b = int.from_bytes(d[21:25], "little")
            return ((b & 0x3FFF) + 1, ((b >> 14) & 0x3FFF) + 1)
    if d[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(d):
            if d[i] != 0xFF:
                i += 1
                continue
            marker = d[i + 1]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                h, w = struct.unpack(">HH", d[i + 5:i + 9])
                return (w, h)
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            i += 2 + int.from_bytes(d[i + 2:i + 4], "big")
    return None


def looks_like_screenshot(w, h):
    return w >= SHOT_MIN_W and h >= SHOT_MIN_H and w / h <= SHOT_MAX_RATIO and h / w <= 2.5


USER_ASSET = re.compile(r'href="(https://github\.com/user-attachments/assets/[\w-]+)"')


def image_url(repo, src, page, at):
    """The address the site and the TV app can load for an <img src> in the README's HTML.
    GitHub gives pictures kept in the repository as paths relative to the README, so they are
    read from raw.githubusercontent.com. Pictures uploaded to an issue or a README edit come as
    private-user-images addresses whose token runs out within minutes; the github.com address
    of the link around them stays valid."""
    if src.startswith("//"):
        src = "https:" + src
    if re.match(r"(?i)^[a-z][a-z0-9+.-]*:", src):
        if not src.startswith("https://"):
            return None
        if "private-user-images.githubusercontent.com" in src:
            m = None
            for m in USER_ASSET.finditer(page, max(0, at - 600), at):
                pass
            return m.group(1) if m else None
        m = re.match(r"https://github\.com/([^/]+/[^/]+)/blob/(.+)$", src)
        if m:
            return f"https://raw.githubusercontent.com/{m.group(1)}/{m.group(2)}"
        return src
    if src.startswith("#"):
        return None
    path = src.split("#")[0].lstrip("/")
    while path.startswith("./"):
        path = path[2:]
    if not path or ".." in path.split("/"):
        return None
    return f"https://raw.githubusercontent.com/{repo}/HEAD/{path}"


def screenshots(repo, limit=6):
    shots = []
    page = readme_html(repo)
    for tag in IMG.finditer(page):
        attrs = {k.lower(): html.unescape(v) for k, v in ATTR.findall(tag.group(0))}
        src, original = attrs.get("src", ""), attrs.get("data-canonical-src", "")
        src = image_url(repo, src, page, tag.start())
        if not src or src in shots:
            continue
        if NOT_SHOT.search(src) or NOT_SHOT.search(original) or re.search(r"badge|button|logo|icon", attrs.get("alt", ""), re.I):
            continue
        dw, dh = attrs.get("width", ""), attrs.get("height", "")
        if (dw.isdigit() and int(dw) < SHOT_MIN_W // 2) or (dh.isdigit() and int(dh) < SHOT_MIN_H // 2):
            continue
        # A size that can't be read keeps the picture; the site and the TV app hide it if it
        # turns out small when it loads.
        size = image_size(src)
        if size is not None and not looks_like_screenshot(*size):
            continue
        shots.append(src)
        if len(shots) == limit:
            break
    return shots


def plain_notes(md, limit=1200):
    """A release's notes as short plain text: Markdown marks and links taken out."""
    text = re.sub(r"<!--.*?-->|<[^>]+>", "", md or "", flags=re.S)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"(?m)^\s{0,3}#{1,6}\s*", "", text)
    text = re.sub(r"(\*\*|__|`)", "", text)
    text = re.sub(r"(?m)^\s*[*+]\s+", "- ", text)
    text = re.sub(r"\n{3,}", "\n\n", text.replace("\r", "")).strip()
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + " …"


ARCH = re.compile(r"aarch64|arm64|armv7\w*|armhf|arm|x86[_-]?64|amd64|x64|x86|i386|mips|all|noarch", re.I)


def selectors(value):
    """overrides.asset: regex | [regex, ...] | {regex: label or options}"""
    if isinstance(value, str):
        return [(value, None)]
    if isinstance(value, list):
        return [(x, None) for x in value]
    return list(value.items())


def asset_options(value, default_root):
    if not isinstance(value, dict):
        return value, default_root
    label = value.get("label")
    if set(value) - {"label", "root"} or (label is not None and not isinstance(label, str)):
        raise ValueError(f"Invalid asset options: {value!r}")
    if "root" in value and not isinstance(value["root"], bool) and value["root"] != "optional":
        raise ValueError(f"Invalid asset root requirement: {value['root']!r}")
    return label, value.get("root", default_root)


VERSION = re.compile(r"v?\d+(\.\d+)*", re.I)


def auto_labels(names):
    """Dosya adlarında farklı olan kısmı etiket yapar (arm/arm64, 1080p/720p, webOS22+).

    Ortak parçalar ve sürüm numaraları atılır; böylece etiket yeni release'lerde değişmez.
    """
    parts = [re.split(r"[_\-\s]+", re.sub(r"\.ipk$", "", n, flags=re.I)) for n in names]
    common = set(parts[0]).intersection(*parts[1:])
    labels = []
    for toks in parts:
        rest = [t for t in toks if t not in common and not VERSION.fullmatch(t)]
        labels.append("-".join(rest) or "standard")
    if len(set(labels)) == len(labels):
        return labels
    return [re.sub(r"\.ipk$", "", n, flags=re.I) for n in names]


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


OFFICIAL_API = "https://repo.webosbrew.org/api/apps.json"


def official_packages():
    """Resmi webosbrew deposunun uygulamaları. Sitede isteğe bağlı gösterilir; apps.json'a girmez."""
    try:
        req = urllib.request.Request(OFFICIAL_API, headers={"User-Agent": "awesome-webos-catalog"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
        return data.get("packages", data) if isinstance(data, dict) else data
    except Exception as e:
        print(f"WARN: resmi katalog okunamadı: {e}", file=sys.stderr)
        return None


def official_site_entry(p):
    absu = lambda u: urllib.parse.urljoin(OFFICIAL_API, u) if u else None
    m = p.get("manifest") or {}
    entry = {
        "id": p["id"], "title": p.get("title", p["id"]), "source": "official",
        "category": p.get("category", "utility"),
        "iconUri": absu(p.get("iconUri")),
        "shortDescription": (p.get("shortDescription") or m.get("appDescription") or "")[:200],
        "fullDescriptionUrl": absu(p.get("fullDescriptionUrl")),
        "pageUrl": f"https://repo.webosbrew.org/apps/{p['id']}/",
        "manifest": {k: m[k] for k in ("version", "ipkSize", "rootRequired", "sourceUrl") if k in m},
    }
    if m.get("ipkUrl"):
        entry["manifest"]["ipkUrl"] = absu(m["ipkUrl"])
    if (p.get("requirements") or {}).get("webosRelease"):
        entry["webos"] = p["requirements"]["webosRelease"]
    return entry


report = load(REPORT, [])
ov = load(OVERRIDES, {})
exclude = {x.lower() for x in ov.get("exclude", [])}
pick = {k.lower(): v for k, v in ov.get("asset", {}).items()}
root = {k.lower(): v for k, v in ov.get("root", {}).items()}
cat_override = {k.lower(): v for k, v in ov.get("category", {}).items()}
allow_pre = {x.lower() for x in ov.get("allow_prerelease", [])}
state = load(f"{CACHE}/state.json", {})
icon_cache = f"{CACHE}/icons"
os.makedirs(icon_cache, exist_ok=True)
os.makedirs(f"{SITE}/icons", exist_ok=True)
official_list = official_packages()
official = {p["id"] for p in official_list or []}
 
packages, seen, notes, used, jobs, multi, built = [], {}, [], set(), [], [], []
store = {}  # extra details for the TV app (store.json); Homebrew Channel never reads it
counts, repo_counts = {}, {}  # GitHub's .ipk download counts (all sources, not only this catalog)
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
    assets, picks = e["ipks"], []
    if not why:
        if key in pick:
            for pat, lab in selectors(pick[key]):
                hit = next((x for x in assets if re.search(pat, x["name"]) and all(x is not q[0] for q in picks)), None)
                if hit:
                    picks.append((hit, lab))
            if not picks:
                why = "overrides.asset deseni hiçbir dosyayla eşleşmedi"
        elif len(assets) <= 2:
            picks = [(x, None) for x in assets]
        else:
            why = "2'den fazla .ipk, overrides.asset (liste) gerekli: " + ", ".join(x["name"] for x in assets)
    if why:
        notes.append(f"- {e['name']} (`{repo}`): atlandı — {why}")
        continue
    if len(assets) > 1:
        multi.append(f"- {e['name']} (`{repo}`): " + ", ".join(
            f"**{x['name']}**" if any(x is q[0] for q in picks) else x["name"] for x in assets))
    auto = auto_labels([x["name"] for x, _ in picks]) if len(picks) > 1 else None
    for i, (asset, options) in enumerate(picks):
        label, requirement = asset_options(options, root.get(key))
        jobs.append((e, asset, (label or auto[i]) if auto else None, requirement))

for e, a, label, requirement in jobs:
    repo, key = e["repo"], e["repo"].lower()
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
    if app_id in seen and seen[app_id] != repo:
        notes.append(f"- {e['name']} (`{repo}`): atlandı — id `{app_id}` zaten `{seen[app_id]}` tarafından kullanılıyor")
        continue
    seen[app_id] = repo
    icon_uri = f"{BASE}/icons/{cached['icon']}" if cached.get("icon") else f"https://github.com/{repo.split('/')[0]}.png"
    if cached.get("icon"):
        used.add(cached["icon"])
    manifest = {
        "id": app_id, "version": cached["version"], "type": cached["type"], "title": cached["title"],
        "iconUri": icon_uri, "sourceUrl": f"https://github.com/{repo}", "ipkUrl": a["url"],
        "ipkHash": {"sha256": cached["sha256"]}, "ipkSize": cached["size"],
    }
    if requirement is not None:
        manifest["rootRequired"] = requirement
    category = cat_override.get(key) or CATEGORIES.get(e.get("category"), ("utility",))[0]
    desc = e.get("desc") or e["name"]
    slug = app_id + (f"-{slugify(label)}" if label else "")
    write_description(slug, repo, category, desc, a["name"], label, requirement)
    pkg = {
        "category": category,
        "fullDescriptionUrl": f"{BASE}/apps/{slug}/full_description.html",
        "id": app_id, "title": cached["title"] + (f" ({label})" if label else ""), "iconUri": icon_uri,
        "shortDescription": desc[:200], "manifest": manifest,
    }
    if label:
        pkg["variant"] = label
    packages.append(pkg)
    store[slug] = {k: v for k, v in {
        "repo": repo, "stars": e.get("stars"), "license": e.get("license"), "pushed": (e.get("pushed") or "")[:10] or None,
        "released": (e.get("published") or "")[:10] or None, "tag": e.get("tag"), "notes": plain_notes(e.get("notes")) or None,
        "screenshots": screenshots(repo) or None}.items() if v is not None}
    built.append((slug, cached["version"]))
    if isinstance(e.get("downloads"), int):
        counts[slug] = e["downloads"]
        repo_counts[key] = e["downloads"]
 
# "New and updated" shelf on the website: remember when each package first appeared and when
# its version last changed. The previous history comes from the live site, or from the Actions
# cache if the site can't be reached. Homebrew Channel never reads history.json.
def fetch_json(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "awesome-webos-catalog"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except Exception:
        return None


def slug_from_url(url):
    part = (url or "").split("/apps/", 1)
    return part[1].split("/", 1)[0] if len(part) == 2 else None


today = datetime.now(timezone.utc).date().isoformat()
history = fetch_json(f"{BASE}/history.json") or load(f"{CACHE}/history.json", None)
first_run = history is None
if first_run:
    # No history yet: what is already published counts as known, so the shelf only shows apps
    # that are new in this build. If even that can't be read, nothing is marked new this time.
    published = fetch_json(f"{BASE}/apps.json")
    history = {}
    for p in (published or {}).get("packages", []):
        slug_p = slug_from_url(p.get("fullDescriptionUrl"))
        if slug_p:
            history[slug_p] = {"added": None, "updated": None, "version": p.get("manifest", {}).get("version")}
    if published is None:
        history = {slug_b: {"added": None, "updated": None, "version": ver} for slug_b, ver in built}
fresh_new, fresh_upd = [], []
for slug_b, ver in built:
    h = history.get(slug_b)
    if h is None:
        history[slug_b] = {"added": today, "updated": today, "version": ver}
        fresh_new.append(slug_b)
    elif h.get("version") != ver:
        history[slug_b] = dict(h, version=ver, updated=today)
        fresh_upd.append(slug_b)
for path in (f"{SITE}/history.json", f"{CACHE}/history.json"):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(history, f, indent=1, sort_keys=True)

for icon in used:
    shutil.copy(f"{icon_cache}/{icon}", f"{SITE}/icons/{icon}")
live = {str(a["id"]) for e in report for a in e.get("ipks", [])}
state = {k: v for k, v in state.items() if k in live}
with open(f"{CACHE}/state.json", "w", encoding="utf-8") as f:
    json.dump(state, f, indent=1)
with open(f"{SITE}/apps.json", "w", encoding="utf-8") as f:
    json.dump({"paging": {"page": 1, "count": len(packages), "maxPage": 1, "itemsTotal": len(packages)},
               "packages": packages}, f, indent=2, ensure_ascii=False)
# Download counts for the website and the CATALOG.md badge. GitHub counts every download of a
# release file, wherever it came from, so these are totals, not catalog-only installs.
# Homebrew Channel never reads stats.json.
total = sum(repo_counts.values())
with open(f"{SITE}/stats.json", "w", encoding="utf-8") as f:
    json.dump({"updated": today, "total": total, "apps": counts}, f, indent=1, sort_keys=True)


def short(n):
    for div, unit in ((1_000_000, "M"), (1_000, "k")):
        if n >= div:
            return f"{n / div:.1f}".rstrip("0").rstrip(".") + unit
    return str(n)


# Stars, licence, release notes and screenshots for the Awesome webOS TV app, by catalog slug.
with open(f"{SITE}/store.json", "w", encoding="utf-8") as f:
    json.dump({"updated": today, "apps": store}, f, ensure_ascii=False, separators=(",", ":"))
with open(f"{SITE}/downloads-badge.json", "w", encoding="utf-8") as f:
    json.dump({"schemaVersion": 1, "label": "app downloads", "message": short(total), "color": "blueviolet"}, f)
# Sitede isteğe bağlı gösterilen resmi depo uygulamaları (Homebrew Channel bunu okumaz).
with open(f"{SITE}/official.json", "w", encoding="utf-8") as f:
    json.dump({"available": official_list is not None,
               "packages": [official_site_entry(p) for p in official_list or [] if p.get("id")]},
              f, ensure_ascii=False)

# Web sitesi + PWA dosyaları (.github/site). sw.js içindeki __BUILD__ her derlemede değişir,
# böylece kurulu PWA yeni sürümü alır.
web = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site")
build_id = hashlib.sha256()
for name in sorted(os.listdir(web)):
    shutil.copy(os.path.join(web, name), f"{SITE}/{name}")
    with open(os.path.join(web, name), "rb") as f:
        build_id.update(f.read())
with open(f"{SITE}/apps.json", "rb") as f:
    build_id.update(f.read())
with open(f"{SITE}/sw.js", encoding="utf-8") as f:
    sw = f.read().replace("__BUILD__", build_id.hexdigest()[:12])
with open(f"{SITE}/sw.js", "w", encoding="utf-8") as f:
    f.write(sw)

summary = ([f"# Katalog: {len(packages)} uygulama", "", f"GitHub'daki toplam .ipk indirmesi: {total}", "",
            f"Bu derlemede yeni: {len(fresh_new)}, güncellenen: {len(fresh_upd)}"
            + (" (ilk geçmiş kaydı oluşturuldu)" if first_run else ""), "", f"## Birden fazla .ipk olanlar ({len(multi)})", "",
            "Kalın yazılanlar katalogda. Diğerlerini eklemek için `catalog-overrides.json` → `asset` listesine ekle.", ""]
           + multi + ["", f"## Atlananlar ({len(notes)})", ""] + notes)
with open("catalog-report.md", "w", encoding="utf-8") as f:
    f.write("\n".join(summary))
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
        f.write("\n".join(summary))
print("\n".join(summary))