const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'App.js'), 'utf8');
const account = fs.readFileSync(path.join(__dirname, '..', 'AccountScreen.js'), 'utf8');
const workflow = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'build-android-apk.yml'), 'utf8');
const checks = [
  ['AsyncStorage import', app.includes("@react-native-async-storage/async-storage")],
  ['Persist language preference', app.includes("yoyo_language_preference") && app.includes('AsyncStorage.setItem')],
  ['Load saved language preference', app.includes('AsyncStorage.getItem')],
  ['Pass language into account settings', app.includes('language={language}') && app.includes('onLanguageChange={changeLanguage}')],
  ['Arabic and English choices', account.includes("onLanguageChange?.('ar')") && account.includes("onLanguageChange?.('en')")],
  ['Account English translations', account.includes("'My account'") && account.includes("'Profile picture frame'")],
  ['Android workflow branch enabled', workflow.includes('feature/arabic-english-language-dec-2026')],
];
for (const [name, ok] of checks) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
  if (!ok) process.exitCode = 1;
}
