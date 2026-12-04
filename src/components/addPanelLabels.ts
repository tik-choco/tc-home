type Locale = 'ja' | 'en' | 'zh';

export const addPanelLabels: Record<Locale, { url: string; title: string; titlePlaceholder: string }> = {
  ja: {
    url: 'ウェブサイトのURL',
    title: 'タイトル（任意）',
    titlePlaceholder: 'アプリ名',
  },
  en: {
    url: 'Web site URL',
    title: 'Title (optional)',
    titlePlaceholder: 'App name',
  },
  zh: {
    url: '网站网址',
    title: '标题（可选）',
    titlePlaceholder: '应用名称',
  },
};
