import React, { useCallback, useEffect } from 'react';
import { ApiClientPrototypeView } from './views/ApiClientPrototypeView';
import { RequestEditorView } from './views/RequestEditorView';
import { ComparisonView } from './views/ComparisonView';
import { MultiWindowView } from './views/MultiWindowView';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { ManageEnvironmentsView } from './views/ManageEnvironmentsView';
import { TeamsView } from './views/TeamsView';
import { CollectionTree } from './features/collections/CollectionTree';
import { ImportModal } from './features/collections/ImportModal';
import { AuthModal } from './features/account/AuthModal';
import { ResetPasswordModal } from './features/account/ResetPasswordModal';
import { AccountPanel } from './features/account/AccountPanel';
import { useCollectionStore } from './stores/useCollectionStore';
import { useEnvironmentStore } from './stores/useEnvironmentStore';
import { useQuickCompareStore } from './stores/useQuickCompareStore';
import { useMultiWindowStore } from './stores/useMultiWindowStore';
import { useAuthStore } from './stores/useAuthStore';
import { useTeamStore } from './stores/useTeamStore';
import { ScreenId, useUiStore } from './stores/useUiStore';
import { useDragResize } from './components/common/SplitPane';
import { HistoryItem } from './api/client';
import { isCloudMode } from './api/data';
import { useState } from 'react';

export type { ScreenId };

const NAV_ITEMS: { id: ScreenId; icon: string; label: string }[] = [
  { id: 'workspace', icon: 'api', label: 'Workspace' },
  { id: 'request_editor', icon: 'edit_note', label: 'Editor' },
  { id: 'comparison', icon: 'compare_arrows', label: 'Quick Compare' },
  { id: 'multi_window', icon: 'view_column', label: 'Multi-Window' },
  { id: 'dashboard', icon: 'monitoring', label: 'Dashboard' },
  { id: 'history', icon: 'history', label: 'History' },
  { id: 'environments', icon: 'cloud', label: 'Environments' },
  { id: 'teams', icon: 'group', label: 'Teams' },
];

