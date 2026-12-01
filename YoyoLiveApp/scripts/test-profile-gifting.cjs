const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'App.js'), 'utf8');
const panel = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');
const notifications = fs.readFileSync(path.join(root, 'NotificationsScreen.js'), 'utf8');
const migration = fs.readFileSync(path.resolve(root, '..', 'supabase/migrations/20261126140000_add_profile_gifting.sql'), 'utf8');

function check(condition, message) {
  if (!condition) throw new Error(message);
}

check(app.includes("import LiveGiftPanel from './LiveGiftPanel';"), 'App must import the gift panel');
check(app.includes('receiverId={selectedMember.id}'), 'Profile must target the selected member');
check(notifications.includes("type === 'new_follower'"), 'Notification center must display follower notifications');
check(notifications.includes("type === 'gift_received'"), 'Notification center must display received gift notifications');
check(notifications.includes('item.title') && notifications.includes('item.body'), 'Notification center must display the saved gift title and message');
check(app.includes('setShowNotificationsScreen(true)'), 'Home bell must open the dedicated notification center');
check(app.includes('profileMode'), 'Profile gift panel must use profile mode');
check(panel.includes("supabase.rpc('send_profile_gift'"), 'Profile mode must call the secure profile gift RPC');
check(panel.includes("!profileMode && !giftConnectionReady"), 'Profile gifts must not require a live-room feed');
check(panel.includes("disabled={sending || (!profileMode && !giftConnectionReady)}"), 'Profile gift send button must not wait for a live-room feed');
check(panel.includes('styles.previewStage') && !panel.includes('size={116}'), 'Gift picker must not mount a WebGL preview inside the modal');
check(migration.includes('public.send_profile_gift'), 'Migration must define the secure profile gift RPC');
check(migration.includes('public.user_notifications'), 'Gift transfer must create a recipient notification');
check(migration.includes('public.wallet_transactions'), 'Gift transfer must record wallet transactions');
check(migration.includes('v_host_points := round(v_gross_points * 0.70)'), 'Gift payout must preserve the 70/30 split');
console.log('YOYO LIVE profile gifting regression checks passed.');
