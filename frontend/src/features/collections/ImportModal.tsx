import React, { useState } from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { describeError } from '../../api/client';
import { X } from 'lucide-react';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Paste-or-upload import for Postman v2.x collections, parsed by Rust. */
export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose }) => {
  const importFromJson = useCollectionStore((s) => s.importFromJson);
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const close = () => {
    setError(null);
    setJsonText('');
    onClose();
  };

  const handleImport = async () => {
    setBusy(true);
    setError(null);
    try {
      await importFromJson(jsonText);
      close();
    } catch (err) {
      setError(describeError(err, 'Could not parse that collection.'));
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setJsonText(await file.text());
    setError(null);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={close}
    >
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-xl p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
            Import Postman Collection
          </h3>
          <button
            onClick={close}
            aria-label="Close"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-2">
          <span>Collection file</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            className="text-on-surface-variant file:mr-2 file:px-2 file:py-1 file:rounded file:border file:border-outline-variant file:bg-surface-container-high file:text-on-surface file:cursor-pointer"
          />
        </label>

        <textarea
          className="w-full h-64 bg-surface-dim border border-outline-variant rounded p-3 font-mono text-xs text-on-surface outline-none focus:border-primary resize-y"
          placeholder="…or paste Postman v2.1 collection JSON here"
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          spellCheck={false}
        />

        {error && (
          <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            onClick={close}
            className="px-md py-sm rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label-md text-label-md transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => void handleImport()}
            disabled={!jsonText.trim() || busy}
            className="px-md py-sm rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors disabled:opacity-50"
          >
            {busy ? 'Importing…' : 'Import Collection'}
          </button>
        </div>
      </div>
    </div>
  );
};
