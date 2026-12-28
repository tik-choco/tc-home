import { useEffect, useRef, useState, useMemo } from 'preact/hooks';
import { currentUrl, makeTitle, validateWebsiteAddress, Site } from './utils/site';
import { toSite } from './utils/recommended';
import { useSites } from './hooks/useSites';
import { useRecommendedApps } from './hooks/useRecommendedApps';
import { useAutoTitle } from './hooks/useAutoTitle';
import { useSettings } from './hooks/useSettings';
import { useManualSync } from './hooks/useManualSync';
import { AddPanel } from './components/AddPanel';
import { addPanelMessages } from './components/addPanelMessages';
import { getLocale } from './utils/locale';
import { AppGrid } from './components/AppGrid';
import { SettingsPanel } from './components/SettingsPanel';
import { SyncPanel } from './components/SyncPanel';
import { DiffConfirmPanel } from './components/DiffConfirmPanel';
import { QRPanel } from './components/QRPanel';
import { SystemApps } from './components/SystemApps';
import { Onboarding } from './components/Onboarding';
import { markOnboardingDone, shouldShowOnboarding, subscribeOnboardingRequests } from './lib/onboarding';

const systemApps: Site[] = [
  // {
  //   id: 'system-1',
  //   url: 'https://gdm.tik-choco.com/vrsns/',
  //   title: 'VRSNS',
  //   hostname: 'gdm.tik-choco.com',
  //   addedAt: 0,
  // }  
];

const firstSaveLabels = {
  ja: { title: '最初のショートカットを保存しました', open: '開く', dismiss: '閉じる' },
  en: { title: 'Your first shortcut is saved', open: 'Open', dismiss: 'Dismiss' },
  zh: { title: '已保存首个快捷方式', open: '打开', dismiss: '关闭' },
};

function openSite(url: string) {
  window.open(currentUrl(url), '_blank', 'noopener,noreferrer');
}

