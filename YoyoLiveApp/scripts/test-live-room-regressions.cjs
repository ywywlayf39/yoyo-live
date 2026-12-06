const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'App.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const battleStage = fs.readFileSync(path.join(root, 'LiveBattleStage.js'), 'utf8');
const opponentRoom = fs.readFileSync(path.join(root, 'PkOpponentRoom.js'), 'utf8');
const chat = fs.readFileSync(path.join(root, 'LiveRoomChat.js'), 'utf8');
const gift = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');
const library = fs.readFileSync(path.join(root, 'LiveMusicLibrary.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'LiveMusicSync.js'), 'utf8');
const voice = fs.readFileSync(path.join(root, 'VoiceRoomsScreen.js'), 'utf8');
const notifications = fs.readFileSync(path.join(root, 'NotificationsScreen.js'), 'utf8');
const notificationMigration = fs.readFileSync(path.join(root, '..', '..', 'supabase', 'migrations', '20261206120000_add_in_app_live_and_pk_notifications.sql'), 'utf8');

assert.ok(app.includes("memberListCard: { width: '100%'") && app.includes("memberListName: { color: C.white") && app.includes("flexDirection: 'row'") && app.includes("justifyContent: 'space-between'"),
  'Home member cards must retain their original card layout and readable member-name styles');

const liveRoute = app.indexOf('if (selectedLive)');
const packagesRoute = app.indexOf('if (showPackages)');
assert.ok(liveRoute >= 0 && packagesRoute > liveRoute,
  'Live route must take priority over the standalone packages route');
const liveBlock = app.slice(liveRoute, app.indexOf('if (showReferrals)', liveRoute));
assert.ok(liveBlock.includes('<Modal') && liveBlock.includes('<PackagesScreen'),
  'Coin packages must open as a modal above the mounted LiveKit room');
assert.ok(app.includes("setInterval(refreshLiveRooms, 8000)"),
  'Live room discovery must poll as a fallback when Realtime events are missed');
assert.ok(app.includes("AppState.addEventListener('change'"),
  'Live room discovery must refresh when the app returns to the foreground');
assert.ok(app.includes("status: 'live',") && !app.includes("last_heartbeat_at: new Date().toISOString()"),
  'A newly created live room must use the database timestamp default, not the phone clock');
assert.ok(room.includes("rpc('yoyo_touch_live_room'"),
  'The host heartbeat must be written using the database clock');
assert.ok(app.includes(`finally {
        refreshing = false;
      }`),
  'A failed live room refresh must release the polling lock for the next attempt');

assert.ok(!sync.includes('if (!visible) return null'),
  'Music playback must not stop merely because the tools panel is closed');
assert.ok(library.includes('upload(storagePath, file, {'),
  'Audio upload must pass the Expo File Blob directly');
assert.ok(!library.includes('await file.bytes()'),
  'Audio upload must not allocate a full JS copy of the selected song');

const failureGuard = room.indexOf('if (endFailure)');
const closeCall = room.indexOf('onClose?.()', room.indexOf('const leaveRoom'));
assert.ok(failureGuard >= 0 && closeCall > failureGuard,
  'The live room must remain mounted when server-side end fails');
const failureSection = room.slice(failureGuard, closeCall);
assert.ok(failureSection.includes('setIsLeaving(false)'),
  'Failed room shutdown must reset the leaving overlay so the host can retry');
assert.ok(room.indexOf('await waitForRoomDisconnect()') < closeCall,
  'Host shutdown must wait for the native LiveKit disconnect before unmounting the room');
assert.ok(room.includes('markRoomDisconnected();'),
  'LiveKit disconnect callback must release the host shutdown wait');


assert.ok(battleStage.includes('serverClockOffset') && battleStage.includes('data.serverNow') && battleStage.includes('clockNow + serverClockOffset'),
  'Both PK countdowns must be calculated against the server clock rather than each phone clock');
assert.ok(opponentRoom.includes('RoomEvent.TrackUnsubscribed') && opponentRoom.includes('onVideoUnavailable') && opponentRoom.includes('RoomEvent.TrackUnmuted') && opponentRoom.includes('subscribePublication(publication)'),
  'PK opponent video must resubscribe and trigger recovery when its remote track disappears');
assert.ok(room.includes("pkRoomHeader") && room.includes("backgroundColor: '#2A1A4A'") && room.includes("flexGrow: 10") && battleStage.includes("flexGrow: 40") && chat.includes("flexGrow: 50"),
  'PK mode must use a purple stacked header and a 10/40/50 vertical layout across header, video, and chat components');
assert.ok(room.includes("layoutMode={pkActive}") && room.includes("layoutMode={pkActive} onQuickGift") && room.includes("pkHeaderDuration"),
  'PK mode must move broadcast duration into its safe-area header and switch stage/chat to the stacked layout');
assert.ok(battleStage.includes("layoutMode && styles.pkLayoutStage") && battleStage.includes("flexGrow: 40") && battleStage.includes("flexBasis: 0"),
  'PK video must occupy its adjusted 40% flex column instead of an absolute full-screen overlay');
assert.ok(chat.includes("layoutMode && styles.pkWrap") && chat.includes("backgroundColor: '#2A1A4A'") && chat.includes("flexGrow: 50"),
  'PK chat must fill the lower 50% in the required dark purple panel');
assert.ok(chat.includes("أهلاً بيك في البث") && chat.includes("layoutMode && styles.pkList") && chat.includes("height: 58"),
  'Empty PK chat must show a welcome state and keep a fixed-height visible composer strip');
assert.ok(chat.includes("onToggleMenu") && chat.includes("قائمة أدوات البث") && chat.includes("menuButton"),
  'PK composer must retain comment, gift, send, and tools-menu controls');

assert.ok(chat.includes("chatRoomNamesRef") && chat.includes(".in('room_name', chatRoomNames)") && chat.includes("yoyo_battles") && chat.includes("chatRoomNamesRef.current.forEach"), 'PK comments must load and subscribe to both competitors rooms');
assert.ok(chat.includes("height: 58") && chat.includes("flexShrink: 0") && chat.includes("paddingBottom: 64"), 'PK composer must stay fully visible above the phone bottom inset with a larger raised bottom safe area');
console.log('YOYO LIVE room navigation, music memory, playback, and exit regression checks passed.');


assert.ok(room.includes("yoyo_live_viewer_heartbeat") && room.includes("setViewerCount(Math.max(0, Number(audience || 0)))"),
  'Live header must show audience count returned by the shared viewer heartbeat');
assert.ok(room.includes("live-room-likes-") && room.includes("accessibilityLabel=\"إعجاب بالبث\""),
  'Live viewers must be able to send visible realtime likes');
assert.ok(room.includes("menuHideButton") && room.includes("setCleanView(true)") && room.includes("if (cleanView) { setCleanView(false); setToolsVisible(true); return; }"),
  'The arrow menu must hide the interface and the same arrow must restore it');
assert.ok(room.includes("المذيع:") && room.includes("مدة البث"),
  'Live header must clearly label the host and center the broadcast duration');
assert.ok(room.includes("styles.leaveButton") && room.includes("minWidth: 92"),
  'End-live action must be compact instead of occupying the bottom screen');
assert.ok(chat.includes("onQuickGift") && chat.includes("styles.quickGift") && chat.includes("gap: 12"),
  'Chat composer must include a separated quick-gift button');
assert.ok(gift.includes("width: '23.5%', minHeight: 88") && gift.includes("fontSize: 26, lineHeight: 30") && gift.includes("width: 44, height: 44") && gift.includes("previewEmojiLarge: { fontSize: 26"), 'Gift catalogue and selected preview artwork must stay compact');
assert.ok(gift.includes("styles.giftActionRow") && gift.includes("accessibilityLabel={soundEnabled ? 'كتم صوت الهدايا'"),
  'Gift actions must be aligned in a spaced row and gift sound must be a clear speaker icon');

assert.ok(room.includes("headerDuration") && room.includes("top: 78") && room.includes("width: 88") && room.includes("durationText: { color: '#FFFFFF', fontSize: 10"),
  'Live duration must stay in a compact independent position below the header');
assert.ok(room.includes("headerViewerCount") && !room.includes("headerLeaveButtonText}>×"),
  'The header must show the live viewer count instead of the X exit button');
assert.ok(room.includes("videoStage: { ...StyleSheet.absoluteFillObject, top: 0, bottom: 0") && room.includes('waitingAvatarFallback') && room.includes('waitingAvatar'),
  'The live camera stage must be centered and show a branded avatar placeholder when video is unavailable');
assert.ok(room.includes('micButtonContent') && room.includes('micIcon') && room.includes('minHeight: 62') && room.includes('gap: 8') && room.includes("flexWrap: 'wrap'"),
  'The host microphone control must be larger with a centered icon in the separated responsive menu grid');
assert.ok(chat.includes("bottom: 26") && chat.includes("marginBottom: 14"),
  'Live chat composer must keep a 16px lower breathing margin above Android navigation');
assert.ok(voice.includes("seatStatusOccupied") && voice.includes("seatStatusEmpty") && voice.includes("seatStatusHost"),
  'Voice seats must distinguish occupied, empty, and host seats with visible status labels');
assert.ok(voice.includes("bottom:30") && voice.includes("paddingBottom:330"),
  'Voice room controls and scroll content must sit above Android navigation and gift controls');
assert.ok(gift.includes("maxHeight: '76%'") && gift.includes('paddingBottom: 38'), 'Gift sheet must stay above Android navigation with a compact height');
assert.ok(gift.includes('minHeight: 44') && gift.includes('paddingBottom: 2'), 'Gift send action must remain compact and visible above Android navigation');
assert.ok(gift.includes('maxHeight: 164') && gift.includes('minHeight: 88'), 'Gift catalogue must use compact scrollable cards');
assert.ok(gift.includes('maxHeight: 112') && gift.includes('nestedScrollEnabled'), 'Lucky reward odds must scroll inside a compact area instead of pushing the send button off-screen');
assert.ok(room.includes('top: 78, left: 14, right: undefined, width: 88') && room.includes('durationText: { color: \'#FFFFFF\', fontSize: 10'), 'Broadcast duration must stay in a compact upper-left slot below the header');
assert.ok(room.includes('headerViewerCount') && !room.includes('headerLeaveButtonText}>×'), 'The header must show the live viewer count instead of the X exit button');
assert.ok((battleStage.match(/objectFit="contain"/g) || []).length >= 2 && !battleStage.includes('objectFit="cover"'), 'Both PK split camera feeds must preserve the full frame and avoid cropping faces');
assert.ok(battleStage.includes("scoreBadge: { position: 'absolute', top: 10, bottom: undefined") && battleStage.includes("backgroundColor: '#24183B'"), 'PK score badges must stay above the video panes and use YOYO purple backdrops');
assert.ok(room.includes('gap: 14, flexShrink: 0') && room.includes('headerLeaveButton: { width: 38'), 'Top live controls must have clear spacing and touch targets');
assert.ok(room.includes("hostControls: { position: 'relative'") && room.includes("flexWrap: 'wrap'") && room.includes('hiddenToolsScroll') && room.includes('LiveSpeakerPanel') && room.includes('inMenu'), 'All live controls and mic requests must stay inside the collapsible scrollable arrow menu');
assert.ok(chat.includes('maxHeight: 60') && chat.includes('writingDirection: \'rtl\'') && chat.includes('gap: 12'), 'Chat composer and messages must have compact spacing and centered RTL input');
assert.ok(gift.includes('screenHeight * 0.347') && gift.includes('screenWidth * 0.025') && gift.includes('minHeight: 42'), 'Gift actions must use screen-relative placement with clear spacing');

assert.ok(app.includes("from('yoyo_battles')") && app.includes("eq('status', 'active')") && app.includes("activeBattles.map") && app.includes("شاهد المنافسة الآن"),
  'Home YOYO ARENA must render active PK competitions with a watch action');
assert.ok(app.includes("setInterval(refreshActiveBattles, 8000)") && app.includes("table: 'yoyo_battles'"),
  'Active PK cards must refresh from Realtime and a polling fallback');
assert.ok(notifications.includes("select('id,actor_id,title,body,notification_type,data,created_at,read_at')") &&
  notifications.includes("onOpenLive?.(item.data || {})") &&
  notifications.includes("type === 'live_started'") && notifications.includes("type === 'pk_started'"),
  'In-app live and PK notifications must be listed and open their target live room');
assert.ok(notificationMigration.includes("'live_started'") && notificationMigration.includes("'pk_started'") &&
  notificationMigration.includes("yoyo_notify_followers_live_started") && notificationMigration.includes("yoyo_notify_followers_pk_started") &&
  notificationMigration.includes("Authenticated users can view active YOYO battles"),
  'Database triggers must notify followers of new live rooms and active PK battles while exposing only active battles');
