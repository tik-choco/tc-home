export function getLocale() {
  const language = navigator.language.toLowerCase().split('-')[0];
  return language === 'en' || language === 'zh' ? language : 'ja';
}
