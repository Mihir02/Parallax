import React, { useMemo, useState } from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { useEnvironmentStore } from '../../stores/useEnvironmentStore';
import { Collection, CollectionEndpoint } from '../../types/collection';
import { methodClass, shortMethod } from '../request-editor/methodColors';

interface CollectionTreeProps {
  onSelectEndpoint: () => void;
}

/** Group a collection's endpoints by their Postman folder path. */
export function groupByFolder(
  endpoints: CollectionEndpoint[]
): { folder: string; endpoints: CollectionEndpoint[] }[] {
  const groups = new Map<string, CollectionEndpoint[]>();
  endpoints.forEach((ep) => {
    const key = ep.folder || '';
    const list = groups.get(key);
    if (list) list.push(ep);
    else groups.set(key, [ep]);
  });
  return Array.from(groups.entries()).map(([folder, list]) => ({
    folder,
    endpoints: list,
  }));
}

export const CollectionTree: React.FC<CollectionTreeProps> = ({ onSelectEndpoint }) => {
  const { collections, remove } = useCollectionStore();
  const openEndpoint = useEditorStore((s) => s.openEndpoint);
  const editorTabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const defaultEnvironmentId = useEnvironmentStore((s) => s.defaultEnvironmentId);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const activeBinding =
    editorTabs.find((t) => t.id === activeTabId)?.binding ?? null;

  const grouped = useMemo(
    () =>
      collections.map((c: Collection) => ({
        collection: c,
        groups: groupByFolder(c.endpoints),
      })),
    [collections]
  );

  if (collections.length === 0) {
    return (
      <div className="px-sm py-2 font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
        No collections yet. Use the <span className="text-on-surface">+</span> button to import a
        Postman collection.
      </div>
    );
  }

  const toggle = (key: string) =>
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="flex flex-col px-xs">
      {grouped.map(({ collection, groups }) => {
        const isCollapsed = collapsed[collection.id];
        return (
          <div key={collection.id} className="flex flex-col mb-[2px]">
            <div className="flex items-center gap-xs group/collection">
              <button
                onClick={() => toggle(collection.id)}
                className="flex items-center gap-xs px-xs py-[4px] hover:bg-surface-container-highest rounded text-on-surface flex-1 text-left min-w-0"
              >
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                  {isCollapsed ? 'folder' : 'folder_open'}
                </span>
                <span className="font-label-md text-label-md truncate flex-1 font-bold">
                  {collection.name}
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant">
                  {collection.endpoints.length}
                </span>
              </button>
              <button
                onClick={() => void remove(collection.id)}
                title="Remove collection"
                aria-label="Remove collection"
                className="opacity-0 group-hover/collection:opacity-100 text-on-surface-variant hover:text-error transition-opacity px-0.5"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
              </button>
            </div>

            {!isCollapsed &&
              groups.map(({ folder, endpoints }) => (
                <div key={`${collection.id}:${folder}`} className="flex flex-col">
                  {folder && (
                    <div className="pl-lg py-[2px] font-label-md text-label-md text-on-surface-variant truncate">
                      {folder}
                    </div>
                  )}
                  <div className="flex flex-col pl-lg border-l border-outline-variant ml-[11px] gap-[2px]">
                    {endpoints.map((ep) => {
                      const isSelected =
                        activeBinding?.collectionId === collection.id &&
                        activeBinding?.endpointId === ep.id;
                      return (
                        <button
                          key={ep.id}
                          onClick={() => {
                            openEndpoint(collection.id, ep, defaultEnvironmentId());
                            onSelectEndpoint();
                          }}
                          title={`${ep.method} ${ep.path}${ep.query}`}
                          className={`flex items-center gap-sm px-xs py-[4px] rounded w-full text-left min-w-0 ${
                            isSelected
                              ? 'bg-surface-container text-on-surface border-l-2 border-primary'
                              : 'hover:bg-surface-container-highest border-l-2 border-transparent'
                          }`}
                        >
                          <span
                            className={`font-code-sm text-code-sm font-bold min-w-[32px] uppercase tracking-tight ${methodClass(
                              ep.method
                            )}`}
                          >
                            {shortMethod(ep.method)}
                          </span>
                          <span className="font-code-sm text-code-sm text-on-surface-variant truncate">
                            {ep.name || ep.path}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        );
      })}
    </div>
  );
};
