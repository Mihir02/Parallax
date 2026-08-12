import React, { useMemo, useState } from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { useEnvironmentStore } from '../../stores/useEnvironmentStore';
import { Collection, CollectionEndpoint } from '../../types/collection';
import { methodClass, shortMethod } from '../request-editor/methodColors';
import { ContextMenu, ContextMenuItem } from '../../components/common/ContextMenu';
import {
  Copy,
  FilePlus2,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';

interface CollectionTreeProps {
  onSelectEndpoint: () => void;
  onImport: () => void;
}

/** What the open context menu is pointed at. */
type MenuTarget =
  | { type: 'root' }
  | { type: 'collection'; collectionId: string }
  | { type: 'folder'; collectionId: string; folder: string }
  | { type: 'endpoint'; collectionId: string; endpointId: number };

/** What is currently being renamed inline. */
type RenameTarget =
  | { type: 'collection'; collectionId: string }
  | { type: 'folder'; collectionId: string; folder: string }
  | { type: 'endpoint'; collectionId: string; endpointId: number };

interface OpenMenu {
  target: MenuTarget;
  x: number;
  y: number;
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

const sameTarget = (a: RenameTarget | null, b: MenuTarget): boolean => {
  if (!a) return false;
  if (a.type === 'collection' && b.type === 'collection')
    return a.collectionId === b.collectionId;
  if (a.type === 'folder' && b.type === 'folder')
    return a.collectionId === b.collectionId && a.folder === b.folder;
  if (a.type === 'endpoint' && b.type === 'endpoint')
    return a.collectionId === b.collectionId && a.endpointId === b.endpointId;
  return false;
};

/**
 * The collections sidebar: full CRUD over collections, folders and requests
 * via hover "⋯" buttons or right-click, with inline renaming.
 */
export const CollectionTree: React.FC<CollectionTreeProps> = ({
  onSelectEndpoint,
  onImport,
}) => {
  const {
    collections,
    remove,
    rename,
    createEndpoint,
    renameEndpoint,
    duplicateEndpoint,
    removeEndpoint,
    renameFolder,
    removeFolder,
    create,
  } = useCollectionStore();
  const openEndpoint = useEditorStore((s) => s.openEndpoint);
  const editorTabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const defaultEnvironmentId = useEnvironmentStore((s) => s.defaultEnvironmentId);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [renaming, setRenaming] = useState<RenameTarget | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const activeBinding = editorTabs.find((t) => t.id === activeTabId)?.binding ?? null;

  const grouped = useMemo(
    () =>
      collections.map((c: Collection) => ({
        collection: c,
        groups: groupByFolder(c.endpoints),
      })),
    [collections]
  );

  const openMenuAt = (e: React.MouseEvent, target: MenuTarget) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ target, x: e.clientX, y: e.clientY });
  };

  const beginRename = (target: RenameTarget, current: string) => {
    setRenaming(target);
    setRenameDraft(current);
  };

  const commitRename = async () => {
    if (!renaming) return;
    const value = renameDraft.trim();
    setRenaming(null);
    if (!value) return;
    if (renaming.type === 'collection') await rename(renaming.collectionId, value);
    else if (renaming.type === 'folder')
      await renameFolder(renaming.collectionId, renaming.folder, value);
    else await renameEndpoint(renaming.collectionId, renaming.endpointId, value);
  };

  const openInEditor = (collectionId: string, endpoint: CollectionEndpoint) => {
    openEndpoint(collectionId, endpoint, defaultEnvironmentId());
    onSelectEndpoint();
  };

  const newRequestIn = async (collectionId: string, folder: string) => {
    const created = await createEndpoint(collectionId, folder);
    if (created) {
      openInEditor(collectionId, created);
      beginRename(
        { type: 'endpoint', collectionId, endpointId: created.id },
        created.name
      );
    }
  };

  const newCollection = async () => {
    const created = await create('New Collection');
    if (created) beginRename({ type: 'collection', collectionId: created.id }, created.name);
  };

  const menuItems = (target: MenuTarget): ContextMenuItem[] => {
    switch (target.type) {
      case 'root':
        return [
          { label: 'New collection', icon: FolderPlus, onClick: () => void newCollection() },
          { label: 'Import Postman collection…', icon: Upload, onClick: onImport },
        ];
      case 'collection': {
        const c = collections.find((x) => x.id === target.collectionId);
        return [
          {
            label: 'New request',
            icon: FilePlus2,
            onClick: () => void newRequestIn(target.collectionId, ''),
          },
          {
            label: 'Rename',
            icon: Pencil,
            onClick: () =>
              beginRename({ type: 'collection', collectionId: target.collectionId }, c?.name ?? ''),
          },
          {
            label: 'Delete collection',
            icon: Trash2,
            danger: true,
            onClick: () => {
              if (
                window.confirm(
                  `Delete "${c?.name}" and its ${c?.endpoints.length ?? 0} requests?`
                )
              ) {
                void remove(target.collectionId);
              }
            },
          },
        ];
      }
      case 'folder':
        return [
          {
            label: 'New request in folder',
            icon: FilePlus2,
            onClick: () => void newRequestIn(target.collectionId, target.folder),
          },
          {
            label: 'Rename folder',
            icon: Pencil,
            onClick: () =>
              beginRename(
                { type: 'folder', collectionId: target.collectionId, folder: target.folder },
                target.folder
              ),
          },
          {
            label: 'Delete folder & requests',
            icon: Trash2,
            danger: true,
            onClick: () => {
              if (window.confirm(`Delete folder "${target.folder}" and every request in it?`)) {
                void removeFolder(target.collectionId, target.folder);
              }
            },
          },
        ];
      case 'endpoint': {
        const ep = collections
          .find((x) => x.id === target.collectionId)
          ?.endpoints.find((e) => e.id === target.endpointId);
        return [
          {
            label: 'Open in editor',
            icon: FilePlus2,
            onClick: () => {
              if (ep) openInEditor(target.collectionId, ep);
            },
          },
          {
            label: 'Rename',
            icon: Pencil,
            onClick: () =>
              beginRename(
                {
                  type: 'endpoint',
                  collectionId: target.collectionId,
                  endpointId: target.endpointId,
                },
                ep?.name ?? ''
              ),
          },
          {
            label: 'Duplicate',
            icon: Copy,
            onClick: () => void duplicateEndpoint(target.collectionId, target.endpointId),
          },
          {
            label: 'Delete request',
            icon: Trash2,
            danger: true,
            onClick: () => {
              if (window.confirm(`Delete request "${ep?.name}"?`)) {
                void removeEndpoint(target.collectionId, target.endpointId);
              }
            },
          },
        ];
      }
    }
  };

  const renameInput = (
    <input
      value={renameDraft}
      onChange={(e) => setRenameDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void commitRename();
        if (e.key === 'Escape') setRenaming(null);
      }}
      onBlur={() => void commitRename()}
      onClick={(e) => e.stopPropagation()}
      autoFocus
      aria-label="Rename"
      className="bg-surface-container border border-primary px-1 py-0.5 rounded text-on-surface font-label-md text-label-md outline-none w-full min-w-0"
    />
  );

  /** Hover "⋯" affordance shared by all three row types. */
  const moreButton = (target: MenuTarget) => (
    <button
      onClick={(e) => openMenuAt(e, target)}
      title="Actions"
      aria-label="Actions"
      className="opacity-0 group-hover/row:opacity-100 text-on-surface-variant hover:text-on-surface transition-opacity px-0.5 shrink-0"
    >
      <MoreHorizontal className="w-3.5 h-3.5" />
    </button>
  );

  const toggle = (key: string) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="flex-1 overflow-y-auto flex flex-col py-sm min-h-0">
      {/* Header */}
      <div className="px-sm flex items-center justify-between mb-sm mt-xs shrink-0 group/row">
        <span className="font-label-md text-label-md font-bold text-on-surface-variant uppercase tracking-wider">
          Collections
        </span>
        <button
          onClick={(e) => openMenuAt(e, { type: 'root' })}
          title="New collection or import"
          aria-label="New collection or import"
          className="text-on-surface-variant hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
        </button>
      </div>

      {collections.length === 0 ? (
        <div className="px-sm py-2 font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
          No collections yet. Use <span className="text-on-surface">+</span> to create one or
          import from Postman.
        </div>
      ) : (
        <div className="flex flex-col px-xs">
          {grouped.map(({ collection, groups }) => {
            const isCollapsed = collapsed[collection.id];
            const collectionTarget: MenuTarget = {
              type: 'collection',
              collectionId: collection.id,
            };
            return (
              <div key={collection.id} className="flex flex-col mb-[2px]">
                {/* Collection row */}
                <div
                  className="flex items-center gap-xs group/row rounded hover:bg-surface-container-highest"
                  onContextMenu={(e) => openMenuAt(e, collectionTarget)}
                >
                  <button
                    onClick={() => toggle(collection.id)}
                    className="flex items-center gap-xs px-xs py-[4px] text-on-surface flex-1 text-left min-w-0"
                  >
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
                      {isCollapsed ? 'folder' : 'folder_open'}
                    </span>
                    {sameTarget(renaming, collectionTarget) ? (
                      renameInput
                    ) : (
                      <span className="font-label-md text-label-md truncate flex-1 font-bold">
                        {collection.name}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-on-surface-variant shrink-0">
                      {collection.endpoints.length}
                    </span>
                  </button>
                  {moreButton(collectionTarget)}
                </div>

                {!isCollapsed &&
                  groups.map(({ folder, endpoints }) => {
                    const folderTarget: MenuTarget = {
                      type: 'folder',
                      collectionId: collection.id,
                      folder,
                    };
                    return (
                      <div key={`${collection.id}:${folder}`} className="flex flex-col">
                        {folder && (
                          <div
                            className="flex items-center gap-xs pl-md pr-xs py-[2px] group/row rounded hover:bg-surface-container-highest"
                            onContextMenu={(e) => openMenuAt(e, folderTarget)}
                          >
                            {sameTarget(renaming, folderTarget) ? (
                              renameInput
                            ) : (
                              <span className="font-label-md text-label-md text-on-surface-variant truncate flex-1">
                                {folder}
                              </span>
                            )}
                            {moreButton(folderTarget)}
                          </div>
                        )}

                        <div
                          className={`flex flex-col gap-[1px] ${
                            folder
                              ? 'pl-md ml-[9px] border-l border-outline-variant'
                              : 'pl-sm'
                          }`}
                        >
                          {endpoints.map((ep) => {
                            const endpointTarget: MenuTarget = {
                              type: 'endpoint',
                              collectionId: collection.id,
                              endpointId: ep.id,
                            };
                            const isSelected =
                              activeBinding?.collectionId === collection.id &&
                              activeBinding?.endpointId === ep.id;
                            return (
                              <div
                                key={ep.id}
                                className={`flex items-center gap-xs group/row rounded min-w-0 ${
                                  isSelected
                                    ? 'bg-surface-container border-l-2 border-primary'
                                    : 'hover:bg-surface-container-highest border-l-2 border-transparent'
                                }`}
                                onContextMenu={(e) => openMenuAt(e, endpointTarget)}
                              >
                                <button
                                  onClick={() => openInEditor(collection.id, ep)}
                                  title={`${ep.method} ${ep.path}${ep.query}`}
                                  className="flex items-center gap-sm px-xs py-[4px] flex-1 text-left min-w-0"
                                >
                                  <span
                                    className={`font-code-sm text-code-sm font-bold min-w-[32px] uppercase tracking-tight shrink-0 ${methodClass(
                                      ep.method
                                    )}`}
                                  >
                                    {shortMethod(ep.method)}
                                  </span>
                                  {sameTarget(renaming, endpointTarget) ? (
                                    renameInput
                                  ) : (
                                    <span className="font-code-sm text-code-sm text-on-surface-variant truncate">
                                      {ep.name || ep.path}
                                    </span>
                                  )}
                                </button>
                                {moreButton(endpointTarget)}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
              </div>
            );
          })}
        </div>
      )}

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems(menu.target)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
};
