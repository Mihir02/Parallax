import React, { useMemo, useState } from 'react';
import {
  AuthSpec,
  ExecutedResponse,
  HTTP_METHODS,
  KeyValue,
  RequestSpec,
} from '../../types/request';
import { EnvironmentEntity } from '../../types/environment';
import { KeyValueTable } from './KeyValueTable';
import { AuthPanel } from './AuthPanel';
import { ResponsePane } from './ResponsePane';

export type RequestTab = 'params' | 'headers' | 'auth' | 'body';

interface RequestEditorProps {
  request: RequestSpec;
  onChange: (next: RequestSpec) => void;
  environments: EnvironmentEntity[];
  response: ExecutedResponse | null;
  running: boolean;
  onSend: () => void;
  /** Compact mode is used by the two panes of the multi-window comparison. */
  compact?: boolean;
  /** Accent dot next to the environment selector. */
  accentClass?: string;
  title?: string;
  /** Extra controls rendered next to Send (e.g. Save). */
  actions?: React.ReactNode;
}

const METHOD_CLASS: Record<string, string> = {
  GET: 'text-[#00c896]',
  POST: 'text-[#ff9f1c]',
  PUT: 'text-[#3b82f6]',
  PATCH: 'text-[#3b82f6]',
  DELETE: 'text-[#ff4d4d]',
  HEAD: 'text-on-surface-variant',
  OPTIONS: 'text-on-surface-variant',
};

const countActive = (rows: KeyValue[]) =>
  rows.filter((r) => r.enabled && r.key.trim()).length;

const authIsSet = (auth: AuthSpec) => auth.type !== 'none';

