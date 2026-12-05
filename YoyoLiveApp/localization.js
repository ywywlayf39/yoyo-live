export const YOYO_LOCALES = Object.freeze({
  ar: { direction: 'rtl', name: 'العربية', strings: {
    pk_title: 'تحدي الملوك PK', invite: 'دعوة PK', choose_opponent: 'اختار منافسك',
    waiting: 'بانتظار قبول التحدي', current_round: 'الجولة الحالية', end_round: 'إنهاء الجولة',
    rematch: 'جولة تانية', finish: 'إنهاء', follow: 'متابعة', following: 'متابَع',
    send: 'إرسال', comment_placeholder: 'اكتب تعليقك...',
  }},
  en: { direction: 'ltr', name: 'English', strings: {
    pk_title: 'PK Battle', invite: 'Invite PK', choose_opponent: 'Choose opponent',
    waiting: 'Waiting for challenge acceptance', current_round: 'Current round', end_round: 'End round',
    rematch: 'Rematch', finish: 'Finish', follow: 'Follow', following: 'Following',
    send: 'Send', comment_placeholder: 'Write a comment...',
  }},
});

export function getYoyoLocale(locale = 'ar') {
  return YOYO_LOCALES[locale] || YOYO_LOCALES.ar;
}

export function translateYoyo(key, locale = 'ar') {
  const selected = getYoyoLocale(locale);
  return selected.strings[key] || YOYO_LOCALES.ar.strings[key] || key;
}

export function getYoyoDirection(locale = 'ar') {
  return getYoyoLocale(locale).direction;
}
