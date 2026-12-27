import { parseRecommendedApps, type RecommendedApp } from './recommended';

// The last catalog the registry returned, shown when it cannot be reached.
// Kept apart from the user's sites and never synced or exported.
const CACHE_KEY = 'tc-home-recommended-cache';

export type SavedCatalog = { apps: RecommendedApp[]; savedAt: number };

export function loadSavedCatalog(): SavedCatalog | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { apps?: unknown; savedAt?: unknown } | null;
    const savedAt = saved?.savedAt;
    // Rejects anything that cannot be shown as a date.
    if (typeof savedAt !== 'number' || Number.isNaN(new Date(savedAt).getTime())) return null;
    const apps = parseRecommendedApps(saved?.apps);
    return apps.length ? { apps, savedAt } : null;
  } catch {
    return null;
  }
}

export function saveCatalog(apps: RecommendedApp[], savedAt = Date.now()) {
  // An empty catalog is no help offline, so keep the previous one.
  if (!apps.length) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt, apps }));
  } catch {
    // Storage unavailable or full: only the built-in apps remain offline.
  }
}
