// Awesome App Store service (com.tk.awesomewebos.service): install from phone, and installs
// without Homebrew Channel (see installer.js).
// Plain ES5 for Node.js 0.10 (webOS 1) and later.
// Method names: never "info" or "quit". webos-service registers those itself and keeps its own handler.
'use strict';
var fs = require('fs');
var Service = require('webos-service');
var Phone = require('./phone').Phone;
var Installer = require('./installer').Installer;

var VERSION = '1.2.1';
var service = new Service('com.tk.awesomewebos.service');
var LOG_FILE = '/tmp/awesome-app-store.log';
function log(msg) {
  console.log('[awesome] ' + msg);
  try { fs.appendFileSync(LOG_FILE, new Date().toISOString() + ' ' + msg + '\n'); } catch (e) {}
}
try { if (fs.statSync(LOG_FILE).size > 256 * 1024) fs.writeFileSync(LOG_FILE, ''); } catch (e) {}

var subscribers = [], keepAlive = null, keepAliveBusy = false, idle = null;
var phone = new Phone({ log: log, onChange: pushAll });

// A Luna subscription for the installer: returns a function that cancels it.
function lunaSubscribe(uri, params, onResponse) {
  var sub = service.subscribe(uri, params);
  sub.on('response', function (m) { onResponse((m && m.payload) || {}); });
  sub.on('cancel', function (m) {
    var p = (m && m.payload) || {};
    onResponse({ returnValue: false, errorText: p.errorText || 'The TV\'s installer stopped answering.' });
  });
  return function () { try { sub.cancel(); } catch (e) {} };
}
var installer = new Installer({ subscribe: lunaSubscribe, log: log });
// Keeps the service running while an install or removal goes on.
var work = { n: 0, activity: null };
function workStart() {
  work.n++;
  if (work.n === 1 && !work.activity) {
    try { service.activityManager.create('awesome-install', function (a) { work.activity = a; }); } catch (e) {}
  }
}
function workEnd() {
  work.n = Math.max(0, work.n - 1);
  if (!work.n && work.activity) {
    try { service.activityManager.complete(work.activity, function () {}); } catch (e) {}
    work.activity = null;
  }
}

function pushAll() {
  var payload = { returnValue: true, subscribed: true, phone: phone.state() };
  for (var i = 0; i < subscribers.length; i++) {
    try { subscribers[i].respond(payload); } catch (e) { log('push: ' + e.message); }
  }
}
// The page stays up only while the app's window is open; it goes off 10 seconds after that.
function keepAliveCheck() {
  var need = subscribers.length > 0;
  if (need && !keepAlive && !keepAliveBusy) {
    keepAliveBusy = true;
    try { service.activityManager.create('awesome-phone', function (a) { keepAlive = a; keepAliveBusy = false; }); } catch (e) { keepAliveBusy = false; }
  } else if (!need && keepAlive) {
    try { service.activityManager.complete(keepAlive, function () {}); } catch (e) {}
    keepAlive = null;
  }
  clearTimeout(idle);
  if (!need && phone.server) idle = setTimeout(function () { if (!subscribers.length) phone.stop(); }, 10000);
}
function ok(message, o) { o = o || {}; o.returnValue = true; message.respond(o); }
function fail(message, err) { message.respond({ returnValue: false, errorText: err && err.message ? err.message : String(err) }); }

service.register('status', function (message) { ok(message, { version: VERSION, node: process.version }); });

// Subscription: starts the page and streams its state. Cancelling it turns the page off.
service.register('phone', function (message) {
  if (message.isSubscription) subscribers.push(message);
  keepAliveCheck();
  phone.start(function (err, state) {
    if (err) return fail(message, err);
    ok(message, { subscribed: !!message.isSubscription, phone: state });
  });
}, function (message) {
  subscribers = subscribers.filter(function (m) { return m !== message; });
  keepAliveCheck();
});

// The app reports what happens to the received file, for the phone page; "discard" forgets it.
service.register('phoneStatus', function (message) {
  var s = String((message.payload || {}).status || '');
  if (s === 'discard' || s === 'cancelled') phone.discard();
  if (s && s !== 'discard') phone.setStatus(s);
  else pushAll();
  ok(message, { phone: phone.state() });
});

// Installs an app without Homebrew Channel: { id, ipkUrl, sha256, subscribe: true }.
// Answers like Homebrew Channel's install: statusText and progress, then finished: true.
service.register('install', function (message) {
  var p = message.payload || {};
  if (!p.ipkUrl || !p.sha256) return fail(message, new Error('ipkUrl and sha256 are needed.'));
  log('install ' + (p.id || '?') + ' from ' + p.ipkUrl);
  workStart();
  installer.install(String(p.ipkUrl), String(p.sha256), function (o) {
    if (message.isSubscription) ok(message, o);
  }, function (err) {
    workEnd();
    if (err) { log('install ' + (p.id || '?') + ' failed: ' + err.message); return fail(message, err); }
    log('install ' + (p.id || '?') + ' done');
    ok(message, { statusText: 'Installed', progress: 100, finished: true });
  });
});

// Removes an app without Homebrew Channel: { id }.
service.register('remove', function (message) {
  var id = String((message.payload || {}).id || '');
  if (!/^[\w.\-]+$/.test(id)) return fail(message, new Error('A package id is needed.'));
  log('remove ' + id);
  workStart();
  installer.remove(id, function (err) {
    workEnd();
    if (err) { log('remove ' + id + ' failed: ' + err.message); return fail(message, err); }
    ok(message, { statusText: 'Removed' });
  });
});

log('service ' + VERSION + ' on node ' + process.version);
