import { getLocale } from '../utils/locale';
import { describeApp, type RecommendedApp } from '../utils/recommended';

export function RecommendedAppMeta({ site }: { site: RecommendedApp }) {
  const description = describeApp(site, getLocale());

  return (
    <div class="browse-meta">
      <strong>{site.title}</strong>
      {description && <span class="browse-description" title={description}>{description}</span>}
      <span>{site.hostname}</span>
    </div>
  );
}
