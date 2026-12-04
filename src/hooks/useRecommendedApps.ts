import { useEffect, useState } from 'preact/hooks';
import { type RecommendedApp } from '../components/RecommendedAppMeta';

const RECOMMENDED_URL = 'https://raw.githubusercontent.com/tik-choco/tc-registry/main/apps.json';

export function useRecommendedApps() {
  const [recommended, setRecommended] = useState<RecommendedApp[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let canceled = false;
    fetch(RECOMMENDED_URL)
      .then((res) => res.json())
      .then((data: RecommendedApp[]) => {
        if (canceled || !Array.isArray(data)) return;
        setRecommended(data);
      })
      .catch(() => {
        /* ignore */
      })
      .finally(() => {
        if (!canceled) setIsLoading(false);
      });
    return () => {
      canceled = true;
    };
  }, []);

  return { recommended, isLoading };
}
