const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const liveScreen = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const adminScreen = fs.readFileSync(path.join(root, 'AdminScreen.js'), 'utf8');
const migration = fs.readFileSync(
  path.join(root, '..', 'supabase', 'migrations', '20261201130000_fix_live_reports_and_gift_points_counter.sql'),
  'utf8'
);

assert.ok(liveScreen.includes("rpc('submit_live_room_report'"), 'Live reports must use the validated server RPC');
assert.ok(!liveScreen.includes(".from('user_reports').insert("), 'The client must not insert reports directly and fail under table RLS');
assert.ok(liveScreen.includes('reportError?.message'), 'Report failures must show the real server error for diagnosis');
assert.ok(migration.includes('create or replace function public.submit_live_room_report'), 'The report RPC migration must be present');
assert.ok(migration.includes('auth.uid()') && migration.includes('live_room_id') && migration.includes('status'), 'The report RPC must validate the signed-in member and bind the report to the active live room');
assert.ok(migration.includes("grant execute on function public.submit_live_room_report(text, text) to authenticated"), 'Only authenticated users may submit live reports');
assert.ok(migration.includes("when 'إساءة أو تحرش أثناء البث' then 'harassment'") && migration.includes("when 'احتيال أو انتحال شخصية' then 'impersonation'"), 'RPC must map Arabic report choices to allowed reason values');
assert.ok(migration.includes('create or replace function private.yoyo_normalize_live_report_reason()'), 'Older app versions must have Arabic reason values normalized before database constraints run');
assert.ok(migration.includes('create trigger yoyo_normalize_live_report_reason'), 'Legacy direct report inserts must be compatible with the reason check constraint');
assert.ok(adminScreen.includes("table: 'user_reports'") && adminScreen.includes("event: 'INSERT'"), 'The admin dashboard must refresh when a new report arrives');

assert.ok(migration.includes('host_points bigint'), 'Live gift events must expose the host-earned points');
assert.ok(migration.includes('coalesce(new.host_points, 0)'), 'The gift event trigger must copy the exact host points from the gift transfer');
assert.ok(liveScreen.includes("table: 'live_gift_events'") && liveScreen.includes("select('id,host_points')"), 'The live room must load and subscribe to the current room gift points');
assert.ok(liveScreen.includes('giftPointsCount') && liveScreen.includes('<Text style={styles.infoLabel}>نقاط الهدايا</Text>'), 'The info panel must display the accumulating gift-points counter');
console.log('YOYO LIVE live reports and gift-points regression checks passed.');
