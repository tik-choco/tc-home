import { getLocale } from '../utils/locale';
import { recommendationLabels } from './recommendationLabels';

type Props = {
  title: string;
  added: boolean;
  onAdd: () => void;
};

// The Add / Added button on a recommended app, labelled in the page language.
export function AddAppButton({ title, added, onAdd }: Props) {
  const locale = getLocale();
  const labels = recommendationLabels[locale];
  return (
    <button
      type="button"
      class={`browse-add ${added ? 'is-added' : ''}`}
      disabled={added}
      lang={locale}
      aria-label={added ? labels.appAdded(title) : labels.addApp(title)}
      onClick={onAdd}
    >
      {added ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      )}
      {added ? labels.added : labels.add}
    </button>
  );
}
