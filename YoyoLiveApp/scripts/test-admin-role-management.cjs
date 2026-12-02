const fs = require('fs');
const path = require('path');
const root = __dirname;

const app = fs.readFileSync(path.join(root, '..', 'App.js'), 'utf8');
const admin = fs.readFileSync(path.join(root, '..', 'AdminScreen.js'), 'utf8');
const fn = fs.readFileSync(path.join(root, '..', 'supabase', 'functions', 'admin-role-management', 'index.ts'), 'utf8');
const migration = fs.readFileSync(path.join(root, '..', 'supabase', 'migrations', '20261202020000_owner_controlled_admin_roles.sql'), 'utf8');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(app.includes("app_metadata?.is_owner === true"), 'Owner claim must gate the administrator management UI.');
assert(app.includes("typeof currentSession.user?.app_metadata?.is_owner !== 'boolean'"), 'Existing sessions must refresh to receive the owner claim.');
assert(admin.includes("isOwner && member.id !== ownerUserId"), 'Only the owner may see grant/revoke controls.');
assert(admin.includes("supabase.functions.invoke('admin-role-management'"), 'Admin role changes must use the protected Edge Function.');
assert(fn.includes('owner.app_metadata?.is_owner !== true'), 'The server must reject every non-owner caller.');
assert(fn.includes('target.app_metadata?.is_owner === true'), 'The owner account must be protected from revocation.');
assert(fn.includes('if (action === "grant")') && fn.includes('Could not revoke administrator access') && fn.includes('revoke_admin'), 'The function must support both promotion and revocation.');
assert(migration.includes("'c7453cd8-e793-4d00-8fd4-b352fcd43ad1'") && migration.includes("'is_owner',true"), 'The existing owner account must be seeded as the immutable owner.');
assert(migration.includes('yoyo_admin_role_audit'), 'Administrator role changes must have an audit table.');
console.log('YOYO LIVE owner-controlled admin role tests passed.');
