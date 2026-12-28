import { useEffect, useState } from 'preact/hooks';
import { parseRecommendedApps, withAppGuides, withBuiltInApps, withCurrentUrls, type RecommendedApp } from '../utils/recommended';
import { loadSavedCatalog, saveCatalog } from '../utils/recommendedCache';

const RECOMMENDED_URL = 'https://raw.githubusercontent.com/tik-choco/tc-registry/main/apps.json';
// A request that never answers must not hide the fallback list forever.
const TIMEOUT_MS = 10_000;

type Catalog = {
  recommended: RecommendedApp[];
  // 'error' still comes with apps: the last loaded list or the built-in ones.
  status: 'loading' | 'ready' | 'error';
  // When the listed apps were loaded, if they come from an earlier visit.
  savedAt: number | null;
};

const listed = (apps: RecommendedApp[]) => withAppGuides(withBuiltInApps(withCurrentUrls(apps)));

function fallbackCatalog(): Catalog {
  const saved = loadSavedCatalog();
  return { recommended: listed(saved?.apps ?? []), status: 'error', savedAt: saved?.savedAt ?? null };
}

async function fetchCatalog(signal: AbortSignal) {
  const res = await fetch(RECOMMENDED_URL, { signal });
  if (!res.ok) throw new Error(`Recommendations request failed (${res.status})`);
  return parseRecommendedApps(await res.json());
}

export function useRecommendedApps() {
  const [catalog, setCatalog] = useState<Catalog>({ recommended: [], status: 'loading', savedAt: null });
  const [attempt, setAttempt] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    let canceled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    fetchCatalog(controller.signal)
      .then((apps): Catalog => {
        if (!canceled) saveCatalog(apps);
        return { recommended: listed(apps), status: 'ready', savedAt: null };
      })
      .catch(fallbackCatalog)
      .then((next) => {
        clearTimeout(timer);
        if (canceled) return;
        setCatalog(next);
        setIsRetrying(false);
      });
    return () => {
      canceled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  // The fallback list stays usable while the retry is running.
  function retry() {
    if (isRetrying) return;
    setIsRetrying(true);
    setAttempt(attempt + 1);
  }

  return { ...catalog, isRetrying, retry };
}
