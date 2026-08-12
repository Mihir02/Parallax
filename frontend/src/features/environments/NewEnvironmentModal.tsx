import React, { useRef, useState } from 'react';
import { useEnvironmentStore } from '../../stores/useEnvironmentStore';
import { describeError } from '../../api/client';
import { FilePlus2, Upload, X } from 'lucide-react';

interface NewEnvironmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called after "Create manually" so the view can start a blank draft. */
  onCreateManually: () => void;
}

/**
 * The "New Environment" chooser: import an existing definition (Postman
 * environment export or Parallax's own shape) from a local file / pasted JSON,
 * or fall through to manual creation.
 */
export const NewEnvironmentModal: React.FC<NewEnvironmentModalProps> = ({
  isOpen,
  onClose,
  onCreateManually,
}) => {
  const importFromJson = useEnvironmentStore((s) => s.importFromJson);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPaste, setShowPaste] = useState(false);

  if (!isOpen) return null;

  const close = () => {
    setJsonText('');
    setError(null);
    setShowPaste(false);
    onClose();
  };

  const runImport = async (content: string) => {
    setBusy(true);
    setError(null);
    try {
      await importFromJson(content);
      close();
    } catch (err) {
      setError(describeError(err, 'Could not parse that environment file.'));
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    await runImport(await file.text());
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={close}
    >
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-lg p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
            New Environment
          </h3>
          <button
            onClick={close}
            aria-label="Close"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-md">
          {/* Import from local file */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="flex flex-col items-center gap-2 p-lg rounded-lg border border-outline-variant bg-surface-container-low hover:bg-surface-container-high hover:border-primary transition-all text-center disabled:opacity-50"
          >
            <Upload className="w-6 h-6 text-primary" />
            <span className="font-label-md text-label-md font-bold text-on-surface">
              Import from file
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              Postman environment export or a Parallax environment JSON.
            </span>
          </button>

          {/* Create manually */}
          <button
            onClick={() => {
              close();
              onCreateManually();
            }}
            className="flex flex-col items-center gap-2 p-lg rounded-lg border border-outline-variant bg-surface-container-low hover:bg-surface-container-high hover:border-primary transition-all text-center"
          >
            <FilePlus2 className="w-6 h-6 text-tertiary" />
            <span className="font-label-md text-label-md font-bold text-on-surface">
              Create manually
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              Start with an empty environment and add variables yourself.
            </span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <button
          onClick={() => setShowPaste((v) => !v)}
          className="font-label-md text-label-md text-primary hover:underline text-left"
        >
          {showPaste ? 'Hide paste area' : '…or paste environment JSON'}
        </button>

        {showPaste && (
          <div className="flex flex-col gap-2">
            <textarea
              className="w-full h-40 bg-surface-dim border border-outline-variant rounded p-3 font-mono text-xs text-on-surface outline-none focus:border-primary resize-y"
              placeholder='{ "name": "Staging", "values": [ { "key": "baseUrl", "value": "https://…" } ] }'
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
            />
            <div className="flex justify-end">
              <button
                onClick={() => void runImport(jsonText)}
                disabled={!jsonText.trim() || busy}
                className="px-md py-sm rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors disabled:opacity-50"
              >
                {busy ? 'Importing…' : 'Import'}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="font-mono text-xs text-error bg-error-container/20 border border-error/30 p-2.5 rounded select-text">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