export const RequestEditor: React.FC<RequestEditorProps> = ({
  request,
  onChange,
  environments,
  response,
  running,
  onSend,
  compact = false,
  accentClass = 'bg-primary',
  title,
  actions,
}) => {
  const [tab, setTab] = useState<RequestTab>('params');

  const patch = (fields: Partial<RequestSpec>) => onChange({ ...request, ...fields });

  const activeEnv = useMemo(
    () => environments.find((e) => e.id === request.environment_id) ?? null,
    [environments, request.environment_id]
  );

  const bodyContent = request.body.mode === 'raw' ? request.body.content : '';

  const setBody = (content: string) => {
    patch(
      content.trim()
        ? { body: { mode: 'raw', content, content_type: 'application/json' } }
        : { body: { mode: 'none' } }
    );
  };

  const tabs: { id: RequestTab; label: string; badge?: number; dot?: boolean }[] = [
    { id: 'params', label: 'Params', badge: countActive(request.params) || undefined },
    { id: 'headers', label: 'Headers', badge: countActive(request.headers) || undefined },
    { id: 'auth', label: 'Auth', dot: authIsSet(request.auth) },
    { id: 'body', label: 'Body', dot: request.body.mode !== 'none' },
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-surface overflow-hidden">
      {/* Title / environment / actions */}
      <div
        className={`flex items-center gap-sm px-panel-padding w-full shrink-0 select-none border-b border-outline-variant bg-surface ${
          compact ? 'h-9' : 'h-10'
        }`}
      >
        {title && (
          <span className="font-code-md text-code-md text-on-surface truncate max-w-[220px]">
            {title}
          </span>
        )}
        <div className="flex-1" />

        <div className="flex items-center border border-outline-variant rounded bg-surface-dim pl-sm pr-1 py-[3px] hover:border-outline gap-xs">
          <span className={`w-2 h-2 rounded-full shrink-0 ${accentClass}`} />
          <select
            value={request.environment_id ?? ''}
            onChange={(e) => patch({ environment_id: e.target.value || null })}
            title={activeEnv?.base_url || 'No environment — use an absolute URL'}
            aria-label="Environment"
            className="bg-transparent text-on-surface-variant font-code-sm text-code-sm outline-none cursor-pointer max-w-[160px]"
          >
            <option value="">No environment</option>
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
        </div>

        {actions}

        <button
          onClick={onSend}
          disabled={running}
          className="px-md py-[4px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors flex items-center gap-xs disabled:opacity-50"
        >
          <span className={`material-symbols-outlined text-[16px] ${running ? 'animate-spin' : ''}`}>
            {running ? 'progress_activity' : 'send'}
          </span>
          {running ? 'Sending' : 'Send'}
        </button>
      </div>

      {/* Method + URL */}
      <div className="p-panel-padding border-b border-outline-variant flex items-center gap-sm bg-surface-container-lowest shrink-0">
        <div className="flex flex-1 items-center border border-outline-variant rounded bg-surface-dim focus-within:border-primary focus-within:ring-1 focus-within:ring-primary overflow-hidden h-9 transition-all">
          <select
            value={request.method}
            onChange={(e) => patch({ method: e.target.value })}
            aria-label="HTTP method"
            className={`px-sm h-full border-r border-outline-variant bg-surface-container-low cursor-pointer hover:bg-surface-variant font-code-md text-code-md font-bold outline-none appearance-none pr-6 ${
              METHOD_CLASS[request.method] ?? 'text-on-surface'
            }`}
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m} className="text-on-surface bg-surface-container">
                {m}
              </option>
            ))}
          </select>

          <input
            className="flex-1 bg-transparent border-none text-on-surface font-code-md text-code-md px-sm w-full placeholder:text-on-surface-variant/60 outline-none"
            placeholder={
              activeEnv
                ? `/path appended to ${activeEnv.base_url || 'the environment'}`
                : 'https://api.example.com/resource'
            }
            type="text"
            value={request.url}
            onChange={(e) => patch({ url: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSend();
            }}
            aria-label="Request URL"
          />
        </div>
      </div>

      {/* Request configuration */}
      <div className="flex flex-col min-h-0 border-b border-outline-variant bg-surface flex-1">
        <div className="flex px-md border-b border-outline-variant bg-surface-container-lowest shrink-0 h-8">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-sm h-full font-label-md text-label-md border-b-2 transition-colors flex items-center gap-xs ${
                tab === t.id
                  ? 'text-primary border-primary'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant border-transparent'
              }`}
            >
              {t.label}
              {t.badge !== undefined && (
                <span className="text-[10px] bg-surface-variant px-[4px] rounded">{t.badge}</span>
              )}
              {t.dot && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto min-h-0 bg-surface">
          {tab === 'params' && (
            <KeyValueTable
              rows={request.params}
              onChange={(params) => patch({ params })}
              keyPlaceholder="Query parameter"
              emptyHint="Query parameters are appended to the URL when the request is sent."
            />
          )}
          {tab === 'headers' && (
            <KeyValueTable
              rows={request.headers}
              onChange={(headers) => patch({ headers })}
              keyPlaceholder="Header name"
              emptyHint="Headers are sent as-is. {{variables}} resolve from the selected environment."
            />
          )}
          {tab === 'auth' && (
            <AuthPanel auth={request.auth} onChange={(auth) => patch({ auth })} />
          )}
          {tab === 'body' && (
            <div className="flex flex-col h-full min-h-0">
              <div className="px-panel-padding py-1.5 border-b border-outline-variant text-[11px] font-mono text-on-surface-variant shrink-0">
                Raw body &middot; sent as application/json unless a Content-Type header overrides it
              </div>
              <textarea
                value={bodyContent}
                onChange={(e) => setBody(e.target.value)}
                spellCheck={false}
                placeholder='{ "key": "value" }'
                aria-label="Request body"
                className="flex-1 w-full bg-surface p-panel-padding font-mono text-xs leading-[18px] text-on-surface outline-none resize-none placeholder:text-on-surface-variant/50"
              />
            </div>
          )}
        </div>
      </div>

      <ResponsePane response={response} running={running} compact={compact} />
    </div>
  );
};
