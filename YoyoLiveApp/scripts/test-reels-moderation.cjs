const fs = require('node:fs');
const assert = require('node:assert/strict');

const reels = fs.readFileSync('ReelsScreen.js', 'utf8');
const admin = fs.readFileSync('AdminScreen.js', 'utf8');

assert.match(reels, /const reportReel = \(item\)/, 'members can report a reel');
assert.match(reels, /from\('reel_reports'\)\.insert/, 'reel reports are persisted');
assert.match(reels, /🚩/, 'report action is visible in the reel feed');
assert.match(admin, /yoyo_admin_list_reel_moderation/, 'admin moderation queue is loaded');
assert.match(admin, /admin-delete-reel/, 'admin can permanently delete a reel');
assert.match(admin, /yoyo_admin_moderate_reel/, 'admin can hide and restore reels');
assert.match(admin, /yoyo_admin_set_reel_posting_suspension/, 'admin can suspend reel posting');
assert.match(admin, /مشاهدة الريل للمراجعة/, 'admin can preview the reported reel');

console.log('YOYO LIVE reels moderation regression checks passed.');