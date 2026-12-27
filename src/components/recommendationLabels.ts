import type { AiNeed, Purpose } from '../utils/appGuide';

type Labels = {
  loading: string;
  // Shown above the list when the latest one could not be loaded.
  builtInOnly: string;
  savedList: (date: string) => string;
  retrying: string;
  retry: string;
  empty: string;
  categories: string;
  purposes: string;
  all: string;
  title: string;
  close: string;
  search: string;
  count: (count: number) => string;
  noMatch: (query: string) => string;
  noApps: string;
  add: string;
  added: string;
  addApp: (title: string) => string;
  appAdded: (title: string) => string;
  firstRun: string;
  ai: Record<AiNeed, string>;
  aiHint: Record<AiNeed, string>;
  purpose: Record<Purpose, string>;
};

export const recommendationLabels: Record<'ja' | 'en' | 'zh', Labels> = {
  ja: {
    loading: '読み込み中…',
    builtInOnly: '最新の一覧を取得できませんでした。TC Home に組み込まれた候補だけを表示しています。最新の情報ではありません。',
    savedList: (date) => `最新の一覧を取得できませんでした。${date} に取得した一覧を表示しています。最新の情報ではありません。`,
    retrying: '最新の一覧を取得しています…',
    retry: '再試行',
    empty: 'おすすめアプリはありません。',
    categories: 'カテゴリで絞り込む',
    purposes: '目的で選ぶ',
    all: 'すべて',
    title: 'アプリを探す',
    close: '閉じる',
    search: 'アプリを検索…',
    count: (count) => `${count} 件のアプリ`,
    noMatch: (query) => `「${query}」に一致するアプリはありません。`,
    noApps: 'アプリが見つかりません。',
    add: '追加',
    added: '追加済み',
    addApp: (title) => `${title} を追加`,
    appAdded: (title) => `${title}（追加済み）`,
    firstRun: 'まず試す',
    ai: { none: 'AI 不要', optional: 'AI で機能追加', required: 'AI 設定が必要' },
    aiHint: {
      none: 'AI の設定なしで使えます。',
      optional: 'AI の設定なしでも使えます。設定すると使える機能が増えます。',
      required: '主な機能に AI の接続設定が必要です。',
    },
    purpose: { research: '研究', learning: '学習', life: '生活', creative: '創作', connect: 'つながる', play: '遊ぶ', build: '開発' },
  },
  en: {
    loading: 'Loading recommended apps…',
    builtInOnly: 'Couldn’t load the latest list. Showing only the apps built into TC Home, which may be out of date.',
    savedList: (date) => `Couldn’t load the latest list. Showing the one loaded on ${date}, which may be out of date.`,
    retrying: 'Loading the latest list…',
    retry: 'Retry',
    empty: 'No recommended apps available.',
    categories: 'Filter by category',
    purposes: 'Choose by purpose',
    all: 'All',
    title: 'Discover',
    close: 'Close',
    search: 'Search apps…',
    count: (count) => `${count} app${count === 1 ? '' : 's'} in the registry`,
    noMatch: (query) => `No apps match “${query}”.`,
    noApps: 'No apps found.',
    add: 'Add',
    added: 'Added',
    addApp: (title) => `Add ${title}`,
    appAdded: (title) => `${title} (added)`,
    firstRun: 'Try first',
    ai: { none: 'No AI needed', optional: 'AI optional', required: 'Needs AI setup' },
    aiHint: {
      none: 'Works without any AI setup.',
      optional: 'Works without AI; setting up AI adds more features.',
      required: 'Its main features need an AI connection.',
    },
    purpose: { research: 'Research', learning: 'Learning', life: 'Everyday life', creative: 'Creative', connect: 'Connect', play: 'Play', build: 'Build' },
  },
  zh: {
    loading: '正在加载推荐应用…',
    builtInOnly: '无法获取最新列表。当前仅显示 TC Home 内置的应用，并非最新信息。',
    savedList: (date) => `无法获取最新列表。当前显示 ${date} 获取的列表，并非最新信息。`,
    retrying: '正在获取最新列表…',
    retry: '重试',
    empty: '暂无推荐应用。',
    categories: '按类别筛选',
    purposes: '按用途选择',
    all: '全部',
    title: '发现应用',
    close: '关闭',
    search: '搜索应用…',
    count: (count) => `共 ${count} 个应用`,
    noMatch: (query) => `没有与“${query}”匹配的应用。`,
    noApps: '未找到应用。',
    add: '添加',
    added: '已添加',
    addApp: (title) => `添加 ${title}`,
    appAdded: (title) => `${title}（已添加）`,
    firstRun: '先试试',
    ai: { none: '无需 AI', optional: 'AI 可选', required: '需要设置 AI' },
    aiHint: {
      none: '无需任何 AI 设置即可使用。',
      optional: '不设置 AI 也能使用；设置后可解锁更多功能。',
      required: '主要功能需要连接 AI。',
    },
    purpose: { research: '研究', learning: '学习', life: '生活', creative: '创作', connect: '交流', play: '娱乐', build: '开发' },
  },
};
