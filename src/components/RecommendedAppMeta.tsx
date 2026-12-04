import { getLocale } from '../utils/locale';
import { type Site } from '../utils/site';

type LocalizedDescription = Record<ReturnType<typeof getLocale>, string>;

export type RecommendedApp = Site & {
  description?: string | Partial<LocalizedDescription>;
};

const firstActions: ReadonlyMap<string, LocalizedDescription> = new Map([
  ['tc note', {
    ja: '新しいノートを作って、アイデアを書き留める。',
    en: 'Create a note to jot down an idea.',
    zh: '新建笔记，记下一个想法。',
  }],
  ['tc avatar', {
    ja: 'VRMファイルを開いて、3Dアバターをプレビューする。',
    en: 'Open a VRM file to preview a 3D avatar.',
    zh: '打开 VRM 文件，预览 3D 虚拟形象。',
  }],
  ['tc translate', {
    ja: '文章を貼り付けて、別の言語に翻訳する。',
    en: 'Paste text to translate it into another language.',
    zh: '粘贴文本，将它翻译成另一种语言。',
  }],
]);

export function RecommendedAppMeta({ site }: { site: RecommendedApp }) {
  const locale = getLocale();
  const description = typeof site.description === 'string' ? site.description : site.description?.[locale];
  const firstAction = description?.trim() || firstActions.get(site.title.trim().toLowerCase())?.[locale];

  return (
    <div class="browse-meta">
      <strong>{site.title}</strong>
      {firstAction && <span class="browse-description">{firstAction}</span>}
      <span>{site.hostname}</span>
    </div>
  );
}
