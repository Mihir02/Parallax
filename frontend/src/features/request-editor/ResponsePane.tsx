import React, { useMemo, useState } from 'react';
import { ExecutedResponse } from '../../types/request';
import { JsonCodeEditor } from '../../components/common/JsonCodeEditor';
import { TestResult } from './scripting';
import { AlertTriangle, Check, CheckCircle2, Copy, XCircle } from 'lucide-react';

interface ResponsePaneProps {
  response: ExecutedResponse | null;
  running: boolean;
  compact?: boolean;
  /** Informational banner, e.g. "showing a recorded response from history". */
  note?: string | null;
  /** Results from the request's test script; adds a Tests tab when present. */
  testResults?: TestResult[] | null;
}

type ResponseTab = 'pretty' | 'raw' | 'headers' | 'tests';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function statusColor(status: number): string {
  if (status === 0) return 'text-error';
  if (status < 300) return 'text-emerald-400';
  if (status < 400) return 'text-sky-400';
  if (status < 500) return 'text-amber-400';
  return 'text-error';
}

/** Pretty-print JSON bodies; leave anything else untouched. */
export function prettifyBody(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export const ResponsePane: React.FC<ResponsePaneProps> = ({
  response,
  running,
  compact,
  note = null,
  testResults = null,
}) => {
  const [tab, setTab] = useState<ResponseTab>('pretty');
  const [copied, setCopied] = useState(false);

  const pretty = useMemo(() => (response ? prettifyBody(response.body) : ''), [response]);

  const copy = async () => {
    if (!response) return;
    await navigator.clipboard.writeText(response.body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  void compact;

  return (
    <div className="flex flex-col min-h-0 h-full flex-1 bg-surface-dim">
      {/* Status line */}
      <div className="flex items-center justify-between px-md py-[6px] border-b border-outline-variant bg-surface-container-lowest shrink-0 gap-md">
        {response ? (
          <div className="flex items-center gap-md font-code-sm text-code-sm min-w-0">
            <div className="flex items-center gap-xs">
              <span className="text-on-surface-variant">Status:</span>
              <span className={`font-bold flex items-center gap-xs ${statusColor(response.status)}`}>
                {response.status === 0 ? 'Failed' : `${response.status} ${response.status_text}`}
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    response.status === 0
                      ? 'bg-error'
                      : response.status < 400
                        ? 'bg-emerald-400'
                        : 'bg-amber-400'
                  }`}
                />
              </span>
            </div>
            <div className="flex items-center gap-xs text-on-surface-variant">
              <span>Time:</span>
              <span className="text-on-surface font-semibold">{response.time_ms} ms</span>
            </div>
            <div className="flex items-center gap-xs text-on-surface-variant">
              <span>Size:</span>
              <span className="text-on-surface font-semibold">
                {formatBytes(response.size_bytes)}
              </span>
            </div>
          </div>
        ) : (
          <span className="font-code-sm text-code-sm text-on-surface-variant">
            {running ? 'Sending request…' : 'No response yet — press Send.'}
          </span>
        )}

        {response && (
          <button
            onClick={copy}
            className="text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
            title="Copy response body"
            aria-label="Copy response body"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {note && response && (
        <div className="px-md py-1 border-b border-outline-variant bg-primary/10 text-primary shrink-0 font-body-sm text-[11px]">
          {note}
        </div>
      )}

      {/* Resolved URL — makes environment interpolation visible */}
      {response?.resolved_url && (
        <div className="px-md py-1 border-b border-outline-variant bg-surface-container-lowest shrink-0 font-mono text-[11px] text-on-surface-variant truncate">
          <span className="text-on-surface-variant/70 mr-1.5">{response.method}</span>
          {response.resolved_url}
        </div>
      )}

      {/* Tabs */}
      <div className="flex px-md border-b border-outline-variant bg-surface-container-low shrink-0 h-8">
        {(
          [
            'pretty',
            'raw',
            'headers',
            ...(testResults && testResults.length > 0 ? (['tests'] as const) : []),
          ] as ResponseTab[]
        ).map((t) => {
          const passed = testResults?.filter((r) => r.passed).length ?? 0;
          const total = testResults?.length ?? 0;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-sm h-full font-label-md text-label-md border-b-2 capitalize transition-colors flex items-center gap-xs ${
                tab === t
                  ? 'text-primary border-primary'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant border-transparent'
              }`}
            >
              {t}
              {t === 'headers' && response && response.headers.length > 0 && (
                <span className="text-[10px] bg-surface-variant px-[4px] rounded">
                  {response.headers.length}
                </span>
              )}
              {t === 'tests' && (
                <span
                  className={`text-[10px] px-[4px] rounded font-mono ${
                    passed === total
                      ? 'bg-emerald-400/15 text-emerald-400'
                      : 'bg-error/15 text-error'
                  }`}
                >
                  {passed}/{total}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {response?.error ? (
          <div className="p-md flex items-start gap-2 text-error font-mono text-xs select-text">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{response.error}</span>
          </div>
        ) : !response ? (
          <div className="flex-1 flex items-center justify-center text-on-surface-variant font-mono text-xs">
            {running ? 'Waiting for the server…' : 'The response body will appear here.'}
          </div>
        ) : tab === 'tests' && testResults ? (
          <div className="flex-1 overflow-auto flex flex-col divide-y divide-outline-variant/40">
            {testResults.map((r, i) => (
              <div key={i} className="flex items-start gap-2 px-md py-2 select-text">
                {r.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                )}
                <div className="flex flex-col min-w-0">
                  <span
                    className={`font-body-md text-body-sm font-semibold ${
                      r.passed ? 'text-on-surface' : 'text-error'
                    }`}
                  >
                    {r.name}
                  </span>
                  {r.error && (
                    <span className="font-mono text-[11px] text-error/90 break-words">
                      {r.error}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'headers' ? (
          <div className="flex-1 overflow-auto font-mono text-xs">
            {response.headers.map((h, i) => (
              <div
                key={`${h.key}-${i}`}
                className="flex border-b border-outline-variant/40 px-md py-1 gap-md"
              >
                <span className="text-secondary w-64 shrink-0 truncate">{h.key}</span>
                <span className="text-on-surface break-all">{h.value}</span>
              </div>
            ))}
            {response.headers.length === 0 && (
              <div className="p-md text-on-surface-variant">No response headers.</div>
            )}
          </div>
        ) : tab === 'raw' ? (
          <pre className="flex-1 overflow-auto m-0 p-md font-mono text-xs text-on-surface whitespace-pre-wrap break-all select-text">
            {response.body}
          </pre>
        ) : (
          <JsonCodeEditor
            label="Response Body"
            value={pretty}
            onChange={() => undefined}
            readOnly
            badgeColor="bg-emerald-400"
          />
        )}
      </div>
    </div>
  );
};