export function App() {
  const {
    sites,
    addSite,
    updateSite,
    removeSite,
    replaceSites,
  } = useSites();
  const recommendations = useRecommendedApps();

  const [firstSavedId, setFirstSavedId] = useState<string | null>(null);
  const firstSavedSite = sites.length === 1 && sites[0].id === firstSavedId ? sites[0] : null;
  const firstSaveDialog = useRef<HTMLDialogElement>(null);
  const locale = getLocale();
  const firstSave = firstSaveLabels[locale];

  useEffect(() => {
    if (firstSavedSite) firstSaveDialog.current?.showModal();
  }, [firstSavedSite]);

  function saveNewSite(site: Site) {
    addSite(site);
    setFirstSavedId(sites.length === 0 ? site.id : null);
  }

  const [input, setInput] = useState('');
  const [showAddressError, setShowAddressError] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [message, setMessage] = useState(() => addPanelMessages[getLocale()].initial);
  const [isEditMode, setIsEditMode] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [popupStyle, setPopupStyle] = useState<Record<string, string | number> | null>(null);
  const [isDiscoverOpen, setIsDiscoverOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isDiffConfirmOpen, setIsDiffConfirmOpen] = useState(false);
  const previousPeerCountRef = useRef(0);
  const previousDiffRef = useRef(false);

  // First-run wizard: shown once on a fresh install, and re-openable from the
  // settings screen. Closing it (any path) marks onboarding done.
  const [showOnboarding, setShowOnboarding] = useState(() => shouldShowOnboarding());
  useEffect(() => subscribeOnboardingRequests(() => setShowOnboarding(true)), []);

  function closeOnboarding() {
    markOnboardingDone();
    setShowOnboarding(false);
  }

  function addRecommendedSite(site: Site) {
    saveNewSite(toSite(site, crypto.randomUUID(), Date.now()));
  }

  const address = validateWebsiteAddress(input);
  const { isFetching } = useAutoTitle({
    url: address.url?.href ?? '',
    isEnabled: isCreating,
    titleInput,
    onTitle: setTitleInput,
    onMessage: setMessage,
  });

  const {
    settings,
    setTheme,
    setBackgroundUrl,
    setTileStyle,
    setAccentColor,
    replaceSettings,
    resetBackground,
    previewBackground,
  } = useSettings();

  const currentSettings = useMemo(() => ({
    theme: settings.theme,
    backgroundUrl: settings.backgroundUrl,
    tileStyle: settings.tileStyle,
    accentColor: settings.accentColor,
  }), [settings.theme, settings.backgroundUrl, settings.tileStyle, settings.accentColor]);

  const {
    roomId,
    inviteUrl,
    status: syncStatus,
    error: syncError,
    acceptRemoteState,
    setAcceptRemoteState,
    peerCount,
    hasRemoteStateDiff,
    createRoom,
    startSync,
    copyInviteLink,
    disconnect,
  } = useManualSync({
    settings: currentSettings,
    sites,
    replaceSettings,
    replaceSites,
    isEditing: Boolean(editingId) || isCreating,
  });

  const computePopupStyle = (rect: DOMRect) => {
    const margin = 8;
    const minWidth = 320;
    const maxWidth = 420;
    const availableWidth = window.innerWidth - margin * 2;
    const width = Math.min(maxWidth, Math.max(minWidth, availableWidth));
    const centeredLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.min(Math.max(margin, centeredLeft), window.innerWidth - width - margin);
    const top = Math.min(rect.bottom + margin, window.innerHeight - margin);
    const maxHeight = Math.max(0, window.innerHeight - top - margin);

    return {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      width: `${width}px`,
      maxHeight: `${maxHeight}px`,
    };
  };

  useEffect(() => {
    if (isCreating) {
      setEditingId(null);
      setInput('');
      setTitleInput('');
      return;
    }

    if (editingId) {
      const editing = sites.find((site) => site.id === editingId);
      if (editing) {
        setInput(editing.url);
        setTitleInput(editing.title);
      }
      return;
    }

    setMessage('');
    setInput('');
    setTitleInput('');
  }, [editingId, isCreating, sites]);

  useEffect(() => {
    if (syncStatus === 'connected' && hasRemoteStateDiff && !acceptRemoteState) {
      setIsDiffConfirmOpen(true);
      return;
    }

    if (!hasRemoteStateDiff) {
      setIsDiffConfirmOpen(false);
    }
  }, [syncStatus, hasRemoteStateDiff]);

  const saveSite = () => {
    const parsed = address.url;
    if (!parsed) {
      setShowAddressError(true);
      return;
    }

    const hostname = parsed.hostname;
    const title = titleInput || makeTitle(hostname);

    if (editingId) {
      updateSite(editingId, {
        url: parsed.toString(),
        title,
        hostname,
      });
      setMessage('サイト情報を更新しました。');
    } else {
      const newSite: Site = {
        id: crypto.randomUUID(),
        url: parsed.toString(),
        title,
        hostname,
        addedAt: Date.now(),
      };
      saveNewSite(newSite);
      setMessage('サイトを追加しました。');
    }

    setEditingId(null);
    setIsCreating(false);
    setInput('');
    setTitleInput('');
  };

  const handleRemoveSite = (id: string) => {
    removeSite(id);
    setMessage('サイトを削除しました。');
  };

  const handleTileEdit = (site: Site, rect: DOMRect) => {
    setShowAddressError(false);
    setPopupStyle(computePopupStyle(rect));
    setIsCreating(false);
    setEditingId(site.id);
    setInput(site.url);
    setTitleInput(site.title);
  };

  const handleAddClick = (rect?: DOMRect) => {
    setShowAddressError(false);
    setPopupStyle(rect ? computePopupStyle(rect) : null);
    setIsCreating(true);
    setEditingId(null);
    setInput('');
    setTitleInput('');
    setMessage(addPanelMessages[getLocale()].initial);
  };

  const handleCloseAddPanel = () => {
    setIsCreating(false);
    setEditingId(null);
  };

  const handleOpenSync = () => {
    setIsSyncOpen(true);
  };

  const handleOpenDiscover = () => {
    setIsDiscoverOpen(true);
  };

  return (
    <main class="shell">
      <AddPanel
        open={isCreating || Boolean(editingId)}
        style={popupStyle}
        url={input}
        title={titleInput}
        message={message}
        addressError={showAddressError ? address.error : undefined}
        isFetching={isFetching}
        onClose={handleCloseAddPanel}
        onUrlChange={(value) => {
          setShowAddressError(false);
          setInput(value);
        }}
        onTitleChange={setTitleInput}
        onSave={saveSite}
      />

      <SystemApps
        apps={systemApps}
        sites={sites}
        recommendations={recommendations}
        isEditMode={isEditMode}
        editButtonRef={editButtonRef}
        onToggleEdit={() => {
          if (isEditMode) handleCloseAddPanel();
          setIsEditMode(!isEditMode);
        }}
        onOpen={openSite}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenSync={handleOpenSync}
        isSyncOpen={isSyncOpen}
        onAddRecommended={addRecommendedSite}
        isDiscoverOpen={isDiscoverOpen}
        onOpenDiscover={handleOpenDiscover}
        onCloseDiscover={() => setIsDiscoverOpen(false)}
      />

      <AppGrid
        sites={sites}
        isEditMode={isEditMode}
        onOpen={openSite}
        onRemove={handleRemoveSite}
        onReorder={replaceSites}
        onTileEdit={handleTileEdit}
        onAddClick={handleAddClick}
        onDiscoverClick={handleOpenDiscover}
      />

      <SettingsPanel
        open={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={settings.theme}
        backgroundUrl={settings.backgroundUrl}
        previewUrl={previewBackground}
        tileStyle={settings.tileStyle}
        accentColor={settings.accentColor}
        onThemeChange={setTheme}
        onBackgroundUrlChange={setBackgroundUrl}
        onUploadBackground={setBackgroundUrl}
        onResetBackground={resetBackground}
        onTileStyleChange={setTileStyle}
        onAccentColorChange={setAccentColor}
        sites={sites}
        settings={settings}
        onReplaceSites={replaceSites}
        onReplaceSettings={replaceSettings}
      />

      <DiffConfirmPanel
        open={isDiffConfirmOpen}
        onAccept={() => {
          setAcceptRemoteState(true);
          setIsDiffConfirmOpen(false);
          setIsSyncOpen(false);
        }}
        onDisconnect={() => {
          disconnect();
          setIsDiffConfirmOpen(false);
        }}
      />

      <SyncPanel
        open={isSyncOpen}
        onClose={() => setIsSyncOpen(false)}
        roomId={roomId}
        status={syncStatus}
        error={syncError}
        peerCount={peerCount}
        onCopyInvite={copyInviteLink}
        onStartSync={startSync}
        onShowQR={() => setIsQrOpen(true)}
        onDisconnect={disconnect}
      />

      <QRPanel
        open={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        url={inviteUrl}
      />

      {showOnboarding && (
        <Onboarding
          sites={sites}
          recommendations={recommendations}
          onAdd={addRecommendedSite}
          onClose={closeOnboarding}
          onAddWebsite={() => {
            closeOnboarding();
            const editButton = editButtonRef.current;
            // Give the Add panel a home control to restore focus to.
            editButton?.focus();
            handleAddClick(editButton?.getBoundingClientRect());
          }}
          onDiscover={() => {
            closeOnboarding();
            handleOpenDiscover();
          }}
        />
      )}

      {firstSavedSite && (
        <dialog
          ref={firstSaveDialog}
          class="first-save-dialog"
          lang={locale}
          aria-labelledby="first-save-title"
          onClose={() => setFirstSavedId(null)}
        >
          <h2 id="first-save-title">{firstSave.title}</h2>
          <form method="dialog" class="sync-actions">
            <button type="submit" class="primary" onClick={() => openSite(firstSavedSite.url)}>
              {firstSave.open}
            </button>
            <button type="submit" class="ghost">{firstSave.dismiss}</button>
          </form>
        </dialog>
      )}
    </main>
  );
}
