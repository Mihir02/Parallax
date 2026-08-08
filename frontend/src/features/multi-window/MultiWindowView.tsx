import React, { useState } from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { MethodBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Columns3, Play } from 'lucide-react';

export const MultiWindowView: React.FC = () => {
  const { collection, selectedId } = useCollectionStore();
  const selectedEndpoint = collection?.endpoints.find((e) => e.id === selectedId) || null;

  const [envs, setEnvs] = useState([
    { name: 'Local Dev', url: 'http://localhost:8080', status: 200, latency: 45, payload: '{"status":"ok","version":"1.4.0","flags":["feature_x"]}' },
    { name: 'Staging', url: 'https://api.staging.acme.dev', status: 200, latency: 124, payload: '{"status":"ok","version":"1.4.0-rc2","flags":["feature_x","beta"]}' },
    { name: 'Production', url: 'https://api.prod.acme.dev', status: 200, latency: 89, payload: '{"status":"ok","version":"1.3.9","flags":[]}' },
  ]);

  return (
    <div className="flex-1 min-h-0 flex flex-col p-6 gap-4 bg-bg select-none overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary flex items-center gap-2">
            <Columns3 className="w-5 h-5 text-accent" /> Multi-Window Environment Comparison
          </h1>
          <p className="text-xs text-text-faint mt-1">
            Compare live responses simultaneously across 3+ environments side-by-side.
          </p>
        </div>

        {selectedEndpoint && (
          <Button variant="primary" className="flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5 fill-current" /> Run Multi-Environment Test
          </Button>
        )}
      </div>

      {selectedEndpoint ? (
        <div className="flex items-center gap-2 p-3 bg-surface border border-border rounded-lg">
          <MethodBadge method={selectedEndpoint.method} />
          <div className="font-mono text-xs text-text-primary font-semibold">
            {selectedEndpoint.name}
          </div>
          <div className="font-mono text-xs text-text-faint ml-2">
            {selectedEndpoint.path}{selectedEndpoint.query}
          </div>
        </div>
      ) : (
        <div className="p-4 bg-surface border border-border rounded text-xs font-mono text-text-faint">
          Pick an endpoint from the sidebar to evaluate across all environments.
        </div>
      )}

      {/* Multi Grid Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0">
        {envs.map((env, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-lg flex flex-col overflow-hidden"
          >
            {/* Column Header */}
            <div className="p-3 border-b border-border bg-surface-low flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-text-primary">{env.name}</span>
                <span className="font-mono text-[11px] text-diff-added bg-diff-added/10 border border-diff-added/30 px-2 py-0.5 rounded">
                  {env.status} OK
                </span>
              </div>
              <div className="font-mono text-[10.5px] text-text-faint truncate">{env.url}</div>
              <div className="font-mono text-[10.5px] text-text-faint mt-1">
                Latency: <span className="text-text-muted">{env.latency} ms</span>
              </div>
            </div>

            {/* Payload View */}
            <div className="p-3 flex-1 font-mono text-xs text-text-muted overflow-y-auto bg-bg">
              <pre className="whitespace-pre-wrap font-mono text-xs text-emerald-400">
                {JSON.stringify(JSON.parse(env.payload), null, 2)}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
