// Installs and removes apps without Homebrew Channel. The .ipk is downloaded, its SHA-256 is
// checked against the catalog's, and the file is handed to the TV's own installer
// (luna://com.webos.appInstallService/dev/install), the same way ares-install and Homebrew
// Channel on a TV without root do it. Used when Homebrew Channel is missing, the TV refuses
// calls to it (webOS 26 without root), or its install fails.
// Each install is tried in up to four ways, stopping at the first that works: through this
// service's own Luna connection and through the TV's luna-send-pub tool, first with the package
// in /media/developer/temp and then with a copy in /tmp. TVs differ in which of these the
// installer accepts from a Developer Mode app.
// Plain ES5 for Node.js 0.10 (webOS 1) and later.
'use strict';
var http = require('http');
var childProcess = require('child_process');
var https = require('https');
var fs = require('fs');
var path = require('path');
var url = require('url');
var os = require('os');
var crypto = require('crypto');

var DIRS = ['/media/developer/temp/awesome-install', '/tmp/awesome-install'];
var INSTALLER = 'luna://com.webos.appInstallService/dev/';
var LUNA_SEND = ['/usr/bin/luna-send-pub', '/bin/luna-send-pub'];
var MAX_REDIRECTS = 6;
var IDLE_MS = 30000;            // a download that sends nothing for 30 s is stopped
var INSTALL_MS = 10 * 60000;    // the TV's installer gets 10 minutes
// Certificate errors an old TV's Node.js gives for sites whose certificates it doesn't know.
// The download is retried without the certificate check, because the SHA-256 from the catalog
// already proves the file is the right one; nothing else is read from such a connection.
var OLD_CA = /UNABLE_TO_GET_ISSUER_CERT|UNABLE_TO_VERIFY_LEAF_SIGNATURE|CERT_UNTRUSTED|CERT_HAS_EXPIRED|SELF_SIGNED_CERT_IN_CHAIN|CERT_NOT_YET_VALID|certificate/i;

// opts.subscribe(uri, params, onResponse) calls a Luna method as a subscription and returns a
// function that cancels it. opts.log(text) writes to the service's log.
// opts.lunaSend is the path of luna-send-pub (found on the TV when left out; false for none).
function Installer(opts) {
  this.subscribe = opts.subscribe;
  this.log = opts.log || function () {};
  this.dirs = opts.dirs || DIRS;
  this.lunaSend = opts.lunaSend !== undefined ? opts.lunaSend : findLunaSend();
  this.busy = false;
  this.clean();
}

function findLunaSend() {
  for (var i = 0; i < LUNA_SEND.length; i++) { try { if (fs.existsSync(LUNA_SEND[i])) return LUNA_SEND[i]; } catch (e) {} }
  return false;
}

// The staging folders that can be written to, best first. The folders are readable by
// everyone, because the TV's installer runs as another user.
Installer.prototype._dirs = function () {
  var out = [];
  for (var i = 0; i < this.dirs.length; i++) {
    try {
      mkdirp(this.dirs[i]);
      try { fs.chmodSync(this.dirs[i], 493); } catch (e) {}  // 0755
      if (fs.accessSync) fs.accessSync(this.dirs[i], fs.W_OK);
      out.push(this.dirs[i]);
    } catch (e) {}
  }
  if (!out.length) out.push(os.tmpdir());
  return out;
};
Installer.prototype._dir = function () { return this._dirs()[0]; };
// Files left behind when the TV was switched off during an install.
Installer.prototype.clean = function () {
  for (var i = 0; i < this.dirs.length; i++) {
    var list = [];
    try { list = fs.readdirSync(this.dirs[i]); } catch (e) { continue; }
    for (var j = 0; j < list.length; j++) {
      if (/\.ipk(\.part)?$/.test(list[j])) { try { fs.unlinkSync(path.join(this.dirs[i], list[j])); } catch (e) {} }
    }
  }
};
function mkdirp(d) {
  try { fs.mkdirSync(d); } catch (e) {
    if (e.code === 'EEXIST') return;
    if (e.code === 'ENOENT') { mkdirp(path.dirname(d)); fs.mkdirSync(d); return; }
    throw e;
  }
}

