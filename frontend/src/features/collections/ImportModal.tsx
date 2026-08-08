import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { useCollectionStore, DEMO_COLLECTION } from '../../stores/useCollectionStore';
import { importCollection } from '../../api/collections';
import { X } from 'lucide-react';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose }) => {
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const setCollection = useCollectionStore((state) => state.setCollection);

  if (!isOpen) return null;

  const handleImport = async () => {
    try {
      setError(null);
      const parsed = await importCollection(jsonText);
      setCollection(parsed, false);
      setJsonText('');
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Failed to parse JSON collection';
      setError(msg);
    }
  };

  const handleLoadDemo = () => {
    // Standard mock parse for demo collection
    const endpoints = [
      { id: 0, name: "List products", method: "GET", path: "/v2/products", query: "?limit=20", headers: [], body: null, folder: "Catalog" },
      { id: 1, name: "Get product", method: "GET", path: "/v2/products/prd_284", query: "", headers: [], body: null, folder: "Catalog" },
      { id: 2, name: "Get order detail", method: "GET", path: "/v2/orders/ord_9War31", query: "", headers: [], body: null, folder: "Orders" },
      { id: 3, name: "Create order", method: "POST", path: "/v2/orders", query: "", headers: [], body: '{"sku":"TSHIRT-M","qty":2}', folder: "Orders" },
      { id: 4, name: "Health check", method: "GET", path: "/healthz", query: "", headers: [], body: null, folder: "" },
    ];
    setCollection({
      id: 'demo_col',
      name: 'Orders API — demo',
      endpoints,
      vars: { baseUrl: 'https://api.staging.acme.dev' },
    }, true);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-lg w-full max-w-xl p-5 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-text-primary">Import Postman Collection JSON</h3>
          <button onClick={onClose} className="text-text-faint hover:text-text-primary">
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          className="w-full h-64 bg-bg border border-border rounded p-3 font-mono text-xs text-text-primary outline-none focus:border-accent/60 resize-y"
          placeholder='Paste Postman v2.1 collection JSON here...'
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          spellCheck={false}
        />

        {error && (
          <div className="font-mono text-xs text-diff-removed bg-diff-removed/10 border border-diff-removed/30 p-2.5 rounded">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={handleLoadDemo}>
            Try with Demo Collection
          </Button>
          
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleImport} disabled={!jsonText.trim()}>
              Import Collection
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
