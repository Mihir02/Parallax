import React, { useEffect, useMemo, useState } from 'react';
import { HistoryItem, RequestHistorySummary, describeError } from '../api/client';
import { listComparisons, listRequestLog } from '../api/data';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useCollectionStore } from '../stores/useCollectionStore';
import { useUiStore } from '../stores/useUiStore';
import { methodClass, shortMethod } from '../features/request-editor/methodColors';
import { formatTimeAgo } from './HistoryView';
import { RefreshCw } from 'lucide-react';

/* ------------------------------------------------------------- metrics */

export interface ComparisonMetrics {
  total: number;
  identical: number;
  divergent: number;
  divergenceRate: number;
  added: number;
  removed: number;
  modified: number;
  structural: number;
}

export function computeComparisonMetrics(items: HistoryItem[]): ComparisonMetrics {
  const totals = items.reduce(
    (acc, i) => {
      const changes = i.added_count + i.removed_count + i.modified_count + i.structural_count;
      acc.added += i.added_count;
      acc.removed += i.removed_count;
      acc.modified += i.modified_count;
      acc.structural += i.structural_count;
      if (changes === 0) acc.identical += 1;
      return acc;
    },
    { added: 0, removed: 0, modified: 0, structural: 0, identical: 0 }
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
  };
}

export interface EndpointStat {
  key: string;
  method: string;
  path: string;
  count: number;
  avgLatencyMs: number;
  errorCount: number;
}

export interface RequestMetrics {
  total: number;
  successCount: number;
  errorCount: number;
  successRate: number;
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  topEndpoints: EndpointStat[];
}

