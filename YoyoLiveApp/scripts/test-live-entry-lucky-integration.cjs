const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const gifts = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');
const chat = fs.readFileSync(path.join(root, 'LiveRoomChat.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const giftMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128192000_normalize_live_gift_catalog_names.sql'), 'utf8');
const hostMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128193000_announce_live_host_entry.sql'), 'utf8');

assert.ok(gifts.includes("import LuckyFortuneScreen from './LuckyFortuneScreen';"),
  'The live gift panel must embed the actual Lucky Fortune game screen');
assert.ok(gifts.includes('accessibilityLabel="فتح لعبة المحظوظ"') && gifts.includes('🍀 لعبة المحظوظ'),
  'A dedicated, visible Lucky Fortune game action must be present in live rooms');
assert.ok(gifts.includes('<Modal visible={luckyGameVisible}') && gifts.includes('<LuckyFortuneScreen'),
  'The live-room lucky action must open the real game in a full-screen modal');
assert.match(gifts, /openButton:\s*\{[^}]*zIndex:\s*110[^}]*elevation:\s*42/,
  'The gift/inventory action must render above the live chat layer');
assert.match(gifts, /luckyGameButton:\s*\{[^}]*zIndex:\s*110[^}]*elevation:\s*42/,
  'The lucky game action must render above the live chat layer');
assert.match(chat, /wrap:\s*\{[^}]*right:\s*168[^}]*maxWidth:\s*'52%'/,
  'Live chat must leave a dedicated action rail clear on the right side');

assert.ok(room.includes('const showEntry = (entry) =>'),
  'Live entry events must be rendered through one deduplicated handler');
assert.ok(room.includes('.eq(\'viewer_id\', userId)') && room.includes('own entry recovery'),
  'A viewer must recover their own entry banner if the heartbeat beats the Realtime subscription');
assert.ok(room.includes('}, (payload) => showEntry(payload.new))'),
  'Realtime entry announcements must include the joining member, including the current device');
assert.ok(room.includes("rpc('yoyo_live_host_entry_announcement'"),
  'The broadcaster must also publish their own arrival event');

assert.ok(giftMigration.includes('موكب الحصان الذهبي') && giftMigration.includes('التاج الإمبراطوري'),
  'Confusing duplicate gift labels must be normalized');
assert.ok(giftMigration.includes("then '🪑'") && giftMigration.includes("then '🦁'"),
  'Gift emojis must match their throne and lion animations');
assert.ok(hostMigration.includes('private.yoyo_live_host_entry_announcement_impl') &&
  hostMigration.includes('grant execute on function public.yoyo_live_host_entry_announcement(text) to authenticated'),
  'Host entry publishing must use a private SECURITY DEFINER implementation behind an authenticated RPC');

console.log('YOYO LIVE lucky game, action rail, gift labels, and live-entry regression checks passed.');