export const App: React.FC = () => {
  const activeScreen = useUiStore((s) => s.activeScreen);
  const setActiveScreen = useUiStore((s) => s.setActiveScreen);
  const sidebarWidth = useUiStore((s) => s.sidebarWidth);
  const setSidebarWidth = useUiStore((s) => s.setSidebarWidth);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);

  const loadCollections = useCollectionStore((s) => s.load);
  const loadEnvironments = useEnvironmentStore((s) => s.load);
  const [importOpen, setImportOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const initAuth = useAuthStore((s) => s.init);
  const authUser = useAuthStore((s) => s.user);
  const linkError = useAuthStore((s) => s.linkError);
  const clearLinkError = useAuthStore((s) => s.clearLinkError);
  const loadTeams = useTeamStore((s) => s.loadTeams);
  const loadMyInvitations = useTeamStore((s) => s.loadMyInvitations);
  const resetTeams = useTeamStore((s) => s.reset);
  const activeTeamId = useTeamStore((s) => s.activeTeamId);
  const activeTeamName = useTeamStore(
    (s) => s.teams.find((t) => t.id === s.activeTeamId)?.name ?? null
  );

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Signing in/out switches the data source; team changes switch the scope.
  // Either way every cached list must reload from the right place.
  useEffect(() => {
    if (authUser) {
      void loadTeams().then(() => loadMyInvitations());
    } else {
      resetTeams();
    }
  }, [authUser, loadTeams, loadMyInvitations, resetTeams]);

  useEffect(() => {
    void loadCollections(true);
    void loadEnvironments(true);
  }, [authUser, activeTeamId, loadCollections, loadEnvironments]);

  /** Send a comparison history entry back to the screen that produced it. */
  const handleRestoreComparison = useCallback(
    (item: HistoryItem) => {
      if (item.comparison_type === 'API Compare') {
        useMultiWindowStore.getState().restoreFromHistory(item);
        setActiveScreen('multi_window');
      } else {
        useQuickCompareStore.getState().restoreFromHistory(item);
        setActiveScreen('comparison');
      }
    },
    [setActiveScreen]
  );

  const sidebarResize = useDragResize((clientX) => setSidebarWidth(clientX));

  return (
    // Selection keeps each element's own text color — forcing a selection text
    // color turned CodeMirror tokens into unreadable navy-on-navy.
    <div className="bg-surface-dim text-on-surface h-screen w-full overflow-hidden flex flex-col font-body-md text-body-md antialiased selection:bg-primary-container/50">
      {linkError && (
        <div className="flex items-start gap-sm px-md py-2 bg-error-container/25 border-b border-error/40 text-error shrink-0 z-20">
          <span className="material-symbols-outlined text-[18px] shrink-0">link_off</span>
          <span className="font-body-sm text-body-sm flex-1 select-text">{linkError}</span>
          <button
            onClick={clearLinkError}
            aria-label="Dismiss"
            className="shrink-0 hover:opacity-70 transition-opacity"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}
      <div className="flex flex-1 overflow-hidden pb-8 relative">
        {/* Sidebar: brand, navigation, collections */}
        <aside
          className="flex flex-col h-full bg-surface-container-low border-r border-outline-variant shrink-0 z-10 select-none relative"
          style={{ width: sidebarCollapsed ? 56 : sidebarWidth }}
        >
          {/* Brand row — stacks vertically when collapsed so nothing overlaps */}
          <div
            className={`border-b border-outline-variant shrink-0 ${
              sidebarCollapsed
                ? 'flex flex-col items-center gap-1 py-2'
                : 'h-12 px-sm flex items-center gap-sm'
            }`}
          >
            <button
              onClick={() => setActiveScreen('workspace')}
              title="Parallax — Workspace"
              className="w-8 h-8 rounded shrink-0 bg-primary-container text-on-primary-container flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">compare_arrows</span>
            </button>
            {!sidebarCollapsed && (
              <>
                <button
                  onClick={() => setActiveScreen('workspace')}
                  className="font-headline-md text-headline-md font-bold text-primary truncate"
                >
                  Parallax
                </button>
                <div className="flex-1" />
              </>
            )}
            <button
              onClick={toggleSidebarCollapsed}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">
                {sidebarCollapsed ? 'right_panel_open' : 'left_panel_close'}
              </span>
            </button>
          </div>

          {/* Account & team */}
          <AccountPanel collapsed={sidebarCollapsed} onOpenAuth={() => setAuthOpen(true)} />

          {/* Navigation */}
          <nav className="flex flex-col py-sm gap-[2px] px-xs shrink-0 border-b border-outline-variant">
            {NAV_ITEMS.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveScreen(item.id)}
                  title={item.label}
                  className={`flex items-center gap-sm rounded px-sm py-[6px] transition-colors ${
                    sidebarCollapsed ? 'justify-center' : ''
                  } ${
                    active
                      ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary font-bold'
                      : 'text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface border-l-2 border-transparent'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[20px] shrink-0"
                    style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
                  >
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="font-label-md text-label-md truncate">{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Collections tree (renders its own header + context menus) */}
          {!sidebarCollapsed ? (
            <CollectionTree
              onSelectEndpoint={() => setActiveScreen('request_editor')}
              onImport={() => setImportOpen(true)}
            />
          ) : (
            <div className="flex-1" />
          )}

          {/* Footer actions — stack vertically when collapsed */}
          <div
            className={`border-t border-outline-variant p-xs flex bg-surface-container-lowest shrink-0 ${
              sidebarCollapsed
                ? 'flex-col items-center gap-1 py-2'
                : 'justify-around items-center h-12'
            }`}
          >
            <button
              onClick={() => setImportOpen(true)}
              title="Import a Postman collection"
              className="flex items-center justify-center gap-sm px-sm py-1 text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface rounded active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">upload_file</span>
              {!sidebarCollapsed && (
                <span className="font-label-md text-label-md">Import</span>
              )}
            </button>
            {!sidebarCollapsed && <div className="w-px h-4 bg-outline-variant" />}
            <button
              onClick={() => setActiveScreen('environments')}
              title="Manage environments"
              className="flex items-center justify-center gap-sm px-sm py-1 text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface rounded active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">tune</span>
              {!sidebarCollapsed && (
                <span className="font-label-md text-label-md">Environments</span>
              )}
            </button>
          </div>

          {/* Drag handle on the sidebar's right edge */}
          {!sidebarCollapsed && (
            <div
              {...sidebarResize}
              className="absolute top-0 right-0 w-[5px] h-full cursor-col-resize hover:bg-primary/60 active:bg-primary transition-colors"
              style={{ touchAction: 'none' }}
              role="separator"
              aria-orientation="vertical"
              title="Drag to resize the sidebar"
            />
          )}
        </aside>

        {/* Main view */}
        {activeScreen === 'workspace' && (
          <ApiClientPrototypeView onImport={() => setImportOpen(true)} />
        )}
        {activeScreen === 'request_editor' && <RequestEditorView />}
        {activeScreen === 'comparison' && <ComparisonView />}
        {activeScreen === 'multi_window' && <MultiWindowView />}
        {activeScreen === 'dashboard' && <DashboardView />}
        {activeScreen === 'history' && (
          <HistoryView onRestoreComparison={handleRestoreComparison} />
        )}
        {activeScreen === 'environments' && <ManageEnvironmentsView />}
        {activeScreen === 'teams' && <TeamsView onOpenAuth={() => setAuthOpen(true)} />}
      </div>

      <ImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} />
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      <ResetPasswordModal />

      {/* Status footer */}
      <footer className="fixed bottom-0 w-full flex justify-between items-center px-md h-8 z-40 bg-surface-container-lowest border-t border-outline-variant select-none">
        <div className="flex items-center gap-sm">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="font-label-md text-label-md text-tertiary">
            {isCloudMode() && activeTeamName
              ? `Cloud sync · ${activeTeamName}`
              : 'Local · SQLite'}
          </span>
        </div>
        <div className="flex items-center gap-md">
          <span className="font-label-md text-label-md text-on-surface-variant">Online</span>
          <span className="font-label-md text-label-md text-on-surface-variant">Privacy</span>
          <span className="font-label-md text-label-md text-on-surface-variant">Docs</span>
        </div>
      </footer>
    </div>
  );
};
