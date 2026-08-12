import React from 'react';
import { useEditorStore } from '../../stores/useEditorStore';
import { methodClass, shortMethod } from './methodColors';
import { Plus, X } from 'lucide-react';

/** Open-request tabs across the top of the Editor screen. */
export const EditorTabBar: React.FC = () => {
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const setActive = useEditorStore((s) => s.setActive);
  const closeTab = useEditorStore((s) => s.closeTab);
  const openNewTab = useEditorStore((s) => s.openNewTab);

  const effectiveActive = activeTabId ?? tabs[0]?.id;

  return (
    <div className="flex items-stretch h-9 bg-surface-container-lowest border-b border-outline-variant select-none overflow-x-auto shrink-0">
      {tabs.map((tab) => {
        const isActive = tab.id === effectiveActive;
        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => setActive(tab.id)}
            onAuxClick={(e) => {
              // Middle-click closes, like a browser tab.
              if (e.button === 1) closeTab(tab.id);
            }}
            className={`group flex items-center gap-1.5 px-3 border-r border-outline-variant cursor-pointer min-w-0 max-w-[220px] transition-colors ${
              isActive
                ? 'bg-surface text-on-surface border-t-2 border-t-primary'
                : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low border-t-2 border-t-transparent'
            }`}
          >
            <span
              className={`font-code-sm text-[10px] font-bold uppercase shrink-0 ${methodClass(
                tab.request.method
              )}`}
            >
              {shortMethod(tab.request.method)}
            </span>
            <span className="font-label-md text-label-md truncate">{tab.title}</span>
            {tab.dirty && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-primary shrink-0"
                title="Unsaved changes"
              />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                closeTab(tab.id);
              }}
              title="Close tab"
              aria-label={`Close ${tab.title}`}
              className="opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-error transition-opacity shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}

      <button
        onClick={() => openNewTab()}
        title="New request tab"
        aria-label="New request tab"
        className="px-2.5 flex items-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
};
