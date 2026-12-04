import { useEffect, useRef } from 'preact/hooks';
import { getLocale } from '../utils/locale';
import { addPanelLabels } from './addPanelLabels';
type Props = {
  open: boolean;
  style?: Record<string, string | number> | null;
  url: string;
  title: string;
  message: string;
  addressError?: 'empty' | 'invalid';
  isFetching: boolean;
  onClose: () => void;
  onUrlChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onSave: () => void;
};

const addressErrors = {
  ja: {
    empty: 'ウェブサイトのアドレスを入力してください。',
    invalid: 'example.com のように、正しいウェブサイトのアドレスを入力してください。',
  },
  en: {
    empty: 'Enter a website address.',
    invalid: 'Enter a valid website address, such as example.com.',
  },
  zh: {
    empty: '请输入网站地址。',
    invalid: '请输入有效的网站地址，例如 example.com。',
  },
};

export function AddPanel({
  open,
  style,
  url,
  title,
  message,
  addressError,
  isFetching,
  onClose,
  onUrlChange,
  onTitleChange,
  onSave,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !panelRef.current) return;

    let cancelled = false;
    const animations = panelRef.current.getAnimations();
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) urlRef.current?.focus({ preventScroll: true });
    });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const locale = getLocale();
  const labels = addPanelLabels[locale];
  const error = open && addressError ? addressErrors[locale][addressError] : '';

  return (
    <div class={`add-panel-backdrop ${open ? 'open' : ''}`} onClick={onClose}>
      <div
        ref={panelRef}
        class={`add-panel ${open ? 'open' : ''}`}
        style={style ?? undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <div class="add-card">
          <button type="button" class="add-card-close" onClick={onClose} lang={locale} aria-label={{ ja: '追加パネルを閉じる', en: 'Close add panel', zh: '关闭添加面板' }[locale]}>
            <span aria-hidden="true">×</span>
          </button>
          <label for="site-url" lang={locale}>
            {labels.url}
          </label>
          <div class="add-row">
            <input
              ref={urlRef}
              id="site-url"
              type="url"
              value={url}
              placeholder="https://example.com"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'site-url-error' : undefined}
              onInput={(event) => onUrlChange((event.currentTarget as HTMLInputElement).value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !isFetching) onSave();
              }}
            />
          </div>
          <label for="site-title" lang={locale}>
            {labels.title}
          </label>
          <div class="add-row">
            <input
              id="site-title"
              type="text"
              value={title}
              placeholder={labels.titlePlaceholder}
              onInput={(event) => onTitleChange((event.currentTarget as HTMLInputElement).value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !isFetching) onSave();
              }}
            />
          </div>
          <div id="site-url-error" class={error ? 'hint' : undefined} role="alert" lang={locale}>
            {error}
          </div>
          {!error && <p class="hint">{message}</p>}
          <div class="add-actions">
            <button type="button" class="ghost" onClick={onClose}>
              キャンセル
            </button>
            <button type="button" onClick={onSave} class="primary" disabled={isFetching}>
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
