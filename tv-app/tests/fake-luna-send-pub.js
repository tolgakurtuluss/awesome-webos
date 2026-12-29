// Stands in for the TV's luna-send-pub in installer-test.js (run through a small shell wrapper):
// luna-send-pub -i <uri> <json>.
// It answers like the TV's installer and keeps running until it is stopped, as -i does.
'use strict';
var fs = require('fs');
var uri = process.argv[3], p = JSON.parse(process.argv[4] || '{}');
fs.appendFileSync(process.env.FAKE_LOG, uri + ' ' + (p.ipkUrl || p.id) + '\n');
function say(o) { process.stdout.write(JSON.stringify(o) + '\n'); }
if (/\/install$/.test(uri)) {
  if (process.env.FAKE_FAIL_DIR && p.ipkUrl.indexOf(process.env.FAKE_FAIL_DIR) === 0) {
    say({ returnValue: true, details: { errorCode: -5, reason: 'IPK Extraction Failure' } });
  } else {
    fs.readFileSync(p.ipkUrl);
    say({ returnValue: true, subscribed: true });
    say({ returnValue: true, statusValue: 30, details: { state: 'installed', packageId: 'com.example.app' } });
  }
} else {
  say({ returnValue: true, statusValue: 25, details: { state: 'removed' } });
}
setInterval(function () {}, 1000);
