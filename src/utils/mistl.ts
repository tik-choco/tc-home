import type { RecommendedApp } from './recommended';
import { normalizeUrlKey } from './site';

// Fallback entry point, used until the registry lists MISTL itself.
export const MISTL_URL = 'https://github.com/tik-choco/mistl';
const mistlUrlKey = normalizeUrlKey(MISTL_URL);

function isMistlApp(app: RecommendedApp) {
  return app.title.trim().toLowerCase() === 'mistl' || normalizeUrlKey(app.url) === mistlUrlKey;
}

export function splitMistl(apps: RecommendedApp[]) {
  return {
    mistl: apps.find(isMistlApp),
    rest: apps.filter((app) => !isMistlApp(app)),
  };
}
