import React, { useState } from 'react';
import { ApiClientPrototypeView } from './views/ApiClientPrototypeView';
import { RequestEditorView } from './views/RequestEditorView';
import { ComparisonView } from './views/ComparisonView';
import { MultiWindowView } from './views/MultiWindowView';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { ManageEnvironmentsView } from './views/ManageEnvironmentsView';

export type ScreenId =
  | 'prototype'
  | 'request_editor'
  | 'comparison'
  | 'multi_window'
  | 'dashboard'
  | 'history'
  | 'environments';

export const App: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('prototype');

  return (
    <div className="bg-surface-dim text-on-surface h-screen w-full overflow-hidden flex flex-col font-body-md text-body-md antialiased selection:bg-primary-container selection:text-on-primary-container">
      {/* TopAppBar */}
      <header className="bg-surface-dim border-b border-outline-variant flex items-center justify-between px-md h-12 w-full flex-shrink-0 z-10 transition-colors duration-150 ease-in-out select-none">
        <div className="flex items-center gap-xl h-full">
          <div
            onClick={() => setActiveScreen('prototype')}
            className="font-headline-md text-headline-md font-bold text-primary flex items-center gap-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-primary" data-icon="compare_arrows">compare_arrows</span>
            Parallax
          </div>

          <nav className="hidden md:flex items-center h-full gap-sm">
            <button
              onClick={() => setActiveScreen('prototype')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'prototype'
                  ? 'text-primary border-b-2 border-primary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              Workspace
            </button>
            <button
              onClick={() => setActiveScreen('request_editor')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'request_editor'
                  ? 'text-primary border-b-2 border-primary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              Editor
            </button>
            <button
              onClick={() => setActiveScreen('comparison')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'comparison'
                  ? 'text-secondary border-b-2 border-secondary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              Quick Compare
            </button>
            <button
              onClick={() => setActiveScreen('multi_window')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'multi_window'
                  ? 'text-secondary border-b-2 border-secondary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              Multi-Window
            </button>
            <button
              onClick={() => setActiveScreen('dashboard')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'dashboard'
                  ? 'text-primary border-b-2 border-primary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveScreen('history')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'history'
                  ? 'text-primary border-b-2 border-primary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              History
            </button>
            <button
              onClick={() => setActiveScreen('environments')}
              className={`h-full flex items-center px-sm font-label-md text-label-md transition-colors duration-150 ease-in-out ${
                activeScreen === 'environments'
                  ? 'text-tertiary border-b-2 border-tertiary bg-surface-container-high/50 font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-t-sm'
              }`}
            >
              Environments
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-sm h-full">
          <button className="p-sm rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 ease-in-out">
            <span className="material-symbols-outlined text-[18px]" data-icon="terminal">terminal</span>
          </button>
          <button className="p-sm rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 ease-in-out">
            <span className="material-symbols-outlined text-[18px]" data-icon="notifications">notifications</span>
          </button>
          <button className="p-sm rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 ease-in-out">
            <span className="material-symbols-outlined text-[18px]" data-icon="settings">settings</span>
          </button>
          <div className="w-6 h-6 rounded-full bg-surface-container-highest overflow-hidden ml-sm border border-outline-variant flex items-center justify-center">
            <span className="material-symbols-outlined text-[16px] text-primary">person</span>
          </div>
        </div>
      </header>

      {/* Main Layout Container */}
      <div className="flex flex-1 overflow-hidden pb-8 relative">
        {/* SideNavBar */}
        <aside className="flex flex-col w-16 md:w-64 h-full bg-surface-container-low border-r border-outline-variant shrink-0 z-10 transition-all duration-300 select-none">
          {/* Workspace Header */}
          <div className="p-sm md:p-md border-b border-outline-variant flex items-center gap-sm cursor-pointer hover:bg-surface-container-highest transition-colors">
            <div className="w-8 h-8 rounded shrink-0 bg-primary-container text-on-primary-container flex items-center justify-center font-bold font-headline-md text-label-md">
              P
            </div>
            <div className="hidden md:flex flex-col overflow-hidden w-full">
              <div className="flex items-center justify-between w-full">
                <span className="font-label-md text-label-md text-on-surface font-bold truncate">Main Workspace</span>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">expand_more</span>
              </div>
              <span className="font-code-sm text-code-sm text-on-surface-variant truncate">Production</span>
            </div>
          </div>

          {/* Global Nav Tabs & Sidebar Content */}
          <div className="flex-1 flex overflow-hidden">
            {/* Activity Bar */}
            <nav className="w-16 shrink-0 border-r border-outline-variant hidden md:flex flex-col py-sm items-center gap-sm">
              <button
                onClick={() => setActiveScreen('prototype')}
                className={`w-10 h-10 rounded flex items-center justify-center transition-transform active:scale-95 ${
                  activeScreen === 'prototype'
                    ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-highest border-l-2 border-transparent'
                }`}
                title="APIs"
              >
                <span className="material-symbols-outlined" style={{ fontVariationSettings: activeScreen === 'prototype' ? "'FILL' 1" : "'FILL' 0" }}>api</span>
              </button>

              <button
                onClick={() => setActiveScreen('request_editor')}
                className={`w-10 h-10 rounded flex items-center justify-center transition-transform active:scale-95 ${
                  activeScreen === 'request_editor'
                    ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-highest border-l-2 border-transparent'
                }`}
                title="Collections"
              >
                <span className="material-symbols-outlined">folder</span>
              </button>

              <button
                onClick={() => setActiveScreen('environments')}
                className={`w-10 h-10 rounded flex items-center justify-center transition-transform active:scale-95 ${
                  activeScreen === 'environments'
                    ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-highest border-l-2 border-transparent'
                }`}
                title="Environments"
              >
                <span className="material-symbols-outlined">cloud</span>
              </button>

              <button
                onClick={() => setActiveScreen('history')}
                className={`w-10 h-10 rounded flex items-center justify-center transition-transform active:scale-95 ${
                  activeScreen === 'history'
                    ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-highest border-l-2 border-transparent'
                }`}
                title="History"
              >
                <span className="material-symbols-outlined">history</span>
              </button>

              <button
                onClick={() => setActiveScreen('comparison')}
                className={`w-10 h-10 rounded flex items-center justify-center transition-transform active:scale-95 ${
                  activeScreen === 'comparison' || activeScreen === 'multi_window'
                    ? 'bg-secondary-container text-on-secondary-container border-l-2 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-highest border-l-2 border-transparent'
                }`}
                title="Comparisons"
              >
                <span className="material-symbols-outlined">compare_arrows</span>
              </button>
            </nav>

            {/* Tree View (Main Sidebar Content) */}
            <div className="flex-1 overflow-y-auto flex flex-col py-sm hidden md:flex">
              <div className="px-sm flex items-center justify-between mb-sm mt-xs">
                <span className="font-label-md text-label-md font-bold text-on-surface-variant uppercase tracking-wider">APIs</span>
                <div className="flex gap-xs">
                  <button className="text-on-surface-variant hover:text-on-surface"><span className="material-symbols-outlined text-[16px]">add</span></button>
                  <button className="text-on-surface-variant hover:text-on-surface"><span className="material-symbols-outlined text-[16px]">filter_list</span></button>
                </div>
              </div>

              {/* Tree Structure */}
              <div className="flex flex-col px-xs">
                {/* Folder 1 */}
                <div className="flex flex-col mb-[2px]">
                  <button className="flex items-center gap-xs px-xs py-[4px] hover:bg-surface-container-highest rounded text-on-surface w-full text-left group">
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:text-tertiary transition-colors">folder_open</span>
                    <span className="font-label-md text-label-md truncate flex-1">Authentication</span>
                  </button>
                  <div className="flex flex-col pl-lg border-l border-outline-variant ml-[11px] mt-[2px] gap-[2px]">
                    <button onClick={() => setActiveScreen('request_editor')} className="flex items-center gap-sm px-xs py-[4px] hover:bg-surface-container-highest rounded w-full text-left">
                      <span className="font-code-sm text-code-sm font-bold text-[#ff9f1c] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">POST</span>
                      <span className="font-code-sm text-code-sm text-on-surface-variant truncate">/login</span>
                    </button>
                    <button onClick={() => setActiveScreen('request_editor')} className="flex items-center gap-sm px-xs py-[4px] hover:bg-surface-container-highest rounded w-full text-left">
                      <span className="font-code-sm text-code-sm font-bold text-[#ff9f1c] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">POST</span>
                      <span className="font-code-sm text-code-sm text-on-surface-variant truncate">/register</span>
                    </button>
                  </div>
                </div>

                {/* Folder 2 */}
                <div className="flex flex-col mb-[2px]">
                  <button className="flex items-center gap-xs px-xs py-[4px] hover:bg-surface-container-highest rounded text-on-surface w-full text-left group bg-surface-container">
                    <span className="font-code-sm text-code-sm font-bold text-[#00c896] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">GET</span>
                    <span className="font-label-md text-label-md truncate flex-1 font-bold">Payments API</span>
                  </button>
                  <div className="flex flex-col pl-lg border-l border-outline-variant ml-[11px] mt-[2px] gap-[2px]">
                    <button onClick={() => setActiveScreen('request_editor')} className="flex items-center gap-sm px-xs py-[4px] hover:bg-surface-container-highest rounded w-full text-left">
                      <span className="font-code-sm text-code-sm font-bold text-[#00c896] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">GET</span>
                      <span className="font-code-sm text-code-sm text-on-surface-variant truncate">/charges/&#123;id&#125;</span>
                    </button>
                    <button onClick={() => setActiveScreen('comparison')} className="flex items-center gap-sm px-xs py-[4px] hover:bg-surface-container-highest rounded w-full text-left border border-outline-variant bg-surface">
                      <span className="font-code-sm text-code-sm font-bold text-[#ff9f1c] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">POST</span>
                      <span className="font-code-sm text-code-sm text-primary truncate font-bold">/charges/create</span>
                    </button>
                    <button onClick={() => setActiveScreen('request_editor')} className="flex items-center gap-sm px-xs py-[4px] hover:bg-surface-container-highest rounded w-full text-left">
                      <span className="font-code-sm text-code-sm font-bold text-[#ff4d4d] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">DEL</span>
                      <span className="font-code-sm text-code-sm text-on-surface-variant truncate">/charges/&#123;id&#125;</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer inside SideNavBar */}
          <div className="border-t border-outline-variant p-xs flex flex-col gap-[2px] bg-surface-container-lowest md:flex-row md:justify-around md:h-12 md:items-center">
            <button className="flex items-center justify-center md:gap-sm px-sm py-2 md:py-1 text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface rounded active:scale-95 transition-all">
              <span className="material-symbols-outlined text-[20px]">person_add</span>
              <span className="font-label-md text-label-md hidden md:block">Invite</span>
            </button>
            <div className="hidden md:block w-px h-4 bg-outline-variant"></div>
            <button className="flex items-center justify-center md:gap-sm px-sm py-2 md:py-1 text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface rounded active:scale-95 transition-all">
              <span className="material-symbols-outlined text-[20px]">help</span>
              <span className="font-label-md text-label-md hidden md:block">Help</span>
            </button>
          </div>
        </aside>

        {/* Main View Display */}
        {activeScreen === 'prototype' && <ApiClientPrototypeView onNavigate={(s) => setActiveScreen(s as ScreenId)} />}
        {activeScreen === 'request_editor' && <RequestEditorView />}
        {activeScreen === 'comparison' && <ComparisonView />}
        {activeScreen === 'multi_window' && <MultiWindowView />}
        {activeScreen === 'dashboard' && <DashboardView />}
        {activeScreen === 'history' && <HistoryView onSelectHistory={() => setActiveScreen('comparison')} />}
        {activeScreen === 'environments' && <ManageEnvironmentsView />}
      </div>

      {/* Global Status Footer Bar */}
      <footer className="fixed bottom-0 w-full flex justify-between items-center px-md h-8 z-50 bg-surface-container-lowest border-t border-outline-variant select-none">
        <div className="flex items-center gap-sm">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(173,198,255,0.8)]"></span>
          <span className="font-label-md text-label-md text-tertiary">Connected to Local Proxy</span>
        </div>
        <div className="flex items-center gap-md">
          <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-opacity" href="#">Online</a>
          <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-opacity" href="#">Privacy</a>
          <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-opacity" href="#">Docs</a>
        </div>
      </footer>
    </div>
  );
};
