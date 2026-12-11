import { getLocale } from '../utils/locale';
import { describeApp, firstRunOf, type RecommendedApp } from '../utils/recommended';
import { recommendationLabels } from './recommendationLabels';

export function RecommendedAppMeta({ site }: { site: RecommendedApp }) {
  const locale = getLocale();
  const labels = recommendationLabels[locale];
  const description = describeApp(site, locale);
  const firstRun = firstRunOf(site, locale);
  const purposes = site.purposes ?? [];

  return (
    <div class="browse-meta">
      <strong>{site.title}</strong>
      {description && <span class="browse-description" title={description}>{description}</span>}
      {firstRun && (
        <span class="browse-first-run" title={firstRun}>
          <span lang={locale}>{labels.firstRun}: </span>
          {firstRun}
        </span>
      )}
      {(site.ai || purposes.length > 0) && (
        <span class="browse-tags" lang={locale}>
          {site.ai && (
            <span class={`browse-tag browse-ai is-${site.ai}`} title={labels.aiHint[site.ai]}>
              {labels.ai[site.ai]}
            </span>
          )}
          {purposes.map((purpose) => (
            <span key={purpose} class="browse-tag">{labels.purpose[purpose]}</span>
          ))}
        </span>
      )}
      <span class="browse-host">{site.hostname}</span>
    </div>
  );
}
