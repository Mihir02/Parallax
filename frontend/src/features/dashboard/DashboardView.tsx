import React, { useEffect, useState } from 'react';
import { fetchHistory, HistorySummaryItem } from '../../api/history';
import { MethodBadge } from '../../components/ui/Badge';
import { Activity, Clock, Layers, ArrowUpRight } from 'lucide-react';
import { useComparisonStore } from '../../stores/useComparisonStore';

export const DashboardView: React.FC = () => {
  const [history, setHistory] = useState<HistorySummaryItem[]>([]);
  const setActiveView = useComparisonStore((state) => state.setActiveView);

  useEffect(() => {
    fetchHistory()
      .then(setHistory)
      .catch(() => {});
  }, []);

  const totalRuns = history.length;
  const divergentRuns = history.filter(
    (h) => h.added_count + h.removed_count + h.modified_count + h.structural_count > 0
  ).length;
  const divergencePct = totalRuns > 0 ? Math.round((divergentRuns / totalRuns) * 100) : 0;
  const avgLatency =
    totalRuns > 0
      ? Math.round(
          history.reduce((acc, curr) => acc + (curr.time_a_ms + curr.time_b_ms) / 2, 0) / totalRuns
        )
      : 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col gap-6 bg-bg select-none">
      <div>
        <h1 className="text-xl font-semibold text-text-primary">Parallax API Intelligence Dashboard</h1>
        <p className="text-xs text-text-faint mt-1">
          Real-time metrics and response divergence monitoring across configured environments.
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-faint text-xs font-medium">
            <span>Environment Divergence</span>
            <Activity className="w-4 h-4 text-accent" />
          </div>
          <div className="text-2xl font-bold text-text-primary font-mono">{divergencePct}%</div>
          <div className="text-[11px] text-text-faint">
            {divergentRuns} out of {totalRuns} comparisons showed schema/value diffs
          </div>
        </div>

        <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-faint text-xs font-medium">
            <span>Average Latency</span>
            <Clock className="w-4 h-4 text-accent-purple" />
          </div>
          <div className="text-2xl font-bold text-text-primary font-mono">{avgLatency} ms</div>
          <div className="text-[11px] text-text-faint">Combined execution time across environments</div>
        </div>

        <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-faint text-xs font-medium">
            <span>Total Comparison Runs</span>
            <Layers className="w-4 h-4 text-diff-added" />
          </div>
          <div className="text-2xl font-bold text-text-primary font-mono">{totalRuns}</div>
          <div className="text-[11px] text-text-faint">Recorded in SQLite persistent database</div>
        </div>
      </div>

      {/* Recent History Table */}
      <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-primary">Recent Comparisons</h2>
          <button
            onClick={() => setActiveView('history')}
            className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
          >
            View All History <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {history.length === 0 ? (
          <div className="text-xs text-text-faint py-6 text-center font-mono">
            No historical comparison runs recorded yet. Execute requests from the sidebar.
          </div>
        ) : (
          <div className="flex flex-col border border-border rounded overflow-hidden">
            <div className="grid grid-cols-[100px_1fr_180px_140px] bg-surface-low border-b border-border text-[10.5px] uppercase font-semibold text-text-faint p-2 tracking-wider">
              <div>Method</div>
              <div>Endpoint Path</div>
              <div>Environments</div>
              <div>Divergence Delta</div>
            </div>
            {history.slice(0, 5).map((item) => {
              const diffs =
                item.added_count + item.removed_count + item.modified_count + item.structural_count;
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-[100px_1fr_180px_140px] border-b border-border/40 p-2 items-center text-xs font-mono hover:bg-surface-container-high transition-colors"
                >
                  <MethodBadge method={item.method} />
                  <div className="truncate text-text-primary font-medium">{item.path}</div>
                  <div className="text-text-faint truncate">
                    {item.env_a_name} vs {item.env_b_name}
                  </div>
                  <div>
                    {diffs === 0 ? (
                      <span className="text-diff-added text-[11px] bg-diff-added/10 border border-diff-added/30 px-2 py-0.5 rounded">
                        Identical
                      </span>
                    ) : (
                      <span className="text-diff-modified text-[11px] bg-diff-modified/10 border border-diff-modified/30 px-2 py-0.5 rounded">
                        {diffs} changes
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
