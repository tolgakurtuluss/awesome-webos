// Install from phone: a small web page on the home network where a phone can send one .ipk to the TV.
// It runs only while the app's "Install from phone" window is open. The page needs the key inside the
// QR code, or the 4-digit PIN shown on the TV. A received file is checked (it must be an .ipk with a
// package name), hashed, and offered back to Homebrew Channel on 127.0.0.1 only, so it installs the
// file the same way it installs catalog apps: download, SHA-256 check, install.
// Plain ES5 for Node.js 0.10 (webOS 1) and later.
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var url = require('url');
var os = require('os');
var zlib = require('zlib');
var crypto = require('crypto');

var PORTS = [8905, 8906, 8907, 0];
var MAX_SIZE = 300 * 1024 * 1024;
var DIRS = ['/media/developer/temp/awesome-phone', '/tmp/awesome-phone'];

function Phone(opts) {
  opts = opts || {};
  this.log = opts.log || function () {};
  this.onChange = opts.onChange || function () {};
  this.dirs = opts.dirs || DIRS;
  this.server = null; this.port = 0; this.pin = ''; this.key = '';
  this._starting = null; this._gen = 0;
  this.fails = 0; this.lockedUntil = 0;
  this.file = null;      // { token, path, name, size, sha256, id, version, title }
  this.status = '';      // shown on the phone page: waiting, received, installing, installed, failed
  this.receiving = null; // { name, loaded, total }
}

Phone.prototype.state = function () {
  var f = this.file;
  return {
    on: !!this.server, port: this.port, pin: this.pin, key: this.key, ips: ips(),
    status: this.status, receiving: this.receiving,
    file: f ? { token: f.token, name: f.name, size: f.size, sha256: f.sha256, id: f.id, version: f.version, title: f.title,
      url: 'http://127.0.0.1:' + this.port + '/f/' + f.token + '.ipk' } : null
  };
};

Phone.prototype.start = function (cb) {
  var self = this;
  if (this.server) return cb(null, this.state());
  if (this._starting) { this._starting.push(cb); return; }
  var gen = ++this._gen;
  this._starting = [cb];
  function finish(err, state) {
    var pending = self._starting || [];
    self._starting = null;
    for (var i = 0; i < pending.length; i++) pending[i](err, state);
  }
  this.pin = String(1000 + crypto.randomBytes(2).readUInt16BE(0) % 9000);
  this.key = crypto.randomBytes(12).toString('hex');
  this.fails = 0; this.status = 'waiting'; this.receiving = null;
  var ports = PORTS.slice();
  (function tryPort() {
    if (gen !== self._gen) return;
    if (!ports.length) return finish(new Error('no free port'));
    var port = ports.shift(), srv = http.createServer(function (req, res) { self._handle(req, res); });
    srv.once('error', function () {
      if (gen !== self._gen) return;
      tryPort();
    });
    srv.listen(port, '0.0.0.0', function () {
      if (gen !== self._gen) { try { srv.close(); } catch (e) {} return; }
      self.server = srv; self.port = srv.address().port;
      srv.on('error', function (e) { self.log('phone: ' + e.message); });
      self.log('install from phone on port ' + self.port);
      self.onChange();
      finish(null, self.state());
    });
  })();
};

Phone.prototype.stop = function () {
  this._gen++;
  var pending = this._starting;
  this._starting = null;
  if (this.server) { try { this.server.close(); } catch (e) {} }
  this.server = null; this.port = 0; this.key = ''; this.pin = '';
  this.discard();
  this.status = ''; this.receiving = null;
  this.log('install from phone off');
  this.onChange();
  if (pending) {
    var err = new Error('stopped');
    for (var i = 0; i < pending.length; i++) pending[i](err);
  }
};

Phone.prototype.discard = function () {
  if (this.file) { try { fs.unlinkSync(this.file.path); } catch (e) {} }
  this.file = null;
  if (this.server) this.status = 'waiting';
};

Phone.prototype.setStatus = function (s) { this.status = String(s || '').slice(0, 40); this.onChange(); };

