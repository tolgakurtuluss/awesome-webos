/* Awesome webOS for the TV: an app store for the Awesome webOS catalog.
   It reads the catalog from GitHub Pages, checks which apps are on the TV and installs, updates
   and removes them through Homebrew Channel's own service.
   Plain ES5 for old TV browsers (Chromium 38 on webOS 3): no fetch, no arrow functions, no
   Array.prototype.find/includes, no Object.assign, no CSS variables. */
(function () {
  "use strict";

  var VERSION = "0.3.0";
  var BASE = "https://tolgakurtuluss.github.io/awesome-webos/";
  var CATALOG = BASE + "apps.json";
  var HBC = "org.webosbrew.hbchannel";
  var HBC_SVC = "luna://org.webosbrew.hbchannel.service/";
  var APPMGR = "luna://com.webos.applicationManager/";
  var SELF = "com.tk.awesomewebos";
  var FRESH_DAYS = 14;
  /* App sources. Awesome webOS is always on; the others use Homebrew Channel's repository format
     (a list of packages, each with a manifest), so any webosbrew-style repo.json can be added. */
  var PRESETS = [
    { url: "https://repo.webosbrew.org/api/apps.json", name: "Homebrew Channel (webosbrew)", on: true },
    { url: "https://itsrealm12c.github.io/repo.json", name: "itsRealM12C", on: true }
  ];
  var SHELF_MAX = 18;
  var COLS = 5;
  var CATS = [
    ["multimedia", "Multimedia", "#ff5f8f"], ["homemedia", "Home media", "#ff9646"], ["streaming", "Streaming", "#f5b400"],
    ["game", "Games", "#3ecf6e"], ["launcher", "Launchers", "#9b7bff"], ["screensaver", "Screensavers", "#3db8ff"],
    ["amblight", "Ambient light", "#e5c400"], ["utility", "Utilities", "#22c3b0"], ["system", "System", "#8a94b8"],
    ["internet", "Internet", "#4f86ff"]
  ];
  var CAT = {};
  CATS.forEach(function (c) { CAT[c[0]] = { name: c[1], color: c[2] }; });
  var SORTS = [["popular", "Most downloaded"], ["stars", "GitHub stars"], ["updated", "Recently updated"], ["name", "Name"], ["size", "Size"]];
  var ROOTS = [["any", "Any"], ["noroot", "No root needed"], ["root", "Needs root"]];
  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 461, ESC: 27, BKSP: 8, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406 };

  var apps = [], byId = {}, stats = {}, extra = {}, catalogDate = "";
  var sources = [], loaded = {}, base = null;
  var installed = {}, installedKnown = false, others = 0;
  var hbc = { checked: false, present: null, root: null };
  var jobs = {}, queue = [], running = null;
  var settings = { theme: "dark", hover: "on", sort: "popular", dir: "desc", root: "any", src: "all" };
  var view = { page: "discover", cat: "", q: "", memory: {} };

  var $ = function (id) { return document.getElementById(id); };

  /* Scale the 1920x1080 layout to the TV's real web resolution (1280x720 on many sets). */
  function scale() { document.documentElement.style.fontSize = (16 * window.innerWidth / 1920) + "px"; }
  scale();
  window.addEventListener("resize", function () { scale(); ensureVisible(true); });
  function rem() { return 16 * window.innerWidth / 1920; }

  /* ---------- Helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }
  function first(list, fn) { for (var i = 0; i < list.length; i++) if (fn(list[i])) return list[i]; return null; }
  function get(url, cb) {
    var x = new XMLHttpRequest();
    x.open("GET", url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 600000), true);
    x.timeout = 25000;
    x.onload = function () { cb(x.status >= 200 && x.status < 300 ? x.responseText : null); };
    x.onerror = x.ontimeout = function () { cb(null); };
    x.send();
  }
  function parse(t) { try { return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  function keep(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function count(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function mb(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function day(iso) {
    if (!iso) return "";
    var d = new Date(iso + "T12:00:00Z");
    if (isNaN(d.getTime())) return iso;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return d.getUTCDate() + " " + months[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }
  function ago(iso) {
    if (!iso) return "";
    var days = Math.floor((Date.now() - new Date(iso + "T12:00:00Z").getTime()) / 864e5);
    if (isNaN(days)) return "";
    if (days < 1) return "today";
    if (days < 2) return "yesterday";
    if (days < 31) return days + " days ago";
    if (days < 365) return Math.floor(days / 30) + " mo ago";
    return Math.floor(days / 365) + " y ago";
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }
  function slugOf(a) { var u = a.fullDescriptionUrl || "", i = u.indexOf("/apps/"); return i >= 0 ? u.slice(i + 6).split("/")[0] : a.id; }
  function catOf(slug) { return CAT[slug] || { name: slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : "Other", color: "#8a94b8" }; }
  function repoOf(a) { var u = (a.manifest && a.manifest.sourceUrl) || "", m = /github\.com\/([^\/]+)\/([^\/?#]+)/.exec(u); return m ? m[1] + "/" + m[2] : ""; }
  function icon(img, a) {
    img.onerror = function () { img.onerror = null; img.src = "icon130.png"; };
    img.src = (a && a.iconUri) || "icon130.png";
  }
  /* Version strings: numeric parts compared one by one, so 1.10 is newer than 1.9. */
  function newer(have, latest) {
    if (!have || !latest) return false;
    var a = String(have).split(/[^0-9]+/), b = String(latest).split(/[^0-9]+/);
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var x = parseInt(a[i] || "0", 10) || 0, y = parseInt(b[i] || "0", 10) || 0;
      if (y > x) return true;
      if (y < x) return false;
    }
    return false;
  }
  var toastTimer;
  function toast(t, ms) {
    var n = $("toast");
    n.textContent = t;
    n.className = "show";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { n.className = ""; }, ms || 4500);
  }

  /* ---------- Luna calls ---------- */
  /* A bridge is kept until its call is done, or the TV may drop the answer. For a subscription,
     the callback returns true when it wants no more answers. */
  var bridges = [];
  function luna(uri, params, cb) {
    if (typeof PalmServiceBridge === "undefined") {
      setTimeout(function () { if (cb) cb({ returnValue: false, errorText: "Not running on a TV" }); }, 0);
      return;
    }
    var b = new PalmServiceBridge(), sub = !!(params && params.subscribe);
    bridges.push(b);
    b.onservicecallback = function (msg) {
      var r = parse(msg) || {};
      var done = cb ? cb(r) : true;
      if (!sub || done || r.returnValue === false) {
        var i = bridges.indexOf(b);
        if (i >= 0) bridges.splice(i, 1);
        try { if (sub) b.cancel(); } catch (e) { /* older bridges have no cancel */ }
      }
    };
    b.call(uri, JSON.stringify(params || {}));
  }
  function launch(id, params, cb) { luna(APPMGR + "launch", { id: id, params: params || {} }, cb); }
  function failed(r) { return !r || r.returnValue === false || !!r.errorText; }

  /* ---------- Homebrew Channel ---------- */
  function checkHbc(cb) {
    luna(HBC_SVC + "getConfiguration", {}, function (r) {
      hbc.checked = true;
      if (!failed(r)) { hbc.present = true; hbc.root = !!r.root; }
      else {
        hbc.present = null;
        luna(APPMGR + "getAppLoadStatus", { appId: HBC }, function (s) {
          if (!failed(s) && s.exist === false) hbc.present = false;
          statusBar();
        });
      }
      statusBar();
      if (cb) cb();
    });
  }
  function diskSpace() {
    luna(HBC_SVC + "exec", { command: "df -k /media/developer 2>/dev/null | tail -1" }, function (r) {
      if (failed(r) || !r.stdoutString) return;
      var parts = r.stdoutString.trim().split(/\s+/), free = parseInt(parts[3], 10);
      if (!isNaN(free)) {
        $("st-disk").textContent = (free * 1024 >= 1073741824 ? (free / 1048576).toFixed(1) + " GB" : Math.round(free / 1024) + " MB") + " free";
        $("st-disk").hidden = false;
      }
    });
  }
  function addCatalog() {
    launch(HBC, { launchMode: "addRepository", url: CATALOG }, function (r) { if (failed(r)) noHbc(); });
    toast("Homebrew Channel opens with this catalog filled in. Choose Add repository there.", 6000);
  }
  function noHbc() {
    showModal("Homebrew Channel is needed", "Apps are installed through Homebrew Channel, and it isn't on this TV or didn't answer. Rooting the TV usually installs it; see webosbrew.org. You can still browse the catalog.", [["OK", "pri", hideModal]]);
  }

  /* ---------- Which apps are on this TV ---------- */
  function readInstalled(done) {
    luna(APPMGR + "listApps", {}, function (r) {
      if (!failed(r) && r.apps && r.apps.length) {
        var map = {};
        each(r.apps, function (x) { if (x && x.id) map[x.id] = x.version || "?"; });
        finishInstalled(map, done);
        return;
      }
      readOneByOne(done);
    });
  }
  /* Without listApps, ask about each catalog app: Homebrew Channel's getAppInfo first, then
     the application manager's. Six at a time keeps the TV responsive. */
  function readOneByOne(done) {
    var ids = apps.map(function (a) { return a.id; }).filter(function (id, i, all) { return all.indexOf(id) === i; });
    var map = {}, next = 0, active = 0, viaHbc = true;
    if (!ids.length) { finishInstalled(map, done); return; }
    function ask(id) {
      active++;
      var uri = viaHbc ? HBC_SVC + "getAppInfo" : APPMGR + "getAppInfo";
      luna(uri, viaHbc ? { id: id } : { id: id }, function (r) {
        var info = r && r.appInfo;
        if (!failed(r) && info && info.version) map[id] = info.version;
        else if (viaHbc && r && /service|denied|not found|unknown/i.test(r.errorText || "") && !/app/i.test(r.errorText || "")) viaHbc = false;
        active--;
        pump();
      });
    }
    function pump() {
      while (active < 6 && next < ids.length) ask(ids[next++]);
      if (!active && next >= ids.length) finishInstalled(map, done);
    }
    pump();
  }
  function finishInstalled(map, done) {
    var inCatalog = 0;
    installed = {};
    others = 0;
    for (var id in map) if (map.hasOwnProperty(id)) {
      if (byId[id]) { installed[id] = map[id]; inCatalog++; }
    }
    installedKnown = typeof PalmServiceBridge !== "undefined";
    updateBadge();
    refreshCards();
    if (done) done(inCatalog);
  }
  function stateOf(a) {
    var have = installed[a.id];
    if (jobs[a.id]) return "busy";
    if (!have) return "none";
    return newer(have, a.manifest && a.manifest.version) ? "update" : "installed";
  }
  function updates() {
    var seen = {};
    return apps.filter(function (a) {
      if (seen[a.id] || stateOf(a) !== "update") return false;
      seen[a.id] = 1;
      return true;
    });
  }
  function updateBadge() {
    var n = updates().length, b = $("upd-n");
    b.textContent = String(n);
    b.hidden = !n;
  }

  /* ---------- Install, update and remove through Homebrew Channel ---------- */
  function install(a, quiet) {
    var m = a.manifest || {};
    if (jobs[a.id]) return;
    if (!m.ipkUrl && a.manifestUrl && !a.fetchedManifest) {
      toast("Reading " + a.title + "'s package details…", 2000);
      get(a.manifestUrl, function (t) {
        var got = parse(t);
        a.fetchedManifest = true;
        if (got) {
          for (var k in got) if (got.hasOwnProperty(k) && a.manifest[k] === undefined) a.manifest[k] = got[k];
          if (a.manifest.ipkUrl) a.manifest.ipkUrl = absolute(a.manifest.ipkUrl, a.manifestUrl);
          if (typeof a.manifest.ipkHash === "string") a.manifest.ipkHash = { sha256: a.manifest.ipkHash };
        }
        install(a, quiet);
      });
      return;
    }
    if (hbc.present === false) { noHbc(); return; }
    if (!m.ipkUrl || !m.ipkHash || !m.ipkHash.sha256) { toast("This app has no package to install."); return; }
    jobs[a.id] = { text: "Waiting", progress: 0, app: a };
    queue.push(a);
    refreshJob(a);
    if (!quiet) toast((installed[a.id] ? "Updating " : "Installing ") + a.title + "…", 3000);
    runQueue();
  }
  function runQueue() {
    if (running || !queue.length) return;
    var a = queue.shift(), m = a.manifest, job = jobs[a.id], wasThere = !!installed[a.id];
    running = a;
    job.text = "Downloading";
    refreshJob(a);
    luna(HBC_SVC + "install", { id: a.id, ipkUrl: m.ipkUrl, ipkHash: m.ipkHash.sha256, subscribe: true }, function (r) {
      if (failed(r)) {
        delete jobs[a.id];
        running = null;
        refreshJob(a);
        if (/service|not found|denied/i.test(r.errorText || "") && !hbc.present) noHbc();
        else toast(a.title + " was not installed: " + (r.errorText || "Homebrew Channel reported an error."), 8000);
        runQueue();
        return true;
      }
      if (r.statusText) job.text = r.statusText.replace(/…|\.\.\./g, "");
      if (typeof r.progress === "number") job.progress = r.progress;
      if (r.finished) {
        delete jobs[a.id];
        running = null;
        installed[a.id] = m.version;
        updateBadge();
        refreshJob(a);
        toast(a.title + (wasThere ? " is updated to " + m.version + "." : " is installed."), 4000);
        runQueue();
        return true;
      }
      refreshJob(a);
      return false;
    });
  }
  function uninstall(a) {
    showModal("Remove " + a.title + "?", "The app and the data it keeps on the TV are removed. You can install it again from here.", [
      ["Remove", "warn", function () {
        hideModal();
        jobs[a.id] = { text: "Removing", progress: 0, app: a };
        refreshJob(a);
        luna(HBC_SVC + "uninstall", { id: a.id }, function (r) {
          delete jobs[a.id];
          if (failed(r)) toast(a.title + " was not removed: " + (r.errorText || "Homebrew Channel reported an error."), 8000);
          else { delete installed[a.id]; toast(a.title + " is removed."); }
          updateBadge();
          refreshJob(a);
        });
      }],
      ["Cancel", "", hideModal]
    ]);
  }
  function openInstalled(a) {
    launch(a.id, {}, function (r) { if (failed(r)) toast(a.title + " could not be opened: " + (r.errorText || "unknown error")); });
  }
  function updateAll() {
    var list = updates();
    if (!list.length) { toast("Everything is up to date."); return; }
    each(list, function (a) { install(a, true); });
    toast("Updating " + plural(list.length, "app", "apps") + ", one after another.", 4000);
  }

  /* ---------- Data ---------- */
  function loadSources() {
    var saved = parse(keep("store-sources")) || [];
    sources = [{ url: CATALOG, name: "Awesome webOS", on: true, fixed: true }];
    each(PRESETS, function (p) {
      var s = first(saved, function (x) { return x.url === p.url; });
      sources.push({ url: p.url, name: p.name, on: s ? !!s.on : p.on, preset: true });
    });
    each(saved, function (x) {
      if (x.url && x.url !== CATALOG && !first(sources, function (y) { return y.url === x.url; })) sources.push({ url: x.url, name: x.name || hostOf(x.url), on: x.on !== false });
    });
  }
  function saveSources() {
    keep("store-sources", JSON.stringify(sources.filter(function (s) { return !s.fixed; }).map(function (s) { return { url: s.url, name: s.name, on: s.on }; })));
  }
  function hostOf(u) { var m = /^https?:\/\/([^\/]+)/.exec(u || ""); return m ? m[1].replace(/^www\./, "") : u; }
  function absolute(u, from) {
    if (!u || /^[a-z]+:/i.test(u)) return u || "";
    if (u.indexOf("//") === 0) return "https:" + u;
    var origin = /^(https?:\/\/[^\/]+)/.exec(from)[1];
    if (u.charAt(0) === "/") return origin + u;
    return from.replace(/[^\/]*([?#].*)?$/, "") + u;
  }
  /* A webosbrew repository: {packages: [...]}, a bare list, or a paged list. Relative links
     are made absolute, and a broken entry is skipped rather than breaking the source. */
  function readRepo(text, url) {
    var d = parse(text), list = d && (d.packages || (d.length !== undefined ? d : null));
    if (!list || !list.length) return null;
    var out = [];
    each(list, function (p) {
      if (!p || !p.id || !p.title) return;
      var m = p.manifest || {};
      p.iconUri = absolute(p.iconUri || m.iconUri, url);
      p.fullDescriptionUrl = absolute(p.fullDescriptionUrl, url);
      p.manifestUrl = absolute(p.manifestUrl, url);
      if (m.ipkUrl) m.ipkUrl = absolute(m.ipkUrl, url);
      if (typeof m.ipkHash === "string") m.ipkHash = { sha256: m.ipkHash };
      p.manifest = m;
      out.push(p);
    });
    return out;
  }
  function load(force) {
    loadSources();
    var cached = parse(keep("store-cache"));
    if (cached && cached.apps && !force) { base = cached; extrasFromCache(); take(); }
    var got = {}, left = 4;
    var done = function () {
      if (--left) return;
      if (!got.apps) {
        if (!cached) { render(); toast("The catalog could not be loaded. Check the TV's internet connection.", 8000); }
        else toast("Showing the catalog saved on this TV. It could not be refreshed.");
        return;
      }
      base = { apps: got.apps, stats: got.stats || {}, hist: got.hist || {}, extra: got.extra || {}, time: Date.now() };
      keep("store-cache", JSON.stringify(base));
      take();
      if (force) toast("Catalog refreshed: " + plural(apps.length, "app", "apps") + ".");
    };
    get(CATALOG, function (t) { var d = parse(t); got.apps = d && d.packages; done(); });
    get(BASE + "stats.json", function (t) { got.stats = parse(t); done(); });
    get(BASE + "history.json", function (t) { got.hist = parse(t); done(); });
    get(BASE + "store.json", function (t) { got.extra = parse(t); done(); });
    each(sources, function (src) { if (!src.fixed && src.on) loadSource(src); });
  }
  function loadSource(src, cb) {
    get(src.url, function (t) {
      var list = t ? readRepo(t, src.url) : null;
      src.error = list ? "" : t ? "This address doesn't hold a webOS app repository." : "Couldn't be reached.";
      if (list) {
        loaded[src.url] = list;
        try { keep("store-src:" + src.url, JSON.stringify(list)); } catch (e) { /* storage full: still shown this time */ }
      }
      if (base) take();
      if (cb) cb(list);
    });
  }
  function extrasFromCache() {
    each(sources, function (src) {
      if (!src.fixed && src.on && !loaded[src.url]) { var l = parse(keep("store-src:" + src.url)); if (l) loaded[src.url] = l; }
    });
  }
  /* One list of apps from every source that is on. The same package (same id and file) from
     several sources shows once, with every source named; a different package with the same id
     shows as its own entry from that source. Updates follow the first source that has the app. */
  function take() {
    if (!base) return;
    stats = base.stats || {};
    extra = (base.extra && base.extra.apps) || {};
    catalogDate = (base.extra && base.extra.updated) || stats.updated || "";
    var dl = stats.apps || {}, hist = base.hist || {};
    var since = new Date(Date.now() - FRESH_DAYS * 864e5).toISOString().slice(0, 10);
    var list = [], seen = {};
    byId = {};
    var keyOf = function (p) { var m = p.manifest || {}; return p.id + "|" + ((m.ipkHash && m.ipkHash.sha256) || m.ipkUrl || m.version || p.manifestUrl || ""); };
    each(base.apps, function (raw) {
      var p = copy(raw), s = slugOf(p), h = hist[s], x = extra[s] || {};
      p.slug = s;
      p.src = [sources[0].name];
      p.home = sources[0].url;
      p.downloads = typeof dl[s] === "number" ? dl[s] : null;
      p.stars = typeof x.stars === "number" ? x.stars : null;
      p.added = (h && h.added) || "";
      p.changed = (h && (h.updated || h.added)) || x.released || "";
      p.fresh = h && h.added && h.added >= since ? "new" : h && h.updated && h.updated >= since ? "updated" : "";
      p.repo = repoOf(p);
      p.extra = x;
      seen[keyOf(p)] = p;
      list.push(p);
    });
    // Sources rank in list order: Awesome webOS first, then Homebrew Channel's official
    // repository, then other sources. An app that a higher source already has is not
    // shown again from a lower one, even when the lower one carries another version of it.
    var owner = {}, first = {};
    each(list, function (p) { owner[p.id] = sources[0].url; if (!first[p.id]) first[p.id] = p; });
    each(sources, function (src) {
      if (src.fixed || !src.on || !loaded[src.url]) return;
      each(loaded[src.url], function (raw) {
        var k = keyOf(raw), mine = owner[raw.id];
        if (mine && mine !== src.url) { if (first[raw.id].src.indexOf(src.name) < 0) first[raw.id].src.push(src.name); return; }
        if (seen[k]) return;
        var p = copy(raw);
        p.slug = src.url + "#" + p.id + "#" + (p.variant || "");
        p.src = [src.name];
        p.home = src.url;
        p.downloads = null; p.stars = null; p.added = ""; p.changed = ""; p.fresh = "";
        p.repo = repoOf(p);
        p.extra = {};
        seen[k] = p;
        owner[p.id] = src.url;
        if (!first[p.id]) first[p.id] = p;
        list.push(p);
      });
    });
    apps = list;
    each(apps, function (p) { if (!byId[p.id]) byId[p.id] = p; });
    render();
    clearTimeout(installedTimer);
    installedTimer = setTimeout(function () { readInstalled(function () { if (view.page === "updates" || view.page === "library") render(); }); }, 700);
  }
  var installedTimer = null;
  function copy(o) { var r = {}; for (var k in o) if (o.hasOwnProperty(k)) r[k] = o[k]; r.manifest = {}; var m = o.manifest || {}; for (var j in m) if (m.hasOwnProperty(j)) r.manifest[j] = m[j]; return r; }

  /* ---------- Sorting and filtering ---------- */
  function byName(a, b) { var x = a.title.toLowerCase(), y = b.title.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; }
  function sortList(list, field, dir) {
    var sign = dir === "asc" ? -1 : 1;
    var val = {
      popular: function (a) { return a.downloads || 0; },
      stars: function (a) { return a.stars || 0; },
      updated: function (a) { return a.changed || ""; },
      size: function (a) { return (a.manifest && a.manifest.ipkSize) || 0; }
    }[field];
    return list.slice().sort(function (a, b) {
      if (!val) return dir === "desc" ? byName(b, a) * -1 : byName(b, a);
      var x = val(a), y = val(b);
      return (y > x ? 1 : y < x ? -1 : 0) * sign || byName(a, b);
    });
  }
  function srcOk(a) { return settings.src === "all" || a.src.indexOf(settings.src) >= 0; }
  function rootOk(a) {
    if (!srcOk(a)) return false;
    var r = a.manifest && a.manifest.rootRequired;
    if (settings.root === "noroot") return r !== true;
    if (settings.root === "root") return r === true || r === "optional";
    return true;
  }
  function search(q) {
    q = q.toLowerCase();
    var words = q.split(/\s+/).filter(function (w) { return w; });
    return apps.filter(function (a) {
      var hay = (a.title + " " + (a.shortDescription || "") + " " + catOf(a.category).name + " " + a.repo + " " + a.id).toLowerCase();
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false;
      return true;
    });
  }

  /* ---------- Cards ---------- */
  var cardRegistry = {};
  function rootChip(a) {
    var r = a.manifest && a.manifest.rootRequired;
    if (r === true) return ["c-root", "Root"];
    if (r === false) return ["c-noroot", "No root"];
    if (r === "optional") return ["c-opt", "Root optional"];
    return null;
  }
  function card(a, line) {
    var c = el("button", "card f");
    var color = catOf(a.category).color;
    var tint = el("div", "tint");
    tint.style.background = "-webkit-linear-gradient(315deg, " + rgba(color, 0.55) + " 0%, " + rgba(color, 0) + " 70%)";
    tint.style.background = "linear-gradient(135deg, " + rgba(color, 0.55) + " 0%, " + rgba(color, 0) + " 70%)";
    c.appendChild(tint);
    var img = el("img", "ic"); img.setAttribute("data-src", a.iconUri || "icon130.png");
    c.appendChild(img);
    c.appendChild(el("div", "t", a.title));
    var m = el("div", "m");
    if (a.downloads !== null) m.appendChild(el("span", "", "\u2193 " + count(a.downloads)));
    if (a.stars !== null) m.appendChild(el("span", "", "\u2605 " + count(a.stars)));
    if (a.home !== CATALOG) m.appendChild(el("span", "", a.src[0]));
    else if (!a.downloads && a.stars === null) m.appendChild(el("span", "", catOf(a.category).name));
    c.appendChild(m);
    c.appendChild(el("span", "badge"));
    c.appendChild(el("div", "bar"));
    c._app = a;
    c._act = function () { openDetail(a); };
    (cardRegistry[a.id] = cardRegistry[a.id] || []).push(c);
    paintCard(c);
    line.push(c);
    return c;
  }
  function paintCard(c) {
    var a = c._app, b = c.querySelector(".badge"), bar = c.querySelector(".bar"), s = stateOf(a), job = jobs[a.id];
    var chip = s === "update" ? ["c-upd", "Update"] : s === "installed" ? ["c-inst", "Installed"] : s === "busy" ? ["c-upd", job.text] : a.fresh ? ["c-new", a.fresh === "new" ? "New" : "Updated"] : null;
    b.className = "badge" + (chip ? " chip " + chip[0] : "");
    b.textContent = chip ? chip[1] : "";
    bar.style.width = job ? Math.max(4, job.progress || 0) + "%" : "0";
  }
  function refreshCards() {
    for (var id in cardRegistry) if (cardRegistry.hasOwnProperty(id)) each(cardRegistry[id], function (c) { if (document.body.contains(c)) paintCard(c); });
  }
  function refreshJob(a) {
    each(cardRegistry[a.id] || [], function (c) { if (document.body.contains(c)) paintCard(c); });
    if (detailApp && detailApp.id === a.id) paintActions();
    if (view.page === "updates" && !jobs[a.id]) render();
  }
  /* Icons load as their row comes near the screen, so a page of 150 apps opens at once. */
  /* Icons load only for what is on screen, once the focus has stopped moving, and a few at a
     time, so opening the app or holding an arrow key doesn't start hundreds of downloads. */
  var iconQueue = [], iconBusy = 0, ICON_AT_ONCE = 4, iconTimer = null;
  function loadIcons(scope, wait) {
    clearTimeout(iconTimer);
    iconTimer = setTimeout(function () {
      iconQueue = [];
      var imgs = scope.querySelectorAll("img[data-src]"), w = window.innerWidth, h = window.innerHeight;
      each(imgs, function (img) {
        var r = img.getBoundingClientRect();
        if (r.width && r.bottom > 0 && r.top < h && r.right > 0 && r.left < w) iconQueue.push(img);
      });
      pumpIcons();
    }, wait === undefined ? 300 : wait);
  }
  function pumpIcons() {
    while (iconBusy < ICON_AT_ONCE && iconQueue.length) {
      var img = iconQueue.shift(), src = img.getAttribute("data-src");
      if (!src) continue;
      img.removeAttribute("data-src");
      iconBusy++;
      (function (img, src) {
        var done = false, finish = function () { if (done) return; done = true; iconBusy--; pumpIcons(); };
        img.onload = finish;
        img.onerror = function () { img.onerror = null; img.src = "icon130.png"; finish(); };
        setTimeout(finish, 8000);
        img.src = src;
      })(img, src);
    }
  }

  /* ---------- Focus engine ----------
     A screen is a list of lines, and each line is a list of focusable items. Left and right move
     inside a line; up and down move to the item in the next line nearest to the one in focus.
     Rows and pages slide with CSS transforms, so the TV never scrolls a page itself. */
  var ctx = null;
  function Ctx(root, mover) { this.root = root; this.mover = mover; this.lines = []; this.li = 0; this.ii = 0; this.y = 0; }
  function addLine(lines, items, track, opts) {
    if (!items.length) return null;
    var line = { items: items, track: track || null, x: 0, opts: opts || {} };
    each(items, function (n, i) { n._line = line; n._i = i; });
    lines.push(line);
    return line;
  }
  function focusAt(li, ii, quiet) {
    if (!ctx || !ctx.lines.length) return;
    li = Math.max(0, Math.min(ctx.lines.length - 1, li));
    var line = ctx.lines[li];
    ii = Math.max(0, Math.min(line.items.length - 1, ii));
    var old = current();
    if (old) old.className = old.className.replace(/ ?\bfocus\b/g, "");
    ctx.li = li; ctx.ii = ii;
    growTo(ctx, li);
    var n = line.items[ii];
    n.className += " focus";
    ensureVisible();
    if (!quiet) onFocus(n);
  }
  function current() {
    if (!ctx || !ctx.lines.length) return null;
    var line = ctx.lines[ctx.li];
    return line ? line.items[ctx.ii] : null;
  }
  function focusEl(n) {
    if (!ctx || !n || !n._line) return;
    var li = ctx.lines.indexOf(n._line);
    if (li >= 0) focusAt(li, n._i);
  }
  function layoutLeft(n) { return n.offsetLeft; }
  function centerX(n) {
    var line = n._line;
    return layoutLeft(n) + n.offsetWidth / 2 + (line.track ? line.x : 0);
  }
  function ensureVisible(now) {
    var n = current();
    if (!n) return;
    var line = n._line, R = rem();
    if (line.track) {
      var wrapW = line.track.parentNode.clientWidth - 9 * R, left = n.offsetLeft, right = left + n.offsetWidth, x = line.x;
      if (left + x < 0) x = -left;
      if (right + x > wrapW) x = wrapW - right;
      if (n._i === 0) x = 0;
      line.x = x;
      setX(line.track, x);
    }
    if (ctx.mover) {
      var top = lineTop(n), bottom = top + lineHeight(n), vh = window.innerHeight, y = ctx.y;
      var topLimit = 9.5 * R, bottomLimit = vh - 8 * R, total = ctx.mover.offsetHeight;
      if (bottom + y > bottomLimit) y = bottomLimit - bottom;
      if (top + y < topLimit) y = topLimit - top;
      if (ctx.li === 0 || top < vh * 0.42) y = 0;
      if (lineHeight(n) > bottomLimit - topLimit) y = Math.min(y, topLimit - top);
      y = Math.min(0, Math.max(y, Math.min(0, vh - total - 5 * R)));
      ctx.y = y;
      setY(ctx.mover, y);
    }
    if (ctx) loadIcons(ctx.root, now ? 0 : 300);
  }
  function lineBox(n) { var b = n; while (b && b.parentNode && !(b.className && /\bline\b/.test(b.className))) b = b.parentNode; return b && b.className && /\bline\b/.test(b.className) ? b : n; }
  function lineTop(n) {
    var b = lineBox(n), top = 0, stop = ctx.mover;
    while (b && b !== stop) { top += b.offsetTop; b = b.offsetParent; }
    return top;
  }
  function lineHeight(n) { return lineBox(n).offsetHeight; }
  function setX(n, x) { n.style.webkitTransform = "translate3d(" + Math.round(x) + "px,0,0)"; n.style.transform = "translate3d(" + Math.round(x) + "px,0,0)"; }
  function setY(n, y) { n.style.webkitTransform = "translate3d(0," + Math.round(y) + "px,0)"; n.style.transform = "translate3d(0," + Math.round(y) + "px,0)"; }

  function move(dx, dy) {
    if (!ctx || !ctx.lines.length) return;
    var line = ctx.lines[ctx.li], n = current();
    if (dx) {
      var ni = ctx.ii + dx;
      if (ni >= 0 && ni < line.items.length) focusAt(ctx.li, ni);
      return;
    }
    /* A section taller than the screen scrolls before focus leaves it. */
    if (ctx.mover && n && lineHeight(n) > window.innerHeight - 15 * rem()) {
      var R = rem(), top = lineTop(n), bottom = top + lineHeight(n), vh = window.innerHeight;
      if (dy > 0 && bottom + ctx.y > vh - 8 * R) { ctx.y = Math.max(ctx.y - vh * 0.45, vh - 8 * R - bottom); setY(ctx.mover, ctx.y); return; }
      if (dy < 0 && top + ctx.y < 9.5 * R) { ctx.y = Math.min(ctx.y + vh * 0.45, 9.5 * R - top, 0); setY(ctx.mover, ctx.y); return; }
    }
    var li = ctx.li + dy;
    if (li < 0) { if (ctx.onTopEdge) ctx.onTopEdge(); return; }
    if (li >= ctx.lines.length) return;
    var target = ctx.lines[li], x = n ? centerX(n) : 0, best = 0, bestD = 1e9;
    if (target.opts.keepIndex && target.items.length === line.items.length) best = ctx.ii;
    else each(target.items, function (m, i) { var d = Math.abs(centerX(m) - x); if (d < bestD) { bestD = d; best = i; } });
    if (target.opts.first) best = 0;
    focusAt(li, best);
  }

  /* ---------- Top bar ---------- */
  var tabs = document.querySelectorAll(".tab");
  var tabCtx = new Ctx($("top"), null);
  addLine(tabCtx.lines, Array.prototype.slice.call(tabs));
  each(tabs, function (t) {
    t._act = function () { go(t.getAttribute("data-page")); };
  });
  var inTabs = false, pageCtx = null;
  function enterTabs() {
    if (!ctx) return;
    pageCtx = ctx;
    var cur = current();
    if (cur) cur.className = cur.className.replace(/ ?\bfocus\b/g, "");
    hidePop();
    ctx = tabCtx;
    inTabs = true;
    var idx = 0;
    each(tabs, function (t, i) { if (t.getAttribute("data-page") === view.page) idx = i; });
    focusAt(0, idx, true);
  }
  function leaveTabs() {
    var cur = current();
    if (cur) cur.className = cur.className.replace(/ ?\bfocus\b/g, "");
    inTabs = false;
    ctx = pageCtx;
    if (ctx && ctx.lines.length) focusAt(ctx.li, ctx.ii);
  }
  function markTab() {
    each(tabs, function (t) { t.className = "tab f" + (t.getAttribute("data-page") === view.page ? " on" : "") + (inTabs && t === current() ? " focus" : ""); });
  }

  /* ---------- Pages ---------- */
  function go(page, opts) {
    if (ctx && !inTabs) remember();
    view.page = page;
    if (opts && opts.cat !== undefined) view.cat = opts.cat;
    render();
    markTab();
  }
  function remember() {
    var n = current();
    view.memory[view.page] = n && n._app ? { id: n._app.id, li: ctx.li } : ctx ? { li: ctx.li, ii: ctx.ii } : null;
  }
  /* A page can be rebuilt while it is on screen: when a source finishes loading, the catalog
     refreshes or Homebrew Channel answers. Keep the focus where the remote left it then, rather
     than sending it back to the top of the page. */
  var renderedPage = null;
  function render() {
    hidePop();
    if (ctx && !inTabs && !modalCtx && $("detail").hidden && renderedPage === view.page && ctx.lines.length) remember();
    renderedPage = view.page;
    var wasTabs = inTabs, holder = $("pages"), page = el("div", "page");
    cardRegistry = {};
    var c = new Ctx(page, page);
    c.onTopEdge = enterTabs;
    var builder = { discover: pDiscover, apps: pApps, updates: pUpdates, library: pLibrary, search: pSearch, settings: pSettings }[view.page] || pDiscover;
    builder(page, c.lines);
    clear(holder);
    holder.appendChild(page);
    /* A detail page or a dialog keeps the focus; the new page waits underneath. */
    var over = !$("detail").hidden ? beforeDetail : null;
    if (modalCtx && beforeModal && !over) over = beforeModal;
    if (over) { if (over.inTabs) pageCtx = c; else over.ctx = c; }
    else if (wasTabs) { pageCtx = c; } else ctx = c;
    var mem = view.memory[view.page];
    var target = c;
    if (over) {
      c.li = 0; c.ii = 0;
      if (mem && mem.li !== undefined) { growTo(c, mem.li); c.li = Math.min(mem.li, Math.max(0, c.lines.length - 1)); }
      for (var ol = 0; mem && mem.id && ol < c.lines.length; ol++) {
        var oh = first(c.lines[ol].items, function (n) { return n._app && n._app.id === mem.id; });
        if (oh) { c.li = ol; c.ii = oh._i; break; }
      }
      markTab();
      return;
    }
    var restore = function () {
      if (!target.lines.length) return;
      if (mem && typeof mem.li === "number") growTo(target, mem.li);
      if (mem && mem.id) {
        for (var li = 0; li < target.lines.length; li++) {
          var hit = first(target.lines[li].items, function (n) { return n._app && n._app.id === mem.id; });
          if (hit && li >= Math.min(mem.li, target.lines.length - 1) - 1) { setFocusIn(target, li, hit._i); return; }
        }
      }
      if (mem && typeof mem.li === "number") { setFocusIn(target, Math.min(mem.li, target.lines.length - 1), mem.ii || 0); return; }
      setFocusIn(target, 0, 0);
    };
    restore();
    markTab();
    loadIcons(page, 60);
  }
  function setFocusIn(c, li, ii) {
    if (ctx === c) { focusAt(li, ii, true); return; }
    var saved = ctx;
    ctx = c; focusAt(li, ii, true);
    var n = current();
    if (inTabs) { if (n) n.className = n.className.replace(/ ?\bfocus\b/g, ""); ctx = saved; }
  }
  function header(page, title, sub) {
    var box = el("div", "line");
    box.appendChild(el("h1", "page-h", title));
    if (sub) box.appendChild(el("div", "page-sub", sub));
    page.appendChild(box);
    return box;
  }
  function shelf(page, lines, title, list, note, more) {
    if (!list.length) return;
    var box = el("div", "line");
    var h = el("h2", "row-h", title);
    if (note) h.appendChild(el("small", "", note));
    box.appendChild(h);
    var wrap = el("div", "track-wrap"), track = el("div", "track");
    track.style.position = "relative";
    var items = [];
    each(list.slice(0, SHELF_MAX), function (a) { track.appendChild(card(a, items)); });
    if (more && list.length > SHELF_MAX) {
      var all = el("button", "card f more");
      all.appendChild(el("div", "t", "See all " + list.length));
      all.appendChild(el("div", "m", title));
      all.style.background = "rgba(255,255,255,.06)";
      all._act = more;
      track.appendChild(all);
      items.push(all);
    }
    wrap.appendChild(track);
    box.appendChild(wrap);
    page.appendChild(box);
    addLine(lines, items, track);
  }
  /* A grid builds a few rows at first and adds more as the focus gets near its end, so a list
     of hundreds of apps doesn't build hundreds of cards at once. */
  var GRID_STEP = 4;
  function grid(page, lines, list, empty) {
    if (!list.length) { var e = el("div", "line"); e.appendChild(el("div", "empty", empty)); page.appendChild(e); return; }
    var next = 0;
    var more = function () {
      var last = lines[lines.length - 1];
      if (last && last.more === more) last.more = null;
      var stop = Math.min(list.length, next + GRID_STEP * COLS), line = null;
      for (; next < stop; next += COLS) {
        var row = el("div", "line grid"), items = [];
        row.style.paddingTop = next ? "0" : "1.4rem";
        each(list.slice(next, next + COLS), function (a) { row.appendChild(card(a, items)); });
        page.appendChild(row);
        line = addLine(lines, items);
      }
      if (line && next < list.length) line.more = more;
      return !!line;
    };
    more();
  }
  /* Builds more grid rows until line li exists, or the grid has no more. */
  function growTo(c, li) {
    var guard = 0;
    while (c.lines.length && li >= c.lines.length - 2 && c.lines[c.lines.length - 1].more && guard++ < 200) c.lines[c.lines.length - 1].more();
  }
  function button(label, cls, act) { var b = el("button", "btn f " + (cls || ""), label); b._act = act; return b; }
  /* The filter bar: labelled groups in fixed-width boxes, so the row keeps its shape whatever
     each button says. OK on a box moves to its next value. */
  function filterBox(label, value, cls, act) {
    var b = el("button", "fbox f" + (cls ? " " + cls : ""));
    b.appendChild(el("span", "fl", label));
    b.appendChild(el("span", "fv", value));
    b._act = act;
    return b;
  }
  function toolbar(page, lines, withCats) {
    var box = el("div", "line toolbar"), panel = el("div", "fbar glass"), items = [];
    var sortName = first(SORTS, function (s) { return s[0] === settings.sort; })[1];
    var asc = settings.dir === "asc";
    var dirText = settings.sort === "name" ? (asc ? "A to Z" : "Z to A") : settings.sort === "updated" ? (asc ? "Oldest first" : "Newest first") : (asc ? "Low to high" : "High to low");
    items.push(filterBox("Sort by", sortName, "", function () { cycleSort(); }));
    items.push(filterBox("Order", (asc ? "\u2191 " : "\u2193 ") + dirText, "", function () { settings.dir = asc ? "desc" : "asc"; save(); render(); }));
    items.push(filterBox("Root", first(ROOTS, function (r) { return r[0] === settings.root; })[1], settings.root !== "any" ? "on" : "", function () {
      var i = 0; each(ROOTS, function (r, j) { if (r[0] === settings.root) i = j; });
      settings.root = ROOTS[(i + 1) % ROOTS.length][0]; save(); render();
    }));
    var on = sources.filter(function (s) { return s.on && (s.fixed || loaded[s.url]); });
    if (on.length > 1) {
      if (settings.src !== "all" && !first(on, function (s) { return s.name === settings.src; })) settings.src = "all";
      items.push(filterBox("Source", settings.src === "all" ? "All sources" : settings.src, settings.src !== "all" ? "on" : "", function () {
        var names = ["all"].concat(on.map(function (s) { return s.name; })), i = names.indexOf(settings.src);
        settings.src = names[(i + 1) % names.length]; save(); render();
      }));
    }
    each(items, function (b) { panel.appendChild(b); });
    panel.appendChild(el("span", "fhint", "OK changes a filter"));
    box.appendChild(panel);
    page.appendChild(box);
    addLine(lines, items);
    if (withCats) { var sep = el("div", "line"); sep.appendChild(el("div", "sep")); page.appendChild(sep); }
    if (withCats) {
      var cbox = el("div", "line"), wrap = el("div", "track-wrap"), track = el("div", "track"), citems = [];
      wrap.style.paddingTop = ".6rem"; wrap.style.paddingBottom = ".6rem";
      track.style.position = "relative";
      var counts = {};
      each(apps, function (a) { if (rootOk(a)) counts[a.category] = (counts[a.category] || 0) + 1; });
      var mk = function (slug, name, n) {
        var b = button((view.cat === slug ? "\u2713 " : "") + name + "  " + n, "cat" + (view.cat === slug ? " on" : ""), function () { view.cat = slug; view.memory.apps = { li: 1, ii: citems.indexOf(b) }; render(); });
        citems.push(b); track.appendChild(b);
      };
      var total = 0;
      for (var k in counts) if (counts.hasOwnProperty(k)) total += counts[k];
      mk("", "All", total);
      each(CATS, function (c) { if (counts[c[0]]) mk(c[0], c[1], counts[c[0]]); });
      for (var k2 in counts) if (counts.hasOwnProperty(k2) && !CAT[k2]) mk(k2, catOf(k2).name, counts[k2]);
      wrap.appendChild(track); cbox.appendChild(wrap); page.appendChild(cbox);
      addLine(lines, citems, track);
    }
  }
  function cycleSort() {
    var i = 0;
    each(SORTS, function (s, j) { if (s[0] === settings.sort) i = j; });
    settings.sort = SORTS[(i + 1) % SORTS.length][0];
    settings.dir = settings.sort === "name" ? "asc" : "desc";
    save();
    render();
    toast("Sorted by " + first(SORTS, function (s) { return s[0] === settings.sort; })[1].toLowerCase() + ".", 2000);
  }

  /* Discover: a rotating spotlight, then shelves. */
  var heroTimer = null, heroIndex = 0;
  function pDiscover(page, lines) {
    if (!apps.length) { header(page, "Loading the catalog…", ""); return; }
    var picks = sortList(apps.filter(function (a) { return a.fresh; }), "updated", "desc").slice(0, 3);
    each(sortList(apps, "popular", "desc"), function (a) { if (picks.length < 6 && picks.indexOf(a) < 0) picks.push(a); });
    hero(page, lines, picks);
    var up = updates();
    if (up.length) shelf(page, lines, "Updates for this TV", up, plural(up.length, "app", "apps"));
    var fresh = sortList(apps.filter(function (a) { return a.fresh; }), "updated", "desc");
    shelf(page, lines, "New and updated", fresh, "the last " + FRESH_DAYS + " days");
    shelf(page, lines, "Most downloaded", sortList(apps, "popular", "desc"), "", function () { settings.sort = "popular"; settings.dir = "desc"; go("apps", { cat: "" }); });
    if (first(apps, function (a) { return a.stars !== null; })) shelf(page, lines, "Most starred on GitHub", sortList(apps, "stars", "desc"), "", function () { settings.sort = "stars"; settings.dir = "desc"; go("apps", { cat: "" }); });
    shelf(page, lines, "No root needed", sortList(apps.filter(function (a) { return a.manifest && a.manifest.rootRequired === false; }), "popular", "desc"), "works in Developer Mode");
    each(sources, function (src) {
      if (src.fixed || !src.on || !loaded[src.url]) return;
      var only = sortList(apps.filter(function (a) { return a.home === src.url; }), "name", "asc");
      shelf(page, lines, "From " + src.name, only, plural(only.length, "app", "apps") + " not in Awesome webOS", function () { settings.src = src.name; save(); go("apps", { cat: "" }); });
    });
    each(CATS, function (c) {
      var list = sortList(apps.filter(function (a) { return a.category === c[0]; }), "popular", "desc");
      shelf(page, lines, c[1], list, plural(list.length, "app", "apps"), function () { go("apps", { cat: c[0] }); });
    });
  }
  function hero(page, lines, picks) {
    if (!picks.length) return;
    var box = el("div", "line"), h = el("div", "hero glass"), art = el("div", "art"), inner = el("div", "in");
    h.appendChild(art); h.appendChild(inner);
    var dots = el("div", "dots");
    each(picks, function () { dots.appendChild(el("i")); });
    h.appendChild(dots);
    box.appendChild(h);
    page.appendChild(box);
    var details = button("Details", "pri", function () { openDetail(picks[heroIndex % picks.length]); });
    var act = button("Install", "", function () { primaryAction(picks[heroIndex % picks.length]); });
    var paint = function () {
      var a = picks[heroIndex % picks.length];
      clear(inner);
      var big = el("img", "big"); icon(big, a); inner.appendChild(big);
      var t = el("div", "txt");
      t.appendChild(el("div", "kick", a.fresh === "new" ? "New in the catalog" : a.fresh === "updated" ? "Just updated" : "Popular"));
      t.appendChild(el("h1", "", a.title));
      t.appendChild(el("p", "", a.shortDescription || ""));
      var meta = el("div", "meta");
      chips(a, true).forEach(function (c) { meta.appendChild(c); });
      t.appendChild(meta);
      var acts = el("div", "");
      acts.appendChild(details);
      act.textContent = actionLabel(a);
      acts.appendChild(act);
      t.appendChild(acts);
      inner.appendChild(t);
      art.style.backgroundImage = "url('" + (a.iconUri || "icon130.png").replace(/'/g, "%27") + "')";
      each(dots.childNodes, function (d, i) { d.className = i === heroIndex % picks.length ? "on" : ""; });
    };
    paint();
    var line = addLine(lines, [details, act]);
    line.opts.hero = true;
    clearInterval(heroTimer);
    heroTimer = setInterval(function () {
      if (!document.body.contains(h) || !$("detail").hidden) return;
      var n = current();
      if (n && n._line === line && !inTabs) return;
      h.className = "hero glass swap";
      setTimeout(function () { heroIndex++; paint(); h.className = "hero glass"; }, 360);
    }, 9000);
  }
  function chips(a, full) {
    var out = [], m = a.manifest || {};
    var add = function (cls, t) { out.push(el("span", "chip " + cls, t)); };
    var rc = rootChip(a);
    if (rc) add(rc[0], rc[1]);
    if (m.version) add("", "v" + m.version);
    if (m.ipkSize) add("", mb(m.ipkSize));
    if (a.downloads !== null) add("", "\u2193 " + count(a.downloads) + (full ? " downloads" : ""));
    if (a.stars !== null) add("", "\u2605 " + count(a.stars) + (full ? " stars" : ""));
    if (a.changed) add("", "Updated " + ago(a.changed));
    return out;
  }

  function pApps(page, lines) {
    var list = apps.filter(function (a) { return rootOk(a) && (!view.cat || a.category === view.cat); });
    header(page, view.cat ? catOf(view.cat).name : "All apps", plural(list.length, "app", "apps") + " in the Awesome webOS catalog");
    toolbar(page, lines, true);
    grid(page, lines, sortList(list, settings.sort, settings.dir), "No apps match these filters.");
  }
  function pUpdates(page, lines) {
    var list = updates();
    header(page, "Updates", !installedKnown ? "Open this app on the TV to check for updates." : list.length ? plural(list.length, "update", "updates") + " for apps on this TV" : "All your apps from this catalog are up to date.");
    if (list.length) {
      var top = el("div", "line"), b = button("Update all (" + list.length + ")", "pri", updateAll);
      var chk = button("Check again", "", function () { toast("Checking the apps on this TV…", 2000); readInstalled(function () { render(); }); });
      top.appendChild(b); top.appendChild(chk);
      top.style.marginBottom = "1.6rem";
      page.appendChild(top);
      addLine(lines, [b, chk]);
    } else {
      var only = el("div", "line"), again = button("Check again", "", function () { toast("Checking the apps on this TV…", 2000); readInstalled(function () { render(); }); });
      only.style.marginTop = "1rem";
      only.appendChild(again); page.appendChild(only); addLine(lines, [again]);
    }
    each(list, function (a) {
      var row = el("div", "line"), r = el("button", "urow glass f"), x = a.extra || {};
      var img = el("img"); icon(img, a); r.appendChild(img);
      var g = el("div", "grow");
      g.appendChild(el("div", "t", a.title));
      g.appendChild(el("div", "v", "v" + installed[a.id] + "  \u2192  v" + a.manifest.version + (x.released ? "   \u00b7   released " + day(x.released) : "") + (a.manifest.ipkSize ? "   \u00b7   " + mb(a.manifest.ipkSize) : "")));
      if (x.notes) g.appendChild(el("div", "v", x.notes.split("\n")[0].slice(0, 140)));
      r.appendChild(g);
      var u = button(jobs[a.id] ? jobs[a.id].text : "Update", "pri", function () { install(a); });
      r._app = a; u._app = a;
      r._act = function () { openDetail(a); };
      row.appendChild(r);
      r.appendChild(u);
      page.appendChild(row);
      addLine(lines, [r, u], null, { keepIndex: true });
    });
  }
  function pLibrary(page, lines) {
    var mine = apps.filter(function (a, i) { return installed[a.id] && apps.indexOf(byId[a.id]) === i; });
    header(page, "Library", !installedKnown ? "Open this app on the TV to see the apps installed on it." : plural(mine.length, "app", "apps") + " from this catalog on this TV");
    if (installedKnown) {
      toolbar(page, lines, false);
      grid(page, lines, sortList(mine.filter(rootOk), settings.sort, settings.dir), "No apps from this catalog are installed yet.");
    }
  }
  var searchInput = null;
  function pSearch(page, lines) {
    header(page, "Search", "Names, descriptions, categories and project names");
    var box = el("div", "line search-box");
    var q = el("input");
    q.id = "q"; q.type = "text"; q.value = view.q; q.setAttribute("placeholder", "Search the catalog"); q.setAttribute("autocomplete", "off");
    q.className = "f";
    q._act = function () { q.focus(); };
    q.addEventListener("input", function () { view.q = q.value; renderResults(); });
    box.appendChild(q);
    page.appendChild(box);
    searchInput = q;
    addLine(lines, [q]);
    var res = el("div", "");
    res.id = "results";
    page.appendChild(res);
    var resLines = [];
    var renderResults = function () {
      lines.length = 1;
      clear(res);
      var list = view.q.trim() ? sortList(search(view.q.trim()), "popular", "desc") : [];
      if (view.q.trim()) {
        var cnt = el("div", "line"); cnt.appendChild(el("div", "page-sub", plural(list.length, "result", "results"))); res.appendChild(cnt);
        grid(res, lines, list, "Nothing matches \u201c" + view.q.trim() + "\u201d.");
      }
      loadIcons(res, 60);
    };
    renderResults();
    resLines = null;
  }
  function pSettings(page, lines) {
    header(page, "Settings", "Awesome webOS " + VERSION);
    var add = function (label, value, sub, act) {
      var row = el("div", "line"), b = el("button", "set glass f");
      if (value) b.appendChild(el("b", "", value));
      b.appendChild(document.createTextNode(label));
      if (sub) b.appendChild(el("small", "", sub));
      b._act = act;
      row.appendChild(b); page.appendChild(row); addLine(lines, [b]);
    };
    add("Look", settings.theme === "oled" ? "OLED black" : "Dark", "OLED black turns every background fully black.", function () { settings.theme = settings.theme === "oled" ? "dark" : "oled"; save(); applyTheme(); render(); });
    add("App previews", settings.hover === "on" ? "On" : "Off", "A card shows more about an app when it stays in focus for a moment.", function () { settings.hover = settings.hover === "on" ? "off" : "on"; save(); render(); });
    add("Add this catalog to Homebrew Channel", "", "Homebrew Channel then lists these apps too.", addCatalog);
    add("Open Homebrew Channel", "", "", function () { launch(HBC, {}, function (r) { if (failed(r)) noHbc(); }); });
    add("Refresh the catalog", catalogDate ? "Built " + day(catalogDate) : "", "Loads the newest catalog and checks the apps on this TV again.", refreshAll);
    var hb = hbc.present === false ? "Not installed" : hbc.present ? (hbc.root ? "Rooted" : "Developer Mode") : "Not checked";
    add("Homebrew Channel", hb, "Installs, updates and removals go through Homebrew Channel's service.", function () { checkHbc(function () { render(); }); });
    var sh = el("div", "line"); sh.appendChild(el("h2", "row-h", "App sources")); sh.lastChild.appendChild(el("small", "", "Homebrew Channel-style repositories. Apps from every source that is on show up together."));
    sh.style.marginBottom = "1rem"; page.appendChild(sh);
    each(sources, function (src) {
      var n = src.fixed ? "" : loaded[src.url] ? plural(loaded[src.url].length, "app", "apps") : src.error || (src.on ? "Loading…" : "");
      add(src.name, src.fixed ? "Always on" : src.on ? "On" : "Off", src.url + (n ? "   \u00b7   " + n : ""), src.fixed ? function () { toast("Awesome webOS is this app's own catalog and stays on."); } : function () { sourceMenu(src); });
    });
    add("Add a source", "+", "Type the address of a repo.json or apps.json, like the ones you add to Homebrew Channel.", addSourceDialog);
    add("About", apps.length + " apps", "Catalog from github.com/tolgakurtuluss/awesome-webos. Download counts are GitHub's totals for each app's .ipk files.", function () { showQr("https://github.com/tolgakurtuluss/awesome-webos", "Awesome webOS on GitHub"); });
  }
  function refreshAll() { toast("Refreshing…", 2000); load(true); checkHbc(); diskSpace(); }

  function sourceMenu(src) {
    var buttons = [[src.on ? "Turn off" : "Turn on", "pri", function () {
      hideModal();
      src.on = !src.on; saveSources();
      if (src.on && !loaded[src.url]) loadSource(src, function (l) { toast(l ? src.name + ": " + plural(l.length, "app", "apps") + "." : src.name + " " + src.error.toLowerCase(), 5000); render(); });
      else { take(); }
    }]];
    if (!src.preset) buttons.push(["Remove", "warn", function () {
      hideModal();
      sources.splice(sources.indexOf(src), 1); delete loaded[src.url]; saveSources(); keep("store-src:" + src.url, ""); take();
      toast(src.name + " is removed.");
    }]);
    buttons.push(["Cancel", "", hideModal]);
    showModal(src.name, src.url + (loaded[src.url] ? "\n" + plural(loaded[src.url].length, "app", "apps") : ""), buttons);
  }
  function addSourceDialog() {
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", "Add a source"));
    box.appendChild(el("p", "", "The address of a Homebrew Channel repository, for example https://example.github.io/repo.json. Press OK on the box to type."));
    var input = el("input");
    input.id = "src-url"; input.type = "url"; input.value = "https://"; input.className = "f";
    input.style.cssText = "font:inherit;font-size:1.5rem;width:100%;padding:1rem 1.4rem;border-radius:1rem;border:.15rem solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;margin-bottom:2rem;outline:0";
    input._act = function () { input.focus(); };
    box.appendChild(input);
    openModal(box, [["Add", "pri", function () {
      var url = input.value.trim();
      input.blur();
      if (!/^https?:\/\/[^\s\/]+\.[^\s]+$/.test(url)) { toast("That isn't a web address."); return; }
      if (first(sources, function (x) { return x.url === url; })) { toast("That source is already in the list."); return; }
      var src = { url: url, name: hostOf(url), on: true };
      toast("Checking " + src.name + "…", 3000);
      loadSource(src, function (l) {
        if (!l) { toast(src.name + ": " + src.error, 6000); return; }
        sources.push(src); saveSources(); hideModal(); take();
        toast(src.name + " is added with " + plural(l.length, "app", "apps") + ".", 5000);
      });
    }], ["Cancel", "", hideModal]]);
    var line = modalCtx.lines[0];
    modalCtx.lines.unshift({ items: [input], track: null, x: 0, opts: {} });
    input._line = modalCtx.lines[0]; input._i = 0;
    focusAt(0, 0, true);
  }

  /* ---------- Hover card ---------- */
  var popTimer = null;
  function onFocus(n) {
    hidePop();
    var a = n._app;
    if (a) art(a);
    if (a && settings.hover === "on" && /\bcard\b/.test(n.className)) popTimer = setTimeout(function () { showPop(n, a); }, 650);
  }
  var artTimer = null;
  function art(a) {
    clearTimeout(artTimer);
    artTimer = setTimeout(function () {
      var b = $("bg-art");
      b.style.backgroundImage = "url('" + (a.iconUri || "icon130.png").replace(/'/g, "%27") + "')";
      b.className = "on";
    }, 600);
  }
  function showPop(n, a) {
    if (current() !== n || !document.body.contains(n)) return;
    var p = $("pop"), r = n.getBoundingClientRect(), R = rem();
    clear(p);
    p.appendChild(el("h3", "", a.title));
    p.appendChild(el("p", "", a.shortDescription || ""));
    var c = el("div", "chips");
    chips(a, false).forEach(function (x) { c.appendChild(x); });
    var s = stateOf(a);
    if (s === "installed") c.appendChild(el("span", "chip c-inst", "Installed v" + installed[a.id]));
    if (s === "update") c.appendChild(el("span", "chip c-upd", "v" + installed[a.id] + " \u2192 v" + a.manifest.version));
    p.appendChild(c);
    p.hidden = false;
    var w = 36 * R, left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 2 * R), window.innerWidth - w - 2 * R);
    var below = r.bottom + 1.2 * R, ph = p.offsetHeight;
    var top = below + ph < window.innerHeight - 4 * R ? below : r.top - ph - 1.2 * R;
    p.style.left = left + "px";
    p.style.top = Math.max(8 * R, top) + "px";
    setTimeout(function () { p.className = "glass show"; }, 10);
  }
  function hidePop() {
    clearTimeout(popTimer);
    var p = $("pop");
    p.className = "glass";
    p.hidden = true;
  }

  /* ---------- Detail page ---------- */
  var detailApp = null, detailCtx = null, beforeDetail = null, actRow = null;
  function actionLabel(a) {
    var s = stateOf(a);
    if (s === "busy") return jobs[a.id].text + (jobs[a.id].progress ? " " + Math.round(jobs[a.id].progress) + "%" : "");
    if (s === "update") return "Update to v" + a.manifest.version;
    if (s === "installed") return "Open";
    return installedKnown || typeof PalmServiceBridge !== "undefined" ? "Install" : "Install";
  }
  function primaryAction(a) {
    var s = stateOf(a);
    if (s === "busy") return;
    if (s === "installed") openInstalled(a);
    else install(a);
  }
  function openDetail(a) {
    hidePop();
    if (ctx && !inTabs && !modalCtx && $("detail").hidden) remember();
    detailApp = a;
    beforeDetail = { ctx: ctx, inTabs: inTabs };
    var inner = $("d-inner"), x = a.extra || {}, m = a.manifest || {};
    clear(inner);
    setY(inner, 0);
    $("d-art").style.backgroundImage = "url('" + (a.iconUri || "icon130.png").replace(/'/g, "%27") + "')";
    var c = new Ctx(inner, inner);
    var lines = c.lines;

    var head = el("div", "line dh"), big = el("img", "big"); icon(big, a);
    head.appendChild(big);
    var t = el("div", "txt");
    t.appendChild(el("div", "kick", catOf(a.category).name + (a.variant ? "  \u00b7  " + a.variant : "")));
    t.appendChild(el("h1", "", a.title));
    t.appendChild(el("div", "by", (a.repo ? "by " + a.repo.split("/")[0] + "  \u00b7  " + a.repo : a.id) + (a.home !== CATALOG ? "  \u00b7  from " + a.src[0] : "")));
    actRow = el("div", "acts");
    t.appendChild(actRow);
    t.appendChild(el("div", "note"));
    head.appendChild(t);
    inner.appendChild(head);
    var actItems = [];
    detailCtx = null;
    paintActions(actItems);
    addLine(lines, actItems);

    var st = el("div", "line"), box = el("div", "stats glass");
    var stat = function (v, k) { var d = el("div"); d.appendChild(el("b", "", v)); d.appendChild(el("span", "", k)); box.appendChild(d); };
    stat(a.downloads !== null ? count(a.downloads) : "\u2013", "Downloads");
    stat(a.stars !== null ? count(a.stars) : "\u2013", "GitHub stars");
    stat(installed[a.id] && installed[a.id] !== m.version ? installed[a.id] + " \u2192 " + m.version : (m.version || "\u2013"), installed[a.id] ? "Installed \u2192 latest" : "Version");
    stat(m.ipkSize ? mb(m.ipkSize) : "\u2013", "Size");
    stat(a.changed ? ago(a.changed) : "\u2013", "Updated");
    var rc = rootChip(a);
    stat(rc ? (m.rootRequired === true ? "Required" : m.rootRequired === false ? "Not needed" : "Optional") : "Unknown", "Root");
    st.appendChild(box);
    inner.appendChild(st);

    if (x.screenshots && x.screenshots.length) {
      var sh = el("div", "line");
      sh.appendChild(el("h2", "sec-h", "Screenshots"));
      var wrap = el("div", "track-wrap"), track = el("div", "track"), shots = [];
      track.style.position = "relative";
      wrap.style.paddingTop = ".8rem";
      each(x.screenshots, function (u, i) {
        var s = el("button", "shot f"), img = el("img");
        img.onerror = function () { s.style.display = "none"; };
        img.src = u;
        s.appendChild(img);
        s._act = function () { viewer(x.screenshots, i); };
        track.appendChild(s);
        shots.push(s);
      });
      wrap.appendChild(track); sh.appendChild(wrap); inner.appendChild(sh);
      addLine(lines, shots, track);
    }
    if (x.notes) {
      var nl = el("div", "line"), nb = el("button", "f section");
      nb.appendChild(el("h2", "sec-h", "What's new" + (x.tag ? " in " + x.tag : "") + (x.released ? "  \u00b7  " + day(x.released) : "")));
      nb.appendChild(el("div", "notes glass", x.notes));
      nl.appendChild(nb); inner.appendChild(nl); addLine(lines, [nb]);
    }
    var al = el("div", "line"), ab = el("button", "f section");
    ab.appendChild(el("h2", "sec-h", "About"));
    var about = el("div", "about");
    about.appendChild(el("p", "", a.shortDescription || ""));
    ab.appendChild(about);
    al.appendChild(ab); inner.appendChild(al); addLine(lines, [ab]);
    if (a.fullDescriptionUrl) get(a.fullDescriptionUrl, function (html) {
      if (!html || detailApp !== a) return;
      var cut = html.indexOf("<hr>");
      clear(about);
      about.appendChild(sanitize(cut >= 0 ? html.slice(cut + 4) : html));
    });
    var il = el("div", "line"), ib = el("button", "f section"), info = el("div", "info glass notes");
    ib.appendChild(el("h2", "sec-h", "Information"));
    var row = function (k, v) { if (!v) return; var d = el("div"); d.appendChild(el("b", "", k)); d.appendChild(document.createTextNode(v)); info.appendChild(d); };
    row("App ID", a.id);
    row("Version", m.version);
    row("Installed", installed[a.id] ? "v" + installed[a.id] : installedKnown ? "No" : "");
    row("Package size", m.ipkSize ? mb(m.ipkSize) : "");
    row("Released", x.released ? day(x.released) : "");
    row("In catalog since", a.added ? day(a.added) : "");
    row("Licence", x.license && x.license !== "NOASSERTION" ? x.license : x.license ? "See the project" : "");
    row("Last code change", x.pushed ? day(x.pushed) : "");
    row("Project", a.repo ? "github.com/" + a.repo : m.sourceUrl);
    row(a.src.length > 1 ? "Sources" : "Source", a.src.join(", "));
    ib.appendChild(info);
    il.appendChild(ib); inner.appendChild(il); addLine(lines, [ib]);

    $("detail").hidden = false;
    detailCtx = c;
    ctx = c;
    inTabs = false;
    focusAt(0, 0, true);
  }
  function paintActions(items) {
    var a = detailApp;
    if (!a || !actRow) return;
    var line = detailCtx ? detailCtx.lines[0] : null, list = items || (line && line.items), focused = line && detailCtx.li === 0 ? detailCtx.ii : 0;
    clear(actRow);
    list.length = 0;
    var s = stateOf(a);
    var main = button(actionLabel(a), "pri", function () { primaryAction(a); });
    if (s === "busy") {
      var job = jobs[a.id], prog = el("span", "prog"), fill = el("i");
      fill.style.width = (job.progress || 0) + "%";
      prog.appendChild(fill);
      main.appendChild(prog);
    }
    list.push(main);
    if (s === "update") list.push(button("Open", "", function () { openInstalled(a); }));
    if (s === "installed" || s === "update") list.push(button("Remove", "warn", function () { uninstall(a); }));
    if (a.repo || (a.manifest && a.manifest.sourceUrl)) list.push(button("Project page", "", function () { showQr("https://github.com/" + a.repo, a.title + " on GitHub"); }));
    each(list, function (b, i) { b._line = line; b._i = i; actRow.appendChild(b); });
    var note = actRow.parentNode.querySelector(".note"), m = a.manifest || {};
    note.textContent = hbc.present === false ? "Homebrew Channel isn't on this TV, so apps can't be installed from here." :
      m.rootRequired === true && hbc.present && hbc.root === false ? "This app needs a rooted TV, and this TV isn't rooted." :
      m.rootRequired === true ? "This app needs a rooted TV." : "";
    if (line && ctx === detailCtx && detailCtx.li === 0) {
      line.items = list;
      focusAt(0, Math.min(focused, list.length - 1), true);
    }
  }
  function closeDetail() {
    $("detail").hidden = true;
    detailApp = null;
    detailCtx = null;
    actRow = null;
    ctx = beforeDetail ? beforeDetail.ctx : ctx;
    inTabs = beforeDetail ? beforeDetail.inTabs : false;
    if (view.page === "updates" || view.page === "library") render();
    else if (ctx && ctx.lines.length) focusAt(ctx.li, ctx.ii, true);
  }
  var ALLOWED = { P: 1, STRONG: 1, B: 1, EM: 1, I: 1, CODE: 1, PRE: 1, UL: 1, OL: 1, LI: 1, H1: 1, H2: 1, H3: 1, H4: 1, BR: 1, HR: 1, BLOCKQUOTE: 1, TABLE: 1, TR: 1, TD: 1, TH: 1, TBODY: 1, THEAD: 1 };
  function sanitize(html) {
    var doc = new DOMParser().parseFromString(html, "text/html"), out = document.createDocumentFragment();
    var walk = function (src, dst) {
      for (var i = 0; i < src.childNodes.length; i++) {
        var n = src.childNodes[i];
        if (n.nodeType === 3) dst.appendChild(document.createTextNode(n.nodeValue));
        else if (n.nodeType === 1) {
          if (/^(SCRIPT|STYLE|IFRAME|OBJECT|FORM|INPUT|BUTTON|IMG|SVG|VIDEO|AUDIO|NOSCRIPT|PICTURE|SOURCE)$/.test(n.tagName)) continue;
          var k = ALLOWED[n.tagName] ? document.createElement(n.tagName) : document.createDocumentFragment();
          walk(n, k);
          dst.appendChild(k);
        }
      }
    };
    walk(doc.body, out);
    return out;
  }

  /* ---------- Dialogs ---------- */
  var modalCtx = null, beforeModal = null;
  function showModal(title, text, buttons) {
    hidePop();
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", title));
    if (text) box.appendChild(el("p", "", text));
    return openModal(box, buttons);
  }
  function openModal(box, buttons) {
    var row = el("div", ""), items = [];
    each(buttons, function (b) { var n = button(b[0], b[1], b[2]); items.push(n); row.appendChild(n); });
    box.appendChild(row);
    $("modal").hidden = false;
    if (!modalCtx) beforeModal = { ctx: ctx, inTabs: inTabs };
    modalCtx = new Ctx(box, null);
    addLine(modalCtx.lines, items);
    ctx = modalCtx;
    inTabs = false;
    focusAt(0, 0, true);
  }
  function hideModal() {
    if (!modalCtx) return;
    $("modal").hidden = true;
    modalCtx = null;
    ctx = beforeModal.ctx;
    inTabs = beforeModal.inTabs;
    var n = current();
    if (n && !/\bfocus\b/.test(n.className)) n.className += " focus";
  }
  function showQr(url, title) {
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", title));
    var q = el("div", "qrbox");
    try {
      var code = qrcode(0, "M");
      code.addData(url);
      code.make();
      var img = el("img");
      img.src = code.createDataURL(8, 2);
      q.appendChild(img);
    } catch (e) { /* the address still shows below */ }
    q.appendChild(el("p", "", "Scan with your phone to open the project page.\n\n" + url));
    box.appendChild(q);
    var gap = el("div", ""); gap.style.height = "2rem"; box.appendChild(gap);
    openModal(box, [["Open in the TV's browser", "", function () {
      launch("com.webos.app.browser", { target: url }, function (r) { if (failed(r)) toast("The TV's browser could not be opened."); });
      hideModal();
    }], ["Close", "pri", hideModal]]);
  }
  var shots = null, shotIndex = 0;
  function viewer(list, i) { shots = list; shotIndex = i; $("viewer").hidden = false; showShot(); }
  function showShot() { $("viewer-img").src = shots[shotIndex]; $("viewer-n").textContent = (shotIndex + 1) + " / " + shots.length + "   \u2190 \u2192"; }

  /* ---------- Status bar ---------- */
  function statusBar() {
    var r = $("st-root");
    if (hbc.present === false) { r.className = "chip c-root"; r.textContent = "No Homebrew Channel"; }
    else if (hbc.present && hbc.root) { r.className = "chip c-noroot"; r.textContent = "Rooted"; }
    else if (hbc.present) { r.className = "chip c-opt"; r.textContent = "Developer Mode"; }
    else { r.className = "chip"; r.textContent = typeof PalmServiceBridge === "undefined" ? "Preview" : "Checking…"; }
  }
  function clock() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes();
    $("st-clock").textContent = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }
  setInterval(clock, 15000);
  clock();

  /* ---------- Settings ---------- */
  function save() { keep("store-settings", JSON.stringify(settings)); }
  function applyTheme() { document.body.className = settings.theme === "oled" ? "oled" : "dark"; }
  (function () {
    var s = parse(keep("store-settings"));
    if (s) for (var k in s) if (s.hasOwnProperty(k) && settings.hasOwnProperty(k)) settings[k] = s[k];
    applyTheme();
  })();

  /* ---------- Remote control and pointer ---------- */
  function activate() {
    var n = current();
    if (n && n._act) n._act();
  }
  function back() {
    if (!$("viewer").hidden) { $("viewer").hidden = true; return; }
    if (modalCtx) { hideModal(); return; }
    if (!$("detail").hidden) { closeDetail(); return; }
    if (document.activeElement && document.activeElement.tagName === "INPUT") { document.activeElement.blur(); return; }
    if (!inTabs) { enterTabs(); markTab(); return; }
    if (view.page !== "discover") { go("discover"); markTab(); return; }
    if (window.PalmSystem && PalmSystem.platformBack) PalmSystem.platformBack();
  }
  document.addEventListener("keydown", function (e) {
    var k = e.keyCode;
    var typing = document.activeElement && document.activeElement.tagName === "INPUT";
    if (k === KEY.BACK || k === KEY.ESC || (k === KEY.BKSP && !typing)) { e.preventDefault(); back(); return; }
    if (!$("viewer").hidden) {
      if (k === KEY.LEFT && shotIndex > 0) { shotIndex--; showShot(); }
      if (k === KEY.RIGHT && shotIndex < shots.length - 1) { shotIndex++; showShot(); }
      if (k === KEY.ENTER) $("viewer").hidden = true;
      e.preventDefault();
      return;
    }
    if (typing) {
      if (k === KEY.DOWN || k === KEY.UP || k === KEY.ENTER) { document.activeElement.blur(); if (k === KEY.ENTER) { e.preventDefault(); return; } }
      else return;
    }
    if (!modalCtx && $("detail").hidden) {
      if (k === KEY.RED) { if (inTabs) leaveTabs(); go("updates"); return; }
      if (k === KEY.GREEN) { if (view.page === "apps" || view.page === "library") cycleSort(); else { go("apps"); } return; }
      if (k === KEY.YELLOW) { if (inTabs) leaveTabs(); go("search"); setTimeout(function () { if (searchInput) { focusEl(searchInput); searchInput.focus(); } }, 50); return; }
    }
    if (k === KEY.BLUE) { refreshAll(); return; }
    if (k === KEY.ENTER) { e.preventDefault(); activate(); if (inTabs) { leaveTabs(); markTab(); } return; }
    var dir = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] }[k];
    if (!dir) return;
    e.preventDefault();
    if (inTabs) {
      if (dir[1] > 0) { leaveTabs(); markTab(); return; }
      if (dir[0]) {
        var ni = ctx.ii + dir[0];
        if (ni >= 0 && ni < ctx.lines[0].items.length) {
          focusAt(0, ni, true);
          go(ctx.lines[0].items[ni].getAttribute("data-page"));
        }
      }
      markTab();
      return;
    }
    move(dir[0], dir[1]);
  });
  function focusableOf(t) {
    while (t && t !== document.body) {
      if (t.className && typeof t.className === "string" && /(^| )f( |$)/.test(t.className) && t._line) return t;
      t = t.parentNode;
    }
    return null;
  }
  /* The Magic Remote's pointer moves the focus only while it is in use. When the pointer is
     hidden (arrow keys, or a remote without a pointer), the page slides under where it last
     was, and the browser still sends mouseover for whatever passes beneath it. That used to
     pull the focus away from where the arrow keys had put it. */
  var pointerOn = false, lastMouse = null;
  document.addEventListener("keydown", function () { pointerOn = false; document.body.className = document.body.className.replace(/ ?\bpointer\b/g, ""); }, true);
  document.addEventListener("mousemove", function (e) {
    var at = e.screenX + "," + e.screenY;
    if (lastMouse !== null && at !== lastMouse && !pointerOn) { pointerOn = true; if (!/\bpointer\b/.test(document.body.className)) document.body.className += " pointer"; }
    lastMouse = at;
  });
  document.addEventListener("cursorStateChange", function (e) {
    var v = e && e.detail && e.detail.visibility;
    if (v === false) { pointerOn = false; document.body.className = document.body.className.replace(/ ?\bpointer\b/g, ""); }
  });
  document.addEventListener("mouseover", function (e) {
    if (!pointerOn) return;
    var n = focusableOf(e.target);
    if (!n || n === current()) return;
    if (/\btab\b/.test(n.className)) {
      if (!inTabs) enterTabs();
      focusAt(0, n._i, true);
      markTab();
      return;
    }
    if (inTabs) leaveTabs();
    if (ctx && ctx.lines.indexOf(n._line) >= 0) focusEl(n);
    markTab();
  });
  document.addEventListener("click", function (e) {
    var n = focusableOf(e.target);
    if (!n) return;
    e.preventDefault();
    if (n._act) n._act();
    if (inTabs && /\btab\b/.test(n.className)) { leaveTabs(); markTab(); }
  });
  var wheelAt = 0;
  document.addEventListener("mousewheel", function (e) {
    var now = Date.now();
    if (now - wheelAt < 120 || inTabs) return;
    wheelAt = now;
    move(0, e.wheelDelta < 0 ? 1 : -1);
  });
  document.addEventListener("webOSRelaunch", function (e) {
    var p = e && e.detail;
    if (p && p.page) go(p.page);
    readInstalled();
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && apps.length) readInstalled(); });

  /* ---------- Start ---------- */
  statusBar();
  render();
  enterTabs();
  leaveTabs();
  markTab();
  load(false);
  checkHbc(function () { if (hbc.present) diskSpace(); });

  /* For tests on a computer. */
  window.__store = { state: function () { return { page: view.page, apps: apps.length, installed: installed, jobs: jobs, ctx: ctx, inTabs: inTabs }; },
    move: move, activate: activate, back: back, go: go, newer: newer, render: render, focused: function () { return current(); } };
})();
