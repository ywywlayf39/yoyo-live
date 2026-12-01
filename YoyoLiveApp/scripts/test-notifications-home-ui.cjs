const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const appPath = path.join(__dirname, '..', 'App.js');
const screenPath = path.join(__dirname, '..', 'NotificationsScreen.js');
const app = fs.readFileSync(appPath, 'utf8');
const screen = fs.readFileSync(screenPath, 'utf8');

assert.match(app, /showNotificationsScreen/);
assert.match(app, /setShowNotificationsScreen\(true\)/);
assert.match(app, /unreadNotificationCount > 0/);
assert.match(app, /table: 'user_notifications'/);
assert.match(app, /filter: 'recipient_id=eq\.' \+ session\.user\.id/);
assert.doesNotMatch(app, /visible=\{showNotificationModal\}/);

assert.match(screen, /الإشعارات 🔔/);
assert.match(screen, /notification_type/);
assert.match(screen, /gift_received/);
assert.match(screen, /new_follower/);
assert.match(screen, /new_message/);
assert.match(screen, /قراءة الكل/);
assert.match(screen, /غير المقروءة/);
assert.match(screen, /update\(\{ read_at: readAt \}\)/);
assert.match(screen, /\.order\('created_at', \{ ascending: false \}\)/);
assert.match(screen, /\.limit\(100\)/);
assert.match(screen, /\.on\('postgres_changes'/);

console.log('YOYO LIVE notification center and home UI regression tests passed.');
