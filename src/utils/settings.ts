// Settings shape, defaults and migration. Pure, so the export/import code and
// its tests can use it without loading mistlib.

export type ThemeMode = 'light' | 'dark' | 'auto';

export type TileStyle = 'standard' | 'frosted';

export type Settings = {
  theme: ThemeMode;
  backgroundUrl: string;
  tileStyle: TileStyle;
  accentColor: string;
};

export const defaultSettings: Settings = {
  theme: 'auto',
  backgroundUrl: '',
  tileStyle: 'standard',
  accentColor: '',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

// Reads settings written by an older build (a plain `darkMode: boolean`
// instead of the light/dark/auto `theme` field) and carries the user's
// existing explicit choice forward so upgrading doesn't flip anyone's theme.
export function migrateSettings(raw: unknown): Settings {
  if (!raw || typeof raw !== 'object') return defaultSettings;
  const value = raw as Record<string, unknown>;
  const backgroundUrl = typeof value.backgroundUrl === 'string' ? value.backgroundUrl : '';
  const tileStyle: TileStyle =
    value.tileStyle === 'standard' || value.tileStyle === 'frosted' ? value.tileStyle : 'standard';
  const accentColor =
    typeof value.accentColor === 'string' && HEX_COLOR_RE.test(value.accentColor) ? value.accentColor : '';

  if (value.theme === 'light' || value.theme === 'dark' || value.theme === 'auto') {
    return { theme: value.theme, backgroundUrl, tileStyle, accentColor };
  }
  if (typeof value.darkMode === 'boolean') {
    return { theme: value.darkMode ? 'dark' : 'light', backgroundUrl, tileStyle, accentColor };
  }
  return { ...defaultSettings, backgroundUrl, tileStyle, accentColor };
}
