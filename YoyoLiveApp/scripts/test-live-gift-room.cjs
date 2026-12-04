const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const panel = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, '..', 'supabase', 'migrations', '20261121234500_broadcast_live_gifts_to_room_viewers.sql'), 'utf8');
const privacyMigration = fs.readFileSync(path.join(root, '..', 'supabase', 'migrations', '20261121235000_publish_safe_live_gift_events.sql'), 'utf8');
const presenceMigration = fs.readFileSync(path.join(root, '..', 'supabase', 'migrations', '20261124110000_fix_live_viewer_presence_and_uploads.sql'), 'utf8');

assert.ok(room.includes("rpc('yoyo_live_viewer_heartbeat'"), 'Live room must refresh authenticated viewer presence');
assert.ok(room.includes("rpc('yoyo_live_viewer_leave'"), 'Live room must remove viewer presence on exit');
assert.ok(room.includes('if (isHost)'), 'Broadcaster must be excluded from viewer presence');
assert.ok(presenceMigration.includes('last_seen_at timestamptz'), 'Viewer presence must expire by last-seen timestamp');
assert.ok(presenceMigration.includes('now() - interval \'45 seconds\''), 'Viewer presence must expire after heartbeat timeout');
assert.ok(presenceMigration.includes('public.yoyo_expire_stale_live_rooms'), 'Stale broadcaster rooms must be closed');
assert.ok(panel.includes("table: 'live_gift_events'"), 'Gift feed must use the safe public event table');
assert.ok(panel.includes("filter: 'room_name=eq.' + roomName"), 'Gift feed must be filtered to the current room');
assert.ok(panel.includes("p_room_name: roomName"), 'Gift RPC must receive the current room');
assert.ok(panel.includes("status === 'SUBSCRIBED'"), 'Gift sending must wait for Realtime subscription');
assert.ok(panel.includes('liveSoundToggle'), 'Hosts and viewers must have a live mute control');
assert.ok(panel.includes("event: 'free_gift'"), 'Free visual gifts must be broadcast to everyone in the live room');
assert.ok(panel.includes('const FREE_GIFTS = ['), 'The free gift tab must provide built-in visual effects');
assert.ok(panel.includes('coinCost: 0') && panel.includes('free: true'), 'Free gift effects must carry zero coin value');
const freeGiftSender = panel.slice(panel.indexOf('const sendFreeGift = async () => {'), panel.indexOf('const sendGift = async () => {'));
assert.ok(freeGiftSender.includes("type: 'broadcast'") && freeGiftSender.includes("event: 'free_gift'"), 'Free gifts must use realtime broadcast only');
assert.ok(!freeGiftSender.includes('supabase.rpc') && !freeGiftSender.includes("from('wallets')"), 'Free gifts must not call financial RPCs or wallet writes');
assert.ok(room.includes("rpc('yoyo_live_viewer_leave'"), 'Viewer presence must be cleaned up on room exit');
assert.ok(room.includes("roomName={roomName}"), 'Live room must pass its room identity to the gift panel');
assert.ok(migration.includes('create policy "View gifts in joined live rooms"'), 'Migration must scope viewer presence to joined rooms');
assert.ok(migration.includes('drop function if exists public.send_live_gift(uuid, uuid, integer)'), 'Old unscoped gift RPC must be removed');
assert.ok(migration.includes('public.send_live_gift(uuid, uuid, integer, text)'), 'Room-scoped gift RPC must be granted');
assert.ok(privacyMigration.includes('create table if not exists public.live_gift_events'), 'Safe gift event table must exist');
assert.ok(privacyMigration.includes('create trigger yoyo_publish_live_gift_event'), 'Gift transfers must publish sanitized event rows');
assert.ok(privacyMigration.includes('grant select on public.live_gift_events to authenticated'), 'Room viewers must be allowed to read event rows');
assert.ok(!privacyMigration.includes('coins_spent') && !privacyMigration.includes('platform_points'), 'Public event table must not expose financial amounts');

console.log('Live gift room checks passed (room scope, viewer RLS, safe event payload, and RPC binding).');