// Downloads src to a file while hashing it. onProgress(percent) is called now and then.
// cb(err, file) gets the file only when its SHA-256 matches.
Installer.prototype.download = function (src, sha256, onProgress, cb) {
  var self = this, want = String(sha256 || '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(want)) return cb(new Error('The catalog gives no SHA-256 for this package.'));
  var target = path.join(this._dir(), crypto.randomBytes(8).toString('hex') + '.ipk');
  var part = target + '.part';
  var done = false;
  function finish(err, file) {
    if (done) return;
    done = true;
    if (err) { try { fs.unlinkSync(part); } catch (e) {} }
    cb(err, file);
  }
  function get(u, hops, insecure) {
    var o = url.parse(u);
    if (o.protocol !== 'http:' && o.protocol !== 'https:') return finish(new Error('Only http and https downloads are supported.'));
    var lib = o.protocol === 'https:' ? https : http;
    var opts = { protocol: o.protocol, hostname: o.hostname, port: o.port, path: o.path, method: 'GET',
      headers: { 'User-Agent': 'AwesomeAppStore', 'Accept': '*/*' } };
    if (o.protocol === 'https:' && insecure) { opts.rejectUnauthorized = false; opts.agent = false; }
    var req = lib.request(opts, function (res) {
      var code = res.statusCode;
      if (code >= 300 && code < 400 && res.headers.location) {
        res.resume();
        if (hops >= MAX_REDIRECTS) return finish(new Error('The download was redirected too many times.'));
        return get(url.resolve(u, res.headers.location), hops + 1, insecure);
      }
      if (code !== 200) { res.resume(); return finish(new Error('The download failed (HTTP ' + code + ').')); }
      var total = parseInt(res.headers['content-length'], 10) || 0, got = 0, last = -1;
      var hash = crypto.createHash('sha256');
      var ws = fs.createWriteStream(part);
      ws.on('error', function (e) {
        self.log('install write: ' + e.message);
        res.resume();
        finish(new Error(e.code === 'ENOSPC' ? 'The TV has no room for this file.' : 'The file could not be saved: ' + e.message));
      });
      res.on('data', function (d) {
        got += d.length;
        hash.update(d);
        if (total) {
          var p = Math.floor(got * 100 / total);
          if (p !== last && p % 2 === 0) { last = p; onProgress(p); }
        }
      });
      res.on('aborted', function () { finish(new Error('The download stopped.')); });
      res.on('error', function (e) { finish(new Error('The download stopped: ' + e.message)); });
      ws.on('finish', function () {
        if (done) return;
        if (total && got !== total) return finish(new Error('The download stopped.'));
        var got256 = hash.digest('hex');
        if (got256 !== want) return finish(new Error('The file is not the one the catalog lists (SHA-256 does not match).'));
        try { fs.renameSync(part, target); } catch (e) { return finish(new Error('The file could not be saved: ' + e.message)); }
        try { fs.chmodSync(target, 420); } catch (e) {}  // 0644: the TV's installer runs as another user
        finish(null, target);
      });
      res.pipe(ws);
    });
    req.setTimeout(IDLE_MS, function () { req.abort(); finish(new Error('The download timed out.')); });
    req.on('error', function (e) {
      var why = (e.code || '') + ' ' + (e.message || '');
      if (o.protocol === 'https:' && !insecure && OLD_CA.test(why)) {
        self.log('install: certificate not known to this TV (' + why.trim() + '), retrying; the SHA-256 check still applies');
        return get(u, hops, true);
      }
      finish(new Error('The download failed: ' + (e.message || e.code)));
    });
    req.end();
  };
  get(src, 0, false);
};

// Runs luna-send-pub -i uri params and passes each answer to onResponse. Returns a function
// that stops it. Used when this service's own Luna connection is refused or fails.
Installer.prototype._lunaSend = function (uri, params, onResponse) {
  var self = this, child, buf = '', stopped = false, answered = false;
  try {
    child = childProcess.spawn(this.lunaSend, ['-i', uri, JSON.stringify(params)]);
  } catch (e) {
    setTimeout(function () { onResponse({ returnValue: false, errorText: 'luna-send-pub could not start: ' + e.message }); }, 0);
    return function () {};
  }
  function line(l) {
    var i = l.indexOf('{');
    if (i < 0) return;
    var r = null;
    try { r = JSON.parse(l.slice(i)); } catch (e) { return; }
    answered = true;
    onResponse(r);
  }
  child.stdout.on('data', function (d) {
    buf += d.toString();
    var parts = buf.split('\n');
    buf = parts.pop();
    for (var i = 0; i < parts.length; i++) line(parts[i]);
  });
  child.stderr.on('data', function (d) { self.log('luna-send-pub: ' + String(d).slice(0, 200)); });
  child.on('error', function (e) {
    if (!stopped) onResponse({ returnValue: false, errorText: 'luna-send-pub could not start: ' + e.message });
  });
  child.on('exit', function (code) {
    if (buf) line(buf);
    if (!stopped) onResponse({ returnValue: false, errorText: answered ? 'The TV\'s installer stopped answering.' : 'luna-send-pub ended (' + code + ') without an answer.' });
  });
  return function () { stopped = true; try { child.kill(); } catch (e) {} };
};

// One call to the TV's installer through one route. isDone(r, d) says when it has finished.
// cb(err, response).
Installer.prototype._call = function (via, method, params, isDone, cb) {
  var self = this, ended = false, cancel = null, timer = null;
  function end(err, r) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    try { if (cancel) cancel(); } catch (e) {}
    cb(err, r);
  }
  timer = setTimeout(function () { end(new Error('The TV\'s installer did not finish.')); }, INSTALL_MS);
  var uri = INSTALLER + method;
  var run = via === 'luna-send-pub' ? function (u, p, f) { return self._lunaSend(u, p, f); } : this.subscribe;
  cancel = run(uri, params, function (r) {
    r = r || {};
    var d = r.details || {};
    if (ended) return;
    if (r.returnValue === false) return end(new Error(r.errorText || ('The TV\'s installer refused the package (' + r.errorCode + ').')));
    if (d.errorCode !== undefined) return end(new Error(d.errorCode + ': ' + (d.reason || method + ' failed')));
    if (/fail/i.test(String(d.state || ''))) return end(new Error(d.reason || d.state));
    if (isDone(r, d)) return end(null, r);
    self.log('installer (' + via + '): ' + JSON.stringify(r).slice(0, 200));
  });
};

