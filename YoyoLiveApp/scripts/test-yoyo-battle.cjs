const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname + '/..';
const panel = fs.readFileSync(path.join(root, 'LiveBattlePanel.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, '../supabase/migrations/20261122100000_create_yoyo_battles_mvp.sql'), 'utf8');
const hardening = fs.readFileSync(path.join(root, '../supabase/migrations/20261122101000_harden_yoyo_battle_state_transitions.sql'), 'utf8');
const stage = fs.readFileSync(path.join(root, 'LiveBattleStage.js'), 'utf8');
const opponentRoom = fs.readFileSync(path.join(root, 'PkOpponentRoom.js'), 'utf8');
const token = fs.readFileSync(path.join(root, '../supabase/functions/livekit-token/index.ts'), 'utf8');
const endMigration = fs.readFileSync(path.join(root, '../supabase/migrations/20261201191751_add_yoyo_battle_end_action.sql'), 'utf8');
const durationMigration = fs.readFileSync(path.join(root, '../supabase/migrations/20261202100000_repair_yoyo_battle_duration_voting.sql'), 'utf8');
const forfeitMigration = fs.readFileSync(path.join(root, '../supabase/migrations/20261202003529_pk_forfeit_when_host_leaves.sql'), 'utf8');
const scheduledMigration = fs.readFileSync(path.join(root, '../supabase/migrations/20261203180000_schedule_pk_start_on_server.sql'), 'utf8');
const fixedRoundMigration = fs.readFileSync(path.join(root, '../supabase/migrations/20261203193000_pk_fixed_five_minutes_and_server_started_at.sql'), 'utf8');
const synchronizedStartMigration = fs.readFileSync(path.join(root, '../supabase/migrations/20261204010000_yoyo_battle_server_started_at.sql'), 'utf8');

for (const rpc of ['yoyo_battle_invite', 'yoyo_battle_respond', 'yoyo_battle_cancel', 'yoyo_battle_refresh']) {
  assert.ok(panel.includes("rpc('" + rpc + "'"), 'Missing battle RPC call: ' + rpc);
}
assert.ok(panel.includes("table: 'yoyo_battles'"), 'Battle panel must subscribe to realtime updates');
assert.ok(panel.includes('score_a') && panel.includes('score_b'), 'Battle panel must render both scores');
assert.ok(panel.includes('starts_at') && panel.includes('started_at') && panel.includes('ends_at'), 'Battle panel must render countdown/timer from server timestamps');
assert.ok(panel.includes('300 - elapsedSeconds') && panel.includes('battle?.status === \'active\''), 'Active PK countdown must be calculated from the server started_at timestamp');
assert.ok(panel.includes("if (!battle?.started_at && !battle?.starts_at) return '--:--';") && panel.includes('battle.started_at || battle.starts_at'), 'Active PK timer must wait for a server start timestamp and support the scheduled-start field');
assert.ok(room.includes("import LiveBattlePanel from './LiveBattlePanel'"), 'Native live room must import battle panel');
assert.ok(room.includes('<LiveBattlePanel') && room.includes('isHost={isHost}'), 'Battle panel must mount for hosts and viewers');

for (const token of [
  'create table if not exists public.yoyo_battles',
  'enable row level security',
  'Battle participants can view their battles',
  'create trigger yoyo_battle_score_from_live_gift',
  'new.host_points',
  'revoke all on function public.yoyo_battle_invite',
  'grant execute on function public.yoyo_battle_invite',
  'revoke all on function private.yoyo_battle_count_gift()'
]) {
  assert.ok(migration.toLowerCase().includes(token.toLowerCase()), 'Migration missing safety/feature clause: ' + token);
}
assert.ok(hardening.includes("status='expired'") && hardening.includes("status='completed'"), 'State transition hardening is incomplete');
assert.ok(!/wallets|wallet_transactions|purchased_coins/i.test(migration), 'Battle migration must not mutate wallet balances');
assert.ok(room.includes("import LiveBattleStage from './LiveBattleStage'"), 'Native live room must import the PK split-screen stage');
assert.ok(room.includes('<LiveBattleStage'), 'Native live room must render the PK split-screen stage');
assert.ok(stage.includes("body: { roomName: opponentRoomName, action: 'pk_subscribe' }"), 'PK stage must request a scoped read-only token for the opponent room');
assert.ok(token.includes('action === "pk_subscribe"'), 'LiveKit token function must authorize PK opponent subscriptions only during an active battle');
assert.ok(stage.includes('<PkOpponentRoom') && stage.includes("from './PkOpponentRoom'"), 'PK stage must mount the isolated opponent Room controller');
assert.ok(opponentRoom.includes('new Room(') && opponentRoom.includes('opponentRoom.connect(serverUrl, token'), 'Opponent receiver must create and connect a dedicated Room instance');
assert.ok(opponentRoom.includes('RoomEvent.TrackSubscribed') && opponentRoom.includes('onVideoTrack?.({'), 'Opponent receiver must pass the subscribed opponent video track to the stage');
assert.ok(opponentRoom.includes('publication.setSubscribed(true)'), 'Opponent receiver must explicitly subscribe to opponent audio and video');
assert.ok(opponentRoom.includes('opponentRoom.disconnect()') && opponentRoom.includes('ownedOpponentRoom.disconnect()'), 'Opponent receiver must disconnect only its own Room instance');
assert.ok(opponentRoom.includes('Never touch the host') && !opponentRoom.includes('myRoom.disconnect'), 'Opponent receiver must never disconnect the host publishing Room');
assert.ok(opponentRoom.includes('autoSubscribe: true'), 'Opponent Room must auto-subscribe to remote audio and video');
assert.ok(!opponentRoom.includes('createLocal') && !opponentRoom.includes('publishTrack'), 'Opponent Room must never create or publish local camera/microphone tracks');
assert.ok(stage.includes('opponentVideo') && stage.includes('trackRef={opponentVideo}'), 'PK stage must render the opponent track received from opponentRoom');
assert.ok(stage.includes("table: 'yoyo_battles'") && stage.includes("supabase.channel('yoyo-pk-stage-' + roomName)"), 'PK stage must subscribe to yoyo_battles Realtime updates');
assert.ok(!/setInterval\s*\(/.test(stage), 'PK stage must not poll battle rows; Realtime is the update source');
assert.ok(panel.includes('score_a') && panel.includes('score_b') && panel.includes('05:00'), 'PK panel must display both scores and the fixed five-minute timer');
assert.ok(stage.includes('objectFit="cover"'), 'PK feeds must fill the split video panes cleanly');
assert.ok(stage.includes('opponentPane') && stage.includes('PkOpponentRoom'), 'PK opponent video must fill its native pane');
assert.ok(stage.includes('objectFit="cover"') && (stage.match(/objectFit="cover"/g) || []).length >= 2, 'Both PK split feeds must fill their camera panes consistently');
assert.ok(stage.includes('score_a,score_b') && stage.includes('scoreBadge') && stage.includes('scoreValue'), 'PK video panes must show both live scores from yoyo_battles');
assert.ok(stage.includes('setConnectionError(error?.message') && stage.includes('retryKey'), 'PK opponent pane must expose connection errors and retry the receiver');
assert.ok(panel.includes("rpc('yoyo_battle_end'"), 'Hosts must be able to end an active PK round');
for (const token of [
  'create or replace function public.yoyo_battle_end',
  'security definer',
  'auth.uid()',
  'grant execute on function public.yoyo_battle_end(uuid) to authenticated',
  'revoke all on function public.yoyo_battle_end(uuid) from public, anon'
]) {
  assert.ok(endMigration.toLowerCase().includes(token.toLowerCase()), 'PK end migration missing security clause: ' + token);
}
assert.ok(!/wallets|wallet_transactions|gift_transfers/i.test(endMigration), 'Ending a PK must not modify wallets or gift transfers');
for (const token of [
  'add column if not exists duration_minutes integer not null default 30',
  'create table if not exists public.yoyo_battle_duration_votes',
  'create or replace function public.yoyo_battle_vote_duration',
  'create or replace function public.yoyo_battle_get_duration_tally',
  'create or replace function public.yoyo_battle_respond',
  'order by vote_count desc,duration_minutes desc',
  "v_duration:=coalesce(v_duration,v_battle.duration_minutes,30)",
  'Battle hosts and live room viewers can view battles',
  'grant execute on function public.yoyo_battle_vote_duration(uuid,integer) to authenticated'
]) {
  assert.ok(durationMigration.toLowerCase().includes(token.toLowerCase()), 'PK duration migration missing: ' + token);
}
assert.ok(!/wallets|wallet_transactions|gift_transfers|purchased_coins/i.test(durationMigration), 'PK duration migration must not modify coins, gifts, or wallets');

for (const token of [
  'create or replace function public.yoyo_battle_interrupt_for_host',
  "set status = 'completed'",
  "then 'host_b'",
  "then 'host_a'",
  'create trigger yoyo_battle_forfeit_when_live_room_ends',
  'create or replace function public.yoyo_battle_refresh',
  "result = 'no_result'",
  "last_heartbeat_at > now() - interval '45 seconds'"
]) {
  assert.ok(forfeitMigration.toLowerCase().includes(token.toLowerCase()), 'PK forfeit migration missing: ' + token);
}
assert.ok(!/wallets|wallet_transactions|gift_transfers|purchased_coins/i.test(forfeitMigration), 'PK forfeits must not modify wallet balances or gift records');


// Regression coverage: every room participant (host or viewer) mounts the same PK stage.
const stageMount = room.slice(room.indexOf('<LiveBattleStage'), room.indexOf('/>', room.indexOf('<LiveBattleStage')) + 2);
assert.ok(stageMount.includes('roomName={roomName}') && stageMount.includes('videoTracks={videoTracks}'), 'PK stage must receive the current room and its primary video tracks');
assert.ok(!/isHost\s*&&|!isHost\s*\?/.test(stageMount), 'PK split stage must not be restricted to hosts; viewers need both rooms too');
assert.ok(stage.includes('primaryFeed') && stage.includes('primaryFeedSplit') && stage.includes('opponentPane'), 'PK stage must keep the original primary feed mounted and move it right during PK');
assert.ok(!stage.includes('if (isCall || !isBattleActive)'), 'PK activation must not replace/unmount the primary video branch');
assert.ok(stage.includes('onBattleActiveChange?.(isBattleActive)'), 'PK stage must notify the live screen when the round becomes active');
assert.ok(stage.includes("backgroundColor: 'transparent'") && stage.includes('elevation: 1'), 'Native video surface must be stacked above a transparent stage background');
const pkLayoutComment = room.indexOf('// PK only changes the stage layout.');
const pkLayoutStart = room.indexOf('  useEffect(() => {', pkLayoutComment);
const pkLayoutEnd = room.indexOf('  useEffect(() => {', pkLayoutStart + 10);
const pkLayoutEffect = room.slice(pkLayoutStart, pkLayoutEnd);
assert.ok(pkLayoutComment >= 0 && pkLayoutStart > pkLayoutComment, 'PK layout effect must be present');
assert.ok(pkLayoutEffect.includes('if (!pkActive || !isHost || isCall) return;'), 'PK layout effect must remain host-only and skip calls');
assert.ok(!pkLayoutEffect.includes('setMicrophoneEnabled') && !pkLayoutEffect.includes('isMicrophoneEnabled'), 'Starting PK must preserve the host microphone choice and never auto-unmute');
assert.ok(room.includes('setToolsVisible(false);') && room.includes('setFiltersVisible(false);'), 'Starting PK must close the music/tools and filter overlays');
assert.ok(stage.includes('objectFit="cover"'), 'Both PK video panes must fill their portrait frames in the split layout');

console.log('YOYO BATTLE static checks passed.');

assert.ok(!panel.includes(".gt('last_heartbeat_at', new Date(Date.now() - 45000).toISOString())"), 'Challenge room discovery must not rely on the second phone clock when filtering live hosts');
assert.ok(room.includes("rpc('yoyo_touch_live_room'"), 'Live host must publish an online heartbeat using the database clock');
assert.ok(!room.includes("update({ last_heartbeat_at:"), 'Live host must not write device-clock timestamps');

// Regression coverage: the PK observer uses the SDK-managed automatic subscription lifecycle.


const scheduled = scheduledMigration.toLowerCase();
assert.ok(scheduled.includes("set status = 'scheduled'"), 'Accepting PK must schedule the start instead of marking the round active immediately');
assert.ok(scheduled.includes("set status = 'active'") && scheduled.includes("b.starts_at <= now()"), 'Database refresh must activate PK only when server time reaches starts_at');
assert.ok(scheduled.includes("status = 'interrupted'") && scheduled.includes("last_heartbeat_at > now() - interval '45 seconds'"), 'Scheduled PK must be interrupted if either host is no longer live at start');
assert.ok(scheduled.includes("status in ('pending', 'scheduled')"), 'Either host must be able to cancel an invite or scheduled countdown');
assert.ok(panel.includes("broadcastSeconds >= 10"), 'PK request button must stay hidden during the first 10 seconds of a live broadcast');
assert.ok(panel.includes('maxHeight: 124') && panel.includes('minHeight: 96'), 'PK card must stay compact and avoid overlapping live controls');
assert.ok(panel.includes('styles.headerAction') && panel.includes('إلغاء التحدي'), 'Pending PK cancel action must be in the single header only');
assert.ok(!stage.includes('scoreBar') && !stage.includes('resultOverlay') && !stage.includes('scheduledOverlay'), 'PK stage must render video only, with no score, countdown, or result cards');
assert.ok(panel.includes("battle.status === 'scheduled'") && panel.includes('يبدأ بعد ') && panel.includes('05:00'), 'The panel must show the single pending/scheduled PK card and fixed five-minute round');
assert.ok((panel.match(/إلغاء التحدي/g) || []).length === 1, 'PK panel must expose only one cancel action in the header');
assert.ok(!panel.includes('waitingCard') && !panel.includes('resultCard'), 'PK panel must not render extra waiting or result cards');
assert.ok(panel.includes('styles.liveBody') && panel.includes('styles.resultBody'), 'PK panel must own the active score/timer and final result');
assert.ok(room.includes("select('started_at,created_at')") && !room.includes('setBroadcastStartedAt(Date.now())'), 'Broadcast duration must use server started_at, never a device-local fallback');
assert.ok(room.includes('attempts >= 3') && room.includes('attempts < 3') && room.includes('attempts === 1 ? 1000 : 1500'), 'Broadcast duration lookup must stop after three bounded attempts at 0s, 1s, and 2.5s');
assert.ok(room.includes("event: '*', schema: 'public', table: 'live_rooms'") && room.includes("'live-duration-' + roomName"), 'Broadcast duration must update from live_rooms realtime changes');
assert.ok(room.includes("'--:--:--'"), 'Broadcast duration must show a waiting marker instead of a false zero before server time arrives');
assert.ok(room.includes('top: 116, bottom: undefined') && room.includes('zIndex: 45'), 'PK panel must occupy its dedicated upper overlay zone');
assert.ok(room.includes("toolsToggle: { position: 'absolute', left: 12, right: undefined, top: '13%'") && room.includes('zIndex: 110'), 'Live tools/menu button must remain at the left-side position below the room header with responsive positioning');
assert.ok(opponentRoom.includes('publication.setSubscribed(true)') && opponentRoom.includes('RoomEvent.TrackSubscribed'), 'Opponent receiver must explicitly subscribe and observe remote tracks');
assert.ok(opponentRoom.includes('RoomEvent.Reconnected') && opponentRoom.includes('RoomEvent.Connected'), 'Opponent receiver must resubscribe to camera and audio tracks after initial connect and reconnect');
assert.ok(stage.includes('connectionAttemptsRef.current >= 5') && stage.includes('connectionAttemptsRef.current += 1'), 'Opponent LiveKit connection retries must stop after five total attempts');
assert.ok(stage.includes('}, 2500)') && stage.includes('setRetryExhausted(true)'), 'Failed opponent video connections must retry every 2.5 seconds and then stop');
assert.ok(stage.includes('{!retryExhausted ? <ActivityIndicator') && stage.includes('waitingAvatar'), 'After five failed attempts, the opponent avatar must remain visible without an endless loading spinner');
assert.ok(stage.includes("battle?.status === 'active'") && stage.includes('if (!isBattleActive) return undefined;'), 'Opponent viewer token must only be requested after PK becomes active');
assert.ok(panel.includes('const refreshTimer = setInterval(() => { if (active) refresh(); }, 3000);') && panel.includes("rpc('yoyo_battle_refresh')"), 'Server refresh polling must remain in the panel to activate scheduled PK rounds');
assert.ok(panel.includes('const clockTimer = setInterval(() => setNow(Date.now()), 1000)') && panel.includes('battle?.started_at'), 'The one-second countdown must remain a local display clock derived from server started_at');
assert.ok(scheduled.includes("status = any (array['pending','scheduled','active'"), 'Battle status constraint must permit the scheduled state');
assert.ok(fixedRoundMigration.includes('duration_minutes = 5') && fixedRoundMigration.includes("interval '5 minutes'"), 'New PK rounds must be fixed at five minutes');
assert.ok(fixedRoundMigration.includes('add column if not exists started_at') && fixedRoundMigration.includes('set started_at = coalesce(started_at, created_at, now())'), 'Live broadcast start time must be server-stored in started_at');
assert.ok(!room.includes('LiveBattleVote'), 'Duration voting UI must be disabled while fixed five-minute PK is active');
assert.ok(!/wallets|wallet_transactions|gift_transfers|purchased_coins/i.test(fixedRoundMigration), 'Five-minute PK migration must not alter wallet or gift data');
assert.ok(!/wallets|wallet_transactions|gift_transfers|purchased_coins/i.test(scheduledMigration), 'Scheduled PK migration must not alter wallets, gifts, coins, or payouts');
console.log('YOYO PK scheduled-start and black-screen regression checks passed.');

assert.ok(synchronizedStartMigration.includes('add column if not exists started_at') && synchronizedStartMigration.includes('new.started_at := coalesce(new.started_at, now())') && synchronizedStartMigration.includes("new.ends_at := new.started_at + interval '5 minutes'"), 'PK start timestamp and five-minute end must be stamped by the database');
assert.ok(panel.includes('actionFooter') && panel.indexOf('actionFooter') < panel.indexOf('<View style={styles.wrap}>'), 'End/cancel action must sit above the PK card without covering its title');
assert.ok(panel.includes('backgroundColor: \'rgba(8,6,14,0.72)\'') && panel.includes('fontVariant: [\'tabular-nums\']'), 'PK scores must be rendered as readable numeric badges');
