import { useEffect, useState } from 'preact/hooks';
import { type RecommendedApp } from '../components/RecommendedAppMeta';

const RECOMMENDED_URL = 'https://raw.githubusercontent.com/tik-choco/tc-registry/main/apps.json';

export function useRecommendedApps() {
  const [recommended, setRecommended] = useState<RecommendedApp[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let canceled = false;
    fetch(RECOMMENDED_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Recommendations request failed (${res.status})`);
        return res.json();
      })
      .then((data: RecommendedApp[]) => {
        if (canceled) return;
        if (!Array.isArray(data)) throw new Error('Invalid recommendations catalog');
        setRecommended(data);
        setStatus('ready');
      })
      .catch(() => {
        if (!canceled) setStatus('error');
      });
    return () => {
      canceled = true;
    };
  }, [attempt]);

  function retry() {
    setStatus('loading');
    setAttempt(attempt + 1);
  }

  return { recommended, status, retry };
}
