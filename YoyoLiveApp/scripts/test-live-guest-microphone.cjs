const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261202120000_add_live_guest_microphone_requests.sql'), 'utf8');
const token = fs.readFileSync(path.join(root, 'supabase/functions/livekit-token/index.ts'), 'utf8');
const room = fs.readFileSync(path.join(__dirname, '..', 'LiveRoomScreen.native.js'), 'utf8');
const panel = fs.readFileSync(path.join(__dirname, '..', 'LiveSpeakerPanel.js'), 'utf8');

assert.match(migration, /create table if not exists public\.live_room_speaker_requests/i);
assert.match(migration, /live_room_one_approved_speaker_idx[\s\S]*where status = 'approved'/i);
assert.match(migration, /enable row level security/i);
assert.match(migration, /grant select on public\.live_room_speaker_requests to authenticated/i);
assert.match(migration, /user_id = \(select auth\.uid\(\)\)[\s\S]*host_id = \(select auth\.uid\(\)\)/i);
assert.match(token, /action === "speaker_request"/);
assert.match(token, /action === "speaker_respond"/);
assert.match(token, /action === "speaker_leave"/);
assert.match(token, /canPublish: isCall \|\| isHost \|\| liveSpeaker \|\|/);
assert.match(token, /updateParticipant\(roomName, targetUserId/);
assert.match(room, /<LiveSpeakerPanel roomName=\{roomName\} userId=\{userId\} isHost=\{isHost\}/);
assert.match(panel, /اطلب فتح المايك/);
assert.match(panel, /موافقة/);
assert.match(panel, /إغلاق المايك وإخراجه/);
assert.match(panel, /setMicrophoneEnabled\(true\)/);
assert.match(panel, /autoEnabledRef\\.current/);
console.log('Live guest microphone regression checks passed.');
