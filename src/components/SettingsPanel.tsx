import { useEffect, useRef, useState } from 'preact/hooks';
import { getLocale } from '../utils/locale';
import { buildHomeExport, homeExportFilename, parseHomeExport } from '../utils/homeExport';
import type { Settings } from '../utils/settings';
import type { Site } from '../utils/site';
import { storage_add } from '@tik-choco/mistlib-web';
import { getMistNode } from '../utils/mist';
import { requestOnboarding } from '../lib/onboarding';
import type { ThemeMode, TileStyle } from '../hooks/useSettings';

type Props = {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  backgroundUrl: string;
  previewUrl: string;
  tileStyle: TileStyle;
  accentColor: string;
  onThemeChange: (next: ThemeMode) => void;
  onBackgroundUrlChange: (url: string) => void;
  onResetBackground: () => void;
  onUploadBackground: (url: string) => void;
  onTileStyleChange: (next: TileStyle) => void;
  onAccentColorChange: (next: string) => void;
  sites: Site[];
  settings: Settings;
  onReplaceSites: (next: Site[]) => void;
  onReplaceSettings: (next: Settings) => void;
};

const transferLabels = {
  ja: {
    title: 'データの書き出し / 読み込み',
    hint: 'ショートカット（並び順を含む）と設定を JSON ファイルに保存し、別の場所で読み込めます。',
    export: '書き出す',
    import: '読み込む',
    confirm: (count: number, current: number) =>
      `ファイルのショートカット ${count} 件で、現在の ${current} 件を置き換えます。設定も上書きされます。よろしいですか？`,
    exported: '書き出しました。',
    imported: (count: number) => `${count} 件のショートカットと設定を読み込みました。`,
    mist: '背景画像は P2P ストレージを参照しています。画像そのものはファイルに含まれないため、別の環境では表示されないことがあります。',
    errors: {
      'invalid-json': 'JSON として読み取れないファイルです。',
      'wrong-format': 'TC Home の書き出しファイルではありません。',
      'unsupported-version': 'このファイルの形式のバージョンには対応していません。',
      'no-data': '読み込めるデータがありません。',
      read: 'ファイルを読み込めませんでした。',
    },
  },
  en: {
    title: 'Export / import data',
    hint: 'Save your shortcuts (including their order) and settings to a JSON file, then import it elsewhere.',
    export: 'Export',
    import: 'Import',
    confirm: (count: number, current: number) =>
      `Replace your current shortcuts (${current}) with the ones in this file (${count})? Settings will be overwritten too.`,
    exported: 'Exported.',
    imported: (count: number) => `Imported settings and shortcuts (${count}).`,
    mist: 'The background refers to P2P storage. The image itself is not in the file, so it may not appear elsewhere.',
    errors: {
      'invalid-json': 'This file is not valid JSON.',
      'wrong-format': 'This is not a TC Home export file.',
      'unsupported-version': 'This export file version is not supported.',
      'no-data': 'There is no data to import.',
      read: 'Could not read the file.',
    },
  },
  zh: {
    title: '导出 / 导入数据',
    hint: '将快捷方式（含排列顺序）和设置保存为 JSON 文件，可在其他地方导入。',
    export: '导出',
    import: '导入',
    confirm: (count: number, current: number) =>
      `要用文件中的 ${count} 个快捷方式替换当前的 ${current} 个吗？设置也会被覆盖。`,
    exported: '已导出。',
    imported: (count: number) => `已导入 ${count} 个快捷方式和设置。`,
    mist: '背景图片引用的是 P2P 存储。文件中不包含图片本身，在其他环境中可能无法显示。',
    errors: {
      'invalid-json': '该文件不是有效的 JSON。',
      'wrong-format': '这不是 TC Home 的导出文件。',
      'unsupported-version': '不支持此导出文件的版本。',
      'no-data': '没有可导入的数据。',
      read: '无法读取文件。',
    },
  },
};

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'ライト' },
  { value: 'dark', label: 'ダーク' },
  { value: 'auto', label: '自動' },
];

const TILE_STYLE_OPTIONS: { value: TileStyle; label: string }[] = [
  { value: 'standard', label: '標準' },
  { value: 'frosted', label: 'くもりガラス' },
];

const ACCENT_PRESETS: { value: string; label: Record<ReturnType<typeof getLocale>, string> }[] = [
  { value: '', label: { ja: 'ティール', en: 'Teal', zh: '蓝绿色' } },
  { value: '#2563eb', label: { ja: 'ブルー', en: 'Blue', zh: '蓝色' } },
  { value: '#7c3aed', label: { ja: 'パープル', en: 'Purple', zh: '紫色' } },
  { value: '#db2777', label: { ja: 'ピンク', en: 'Pink', zh: '粉色' } },
  { value: '#ea580c', label: { ja: 'オレンジ', en: 'Orange', zh: '橙色' } },
  { value: '#16a34a', label: { ja: 'グリーン', en: 'Green', zh: '绿色' } },
];

const DEFAULT_ACCENT_HEX = '#0d9488';

function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.4M12 19.1v2.4M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z" />
    </svg>
  );
}

function AutoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

function themeIcon(value: ThemeMode) {
  if (value === 'light') return <SunIcon />;
  if (value === 'dark') return <MoonIcon />;
  return <AutoIcon />;
}