// Tries each route in turn until one works. tries is a list of { via, params, before }; before
// (optional) prepares the try and returns false to skip it. cb(err, response) gets the last error.
Installer.prototype._tryAll = function (method, tries, isDone, cb) {
  var self = this, errors = [];
  (function next(i) {
    if (i >= tries.length) {
      var last = errors[errors.length - 1] || new Error('The TV\'s installer could not be reached.');
      return cb(last);
    }
    var t = tries[i];
    if (t.before && t.before() === false) return next(i + 1);
    self._call(t.via, method, t.params, isDone, function (err, r) {
      if (!err) {
        if (i > 0) self.log(method + ' worked through ' + t.via + (t.params.ipkUrl ? ' with ' + t.params.ipkUrl : ''));
        return cb(null, r);
      }
      self.log(method + ' through ' + t.via + (t.params.ipkUrl ? ' with ' + t.params.ipkUrl : '') + ' failed: ' + err.message);
      errors.push(err);
      next(i + 1);
    });
  })(0);
};

Installer.prototype._routes = function () {
  return this.lunaSend ? ['service', 'luna-send-pub'] : ['service'];
};

// Hands a file to the TV's installer. cb(err, packageId, files) where files lists every copy made.
Installer.prototype.installFile = function (file, cb) {
  var self = this, routes = this._routes(), tries = [], copies = [file];
  var dirs = this._dirs(), here = path.dirname(file);
  var places = [file];
  for (var i = 0; i < dirs.length; i++) {
    if (path.resolve(dirs[i]) !== path.resolve(here)) places.push(path.join(dirs[i], path.basename(file)));
  }
  for (var p = 0; p < places.length; p++) {
    for (var r = 0; r < routes.length; r++) {
      (function (place, via, first) {
        tries.push({
          via: via,
          params: { id: 'com.tk.awesomewebos.install', ipkUrl: place, subscribe: true },
          before: first && place !== file ? function () {
            try {
              fs.writeFileSync(place, fs.readFileSync(file));
              try { fs.chmodSync(place, 420); } catch (e) {}
              copies.push(place);
              return true;
            } catch (e) { self.log('install: could not copy the package to ' + place + ': ' + e.message); return false; }
          } : null
        });
      })(places[p], routes[r], r === 0);
    }
  }
  // A copy that could not be made means the tries that use it are skipped too.
  var made = {};
  made[file] = true;
  tries = tries.map(function (t) {
    var place = t.params.ipkUrl, own = t.before;
    t.before = function () {
      if (own) { made[place] = own() !== false; return made[place]; }
      return !!made[place];
    };
    return t;
  });
  this._tryAll('install', tries, function (r, d) { return r.statusValue === 30 || d.state === 'installed'; }, function (err, r) {
    for (var k = 1; k < copies.length; k++) { try { fs.unlinkSync(copies[k]); } catch (e) {} }
    cb(err, r && r.details && r.details.packageId || '');
  });
};

// Download, check and install. report(payload) sends progress in the same shape as Homebrew
// Channel's install: statusText, progress, and finished at the end. cb(err).
Installer.prototype.install = function (src, sha256, report, cb) {
  var self = this;
  if (this.busy) return cb(new Error('Another app is being installed. Try again when it finishes.'));
  this.busy = true;
  report({ statusText: 'Downloading…', progress: 0 });
  this.download(src, sha256, function (p) { report({ statusText: 'Downloading…', progress: p }); }, function (err, file) {
    if (err) { self.busy = false; return cb(err); }
    report({ statusText: 'Installing…', progress: 100 });
    self.installFile(file, function (err2) {
      try { fs.unlinkSync(file); } catch (e) {}
      self.busy = false;
      cb(err2);
    });
  });
};

// Removes an app with the TV's installer. cb(err).
Installer.prototype.remove = function (id, cb) {
  var routes = this._routes(), tries = [];
  for (var i = 0; i < routes.length; i++) tries.push({ via: routes[i], params: { id: id, subscribe: true } });
  this._tryAll('remove', tries, function (r, d) {
    return r.statusValue === 25 || /^(removed|uninstalled)$/.test(String(d.state || ''));
  }, function (err) { cb(err); });
};

module.exports = { Installer: Installer };