function ips() {
  var out = [], ifs = os.networkInterfaces();
  for (var n in ifs) if (ifs.hasOwnProperty(n)) ifs[n].forEach(function (a) { if (a.family === 'IPv4' && !a.internal) out.push(a.address); });
  return out;
}
function cookie(req, name) {
  var m = new RegExp('(?:^|;\\s*)' + name + '=([^;]+)').exec(req.headers.cookie || '');
  return m ? m[1] : '';
}
function send(res, code, type, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}
function json(res, code, o) { send(res, code, 'application/json; charset=utf-8', JSON.stringify(o)); }
function loopback(req) { var a = req.socket && req.socket.remoteAddress || ''; return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'; }

// The login cookie is SameSite=Lax, not Strict: a phone usually opens this page from its camera
// app or a typed address, which is a cross-site navigation, and Chrome then leaves Strict cookies
// off the redirect after the QR key and off every reload of that page, so the PIN looked refused.
Phone.prototype._handle = function (req, res) {
  var self = this, u = url.parse(req.url, true);
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');

  // Homebrew Channel fetches the received file from here; only from the TV itself.
  var fm = /^\/f\/([0-9a-f]+)\.ipk$/.exec(u.pathname);
  if (fm) {
    if (!loopback(req) || !this.file || fm[1] !== this.file.token) return send(res, 404, 'text/plain', 'Not found');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(this.file.size));
    return fs.createReadStream(this.file.path).pipe(res);
  }

  if (u.query.k && u.query.k === this.key) {
    res.setHeader('Set-Cookie', 'ak=' + this.key + '; Path=/; HttpOnly; SameSite=Lax');
    res.statusCode = 302; res.setHeader('Location', '/'); return res.end();
  }
  if (u.pathname === '/login' && req.method === 'POST') {
    var body = '';
    req.on('data', function (d) { if (body.length < 200) body += d; });
    req.on('end', function () {
      if (Date.now() < self.lockedUntil) return json(res, 429, { error: 'Too many tries. Wait a minute.' });
      var pin = (/pin=(\d+)/.exec(body) || [])[1];
      if (pin && pin === self.pin) {
        self.fails = 0;
        res.setHeader('Set-Cookie', 'ak=' + self.key + '; Path=/; HttpOnly; SameSite=Lax');
        return json(res, 200, { ok: true });
      }
      if (++self.fails >= 5) { self.fails = 0; self.lockedUntil = Date.now() + 60000; }
      json(res, 403, { error: 'Wrong PIN.' });
    });
    return;
  }
  var authed = !!this.key && cookie(req, 'ak') === this.key;
  if (u.pathname === '/' || u.pathname === '/index.html') return send(res, 200, 'text/html; charset=utf-8', authed ? PAGE : LOGIN);
  if (!authed) return json(res, 401, { error: 'Enter the PIN shown on the TV.' });
  if (u.pathname === '/state' && req.method === 'GET') {
    var f = this.file;
    return json(res, 200, { status: this.status, file: f ? { name: f.name, id: f.id, version: f.version } : null });
  }
  if (u.pathname === '/up' && req.method === 'PUT') return this._upload(req, res, String(u.query.name || 'app.ipk'));
  send(res, 404, 'text/plain', 'Not found');
};

Phone.prototype._dir = function () {
  for (var i = 0; i < this.dirs.length; i++) {
    try { mkdirp(this.dirs[i]); fs.accessSync ? fs.accessSync(this.dirs[i], fs.W_OK) : null; return this.dirs[i]; } catch (e) {}
  }
  return os.tmpdir();
};
function mkdirp(d) {
  try { fs.mkdirSync(d); } catch (e) {
    if (e.code === 'EEXIST') return;
    if (e.code === 'ENOENT') { mkdirp(path.dirname(d)); fs.mkdirSync(d); return; }
    throw e;
  }
}

Phone.prototype._upload = function (req, res, rawName) {
  var self = this;
  if (this.receiving) return json(res, 409, { error: 'The TV is already receiving a file.' });
  if (this.status === 'installing') return json(res, 409, { error: 'The TV is installing. Wait until it finishes.' });
  var total = parseInt(req.headers['content-length'], 10);
  if (!(total > 0)) return json(res, 411, { error: 'The file is empty.' });
  if (total > MAX_SIZE) return json(res, 413, { error: 'The file is larger than 300 MB.' });
  var name = path.basename(rawName).replace(/[^\w.\- ]+/g, '_').slice(0, 80) || 'app.ipk';
  if (!/\.ipk$/i.test(name)) return json(res, 415, { error: 'Only .ipk files can be installed.' });
  this.discard();
  var token = crypto.randomBytes(10).toString('hex');
  var target = path.join(this._dir(), token + '.ipk');
  var hash = crypto.createHash('sha256'), got = 0, failed = false;
  var ws = fs.createWriteStream(target);
  this.receiving = { name: name, loaded: 0, total: total };
  this.status = 'receiving';
  this.onChange();
  var lastPush = 0;
  function fail(code, msg) {
    if (failed) return; failed = true;
    self.receiving = null; self.status = 'waiting';
    try { ws.destroy ? ws.destroy() : ws.end(); } catch (e) {}
    try { fs.unlinkSync(target); } catch (e) {}
    self.onChange();
    json(res, code, { error: msg });
  }
  req.on('data', function (d) {
    got += d.length;
    if (got > total || got > MAX_SIZE) { req.pause(); return fail(413, 'The file is larger than it said.'); }
    hash.update(d);
    self.receiving.loaded = got;
    var now = Date.now();
    if (now - lastPush > 500) { lastPush = now; self.onChange(); }
  });
  req.on('aborted', function () { fail(400, 'The upload stopped.'); });
  ws.on('error', function (e) { self.log('phone write: ' + e.message); fail(507, 'The TV has no room for this file.'); });
  ws.on('finish', function () {
    if (failed) return;
    if (got !== total) return fail(400, 'The upload stopped.');
    var sha = hash.digest('hex');
    packageInfo(target, function (err, info) {
      if (failed) return;
      if (err || !info.Package) {
        self.log('phone: not an ipk: ' + (err ? err.message : 'no package name'));
        return fail(415, 'This is not an .ipk that the TV can install.');
      }
      self.receiving = null;
      self.file = { token: token, path: target, name: name, size: got, sha256: sha, id: info.Package, version: info.Version || '', title: info.title || '' };
      self.status = 'received';
      self.log('phone: received ' + name + ' (' + info.Package + ' ' + (info.Version || '') + ', ' + got + ' bytes)');
      self.onChange();
      json(res, 200, { ok: true, id: info.Package, version: info.Version || '' });
    });
  });
  req.pipe(ws);
};

