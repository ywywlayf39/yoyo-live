const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const library = fs.readFileSync(path.join(app, 'LiveMusicLibrary.js'), 'utf8');
const sync = fs.readFileSync(path.join(app, 'LiveMusicSync.js'), 'utf8');
const room = fs.readFileSync(path.join(app, 'LiveRoomScreen.native.js'), 'utf8');
const migration = fs.readFileSync(path.resolve(app, '../supabase/migrations/20261204190000_add_live_music_playlist_queue.sql'), 'utf8');
const grants = fs.readFileSync(path.resolve(app, '../supabase/migrations/20261204193000_secure_live_music_playlist_rpc_grants.sql'), 'utf8');

assert.ok(library.includes("PLAYLIST_STORAGE_KEY = '@yoyo_live_music_playlist_v1'"), 'Playlist order must persist on device');
assert.ok(library.includes("import * as DocumentPicker from 'expo-document-picker'"), 'Android music import must use Expo DocumentPicker');
assert.ok(library.includes('copyToCacheDirectory: true'), 'Picked audio must be copied to app cache before file-system access');
assert.ok(library.includes('multiple: true'), 'Import must support selecting multiple songs');
assert.ok(!library.includes('File.pickFileAsync'), 'Avoid the built-in picker path that caused the Android return-to-home issue');
assert.ok(library.includes('movePlaylistSong'), 'Host must be able to reorder songs');
assert.ok(library.includes('sharePlaylistWithRoom'), 'Host must be able to start the saved playlist');
assert.ok(library.includes("rpc('yoyo_live_music_queue_set'"), 'Playlist must be stored for the live room');
assert.ok(sync.includes("status?.didJustFinish"), 'Track completion must be detected');
assert.ok(sync.includes("rpc('yoyo_live_music_queue_next'"), 'Only host playback completion advances the queue');
assert.ok(sync.includes("control('previous')") && sync.includes("control('next')"), 'Host must have manual previous and next controls');
assert.ok(migration.includes('yoyo_live_music_queue_previous'), 'Server must support the previous track action');
assert.ok(sync.includes('if (isHost && status?.didJustFinish'), 'Viewers must never advance the queue');
assert.ok(room.includes("rpc('yoyo_live_music_queue_clear'"), 'Host exit must clear the room queue');
assert.ok(migration.includes('enable row level security'), 'Queue table must have RLS enabled');
assert.ok(migration.includes('music_queue_size_out_of_range'), 'Server must cap playlist size');
assert.ok(migration.includes('host_only_live_room_required'), 'Only active room host may set or advance queue');
assert.ok(grants.includes('from public, anon'), 'Anonymous role must not execute playlist RPCs');

assert.ok(library.includes("type: ['audio/*']"), 'Picker must filter for audio files only');
assert.ok(library.includes('const MAX_FILE_SIZE = 20 * 1024 * 1024;'), 'Imported songs must respect the same 20 MB share limit');
assert.ok(library.includes('أكبر من 20 ميجابايت'), 'Import feedback must state the actual 20 MB limit');

console.log('YOYO LIVE persistent music playlist checks passed.');
