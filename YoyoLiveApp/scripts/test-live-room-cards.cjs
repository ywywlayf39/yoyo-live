const fs = require('fs');
const path = require('path');
const assert = require('assert');
const card = fs.readFileSync(path.join(__dirname, '..', 'LiveRoomCard.js'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'App.js'), 'utf8');

assert(card.includes("width: '48%'"), 'live cards should use 48% width');
assert(card.includes("aspectRatio: 1 / 1.4"), 'live cards should use 1:1.4 portrait ratio');
assert(card.includes("borderRadius: 12"), 'live cards should have 12px corners');
assert(card.includes("numberOfLines={1} ellipsizeMode=\"tail\""), 'host name should truncate');
assert(card.includes("👑 TOP 1 🔥") && card.includes("👑 TOP 2") && card.includes("👑 TOP 3"), 'all TOP badges should exist');
assert(app.includes(".from('live_room_viewers')") && app.includes(".from('live_gift_events')"), 'viewer count and gift ranking should use live room data');
assert(app.includes("rankedRooms.slice(0, 3)"), 'only the top three gift rooms should be ranked');
assert(app.includes("liveRooms.filter((room) => room.is_live)"), 'ended rooms should not render as cards');
console.log('Live room portrait card regression tests passed.');
