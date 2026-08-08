import React, { useState, useEffect } from 'react';
import { getHistory, HistoryItem } from '../api/client';
import { Clock, Filter, History, ChevronRight } from 'lucide-react';

interface HistoryViewProps {
  onSelectHistory?: (item: HistoryItem) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onSelectHistory }) => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filterType, setFilterType] = useState<string>('All');

  useEffect(() => {
    async function loadHistory() {
      setLoading(true);
      const data = await getHistory();
      setItems(data);
      setLoading(false);
    }
    loadHistory();
  }, []);

  const filteredItems = items.filter((item) => {
    if (filterType === 'All') return true;
    if (filterType === 'JSON Compare') return item.comparison_type === 'JSON Compare';
    if (filterType === 'API Compare') return item.comparison_type === 'API Compare';
    return true;
  });

  const formatTimeAgo = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
      if (diffSec < 60) return 'Just now';
      if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mins ago`;
      if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hrs ago`;
      return `${Math.floor(diffSec / 86400)} days ago`;
    } catch (e) {
      return dateStr;
    }
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden text-on-surface">
      {/* Secondary Header: Controls */}
      <div className="h-12 border-b border-outline-variant flex items-center justify-between px-md shrink-0 bg-surface select-none">
        <div className="flex items-center gap-sm">
          <History className="w-5 h-5 text-primary" />
          <span className="font-headline-md text-headline-md font-bold text-on-surface">Comparison History</span>
          <div className="h-4 w-px bg-outline-variant mx-xs"></div>
          <span className="font-label-md text-label-md text-on-surface-variant">
            {filteredItems.length} items found
          </span>
        </div>

        <div className="flex items-center gap-sm">
          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 absolute left-2.5 text-on-surface-variant pointer-events-none" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-surface-container-low border border-outline-variant rounded text-on-surface focus:border-primary focus:ring-1 focus:ring-primary h-8 pl-8 pr-6 py-0 font-body-sm text-body-sm transition-colors cursor-pointer outline-none font-medium"
            >
              <option value="All">All Comparisons</option>
              <option value="JSON Compare">Quick JSON Compare</option>
              <option value="API Compare">API Response Compare</option>
            </select>
          </div>
        </div>
      </div>

      {/* List Header */}
      <div className="grid grid-cols-[130px_110px_1fr_160px_120px_40px] gap-sm px-md py-sm border-b border-outline-variant bg-surface-container-lowest font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] select-none shrink-0 font-bold">
        <div>Type</div>
        <div>Source</div>
        <div>Comparison Target</div>
        <div className="text-right">Divergences</div>
        <div className="text-right">Time</div>
        <div></div>
      </div>

      {/* History Items */}
      <div className="flex-1 overflow-y-auto flex flex-col font-code-sm text-code-sm divide-y divide-outline-variant/40">
        {loading ? (
          <div className="p-8 text-center text-on-surface-variant font-mono text-xs">
            Loading history records...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center text-text-faint font-mono text-xs flex flex-col items-center gap-2">
            <Clock className="w-8 h-8 text-outline-variant opacity-60" />
            <span>No comparison history recorded yet.</span>
            <span className="text-[11px] text-text-muted">Run Quick JSON Compare to save your first comparison.</span>
          </div>
        ) : (
          filteredItems.map((item) => {
            const totalDiffs =
              (item.added_count || 0) +
              (item.removed_count || 0) +
              (item.modified_count || 0) +
              (item.structural_count || 0);

            return (
              <div
                key={item.id}
                onClick={() => onSelectHistory && onSelectHistory(item)}
                className="grid grid-cols-[130px_110px_1fr_160px_120px_40px] gap-sm px-md py-2.5 hover:bg-surface-container-highest transition-colors items-center group cursor-pointer"
              >
                {/* Type Badge */}
                <div>
                  <span className="font-sans font-bold text-xs px-2 py-0.5 rounded border border-primary/30 bg-primary/10 text-primary inline-block">
                    {item.comparison_type || 'JSON Compare'}
                  </span>
                </div>

                {/* Source Badge */}
                <div>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-secondary/30 bg-secondary/10 text-secondary font-medium inline-block">
                    {item.source || 'User Input'}
                  </span>
                </div>

                {/* Target Labels */}
                <div className="flex items-center gap-2 font-mono text-xs text-on-surface truncate font-semibold group-hover:text-primary transition-colors">
                  <span className="text-on-surface truncate">{item.left_label || 'Left Input'}</span>
                  <span className="text-text-faint font-normal">↔</span>
                  <span className="text-on-surface truncate">{item.right_label || 'Right Input'}</span>
                </div>

                {/* Divergence Count Badge */}
                <div className="text-right font-mono text-xs">
                  {totalDiffs === 0 ? (
                    <span className="text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded text-[11px] font-medium border border-emerald-400/20">
                      Identical
                    </span>
                  ) : (
                    <span className="text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded text-[11px] font-medium border border-amber-400/20">
                      {totalDiffs} {totalDiffs === 1 ? 'difference' : 'differences'}
                    </span>
                  )}
                </div>

                {/* Time Ago */}
                <div className="text-right font-mono text-xs text-on-surface-variant">
                  {formatTimeAgo(item.created_at)}
                </div>

                <div className="flex justify-end">
                  <ChevronRight className="w-4 h-4 text-text-faint group-hover:text-primary transition-colors" />
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
};
