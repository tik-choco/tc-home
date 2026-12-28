import { AI_NEEDS, PURPOSES, findAppGuide, type AiNeed, type Purpose } from './appGuide';
import { currentUrl, normalizeUrlKey, type Site } from './site';

const LOCALES = ['en', 'ja', 'zh'] as const;
type Locale = (typeof LOCALES)[number];
type LocalizedText = string | Partial<Record<Locale, string>>;

// Optional catalog metadata, named after the Web App Manifest where possible.
// It is only ever shown or searched: it grants nothing, and is never saved
// with the user's sites.
export type RecommendedAppMetadata = {
  description?: LocalizedText;
  // What a first visit can try, shown under the description.
  firstRun?: LocalizedText;
  // Goals the app serves, used for the purpose filter in Discover.
  purposes?: Purpose[];
  // Whether an AI connection is needed: 'none', 'optional' or 'required'.
  ai?: AiNeed;
  categories?: string[];
  formats?: string[];
  integrations?: string[];
  mcp?: boolean;
  requirements?: string[];
};

export type RecommendedApp = Site & RecommendedAppMetadata;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function textList(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const items = value.map(text).filter((item) => item !== undefined);
  return items.length ? [...new Set(items)] : undefined;
}

function parseLocalized(value: unknown): LocalizedText | undefined {
  if (!isRecord(value)) return text(value);
  const entries = LOCALES.flatMap((locale) => {
    const localized = text(value[locale]);
    return localized ? [[locale, localized]] : [];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function hostnameOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function parseApp(value: unknown): RecommendedApp | null {
  if (!isRecord(value)) return null;
  const { url, title, id, hostname } = value;
  if (typeof url !== 'string' || !url || typeof title !== 'string') return null;

  // Copy known fields only, so anything else in the catalog is dropped here.
  const app: RecommendedApp = {
    id: typeof id === 'string' || typeof id === 'number' ? String(id) : url,
    url,
    title,
    hostname: typeof hostname === 'string' ? hostname : hostnameOf(url),
    addedAt: Number(value.addedAt) || 0,
  };

  const description = parseLocalized(value.description);
  if (description) app.description = description;
  const firstRun = parseLocalized(value.firstRun);
  if (firstRun) app.firstRun = firstRun;
  const purposes = textList(value.purposes)?.map((item) => item.toLowerCase())
    .filter((item): item is Purpose => (PURPOSES as readonly string[]).includes(item));
  if (purposes?.length) app.purposes = [...new Set(purposes)];
  if ((AI_NEEDS as readonly unknown[]).includes(value.ai)) app.ai = value.ai as AiNeed;
  const categories = textList(value.categories);
  if (categories) app.categories = [...new Set(categories.map((item) => item.toLowerCase()))];
  const formats = textList(value.formats);
  if (formats) app.formats = formats;
  const integrations = textList(value.integrations);
  if (integrations) app.integrations = integrations;
  if (typeof value.mcp === 'boolean') app.mcp = value.mcp;
  const requirements = textList(value.requirements);
  if (requirements) app.requirements = requirements;

  return app;
}

export function parseRecommendedApps(data: unknown): RecommendedApp[] {
  if (!Array.isArray(data)) throw new Error('Invalid recommendations catalog');
  return data.map(parseApp).filter((app) => app !== null);
}

// Lists moved apps under their current address.
export function withCurrentUrls(apps: RecommendedApp[]): RecommendedApp[] {
  return apps.map((app) => {
    const url = currentUrl(app.url);
    return url === app.url ? app : { ...app, url, hostname: hostnameOf(url) };
  });
}

// Apps listed even before the registry has them. A registry entry with the
// same address replaces the built-in one, keeping its text for any language
// the registry does not describe.
export const BUILT_IN_APPS: RecommendedApp[] = [
  {
    id: 'tc-guild',
    url: 'https://app.tik-choco.com/guild/',
    title: 'TC Guild',
    hostname: 'app.tik-choco.com',
    addedAt: Date.UTC(2026, 11, 7),
    description: {
      en: 'A peer-to-peer marketplace for AI model providers and users: find a listing, sign a contract, and connect to the model.',
      ja: 'AI モデルの提供者と利用者をつなぐ P2P マーケット。出品を探して契約し、そのモデルに接続できます。',
      zh: '连接 AI 模型提供者与使用者的 P2P 市场：查找上架的模型，签订合约后即可连接使用。',
    },
  },
  {
    id: 'tc-music',
    url: 'https://tik-choco.github.io/tc-music/',
    title: 'TC Music',
    hostname: 'tik-choco.github.io',
    addedAt: Date.UTC(2026, 11, 12),
    description: {
      en: 'Make music in your browser: generate songs with AI, layer recordings and audio files, and save the mix as an MP3.',
      ja: 'AI で曲を作り、録音や音声ファイルを重ねて、1 本の MP3 に保存できる音楽アプリ。',
      zh: '在浏览器中制作音乐：用 AI 生成歌曲，叠加录音和音频文件，并保存为一个 MP3。',
    },
  },
];

export function withBuiltInApps(apps: RecommendedApp[], builtIn = BUILT_IN_APPS): RecommendedApp[] {
  const byUrl = new Map(builtIn.map((app) => [normalizeUrlKey(app.url), app]));
  const listed = apps.map((app) => {
    const key = normalizeUrlKey(app.url);
    const own = byUrl.get(key);
    if (!own) return app;
    byUrl.delete(key);
    const { description } = app;
    if (typeof description === 'string') return app;
    if (typeof own.description === 'string') return description ? app : { ...app, description: own.description };
    return { ...app, description: { ...own.description, ...description } };
  });
  return [...listed, ...byUrl.values()];
}

function localize(value: LocalizedText | undefined, locale: Locale, fallback?: string) {
  if (typeof value === 'string') return value;
  return value?.[locale] ?? fallback ?? value?.en ?? value?.ja ?? value?.zh;
}

function mergeLocalized(own: LocalizedText | undefined, guide: Record<Locale, string> | undefined) {
  if (!guide || typeof own === 'string') return own;
  return { ...guide, ...own };
}

// Fills in what the registry leaves out from the built-in app guides. Text the
// registry gives wins for its languages; the guide covers the others.
export function withAppGuides(apps: RecommendedApp[], find = findAppGuide): RecommendedApp[] {
  return apps.map((app) => {
    const guide = find(app.url);
    if (!guide) return app;
    const merged: RecommendedApp = { ...app, purposes: app.purposes ?? guide.purposes, ai: app.ai ?? guide.ai };
    const description = mergeLocalized(app.description, guide.description);
    if (description) merged.description = description;
    const firstRun = mergeLocalized(app.firstRun, guide.firstRun);
    if (firstRun) merged.firstRun = firstRun;
    return merged;
  });
}

// `fallback` is the app's built-in text, preferred over another language.
export function describeApp(app: RecommendedApp, locale: Locale, fallback?: string) {
  return localize(app.description, locale, fallback);
}

export function firstRunOf(app: RecommendedApp, locale: Locale) {
  return localize(app.firstRun, locale);
}

export function listPurposes(apps: RecommendedApp[]) {
  const used = new Set(apps.flatMap((app) => app.purposes ?? []));
  return PURPOSES.filter((purpose) => used.has(purpose));
}

export function listCategories(apps: RecommendedApp[]) {
  return [...new Set(apps.flatMap((app) => app.categories ?? []))].sort();
}

function allTexts(value: LocalizedText | undefined) {
  return typeof value === 'string' ? [value] : Object.values(value ?? {});
}

export function filterRecommendedApps(
  apps: RecommendedApp[],
  query: string,
  category: string | null,
  purpose: Purpose | null = null,
) {
  const needle = query.trim().toLowerCase();
  return apps.filter((app) => {
    if (category && !app.categories?.includes(category)) return false;
    if (purpose && !app.purposes?.includes(purpose)) return false;
    if (!needle) return true;
    return [app.title, app.hostname, ...allTexts(app.description), ...allTexts(app.firstRun), ...(app.categories ?? [])]
      .some((value) => value.toLowerCase().includes(needle));
  });
}

// The saved shape of a user's site, without any catalog metadata.
export function toSite(app: Site, id: string, addedAt: number): Site {
  return { id, url: app.url, title: app.title, hostname: app.hostname, addedAt };
}
