const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname + '/..';
const library = fs.readFileSync(path.join(root, 'LiveMusicLibrary.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'LiveMusicSync.js'), 'utf8');
const room = fs.readFileSync(path.join(root, 'LiveRoomScreen.native.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, '../supabase/migrations/20261204190000_add_live_music_playlist_queue.sql'), 'utf8');

assert.ok(library.includes("upload(storagePath, file, {"), 'Expo File Blob must be uploaded directly without a full JS memory copy');
assert.ok(!library.includes('await file.bytes()'), 'Live audio upload must not buffer the entire file in JS memory');
assert.ok(library.includes("from('live-music').upload"), 'Host must upload shared audio to the private bucket');
assert.ok(library.includes("rpc('yoyo_live_music_control'"), 'Host must publish playback state through the server RPC');
assert.ok(library.includes('20 * 1024 * 1024'), 'Shared audio upload must enforce the 20 MB cap');
assert.ok(library.includes("PLAYLIST_STORAGE_KEY = '@yoyo_live_music_playlist_v1'"), 'Playlist order must persist locally');
assert.ok(library.includes("rpc('yoyo_live_music_queue_set'"), 'Host must publish a shared playlist queue');
assert.ok(library.includes('DocumentPicker.getDocumentAsync') && library.includes('multiple: true') && library.includes("type: ['audio/*']"), 'Host must import multiple audio files at once using the Android document picker');
assert.ok(library.includes('movePlaylistSong'), 'Host must be able to reorder playlist tracks');
assert.ok(sync.includes("rpc('yoyo_live_music_queue_next'"), 'Host must automatically advance to the next shared track');
assert.ok(room.includes("rpc('yoyo_live_music_queue_clear'"), 'Ending a live must clear uploaded playlist files');
assert.ok(migration.includes('enable row level security'), 'Playlist queue storage must have RLS enabled');
assert.ok(migration.includes('host_only_live_room_required'), 'Only the active host may create or advance a playlist');
assert.ok(migration.includes('music_queue_size_out_of_range'), 'Server must enforce the playlist size limit');
assert.ok(migration.includes('revoke all on function public.yoyo_live_music_queue_next(text) from public, anon'), 'Playlist advancement RPC must not be executable by anon');
assert.ok(sync.includes("createSignedUrl(sharedMusic.storage_path, 7200)"), 'Viewers must receive time-limited signed URLs');
assert.ok(sync.includes('createAudioPlayer(signedUrl'), 'Viewers must play the shared audio source locally');
assert.ok(sync.includes("RoomEvent.DataReceived"), 'Viewers must receive immediate music state over LiveKit');
assert.ok(sync.includes("topic: 'yoyo-live-music'"), 'Shared music state must use its dedicated LiveKit data topic');
assert.ok(library.includes("topic: 'yoyo-live-music'"), 'Host must broadcast prepared music state to LiveKit viewers');
assert.ok(sync.includes('player.seekTo(target)'), 'Playback must seek to the server-clock offset for synchronization');
for (const action of ['pause', 'resume', 'stop']) {
  assert.ok(sync.includes("control('" + action + "')"), 'Missing host shared-music action: ' + action);
}
assert.ok(room.includes('<LiveMusicSync') && room.includes('isHost={isHost}'), 'Shared music sync must run for hosts and viewers');
assert.ok(sync.includes('visible = true') && sync.includes('!visible'), 'Mute control UI must follow tools visibility while playback effects remain active');
assert.ok(room.includes('<LiveMusicSync roomName={roomName} userId={userId} isHost={isHost} visible={toolsVisible && !cleanView} />'), 'Mute control must appear only inside the arrow tools menu');
assert.ok(room.includes('<LiveMusicLibrary roomName={roomName} userId={userId} />'), 'Host library must receive room and user context');
assert.ok(room.includes("p_action: 'stop'"), 'Shared music must stop when the host ends the room');

console.log('YOYO shared music static checks passed.');
