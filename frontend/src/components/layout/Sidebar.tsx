import React, { useRef } from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { useEnvironmentStore } from '../../stores/useEnvironmentStore';
import { useComparisonStore } from '../../stores/useComparisonStore';
import { MethodBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Eye, EyeOff, Upload, FileText, Play } from 'lucide-react';
import { importCollection } from '../../api/collections';

interface SidebarProps {
  onOpenImportModal: () => void;
  onRunComparison: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenImportModal, onRunComparison }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showAuth, setShowAuth] = React.useState(false);

  const { collection, selectedId, setCollection, selectEndpoint, varValues, setVarValue } =
    useCollectionStore();

  const { envA, envB, authHeader, setEnvA, setEnvB, setAuthHeader, applyDemoEnvironments } =
    useEnvironmentStore();

  const { running } = useComparisonStore();

  const selectedEndpoint = collection?.endpoints.find((e) => e.id === selectedId) || null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const text = evt.target?.result as string;
        const parsed = await importCollection(text);
        setCollection(parsed, false);
      } catch (err) {
        alert('Could not parse file as Postman collection.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDemo = () => {
    applyDemoEnvironments();
    const endpoints = [
      { id: 0, name: "List products", method: "GET", path: "/v2/products", query: "?limit=20", headers: [], body: null, folder: "Catalog" },
      { id: 1, name: "Get product", method: "GET", path: "/v2/products/prd_284", query: "", headers: [], body: null, folder: "Catalog" },
      { id: 2, name: "Get order detail", method: "GET", path: "/v2/orders/ord_9War31", query: "", headers: [], body: null, folder: "Orders" },
      { id: 3, name: "Create order", method: "POST", path: "/v2/orders", query: "", headers: [], body: '{"sku":"TSHIRT-M","qty":2}', folder: "Orders" },
      { id: 4, name: "Health check", method: "GET", path: "/healthz", query: "", headers: [], body: null, folder: "" },
    ];
    setCollection(
      {
        id: 'demo_col',
        name: 'Orders API — demo',
        endpoints,
        vars: { baseUrl: 'https://api.staging.acme.dev' },
      },
      true
    );
  };

  // Group endpoints by folder
  const groupedEndpoints = React.useMemo(() => {
    if (!collection) return new Map();
    const map = new Map<string, typeof collection.endpoints>();
    for (const ep of collection.endpoints) {
      const folder = ep.folder || '';
      if (!map.has(folder)) map.set(folder, []);
      map.get(folder)!.push(ep);
    }
    return map;
  }, [collection]);

  const canRun = selectedEndpoint && envA.trim() && envB.trim() && !running;

  return (
    <aside className="w-80 bg-surface-low border-r border-border flex flex-col p-3 gap-4 shrink-0 overflow-y-auto select-none">
      {/* 1. Collection Actions */}
      <div className="flex flex-col gap-2">
        <div className="text-[10.5px] uppercase font-semibold text-text-faint tracking-wider">
          1 &middot; Collection
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-3 h-3 mr-1" /> Upload .json
          </Button>
          <Button variant="secondary" size="sm" onClick={onOpenImportModal}>
            <FileText className="w-3 h-3 mr-1" /> Paste
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDemo}>
            Demo
          </Button>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".json,application/json"
          className="hidden"
        />

        {collection && (
          <div className="text-xs text-text-muted mt-1">
            <span className="font-semibold text-text-primary">{collection.name}</span> &middot;{' '}
            {collection.endpoints.length} requests
          </div>
        )}
      </div>

      {/* 2. Endpoint Picker */}
      {collection && (
        <div className="flex flex-col gap-1 min-h-[140px] flex-1">
          <div className="text-[10.5px] uppercase font-semibold text-text-faint tracking-wider mb-1">
            2 &middot; Pick Endpoint
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto flex-1 pr-1">
            {Array.from(groupedEndpoints.entries()).map(([folder, eps]) => (
              <div key={folder || 'root'} className="flex flex-col gap-0.5">
                {folder && (
                  <div className="text-[10.5px] uppercase font-medium text-text-faint px-2 pt-2 pb-0.5">
                    &#9656; {folder}
                  </div>
                )}
                {eps.map((e: any) => {
                  const isActive = selectedId === e.id;
                  return (
                    <button
                      key={e.id}
                      onClick={() => selectEndpoint(e.id)}
                      className={`w-full text-left flex items-start gap-2 p-1.5 rounded transition-colors border ${
                        isActive
                          ? 'border-accent/40 bg-accent/10 text-text-primary'
                          : 'border-transparent hover:bg-surface-container-high text-text-muted'
                      }`}
                    >
                      <MethodBadge method={e.method} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{e.name}</div>
                        <div className="font-mono text-[10.5px] text-text-faint truncate">
                          {e.path}
                          {e.query}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Variables Quick Editor */}
      {collection && Object.keys(varValues).length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-[10.5px] uppercase font-semibold text-text-faint tracking-wider">
            3 &middot; Variables
          </div>
          <div className="flex flex-col gap-1.5">
            {Object.entries(varValues).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[100px_1fr] items-center gap-2">
                <span className="font-mono text-[11px] text-text-muted truncate" title={k}>
                  {k}
                </span>
                <Input
                  value={v}
                  onChange={(e) => setVarValue(k, e.target.value)}
                  placeholder="value"
                  warn={!v}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Environments */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-border">
        <div className="text-[10.5px] uppercase font-semibold text-text-faint tracking-wider">
          4 &middot; Environments
        </div>

        <label className="flex flex-col gap-1 text-[10.5px] uppercase font-medium text-text-faint">
          <span>Base URL &mdash; Environment A</span>
          <Input
            value={envA}
            onChange={(e) => setEnvA(e.target.value)}
            placeholder="https://api.staging.example.com"
          />
        </label>

        <label className="flex flex-col gap-1 text-[10.5px] uppercase font-medium text-text-faint">
          <span>Base URL &mdash; Environment B</span>
          <Input
            value={envB}
            onChange={(e) => setEnvB(e.target.value)}
            placeholder="https://api.example.com"
          />
        </label>

        <label className="flex flex-col gap-1 text-[10.5px] uppercase font-medium text-text-faint">
          <span>Authorization Header (optional)</span>
          <div className="relative">
            <Input
              type={showAuth ? 'text' : 'password'}
              value={authHeader}
              onChange={(e) => setAuthHeader(e.target.value)}
              placeholder="Bearer eyJhbGci..."
              className="pr-8"
            />
            <button
              type="button"
              onClick={() => setShowAuth(!showAuth)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-faint hover:text-text-primary"
            >
              {showAuth ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </label>

        <Button
          variant="primary"
          size="lg"
          onClick={onRunComparison}
          disabled={!canRun}
          className="mt-1 w-full flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4 fill-current" />
          {running
            ? 'Executing...'
            : selectedEndpoint
            ? `Run & Compare ${selectedEndpoint.method} ${selectedEndpoint.path}`
            : 'Run & Compare'}
        </Button>
        <div className="text-[10.5px] text-text-faint leading-relaxed">
          Parallel request execution via local Rust engine. Semantic diff highlights reordered key/array differences automatically.
        </div>
      </div>
    </aside>
  );
};
