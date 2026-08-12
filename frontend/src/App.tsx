import React, { useCallback, useEffect, useState } from 'react';
import { ApiClientPrototypeView } from './views/ApiClientPrototypeView';
import { RequestEditorView } from './views/RequestEditorView';
import { ComparisonView, QuickCompareRestoreState } from './views/ComparisonView';
import { MultiWindowView, MultiWindowRestoreState } from './views/MultiWindowView';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { ManageEnvironmentsView } from './views/ManageEnvironmentsView';
import { CollectionTree } from './features/collections/CollectionTree';
import { ImportModal } from './features/collections/ImportModal';
import { useCollectionStore } from './stores/useCollectionStore';
import { HistoryItem, parseOverrides } from './api/client';
import { RequestSpec, createRequestSpec } from './types/request';

export type ScreenId =
  | 'prototype'
  | 'request_editor'
  | 'comparison'
  | 'multi_window'
  | 'dashboard'
  | 'history'
  | 'environments';

/** Rehydrate a stored RequestSpec, tolerating entries written by older builds. */
function parseRequestSpec(raw: string): RequestSpec {
  if (!raw) return createRequestSpec();
  try {
    return { ...createRequestSpec(), ...JSON.parse(raw) };
  } catch {
    return createRequestSpec();
  }
}

