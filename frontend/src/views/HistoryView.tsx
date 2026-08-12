import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HistoryItem,
  deleteHistoryItem,
  describeError,
  getHistory,
} from '../api/client';
import { Clock, Filter, History, RefreshCw, Trash2 } from 'lucide-react';

interface HistoryViewProps {
  onRestore: (item: HistoryItem) => void;
}

export function formatTimeAgo(dateStr: string, now: Date = new Date()): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    return `${m} min${m === 1 ? '' : 's'} ago`;
  }
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    return `${h} hr${h === 1 ? '' : 's'} ago`;
  }
  const d = Math.floor(seconds / 86400);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

type FilterId = 'All' | 'JSON Compare' | 'API Compare';

export const HistoryView: React.FC<HistoryViewProps> = ({ onRestore }) => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<FilterId>('All');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await getHistory());
    } catch (err) {
      setError(describeError(err, 'Could not load history from the backend.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => items.filter((i) => filterType === 'All' || i.comparison_type === filterType),
    [items, filterType]
  );

  const remove = async (event: React.MouseEvent, id: string) => {
    event.stopPropagation();
    try {
      await deleteHistoryItem(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(describeError(err, 'Could not delete that history entry.'));
    }
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden text-on-surface">
      <div className="h-12 border-b border-outline-variant flex items-center justify-between px-md shrink-0 bg-surface select-none">
        <div className="flex items-center gap-sm">
          <History className="w-5 h-5 text-primary" />
          <span className="font-headline-md text-headline-md font-bold">Comparison History</span>
          <div className="h-4 w-px bg-outline-variant mx-xs" />
          <span className="font-label-md text-label-md text-on-surface-variant">
            {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        <div className="flex items-center gap-sm">
          <button
            onClick={() => void load()}
            title="Reload history"
            className="p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 absolute left-2.5 text-on-surface-variant pointer-events-none" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as FilterId)}
              aria-label="Filter by comparison type"
              className="bg-surface-container-low border border-outline-variant rounded text-on-surface focus:border-primary h-8 pl-8 pr-6 font-body-sm text-body-sm cursor-pointer outline-none font-medium"
            >
              <option value="All">All Comparisons</option>
              <option value="JSON Compare">Quick JSON Compare</option>
              <option value="API Compare">API Response Compare</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-md py-2 border-b border-outline-variant bg-error-container/20 text-error text-xs shrink-0 select-text">
          {error}
        </div>
      )}

      <div className="grid grid-cols-[130px_110px_1fr_150px_110px_36px] gap-sm px-md py-sm border-b border-outline-variant bg-surface-container-lowest text-on-surface-variant uppercase tracking-wider text-[10px] select-none shrink-0 font-bold">
        <div>Type</div>
        <div>Source</div>
        <div>Comparison Target</div>
        <div className="text-right">Divergences</div>
        <div className="text-right">Time</div>
        <div />
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col divide-y divide-outline-variant/40">
        {loading ? (
          <div className="p-8 text-center text-on-surface-variant font-mono text-xs">
            Loading history records…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-on-surface-variant font-mono text-xs flex flex-col items-center gap-2">
            <Clock className="w-8 h-8 text-outline-variant opacity-60" />
            <span>No comparison history recorded yet.</span>
            <span className="text-[11px]">
              Run a Quick JSON Compare or an API comparison to save your first entry.
            </span>
          </div>
        ) : (
          filtered.map((item) => {
            const total =
              item.added_count + item.removed_count + item.modified_count + item.structural_count;
            const isApi = item.comparison_type === 'API Compare';

            return (
              <button
                key={item.id}
                onClick={() => onRestore(item)}
                title="Restore this comparison"
                className="grid grid-cols-[130px_110px_1fr_150px_110px_36px] gap-sm px-md py-2.5 hover:bg-surface-container-highest transition-colors items-center group text-left"
              >
                <div>
                  <span
                    className={`font-body-md font-bold text-xs px-2 py-0.5 rounded border inline-block ${
                      isApi
                        ? 'border-secondary/40 bg-secondary/10 text-secondary'
                        : 'border-primary/40 bg-primary/10 text-primary'
                    }`}
                  >
                    {item.comparison_type}
                  </span>
                </div>

                <div>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-outline-variant bg-surface-container text-on-surface-variant inline-block">
                    {item.source}
                  </span>
                </div>

                <div className="flex flex-col min-w-0">
                  <span className="flex items-center gap-2 font-mono text-xs text-on-surface truncate font-semibold group-hover:text-primary transition-colors">
                    <span className="truncate">{item.left_label}</span>
                    <span className="text-on-surface-variant/60 font-normal">↔</span>
                    <span className="truncate">{item.right_label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant truncate">
                    {isApi
                      ? `${item.method} ${item.path} · ${item.status_a} / ${item.status_b}`
                      : `Array matching: ${item.array_strategy}`}
                  </span>
                </div>

                <div className="text-right font-mono text-xs">
                  {total === 0 ? (
                    <span className="text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded text-[11px] border border-emerald-400/20">
                      Identical
                    </span>
                  ) : (
                    <span className="text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded text-[11px] border border-amber-400/20">
                      {total} {total === 1 ? 'difference' : 'differences'}
                    </span>
                  )}
                </div>

                <div className="text-right font-mono text-xs text-on-surface-variant">
                  {formatTimeAgo(item.created_at)}
                </div>

                <div className="flex justify-end">
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => void remove(e, item.id)}
                    title="Delete this entry"
                    className="opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-error transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </main>
  );
};