export function SettingsPanel({
  open,
  onClose,
  theme,
  backgroundUrl,
  previewUrl,
  tileStyle,
  accentColor,
  onThemeChange,
  onBackgroundUrlChange,
  onResetBackground,
  onUploadBackground,
  onTileStyleChange,
  onAccentColorChange,
  sites,
  settings,
  onReplaceSites,
  onReplaceSettings,
}: Props) {
  const locale = getLocale();
  const transfer = transferLabels[locale];
  const importInput = useRef<HTMLInputElement>(null);
  const [transferMessage, setTransferMessage] = useState('');

  useEffect(() => {
    if (!open) setTransferMessage('');
  }, [open]);

  const handleExport = () => {
    const now = Date.now();
    const data = buildHomeExport(sites, settings, now);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = homeExportFilename(now);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Revoking in the same task can cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setTransferMessage(
      settings.backgroundUrl.startsWith('mist:') ? `${transfer.exported} ${transfer.mist}` : transfer.exported,
    );
  };

  const handleImport = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setTransferMessage('');

    let text: string;
    try {
      text = await file.text();
    } catch {
      setTransferMessage(transfer.errors.read);
      return;
    } finally {
      // Lets the same file be picked again.
      input.value = '';
    }

    const result = parseHomeExport(text);
    if (!result.ok) {
      setTransferMessage(transfer.errors[result.error]);
      return;
    }
    if (!window.confirm(transfer.confirm(result.sites.length, sites.length))) return;

    onReplaceSites(result.sites);
    onReplaceSettings(result.settings);
    const done = transfer.imported(result.sites.length);
    setTransferMessage(result.warnings.includes('mist-background') ? `${done} ${transfer.mist}` : done);
  };

  const handleFileChange = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      await getMistNode();
      const buffer = await file.arrayBuffer();
      const data = new Uint8Array(buffer);
      const cid = await storage_add(file.name, data);
      onUploadBackground(`mist:${cid}`);
    } catch (e) {
      console.error('Failed to upload to mist storage:', e);
    }
  };

  return (
    <div class={`modal-backdrop ${open ? 'open' : ''}`} onClick={onClose}>
      <div class="modal-card" onClick={(event) => event.stopPropagation()}>
        <div class="settings-header">
          <div>
            <h2>Settings</h2>
            <p class="subtle">Customize theme and background</p>
          </div>

          <button type="button" class="settings-close" onClick={onClose} lang={locale} aria-label={{ ja: '設定を閉じる', en: 'Close settings', zh: '关闭设置' }[locale]}>
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div class="settings-section">
          <div class="settings-row">
            <span class="settings-label">テーマ</span>
            <div class="theme-switch" role="group" aria-label="テーマを選択">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={theme === option.value}
                  onClick={() => onThemeChange(option.value)}
                >
                  {themeIcon(option.value)}
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div class="settings-row">
            <span class="settings-label">アイコンの背景</span>
            <div class="theme-switch" role="group" aria-label="アイコンの背景スタイルを選択">
              {TILE_STYLE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={tileStyle === option.value}
                  onClick={() => onTileStyleChange(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p class="subtle">背景画像の上でアイコンと文字を読みやすくするスタイルを選べます</p>
          </div>

          <div class="settings-row">
            <span class="settings-label">アクセントカラー</span>
            <div class="accent-swatches" role="group" aria-label="アクセントカラーを選択">
              {ACCENT_PRESETS.map((preset) => {
                const selected = accentColor === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    class="accent-swatch"
                    style={`background: ${preset.value || DEFAULT_ACCENT_HEX};`}
                    aria-pressed={selected}
                    lang={locale}
                    aria-label={preset.label[locale]}
                    onClick={() => onAccentColorChange(preset.value)}
                  />
                );
              })}
              <input
                type="color"
                aria-label="アクセントカラーを自由選択"
                value={accentColor || DEFAULT_ACCENT_HEX}
                onInput={(event) =>
                  onAccentColorChange((event.currentTarget as HTMLInputElement).value)
                }
              />
            </div>
            {accentColor ? (
              <button type="button" class="link-reset" onClick={() => onAccentColorChange('')}>
                既定に戻す
              </button>
            ) : null}
          </div>

          <div class="settings-row">
            <label class="settings-label" for="background-url">
              Background image URL
            </label>
            <input
              id="background-url"
              type="text"
              value={backgroundUrl}
              placeholder="https://example.com/photo.jpg"
              onInput={(event) =>
                onBackgroundUrlChange((event.currentTarget as HTMLInputElement).value)
              }
            />
          </div>

          <div class="settings-row">
            <label class="settings-label" for="background-upload">
              Upload image
            </label>
            <input
              id="background-upload"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
            />
          </div>

          {backgroundUrl ? (
            <div class="settings-row">
              <button type="button" class="danger" onClick={onResetBackground}>
                Reset background
              </button>
            </div>
          ) : null}
        </div>

        <div class="settings-section" lang={locale}>
          <div class="settings-row">
            <span class="settings-label">{transfer.title}</span>
            <p class="subtle">{transfer.hint}</p>
            <div class="sync-actions">
              <button type="button" onClick={handleExport}>
                {transfer.export}
              </button>
              <button type="button" onClick={() => importInput.current?.click()}>
                {transfer.import}
              </button>
            </div>
            <input
              ref={importInput}
              type="file"
              accept=".json,application/json"
              aria-label={transfer.import}
              hidden
              onChange={handleImport}
            />
            <p class="subtle" role="status">{transferMessage}</p>
          </div>
        </div>

        <div class="settings-section">
          <div class="settings-row">
            <label class="settings-label">チュートリアル</label>
            <button
              type="button"
              onClick={() => {
                requestOnboarding();
                onClose();
              }}
            >
              チュートリアルをもう一度見る
            </button>
          </div>
        </div>

        {previewUrl ? (
          <div class="preview-wrap">
            <div class="preview-head">Preview</div>
            <div class="preview" style={`background-image: url(${previewUrl});`} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