export const App: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('prototype');
  const [importOpen, setImportOpen] = useState(false);
  const [quickRestore, setQuickRestore] = useState<QuickCompareRestoreState | null>(null);
  const [apiRestore, setApiRestore] = useState<MultiWindowRestoreState | null>(null);

  const loadCollections = useCollectionStore((s) => s.load);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const clearQuickRestore = useCallback(() => setQuickRestore(null), []);
  const clearApiRestore = useCallback(() => setApiRestore(null), []);

  /** Send a history entry back to the screen that produced it. */
  const handleRestore = useCallback((item: HistoryItem) => {
    const overrides = parseOverrides(item.overrides_json);

    if (item.comparison_type === 'API Compare') {
      setApiRestore({
        left: parseRequestSpec(item.left_request_json),
        right: parseRequestSpec(item.right_request_json),
        leftLabel: item.left_label,
        rightLabel: item.right_label,
        overrides,
        saved: {
          leftBody: item.left_json,
          rightBody: item.right_json,
          leftStatus: item.status_a,
          rightStatus: item.status_b,
          leftTimeMs: item.time_a_ms,
          rightTimeMs: item.time_b_ms,
          method: item.method,
          path: item.path,
        },
      });
      setActiveScreen('multi_window');
      return;
    }

    setQuickRestore({
      leftJson: item.left_json,
      rightJson: item.right_json,
      leftLabel: item.left_label,
      rightLabel: item.right_label,
      overrides,
    });
    setActiveScreen('comparison');
  }, []);

  // Written out in full because Tailwind cannot generate classes from
  // interpolated strings.
  const ACCENT_ACTIVE = {
    primary: 'text-primary border-primary',
    secondary: 'text-secondary border-secondary',
    tertiary: 'text-tertiary border-tertiary',
  } as const;

  const navButton = (id: ScreenId, label: string, accent: keyof typeof ACCENT_ACTIVE) => (
    <button
      onClick={() => setActiveScreen(id)}
      className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
        activeScreen === id
          ? `${ACCENT_ACTIVE[accent]} border-b-2 bg-surface-container-high/50 font-bold`
          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
      }`}
    >
      {label}
    </button>
  );

  const activityButton = (id: ScreenId, icon: string, title: string, matches: ScreenId[] = []) => {
    const active = activeScreen === id || matches.includes(activeScreen);
    return (
      <button
        onClick={() => setActiveScreen(id)}
        className={`w-10 h-10 rounded flex items-center justify-center transition-transform active:scale-95 ${
          active
            ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary'
            : 'text-on-surface-variant hover:bg-surface-container-highest border-l-2 border-transparent'
        }`}
        title={title}
      >
        <span
          className="material-symbols-outlined"
          style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
        >
          {icon}
        </span>
      </button>
    );
  };

  return (
    <div className="bg-surface-dim text-on-surface h-screen w-full overflow-hidden flex flex-col font-body-md text-body-md antialiased selection:bg-primary-container selection:text-on-primary-container">
      {/* TopAppBar */}
      <header className="bg-surface-dim border-b border-outline-variant flex items-center justify-between px-md h-12 w-full flex-shrink-0 z-10 transition-colors duration-150 ease-in-out select-none">
        <div className="flex items-center gap-xl h-full">
          <button
            onClick={() => setActiveScreen('prototype')}
            className="font-headline-md text-headline-md font-bold text-primary flex items-center gap-sm"
          >
            <span className="material-symbols-outlined text-primary" data-icon="compare_arrows">
              compare_arrows
            </span>
            Parallax
          </button>

          <nav className="hidden md:flex items-center h-full gap-sm">
            {navButton('prototype', 'Workspace', 'primary')}
            {navButton('request_editor', 'Editor', 'primary')}
            {navButton('comparison', 'Quick Compare', 'secondary')}
            {navButton('multi_window', 'Multi-Window', 'secondary')}
            {navButton('dashboard', 'Dashboard', 'primary')}
            {navButton('history', 'History', 'primary')}
            {navButton('environments', 'Environments', 'tertiary')}
          </nav>
        </div>

        <div className="flex items-center gap-sm h-full">
          <button className="p-sm rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 ease-in-out">
            <span className="material-symbols-outlined text-[18px]">terminal</span>
          </button>
          <button className="p-sm rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 ease-in-out">
            <span className="material-symbols-outlined text-[18px]">notifications</span>
          </button>
          <button
            onClick={() => setActiveScreen('environments')}
            className="p-sm rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 ease-in-out"
            title="Settings"
          >
            <span className="material-symbols-outlined text-[18px]">settings</span>
          </button>
          <div className="w-6 h-6 rounded-full bg-surface-container-highest overflow-hidden ml-sm border border-outline-variant flex items-center justify-center">
            <span className="material-symbols-outlined text-[16px] text-primary">person</span>
          </div>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden pb-8 relative">
        {/* SideNavBar */}
        <aside className="flex flex-col w-16 md:w-64 h-full bg-surface-container-low border-r border-outline-variant shrink-0 z-10 transition-all duration-300 select-none">
          <div className="p-sm md:p-md border-b border-outline-variant flex items-center gap-sm">
            <div className="w-8 h-8 rounded shrink-0 bg-primary-container text-on-primary-container flex items-center justify-center font-bold font-headline-md text-label-md">
              P
            </div>
            <div className="hidden md:flex flex-col overflow-hidden w-full">
              <span className="font-label-md text-label-md text-on-surface font-bold truncate">
                Main Workspace
              </span>
              <span className="font-code-sm text-code-sm text-on-surface-variant truncate">
                Local
              </span>
            </div>
          </div>

          <div className="flex-1 flex overflow-hidden">
            <nav className="w-16 shrink-0 border-r border-outline-variant hidden md:flex flex-col py-sm items-center gap-sm">
              {activityButton('prototype', 'api', 'Workspace')}
              {activityButton('request_editor', 'folder', 'Collections')}
              {activityButton('environments', 'cloud', 'Environments')}
              {activityButton('history', 'history', 'History')}
              {activityButton('comparison', 'compare_arrows', 'Comparisons', ['multi_window'])}
            </nav>

            <div className="flex-1 overflow-y-auto flex-col py-sm hidden md:flex">
              <div className="px-sm flex items-center justify-between mb-sm mt-xs">
                <span className="font-label-md text-label-md font-bold text-on-surface-variant uppercase tracking-wider">
                  Collections
                </span>
                <div className="flex gap-xs">
                  <button
                    onClick={() => setImportOpen(true)}
                    title="Import a Postman collection"
                    aria-label="Import a Postman collection"
                    className="text-on-surface-variant hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                  </button>
                </div>
              </div>

              <CollectionTree onSelectEndpoint={() => setActiveScreen('request_editor')} />
            </div>
          </div>

          <div className="border-t border-outline-variant p-xs flex flex-col gap-[2px] bg-surface-container-lowest md:flex-row md:justify-around md:h-12 md:items-center">
            <button
              onClick={() => setImportOpen(true)}
              className="flex items-center justify-center md:gap-sm px-sm py-2 md:py-1 text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface rounded active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">upload_file</span>
              <span className="font-label-md text-label-md hidden md:block">Import</span>
            </button>
            <div className="hidden md:block w-px h-4 bg-outline-variant" />
            <button
              onClick={() => setActiveScreen('environments')}
              className="flex items-center justify-center md:gap-sm px-sm py-2 md:py-1 text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface rounded active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[20px]">tune</span>
              <span className="font-label-md text-label-md hidden md:block">Environments</span>
            </button>
          </div>
        </aside>

        {/* Main view */}
        {activeScreen === 'prototype' && (
          <ApiClientPrototypeView
            onNavigate={(s) => setActiveScreen(s as ScreenId)}
            onImport={() => setImportOpen(true)}
          />
        )}
        {activeScreen === 'request_editor' && <RequestEditorView />}
        {activeScreen === 'comparison' && (
          <ComparisonView restore={quickRestore} onRestoreConsumed={clearQuickRestore} />
        )}
        {activeScreen === 'multi_window' && (
          <MultiWindowView restore={apiRestore} onRestoreConsumed={clearApiRestore} />
        )}
        {activeScreen === 'dashboard' && (
          <DashboardView onNavigate={(s) => setActiveScreen(s as ScreenId)} />
        )}
        {activeScreen === 'history' && <HistoryView onRestore={handleRestore} />}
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
