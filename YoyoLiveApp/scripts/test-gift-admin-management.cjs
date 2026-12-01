const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const admin = fs.readFileSync(path.join(__dirname, '..', 'AdminScreen.js'), 'utf8');
const giftPanel = fs.readFileSync(path.join(__dirname, '..', 'LiveGiftPanel.js'), 'utf8');
const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261201190000_add_admin_gift_catalog_management.sql'), 'utf8');
const packagesScreen = fs.readFileSync(path.join(__dirname, '..', 'PackagesScreen.js'), 'utf8');
const packageFallbackMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261201191500_add_public_active_coin_package_fallback.sql'), 'utf8');

assert.match(admin, /yoyo_admin_save_gift/);
assert.match(admin, /إدارة متجر الهدايا/);
assert.match(admin, /p_gross_points:\s*cost/);
assert.match(admin, /setGiftCatalog\(rows\s*\|\|\s*\[\]\)/);
assert.match(giftPanel, /from\('gift_catalog'\)/);
assert.match(giftPanel, /'starter', 'popular', 'premium', 'legendary', 'animals'/);
assert.match(migration, /app_metadata'.*role.*admin/s);
assert.match(migration, /p_gross_points <> p_coin_cost/);
assert.match(migration, /revoke all on function public\.yoyo_admin_save_gift/);
assert.match(migration, /grant execute on function public\.yoyo_admin_save_gift.*to authenticated/s);

console.log('YOYO LIVE admin gift catalog checks passed.');
