// Test for installs without Homebrew Channel: node tv-app/tests/installer-test.js <some.ipk>
// Runs on a computer: a local web server stands in for GitHub and a fake stands in for the TV's
// installer. Checks redirects, the SHA-256 check, the call to dev/install, removal and clean-up.
'use strict';
var assert = require('assert');
var http = require('http');
var fs = require('fs');
var os = require('os');
var path = require('path');
var crypto = require('crypto');
var Installer = require('../service/installer').Installer;

var ipk = fs.readFileSync(process.argv[2]);
var sha = crypto.createHash('sha256').update(ipk).digest('hex');
var dir = path.join(os.tmpdir(), 'awesome-install-test-' + process.pid);
var calls = [], installerAnswer = 'ok';

// What the TV's installer answers. It also checks that the file it gets is the whole package.
function fakeSubscribe(uri, params, onResponse) {
  calls.push({ uri: uri, params: params });
  setTimeout(function () {
    if (/\/install$/.test(uri)) {
      var body = fs.readFileSync(params.ipkUrl);
      assert.ok(body.equals ? body.equals(ipk) : body.toString('hex') === ipk.toString('hex'), 'the installer gets the downloaded file');
      onResponse({ returnValue: true, subscribed: true });
      onResponse({ returnValue: true, statusValue: 20, details: { state: 'installing' } });
      if (installerAnswer === 'fail') onResponse({ returnValue: true, details: { errorCode: -5, reason: 'ipk verified failed' } });
      else onResponse({ returnValue: true, statusValue: 30, details: { state: 'installed', packageId: 'com.example.app' } });
    } else if (/\/remove$/.test(uri)) {
      if (params.id === 'com.missing') onResponse({ returnValue: false, errorCode: -1, errorText: 'not installed' });
      else onResponse({ returnValue: true, statusValue: 25, details: { state: 'removed', reason: 'ok' } });
    }
  }, 5);
  return function () {};
}

var server = http.createServer(function (req, res) {
  if (req.url === '/redirect') { res.writeHead(302, { Location: '/files/app.ipk' }); return res.end(); }
  if (req.url === '/files/app.ipk') { res.writeHead(200, { 'Content-Length': ipk.length }); return res.end(ipk); }
  res.writeHead(404); res.end('no');
});

server.listen(0, '127.0.0.1', function () {
  var base = 'http://127.0.0.1:' + server.address().port;
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'left-over.ipk.part'), 'x');
  var inst = new Installer({ subscribe: fakeSubscribe, dirs: [dir] });
  assert.ok(!fs.existsSync(path.join(dir, 'left-over.ipk.part')), 'old files are cleaned up at start');
  var steps = [];
  inst.install(base + '/redirect', sha, function (o) { steps.push(o.statusText); }, function (err) {
    assert.ifError(err);
    assert.strictEqual(steps[0], 'Downloading\u2026');
    assert.strictEqual(steps[steps.length - 1], 'Installing\u2026');
    assert.strictEqual(calls[0].uri, 'luna://com.webos.appInstallService/dev/install');
    assert.deepEqual(fs.readdirSync(dir), [], 'the package is deleted after the install');
    inst.install(base + '/files/app.ipk', sha.replace(/^./, sha[0] === 'a' ? 'b' : 'a'), function () {}, function (err) {
      assert.ok(err && /SHA-256/.test(err.message), 'a wrong SHA-256 is refused: ' + (err && err.message));
      assert.strictEqual(calls.length, 1, 'a file that fails the check never reaches the installer');
      assert.deepEqual(fs.readdirSync(dir), [], 'the refused file is deleted');
      inst.install(base + '/missing.ipk', sha, function () {}, function (err) {
        assert.ok(err && /404/.test(err.message), 'HTTP errors are reported: ' + (err && err.message));
        inst.install('ftp://example.com/a.ipk', sha, function () {}, function (err) {
          assert.ok(err && /http/.test(err.message), 'only http and https');
          installerAnswer = 'fail';
          inst.install(base + '/files/app.ipk', sha, function () {}, function (err) {
            assert.ok(err && /ipk verified failed/.test(err.message), 'the installer\'s error is passed on');
            assert.deepEqual(fs.readdirSync(dir), [], 'the package is deleted after a failed install');
            inst.remove('com.example.app', function (err) {
              assert.ifError(err);
              assert.strictEqual(calls[calls.length - 1].uri, 'luna://com.webos.appInstallService/dev/remove');
              inst.remove('com.missing', function (err) {
                assert.ok(err && /not installed/.test(err.message));
                fs.rmdirSync(dir);
                fallbacks(base, function () {
                  server.close();
                  console.log('Installer test ok: download, redirect, SHA-256 check, install, remove, fallbacks');
                });
              });
            });
          });
        });
      });
    });
  });
});