/** Strip query and origin noise so /users?id=1 and /users?id=2 group together. */
export function urlPathKey(url: string): string {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname}`;
  } catch {
    return url.split('?')[0] || url;
  }
}

export function computeRequestMetrics(items: RequestHistorySummary[]): RequestMetrics {
  const succeeded = items.filter((i) => !i.error && i.status > 0 && i.status < 400);
  const failed = items.filter((i) => i.error || i.status === 0 || i.status >= 400);
  const latencies = items
    .filter((i) => !i.error && i.status > 0)
    .map((i) => i.time_ms)
    .sort((a, b) => a - b);

  const avg =
    latencies.length === 0
      ? null
      : Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length);
  const p95 =
    latencies.length === 0
      ? null
      : latencies[Math.max(0, Math.ceil(latencies.length * 0.95) - 1)];

  const groups = new Map<string, { method: string; path: string; times: number[]; errors: number }>();
  items.forEach((i) => {
    const path = urlPathKey(i.url);
    const key = `${i.method} ${path}`;
    const g = groups.get(key) ?? { method: i.method, path, times: [], errors: 0 };
    if (i.error || i.status === 0 || i.status >= 400) g.errors += 1;
    else g.times.push(i.time_ms);
    groups.set(key, g);
  });

  const topEndpoints: EndpointStat[] = Array.from(groups.entries())
    .map(([key, g]) => ({
      key,
      method: g.method,
      path: g.path,
      count: g.times.length + g.errors,
      avgLatencyMs:
        g.times.length === 0
          ? 0
          : Math.round(g.times.reduce((s, v) => s + v, 0) / g.times.length),
      errorCount: g.errors,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    total: items.length,
    successCount: succeeded.length,
    errorCount: failed.length,
    successRate: items.length === 0 ? 0 : (succeeded.length / items.length) * 100,
    avgLatencyMs: avg,
    p95LatencyMs: p95,
    topEndpoints,
  };
}

/* ------------------------------------------------------------ component */

const MetricCard: React.FC<{
  label: string;
  icon: string;
  value: string;
  caption: string;
}> = ({ label, icon, value, caption }) => (
  <div className="flex flex-col p-lg rounded-xl border border-outline-variant bg-surface-container justify-between h-32">
    <div className="flex justify-between items-center text-on-surface-variant">
      <span className="font-label-md text-label-md uppercase tracking-wider">{label}</span>
      <span className="material-symbols-outlined text-primary text-[20px]">{icon}</span>
    </div>
    <span className="font-headline-lg text-[28px] font-bold text-on-surface">{value}</span>
    <span className="font-body-sm text-body-sm text-on-surface-variant">{caption}</span>
  </div>
);

export const DashboardView: React.FC = () => {
  const [comparisons, setComparisons] = useState<HistoryItem[]>([]);
  const [requests, setRequests] = useState<RequestHistorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { environments, load: loadEnvironments } = useEnvironmentStore();
  const { collections, load: loadCollections } = useCollectionStore();
  const setActiveScreen = useUiStore((s) => s.setActiveScreen);
  const setHistoryTab = useUiStore((s) => s.setHistoryTab);

  useEffect(() => {
    void loadEnvironments();
    void loadCollections();
  }, [loadEnvironments, loadCollections]);

  const reload = async () => {
    setLoading(true);
    setError(null);
    try {
      const [comp, reqs] = await Promise.all([listComparisons(), listRequestLog(500)]);
      setComparisons(comp);
      setRequests(reqs);
    } catch (err) {
      setError(describeError(err, 'Could not load metrics from the backend.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cm = useMemo(() => computeComparisonMetrics(comparisons), [comparisons]);
  const rm = useMemo(() => computeRequestMetrics(requests), [requests]);
  const totalChanges = cm.added + cm.removed + cm.modified + cm.structural;
  const endpointCount = collections.reduce((n, c) => n + c.endpoints.length, 0);

  const recentActivity = useMemo(() => {
    const reqRows = requests.slice(0, 12).map((r) => ({
      id: `req-${r.id}`,
      kind: 'request' as const,
      title: `${r.method} ${r.url}`,
      subtitle: r.error
        ? 'failed'
        : `${r.status} · ${r.time_ms} ms${r.env_name ? ` · ${r.env_name}` : ''}`,
      created_at: r.created_at,
      failed: Boolean(r.error) || r.status === 0 || r.status >= 400,
    }));
    const compRows = comparisons.slice(0, 12).map((c) => {
      const changes = c.added_count + c.removed_count + c.modified_count + c.structural_count;
      return {
        id: `comp-${c.id}`,
        kind: 'comparison' as const,
        title: `${c.left_label} ↔ ${c.right_label}`,
        subtitle: `${c.comparison_type} · ${changes === 0 ? 'identical' : `${changes} diff`}`,
        created_at: c.created_at,
        failed: false,
      };
    });
    return [...reqRows, ...compRows]
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 10);
  }, [requests, comparisons]);

  const bars: { label: string; value: number; className: string }[] = [
    { label: 'Added', value: cm.added, className: 'bg-emerald-400' },
    { label: 'Removed', value: cm.removed, className: 'bg-error' },
    { label: 'Modified', value: cm.modified, className: 'bg-secondary' },
    { label: 'Structural', value: cm.structural, className: 'bg-tertiary' },
  ];

  return (
    <main className="flex-1 bg-surface overflow-y-auto flex flex-col p-md md:p-xl gap-lg">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-md pb-md border-b border-outline-variant select-none">
        <div>
          <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">
            Workspace Dashboard
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Request and comparison metrics computed from this workspace's recorded activity.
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

      {/* Request development metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md select-none">
        <MetricCard
          label="Requests Sent"
          icon="send"
          value={String(rm.total)}
          caption={`${rm.successCount} ok · ${rm.errorCount} failed`}
        />
        <MetricCard
          label="Success Rate"
          icon="check_circle"
          value={rm.total === 0 ? '—' : `${rm.successRate.toFixed(1)}%`}
          caption={rm.total === 0 ? 'No requests recorded yet' : `across ${rm.total} sends`}
        />
        <MetricCard
          label="Latency avg / p95"
          icon="timer"
          value={
            rm.avgLatencyMs === null ? '—' : `${rm.avgLatencyMs} / ${rm.p95LatencyMs} ms`
          }
          caption="Successful responses only"
        />
        <MetricCard
          label="Divergence Rate"
          icon="ssid_chart"
          value={cm.total === 0 ? '—' : `${cm.divergenceRate.toFixed(1)}%`}
          caption={`${cm.divergent} of ${cm.total} comparisons differed`}
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg pb-lg">
        {/* Top endpoints */}
        <section className="flex flex-col gap-md">
          <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest border-b border-outline-variant pb-xs">
            Top Endpoints
          </h2>
          <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container overflow-hidden">
            {rm.topEndpoints.length === 0 ? (
              <div className="px-md py-lg font-body-sm text-body-sm text-on-surface-variant text-center">
                {loading ? 'Loading…' : 'No requests recorded yet.'}
              </div>
            ) : (
              rm.topEndpoints.map((ep) => (
                <div
                  key={ep.key}
                  className="flex items-center gap-sm px-md py-sm border-b border-outline-variant last:border-0"
                >
                  <span
                    className={`font-code-sm text-code-sm font-bold uppercase w-12 shrink-0 ${methodClass(
                      ep.method
                    )}`}
                  >
                    {shortMethod(ep.method)}
                  </span>
                  <span
                    className="flex-1 font-mono text-xs text-on-surface truncate"
                    title={ep.path}
                  >
                    {ep.path}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
                    ×{ep.count} · {ep.avgLatencyMs} ms
                    {ep.errorCount > 0 && (
                      <span className="text-error"> · {ep.errorCount} err</span>
                    )}
                  </span>
                </div>
              ))
            )}
          </div>

          <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest border-b border-outline-variant pb-xs mt-sm">
            Workspace
          </h2>
          <div className="flex flex-col gap-1 font-body-sm text-body-sm text-on-surface-variant px-1">
            <span>
              {collections.length} {collections.length === 1 ? 'collection' : 'collections'} ·{' '}
              {endpointCount} saved requests
            </span>
            <span>
              {environments.length} {environments.length === 1 ? 'environment' : 'environments'}
            </span>
            <span>
              {cm.total} comparisons recorded · {rm.total} requests logged
            </span>
          </div>
        </section>

        {/* Change breakdown */}
        <section className="flex flex-col gap-md">
          <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest border-b border-outline-variant pb-xs">
            Comparison Change Breakdown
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
        </section>

        {/* Recent activity */}
        <section className="flex flex-col gap-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-xs">
            <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
              Recent Activity
            </h2>
            <button
              onClick={() => setActiveScreen('history')}
              className="font-label-md text-label-md text-primary hover:underline"
            >
              View All
            </button>
          </div>
          <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container overflow-hidden">
            {recentActivity.length === 0 ? (
              <div className="px-md py-lg font-body-sm text-body-sm text-on-surface-variant text-center">
                {loading ? 'Loading…' : 'Nothing recorded yet.'}
              </div>
            ) : (
              recentActivity.map((row) => (
                <button
                  key={row.id}
                  onClick={() => {
                    setHistoryTab(row.kind === 'request' ? 'requests' : 'comparisons');
                    setActiveScreen('history');
                  }}
                  className="flex items-center gap-sm px-md py-sm border-b border-outline-variant last:border-0 hover:bg-surface-container-highest transition-colors text-left"
                >
                  <span
                    className={`material-symbols-outlined text-[16px] shrink-0 ${
                      row.kind === 'request'
                        ? row.failed
                          ? 'text-error'
                          : 'text-emerald-400'
                        : 'text-secondary'
                    }`}
                  >
                    {row.kind === 'request' ? 'send' : 'difference'}
                  </span>
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <span className="font-code-sm text-code-sm text-on-surface truncate">
                      {row.title}
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                      {row.subtitle} · {formatTimeAgo(row.created_at)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
