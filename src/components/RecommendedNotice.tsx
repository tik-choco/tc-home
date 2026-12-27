import type { useRecommendedApps } from '../hooks/useRecommendedApps';
import { getLocale } from '../utils/locale';
import { recommendationLabels } from './recommendationLabels';

type Props = { recommendations: ReturnType<typeof useRecommendedApps> };

// Says that the listed apps are not the latest, and offers to try again.
export function RecommendedNotice({ recommendations }: Props) {
  const { status, savedAt, isRetrying, retry } = recommendations;
  if (status !== 'error') return null;
  const locale = getLocale();
  const labels = recommendationLabels[locale];

  return (
    <div class="recommend-notice" lang={locale}>
      <p role="status">
        {isRetrying
          ? labels.retrying
          : savedAt === null
            ? labels.builtInOnly
            : labels.savedList(new Date(savedAt).toLocaleDateString(locale, { dateStyle: 'medium' }))}
      </p>
      <button type="button" class="browse-add" aria-disabled={isRetrying} onClick={retry}>
        {labels.retry}
      </button>
    </div>
  );
}
