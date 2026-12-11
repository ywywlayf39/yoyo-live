const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'App.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const battleStage = fs.readFileSync(path.join(root, 'LiveBattleStage.js'), 'utf8');
const chat = fs.readFileSync(path.join(root, 'LiveRoomChat.js'), 'utf8');
const gift = fs.readFileSync(path.join(root, 'LiveGiftPanel.js'), 'utf8');
const library = fs.readFileSync(path.join(root, 'LiveMusicLibrary.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'LiveMusicSync.js'), 'utf8');
const voice = fs.readFileSync(path.join(root, 'VoiceRoomsScreen.js'), 'utf8');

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

console.log('YOYO LIVE room navigation, music memory, playback, and exit regression checks passed.');


assert.ok(room.includes("yoyo_live_viewer_heartbeat") && room.includes("setViewerCount(Math.max(0, Number(audience || 0)))"),
  'Live header must show audience count returned by the shared viewer heartbeat');
assert.ok(room.includes("live-room-likes-") && room.includes('accessibilityLabel={isLiked ? "إلغاء الإعجاب" : "إعجاب بالبث"}') && room.includes("onPress={sendLike}") && room.includes("styles.liveLikeButton") && room.includes("lastLikeTapAtRef.current < 120") && room.includes("event: nextLiked ? 'like' : 'unlike'") && room.includes("likedUsersRef.current.size"),
  "Live viewers must have a visible like button wired to the realtime broadcast and live counter");
assert.ok(room.includes("cleanViewToggle") && room.includes("setCleanView"),
  'Viewers must be able to hide live controls for a clean full-screen view');
assert.ok(room.includes("infoPanelTitle") && room.includes("معلومات البث") && room.includes("مدة البث") && room.includes("نقاط الهدايا"),
  'Live broadcast metrics must be grouped inside one expandable information panel');
assert.ok(room.includes("styles.leaveButton") && room.includes("minWidth: 92"),
  'End-live action must be compact instead of occupying the bottom screen');
assert.ok(chat.includes("onQuickGift") && chat.includes("styles.quickGift") && chat.includes("gap: 7"),
  'Chat composer must include a separated quick-gift button');
assert.ok(gift.includes("width: '23.5%', minHeight: 88") && gift.includes("fontSize: 26, lineHeight: 30") && gift.includes("width: 44, height: 44") && gift.includes("previewEmojiLarge: { fontSize: 26"), 'Gift catalogue and selected preview artwork must stay compact');
assert.ok(gift.includes("styles.giftActionRow") && gift.includes("accessibilityLabel={soundEnabled ? 'كتم صوت الهدايا'"),
  'Gift actions must be aligned in a spaced row and gift sound must be a clear speaker icon');

assert.ok(room.includes("infoToggle") && room.includes("infoPanel") && room.includes("infoPanelHeader") && room.includes("infoSettings"),
  'Broadcast details must stay grouped in a polished expandable information panel');
assert.ok(room.includes("headerViewerCount") && !room.includes("headerLeaveButtonText}>×"),
  'The header must show the live viewer count instead of the X exit button');
assert.ok(room.includes("videoStage: { ...StyleSheet.absoluteFillObject, top: 0, bottom: 0") && room.includes('waitingAvatarFallback') && room.includes('waitingAvatar'),
  'The live camera stage must be centered and show a branded avatar placeholder when video is unavailable');
assert.ok(room.includes('micButtonContent') && room.includes('micIcon') && room.includes('minHeight: 42') && room.includes("gap: 6, marginBottom: 0"),
  'The host microphone control must be larger with a centered icon and separated controls');
assert.ok(chat.includes("bottom: 78") && chat.includes("left: 12") && chat.includes("width: '66%'") && chat.includes("height: 44") && chat.includes("flexShrink: 0"),
  'Live chat composer buttons must remain fully visible above Android navigation with fixed touch targets');
assert.ok(voice.includes("seatStatusOccupied") && voice.includes("seatStatusEmpty") && voice.includes("seatStatusHost"),
  'Voice seats must distinguish occupied, empty, and host seats with visible status labels');
assert.ok(voice.includes("bottom:30") && voice.includes("paddingBottom:330"),
  'Voice room controls and scroll content must sit above Android navigation and gift controls');
assert.ok(gift.includes("maxHeight: '76%'") && gift.includes('paddingBottom: 38'), 'Gift sheet must stay above Android navigation with a compact height');
assert.ok(gift.includes('minHeight: 44') && gift.includes('paddingBottom: 2'), 'Gift send action must remain compact and visible above Android navigation');
assert.ok(gift.includes('maxHeight: 164') && gift.includes('minHeight: 88'), 'Gift catalogue must use compact scrollable cards');
assert.ok(gift.includes('maxHeight: 112') && gift.includes('nestedScrollEnabled'), 'Lucky reward odds must scroll inside a compact area instead of pushing the send button off-screen');
assert.ok(room.includes("infoValue") && room.includes("broadcastDuration || '--:--:--'"), 'Broadcast duration must be shown inside the information panel');
assert.ok(room.includes('headerViewerCount') && !room.includes('headerLeaveButtonText}>×'), 'The header must show the live viewer count instead of the X exit button');
assert.ok(battleStage.includes('objectFit="cover"'), 'Live and PK camera panes must fill their portrait frames without letterboxing');
assert.ok(room.includes('!cleanView && toolsVisible') && room.includes('accessibilityLabel="مغادرة البث"') && room.includes('style={styles.leaveButton}') && room.includes('onPress={() => onLeave?.()}'), 'Live exit must remain available inside the tools menu without a duplicate header arrow');
assert.ok(room.includes("top: '17%', left: 12, right: 12") && room.includes("flexWrap: 'nowrap'") && room.includes("top: '29%', left: 10, right: 10") && room.includes("flexWrap: 'wrap'") && room.includes("justifyContent: 'center'"), 'Host controls must sit in their own row below the timer and header');
assert.ok(chat.includes('maxHeight: 112') && chat.includes('writingDirection: \'rtl\'') && chat.includes('gap: 7'), 'Chat messages must remain readable above the fixed RTL composer');
assert.ok(gift.includes('bottom: 222') && gift.includes('gap: 14') && gift.includes('minHeight: 42'), 'Gift actions must have a separate row above chat with clear spacing');

assert.ok(room.includes("marginTop: 17, textAlign: 'right'"), 'Live status text must be lowered by 8px so it is not clipped by the black header');
assert.ok(room.includes("toolsToggle: { position: 'absolute', left: 12, right: undefined, top: '13%'") && room.includes("cleanViewToggle: { position: 'absolute', right: 12, left: undefined, top: '13%'"), 'The tools/PK arrow must sit at the far right edge away from the chat title');
assert.ok(chat.includes("flexDirection: 'column'") && chat.includes("alignItems: 'flex-start'") && chat.includes("marginBottom: 9") && chat.includes("minWidth: 126") && chat.indexOf("enabled ? 'إغلاق التعليقات'") < chat.indexOf('💬 تعليقات البث'), 'The comments toggle and title must share a compact header row without overlapping messages');


// PK microphone regression: activating PK must not force the host microphone on.
// The mute button must remain an independent local-track toggle and must not touch
// the separately owned opponent receive-only Room.
const pkEffectComment = room.indexOf('// PK only changes the stage layout.');
const pkEffectStart = room.indexOf('  useEffect(() => {', pkEffectComment);
const pkEffectEnd = room.indexOf('  useEffect(() => {', pkEffectStart + 10);
const pkEffect = room.slice(pkEffectStart, pkEffectEnd);
assert.ok(pkEffect.includes('setToolsVisible(false)') && pkEffect.includes('setFiltersVisible(false)'),
  'Entering PK must still close overlapping tools and filters');
assert.ok(!pkEffect.includes('setMicrophoneEnabled') && !pkEffect.includes('isMicrophoneEnabled'),
  'Entering PK must not force the host microphone on or override a manual mute');
assert.ok(room.includes('await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)'),
  'The microphone button must continue toggling only the local microphone track');
assert.ok(battleStage.includes('<PkOpponentRoom') && battleStage.includes('opponentConnection'),
  'PK opponent receive-only room must remain mounted independently of microphone state');

assert.ok(chat.includes('setInterval(() => { if (active) load(); }, 2500)') && chat.includes('await load();'),
  'Live comments must recover missed Realtime events by polling and refresh immediately after sending');
assert.ok(gift.includes('liveSoundToggle: { position: \'absolute\', left: 14, right: undefined, top: undefined, bottom: 321'), 'Live gift sound toggle must stay aligned higher with the live like action');
assert.ok(room.includes("pkPanelOverlay: { position: 'absolute', top: 116, bottom: undefined") && room.includes("liveLikeButton: { position: 'absolute', left: 12") && room.includes('bottom: 375') && room.includes('width: 46, height: 48') && room.includes('fontSize: 22, lineHeight: 25'),
  'PK panel and live like action must occupy separate overlay zones');
assert.ok(battleStage.includes('objectFit="cover"'),
  'Both sides of the PK split-screen must fill their portrait video panes');
const battlePanel = fs.readFileSync(path.join(root, 'LiveBattlePanel.js'), 'utf8');
assert.ok(battlePanel.includes('battle.host_b_id === userId') && battlePanel.includes('onPress={() => respond(battle, true)}') && battlePanel.includes('onPress={() => respond(battle, false)}'),
  'The invited second host must have visible in-room accept and reject buttons');
assert.ok(!battlePanel.includes(".gt('last_heartbeat_at', new Date(Date.now() - 45000).toISOString())"),
  'PK room discovery must not reject the other host because of phone clock skew');
assert.ok(battlePanel.includes('battle.started_at || battle.starts_at'),
  'The PK timer must use the server start timestamp when the legacy started_at field is absent');

console.log('YOYO PK microphone mute isolation regression checks passed.');
