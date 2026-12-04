import { useEffect, useState } from 'preact/hooks';
import { addPanelMessages } from '../components/addPanelMessages';
import { getLocale } from '../utils/locale';

export type UseAutoTitleParams = {
  url: string;
  isEnabled: boolean;
  titleInput: string;
  onTitle: (value: string) => void;
  onMessage: (message: string) => void;
};

export function useAutoTitle({ url, isEnabled, titleInput, onTitle, onMessage }: UseAutoTitleParams) {
  const [isFetching, setIsFetching] = useState(false);
  const [lastFetchedUrl, setLastFetchedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isEnabled) {
      setLastFetchedUrl(null);
      setIsFetching(false);
      return;
    }

    if (!url.trim() || titleInput.trim() || url === lastFetchedUrl) {
      setIsFetching(false);
      return;
    }

    const messages = addPanelMessages[getLocale()];
    let canceled = false;
    const controller = new AbortController();

    setIsFetching(true);
    onMessage(messages.fetchingTitle);

    fetch(url, { method: 'GET', signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('bad response');
        return res.text();
      })
      .then((text) => {
        if (canceled) return;
        const match = text.match(/<title[^>]*>([^<]*)<\/title>/i);
        const title = match ? match[1].trim() : null;
        setLastFetchedUrl(url);
        if (title) {
          onTitle(title);
          onMessage(messages.titleFilled);
        } else {
          onMessage(messages.titleFailed);
        }
      })
      .catch(() => {
        if (canceled) return;
        setLastFetchedUrl(url);
        onMessage(messages.titleFailed);
      })
      .finally(() => {
        if (canceled) return;
        setIsFetching(false);
      });

    return () => {
      canceled = true;
      controller.abort();
    };
  }, [url, isEnabled, titleInput, lastFetchedUrl, onMessage, onTitle]);

  return { isFetching };
}
