const fs = require('fs');
const chat = fs.readFileSync('ChatScreen.js', 'utf8');
const inbox = fs.readFileSync('InboxScreen.js', 'utf8');
if (!chat.includes(".delete().eq('id', message.id).eq('sender_id', userId)")) throw new Error('Own-message deletion must be scoped to the authenticated sender');
if (!chat.includes("style: 'destructive'")) throw new Error('Deletion must require destructive confirmation');
if (!chat.includes("event: 'DELETE'")) throw new Error('Chat must refresh on realtime deletion');
if (!inbox.includes("event: 'DELETE'")) throw new Error('Inbox must refresh on realtime deletion');
console.log('Direct-message deletion regression checks passed');
