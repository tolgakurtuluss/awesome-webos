/* Awesome App Store for LG webOS TVs.
   It reads the Awesome webOS catalog (and any Homebrew Channel repository the user adds) from the
   web, checks which apps are on the TV and installs, updates and removes them through Homebrew
   Channel's own service.
   Plain ES5 for old TV browsers (Chromium 38 on webOS 3): no fetch, no arrow functions, no
   Array.prototype.find/includes, no Object.assign, no CSS variables. */
(function () {
  "use strict";

  var VERSION = "1.2.4";
  var SELF = "com.tk.awesomewebos";
  var SVC = "luna://com.tk.awesomewebos.service/";
  var NAME = "Awesome App Store";
  var BASE = "https://tolgakurtuluss.github.io/awesome-webos/";
  var CATALOG = BASE + "apps.json";
  var REPO = "https://github.com/tolgakurtuluss/awesome-webos";
  var ISSUES = REPO + "/issues/new/choose";
  /* Edited on GitHub, read at start: changing this file changes the slogans without an update. */
  var SLOGANS_URL = "https://raw.githubusercontent.com/tolgakurtuluss/awesome-webos/main/tv-app/slogans.txt";
  var SLOGANS = ["\u2728 make your TV awesome again.", "\ud83c\udf89 wish you an awesome 2027!", "\ud83e\udd73 happy new year!"];
  var HBC = "org.webosbrew.hbchannel";
  var HBC_SVC = "luna://org.webosbrew.hbchannel.service/";
  var APPMGR = "luna://com.webos.applicationManager/";
  var FRESH_DAYS = 3;
  /* App sources. Awesome webOS is always on; the others use Homebrew Channel's repository format
     (a list of packages, each with a manifest), so any webosbrew-style repo.json can be added. */
  var PRESETS = [
    { url: "https://repo.webosbrew.org/api/apps.json", name: "Homebrew Channel (webosbrew)", on: true },
    { url: "https://itsrealm12c.github.io/repo.json", name: "itsRealM12C", on: true }
  ];
  /* Older TVs (webOS 3 and 4 run Chromium 38 and 53) get a lighter look: no blur, fewer
     shadows and shorter shelves, so moving around stays smooth. */
  var CHROME = parseInt((/Chrome\/(\d+)/.exec(navigator.userAgent) || [0, 0])[1], 10) || 0;
  var LITE = CHROME > 0 && CHROME < 68;
  var SHELF_MAX = LITE ? 8 : 12;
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
  var installed = {}, installedKnown = false;
  var hbc = { checked: false, present: null, root: null };
  var jobs = {}, queue = [], running = null, diskFree = "";
  var settings = { theme: "dark", hover: "on", start: "discover", sort: "popular", dir: "desc", root: "any", src: "all", lang: "" };
  var START_PAGES = ["discover", "apps", "library"];
  var view = { page: "discover", cat: "", q: "", searching: false, memory: {} };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Languages ----------
     Strings are written in English in the code; i18n.js holds the other languages. A missing
     translation falls back to English. {0}, {1} are filled in from the arguments. */
  var lang = "en";
  function t(s) {
    var d = window.I18N && I18N.dict[lang], r = (d && d[s]) || s;
    for (var i = 1; i < arguments.length; i++) r = r.split("{" + (i - 1) + "}").join(String(arguments[i]));
    return r;
  }
  function tn(n, one, many) { return t(n === 1 ? one : many, n); }
  function pickLang(code) {
    lang = window.I18N && I18N.dict[code] ? code : "en";
    settings.lang = lang;
    document.documentElement.lang = lang;
    staticTexts();
  }
  function guessLang() {
    var l = String(navigator.language || navigator.userLanguage || "en").slice(0, 2).toLowerCase();
    return window.I18N && I18N.dict[l] ? l : "en";
  }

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
  function parse(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function keep(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function count(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function mb(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function day(iso) {
    if (!iso) return "";
    var d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
    if (isNaN(d.getTime())) return iso;
    return d.getUTCDate() + " " + t(MONTHS[d.getUTCMonth()]) + " " + d.getUTCFullYear();
  }
  function ago(iso) {
    if (!iso) return "";
    var days = Math.floor((Date.now() - new Date(String(iso).slice(0, 10) + "T12:00:00Z").getTime()) / 864e5);
    if (isNaN(days)) return "";
    if (days < 1) return t("today");
    if (days < 2) return t("yesterday");
    if (days < 31) return t("{0} days ago", days);
    if (days < 365) return t("{0} mo ago", Math.floor(days / 30));
    return t("{0} y ago", Math.floor(days / 365));
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }
  function slugOf(a) { var u = a.fullDescriptionUrl || "", i = u.indexOf("/apps/"); return i >= 0 ? u.slice(i + 6).split("/")[0] : a.id; }
  function catOf(slug) { return CAT[slug] ? { name: t(CAT[slug].name), color: CAT[slug].color } : { name: slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : t("Other"), color: "#8a94b8" }; }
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
  function toast(s, ms) {
    var n = $("toast");
    n.textContent = s;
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
  /* Whether Homebrew Channel answers. Its getConfiguration says if the TV is rooted; if that call
     fails, checkRoot is tried. Only the application manager's list of installed apps can say that
     Homebrew Channel is missing: a failed call alone never blocks an install, because some TVs
     refuse one call and allow the next (installs then say what went wrong). */
  function checkHbc(cb) {
    luna(HBC_SVC + "getConfiguration", {}, function (r) {
      if (!failed(r)) { hbc.present = true; hbc.root = !!r.root; hbc.checked = true; if (cb) cb(); return; }
      hbc.error = r.errorText || "";
      luna(HBC_SVC + "checkRoot", {}, function (c) {
        if (c && typeof c.returnValue === "boolean" && !c.errorText) { hbc.present = true; hbc.root = c.returnValue; hbc.checked = true; if (cb) cb(); return; }
        luna(APPMGR + "listApps", {}, function (l) {
          hbc.present = null;
          if (!failed(l) && l.apps && l.apps.length) {
            var found = false;
            each(l.apps, function (x) { if (x && x.id === HBC) found = true; });
            hbc.present = found ? true : false;
          }
          hbc.checked = true;
          if (cb) cb();
        });
      });
    });
  }
  /* An install error that means the service itself isn't there. */
  function noService(text) { return /unknown service|service does not exist|no such service|not found on the bus|service.*not (running|found|registered)/i.test(text || ""); }
  function diskSpace() {
    luna(HBC_SVC + "exec", { command: "df -k /media/developer 2>/dev/null | tail -1" }, function (r) {
      if (failed(r) || !r.stdoutString) return;
      var parts = r.stdoutString.trim().split(/\s+/), free = parseInt(parts[3], 10);
      if (!isNaN(free)) {
        diskFree = free * 1024 >= 1073741824 ? (free / 1048576).toFixed(1) + " GB" : Math.round(free / 1024) + " MB";
        footer();
      }
    });
  }
  function addCatalog() {
    launch(HBC, { launchMode: "addRepository", url: CATALOG }, function (r) { if (failed(r)) noHbc(); });
    toast(t("Homebrew Channel opens with this catalog filled in. Choose Add repository there."), 6000);
  }
  function noHbc(detail) {
    showModal(t("Homebrew Channel is needed"), t("Homebrew Channel isn't on this TV or didn't open. Awesome App Store can still install apps by itself.") +
      (detail ? "\n\n" + t("The TV said: {0}", detail) : ""), [[t("OK"), "pri", hideModal]]);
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
      luna(uri, { id: id }, function (r) {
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

  /* ---------- Install, update and remove ----------
     Installs go through Homebrew Channel. When it isn't on the TV, or the TV refuses calls to it
     (webOS 26 without root), the app's own service downloads the package, checks its SHA-256 and
     hands it to the TV's installer itself, as ares-install does. */
  var own = { use: false, told: false };
  function hbcRefused(text) { return noService(text) || /denied method call|permission denied|not allowed|access denied|not permitted/i.test(text || ""); }
  function useOwn() { return own.use || hbc.present === false; }
  function switchToOwn(text) {
    if (noService(text)) hbc.present = false;
    own.use = true;
    if (!own.told) { own.told = true; toast(t("Homebrew Channel can't be used on this TV, so Awesome App Store installs apps itself."), 6000); }
  }
  function jobText(s) { return { Waiting: t("Waiting"), Downloading: t("Downloading"), Installing: t("Installing"), Removing: t("Removing") }[s] || s; }
  function install(a, quiet) {
    var m = a.manifest || {};
    if (jobs[a.id]) return;
    if (!m.ipkUrl && a.manifestUrl && !a.fetchedManifest) {
      toast(t("Reading {0}'s package details…", a.title), 2000);
      get(a.manifestUrl, function (s) {
        var got = parse(s);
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
    if (!m.ipkUrl || !m.ipkHash || !m.ipkHash.sha256) { toast(t("This app has no package to install.")); return; }
    jobs[a.id] = { text: "Waiting", progress: 0, app: a };
    queue.push(a);
    refreshJob(a);
    if (!quiet) toast(installed[a.id] ? t("Updating {0}…", a.title) : t("Installing {0}…", a.title), 3000);
    runQueue();
  }
  function runQueue() {
    if (running || !queue.length) return;
    var a = queue.shift(), m = a.manifest, job = jobs[a.id], wasThere = !!installed[a.id];
    running = a;
    job.text = "Downloading";
    refreshJob(a);
    var viaOwn = useOwn() || !!a.tryOwn;
    if (viaOwn && a.id === SELF) toast(t("Awesome App Store closes while it updates itself. Open it again in a minute."), 6000);
    var params = viaOwn ? { id: a.id, ipkUrl: m.ipkUrl, sha256: m.ipkHash.sha256, subscribe: true } :
      { id: a.id, ipkUrl: m.ipkUrl, ipkHash: m.ipkHash.sha256, subscribe: true };
    luna((viaOwn ? SVC : HBC_SVC) + "install", params, function (r) {
      if (failed(r)) {
        if (!viaOwn && hbcRefused(r.errorText)) {
          switchToOwn(r.errorText);
          running = null;
          job.text = "Waiting";
          queue.unshift(a);
          runQueue();
          return true;
        }
        // Homebrew Channel took the job but its install failed: on some TVs without root it can't
        // hand packages to the TV's installer. The app's own installer gets one try.
        if (!viaOwn && own.service !== false) {
          a.tryOwn = true;
          a.hbcError = r.errorText || "";
          running = null;
          job.text = "Waiting";
          job.progress = 0;
          queue.unshift(a);
          runQueue();
          return true;
        }
        delete a.tryOwn;
        delete jobs[a.id];
        running = null;
        refreshJob(a);
        var why = r.errorText || (viaOwn ? t("The app's service reported an error.") : t("Homebrew Channel reported an error."));
        if (a.hbcError) why += " (Homebrew Channel: " + a.hbcError + ")";
        delete a.hbcError;
        toast(t("{0} was not installed: {1}", a.title, why), 12000);
        if (a.onDone) a.onDone(false);
        runQueue();
        return true;
      }
      if (r.statusText) job.text = /instal/i.test(r.statusText) ? "Installing" : /download/i.test(r.statusText) ? "Downloading" : r.statusText.replace(/…|\.\.\./g, "");
      if (typeof r.progress === "number") job.progress = r.progress;
      if (r.finished) {
        if (a.tryOwn) { delete a.tryOwn; delete a.hbcError; switchToOwn(""); }
        delete jobs[a.id];
        running = null;
        installed[a.id] = m.version;
        updateBadge();
        refreshJob(a);
        toast(wasThere ? t("{0} is updated to {1}.", a.title, m.version) : t("{0} is installed.", a.title), 4000);
        if (a.onDone) a.onDone(true);
        runQueue();
        return true;
      }
      refreshJob(a);
      return false;
    });
  }
  function uninstall(a) {
    showModal(t("Remove {0}?", a.title), t("The app and the data it keeps on the TV are removed. You can install it again from here."), [
      [t("Remove"), "warn", function () {
        hideModal();
        jobs[a.id] = { text: "Removing", progress: 0, app: a };
        refreshJob(a);
        removeVia(a, useOwn());
      }],
      [t("Cancel"), "", hideModal]
    ]);
  }
  function removeVia(a, viaOwn) {
    luna(viaOwn ? SVC + "remove" : HBC_SVC + "uninstall", { id: a.id }, function (r) {
      if (failed(r) && !viaOwn && hbcRefused(r.errorText)) { switchToOwn(r.errorText); removeVia(a, true); return; }
      delete jobs[a.id];
      if (failed(r)) toast(t("{0} was not removed: {1}", a.title, r.errorText || (viaOwn ? t("The app's service reported an error.") : t("Homebrew Channel reported an error."))), 8000);
      else { delete installed[a.id]; toast(t("{0} is removed.", a.title)); }
      updateBadge();
      refreshJob(a);
    });
  }
  function openInstalled(a) {
    launch(a.id, {}, function (r) { if (failed(r)) toast(t("{0} could not be opened.", a.title)); });
  }
  function updateAll() {
    var list = updates();
    if (!list.length) { toast(t("Everything is up to date.")); return; }
    each(list, function (a) { install(a, true); });
    toast(tn(list.length, "Updating {0} app, one after another.", "Updating {0} apps, one after another."), 4000);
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
        if (!cached) { render(); toast(t("The catalog could not be loaded. Check the TV's internet connection."), 8000); }
        else toast(t("Showing the catalog saved on this TV. It could not be refreshed."));
        return;
      }
      base = { apps: got.apps, stats: got.stats || {}, hist: got.hist || {}, extra: got.extra || {}, time: Date.now() };
      keep("store-cache", JSON.stringify(base));
      take();
      if (force) toast(tn(apps.length, "Catalog refreshed: {0} app.", "Catalog refreshed: {0} apps."));
    };
    get(CATALOG, function (s) { var d = parse(s); got.apps = d && d.packages; done(); });
    get(BASE + "stats.json", function (s) { got.stats = parse(s); done(); });
    get(BASE + "history.json", function (s) { got.hist = parse(s); done(); });
    get(BASE + "store.json", function (s) { got.extra = parse(s); done(); });
    each(sources, function (src) { if (!src.fixed && src.on) loadSource(src); });
  }
  function loadSource(src, cb) {
    get(src.url, function (s) {
      var list = s ? readRepo(s, src.url) : null;
      src.error = list ? "" : s ? "noRepo" : "unreachable";
      if (list) {
        loaded[src.url] = list;
        try { keep("store-src:" + src.url, JSON.stringify(list)); } catch (e) { /* storage full: still shown this time */ }
      }
      if (base) take();
      if (cb) cb(list);
    });
  }
  function sourceError(src) {
    return src.error === "noRepo" ? t("This address doesn't hold a webOS app repository.") : src.error === "unreachable" ? t("Couldn't be reached.") : "";
  }
  function extrasFromCache() {
    each(sources, function (src) {
      if (!src.fixed && src.on && !loaded[src.url]) { var l = parse(keep("store-src:" + src.url)); if (l) loaded[src.url] = l; }
    });
  }
  /* One list of apps from every source that is on. Sources rank in list order: Awesome webOS
     first, then Homebrew Channel's official repository, then other sources. An app that a higher
     source already has is not shown again from a lower one, even when the lower one carries
     another version of it. */
  function take() {
    if (!base) return;
    stats = base.stats || {};
    extra = (base.extra && base.extra.apps) || {};
    catalogDate = (base.extra && base.extra.updated) || stats.updated || "";
    var dl = stats.apps || {}, hist = base.hist || {};
    var since = new Date(Date.now() - FRESH_DAYS * 864e5).toISOString().slice(0, 10);
    var list = [], seen = {}, owner = {}, firstOf = {};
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
      if (p.id === SELF) p.fresh = ""; /* this app itself changes often; it isn't news on its own shelf */
      p.repo = repoOf(p);
      p.extra = x;
      seen[keyOf(p)] = p;
      owner[p.id] = sources[0].url;
      if (!firstOf[p.id]) firstOf[p.id] = p;
      list.push(p);
    });
    each(sources, function (src) {
      if (src.fixed || !src.on || !loaded[src.url]) return;
      each(loaded[src.url], function (raw) {
        var k = keyOf(raw), mine = owner[raw.id];
        if (mine && mine !== src.url) { if (firstOf[raw.id].src.indexOf(src.name) < 0) firstOf[raw.id].src.push(src.name); return; }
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
        if (!firstOf[p.id]) firstOf[p.id] = p;
        list.push(p);
      });
    });
    apps = list;
    each(apps, function (p) { if (!byId[p.id]) byId[p.id] = p; });
    render();
    clearTimeout(installedTimer);
    installedTimer = setTimeout(function () { readInstalled(function () { if (view.page === "library") render(); }); }, 700);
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
      var hay = (a.title + " " + (a.shortDescription || "") + " " + catOf(a.category).name + " " + (CAT[a.category] ? CAT[a.category].name : "") + " " + a.repo + " " + a.id).toLowerCase();
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false;
      return true;
    });
  }

  /* ---------- Cards ---------- */
  var cardRegistry = {};
  function rootChip(a) {
    var r = a.manifest && a.manifest.rootRequired;
    if (r === true) return ["c-root", t("Root")];
    if (r === false) return ["c-noroot", t("No root")];
    if (r === "optional") return ["c-opt", t("Root optional")];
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
    var chip = s === "update" ? ["c-upd", t("Update")] : s === "installed" ? ["c-inst", t("Installed")] : s === "busy" ? ["c-upd", jobText(job.text)] : a.fresh ? ["c-new", a.fresh === "new" ? t("New") : t("Updated")] : null;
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
    if (view.page === "library" && !jobs[a.id] && $("detail").hidden) render();
  }
  /* Icons load only for what is on screen, once the focus has stopped moving, and a few at a
     time, so opening the app or holding an arrow key doesn't start hundreds of downloads. */
  var iconQueue = [], iconBusy = 0, ICON_AT_ONCE = LITE ? 2 : 4, iconTimer = null;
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
  function centerX(n) {
    var line = n._line;
    return n.offsetLeft + n.offsetWidth / 2 + (line.track ? line.x : 0);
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

  /* ---------- Top bar: Discover, Apps, Library, and Settings as the gear at the right ---------- */
  var tabs = document.querySelectorAll(".tab");
  var tabCtx = new Ctx($("top"), null);
  addLine(tabCtx.lines, Array.prototype.slice.call(tabs));
  each(tabs, function (b) {
    b._base = b.className.replace(/ ?\b(on|focus)\b/g, "");
    b._act = b.getAttribute("data-action") === "phone" ? openPhone : function () { go(b.getAttribute("data-page")); };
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
    each(tabs, function (b, i) { if (b.getAttribute("data-page") === view.page) idx = i; });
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
    each(tabs, function (b) { var pg = b.getAttribute("data-page"); b.className = b._base + (pg && pg === view.page ? " on" : "") + (inTabs && b === current() ? " focus" : ""); });
  }
  /* Texts that live in index.html, set again when the language changes. */
  function staticTexts() {
    each(tabs, function (b) {
      var p = b.getAttribute("data-page"), lbl = b.querySelector(".lbl");
      if (lbl) lbl.textContent = t({ discover: "Discover", apps: "Apps", library: "Library" }[p]);
      if (p === "settings") b.setAttribute("aria-label", t("Settings"));
      if (b.getAttribute("data-action") === "phone") b.setAttribute("aria-label", t("Install from phone"));
    });
    footer();
  }

  /* ---------- Footer: version, free space and the TV's webOS on the left, a slogan on the right ---------- */
  function footer() {
    $("f-ver").textContent = "v" + VERSION;
    $("f-free").textContent = diskFree ? t("{0} free", diskFree) : "";
    $("f-bar").hidden = !diskFree;
    $("f-os").textContent = osText();
    $("f-bar2").hidden = !osText();
  }
  /* webOS 1 to 6 go by their number; from 2022 LG names them by year: 7 is webOS 22, 8 is 23 and so on. */
  var tvInfo = { release: "", firmware: "", model: "" };
  function webosName(release) {
    var major = parseInt(release, 10);
    if (!major) return "";
    return "webOS " + (major >= 7 ? major + 15 : major);
  }
  function osText() {
    var parts = [];
    if (tvInfo.release) parts.push(webosName(tvInfo.release) + " (" + tvInfo.release + ")");
    if (tvInfo.firmware) parts.push(t("firmware {0}", tvInfo.firmware));
    return parts.join(" \u00b7 ");
  }
  function readTvInfo() {
    try {
      var d = window.PalmSystem && PalmSystem.deviceInfo ? parse(PalmSystem.deviceInfo) : null;
      if (d) { tvInfo.release = d.platformVersion || tvInfo.release; tvInfo.model = d.modelName || tvInfo.model; }
    } catch (e) { /* not on a TV */ }
    luna("luna://com.webos.service.systemservice/osInfo/query", { parameters: ["webos_release", "webos_manufacturing_version"] }, function (r) {
      if (!failed(r) && r.webos_release) tvInfo.release = String(r.webos_release).replace(/[^\d.].*$/, "");
      luna("luna://com.webos.service.tv.systemproperty/getSystemInfo", { keys: ["firmwareVersion", "modelName", "sdkVersion"] }, function (q) {
        if (!failed(q)) {
          if (q.firmwareVersion && q.firmwareVersion !== "0.0.0") tvInfo.firmware = q.firmwareVersion;
          if (q.modelName) tvInfo.model = q.modelName;
          if (!tvInfo.release && q.sdkVersion) tvInfo.release = String(q.sdkVersion).replace(/[^\d.].*$/, "");
        }
        footer();
      });
    });
  }
  /* Slogans may start with an emoji. A TV whose fonts have no colour emoji gets them without it,
     rather than an empty box. */
  var EMOJI_OK = (function () {
    try {
      var c = document.createElement("canvas"), x = c.getContext && c.getContext("2d");
      if (!x) return false;
      c.width = c.height = 20;
      x.textBaseline = "top"; x.font = "16px sans-serif";
      x.fillText("\ud83c\udf89", 0, 0);
      var d = x.getImageData(0, 0, 20, 20).data;
      for (var i = 0; i < d.length; i += 4) if (d[i + 3] && (Math.abs(d[i] - d[i + 1]) > 30 || Math.abs(d[i + 1] - d[i + 2]) > 30)) return true;
    } catch (e) { /* no canvas */ }
    return false;
  })();
  function plainSlogan(s) {
    if (EMOJI_OK) return s;
    return s.replace(/[\ud800-\udbff][\udc00-\udfff]|[\u2600-\u27bf\u2b50\u2b06\u2934\u2935\u3030\u303d\u3297\u3299\ufe0f\u200d\u20e3]/g, "").replace(/^\s+/, "");
  }
  var slogans = SLOGANS, sloganAt = 0;
  function loadSlogans() {
    var cached = parse(keep("store-slogans"));
    if (cached && cached.length) slogans = cached;
    showSlogan();
    get(SLOGANS_URL, function (s) {
      if (!s) return;
      var list = s.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(function (x) { return x && x.charAt(0) !== "#" && x.length <= 80; });
      if (!list.length) return;
      slogans = list;
      keep("store-slogans", JSON.stringify(list));
    });
  }
  function showSlogan() {
    var n = $("f-slogan");
    n.className = "out";
    setTimeout(function () {
      n.textContent = slogans.length ? plainSlogan(slogans[sloganAt++ % slogans.length]) : "";
      n.className = "";
    }, 400);
  }
  setInterval(showSlogan, 30000);

  /* ---------- Pages ---------- */
  function go(page, opts) {
    if (ctx && !inTabs) remember();
    if (page !== "apps") { view.searching = false; view.q = ""; }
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
    if (ctx && !inTabs && !modalCtx && obStep < 0 && $("detail").hidden && renderedPage === view.page && ctx.lines.length) remember();
    renderedPage = view.page;
    var wasTabs = inTabs, holder = $("pages"), page = el("div", "page");
    cardRegistry = {};
    var c = new Ctx(page, page);
    c.onTopEdge = enterTabs;
    var builder = { discover: pDiscover, apps: pApps, library: pLibrary, settings: pSettings }[view.page] || pDiscover;
    builder(page, c.lines);
    clear(holder);
    holder.appendChild(page);
    /* A detail page or a dialog keeps the focus; the new page waits underneath. */
    var over = !$("detail").hidden ? beforeDetail : null;
    if (modalCtx && beforeModal && !over) over = beforeModal;
    if (obStep >= 0 && beforeOb) over = beforeOb;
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
    var s = el("div", "page-sub", sub || "");
    box.appendChild(s);
    page.appendChild(box);
    return s;
  }
  function sectionHead(page, title, note) {
    var box = el("div", "line"), h = el("h2", "row-h", title);
    if (note) h.appendChild(el("small", "", note));
    box.appendChild(h);
    page.appendChild(box);
    return box;
  }
  function separator(page) { var sep = el("div", "line"); sep.appendChild(el("div", "sep")); page.appendChild(sep); }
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
      all.appendChild(el("div", "t", t("See all {0}", list.length)));
      all.appendChild(el("div", "m", title));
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
  /* The filter bar: labelled boxes of a fixed width, so the row keeps its shape whatever each
     box says. OK on a box moves to its next value. On Apps the first box is the search. */
  function filterBox(label, value, cls, act) {
    var b = el("button", "fbox f" + (cls ? " " + cls : ""));
    b.appendChild(el("span", "fl", label));
    b.appendChild(el("span", "fv", value));
    b._act = act;
    return b;
  }
  /* Drawn as SVG: older TVs have no emoji font. */
  var SEARCH_SVG = '<svg viewBox="0 0 24 24" width="100%" height="100%"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><line x1="15" y1="15" x2="21" y2="21" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
  function toolbar(page, lines, withSearch) {
    var box = el("div", "line toolbar"), panel = el("div", "fbar glass"), items = [];
    if (withSearch) {
      var sb = filterBox(t("Search"), view.q ? "\u201c" + view.q + "\u201d" : t("Find an app"), view.searching ? "on search" : "search", openSearch);
      var ic = el("span", "mag");
      ic.innerHTML = SEARCH_SVG;
      sb.insertBefore(ic, sb.firstChild);
      items.push(sb);
    }
    var sortName = t(first(SORTS, function (s) { return s[0] === settings.sort; })[1]);
    var asc = settings.dir === "asc";
    var dirText = settings.sort === "name" ? (asc ? t("A to Z") : t("Z to A")) : settings.sort === "updated" ? (asc ? t("Oldest first") : t("Newest first")) : (asc ? t("Low to high") : t("High to low"));
    items.push(filterBox(t("Sort by"), sortName, "", function () { cycleSort(); }));
    items.push(filterBox(t("Order"), (asc ? "\u2191 " : "\u2193 ") + dirText, "", function () { settings.dir = asc ? "desc" : "asc"; save(); render(); }));
    items.push(filterBox(t("Root"), t(first(ROOTS, function (r) { return r[0] === settings.root; })[1]), settings.root !== "any" ? "on" : "", function () {
      var i = 0; each(ROOTS, function (r, j) { if (r[0] === settings.root) i = j; });
      settings.root = ROOTS[(i + 1) % ROOTS.length][0]; save(); render();
    }));
    var on = sources.filter(function (s) { return s.on && (s.fixed || loaded[s.url]); });
    if (on.length > 1) {
      if (settings.src !== "all" && !first(on, function (s) { return s.name === settings.src; })) settings.src = "all";
      items.push(filterBox(t("Source"), settings.src === "all" ? t("All sources") : settings.src, settings.src !== "all" ? "on" : "", function () {
        var names = ["all"].concat(on.map(function (s) { return s.name; })), i = names.indexOf(settings.src);
        settings.src = names[(i + 1) % names.length]; save(); render();
      }));
    }
    each(items, function (b) { panel.appendChild(b); });
    box.appendChild(panel);
    page.appendChild(box);
    addLine(lines, items);
  }
  function cycleSort() {
    var i = 0;
    each(SORTS, function (s, j) { if (s[0] === settings.sort) i = j; });
    settings.sort = SORTS[(i + 1) % SORTS.length][0];
    settings.dir = settings.sort === "name" ? "asc" : "desc";
    save();
    render();
  }

  /* Discover: a rotating spotlight, then shelves. */
  var heroTimer = null, heroIndex = 0;
  function pDiscover(page, lines) {
    if (!apps.length) { header(page, t("Loading the catalog…"), ""); return; }
    var picks = sortList(apps.filter(function (a) { return a.fresh; }), "updated", "desc").slice(0, 3);
    each(sortList(apps, "popular", "desc"), function (a) { if (picks.length < 6 && picks.indexOf(a) < 0) picks.push(a); });
    hero(page, lines, picks);
    var up = updates();
    if (up.length) shelf(page, lines, t("Updates for this TV"), up, tn(up.length, "{0} app", "{0} apps"));
    var fresh = sortList(apps.filter(function (a) { return a.fresh; }), "updated", "desc");
    shelf(page, lines, t("New and updated"), fresh, t("the last {0} days", FRESH_DAYS));
    shelf(page, lines, t("Most downloaded"), sortList(apps, "popular", "desc"), "", function () { settings.sort = "popular"; settings.dir = "desc"; go("apps", { cat: "" }); });
    if (first(apps, function (a) { return a.stars !== null; })) shelf(page, lines, t("Most starred on GitHub"), sortList(apps, "stars", "desc"), "", function () { settings.sort = "stars"; settings.dir = "desc"; go("apps", { cat: "" }); });
    shelf(page, lines, t("No root needed"), sortList(apps.filter(function (a) { return a.manifest && a.manifest.rootRequired === false; }), "popular", "desc"), t("works in Developer Mode"));
    each(sources, function (src) {
      if (src.fixed || !src.on || !loaded[src.url]) return;
      var only = sortList(apps.filter(function (a) { return a.home === src.url; }), "name", "asc");
      shelf(page, lines, t("From {0}", src.name), only, tn(only.length, "{0} app not in Awesome webOS", "{0} apps not in Awesome webOS"), function () { settings.src = src.name; save(); go("apps", { cat: "" }); });
    });
    each(CATS, function (c) {
      var list = sortList(apps.filter(function (a) { return a.category === c[0]; }), "popular", "desc");
      shelf(page, lines, t(c[1]), list, tn(list.length, "{0} app", "{0} apps"), function () { go("apps", { cat: c[0] }); });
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
    var details = button(t("Details"), "pri", function () { openDetail(picks[heroIndex % picks.length]); });
    var act = button(t("Install"), "", function () { primaryAction(picks[heroIndex % picks.length]); });
    var paint = function () {
      var a = picks[heroIndex % picks.length];
      clear(inner);
      var big = el("img", "big"); icon(big, a); inner.appendChild(big);
      var tx = el("div", "txt");
      tx.appendChild(el("div", "kick", a.fresh === "new" ? t("New in the catalog") : a.fresh === "updated" ? t("Just updated") : t("Popular")));
      tx.appendChild(el("h1", "", a.title));
      tx.appendChild(el("p", "", a.shortDescription || ""));
      var meta = el("div", "meta");
      chips(a, true).forEach(function (c) { meta.appendChild(c); });
      tx.appendChild(meta);
      var acts = el("div", "");
      acts.appendChild(details);
      act.textContent = actionLabel(a);
      acts.appendChild(act);
      tx.appendChild(acts);
      inner.appendChild(tx);
      if (!LITE) art.style.backgroundImage = "url('" + (a.iconUri || "icon130.png").replace(/'/g, "%27") + "')";
      each(dots.childNodes, function (d, i) { d.className = i === heroIndex % picks.length ? "on" : ""; });
    };
    paint();
    var line = addLine(lines, [details, act]);
    line.opts.hero = true;
    clearInterval(heroTimer);
    heroTimer = setInterval(function () {
      if (!document.body.contains(h)) { clearInterval(heroTimer); return; }
      if (!$("detail").hidden || modalCtx) return;
      var n = current();
      if (n && n._line === line && !inTabs) return;
      h.className = "hero glass swap";
      setTimeout(function () { heroIndex++; paint(); h.className = "hero glass"; }, 360);
    }, 9000);
  }
  function chips(a, full) {
    var out = [], m = a.manifest || {};
    var add = function (cls, s) { out.push(el("span", "chip " + cls, s)); };
    var rc = rootChip(a);
    if (rc) add(rc[0], rc[1]);
    if (m.version) add("", "v" + m.version);
    if (m.ipkSize) add("", mb(m.ipkSize));
    if (a.downloads !== null) add("", full ? t("{0} downloads", count(a.downloads)) : "\u2193 " + count(a.downloads));
    if (a.stars !== null) add("", full ? t("{0} stars", count(a.stars)) : "\u2605 " + count(a.stars));
    if (a.changed) add("", t("Updated {0}", ago(a.changed)));
    return out;
  }

  /* Apps: search (behind the magnifier), filters, categories and the grid. Typing rebuilds only
     the grid, so the search box keeps its focus and the TV keyboard stays open. */
  var searchInput = null;
  function openSearch() {
    view.searching = true;
    render();
    setTimeout(function () { if (searchInput) { focusEl(searchInput); searchInput.focus(); } }, 40);
  }
  function closeSearch() {
    view.searching = false; view.q = "";
    view.memory.apps = null;
    render();
  }
  function pApps(page, lines) {
    var sub = header(page, view.cat ? catOf(view.cat).name : t("All apps"), "");
    searchInput = null;
    if (view.searching) {
      var box = el("div", "line search-box");
      var q = el("input");
      q.id = "q"; q.type = "text"; q.value = view.q; q.setAttribute("placeholder", t("Type an app name, a word or a developer")); q.setAttribute("autocomplete", "off");
      q.className = "f";
      q._act = function () { q.focus(); };
      var timer = null;
      q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { view.q = q.value; fill(); }, 250); });
      box.appendChild(q);
      box.appendChild(el("span", "hint", t("Back closes the search")));
      page.appendChild(box);
      searchInput = q;
      addLine(lines, [q]);
    }
    toolbar(page, lines, true);
    separator(page);
    var cbox = el("div", "line"), wrap = el("div", "track-wrap"), track = el("div", "track"), citems = [];
    wrap.style.paddingTop = ".6rem"; wrap.style.paddingBottom = ".6rem";
    track.style.position = "relative";
    var counts = {};
    each(apps, function (a) { if (rootOk(a)) counts[a.category] = (counts[a.category] || 0) + 1; });
    var mk = function (slug, name, n) {
      var b = button((view.cat === slug ? "\u2713 " : "") + name + "  " + n, "cat" + (view.cat === slug ? " on" : ""), function () { view.cat = slug; view.memory.apps = { li: lines.indexOf(b._line), ii: citems.indexOf(b) }; render(); });
      citems.push(b); track.appendChild(b);
    };
    var total = 0;
    for (var k in counts) if (counts.hasOwnProperty(k)) total += counts[k];
    mk("", t("All"), total);
    each(CATS, function (c) { if (counts[c[0]]) mk(c[0], t(c[1]), counts[c[0]]); });
    for (var k2 in counts) if (counts.hasOwnProperty(k2) && !CAT[k2]) mk(k2, catOf(k2).name, counts[k2]);
    wrap.appendChild(track); cbox.appendChild(wrap); page.appendChild(cbox);
    addLine(lines, citems, track);
    var res = el("div", ""), fixed = lines.length;
    page.appendChild(res);
    var fill = function () {
      lines.length = fixed;
      clear(res);
      var q = view.q.trim();
      var list = apps.filter(function (a) { return rootOk(a) && (!view.cat || a.category === view.cat); });
      if (q) list = search(q).filter(function (a) { return rootOk(a) && (!view.cat || a.category === view.cat); });
      sub.textContent = q ? tn(list.length, "{0} result for \u201c{1}\u201d", "{0} results for \u201c{1}\u201d").split("{1}").join(q) : tn(list.length, "{0} app you can install", "{0} apps you can install");
      grid(res, lines, sortList(list, settings.sort, settings.dir), q ? t("Nothing matches \u201c{0}\u201d.", q) : t("No apps match these filters."));
      var fb = res.parentNode && res.parentNode.querySelector(".fbox.search .fv");
      if (fb) fb.textContent = q ? "\u201c" + q + "\u201d" : t("Find an app");
      loadIcons(res, 60);
    };
    fill();
  }

  /* Library: updates waiting for this TV first, then every catalog app on it. */
  function pLibrary(page, lines) {
    var mine = apps.filter(function (a, i) { return installed[a.id] && apps.indexOf(byId[a.id]) === i; });
    var list = updates();
    header(page, t("Library"), !installedKnown ? t("Open this app on the TV to see the apps installed on it.") : tn(mine.length, "{0} app from these catalogs is on this TV", "{0} apps from these catalogs are on this TV"));
    if (!installedKnown) return;
    sectionHead(page, t("Updates"), list.length ? tn(list.length, "{0} update ready", "{0} updates ready") : t("Everything is up to date."));
    var top = el("div", "line"), acts = [];
    if (list.length) acts.push(button(tn(list.length, "Update all ({0})", "Update all ({0})"), "pri", updateAll));
    acts.push(button(t("Check again"), "", function () { toast(t("Checking the apps on this TV…"), 2000); readInstalled(function () { render(); }); }));
    each(acts, function (b) { top.appendChild(b); });
    top.style.marginTop = "1rem"; top.style.marginBottom = "1.4rem";
    page.appendChild(top);
    addLine(lines, acts);
    each(list, function (a) {
      var row = el("div", "line"), r = el("button", "urow glass f"), x = a.extra || {};
      var img = el("img"); icon(img, a); r.appendChild(img);
      var g = el("div", "grow");
      g.appendChild(el("div", "t", a.title));
      g.appendChild(el("div", "v", "v" + installed[a.id] + "  \u2192  v" + a.manifest.version + (x.released ? "   \u00b7   " + t("released {0}", day(x.released)) : "") + (a.manifest.ipkSize ? "   \u00b7   " + mb(a.manifest.ipkSize) : "")));
      if (x.notes) g.appendChild(el("div", "v", x.notes.split("\n")[0].slice(0, 140)));
      r.appendChild(g);
      var u = button(jobs[a.id] ? jobText(jobs[a.id].text) : t("Update"), "pri", function () { install(a); });
      r._app = a; u._app = a;
      r._act = function () { openDetail(a); };
      row.appendChild(r);
      r.appendChild(u);
      page.appendChild(row);
      addLine(lines, [r, u], null, { keepIndex: true });
    });
    separator(page);
    sectionHead(page, t("On this TV"), "");
    toolbar(page, lines, false);
    grid(page, lines, sortList(mine.filter(rootOk), settings.sort, settings.dir), t("No apps from these catalogs are installed yet."));
  }

  /* Settings: short sections with plain titles, and feedback at the bottom. */
  function pSettings(page, lines) {
    header(page, t("Settings"), NAME + " " + VERSION);
    var add = function (label, value, sub, act) {
      var row = el("div", "line"), b = el("button", "set glass f");
      if (value) b.appendChild(el("b", "", value));
      b.appendChild(document.createTextNode(label));
      if (sub) b.appendChild(el("small", "", sub));
      b._act = act;
      row.appendChild(b); page.appendChild(row); addLine(lines, [b]);
      return b;
    };
    var head = function (title) { var h = sectionHead(page, title, ""); h.className += " set-h"; };

    head(t("Look and language"));
    add(t("Language"), (first(I18N.langs, function (l) { return l[0] === lang; }) || ["", "English"])[1], t("The language of the app's menus and messages."), languageDialog);
    add(t("Theme"), settings.theme === "oled" ? t("OLED black") : t("Dark"), t("OLED black makes every background fully black."), function () { settings.theme = settings.theme === "oled" ? "dark" : "oled"; save(); applyTheme(); render(); });
    add(t("Start page"), startName(startPage()), t("The page the app opens on. Press OK to switch between Discover, Apps and Library."), function () {
      settings.start = START_PAGES[(START_PAGES.indexOf(startPage()) + 1) % START_PAGES.length]; save(); render();
    });
    add(t("App previews"), settings.hover === "on" ? t("On") : t("Off"), t("Shows a short preview when an app card stays selected for a moment."), function () { settings.hover = settings.hover === "on" ? "off" : "on"; save(); render(); });

    head(t("Homebrew Channel"));
    var hb = hbc.present === false ? t("Not installed") : hbc.present ? (hbc.root === true ? t("Rooted TV") : hbc.root === false ? t("Developer Mode") : t("Installed")) : t("Not checked");
    add(t("Status"), hb, t("Apps are installed, updated and removed through Homebrew Channel. Press OK to check again."), function () { checkHbc(function () { render(); }); });
    add(t("Installs with"), useOwn() ? t("Awesome App Store itself") : "Homebrew Channel", t("When Homebrew Channel is missing or the TV refuses it, this app installs and removes apps itself and checks each package's SHA-256 the same way. Press OK to try Homebrew Channel again."), function () { own.use = false; own.told = false; checkHbc(function () { render(); }); });
    add(t("Add this catalog to Homebrew Channel"), "", t("Homebrew Channel then lists these apps too."), addCatalog);
    add(t("Open Homebrew Channel"), "", "", function () { launch(HBC, {}, function (r) { if (failed(r)) noHbc(); }); });

    head(t("App sources"));
    each(sources, function (src) {
      var n = src.fixed ? "" : loaded[src.url] ? tn(loaded[src.url].length, "{0} app", "{0} apps") : sourceError(src) || (src.on ? t("Loading…") : "");
      add(src.name, src.fixed ? t("Always on") : src.on ? t("On") : t("Off"), src.url + (n ? "   \u00b7   " + n : ""), src.fixed ? function () { toast(t("Awesome webOS is this app's own catalog and stays on.")); } : function () { sourceMenu(src); });
    });
    add(t("Add a source"), "+", t("The address of another Homebrew Channel repository (repo.json or apps.json)."), addSourceDialog);
    add(t("Refresh the catalog"), catalogDate ? t("Built {0}", day(catalogDate)) : "", t("Loads the newest catalogs and checks the apps on this TV again."), refreshAll);

    head(t("Help"));
    add(t("Show the tour again"), "", t("A short walk through the app."), function () { onboarding(3); });
    add(t("Safety notes"), "", t("Read again what to keep in mind before installing community apps."), function () { onboarding(1, true); });
    add(t("About"), tn(apps.length, "{0} app", "{0} apps"), t("Catalog from github.com/tolgakurtuluss/awesome-webos. Download counts are GitHub's totals for each app's .ipk files."), function () { showQr(REPO, NAME + " " + t("on GitHub")); });

    head(t("Feedback"));
    var fl = el("div", "line"), fb = el("button", "set glass f feedback"), q = qrImage(ISSUES, 5);
    if (q) fb.appendChild(q);
    var ft = el("div", "ftext");
    ft.appendChild(el("strong", "", t("Found a problem or have an idea?")));
    ft.appendChild(el("p", "", t("Scan the code with your phone to open a new issue on GitHub, and tell us your TV model and webOS version.")));
    ft.appendChild(el("p", "url", "github.com/tolgakurtuluss/awesome-webos/issues"));
    fb.appendChild(ft);
    fb._act = function () { showQr(ISSUES, t("Send feedback")); };
    fl.appendChild(fb); page.appendChild(fl); addLine(lines, [fb]);
  }
  function refreshAll() { toast(t("Refreshing…"), 2000); load(true); checkHbc(); diskSpace(); }

  function sourceMenu(src) {
    var buttons = [[src.on ? t("Turn off") : t("Turn on"), "pri", function () {
      hideModal();
      src.on = !src.on; saveSources();
      if (src.on && !loaded[src.url]) loadSource(src, function (l) { toast(l ? src.name + ": " + tn(l.length, "{0} app", "{0} apps") + "." : src.name + ": " + sourceError(src), 5000); render(); });
      else { take(); }
    }]];
    if (!src.preset) buttons.push([t("Remove"), "warn", function () {
      hideModal();
      sources.splice(sources.indexOf(src), 1); delete loaded[src.url]; saveSources(); keep("store-src:" + src.url, ""); take();
      toast(t("{0} is removed.", src.name));
    }]);
    buttons.push([t("Cancel"), "", hideModal]);
    showModal(src.name, src.url + (loaded[src.url] ? "\n" + tn(loaded[src.url].length, "{0} app", "{0} apps") : ""), buttons);
  }
  function addSourceDialog() {
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", t("Add a source")));
    box.appendChild(el("p", "", t("The address of a Homebrew Channel repository, for example https://example.github.io/repo.json. Press OK on the box to type.")));
    var input = el("input");
    input.id = "src-url"; input.type = "url"; input.value = "https://"; input.className = "f";
    input._act = function () { input.focus(); };
    box.appendChild(input);
    openModal(box, [[t("Add"), "pri", function () {
      var url = input.value.trim();
      input.blur();
      if (!/^https?:\/\/[^\s\/]+\.[^\s]+$/.test(url)) { toast(t("That isn't a web address.")); return; }
      if (first(sources, function (x) { return x.url === url; })) { toast(t("That source is already in the list.")); return; }
      var src = { url: url, name: hostOf(url), on: true };
      toast(t("Checking {0}…", src.name), 3000);
      loadSource(src, function (l) {
        if (!l) { toast(src.name + ": " + sourceError(src), 6000); return; }
        sources.push(src); saveSources(); hideModal(); take();
        toast(tn(l.length, "{1} is added with {0} app.", "{1} is added with {0} apps.").split("{1}").join(src.name), 5000);
      });
    }], [t("Cancel"), "", hideModal]]);
    modalCtx.lines.unshift({ items: [input], track: null, x: 0, opts: {} });
    input._line = modalCtx.lines[0]; input._i = 0;
    focusAt(0, 0, true);
  }
  function languageDialog() {
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", t("Language")));
    var rows = [], row = [];
    each(I18N.langs, function (l) {
      row.push([l[1], l[0] === lang ? "pri" : "", function () { pickLang(l[0]); save(); hideModal(); render(); }]);
      if (row.length === 3) { rows.push(row); row = []; }
    });
    if (row.length) rows.push(row);
    openModalRows(box, rows, "langs");
    each(rows, function (r, li) { each(r, function (b, ii) { if (b[1] === "pri") focusAt(li, ii, true); }); });
  }

  /* ---------- Hover card ---------- */
  var popTimer = null;
  function onFocus(n) {
    hidePop();
    var a = n._app;
    if (a && !LITE) art(a);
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
    if (s === "installed") c.appendChild(el("span", "chip c-inst", t("Installed {0}", "v" + installed[a.id])));
    if (s === "update") c.appendChild(el("span", "chip c-upd", "v" + installed[a.id] + " \u2192 v" + a.manifest.version));
    p.appendChild(c);
    p.hidden = false;
    var w = 36 * R, left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 2 * R), window.innerWidth - w - 2 * R);
    var below = r.bottom + 1.2 * R, ph = p.offsetHeight;
    var top = below + ph < window.innerHeight - 5 * R ? below : r.top - ph - 1.2 * R;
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
    if (s === "busy") return jobText(jobs[a.id].text) + (jobs[a.id].progress ? " " + Math.round(jobs[a.id].progress) + "%" : "");
    if (s === "update") return t("Update to {0}", "v" + a.manifest.version);
    if (s === "installed") return t("Open");
    return t("Install");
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
    if (!LITE) $("d-art").style.backgroundImage = "url('" + (a.iconUri || "icon130.png").replace(/'/g, "%27") + "')";
    var c = new Ctx(inner, inner);
    var lines = c.lines;

    var head = el("div", "line dh"), big = el("img", "big"); icon(big, a);
    head.appendChild(big);
    var tx = el("div", "txt");
    tx.appendChild(el("div", "kick", catOf(a.category).name + (a.variant ? "  \u00b7  " + a.variant : "")));
    tx.appendChild(el("h1", "", a.title));
    tx.appendChild(el("div", "by", (a.repo ? t("by {0}", a.repo.split("/")[0]) + "  \u00b7  " + a.repo : a.id) + (a.home !== CATALOG ? "  \u00b7  " + t("from {0}", a.src[0]) : "")));
    actRow = el("div", "acts");
    tx.appendChild(actRow);
    tx.appendChild(el("div", "note"));
    head.appendChild(tx);
    inner.appendChild(head);
    var actItems = [];
    detailCtx = null;
    paintActions(actItems);
    addLine(lines, actItems);

    var st = el("div", "line"), box = el("div", "stats glass");
    var stat = function (v, k) { var d = el("div"); d.appendChild(el("b", "", v)); d.appendChild(el("span", "", k)); box.appendChild(d); };
    stat(a.downloads !== null ? count(a.downloads) : "\u2013", t("Downloads"));
    stat(a.stars !== null ? count(a.stars) : "\u2013", t("GitHub stars"));
    stat(installed[a.id] && installed[a.id] !== m.version ? installed[a.id] + " \u2192 " + m.version : (m.version || "\u2013"), installed[a.id] ? t("Installed \u2192 latest") : t("Version"));
    stat(m.ipkSize ? mb(m.ipkSize) : "\u2013", t("Size"));
    stat(a.changed ? ago(a.changed) : "\u2013", t("Updated"));
    var rc = rootChip(a);
    stat(rc ? (m.rootRequired === true ? t("Required") : m.rootRequired === false ? t("Not needed") : t("Optional")) : t("Unknown"), t("Root"));
    st.appendChild(box);
    inner.appendChild(st);

    /* The strip opens with a QR code for the project's GitHub page, then the README's pictures.
       A picture that turns out to be a badge, a button or an icon (small or very wide) is
       dropped when it loads. */
    var projectUrl = a.repo ? "https://github.com/" + a.repo : (m.sourceUrl || "");
    var shotList = x.screenshots || [];
    if (projectUrl || shotList.length) {
      var sh = el("div", "line"), secH = el("h2", "sec-h", shotList.length ? t("Screenshots") : t("Project"));
      sh.appendChild(secH);
      var wrap = el("div", "track-wrap"), track = el("div", "track"), shots = [];
      track.style.position = "relative";
      wrap.style.paddingTop = ".8rem";
      if (projectUrl) {
        var qc = el("button", "shot qrshot f"), qi = qrImage(projectUrl, 5), qt = el("div", "qrt");
        if (qi) qc.appendChild(qi);
        qt.appendChild(el("b", "", t("Scan to open the project")));
        qt.appendChild(el("span", "", projectUrl.replace(/^https:\/\//, "")));
        qc.appendChild(qt);
        qc._act = function () { showQr(projectUrl, t("{0} on GitHub", a.title), t("Scan with your phone to open the project page. The developer can be reached there.")); };
        track.appendChild(qc);
        shots.push(qc);
      }
      each(shotList, function (u) {
        var s = el("button", "shot f"), img = el("img");
        var drop = function () {
          if (!s.parentNode) return;
          s.parentNode.removeChild(s);
          var line = s._line;
          if (!line) return;
          var k = line.items.indexOf(s);
          if (k < 0) return;
          line.items.splice(k, 1);
          each(line.items, function (n, j) { n._i = j; });
          var dc = detailCtx, li = dc ? dc.lines.indexOf(line) : -1;
          if (!line.items.length && dc && li >= 0) {
            dc.lines.splice(li, 1);
            if (sh.parentNode) sh.parentNode.removeChild(sh);
            if (dc.li >= li && dc.li > 0) dc.li--;
          } else if (!track.querySelector("img")) secH.textContent = t("Project");
          if (dc && ctx === dc && dc.lines.length) focusAt(Math.min(dc.li, dc.lines.length - 1), Math.min(dc.ii, dc.lines[Math.min(dc.li, dc.lines.length - 1)].items.length - 1), true);
        };
        img.addEventListener("load", function () {
          var w = img.naturalWidth, h = img.naturalHeight;
          if (!(w >= 400 && h >= 220 && w / h <= 3.2 && h / w <= 2.5)) drop();
        });
        img.addEventListener("error", drop);
        img.setAttribute("data-src", u);
        s.appendChild(img);
        s._url = u;
        s._act = function () {
          var list = [];
          each(track.childNodes, function (n) { if (n._url) list.push(n._url); });
          viewer(list, Math.max(0, list.indexOf(u)));
        };
        track.appendChild(s);
        shots.push(s);
      });
      wrap.appendChild(track); sh.appendChild(wrap); inner.appendChild(sh);
      addLine(lines, shots, track);
    }
    if (x.notes) {
      var nl = el("div", "line"), nb = el("button", "f section");
      nb.appendChild(el("h2", "sec-h", t("What's new") + (x.tag ? " \u00b7 " + x.tag : "") + (x.released ? "  \u00b7  " + day(x.released) : "")));
      nb.appendChild(el("div", "notes glass", x.notes));
      nl.appendChild(nb); inner.appendChild(nl); addLine(lines, [nb]);
    }
    var al = el("div", "line"), ab = el("button", "f section");
    ab.appendChild(el("h2", "sec-h", t("About")));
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
    ib.appendChild(el("h2", "sec-h", t("Information")));
    var row = function (k, v) { if (!v) return; var d = el("div"); d.appendChild(el("b", "", k)); d.appendChild(document.createTextNode(v)); info.appendChild(d); };
    row(t("App ID"), a.id);
    row(t("Version"), m.version);
    row(t("Installed"), installed[a.id] ? "v" + installed[a.id] : installedKnown ? t("No") : "");
    row(t("Package size"), m.ipkSize ? mb(m.ipkSize) : "");
    row(t("Released"), x.released ? day(x.released) : "");
    row(t("In catalog since"), a.added ? day(a.added) : "");
    row(t("Licence"), x.license && x.license !== "NOASSERTION" ? x.license : x.license ? t("See the project") : "");
    row(t("Last code change"), x.pushed ? day(x.pushed) : "");
    row(t("Project"), a.repo ? "github.com/" + a.repo : m.sourceUrl);
    row(a.src.length > 1 ? t("Sources") : t("Source"), a.src.join(", "));
    ib.appendChild(info);
    il.appendChild(ib); inner.appendChild(il); addLine(lines, [ib]);

    $("detail").hidden = false;
    detailCtx = c;
    ctx = c;
    inTabs = false;
    focusAt(0, 0, true);
    loadIcons(inner, 200);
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
    if (s === "update") list.push(button(t("Open"), "", function () { openInstalled(a); }));
    if (s === "installed" || s === "update") list.push(button(t("Remove"), "warn", function () { uninstall(a); }));
    if (a.repo || (a.manifest && a.manifest.sourceUrl)) list.push(button(t("Project page"), "", function () { showQr(a.repo ? "https://github.com/" + a.repo : a.manifest.sourceUrl, t("{0} on GitHub", a.title), t("Scan with your phone to open the project page. The developer can be reached there.")); }));
    each(list, function (b, i) { b._line = line; b._i = i; actRow.appendChild(b); });
    var note = actRow.parentNode.querySelector(".note"), m = a.manifest || {};
    note.textContent = m.rootRequired === true && hbc.present && hbc.root === false ? t("This app needs a rooted TV, and this TV isn't rooted.") :
      m.rootRequired === true ? t("This app needs a rooted TV.") : "";
    if (line && ctx === detailCtx && detailCtx.li === 0) {
      line.items = list;
      focusAt(0, Math.min(focused, list.length - 1), true);
    }
  }
  function closeDetail() {
    $("detail").hidden = true;
    clear($("d-inner"));
    detailApp = null;
    detailCtx = null;
    actRow = null;
    ctx = beforeDetail ? beforeDetail.ctx : ctx;
    inTabs = beforeDetail ? beforeDetail.inTabs : false;
    if (view.page === "library") render();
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
  function openModal(box, buttons) { openModalRows(box, [buttons]); }
  function openModalRows(box, rows, cls) {
    var lines = [];
    each(rows, function (r) {
      var row = el("div", cls || ""), items = [];
      each(r, function (b) { var n = button(b[0], b[1], b[2]); items.push(n); row.appendChild(n); });
      box.appendChild(row);
      lines.push(items);
    });
    $("modal").hidden = false;
    if (!modalCtx) beforeModal = { ctx: ctx, inTabs: inTabs };
    var old = current();
    if (old) old.className = old.className.replace(/ ?\bfocus\b/g, "");
    modalCtx = new Ctx(box, null);
    each(lines, function (items) { addLine(modalCtx.lines, items); });
    ctx = modalCtx;
    inTabs = false;
    focusAt(0, 0, true);
  }
  function hideModal() {
    if (!modalCtx) return;
    var n0 = current();
    if (n0) n0.className = n0.className.replace(/ ?\bfocus\b/g, "");
    $("modal").hidden = true;
    $("modal-box").className = $("modal-box").className.replace(/ ?\bqr-big\b/g, "");
    modalCtx = null;
    ctx = beforeModal.ctx;
    inTabs = beforeModal.inTabs;
    var n = current();
    if (n && !/\bfocus\b/.test(n.className)) n.className += " focus";
    markTab();
  }
  function qrImage(url, size) {
    try {
      var code = qrcode(0, "M");
      code.addData(url);
      code.make();
      var img = el("img", "qr");
      img.src = code.createDataURL(size || 8, 2);
      return img;
    } catch (e) { return null; }
  }
  /* A QR code can be shown larger on demand (#104): on a 720p panel the normal size can be too
     small for a phone with a poor camera. The choice stays for the rest of the session. */
  var qrBig = false;
  function qrSizeApply() {
    var box = $("modal-box"), b = box.querySelector(".qr-size");
    box.className = box.className.replace(/ ?\bqr-big\b/g, "") + (qrBig ? " qr-big" : "");
    if (b) b.textContent = qrBig ? t("Smaller code") : t("Larger code");
  }
  function qrSizeButton() { return [qrBig ? t("Smaller code") : t("Larger code"), "qr-size", function () { qrBig = !qrBig; qrSizeApply(); }]; }
  function showQr(url, title, text) {
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", title));
    var q = el("div", "qrbox"), img = qrImage(url, 8);
    if (img) q.appendChild(img);
    q.appendChild(el("p", "", (text || t("Scan with your phone to open this page.")) + "\n\n" + url));
    box.appendChild(q);
    var gap = el("div", ""); gap.style.height = "2rem"; box.appendChild(gap);
    openModal(box, [[t("Close"), "pri", hideModal], qrSizeButton(), [t("Open in the TV's browser"), "", function () {
      launch("com.webos.app.browser", { target: url }, function (r) { if (failed(r)) toast(t("The TV's browser could not be opened.")); });
      hideModal();
    }]]);
    qrSizeApply();
  }
  /* ---------- Install from phone ----------
     The phone button next to the gear starts a small page on the home network (in this app's
     own service) while its window is open. A phone scans the QR code, picks an .ipk and sends it;
     the TV shows what it is and installs it only after Install is pressed here. The install goes
     the same way as any catalog app's (Homebrew Channel, or the app's own service): the file is
     fetched back from 127.0.0.1 and its SHA-256 checked. */
  var phone = { bridge: null, state: null, asked: "", busy: false, open: false, drawn: "" };
  function phoneCall(method, params, cb) { luna(SVC + method, params || {}, cb || function () {}); }
  function openPhone() {
    if (typeof PalmServiceBridge === "undefined") { toast(t("Install from phone works on the TV only.")); return; }
    phone.open = true;
    phone.asked = "";
    phoneWindow(null);
    if (phone.bridge) { phoneWindow(phone.state); return; }
    var b = new PalmServiceBridge();
    phone.bridge = b;
    bridges.push(b);
    b.onservicecallback = function (msg) {
      var r = parse(msg) || {};
      if (failed(r)) {
        phoneEnd();
        showModal(t("Install from phone"), t("The page for your phone could not start: {0}", r.errorText || t("the app's service did not answer.")), [[t("OK"), "pri", hideModal]]);
        return;
      }
      if (r.phone) { phone.state = r.phone; phoneUpdate(); }
    };
    b.call(SVC + "phone", JSON.stringify({ subscribe: true }));
  }
  /* Ends the session: the page goes off and a received file that wasn't installed is deleted. */
  function phoneEnd() {
    var b = phone.bridge;
    phone.bridge = null; phone.state = null; phone.open = false; phone.asked = "";
    if (b) {
      try { b.cancel(); } catch (e) { /* older bridges have no cancel */ }
      var i = bridges.indexOf(b);
      if (i >= 0) bridges.splice(i, 1);
    }
  }
  function phoneClose() {
    phone.open = false;
    hideModal();
    if (!phone.busy) { phoneCall("phoneStatus", { status: "discard" }); phoneEnd(); }
  }
  function phoneAddress(st) {
    var ip = st && st.ips && st.ips[0];
    return ip ? "http://" + ip + ":" + st.port : "";
  }
  function phoneWindow(st) {
    if (!phone.open) return;
    var box = $("modal-box");
    clear(box);
    box.appendChild(el("h3", "", t("Install from phone")));
    var q = el("div", "qrbox phonebox"), addr = phoneAddress(st);
    if (addr) { var img = qrImage(addr + "/?k=" + st.key, 7); if (img) q.appendChild(img); }
    var tx = el("div", "phone-tx");
    if (!st) tx.appendChild(el("p", "", t("Starting the page for your phone…")));
    else if (!addr) tx.appendChild(el("p", "", t("The TV isn't connected to a network, so a phone can't reach it.")));
    else {
      tx.appendChild(el("p", "", t("Scan the code with a phone on the same network, pick an .ipk file and send it. The TV asks here before it installs anything.")));
      tx.appendChild(el("p", "phone-addr", t("Or open {0} and type the PIN {1}.", addr, st.pin)));
    }
    phone.drawn = st ? phoneAddress(st) + st.pin : "";
    var line = el("p", "phone-st", phoneLine(st));
    line.id = "phone-st";
    tx.appendChild(line);
    q.appendChild(tx);
    box.appendChild(q);
    var gap = el("div", ""); gap.style.height = "2rem"; box.appendChild(gap);
    openModal(box, addr ? [[t("Close"), "pri", phoneClose], qrSizeButton()] : [[t("Close"), "pri", phoneClose]]);
    qrSizeApply();
  }
  function phoneLine(st) {
    if (!st) return "";
    if (st.receiving && st.receiving.total) return t("Receiving {0}: {1}%", st.receiving.name, Math.round(st.receiving.loaded * 100 / st.receiving.total));
    if (phone.busy) return t("Installing…");
    return t("Waiting for a file. Only install apps you trust: homebrew apps aren't checked by LG.");
  }
  function phoneUpdate() {
    var st = phone.state;
    if (!st) return;
    var f = st.file;
    if (f && st.status === "received" && phone.asked !== f.token && !phone.busy) { phone.asked = f.token; phoneConfirm(f); return; }
    if (!phone.open) return;
    var line = $("phone-st");
    /* Redraw when the address changed (first answer) or the window isn't showing; otherwise only the status line. */
    if (line && !$("modal").hidden && phone.drawn === phoneAddress(st) + st.pin) line.textContent = phoneLine(st);
    else phoneWindow(st);
  }
  function phoneConfirm(f) {
    var known = byId[f.id], name = known ? known.title : f.id;
    var have = installed[f.id];
    var text = t("Your phone sent {0} ({1}).", f.name, mb(f.size)) + "\n" +
      t("Package {0}, version {1}.", f.id, f.version || "?") + "\n" +
      (have ? t("It replaces version {0} on this TV.", have) + "\n" : "") +
      t("Homebrew apps aren't checked by LG. Install only what you trust.");
    phone.open = true;
    showModal(t("Install {0}?", name), text, [
      [t("Install"), "pri", function () { phoneInstall(f, name); }],
      [t("Cancel"), "", function () { phoneCall("phoneStatus", { status: "cancelled" }); phone.asked = ""; phoneWindow(phone.state); }]
    ]);
  }
  function phoneInstall(f, name) {
    if (jobs[f.id]) { toast(t("{0} is already being installed.", name)); return; }
    phone.busy = true;
    phoneCall("phoneStatus", { status: "installing" });
    var a = { id: f.id, title: name, manifest: { ipkUrl: f.url, ipkHash: { sha256: f.sha256 }, version: f.version || "?" } };
    a.onDone = function (ok) {
      phone.busy = false;
      phoneCall("phoneStatus", { status: ok ? "installed" : "failed" });
      phoneCall("phoneStatus", { status: "discard" });
      if (!phone.open) phoneEnd(); else phoneWindow(phone.state);
    };
    install(a);
    phoneWindow(phone.state);
  }

  var shots = null, shotIndex = 0;
  function viewer(list, i) { shots = list; shotIndex = i; $("viewer").hidden = false; showShot(); }
  function showShot() { $("viewer-img").src = shots[shotIndex]; $("viewer-n").textContent = (shotIndex + 1) + " / " + shots.length + "   \u2190 \u2192"; }

  /* ---------- First run: language, safety notes, tour ----------
     Step 0 picks the language, 1 is the safety notes, 2 offers the tour, 3 to 6 are the tour,
     7 says where developers can be reached and how to support the project. */
  var obStep = -1, obOnly = false, obCtx = null, beforeOb = null, TOUR = 4;
  function onboarding(step, only) {
    hidePop();
    if (obStep < 0) {
      beforeOb = { ctx: ctx, inTabs: inTabs };
      var cur = current();
      if (cur) cur.className = cur.className.replace(/ ?\bfocus\b/g, "");
    }
    obOnly = !!only;
    obStep = step;
    $("onboard").hidden = false;
    paintOnboard();
  }
  function endOnboarding() {
    keep("store-onboarded", "1");
    $("onboard").hidden = true;
    obStep = -1;
    ctx = beforeOb ? beforeOb.ctx : ctx;
    inTabs = beforeOb ? beforeOb.inTabs : false;
    render();
    if (inTabs) markTab();
  }
  function obNext() {
    if (obOnly) { endOnboarding(); return; }
    obStep++;
    paintOnboard();
  }
  function obBack() {
    if (obOnly || obStep <= 0) { if (obOnly || keep("store-onboarded")) endOnboarding(); return; }
    obStep = obStep === 7 && obSkipped ? 2 : obStep - 1;
    obSkipped = false;
    paintOnboard();
  }
  var obSkipped = false;
  function paintOnboard() {
    var box = $("ob-box"), lines = [], s = obStep;
    clear(box);
    box.className = "glass ob-" + (s === 0 ? "welcome" : s === 1 ? "safety" : s >= 3 && s < 3 + TOUR ? "tour" : s === 7 ? "final" : "offer");
    var kick = function (txt) { box.appendChild(el("div", "ob-kick", txt)); };
    var para = function (txt, cls) { box.appendChild(el("p", cls || "", txt)); };
    var row = function (items) { var r = el("div", "ob-acts"); each(items, function (b) { r.appendChild(b); }); box.appendChild(r); addLine(lines, items); };
    if (s === 0) {
      var logo = el("img", "ob-logo"); logo.src = "icon130.png"; box.appendChild(logo);
      kick(t("Welcome"));
      box.appendChild(el("h1", "", NAME));
      para(t("More than 300 apps for your LG webOS TV, from Awesome webOS, Homebrew Channel and other community sources, in one place."));
      para(t("Choose your language"), "ob-label");
      var items = [], focusI = 0;
      each(I18N.langs, function (l, i) {
        var b = button(l[1], l[0] === lang ? "pri" : "", function () { pickLang(l[0]); save(); obNext(); });
        if (l[0] === lang) focusI = i;
        items.push(b);
      });
      var half = Math.ceil(items.length / 2);
      row(items.slice(0, half));
      row(items.slice(half));
      setOb(lines, focusI < half ? 0 : 1, focusI < half ? focusI : focusI - half);
      return;
    }
    if (s === 1) {
      kick(t("Before you start"));
      box.appendChild(el("h1", "", t("Community apps, at your own risk")));
      var ul = el("ul", "ob-list");
      each([
        t("The apps here are unofficial. LG doesn't make, check or support them, and neither do we: this store only lists what developers publish on GitHub."),
        t("Some apps need Developer Mode or a rooted TV. Root gives an app full control of the TV and can affect its security, stability and warranty."),
        t("Install only apps you trust, keep them up to date and remove what you no longer use."),
        t("You install and use every app at your own risk.")
      ], function (x, i) { ul.appendChild(el("li", i === 3 ? "strong" : "", x)); });
      box.appendChild(ul);
      row([button(t("I understand"), "pri", obNext)]);
      setOb(lines, 0, 0);
      return;
    }
    if (s === 2) {
      kick(t("You're all set"));
      box.appendChild(el("h1", "", t("Take a quick tour?")));
      para(t("Four short screens show where everything is. You can skip it and find it later in Settings."));
      row([button(t("Take a tour"), "pri", obNext), button(t("Skip tour"), "", function () { obSkipped = true; obStep = 7; paintOnboard(); })]);
      setOb(lines, 0, 0);
      return;
    }
    if (s >= 3 && s < 3 + TOUR) {
      var slides = [
        ["discover", t("Discover"), t("New and updated apps, the most downloaded ones and every category, on shelves you move through with the arrow keys.")],
        ["apps", t("Apps"), t("Every app in one place. The magnifier searches, and the bar beside it sorts and filters by root and source. Press OK on an app for its details.")],
        ["library", t("Library"), t("The apps on this TV. The number on Library shows waiting updates; update them one by one or all at once, right there.")],
        ["keys", t("Settings and the colour keys"), t("The gear at the top right opens Settings, and the phone button next to it installs an .ipk sent from your phone. The colour keys jump straight to Discover (red), Apps (green), Library (yellow) and Settings (blue).")]
      ];
      var sl = slides[s - 3];
      kick(t("Tour {0} of {1}", s - 2, TOUR));
      var pic = el("div", "ob-pic pic-" + sl[0]);
      if (sl[0] === "keys") each(["red", "green", "yellow", "blue"], function (c) { pic.appendChild(el("i", "k " + c)); });
      box.appendChild(pic);
      box.appendChild(el("h1", "", sl[1]));
      para(sl[2]);
      row([button(s === 2 + TOUR ? t("Finish") : t("Next"), "pri", obNext), button(t("Skip tour"), "", function () { obSkipped = true; obStep = 7; paintOnboard(); })]);
      setOb(lines, 0, 0);
      return;
    }
    kick(t("Thank you"));
    box.appendChild(el("h1", "", t("Made by the community")));
    var wrap = el("div", "ob-end"), txt = el("div", "ob-end-txt");
    txt.appendChild(el("p", "", t("Every app is made by its own developer. For questions, problems or thanks, reach them on the app's GitHub page: open an app and choose Project page.")));
    txt.appendChild(el("p", "strong", t("Want to support Awesome App Store? The most important thing you can do is donate to a charity you feel close to.")));
    txt.appendChild(el("p", "", t("If you'd still like to help us, a star for the project on GitHub is all we ask. Scan the code to open it.")));
    wrap.appendChild(txt);
    var qr = qrImage(REPO, 6);
    if (qr) { var qb = el("div", "ob-qr"); qb.appendChild(qr); qb.appendChild(el("small", "", "github.com/tolgakurtuluss/awesome-webos")); wrap.appendChild(qb); }
    box.appendChild(wrap);
    row([button(obOnly || keep("store-onboarded") ? t("Close") : t("Start exploring"), "pri", endOnboarding)]);
    setOb(lines, 0, 0);
  }
  function setOb(lines, li, ii) {
    obCtx = new Ctx($("ob-box"), null);
    obCtx.lines = lines;
    ctx = obCtx;
    inTabs = false;
    focusAt(li, ii, true);
  }

  /* ---------- Clock ---------- */
  function clock() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes();
    $("st-clock").textContent = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }
  setInterval(clock, 15000);
  clock();

  /* ---------- Settings ---------- */
  function save() { keep("store-settings", JSON.stringify(settings)); }
  function startPage() { return START_PAGES.indexOf(settings.start) >= 0 ? settings.start : "discover"; }
  function startName(p) { return { discover: t("Discover"), apps: t("Apps"), library: t("Library") }[p]; }
  function applyTheme() { document.body.className = (settings.theme === "oled" ? "oled" : "dark") + (LITE ? " lite" : "") + (pointerOn ? " pointer" : ""); }
  var pointerOn = false;
  (function () {
    var s = parse(keep("store-settings"));
    if (s) for (var k in s) if (s.hasOwnProperty(k) && settings.hasOwnProperty(k)) settings[k] = s[k];
    if (settings.sort === "updates" || !first(SORTS, function (x) { return x[0] === settings.sort; })) settings.sort = "popular";
    applyTheme();
    pickLang(settings.lang || guessLang());
    view.page = startPage();
  })();

  /* ---------- Remote control and pointer ---------- */
  function activate() {
    var n = current();
    if (n && n._act) n._act();
  }
  function back() {
    if (!$("viewer").hidden) { $("viewer").hidden = true; return; }
    if (obStep >= 0) { obBack(); return; }
    if (modalCtx) { hideModal(); return; }
    if (!$("detail").hidden) { closeDetail(); return; }
    if (document.activeElement && document.activeElement.tagName === "INPUT") { document.activeElement.blur(); return; }
    if (view.page === "apps" && view.searching && !inTabs) { closeSearch(); return; }
    if (!inTabs) { enterTabs(); markTab(); return; }
    if (view.page !== startPage()) { go(startPage()); markTab(); return; }
    if (window.PalmSystem && PalmSystem.platformBack) PalmSystem.platformBack();
  }
  /* The four colour keys go to the four places in the top bar, from anywhere but a dialog. */
  function jump(page) {
    if (modalCtx) hideModal();
    if (!$("detail").hidden) closeDetail();
    if (inTabs) leaveTabs();
    go(page);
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
    var colour = { 403: "discover", 404: "apps", 405: "library", 406: "settings" }[k];
    if (colour) { e.preventDefault(); if (obStep < 0) jump(colour); return; }
    if (k === KEY.ENTER) { e.preventDefault(); var wasTabs = inTabs; activate(); if (wasTabs && inTabs && obStep < 0) { leaveTabs(); markTab(); } return; }
    var dir = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] }[k];
    if (!dir) return;
    e.preventDefault();
    if (inTabs) {
      if (dir[1] > 0) { leaveTabs(); markTab(); return; }
      if (dir[0]) {
        var ni = ctx.ii + dir[0];
        if (ni >= 0 && ni < ctx.lines[0].items.length) {
          focusAt(0, ni, true);
          /* Moving onto a tab shows its page; the phone button only opens when it's pressed. */
          var pg = ctx.lines[0].items[ni].getAttribute("data-page");
          if (pg) go(pg);
        }
      }
      markTab();
      return;
    }
    move(dir[0], dir[1]);
  });
  function focusableOf(n) {
    while (n && n !== document.body) {
      if (n.className && typeof n.className === "string" && /(^| )f( |$)/.test(n.className) && n._line) return n;
      n = n.parentNode;
    }
    return null;
  }
  /* The Magic Remote's pointer moves the focus only while it is in use. When the pointer is
     hidden (arrow keys, or a remote without a pointer), the page slides under where it last
     was, and the browser still sends mouseover for whatever passes beneath it; that must not
     pull the focus away from where the arrow keys put it. */
  var lastMouse = null;
  function pointer(on) {
    if (pointerOn === on) return;
    pointerOn = on;
    if (on) document.body.className += " pointer";
    else document.body.className = document.body.className.replace(/ ?\bpointer\b/g, "");
  }
  document.addEventListener("keydown", function () { pointer(false); }, true);
  document.addEventListener("mousemove", function (e) {
    var at = e.screenX + "," + e.screenY;
    if (lastMouse !== null && at !== lastMouse) pointer(true);
    lastMouse = at;
  });
  document.addEventListener("cursorStateChange", function (e) {
    var v = e && e.detail && e.detail.visibility;
    if (v === false) pointer(false);
  });
  document.addEventListener("mouseover", function (e) {
    if (!pointerOn) return;
    var n = focusableOf(e.target);
    if (!n || n === current()) return;
    if (/\btab\b/.test(n.className)) {
      if (obStep >= 0 || modalCtx || !$("detail").hidden) return;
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
    if (/\btab\b/.test(n.className) && (obStep >= 0 || modalCtx)) return;
    if (/\btab\b/.test(n.className) && !$("detail").hidden) closeDetail();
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
    if (p && p.page && obStep < 0) jump(p.page === "updates" ? "library" : p.page);
    readInstalled();
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && apps.length) readInstalled(); });

  /* ---------- Start ---------- */
  render();
  enterTabs();
  leaveTabs();
  markTab();
  load(false);
  loadSlogans();
  checkHbc(function () { if (hbc.present !== false) diskSpace(); });
  readTvInfo();
  if (!keep("store-onboarded")) onboarding(0);

  /* For tests on a computer. */
  window.__store = { state: function () { return { page: view.page, apps: apps.length, installed: installed, jobs: jobs, ctx: ctx, inTabs: inTabs, ob: obStep, lang: lang, searching: view.searching, lite: LITE }; },
    move: move, activate: activate, back: back, go: go, jump: jump, newer: newer, render: render, focused: function () { return current(); }, t: t };
})();
