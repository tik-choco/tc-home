type Locale = 'ja' | 'en' | 'zh';

export type AddPanelMessages = {
  initial: string;
  fetchingTitle: string;
  titleFilled: string;
  titleFailed: string;
};

export const addPanelMessages: Record<Locale, AddPanelMessages> = {
  ja: {
    initial: 'URL を入力して追加できます。',
    fetchingTitle: 'タイトルを取得しています...',
    titleFilled: 'タイトルを自動入力しました。',
    titleFailed: 'タイトルの取得に失敗しました。',
  },
  en: {
    initial: 'Enter a URL to add a site.',
    fetchingTitle: 'Fetching the title...',
    titleFilled: 'The title was filled in automatically.',
    titleFailed: 'Could not fetch the title.',
  },
  zh: {
    initial: '输入网址即可添加。',
    fetchingTitle: '正在获取标题...',
    titleFilled: '已自动填写标题。',
    titleFailed: '获取标题失败。',
  },
};
