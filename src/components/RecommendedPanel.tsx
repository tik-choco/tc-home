import { useEffect, useMemo, useState } from 'preact/hooks';
import { normalizeUrlKey, type Site } from '../utils/site';
import type { useRecommendedApps } from '../hooks/useRecommendedApps';
import { getLocale } from '../utils/locale';
import { filterRecommendedApps, listCategories } from '../utils/recommended';
import { splitMistl } from '../utils/mistl';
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

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCategory(null);
  }, [open]);

  const categories = useMemo(() => listCategories(recommended), [recommended]);
  const { mistl, rest } = useMemo(
    () => splitMistl([...recommended].sort((a, b) => b.addedAt - a.addedAt)),
    [recommended],
  );
  const filtered = useMemo(() => filterRecommendedApps(rest, query, category), [rest, query, category]);
  const showIntro = (!category && mistlSearchText(locale).includes(query.trim().toLowerCase()))
    || (mistl !== undefined && filterRecommendedApps([mistl], query, category).length > 0);
  const registryCount = filtered.length + (mistl && showIntro ? 1 : 0);

  return (
    <div class={`modal-backdrop ${open ? 'open' : ''}`} onClick={onClose}>
      <div class="modal-card browse-open" onClick={(event) => event.stopPropagation()}>
        <div class="settings-header">
          <div>
            <h2>Discover</h2>
            {status === 'ready' && (
              <p class="subtle">
                {registryCount} app{registryCount === 1 ? '' : 's'} in the registry
              </p>
            )}
          </div>
          <button type="button" class="settings-close" onClick={onClose} aria-label="Close">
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
            placeholder="Search apps…"
            value={query}
            onInput={(event) => setQuery((event.currentTarget as HTMLInputElement).value)}
          />
        </div>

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
            <p class="subtle recommend-empty">
              {query ? `“${query}” に一致するアプリはありません。` : 'アプリが見つかりません。'}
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
                  <button
                    type="button"
                    class={`browse-add ${added ? 'is-added' : ''}`}
                    disabled={added}
                    aria-label={added ? `${site.title} (追加済み)` : `${site.title} を追加`}
                    onClick={() => onAdd(site)}
                  >
                    {added ? (
                      <>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Added
                      </>
                    ) : (
                      <>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        Add
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
