import { useEffect, useRef, useState } from 'preact/hooks';
import type { Site } from '../utils/site';

const STORAGE_KEY = 'tc-home-sites';

async function requestPersistentStorage() {
  try {
    const storage = globalThis.navigator?.storage;
    if (await storage?.persisted?.() === false) {
      await storage?.persist?.();
    }
  } catch {
    // Persistence is optional and must not interfere with saving shortcuts.
  }
}

export function useSites() {
  const persistence = useRef<'idle' | 'pending' | 'attempted'>('idle');
  const [sites, setSites] = useState<Site[]>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    try {
      const parsed = JSON.parse(raw) as Site[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });


  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sites));
      if (persistence.current === 'pending' && sites.length > 0) {
        persistence.current = 'attempted';
        void requestPersistentStorage();
      }
    } catch {
      // Storage full (likely another app's data) — the new tile list
      // still renders, it just won't survive a reload until space frees up.
    }
  }, [sites]);

  const addSite = (site: Site) => {
    if (persistence.current === 'idle') persistence.current = 'pending';
    setSites((current) => [site, ...current]);
  };

  const updateSite = (id: string, partial: Partial<Site>) => {
    setSites((current) =>
      current.map((site) => (site.id === id ? { ...site, ...partial } : site)),
    );
  };

  const removeSite = (id: string) => {
    setSites((current) => current.filter((site) => site.id !== id));
  };

  const replaceSites = (next: Site[]) => {
    setSites(next);
  };

  return {
    sites,
    addSite,
    updateSite,
    removeSite,
    replaceSites,
  };
}
