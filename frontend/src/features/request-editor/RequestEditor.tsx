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
import { SplitPane } from '../../components/common/SplitPane';
import { methodClass } from './methodColors';
import { TestResult } from './scripting';

export type RequestTab = 'params' | 'headers' | 'auth' | 'body' | 'scripts';

interface RequestEditorProps {
  request: RequestSpec;
  onChange: (next: RequestSpec) => void;
  environments: EnvironmentEntity[];
  response: ExecutedResponse | null;
  running: boolean;
  onSend: () => void;
  /** Compact mode is used by the panes of the multi-window comparison. */
  compact?: boolean;
  /** Accent dot next to the environment selector. */
  accentClass?: string;
  title?: string;
  /** Extra controls rendered next to Send (e.g. Save). */
  actions?: React.ReactNode;
  /** Controlled config-panel selection; falls back to internal state. */
  panel?: RequestTab;
  onPanelChange?: (panel: RequestTab) => void;
  /** Persist the config/response split under this key; unset = not persisted. */
  splitStorageKey?: string;
  /** Banner shown above the response (e.g. "showing recorded response"). */
  responseNote?: string | null;
  /** Results from the request's test script, shown in the response pane. */
  testResults?: TestResult[] | null;
}

const countActive = (rows: KeyValue[]) => rows.filter((r) => r.enabled && r.key.trim()).length;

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
  panel,
  onPanelChange,
  splitStorageKey,
  responseNote = null,
  testResults = null,
}) => {
  const [internalPanel, setInternalPanel] = useState<RequestTab>('params');
  const tab = panel ?? internalPanel;
  const setTab = (next: RequestTab) => {
    if (onPanelChange) onPanelChange(next);
    else setInternalPanel(next);
  };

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
    {
      id: 'scripts',
      label: 'Scripts',
      dot: Boolean(request.pre_request_script.trim() || request.test_script.trim()),
    },
  ];

  const scriptAreaClass =
    'flex-1 w-full bg-surface p-panel-padding font-mono text-xs leading-[18px] text-on-surface outline-none resize-none placeholder:text-on-surface-variant/40 min-h-0';

  const configSection = (
    <div className="flex flex-col min-h-0 h-full border-b border-outline-variant bg-surface">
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
        {tab === 'auth' && <AuthPanel auth={request.auth} onChange={(auth) => patch({ auth })} />}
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
        {tab === 'scripts' && (
          <div className="flex flex-col h-full min-h-0">
            <div className="flex-1 flex flex-col min-h-0 border-b border-outline-variant">
              <div className="px-panel-padding py-1.5 border-b border-outline-variant text-[11px] font-mono text-on-surface-variant shrink-0 flex items-center justify-between">
                <span>Pre-request Script &middot; runs before the request is sent</span>
                <span className="text-on-surface-variant/60">
                  pm.environment.get/set &middot; pm.variables.set &middot; pm.request.headers.add
                </span>
              </div>
              <textarea
                value={request.pre_request_script}
                onChange={(e) => patch({ pre_request_script: e.target.value })}
                spellCheck={false}
                placeholder={'// e.g.\npm.environment.set("todoId", 5);\npm.request.headers.add({ key: "X-Trace", value: "abc" });'}
                aria-label="Pre-request script"
                className={scriptAreaClass}
              />
            </div>
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-panel-padding py-1.5 border-b border-outline-variant text-[11px] font-mono text-on-surface-variant shrink-0 flex items-center justify-between">
                <span>Tests &middot; run after the response arrives</span>
                <span className="text-on-surface-variant/60">
                  pm.test &middot; pm.expect &middot; pm.response.code/json()
                </span>
              </div>
              <textarea
                value={request.test_script}
                onChange={(e) => patch({ test_script: e.target.value })}
                spellCheck={false}
                placeholder={'// e.g.\npm.test("status is 200", () => {\n  pm.expect(pm.response.code).to.equal(200);\n});\npm.test("has id", () => {\n  pm.expect(pm.response.json()).to.have.property("id");\n});'}
                aria-label="Test script"
                className={scriptAreaClass}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const responseSection = (
    <ResponsePane
      response={response}
      running={running}
      compact={compact}
      note={responseNote}
      testResults={testResults}
    />
  );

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
          <span
            className={`material-symbols-outlined text-[16px] ${running ? 'animate-spin' : ''}`}
          >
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
            className={`px-sm h-full border-r border-outline-variant bg-surface-container-low cursor-pointer hover:bg-surface-variant font-code-md text-code-md font-bold outline-none appearance-none pr-6 ${methodClass(
              request.method
            )}`}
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

      {/* Config over response, drag-resizable */}
      <SplitPane
        direction="vertical"
        storageKey={splitStorageKey}
        defaultFraction={compact ? 0.42 : 0.5}
        minFraction={0.2}
        maxFraction={0.8}
        className="flex-1"
      >
        {configSection}
        {responseSection}
      </SplitPane>
    </div>
  );
};
