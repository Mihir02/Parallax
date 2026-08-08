import React, { useEffect, useState } from 'react';
import { fetchHistory, HistorySummaryItem } from '../../api/history';
import { MethodBadge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Search, RefreshCw } from 'lucide-react';

export const HistoryView: React.FC = () => {
  const [history, setHistory] = useState<HistorySummaryItem[]>([]);
  const [search, setSearch] = useState('');

  const loadHistory = () => {
    fetchHistory()
      .then(setHistory)
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const filteredHistory = history.filter(
    (h) =>
      h.path.toLowerCase().includes(search.toLowerCase()) ||
      h.endpoint_name.toLowerCase().includes(search.toLowerCase()) ||
      h.method.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col p-6 gap-4 bg-bg select-none overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Execution History Log</h1>
          <p className="text-xs text-text-faint mt-1">
            Historical record of all dual-environment API comparisons and diff snapshots.
          </p>
        </div>
        <button
          onClick={loadHistory}
          className="text-xs font-mono border border-border bg-surface px-3 py-1.5 rounded hover:bg-surface-container-high transition-colors flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Log
        </button>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-faint" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search history by path, method, or endpoint..."
          className="pl-9"
        />
      </div>

      {/* History Log Table */}
      <div className="border border-border rounded-lg bg-surface overflow-hidden flex flex-col">
        <div className="grid grid-cols-[140px_90px_1fr_180px_120px_140px] bg-surface-low border-b border-border text-[10.5px] uppercase font-semibold text-text-faint p-3 tracking-wider">
          <div>Timestamp</div>
          <div>Method</div>
          <div>Endpoint Path</div>
          <div>Environments</div>
          <div>Latency</div>
          <div>Diff Summary</div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-text-faint">
            {search ? 'No historical runs matching search criteria.' : 'No comparison history recorded.'}
          </div>
        ) : (
          filteredHistory.map((item) => {
            const diffs =
              item.added_count + item.removed_count + item.modified_count + item.structural_count;
            return (
              <div
                key={item.id}
                className="grid grid-cols-[140px_90px_1fr_180px_120px_140px] border-b border-border/40 p-3 items-center text-xs font-mono hover:bg-surface-container-high transition-colors"
              >
                <div className="text-text-faint text-[11px]">
                  {new Date(item.created_at).toLocaleTimeString()}
                </div>
                <MethodBadge method={item.method} />
                <div className="truncate text-text-primary font-medium">{item.path}</div>
                <div className="text-text-faint truncate">
                  {item.env_a_name} vs {item.env_b_name}
                </div>
                <div className="text-text-faint text-[11px]">
                  {item.time_a_ms}ms / {item.time_b_ms}ms
                </div>
                <div>
                  {diffs === 0 ? (
                    <span className="text-diff-added text-[11px] bg-diff-added/10 border border-diff-added/30 px-2 py-0.5 rounded">
                      Identical
                    </span>
                  ) : (
                    <span className="text-diff-modified text-[11px] bg-diff-modified/10 border border-diff-modified/30 px-2 py-0.5 rounded">
                      +{item.added_count} -{item.removed_count} ~{item.modified_count}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
