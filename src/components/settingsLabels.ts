import type { ThemeMode, TileStyle } from '../utils/settings';

type Locale = 'ja' | 'en' | 'zh';

type SettingsLabels = {
  title: string;
  subtitle: string;
  close: string;
  theme: string;
  themeGroup: string;
  themes: Record<ThemeMode, string>;
  tileStyle: string;
  tileStyleGroup: string;
  tileStyleHint: string;
  tileStyles: Record<TileStyle, string>;
  accent: string;
  accentGroup: string;
  accentCustom: string;
  accentReset: string;
  backgroundUrl: string;
  backgroundUpload: string;
  backgroundReset: string;
  tutorial: string;
  tutorialReplay: string;
  preview: string;
};

export const settingsLabels: Record<Locale, SettingsLabels> = {
  ja: {
    title: '設定',
    subtitle: 'テーマや背景をカスタマイズできます',
    close: '設定を閉じる',
    theme: 'テーマ',
    themeGroup: 'テーマを選択',
    themes: { light: 'ライト', dark: 'ダーク', auto: '自動' },
    tileStyle: 'アイコンの背景',
    tileStyleGroup: 'アイコンの背景スタイルを選択',
    tileStyleHint: '背景画像の上でアイコンと文字を読みやすくするスタイルを選べます',
    tileStyles: { standard: '標準', frosted: 'くもりガラス' },
    accent: 'アクセントカラー',
    accentGroup: 'アクセントカラーを選択',
    accentCustom: 'アクセントカラーを自由選択',
    accentReset: '既定に戻す',
    backgroundUrl: '背景画像の URL',
    backgroundUpload: '画像をアップロード',
    backgroundReset: '背景をリセット',
    tutorial: 'チュートリアル',
    tutorialReplay: 'チュートリアルをもう一度見る',
    preview: 'プレビュー',
  },
  en: {
    title: 'Settings',
    subtitle: 'Customize theme and background',
    close: 'Close settings',
    theme: 'Theme',
    themeGroup: 'Choose a theme',
    themes: { light: 'Light', dark: 'Dark', auto: 'Auto' },
    tileStyle: 'Icon background',
    tileStyleGroup: 'Choose an icon background style',
    tileStyleHint: 'Choose a style that keeps icons and text readable over a background image',
    tileStyles: { standard: 'Standard', frosted: 'Frosted glass' },
    accent: 'Accent color',
    accentGroup: 'Choose an accent color',
    accentCustom: 'Custom accent color',
    accentReset: 'Reset to default',
    backgroundUrl: 'Background image URL',
    backgroundUpload: 'Upload image',
    backgroundReset: 'Reset background',
    tutorial: 'Tutorial',
    tutorialReplay: 'View the tutorial again',
    preview: 'Preview',
  },
  zh: {
    title: '设置',
    subtitle: '自定义主题和背景',
    close: '关闭设置',
    theme: '主题',
    themeGroup: '选择主题',
    themes: { light: '浅色', dark: '深色', auto: '自动' },
    tileStyle: '图标背景',
    tileStyleGroup: '选择图标背景样式',
    tileStyleHint: '选择一种样式，让图标和文字在背景图片上更易辨认',
    tileStyles: { standard: '标准', frosted: '磨砂玻璃' },
    accent: '强调色',
    accentGroup: '选择强调色',
    accentCustom: '自定义强调色',
    accentReset: '恢复默认',
    backgroundUrl: '背景图片网址',
    backgroundUpload: '上传图片',
    backgroundReset: '重置背景',
    tutorial: '教程',
    tutorialReplay: '再次查看教程',
    preview: '预览',
  },
};
