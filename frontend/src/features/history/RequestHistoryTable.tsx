import React from 'react';
import { RequestHistorySummary } from '../../api/client';
import { methodClass, shortMethod } from '../request-editor/methodColors';
import { formatBytes } from '../request-editor/ResponsePane';
import { formatTimeAgo } from '../../views/HistoryView';
import { Clock, Trash2 } from 'lucide-react';

interface RequestHistoryTableProps {
  items: RequestHistorySummary[];
  loading: boolean;
  onOpen: (item: RequestHistorySummary) => void;
  onDelete: (id: string) => void;
}

const GRID = 'grid grid-cols-[70px_1fr_90px_90px_90px_130px_110px_36px] gap-sm px-md';

const statusPill = (item: RequestHistorySummary) => {
  if (item.error || item.status === 0) {
    return (
      <span className="text-error bg-error/10 px-2 py-0.5 rounded text-[11px] border border-error/20">
        failed
      </span>
    );
  }
  const ok = item.status < 400;
  return (
    <span
      className={`px-2 py-0.5 rounded text-[11px] border ${
        ok
          ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
          : 'text-amber-400 bg-amber-400/10 border-amber-400/20'
      }`}
    >
      {item.status}
    </span>
  );
};

/** The Requests tab of History: every executed send, newest first. */
export const RequestHistoryTable: React.FC<RequestHistoryTableProps> = ({
  items,
  loading,
  onOpen,
  onDelete,
}) => {
  return (
    <>
      <div
        className={`${GRID} py-sm border-b border-outline-variant bg-surface-container-lowest text-on-surface-variant uppercase tracking-wider text-[10px] select-none shrink-0 font-bold`}
      >
        <div>Method</div>
        <div>URL</div>
        <div className="text-right">Status</div>
        <div className="text-right">Latency</div>
        <div className="text-right">Size</div>
        <div>Environment</div>
        <div className="text-right">Time</div>
        <div />
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col divide-y divide-outline-variant/40">
        {loading ? (
          <div className="p-8 text-center text-on-surface-variant font-mono text-xs">
            Loading request log…
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-on-surface-variant font-mono text-xs flex flex-col items-center gap-2">
            <Clock className="w-8 h-8 text-outline-variant opacity-60" />
            <span>No requests recorded yet.</span>
            <span className="text-[11px]">
              Every Send from the Editor or a Multi-Window pane lands here.
            </span>
          </div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              onClick={() => onOpen(item)}
              title="Open this request in the Editor with its recorded response"
              className={`${GRID} py-2.5 hover:bg-surface-container-highest transition-colors items-center group text-left`}
            >
              <div>
                <span
                  className={`font-code-sm text-code-sm font-bold uppercase ${methodClass(
                    item.method
                  )}`}
                >
                  {shortMethod(item.method)}
                </span>
              </div>

              <div className="flex flex-col min-w-0">
                <span className="font-mono text-xs text-on-surface truncate group-hover:text-primary transition-colors">
                  {item.url || '(no URL)'}
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant truncate">
                  {item.source === 'multi_window' ? 'Multi-Window' : 'Editor'}
                  {item.response_truncated ? ' · response truncated' : ''}
                  {item.error ? ` · ${item.error}` : ''}
                </span>
              </div>

              <div className="text-right font-mono text-xs">{statusPill(item)}</div>

              <div className="text-right font-mono text-xs text-on-surface-variant">
                {item.error ? '—' : `${item.time_ms} ms`}
              </div>

              <div className="text-right font-mono text-xs text-on-surface-variant">
                {item.error ? '—' : formatBytes(item.size_bytes)}
              </div>

              <div className="font-mono text-[11px] text-on-surface-variant truncate">
                {item.env_name || '—'}
              </div>

              <div className="text-right font-mono text-xs text-on-surface-variant">
                {formatTimeAgo(item.created_at)}
              </div>

              <div className="flex justify-end">
                <span
                  role="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                  title="Delete this entry"
                  className="opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-error transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          ))
        )}
      </div>
    </>
  );
};
