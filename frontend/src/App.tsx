import React, { useCallback, useEffect } from 'react';
import { ApiClientPrototypeView } from './views/ApiClientPrototypeView';
import { RequestEditorView } from './views/RequestEditorView';
import { ComparisonView } from './views/ComparisonView';
import { MultiWindowView } from './views/MultiWindowView';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { ManageEnvironmentsView } from './views/ManageEnvironmentsView';
import { CollectionTree } from './features/collections/CollectionTree';
import { ImportModal } from './features/collections/ImportModal';
import { useCollectionStore } from './stores/useCollectionStore';
import { useQuickCompareStore } from './stores/useQuickCompareStore';
import { useMultiWindowStore } from './stores/useMultiWindowStore';
import { ScreenId, useUiStore } from './stores/useUiStore';
import { useDragResize } from './components/common/SplitPane';
import { HistoryItem } from './api/client';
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
];

export const App: React.FC = () => {
  const activeScreen = useUiStore((s) => s.activeScreen);
  const setActiveScreen = useUiStore((s) => s.setActiveScreen);
  const sidebarWidth = useUiStore((s) => s.sidebarWidth);
  const setSidebarWidth = useUiStore((s) => s.setSidebarWidth);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);

  const loadCollections = useCollectionStore((s) => s.load);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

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
    <div className="bg-surface-dim text-on-surface h-screen w-full overflow-hidden flex flex-col font-body-md text-body-md antialiased selection:bg-primary-container selection:text-on-primary-container">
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

          {/* Collections tree */}
          {!sidebarCollapsed && (
            <div className="flex-1 overflow-y-auto flex flex-col py-sm min-h-0">
              <div className="px-sm flex items-center justify-between mb-sm mt-xs shrink-0">
                <span className="font-label-md text-label-md font-bold text-on-surface-variant uppercase tracking-wider">
                  Collections
                </span>
                <button
                  onClick={() => setImportOpen(true)}
                  title="Import a Postman collection"
                  aria-label="Import a Postman collection"
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                </button>
              </div>
              <CollectionTree onSelectEndpoint={() => setActiveScreen('request_editor')} />
            </div>
          )}
          {sidebarCollapsed && <div className="flex-1" />}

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
      </div>

      <ImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} />

      {/* Status footer */}
      <footer className="fixed bottom-0 w-full flex justify-between items-center px-md h-8 z-40 bg-surface-container-lowest border-t border-outline-variant select-none">
        <div className="flex items-center gap-sm">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="font-label-md text-label-md text-tertiary">
            Rust engine · 127.0.0.1:8787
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
