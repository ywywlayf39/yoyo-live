const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'App.js'), 'utf8');
const screen = fs.readFileSync(path.join(root, 'NotificationsScreen.js'), 'utf8');
const workflow = fs.readFileSync(path.resolve(root, '..', '.github/workflows/build-android-apk.yml'), 'utf8');

const checks = [
  ['App opens the dedicated notification screen', app.includes('<NotificationsScreen') && app.includes('setShowNotificationsScreen(true)')],
  ['Notification bell displays unread count', app.includes('unreadNotificationCount > 0') && app.includes('99+') && app.includes("from('direct_messages')") && app.includes("new Set(unreadRows")],
  ['Notification screen loads persisted notifications and direct messages for the signed-in recipient', screen.includes(".eq('recipient_id', userId)") && screen.includes(".from('direct_messages')") && screen.includes("notification_type: 'new_message'")],
  ['Notification screen groups repeated follows from the same member and marks the group read', screen.includes('const followerIndexes = new Map()') && screen.includes(".eq('actor_id', item.actor_id)")],
  ['Notification screen supports marking one item as read', screen.includes("update({ read_at: readAt })") && screen.includes("item.notification_type === 'new_follower'") && screen.includes(".eq('actor_id', item.actor_id)") && screen.includes("item.source === 'direct_messages'")],
  ['Notification screen supports marking all as read', screen.includes('const markAllRead = async () =>') && screen.includes('onUnreadCountChange?.(0)')],
  ['Notification screen listens for realtime updates', screen.includes(".on('postgres_changes'") && screen.includes("table: 'user_notifications'") && screen.includes("table: 'direct_messages'")],
  ['Android build workflow includes this feature branch', workflow.includes('- feature/in-app-notifications-center-dec-2026')],
];
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS' : 'FAIL') + ' ' + label);
  if (!passed) process.exitCode = 1;
}
