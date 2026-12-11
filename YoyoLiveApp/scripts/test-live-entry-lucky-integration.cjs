const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const gifts = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');
const chat = fs.readFileSync(path.join(root, 'LiveRoomChat.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'App.js'), 'utf8');
const voiceLuckyMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128200000_lucky_voice_room_gifts.sql'), 'utf8');
const giftMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128192000_normalize_live_gift_catalog_names.sql'), 'utf8');
const hostMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128193000_announce_live_host_entry.sql'), 'utf8');

assert.ok(!gifts.includes("import LuckyFortuneScreen from './LuckyFortuneScreen';") && !gifts.includes('لعبة المحظوظ'),
  'Lucky gifts must not open the unrelated standalone fortune portal');
assert.ok(gifts.includes('accessibilityLabel="فتح الهدايا المحظوظة"') && gifts.includes('🍀 الهدايا المحظوظة'),
  'A dedicated live lucky-gifts action must open the lucky gift sending flow');
assert.ok(gifts.includes("supabase.rpc('send_voice_room_lucky_gift'") && gifts.includes("voiceRoomId && giftMode === 'lucky'"),
  'Lucky gifts must use the dedicated transactional RPC in voice rooms too');
assert.ok(gifts.includes("event: 'UPDATE', schema: 'public', table: 'voice_room_gift_events'") && gifts.includes('row.lucky_reward'),
  'Lucky reward results must be received live by everyone in the voice room');
assert.ok(gifts.includes('numberOfLines={2}') && gifts.includes("fontSize: 12, lineHeight: 16, minHeight: 32"),
  'Gift names must be readable on two lines in the gift catalogue');
assert.ok(!app.includes('usePreventScreenCapture') && !app.includes('preventScreenCaptureAsync'),
  'YOYO LIVE must allow device screenshots and screen captures');
assert.ok(voiceLuckyMigration.includes('send_voice_room_lucky_gift') && voiceLuckyMigration.includes('voice_room_gift_events') && voiceLuckyMigration.includes('lucky_reward jsonb'),
  'Voice-room lucky rewards must be persisted and broadcast through the voice gift event');
assert.ok(gifts.includes("supabase.rpc('send_live_lucky_gift'") && gifts.includes('فرص الجوائز قبل الإرسال'),
  'Lucky gift sends must use the secure lucky-gift RPC and show reward odds before sending');
assert.ok(gifts.includes("weight,active") && gifts.includes('luckyRewardCatalog.filter((reward) => reward.active'),
  'Lucky gift odds must be based on active weighted rewards from the database');
assert.match(gifts, /giftMode === 'lucky' \? \(\s*<>[\s\S]*?فرص الجوائز قبل الإرسال/,
  'Lucky mode safety note and weighted odds must be wrapped in valid JSX fragment markup');
assert.match(gifts, /giftActionRow:\s*\{[^}]*zIndex:\s*110[^}]*elevation:\s*42/,
  'The gift and lucky actions must render together above the live chat layer');
assert.match(gifts, /openButton:\s*\{[^}]*flex:\s*1/,
  'The gift/inventory action must share an evenly spaced action row');
assert.match(gifts, /luckyGameButton:\s*\{[^}]*flex:\s*1/,
  'The lucky gift action must share an evenly spaced action row');
assert.match(chat, /wrap:\s*\{[^}]*left:\s*12[^}]*width:\s*'66%'[^}]*maxWidth:\s*'66%'/,
  'Live chat must stay in the left-side lower overlay without covering the centered like button');
assert.ok(chat.includes('styles.quickGift') && chat.includes('onQuickGift'),
  'Live chat must expose a quick-gift action beside the comment composer');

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

console.log('YOYO LIVE lucky gifts, reward odds, action rail, gift labels, and live-entry regression checks passed.');
