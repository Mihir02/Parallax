import React, { useState } from 'react';
import { CollectionEndpoint } from '../../types/collection';
import { MethodBadge, METHOD_COLORS } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Plus, Trash2 } from 'lucide-react';

interface RequestEditorProps {
  endpoint: CollectionEndpoint | null;
  varValues: Record<string, string>;
}

export const RequestEditor: React.FC<RequestEditorProps> = ({ endpoint, varValues }) => {
  const [activeTab, setActiveTab] = useState<'headers' | 'params' | 'body'>('headers');
  const [headers, setHeaders] = useState(endpoint?.headers || []);
  const [body, setBody] = useState(endpoint?.body || '');

  if (!endpoint) {
    return (
      <div className="p-8 text-center text-text-faint font-mono text-xs select-none">
        Select an endpoint from the sidebar to inspect or edit request properties.
      </div>
    );
  }

  const addHeader = () => {
    setHeaders([...headers, { key: '', value: '' }]);
  };

  const removeHeader = (index: number) => {
    setHeaders(headers.filter((_, i) => i !== index));
  };

  const updateHeader = (index: number, key: string, value: string) => {
    const updated = [...headers];
    updated[index] = { key, value };
    setHeaders(updated);
  };

  return (
    <div className="flex flex-col border-b border-border bg-surface-container select-none">
      {/* URL & Method Bar */}
      <div className="p-3 flex items-center gap-2 border-b border-border">
        <div className="bg-bg border border-border rounded px-2.5 py-1.5 flex items-center gap-2">
          <MethodBadge method={endpoint.method} />
        </div>
        <div className="flex-1 bg-bg border border-border rounded px-3 py-1.5 font-mono text-xs text-text-primary truncate">
          {endpoint.path}
          {endpoint.query}
        </div>
      </div>

      {/* Editor Sub-Tabs */}
      <div className="flex items-center gap-1 px-3 border-b border-border bg-surface-low text-xs">
        <button
          onClick={() => setActiveTab('headers')}
          className={`px-3 py-1.5 font-medium border-b-2 transition-colors ${
            activeTab === 'headers'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-faint hover:text-text-muted'
          }`}
        >
          Headers ({headers.length})
        </button>
        <button
          onClick={() => setActiveTab('params')}
          className={`px-3 py-1.5 font-medium border-b-2 transition-colors ${
            activeTab === 'params'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-faint hover:text-text-muted'
          }`}
        >
          Query Params
        </button>
        <button
          onClick={() => setActiveTab('body')}
          className={`px-3 py-1.5 font-medium border-b-2 transition-colors ${
            activeTab === 'body'
              ? 'border-accent text-accent'
              : 'border-transparent text-text-faint hover:text-text-muted'
          }`}
        >
          Body
        </button>
      </div>

      {/* Tab Panels */}
      <div className="p-3">
        {activeTab === 'headers' && (
          <div className="flex flex-col gap-2">
            {headers.map((h, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={h.key}
                  onChange={(e) => updateHeader(i, e.target.value, h.value)}
                  placeholder="Header Name (e.g. Accept)"
                  className="flex-1"
                />
                <Input
                  value={h.value}
                  onChange={(e) => updateHeader(i, h.key, e.target.value)}
                  placeholder="Header Value"
                  className="flex-1"
                />
                <button
                  onClick={() => removeHeader(i)}
                  className="text-text-faint hover:text-diff-removed p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={addHeader} className="self-start mt-1">
              <Plus className="w-3.5 h-3.5 mr-1" /> Add Header
            </Button>
          </div>
        )}

        {activeTab === 'params' && (
          <div className="font-mono text-xs text-text-muted">
            Query string parameters auto-extracted from path:{' '}
            <span className="text-accent">{endpoint.query || 'none'}</span>
          </div>
        )}

        {activeTab === 'body' && (
          <textarea
            className="w-full h-32 bg-bg border border-border rounded p-3 font-mono text-xs text-text-primary outline-none focus:border-accent/60 resize-y"
            placeholder='{"key": "value"}'
            value={body}
            onChange={(e) => setBody(e.target.value)}
            spellCheck={false}
          />
        )}
      </div>
    </div>
  );
};