// ---------- .ipk reading: an ar archive (or an old gzip tar) holding control.tar.gz ----------
function readHead(file, max, cb) {
  fs.open(file, 'r', function (err, fd) {
    if (err) return cb(err);
    var size = 0;
    try { size = fs.fstatSync(fd).size; } catch (e) {}
    var n0 = Math.min(max, size), buf = Buffer.alloc ? Buffer.alloc(n0) : new Buffer(n0);
    fs.read(fd, buf, 0, buf.length, 0, function (e2, n) {
      fs.close(fd, function () {});
      if (e2) return cb(e2);
      cb(null, buf.slice(0, n));
    });
  });
}

// Returns the members of an ar archive: [{ name, data }] for the first ones that fit in buf.
function arMembers(buf) {
  if (buf.toString('binary', 0, 8) !== '!<arch>\n') return null;
  var out = [], pos = 8;
  while (pos + 60 <= buf.length) {
    var name = buf.toString('binary', pos, pos + 16).replace(/\s+$/, '').replace(/\/$/, '');
    var size = parseInt(buf.toString('binary', pos + 48, pos + 58), 10);
    if (isNaN(size)) break;
    var start = pos + 60;
    out.push({ name: name, data: buf.slice(start, Math.min(start + size, buf.length)), complete: start + size <= buf.length });
    pos = start + size + (size % 2);
  }
  return out;
}

