const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const screen = fs.readFileSync(path.join(root, 'PackagesScreen.js'), 'utf8');

assert.ok(screen.includes('bank_name,bank_account_name,bank_account_number'), 'Package screen must load the existing bank transfer settings');
assert.ok(screen.includes("['bank_transfer', 'تحويل بنكي']"), 'Bank transfer must be selectable beside Vodafone Cash and InstaPay');
assert.ok(screen.includes("method === 'bank_transfer'") && screen.includes('رقم الحساب:'), 'Bank transfer must display the configured bank, account holder, and account number');
assert.ok(screen.includes('p_payment_method: method'), 'The selected payment method must be sent unchanged to the existing purchase-request RPC');
assert.ok(screen.includes("join('\\n')"), 'Bank transfer details must be displayed on separate lines');
assert.ok(screen.includes('لا توجد باقات مفعّلة حاليًا') && screen.includes('تحديث الباقات'), 'The package screen must keep a clear empty state and manual refresh');
console.log('YOYO LIVE package payment-method regression checks passed.');
