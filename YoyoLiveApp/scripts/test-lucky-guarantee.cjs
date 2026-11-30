const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const screen = fs.readFileSync(path.join(root, 'LuckyFortuneScreen.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128210000_lucky_guarantee_20_and_rewards.sql'), 'utf8');
const sharedMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261128213000_shared_lucky_guarantee_live_and_voice.sql'), 'utf8');
const guaranteeMigration = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261129100000_lucky_guarantee_after_20_paid_attempts.sql'), 'utf8');
const expandedRewards = fs.readFileSync(path.join(root, '..', 'supabase/migrations/20261129130000_expand_lucky_voice_prizes.sql'), 'utf8');
const liveGifts = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');

assert.ok(guaranteeMigration.includes("v_force_guarantee := v_paid_since_mythic >= 20") && guaranteeMigration.includes("greatest(0,21-v_paid_since_mythic)"),
  'The 21st paid attempt after 20 unsuccessful paid attempts must guarantee the grand prize across lucky modes');
assert.ok(migration.includes("r.rarity = 'mythic'"),
  'The guarantee must select only an active mythic reward');
assert.ok(migration.includes("paid_attempts_until_guarantee"),
  'The status RPC must expose the remaining paid attempts');
assert.ok(migration.includes("and a.paid = true"),
  'Only paid attempts may advance the guarantee counter');
assert.ok(expandedRewards.includes("'yoyo_sparkle_frame_badge'") && expandedRewards.includes("'moonlight_title'") && expandedRewards.includes("'royal_yoyo_title'") && expandedRewards.includes('never changes wallets or withdrawal points'),
  'Live and voice lucky gifts must offer multiple additional cosmetic prizes without changing cash-out balances');
assert.ok(liveGifts.includes("setSelectedCategory('all')") && liveGifts.includes('luckyRewardCard') && liveGifts.includes('luckyRewardChance'),
  'Lucky gift mode must show the full gift catalog and a visual list of multiple possible prizes');
assert.ok(migration.includes("update public.yoyo_lucky_rewards set weight = 30") &&
  migration.includes("('galaxy_badge'") && migration.includes("('phoenix_sticker'"),
  'The reward catalogue must include the new cosmetic items with updated weighted odds');
assert.ok(screen.includes('متبقي {fmt(status?.paid_attempts_until_guarantee ?? 21)} محاولة مدفوعة'),
  'The lucky screen must display the guarantee progress');
assert.ok(screen.includes('lastReward.guaranteed') && screen.includes('الجائزة الكبرى المضمونة'),
  'The screen must visibly announce a guaranteed grand-prize win');
assert.ok(guaranteeMigration.includes('private.yoyo_award_lucky_reward') && sharedMigration.includes('private.yoyo_award_lucky_reward') && sharedMigration.includes('private.send_live_lucky_gift_impl') && sharedMigration.includes('private.send_voice_room_lucky_gift_impl'),
  'Live and voice lucky gifts must use the same 20-attempt guarantee helper');
assert.ok(sharedMigration.includes('pg_advisory_xact_lock(hashtext(p_user_id::text), 99173)') && sharedMigration.includes("'guaranteed',v_force_guarantee"),
  'All lucky modes must share one serialized guarantee counter and return the guaranteed-win flag');
assert.ok(liveGifts.includes('luckyGuaranteeRemaining') && liveGifts.includes('incoming.luckyReward.guaranteed'),
  'Live and voice gift screens must display the shared guarantee and announce the grand prize');
assert.ok(liveGifts.includes('luckyEventIdsRef.current.has(String(row.id))'),
  'Lucky gift INSERT and UPDATE Realtime events must not create duplicate animations');
assert.ok(liveGifts.includes("select('display_name').eq('id', row.receiver_id)") && liveGifts.includes("incoming.recipient || 'صاحب البث'"),
  'The live gift animation must identify both the sender and the recipient for every viewer');
assert.ok(liveGifts.includes("gift?.name || 'هدية محظوظة'") && liveGifts.includes('luckyReward: row.lucky_reward'),
  'A lucky send must animate the actual gift and reveal its prize in the same live event');
assert.ok(screen.includes('العداد مشترك بين البوابة والهدايا المحظوظة'),
  'The portal must explain that live and voice lucky gifts count toward the same guarantee');
assert.ok(screen.includes('const PAID_COST = 20'),
  'The displayed paid attempt cost must stay aligned with the server-side 20-coin price');

console.log('YOYO LIVE lucky guarantee and reward catalogue regression checks passed.');

assert.ok(liveGifts.includes("paddingBottom: 38") && liveGifts.includes("maxHeight: '76%'") && liveGifts.includes("paddingBottom: 10"),
  'The compact gift sheet must reserve Android bottom space and fit the screen');
assert.ok(liveGifts.includes("writingDirection: 'ltr'") && liveGifts.includes("toLocaleString('en-US')"),
  'The wallet balance must display digits left-to-right');
assert.ok(liveGifts.includes('previewEmojiLarge') && liveGifts.includes('previewCaption') && liveGifts.includes('fontSize: 12'),
  'The gift preview must keep its emoji inside the circle and show a readable caption');
assert.ok(liveGifts.includes("gap: 9, paddingHorizontal: 2") && liveGifts.includes("maxWidth: 58"),
  'Gift quantity buttons must have comfortable spacing');
assert.ok(liveGifts.includes("luckySafetyLine") && liveGifts.includes("fontSize: 12, lineHeight: 19"),
  'The sound toggle and lucky explanation must have readable spacing and typography');
assert.ok(liveGifts.includes("paddingBottom: 38") && liveGifts.includes("marginRight: 12") && liveGifts.includes("marginBottom: 0, marginTop: 2"),
  'The gift sheet must reserve Android system space, keep the title clear of close, and keep send action above the system bar');
console.log('YOYO LIVE gift panel layout regression checks passed.');

assert.ok(liveGifts.includes("الإجمالي:") && liveGifts.includes("Number(selectedGift.coin_cost) * quantity") && liveGifts.includes("{selectedGift.emoji || \"🎁\"}"),
  'Selected gift preview and total must be derived from the same selected gift and quantity');
assert.ok(liveGifts.includes("label: 'الكل'") && liveGifts.includes("label: 'الشائع'") && liveGifts.includes("label: 'VIP'") && liveGifts.includes("label: 'الجديد'"),
  'Gift categories must have visible labels');

assert.ok(liveGifts.includes("previewCaptionButton") && liveGifts.includes("previewVisible") && liveGifts.includes("previewModalCard"),
  'Gift preview must be a clear action that opens the currently selected gift in a larger preview');
