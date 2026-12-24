/* Awesome webOS for the TV: browses the catalog and leaves installing to Homebrew Channel.
   Plain ES5 for old TV browsers (Chromium 38 on webOS 3): no fetch, no arrow functions. */
(function () {
  "use strict";

  var BASE = "https://tolgakurtuluss.github.io/awesome-webos/";
  var CATALOG = BASE + "apps.json";
  var HBC = "org.webosbrew.hbchannel";
  var FRESH_DAYS = 14;
  var CATS = [
    ["multimedia", "Multimedia", "#ff5f8f"], ["homemedia", "Home media", "#ff9646"], ["streaming", "Streaming", "#f5b400"],
    ["game", "Games", "#3ecf6e"], ["launcher", "Launchers", "#9b7bff"], ["screensaver", "Screensavers", "#3db8ff"],
    ["amblight", "Ambient light", "#e5c400"], ["utility", "Utilities", "#22c3b0"], ["system", "System", "#8a94b8"],
    ["internet", "Internet", "#4f86ff"]
  ];
  var CAT = {};
  CATS.forEach(function (c) { CAT[c[0]] = { name: c[1], color: c[2] }; });
  var ROOT_MODES = [["any", "Root: any"], ["noroot", "Works without root"], ["root", "Needs root"]];
  var SORTS = [["name", "Sort: name"], ["downloads", "Sort: most downloaded"], ["new", "Sort: newest"]];
  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 461, ESC: 27, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406 };

  var apps = [], stats = {}, state = { cat: "", root: "any", sort: "name", q: "" };
  var $ = function (id) { return document.getElementById(id); };

  /* Scale the 1920x1080 layout to the TV's real web resolution (1280x720 on many sets). */
  function scale() { document.documentElement.style.fontSize = (16 * window.innerWidth / 1920) + "px"; }
  scale();
  window.addEventListener("resize", scale);

  /* Helpers */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function get(url, cb) {
    var x = new XMLHttpRequest();
    x.open("GET", url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 600000), true);
    x.timeout = 20000;
    x.onload = function () { cb(x.status >= 200 && x.status < 300 ? x.responseText : null); };
    x.onerror = x.ontimeout = function () { cb(null); };
    x.send();
  }
  function parse(t) { try { return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function count(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function mb(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
  function slugOf(a) { var u = a.fullDescriptionUrl || "", i = u.indexOf("/apps/"); return i >= 0 ? u.slice(i + 6).split("/")[0] : a.id; }
  function catOf(slug) { return CAT[slug] || { name: slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : "Other", color: "#8a94b8" }; }
  var toastTimer;
  function toast(t, ms) {
    var n = $("toast");
    n.textContent = t;
    n.className = "show";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { n.className = ""; }, ms || 4500);
  }

  /* Luna calls. Bridges are kept until they answer, or the TV may drop them. */
  var bridges = [];
  function luna(uri, params, cb) {
    if (typeof PalmServiceBridge === "undefined") { if (cb) cb({ returnValue: false, errorText: "Not running on a TV" }); return; }
    var b = new PalmServiceBridge();
    bridges.push(b);
    b.onservicecallback = function (msg) {
      bridges.splice(bridges.indexOf(b), 1);
      if (cb) cb(parse(msg) || {});
    };
    b.call(uri, JSON.stringify(params || {}));
  }
  function launch(id, params, cb) {
    luna("luna://com.webos.applicationManager/launch", { id: id, params: params || {} }, cb);
  }
  function addCatalog() {
    launch(HBC, { launchMode: "addRepository", url: CATALOG }, function (r) {
      if (r.returnValue === false) noHbc();
    });
    toast("Homebrew Channel opens with the catalog address filled in. Choose Add repository there.", 6000);
  }
  function openHbc(hint) {
    launch(HBC, {}, function (r) { if (r.returnValue === false) noHbc(); });
    if (hint) toast(hint, 6000);
  }
  function noHbc() {
    toast("Homebrew Channel isn't installed on this TV. Rooting the TV usually installs it; see webosbrew.org.", 7000);
  }

  /* Data */
  function load() {
    var cached = parse(store("catalog"));
    if (cached && cached.apps) { take(cached, true); }
    var got = {}, left = 3;
    var done = function () {
      if (--left) return;
      if (!got.apps) {
        if (!cached) { clear($("grid")); $("grid").appendChild(el("div", "empty", "The catalog could not be loaded. Check the TV's internet connection and open the app again.")); }
        else toast("Showing the catalog saved on this TV. It could not be refreshed.");
        return;
      }
      var data = { apps: got.apps, stats: got.stats || {}, hist: got.hist || {}, time: Date.now() };
      store("catalog", JSON.stringify(data));
      take(data, false);
    };
    get(CATALOG, function (t) { var d = parse(t); got.apps = d && d.packages; done(); });
    get(BASE + "stats.json", function (t) { got.stats = parse(t); done(); });
    get(BASE + "history.json", function (t) { got.hist = parse(t); done(); });
  }
  function take(data, fromCache) {
    stats = data.stats || {};
    var dl = stats.apps || {}, hist = data.hist || {};
    var since = new Date(Date.now() - FRESH_DAYS * 864e5).toISOString().slice(0, 10);
    apps = data.apps.map(function (p) {
      var s = slugOf(p), h = hist[s];
      p.slug = s;
      if (typeof dl[s] === "number") p.downloads = dl[s];
      p.added = (h && h.added) || "";
      p.changed = (h && (h.updated || h.added)) || "";
      if (h && h.added && h.added >= since) p.fresh = "new";
      else if (h && h.updated && h.updated >= since) p.fresh = "updated";
      return p;
    });
    var total = typeof stats.total === "number" ? ", " + count(stats.total) + " downloads" : "";
    $("count").textContent = apps.length + " apps" + total + (fromCache ? " (saved)" : "");
    render(true);
  }

  /* Filtering */
  function matches(a, ignoreCat) {
    var m = a.manifest || {};
    if (!ignoreCat && state.cat === "fresh" && !a.fresh) return false;
    if (!ignoreCat && state.cat && state.cat !== "fresh" && a.category !== state.cat) return false;
    if (state.root === "root" && m.rootRequired !== true && m.rootRequired !== "optional") return false;
    if (state.root === "noroot" && m.rootRequired === true) return false;
    if (state.q) {
      var hay = (a.title + " " + (a.shortDescription || "") + " " + catOf(a.category).name).toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
    }
    return true;
  }
  function sorted(list) {
    var byName = function (a, b) { return a.title.toLowerCase() < b.title.toLowerCase() ? -1 : a.title.toLowerCase() > b.title.toLowerCase() ? 1 : 0; };
    return list.slice().sort(function (a, b) {
      if (state.sort === "downloads") return (b.downloads || 0) - (a.downloads || 0) || byName(a, b);
      if (state.sort === "new") return (b.changed > a.changed ? 1 : b.changed < a.changed ? -1 : 0) || byName(a, b);
      return byName(a, b);
    });
  }

  /* Rendering */
  function tags(a, full) {
    var m = a.manifest || {}, out = [];
    var add = function (cls, t) { out.push(el("span", "tag " + cls, t)); };
    if (a.fresh) add(a.fresh === "new" ? "t-new" : "t-upd", a.fresh === "new" ? "New" : "Updated");
    if (m.version) add("t-ver", "v" + m.version);
    if (a.variant) add("t-var", a.variant);
    if (m.ipkSize) add("t-size", mb(m.ipkSize));
    var r = { "true": ["t-root", "Root"], "false": ["t-noroot", "No root"], "optional": ["t-opt", "Root optional"] }[String(m.rootRequired)];
    if (r) add(r[0], r[1]);
    if (typeof a.downloads === "number") add("t-dl", full ? a.downloads.toLocaleString() + " downloads" : "\u2193 " + count(a.downloads));
    if (full && a.webos) add("t-os", "webOS " + a.webos);
    return out;
  }
  function renderCats() {
    var nav = $("cats"), counts = {}, total = 0, fresh = 0;
    apps.forEach(function (a) {
      if (!matches(a, true)) return;
      counts[a.category] = (counts[a.category] || 0) + 1; total++;
      if (a.fresh) fresh++;
    });
    var keep = document.activeElement && document.activeElement.getAttribute("data-cat");
    clear(nav);
    var make = function (slug, name, color, n) {
      var b = el("button", "cat" + (state.cat === slug ? " on" : ""));
      b.setAttribute("data-cat", slug);
      var dot = el("span", "dot"); dot.style.background = color;
      b.appendChild(dot); b.appendChild(el("span", "", name)); b.appendChild(el("span", "n", String(n)));
      b.onclick = function () { state.cat = slug; render(true); };
      nav.appendChild(b);
      if (keep === slug) b.focus();
    };
    make("", "All apps", "#ffc65c", total);
    if (fresh) make("fresh", "New and updated", "#9b7bff", fresh);
    CATS.forEach(function (c) { if (counts[c[0]]) make(c[0], c[1], c[2], counts[c[0]]); });
    Object.keys(counts).forEach(function (k) { if (!CAT[k]) make(k, catOf(k).name, catOf(k).color, counts[k]); });
  }
  function render(resetScroll) {
    renderCats();
    $("f-root").textContent = ROOT_MODES.filter(function (r) { return r[0] === state.root; })[0][1];
    $("f-sort").textContent = SORTS.filter(function (s) { return s[0] === state.sort; })[0][1];
    var list = sorted(apps.filter(function (a) { return matches(a, false); }));
    var had = document.activeElement && document.activeElement.getAttribute("data-slug");
    $("shown").textContent = apps.length ? list.length + (list.length === 1 ? " app" : " apps") : "";
    var grid = $("grid"), inner = el("div", "inner");
    list.forEach(function (a) {
      var b = el("button", "app");
      b.setAttribute("data-slug", a.slug);
      var ic = el("img"); ic.src = a.iconUri || "icon130.png"; ic.onerror = function () { ic.onerror = null; ic.src = "icon130.png"; };
      var tx = el("span", "tx");
      tx.appendChild(el("b", "", a.title));
      tx.appendChild(el("span", "d", a.shortDescription || ""));
      var tg = el("span", "tags"); tags(a, false).forEach(function (t) { tg.appendChild(t); });
      tx.appendChild(tg);
      b.appendChild(ic); b.appendChild(tx);
      b.onclick = function () { openApp(a); };
      inner.appendChild(b);
    });
    if (!list.length && apps.length) inner.appendChild(el("div", "empty", "No apps match these filters."));
    clear(grid);
    grid.appendChild(inner);
    if (resetScroll) grid.scrollTop = 0;
    if (had) {
      var back = inner.querySelector('[data-slug="' + had + '"]');
      if (back) { back.focus(); keepInView(back); } else focusFirst();
    }
  }

  /* Detail view */
  var current = null, lastFocus = null;
  var ALLOWED = { P: 1, STRONG: 1, B: 1, EM: 1, I: 1, CODE: 1, PRE: 1, UL: 1, OL: 1, LI: 1, H1: 1, H2: 1, H3: 1, H4: 1, BR: 1, HR: 1, BLOCKQUOTE: 1 };
  function sanitize(html) {
    var doc = new DOMParser().parseFromString(html, "text/html"), out = document.createDocumentFragment();
    var walk = function (src, dst) {
      for (var i = 0; i < src.childNodes.length; i++) {
        var n = src.childNodes[i];
        if (n.nodeType === 3) dst.appendChild(document.createTextNode(n.nodeValue));
        else if (n.nodeType === 1) {
          if (/^(SCRIPT|STYLE|IFRAME|OBJECT|FORM|INPUT|BUTTON|IMG|SVG|VIDEO|AUDIO|NOSCRIPT)$/.test(n.tagName)) continue;
          var keep = ALLOWED[n.tagName] ? document.createElement(n.tagName) : n.tagName === "A" ? el("a") : document.createDocumentFragment();
          walk(n, keep);
          dst.appendChild(keep);
        }
      }
    };
    walk(doc.body, out);
    return out;
  }
  function openApp(a) {
    current = a;
    lastFocus = document.activeElement;
    var m = a.manifest || {};
    $("d-icon").src = a.iconUri || "icon130.png";
    $("d-cat").textContent = catOf(a.category).name;
    $("d-title").textContent = a.title;
    var tg = $("d-tags"); clear(tg); tags(a, true).forEach(function (t) { tg.appendChild(t); });
    $("d-hint").textContent = m.rootRequired === true ? "This app needs a rooted TV." : "";
    $("d-source").style.display = m.sourceUrl ? "" : "none";
    var body = $("d-body"); clear(body); body.scrollTop = 0;
    body.appendChild(el("p", "", a.shortDescription || ""));
    $("detail").hidden = false;
    $("d-install").focus();
    if (a.fullDescriptionUrl) get(a.fullDescriptionUrl, function (t) {
      if (!t || current !== a) return;
      clear(body);
      body.appendChild(sanitize(t));
    });
  }
  function closeApp() {
    $("detail").hidden = true;
    current = null;
    if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus(); else focusFirst();
  }
  $("d-close").onclick = closeApp;
  $("d-install").onclick = function () {
    if (!current) return;
    openHbc("In Homebrew Channel, choose " + current.title + " and then Install. Not in its list? Add this catalog first with the blue button.");
  };
  $("d-source").onclick = function () {
    var u = current && current.manifest && current.manifest.sourceUrl;
    if (u) launch("com.webos.app.browser", { target: u }, function (r) { if (r.returnValue === false) toast("The TV's browser could not be opened. The address is " + u); });
  };
  $("add-repo").onclick = addCatalog;
  $("open-hbc").onclick = function () { openHbc(); };
  $("f-root").onclick = function () { cycle("root", ROOT_MODES); };
  $("f-sort").onclick = function () { cycle("sort", SORTS); };
  function cycle(key, list) {
    var i = 0;
    for (var j = 0; j < list.length; j++) if (list[j][0] === state[key]) i = j;
    state[key] = list[(i + 1) % list.length][0];
    store(key, state[key]);
    render(true);
  }
  $("q").addEventListener("input", function () { state.q = this.value.trim(); render(true); });

  /* Remote control: arrows move to the nearest item in that direction. */
  function visible(n) { return n.offsetWidth > 0 || n.offsetHeight > 0; }
  function focusables() {
    var scope = $("detail").hidden ? document : $("detail");
    var list = scope.querySelectorAll(".nav, .cat, .app"), out = [];
    for (var i = 0; i < list.length; i++) if (visible(list[i]) && !($("detail").hidden && $("detail").contains(list[i]))) out.push(list[i]);
    return out;
  }
  function focusFirst() { var f = $("grid").querySelector(".app") || $("add-repo"); if (f) f.focus(); }
  function keepInView(n) {
    var grid = $("grid");
    if (!grid.contains(n)) return;
    var g = grid.getBoundingClientRect(), r = n.getBoundingClientRect(), pad = 16;
    if (r.bottom > g.bottom - pad) grid.scrollTop += r.bottom - g.bottom + pad;
    else if (r.top < g.top + pad) grid.scrollTop -= g.top - r.top + pad;
  }
  function move(dx, dy) {
    var t = document.activeElement;
    var all = focusables();
    if (!t || all.indexOf(t) < 0) { focusFirst(); return; }
    var r0 = t.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2, best = null, bestD = 1e9;
    all.forEach(function (n) {
      if (n === t) return;
      var r = n.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, ddx = x - x0, ddy = y - y0;
      if (dx && (ddx * dx <= 4 || Math.abs(ddy) > Math.abs(ddx) * 1.8 + r0.height / 2)) return;
      if (dy && (ddy * dy <= 4)) return;
      var d = Math.abs(ddx) * (dy ? 2.5 : 1) + Math.abs(ddy) * (dx ? 2.5 : 1);
      if (d < bestD) { bestD = d; best = n; }
    });
    if (best) { best.focus(); keepInView(best); }
    return !!best;
  }
  document.addEventListener("mouseover", function (e) {
    var n = e.target;
    while (n && n !== document.body && !(n.classList && (n.classList.contains("app") || n.classList.contains("cat") || n.classList.contains("nav")))) n = n.parentNode;
    if (n && n !== document.body && n !== document.activeElement && n !== $("q")) n.focus();
  });
  document.addEventListener("keydown", function (e) {
    var k = e.keyCode, t = document.activeElement, inDetail = !$("detail").hidden;
    if (k === KEY.BACK || k === KEY.ESC) {
      e.preventDefault();
      if (inDetail) closeApp();
      else if (t === $("q") && state.q) { $("q").value = ""; state.q = ""; render(true); }
      else if (state.cat || state.root !== "any") { state.cat = ""; state.root = "any"; render(true); focusFirst(); }
      else if (window.PalmSystem && PalmSystem.platformBack) PalmSystem.platformBack();
      return;
    }
    if (k === KEY.RED && !inDetail) { cycle("root", ROOT_MODES); return; }
    if (k === KEY.GREEN && !inDetail) { cycle("sort", SORTS); return; }
    if (k === KEY.YELLOW && !inDetail) { $("q").focus(); return; }
    if (k === KEY.BLUE) { addCatalog(); return; }
    var dir = { 37: [-1, 0], 38: [0, -1], 39: [1, 0], 40: [0, 1] }[k];
    if (!dir) return;
    if (inDetail && dir[1]) { e.preventDefault(); $("d-body").scrollTop += dir[1] * 160; return; }
    if (t === $("q") && dir[0]) {
      var caret = t.selectionStart, len = t.value.length;
      if ((dir[0] < 0 && caret > 0) || (dir[0] > 0 && caret < len)) return;
    }
    e.preventDefault();
    move(dir[0], dir[1]);
  });

  /* Is Homebrew Channel on this TV? If the TV can't say, the banner stays as it is. */
  luna("luna://com.webos.applicationManager/getAppLoadStatus", { appId: HBC }, function (r) {
    if (r.returnValue === false || r.exist !== false) return;
    var b = $("hbc").getElementsByTagName("b")[0], s = $("hbc").getElementsByTagName("span")[0];
    b.textContent = "Homebrew Channel isn't installed on this TV";
    s.textContent = "Apps here are installed with Homebrew Channel. Rooting the TV usually installs it; see webosbrew.org. You can still browse the catalog.";
  });

  state.root = store("root") || "any";
  state.sort = store("sort") || "name";
  render(true);
  load();
  setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) $("add-repo").focus(); }, 0);
})();
