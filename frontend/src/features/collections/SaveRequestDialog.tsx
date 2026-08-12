import React, { useMemo, useState } from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { endpointFromSpec } from './endpointSpec';
import { X } from 'lucide-react';

interface SaveRequestDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Tab being saved; the dialog reads its request from the editor store. */
  tabId: string;
}

const NEW_COLLECTION = '__new__';

/** Save/Save-As a request into a collection, optionally creating the collection. */
export const SaveRequestDialog: React.FC<SaveRequestDialogProps> = ({
  isOpen,
  onClose,
  tabId,
}) => {
  const collections = useCollectionStore((s) => s.collections);
  const createCollection = useCollectionStore((s) => s.create);
  const saveEndpoint = useCollectionStore((s) => s.saveEndpoint);

  const tab = useEditorStore((s) => s.tabs.find((t) => t.id === tabId));
  const markSaved = useEditorStore((s) => s.markSaved);

  const [collectionId, setCollectionId] = useState<string>(
    collections[0]?.id ?? NEW_COLLECTION
  );
  const [newCollectionName, setNewCollectionName] = useState('');
  const [requestName, setRequestName] = useState('');
  const [folder, setFolder] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Prefill from the tab each time the dialog opens.
  const openedFor = useMemo(() => (isOpen ? tabId : null), [isOpen, tabId]);
  React.useEffect(() => {
    if (!openedFor || !tab) return;
    setRequestName(tab.title === 'New Request' ? '' : tab.title);
    setCollectionId(
      tab.binding?.collectionId ?? collections[0]?.id ?? NEW_COLLECTION
    );
    setFolder('');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedFor]);

  if (!isOpen || !tab) return null;

  const isNew = collectionId === NEW_COLLECTION;

  const handleSave = async () => {
    setBusy(true);
    setError(null);
    try {
      let targetId = collectionId;
      if (isNew) {
        if (!newCollectionName.trim()) {
          setError('Name the new collection first.');
          return;
        }
        const created = await createCollection(newCollectionName.trim());
        if (!created) {
          setError('Could not create the collection.');
          return;
        }
        targetId = created.id;
      }

      const name = requestName.trim() || tab.request.url || 'Untitled request';
      const endpoint = endpointFromSpec(tab.request, name, folder);
      const saved = await saveEndpoint(targetId, endpoint);
      if (!saved) {
        setError('Could not save the request.');
        return;
      }
      markSaved(tab.id, { collectionId: targetId, endpointId: saved.id }, name);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const fieldClass =
    'w-full bg-surface-dim border border-outline-variant rounded px-sm py-[6px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary';
  const labelClass =
    'flex flex-col gap-1 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] font-bold';

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-md p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
            Save Request
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className={labelClass}>
          <span>Request Name</span>
          <input
            className={fieldClass}
            value={requestName}
            onChange={(e) => setRequestName(e.target.value)}
            placeholder="Get user profile"
            autoFocus
          />
        </label>

        <label className={labelClass}>
          <span>Collection</span>
          <select
            className={`${fieldClass} cursor-pointer`}
            value={collectionId}
            onChange={(e) => setCollectionId(e.target.value)}
          >
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NEW_COLLECTION}>+ New collection…</option>
          </select>
        </label>

        {isNew && (
          <label className={labelClass}>
            <span>New Collection Name</span>
            <input
              className={fieldClass}
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="My API"
            />
          </label>
        )}

        <label className={labelClass}>
          <span>Folder (optional)</span>
          <input
            className={fieldClass}
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="Users"
          />
        </label>

        {error && (
          <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-md py-sm rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label-md text-label-md transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleSave()}
            disabled={busy}
            className="px-md py-sm rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save Request'}
          </button>
        </div>
      </div>
    </div>
  );
};
