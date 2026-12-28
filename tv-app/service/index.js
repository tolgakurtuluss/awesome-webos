// Awesome App Store service (com.tk.awesomewebos.service): install from phone.
// Plain ES5 for Node.js 0.10 (webOS 1) and later.
// Method names: never "info" or "quit". webos-service registers those itself and keeps its own handler.
'use strict';
var fs = require('fs');
var Service = require('webos-service');
var Phone = require('./phone').Phone;

var VERSION = '1.1.2';
var service = new Service('com.tk.awesomewebos.service');
var LOG_FILE = '/tmp/awesome-app-store.log';
function log(msg) {
  console.log('[awesome] ' + msg);
  try { fs.appendFileSync(LOG_FILE, new Date().toISOString() + ' ' + msg + '\n'); } catch (e) {}
}
try { if (fs.statSync(LOG_FILE).size > 256 * 1024) fs.writeFileSync(LOG_FILE, ''); } catch (e) {}

var subscribers = [], keepAlive = null, keepAliveBusy = false, idle = null;
var phone = new Phone({ log: log, onChange: pushAll });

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

log('service ' + VERSION + ' on node ' + process.version);