// When this service's own Luna call is refused, luna-send-pub is used; when the installer can't
// read the package in the first folder, a copy in the second folder is tried.
function fallbacks(base, done) {
  var a = path.join(os.tmpdir(), 'awesome-fb-a-' + process.pid), b = path.join(os.tmpdir(), 'awesome-fb-b-' + process.pid);
  var log = path.join(os.tmpdir(), 'awesome-fb-log-' + process.pid);
  fs.writeFileSync(log, '');
  process.env.FAKE_LOG = log;
  var busCalls = [];
  function refuse(uri, params, onResponse) {
    busCalls.push(params.ipkUrl || params.id);
    setTimeout(function () { onResponse({ returnValue: false, errorCode: -1, errorText: "Denied method call \"install\" for category \"/dev\"" }); }, 5);
    return function () {};
  }
  var tool = path.join(os.tmpdir(), 'awesome-fb-tool-' + process.pid);
  fs.writeFileSync(tool, '#!/bin/sh\nexec "' + process.execPath + '" "' + path.join(__dirname, 'fake-luna-send-pub.js') + '" "$@"\n');
  fs.chmodSync(tool, 493);
  var inst = new Installer({ subscribe: refuse, dirs: [a, b], lunaSend: tool });
  inst.install(base + '/files/app.ipk', sha, function () {}, function (err) {
    assert.ifError(err);
    var lines = fs.readFileSync(log, 'utf8').trim().split('\n');
    assert.strictEqual(busCalls.length, 1, 'the service route is tried first');
    assert.strictEqual(lines.length, 1, 'luna-send-pub installs it: ' + lines);
    assert.ok(lines[0].indexOf(a) > 0, 'from the first folder');
    process.env.FAKE_FAIL_DIR = a;
    fs.writeFileSync(log, '');
    busCalls = [];
    inst.install(base + '/files/app.ipk', sha, function () {}, function (err) {
      assert.ifError(err);
      lines = fs.readFileSync(log, 'utf8').trim().split('\n');
      assert.strictEqual(busCalls.length, 2, 'the service route is tried in both folders');
      assert.strictEqual(lines.length, 2, 'luna-send-pub tries both folders: ' + lines);
      assert.ok(lines[1].indexOf(b) > 0, 'the second try uses the copy in the second folder');
      assert.deepEqual(fs.readdirSync(a), [], 'the package is deleted');
      assert.deepEqual(fs.readdirSync(b), [], 'the copy is deleted');
      process.env.FAKE_FAIL_DIR = path.join(os.tmpdir(), 'awesome-fb-');
      inst.install(base + '/files/app.ipk', sha, function () {}, function (err) {
        assert.ok(err && /IPK Extraction Failure/.test(err.message), 'the last error is passed on: ' + (err && err.message));
        delete process.env.FAKE_FAIL_DIR;
        inst.remove('com.example.app', function (err) {
          assert.ifError(err);
          fs.rmdirSync(a); fs.rmdirSync(b); fs.unlinkSync(log); fs.unlinkSync(tool);
          done();
        });
      });
    });
  });
}
