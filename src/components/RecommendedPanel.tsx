import { useEffect, useMemo, useState } from 'preact/hooks';
import { normalizeUrlKey, type Site } from '../utils/site';
import type { useRecommendedApps } from '../hooks/useRecommendedApps';
import { getLocale } from '../utils/locale';
import type { Purpose } from '../utils/appGuide';
import { filterRecommendedApps, listCategories, listPurposes } from '../utils/recommended';
import { splitMistl } from '../utils/mistl';
import { AddAppButton } from './AddAppButton';
import { MistlIntro, mistlSearchText } from './MistlIntro';
import { RecommendedAppMeta } from './RecommendedAppMeta';
import { recommendationLabels } from './recommendationLabels';
import { SiteIcon } from './SiteIcon';

type Props = {
  open: boolean;
  onClose: () => void;
  recommendations: ReturnType<typeof useRecommendedApps>;
  existingUrls: Set<string>;
  onAdd: (site: Site) => void;
};

export function RecommendedPanel({ open, onClose, recommendations, existingUrls, onAdd }: Props) {
  const { recommended, status, retry } = recommendations;
  const locale = getLocale();
  const labels = recommendationLabels[locale];
  const [query, setQuery] = useState('');

  const [category, setCategory] = useState<string | null>(null);
  const [purpose, setPurpose] = useState<Purpose | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCategory(null);
    setPurpose(null);
  }, [open]);

  const categories = useMemo(() => listCategories(recommended), [recommended]);
  const purposes = useMemo(() => listPurposes(recommended), [recommended]);
  const { mistl, rest } = useMemo(
    () => splitMistl([...recommended].sort((a, b) => b.addedAt - a.addedAt)),
    [recommended],
  );
  const filtered = useMemo(
    () => filterRecommendedApps(rest, query, category, purpose),
    [rest, query, category, purpose],
  );
  const showIntro = (!category && !purpose && mistlSearchText(locale).includes(query.trim().toLowerCase()))
    || (mistl !== undefined && filterRecommendedApps([mistl], query, category, purpose).length > 0);
  const registryCount = filtered.length + (mistl && showIntro ? 1 : 0);

  return (
    <div class={`modal-backdrop ${open ? 'open' : ''}`} onClick={onClose}>
      <div class="modal-card browse-open" onClick={(event) => event.stopPropagation()}>
        <div class="settings-header">
          <div lang={locale}>
            <h2>{labels.title}</h2>
            {status === 'ready' && <p class="subtle">{labels.count(registryCount)}</p>}
          </div>
          <button type="button" class="settings-close" onClick={onClose} aria-label={labels.close} lang={locale}>
            ×
          </button>
        </div>

        <div class="browse-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder={labels.search}
            aria-label={labels.search}
            lang={locale}
            value={query}
            onInput={(event) => setQuery((event.currentTarget as HTMLInputElement).value)}
          />
        </div>

        {status === 'ready' && purposes.length > 0 && (
          <div class="browse-categories browse-purposes" role="group" lang={locale} aria-label={labels.purposes}>
            {[null, ...purposes].map((item) => (
              <button
                key={item ?? ''}
                type="button"
                aria-pressed={purpose === item}
                onClick={() => setPurpose(item)}
              >
                {item ? labels.purpose[item] : labels.all}
              </button>
            ))}
          </div>
        )}

        {status === 'ready' && categories.length > 0 && (
          <div class="browse-categories" role="group" lang={locale} aria-label={labels.categories}>
            {[null, ...categories].map((item) => (
              <button
                key={item ?? ''}
                type="button"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                {item ?? labels.all}
              </button>
            ))}
          </div>
        )}

        <div class="browse-list">
          {showIntro && <MistlIntro app={mistl} />}
          {status === 'loading' ? (
            <p class="subtle recommend-empty" role="status" lang={locale}>{labels.loading}</p>
          ) : status === 'error' ? (
            <div class="recommend-empty" lang={locale}>
              <p class="subtle" role="alert">{labels.error}</p>
              <button type="button" class="browse-add" onClick={retry}>{labels.retry}</button>
            </div>
          ) : filtered.length === 0 && !showIntro ? (
            <p class="subtle recommend-empty" lang={locale}>
              {query ? labels.noMatch(query) : labels.noApps}
            </p>
          ) : (
            filtered.map((site) => {
              const added = existingUrls.has(normalizeUrlKey(site.url));
              return (
                <div key={site.id} class="browse-row">
                  <div class="browse-icon" aria-hidden="true">
                    <SiteIcon
                      site={site}
                      fallback={site.title.charAt(0).toUpperCase()}
                      fallbackClass="browse-icon-fallback"
                    />
                  </div>
                  <RecommendedAppMeta site={site} />
                  <AddAppButton title={site.title} added={added} onAdd={() => onAdd(site)} />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
