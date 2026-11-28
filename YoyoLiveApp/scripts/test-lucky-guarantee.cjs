const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const screen = fs.readFileSync(path.join(root, 'LuckyFortuneScreen.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128210000_lucky_guarantee_20_and_rewards.sql'), 'utf8');

assert.ok(migration.includes("v_force_guarantee := v_paid_since_mythic >= 19"),
  'The 20th paid attempt after the last mythic prize must guarantee the grand prize');
assert.ok(migration.includes("r.rarity = 'mythic'"),
  'The guarantee must select only an active mythic reward');
assert.ok(migration.includes("paid_attempts_until_guarantee"),
  'The status RPC must expose the remaining paid attempts');
assert.ok(migration.includes("and a.paid = true"),
  'Only paid attempts may advance the guarantee counter');
assert.ok(migration.includes("update public.yoyo_lucky_rewards set weight = 30") &&
  migration.includes("('galaxy_badge'") && migration.includes("('phoenix_sticker'"),
  'The reward catalogue must include the new cosmetic items with updated weighted odds');
assert.ok(screen.includes('متبقي {fmt(status?.paid_attempts_until_guarantee ?? 20)} محاولة مدفوعة'),
  'The lucky screen must display the guarantee progress');
assert.ok(screen.includes('lastReward.guaranteed') && screen.includes('الجائزة الكبرى المضمونة'),
  'The screen must visibly announce a guaranteed grand-prize win');
assert.ok(screen.includes('const PAID_COST = 20'),
  'The displayed paid attempt cost must stay aligned with the server-side 20-coin price');

console.log('YOYO LIVE lucky guarantee and reward catalogue regression checks passed.');
