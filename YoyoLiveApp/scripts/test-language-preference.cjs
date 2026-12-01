const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'App.js'), 'utf8');
const account = fs.readFileSync(path.join(__dirname, '..', 'AccountScreen.js'), 'utf8');
const workflow = fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', 'build-android-apk.yml'), 'utf8');
const checks = [
  ['AsyncStorage imported', app.includes("import AsyncStorage from '@react-native-async-storage/async-storage'")],
  ['Language preference restored', app.includes("AsyncStorage.getItem('yoyo_language_preference')")],
  ['Language preference saved', app.includes("AsyncStorage.setItem('yoyo_language_preference', safeLanguage)")],
  ['Account receives language state', app.includes('language={language}') && app.includes('onLanguageChange={changeLanguage}')],
  ['Arabic and English selector exists', account.includes("onLanguageChange?.('ar')") && account.includes("onLanguageChange?.('en')")],
  ['Bottom navigation switches language', app.includes("language === 'en' ? ['Home', 'Reels', 'Live', 'Discover', 'Account']")],
  ['Android workflow branch enabled', workflow.includes('feature/app-language-toggle-dec-2026')],
];
for (const [name, ok] of checks) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name);
  if (!ok) process.exitCode = 1;
}
