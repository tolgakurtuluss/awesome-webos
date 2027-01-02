// Test for the install-from-phone page: node tv-app/tests/phone-test.js <some.ipk>
// Runs on a computer (no webos-service needed); checks the PIN and key, the file checks and the
// loopback download Homebrew Channel uses.
'use strict';
var assert = require('assert');
var http = require('http');
var fs = require('fs');
var os = require('os');
var path = require('path');
var crypto = require('crypto');
var Phone = require('../service/phone').Phone;

var ipk = fs.readFileSync(process.argv[2]);
var dir = path.join(os.tmpdir(), 'awesome-phone-test-' + process.pid);
var p = new Phone({ dirs: [dir], onChange: function () {} });
function req(method, pth, body, ck, cb) {
  var headers = { Cookie: ck || '' };
  if (body) headers['Content-Length'] = body.length;
  var r = http.request({ host: '127.0.0.1', port: p.port, method: method, path: pth, headers: headers }, function (res) {
    var c = []; res.on('data', function (d) { c.push(d); }); res.on('end', function () { cb(res, Buffer.concat(c)); });
  });
  if (body) r.write(body);
  r.end();
}
p.start(function (err, st) {
  assert.ifError(err);
  assert.ok(/^\d{4}$/.test(st.pin));
  req('PUT', '/up?name=a.ipk', ipk, '', function (res) {
    assert.strictEqual(res.statusCode, 401, 'upload needs the PIN or key');
    req('POST', '/login', new Buffer('pin=' + (st.pin === '1111' ? '2222' : '1111')), '', function (res) {
      assert.strictEqual(res.statusCode, 403, 'wrong PIN refused');
      req('GET', '/?k=' + st.key, null, '', function (res) {
        var ck = (res.headers['set-cookie'] || [''])[0].split(';')[0];
        assert.strictEqual(res.statusCode, 302);
        req('PUT', '/up?name=notes.txt', new Buffer('hello'), ck, function (res) {
          assert.strictEqual(res.statusCode, 415, 'only .ipk names');
          req('PUT', '/up?name=fake.ipk', new Buffer('not an ipk'), ck, function (res) {
            assert.strictEqual(res.statusCode, 415, 'contents must be an ipk');
            req('PUT', '/up?name=app.ipk', ipk, ck, function (res, b) {
              assert.strictEqual(res.statusCode, 200, String(b));
              var s = p.state();
              assert.ok(s.file.id, 'package name read');
              assert.strictEqual(s.file.sha256, crypto.createHash('sha256').update(ipk).digest('hex'));
              http.get(s.file.url, function (res) {
                var c = []; res.on('data', function (d) { c.push(d); }); res.on('end', function () {
                  assert.ok(Buffer.concat(c).equals(ipk), 'loopback download returns the same file');
                  var file = path.join(dir, s.file.token + '.ipk');
                  p.stop();
                  assert.ok(!fs.existsSync(file), 'file removed when the page stops');
                  var raceResults = [];
                  function onRace(e, st2) {
                    assert.ifError(e);
                    raceResults.push(st2);
                    if (raceResults.length < 2) return;
                    assert.strictEqual(raceResults[0].port, raceResults[1].port, 'concurrent start shares port');
                    assert.strictEqual(raceResults[0].pin, raceResults[1].pin, 'concurrent start shares pin');
                    assert.strictEqual(raceResults[0].key, raceResults[1].key, 'concurrent start shares key');
                    p.stop();
                    var p2 = new Phone({ dirs: [dir], onChange: function () {} });
                    p2.start(function (e2) {
                      assert.ok(e2, 'stop during start cancels pending start');
                      setTimeout(function () {
                        assert.strictEqual(p2.server, null, 'late listen does not leave server running');
                        assert.strictEqual(p2.port, 0, 'late listen does not set port');
                        console.log('install-from-phone test passed (' + s.file.id + ' ' + s.file.version + ')');
                        process.exit(0);
                      }, 50);
                    });
                    p2.stop();
                  }
                  p.start(onRace);
                  p.start(onRace);
                });
              });
            });
          });
        });
      });
    });
  });
});
