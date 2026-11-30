const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const appPath = path.join(__dirname, '..', 'App.js');
const app = fs.readFileSync(appPath, 'utf8');

assert.match(app, /showNotificationModal/);
assert.match(app, /setNotificationRows\(formattedRows\)/);
assert.match(app, /notification\.notification_type === 'new_follower'/);
assert.match(app, /actor \+ ' بدأ متابعتك'/);
assert.match(app, /lastRealtimeNotificationRef\.current\.key === fingerprint/);
assert.match(app, /maxHeight: '46%'/);
assert.match(app, /alignSelf: 'flex-end'.*backgroundColor: '#8655F5'/s);
assert.match(app, /fontSize: 28, lineHeight: 36/);
assert.match(app, /fontSize: 12, lineHeight: 18/);
assert.match(app, /color: '#E7DDF2'.*fontSize: 14/s);
assert.doesNotMatch(app, /Alert\.alert\('الإشعارات 🔔'/);
assert.doesNotMatch(app, /join\('\\\\n\\\\n'\)/);

console.log('YOYO LIVE notification and home UI regression tests passed.');
