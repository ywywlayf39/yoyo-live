const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const design = fs.readFileSync(path.join(root, 'DesignSystem.js'), 'utf8');
const battle = fs.readFileSync(path.join(root, 'LiveBattlePanel.js'), 'utf8');
const locale = fs.readFileSync(path.join(root, 'localization.js'), 'utf8');

for (const component of ['HostHeader', 'BattleCard', 'GiftBar', 'LuckyBar', 'ChatInput']) {
  if (!design.includes('function ' + component)) throw new Error('Missing shared component: ' + component);
}
for (const color of ['#7B2FF7', '#FF7A00', '#0E0E1A', '#1C1C2E', '#FFFFFF', '#A0A0B0']) {
  if (!design.includes(color)) throw new Error('Missing design token: ' + color);
}
if (!design.includes('width * 0.48') || !design.includes('width * 0.12') || !design.includes('height * 0.02')) {
  throw new Error('Responsive sizing rules are incomplete');
}
if (!battle.includes("import { YOYO_THEME as C, BattleCard } from './DesignSystem'") || !battle.includes('<BattleCard')) {
  throw new Error('PK panel is not using the shared battle component');
}
if (!locale.includes("ar: { direction: 'rtl'") || !locale.includes("en: { direction: 'ltr'")) {
  throw new Error('Arabic/English localization directions are missing');
}
console.log('YOYO LIVE design system and localization foundation checks passed');
