// Versioned file format for moving the personal HOME data (shortcuts in tile
// order, and settings) between origins. Pure: no storage, DOM or network.
import { migrateSettings, type Settings } from './settings';
import { normalizeUrlKey, safeHostname, type Site } from './site';

const FORMAT = 'tc-home-export';
const VERSION = 1;
const BYTE_ORDER_MARK = 0xfeff;

export type HomeExport = {
  format: typeof FORMAT;
  version: typeof VERSION;
  exportedAt: number;
  sites: Site[];
  settings: Settings;
};

export type HomeImportError = 'invalid-json' | 'wrong-format' | 'unsupported-version' | 'no-data';
export type HomeImportWarning = 'mist-background';

export type HomeImportResult =
  | { ok: true; sites: Site[]; settings: Settings; warnings: HomeImportWarning[] }
  | { ok: false; error: HomeImportError };

export function buildHomeExport(sites: Site[], settings: Settings, now = Date.now()): HomeExport {
  return { format: FORMAT, version: VERSION, exportedAt: now, sites, settings };
}

export function homeExportFilename(now = Date.now()) {
  const date = new Date(now);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `tc-home-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWebUrl(value: string) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

// crypto.randomUUID only exists in secure contexts.
function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `site-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function parseSites(values: unknown[]): Site[] {
  const urls = new Set<string>();
  const ids = new Set<string>();
  const sites: Site[] = [];

  for (const value of values) {
    if (!isRecord(value) || typeof value.url !== 'string' || !isWebUrl(value.url)) continue;
    const key = normalizeUrlKey(value.url);
    if (urls.has(key)) continue;
    urls.add(key);

    // Tiles are keyed, edited and removed by id, so it must be unique.
    const id = typeof value.id === 'string' && value.id && !ids.has(value.id) ? value.id : newId();
    ids.add(id);
    const hostname = safeHostname(value.url);
    sites.push({
      id,
      url: value.url,
      title: typeof value.title === 'string' && value.title ? value.title : hostname,
      hostname,
      addedAt: typeof value.addedAt === 'number' && Number.isFinite(value.addedAt) ? value.addedAt : Date.now(),
    });
  }

  return sites;
}

export function parseHomeExport(text: string): HomeImportResult {
  let data: unknown;
  try {
    // Some editors add a byte order mark, which JSON.parse rejects.
    data = JSON.parse(text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }

  if (!isRecord(data) || data.format !== FORMAT) return { ok: false, error: 'wrong-format' };
  if (data.version !== VERSION) return { ok: false, error: 'unsupported-version' };
  // Importing replaces everything, so a partial file must not wipe either half.
  if (!Array.isArray(data.sites) || !isRecord(data.settings)) return { ok: false, error: 'no-data' };

  const sites = parseSites(data.sites);
  if (data.sites.length > 0 && sites.length === 0) return { ok: false, error: 'no-data' };

  const settings = migrateSettings(data.settings);
  const warnings: HomeImportWarning[] = settings.backgroundUrl.startsWith('mist:') ? ['mist-background'] : [];
  return { ok: true, sites, settings, warnings };
}
