import React from 'react';
import { ProxyExecuteResponse } from '../../types/request';

interface DiffMetaHeaderProps {
  results: ProxyExecuteResponse;
}

export const DiffMetaHeader: React.FC<DiffMetaHeaderProps> = ({ results }) => {
  const { env_a_response: a, env_b_response: b } = results;

  const statusColor = (status: number) => {
    if (status >= 200 && status < 300) return 'text-diff-added';
    if (status >= 400 && status < 500) return 'text-diff-modified';
    return 'text-diff-removed';
  };

  return (
    <div className="grid grid-cols-2 gap-3 p-3 pb-0 select-none">
      {/* Env A Meta */}
      <div className="bg-surface border border-border border-t-2 border-t-accent rounded p-2.5 flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
            Environment A &middot; Staging
          </span>
          <div className="flex items-center gap-3 font-mono text-xs text-text-muted">
            <span className={statusColor(a.status)}>
              {a.status} {a.status_text}
            </span>
            <span>{a.time_ms} ms</span>
            <span>{(a.size_bytes / 1024).toFixed(2)} KB</span>
          </div>
        </div>
        {a.error && (
          <div className="font-mono text-xs text-diff-removed mt-1">{a.error}</div>
        )}
      </div>

      {/* Env B Meta */}
      <div className="bg-surface border border-border border-t-2 border-t-accent-purple rounded p-2.5 flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-purple">
            Environment B &middot; Production
          </span>
          <div className="flex items-center gap-3 font-mono text-xs text-text-muted">
            <span className={statusColor(b.status)}>
              {b.status} {b.status_text}
            </span>
            <span>{b.time_ms} ms</span>
            <span>{(b.size_bytes / 1024).toFixed(2)} KB</span>
          </div>
        </div>
        {b.error && (
          <div className="font-mono text-xs text-diff-removed mt-1">{b.error}</div>
        )}
      </div>
    </div>
  );
};
