import { getLocale } from '../utils/locale';
import { MISTL_URL } from '../utils/mistl';
import type { RecommendedApp } from '../utils/recommended';
import { validateWebsiteAddress } from '../utils/site';

const labels = {
  ja: {
    summary: '自分の PC を、AI・保存・通信の個人クラウドにする基盤です。TC アプリから、その AI や保存先を使えます。',
    open: 'MISTL を見る',
  },
  en: {
    summary: 'Turns your own PC into a personal cloud for AI, storage and communication. TC apps can use its AI and storage.',
    open: 'Open MISTL',
  },
  zh: {
    summary: '把你自己的电脑变成 AI、存储和通信的个人云。TC 应用可以使用其中的 AI 和存储。',
    open: '打开 MISTL',
  },
};

export function mistlSearchText(locale: ReturnType<typeof getLocale>) {
  return `mistl ${labels[locale].summary}`.toLowerCase();
}

export function MistlIntro({ app }: { app?: RecommendedApp }) {
  const locale = getLocale();
  const text = labels[locale];
  const url = app && validateWebsiteAddress(app.url).url;

  return (
    <div class="mistl-intro" lang={locale}>
      <strong>MISTL</strong>
      <p>{text.summary}</p>
      <a href={url?.href ?? MISTL_URL} target="_blank" rel="noopener noreferrer">
        {text.open} →
      </a>
    </div>
  );
}
