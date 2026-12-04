import { getLocale } from '../utils/locale';
import { useMemo } from 'preact/hooks';
import type { Ref } from 'preact';
import { normalizeUrlKey, type Site } from '../utils/site';
import type { useRecommendedApps } from '../hooks/useRecommendedApps';
import { AppTile } from './AppTile';
import { RecommendedPanel } from './RecommendedPanel';
import { SystemIconTile } from './SystemIconTile';

const toolbarLabels = {
  ja: { toolbar: 'システム操作', discover: 'アプリを探す', settings: '設定', sync: '同期', edit: '編集', done: '編集を終了' },
  en: { toolbar: 'System controls', discover: 'Discover', settings: 'Settings', sync: 'Sync', edit: 'Edit', done: 'Done editing' },
  zh: { toolbar: '系统操作', discover: '发现应用', settings: '设置', sync: '同步', edit: '编辑', done: '完成编辑' },
};

type Props = {
  apps: Site[];
  sites: Site[];
  recommendations: ReturnType<typeof useRecommendedApps>;
  isEditMode: boolean;
  editButtonRef: Ref<HTMLButtonElement>;
  onToggleEdit: () => void;
  onOpen: (url: string) => void;
  onOpenSettings: () => void;
  onOpenSync: () => void;
  isSyncOpen: boolean;
  onAddRecommended: (site: Site) => void;
  isDiscoverOpen: boolean;
  onOpenDiscover: () => void;
  onCloseDiscover: () => void;
};

export function SystemApps({
  apps,
  sites,
  recommendations,
  isEditMode,
  editButtonRef,
  onToggleEdit,
  onOpen,
  onOpenSettings,
  onOpenSync,
  isSyncOpen,
  onAddRecommended,
  isDiscoverOpen,
  onOpenDiscover,
  onCloseDiscover,
}: Props) {
  const locale = getLocale();
  const labels = toolbarLabels[locale];

  const existingUrls = useMemo(
    () => new Set(sites.map((site) => normalizeUrlKey(site.url))),
    [sites],
  );

  return (
    <>
      <div class="system-bar">
        <section class="system-grid">
          {apps.map((site) => (
            <AppTile
              key={site.id}
              site={site}
              onClick={() => onOpen(site.url)}
              className="system-tile"
            />
          ))}
        </section>

        {/* Discover/Settings/Sync/Edit aren't user content like the pinned
            apps above — grouping them into their own compact toolbar (vs.
            mixing them into the same big-tile grid) makes it visually
            obvious which icons are "your stuff" and which are app
            controls. */}
        <div class="system-toolbar" role="toolbar" lang={locale} aria-label={labels.toolbar}>
          <SystemIconTile
            icon="app"
            title={labels.discover}
            onClick={onOpenDiscover}
            className={`system-toolbar-btn ${isDiscoverOpen ? 'active' : ''}`}
            active={isDiscoverOpen}
          />

          <SystemIconTile
            icon="settings"
            title={labels.settings}
            onClick={onOpenSettings}
            className="system-toolbar-btn"
          />

          <SystemIconTile
            icon="sync"
            title={labels.sync}
            onClick={onOpenSync}
            className={`system-toolbar-btn ${isSyncOpen ? 'active' : ''}`}
            active={isSyncOpen}
          />

          <SystemIconTile
            icon="edit"
            buttonRef={editButtonRef}
            title={isEditMode ? labels.done : labels.edit}
            onClick={onToggleEdit}
            className={`system-toolbar-btn edit-toggle ${isEditMode ? 'active' : ''}`}
            active={isEditMode}
          />
        </div>
      </div>

      <RecommendedPanel
        open={isDiscoverOpen}
        onClose={onCloseDiscover}
        recommendations={recommendations}
        existingUrls={existingUrls}
        onAdd={onAddRecommended}
      />
    </>
  );
}
