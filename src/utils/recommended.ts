import { normalizeUrlKey, type Site } from './site';

const LOCALES = ['en', 'ja', 'zh'] as const;
type Locale = (typeof LOCALES)[number];

// Optional catalog metadata, named after the Web App Manifest where possible.
// It is only ever shown or searched: it grants nothing, and is never saved
// with the user's sites.
export type RecommendedAppMetadata = {
  description?: string | Partial<Record<Locale, string>>;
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

function parseDescription(value: unknown): RecommendedAppMetadata['description'] {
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

  const description = parseDescription(value.description);
  if (description) app.description = description;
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

// `fallback` is the app's built-in text, preferred over another language.
export function describeApp(app: RecommendedApp, locale: Locale, fallback?: string) {
  const { description } = app;
  if (typeof description === 'string') return description;
  return description?.[locale] ?? fallback ?? description?.en ?? description?.ja ?? description?.zh;
}

export function listCategories(apps: RecommendedApp[]) {
  return [...new Set(apps.flatMap((app) => app.categories ?? []))].sort();
}

export function filterRecommendedApps(apps: RecommendedApp[], query: string, category: string | null) {
  const needle = query.trim().toLowerCase();
  return apps.filter((app) => {
    if (category && !app.categories?.includes(category)) return false;
    if (!needle) return true;
    const { description } = app;
    const descriptions = typeof description === 'string' ? [description] : Object.values(description ?? {});
    return [app.title, app.hostname, ...descriptions, ...(app.categories ?? [])]
      .some((value) => value.toLowerCase().includes(needle));
  });
}

// The saved shape of a user's site, without any catalog metadata.
export function toSite(app: Site, id: string, addedAt: number): Site {
  return { id, url: app.url, title: app.title, hostname: app.hostname, addedAt };
}