// Files in a plain tar: { name: Buffer }.
function tarFiles(buf) {
  var out = {}, pos = 0;
  while (pos + 512 <= buf.length) {
    var name = buf.toString('binary', pos, pos + 100).replace(/\0.*$/, '');
    if (!name) break;
    var size = parseInt(buf.toString('binary', pos + 124, pos + 136).replace(/\0.*$/, '').trim(), 8) || 0;
    var start = pos + 512;
    out[name.replace(/^\.\//, '')] = buf.slice(start, Math.min(start + size, buf.length));
    pos = start + Math.ceil(size / 512) * 512;
  }
  return out;
}

function parseControl(text) {
  var info = {};
  String(text).split(/\r?\n/).forEach(function (l) {
    var m = /^([A-Za-z-]+):\s*(.*)$/.exec(l);
    if (m) info[m[1]] = m[2].trim();
  });
  return info;
}

function packageInfo(file, cb) {
  readHead(file, 4 * 1024 * 1024, function (err, buf) {
    if (err) return cb(err);
    var members = arMembers(buf);
    if (members) {
      var ctl = null;
      members.forEach(function (m) { if (/^control\.tar(\.gz)?$/.test(m.name)) ctl = m; });
      if (!ctl || !ctl.complete) return cb(new Error('no control archive'));
      var done = function (e, tar) {
        if (e) return cb(e);
        var files = tarFiles(tar), control = files.control;
        if (!control) return cb(new Error('no control file'));
        cb(null, parseControl(control.toString('utf8')));
      };
      if (/\.gz$/.test(ctl.name)) return zlib.gunzip(ctl.data, done);
      return done(null, ctl.data);
    }
    // Old style: the whole .ipk is a gzip tar with control.tar.gz inside. Only its start is read.
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      return zlib.gunzip(buf, function (e, outer) {
        if (e && !outer) return cb(new Error('not an ipk'));
        var files = tarFiles(outer || (Buffer.alloc ? Buffer.alloc(0) : new Buffer(0))), inner = files['control.tar.gz'];
        if (!inner) return cb(new Error('no control archive'));
        zlib.gunzip(inner, function (e2, tar) {
          if (e2) return cb(e2);
          var control = tarFiles(tar).control;
          if (!control) return cb(new Error('no control file'));
          cb(null, parseControl(control.toString('utf8')));
        });
      });
    }
    cb(new Error('not an ipk'));
  });
}

var STYLE = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
  'body{margin:0;font:16px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;background:#10122a;color:#eef0ff}' +
  '.card{max-width:28rem;margin:2.5rem auto;padding:1.6rem;background:#1b1e3d;border-radius:1rem}' +
  'h1{font-size:1.35rem;margin:0 0 .6rem}h1 i{color:#8b7bff;font-style:normal}p{color:#c3c7e6;margin:.4rem 0 1rem}' +
  'input[type=tel]{font-size:1.6rem;letter-spacing:.4em;width:8rem;padding:.4rem .6rem;border-radius:.5rem;border:0}' +
  'button,label.pick{display:inline-block;font-size:1rem;padding:.7rem 1.2rem;border-radius:.6rem;border:0;background:#8b7bff;color:#fff;cursor:pointer}' +
  'input[type=file]{display:none}#msg{margin-top:1rem;color:#ffd27a;word-break:break-word}.bar{height:.5rem;background:#2b2f57;border-radius:.3rem;overflow:hidden;margin-top:.8rem}' +
  '.bar i{display:block;height:100%;width:0;background:#8b7bff}small{color:#8e93bd}</style>';

var LOGIN = '<!doctype html><html><head><meta charset="utf-8"><title>Awesome App Store</title>' + STYLE + '</head><body>' +
  '<div class="card"><h1>Awesome App Store<i>.</i></h1><p>Enter the 4-digit PIN shown on the TV.</p>' +
  '<form id="f"><input type="tel" id="pin" maxlength="4" autocomplete="off" autofocus> <button>Open</button></form><div id="msg"></div></div>' +
  '<script>document.getElementById("f").onsubmit=function(e){e.preventDefault();var x=new XMLHttpRequest();x.open("POST","/login",true);' +
  'x.onload=function(){if(x.status===200)location.replace("/");' +
  'else{try{document.getElementById("msg").textContent=JSON.parse(x.responseText).error}catch(err){}}};x.send("pin="+encodeURIComponent(document.getElementById("pin").value));};</script></body></html>';

var PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>Awesome App Store</title>' + STYLE + '</head><body>' +
  '<div class="card"><h1>Install on the TV<i>.</i></h1>' +
  '<p>Pick an <b>.ipk</b> file on this phone. The TV shows what it is and asks before it installs anything.</p>' +
  '<label class="pick">Choose .ipk<input type="file" id="file" accept=".ipk,application/octet-stream"></label>' +
  '<div class="bar"><i id="bar"></i></div><div id="msg"></div>' +
  '<p><small>Only install apps you trust. Homebrew apps are not checked by LG.</small></p></div>' +
  '<script>var $=function(i){return document.getElementById(i)};' +
  'var STATUS={waiting:"",receiving:"The TV is receiving the file.",received:"Sent. Confirm the install on the TV.",installing:"The TV is installing it.",installed:"Installed on the TV.",failed:"The TV could not install it.",cancelled:"Cancelled on the TV."};' +
  'function poll(){var x=new XMLHttpRequest();x.open("GET","/state",true);x.onload=function(){try{var s=JSON.parse(x.responseText);if(STATUS[s.status])$("msg").textContent=STATUS[s.status]+(s.file&&s.status!=="waiting"?" ("+s.file.id+" "+s.file.version+")":"")}catch(e){}};x.send()}' +
  'setInterval(poll,2000);' +
  '$("file").onchange=function(){var f=this.files[0];this.value="";if(!f)return;if(!/\\.ipk$/i.test(f.name)){$("msg").textContent="Pick a file that ends in .ipk.";return}' +
  'var x=new XMLHttpRequest();x.open("PUT","/up?name="+encodeURIComponent(f.name),true);' +
  'x.upload.onprogress=function(ev){if(ev.lengthComputable){$("bar").style.width=Math.round(ev.loaded*100/ev.total)+"%";$("msg").textContent="Sending "+f.name+": "+Math.round(ev.loaded*100/ev.total)+"%"}};' +
  'x.onload=function(){try{var r=JSON.parse(x.responseText);$("msg").textContent=r.error?r.error:"Sent. Confirm the install on the TV."}catch(e){$("msg").textContent="Sent."}};' +
  'x.onerror=function(){$("msg").textContent="The upload failed. Is the phone on the same network as the TV?"};x.send(f)};</script></body></html>';

exports.Phone = Phone;
exports.packageInfo = packageInfo;
