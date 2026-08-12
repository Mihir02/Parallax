import React, { useEffect, useMemo, useState } from 'react';
import { HistoryItem, describeError, getHistory } from '../api/client';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useCollectionStore } from '../stores/useCollectionStore';
import { formatTimeAgo } from './HistoryView';
import { RefreshCw } from 'lucide-react';

interface DashboardViewProps {
  onNavigate?: (screen: string) => void;
}

export interface DashboardMetrics {
  total: number;
  identical: number;
  divergent: number;
  divergenceRate: number;
  added: number;
  removed: number;
  modified: number;
  structural: number;
  apiCompares: number;
  jsonCompares: number;
  avgLatencyMs: number | null;
}

/** All dashboard numbers are derived from persisted runs — nothing is invented. */
export function computeMetrics(items: HistoryItem[]): DashboardMetrics {
  const totals = items.reduce(
    (acc, i) => {
      const changes =
        i.added_count + i.removed_count + i.modified_count + i.structural_count;
      acc.added += i.added_count;
      acc.removed += i.removed_count;
      acc.modified += i.modified_count;
      acc.structural += i.structural_count;
      if (changes === 0) acc.identical += 1;
      if (i.comparison_type === 'API Compare') {
        acc.apiCompares += 1;
        // Only API comparisons carry timings.
        acc.latencySum += i.time_a_ms + i.time_b_ms;
        acc.latencyCount += 2;
      } else {
        acc.jsonCompares += 1;
      }
      return acc;
    },
    {
      added: 0,
      removed: 0,
      modified: 0,
      structural: 0,
      identical: 0,
      apiCompares: 0,
      jsonCompares: 0,
      latencySum: 0,
      latencyCount: 0,
    }
  );

  const total = items.length;
  return {
    total,
    identical: totals.identical,
    divergent: total - totals.identical,
    divergenceRate: total === 0 ? 0 : ((total - totals.identical) / total) * 100,
    added: totals.added,
    removed: totals.removed,
    modified: totals.modified,
    structural: totals.structural,
    apiCompares: totals.apiCompares,
    jsonCompares: totals.jsonCompares,
    avgLatencyMs:
      totals.latencyCount === 0 ? null : Math.round(totals.latencySum / totals.latencyCount),
  };
}

const MetricCard: React.FC<{
  label: string;
  icon: string;
  value: string;
  caption: string;
}> = ({ label, icon, value, caption }) => (
  <div className="flex flex-col p-lg rounded-xl border border-outline-variant bg-surface-container justify-between h-36">
    <div className="flex justify-between items-center text-on-surface-variant">
      <span className="font-label-md text-label-md uppercase tracking-wider">{label}</span>
      <span className="material-symbols-outlined text-primary text-[20px]">{icon}</span>
    </div>
    <div className="flex items-baseline gap-sm">
      <span className="font-headline-lg text-[32px] font-bold text-on-surface">{value}</span>
    </div>
    <span className="font-body-sm text-body-sm text-on-surface-variant">{caption}</span>
  </div>
);

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { environments, load: loadEnvironments } = useEnvironmentStore();
  const { collections, load: loadCollections } = useCollectionStore();

  useEffect(() => {
    void loadEnvironments();
    void loadCollections();
  }, [loadEnvironments, loadCollections]);

  const reload = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await getHistory());
    } catch (err) {
      setError(describeError(err, 'Could not load metrics from the backend.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const m = useMemo(() => computeMetrics(items), [items]);
  const totalChanges = m.added + m.removed + m.modified + m.structural;

  const bars: { label: string; value: number; className: string }[] = [
    { label: 'Added', value: m.added, className: 'bg-emerald-400' },
    { label: 'Removed', value: m.removed, className: 'bg-error' },
    { label: 'Modified', value: m.modified, className: 'bg-secondary' },
    { label: 'Structural', value: m.structural, className: 'bg-tertiary' },
  ];

  const endpointCount = collections.reduce((n, c) => n + c.endpoints.length, 0);

  return (
    <main className="flex-1 bg-surface overflow-y-auto flex flex-col p-md md:p-xl gap-xl">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-md pb-md border-b border-outline-variant select-none">
        <div>
          <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">
            Workspace Dashboard
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Metrics computed from comparisons stored in this workspace.
          </p>
        </div>
        <button
          onClick={() => void reload()}
          className="px-md py-sm rounded bg-surface-container-high border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-bright transition-colors flex items-center gap-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      {error && (
        <div className="px-md py-2 rounded border border-error/40 bg-error-container/20 text-error text-xs select-text">
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md md:gap-lg select-none">
        <MetricCard
          label="Divergence Rate"
          icon="ssid_chart"
          value={m.total === 0 ? '—' : `${m.divergenceRate.toFixed(1)}%`}
          caption={`${m.divergent} of ${m.total} runs differed`}
        />
        <MetricCard
          label="Total Comparisons"
          icon="difference"
          value={String(m.total)}
          caption={`${m.apiCompares} API · ${m.jsonCompares} Quick JSON`}
        />
        <MetricCard
          label="Avg Response Time"
          icon="timer"
          value={m.avgLatencyMs === null ? '—' : `${m.avgLatencyMs} ms`}
          caption={
            m.apiCompares === 0
              ? 'Run an API comparison to record timings'
              : `Across ${m.apiCompares * 2} executed requests`
          }
        />
        <MetricCard
          label="Workspace"
          icon="inventory_2"
          value={String(endpointCount)}
          caption={`${collections.length} collections · ${environments.length} environments`}
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-xl">
        <div className="lg:col-span-2 flex flex-col gap-md">
          <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest border-b border-outline-variant pb-xs">
            Change Breakdown
          </h2>
          <div className="flex flex-col gap-md p-lg rounded-xl border border-outline-variant bg-surface-container">
            {totalChanges === 0 ? (
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                No differences recorded yet.
              </p>
            ) : (
              bars.map((b) => (
                <div key={b.label} className="flex flex-col gap-1">
                  <div className="flex justify-between font-label-md text-label-md">
                    <span className="text-on-surface-variant">{b.label}</span>
                    <span className="text-on-surface font-mono">{b.value}</span>
                  </div>
                  <div className="h-2 rounded bg-surface-container-highest overflow-hidden">
                    <div
                      className={`h-full ${b.className}`}
                      style={{ width: `${(b.value / totalChanges) * 100}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col gap-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-xs">
            <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
              Recent Runs
            </h2>
            <button
              onClick={() => onNavigate?.('history')}
              className="font-label-md text-label-md text-primary hover:underline"
            >
              View All
            </button>
          </div>
          <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container overflow-hidden">
            {items.slice(0, 6).map((i) => {
              const changes =
                i.added_count + i.removed_count + i.modified_count + i.structural_count;
              return (
                <div
                  key={i.id}
                  className="flex items-center gap-sm px-md py-sm border-b border-outline-variant last:border-0"
                >
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <span className="font-code-sm text-code-sm text-on-surface truncate">
                      {i.left_label} ↔ {i.right_label}
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                      {i.comparison_type} · {formatTimeAgo(i.created_at)}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-[11px] shrink-0 ${
                      changes === 0 ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {changes === 0 ? 'identical' : `${changes} diff`}
                  </span>
                </div>
              );
            })}
            {items.length === 0 && (
              <div className="px-md py-sm font-body-sm text-body-sm text-on-surface-variant">
                {loading ? 'Loading…' : 'No comparisons recorded yet.'}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};
