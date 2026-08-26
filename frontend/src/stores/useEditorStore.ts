import { create } from 'zustand';
import {
  ExecutedResponse,
  RequestSpec,
  createRequestSpec,
} from '../types/request';
import {
  RequestHistoryEntry,
  describeError,
  executeRequest,
} from '../api/client';
import { parseRequestSpec, specFromEndpoint } from '../features/collections/endpointSpec';
import { CollectionEndpoint } from '../types/collection';
import {
  TestResult,
  runPreRequestScript,
  runTestScript,
} from '../features/request-editor/scripting';
import { useEnvironmentStore } from './useEnvironmentStore';
import { EnvironmentEntity } from '../types/environment';
import { insertRequestLogCloud, isCloudMode } from '../api/data';

export type RequestPanel = 'params' | 'headers' | 'auth' | 'body' | 'scripts';

/** Where a tab's request lives in a collection, when it was saved/loaded. */
export interface TabBinding {
  collectionId: string;
  endpointId: number;
}

export interface EditorTab {
  id: string;
  title: string;
  request: RequestSpec;
  response: ExecutedResponse | null;
  running: boolean;
  dirty: boolean;
  binding: TabBinding | null;
  activePanel: RequestPanel;
  /** Set when the tab was opened from history and shows a recorded response. */
  replayNote: string | null;
  /** Results from the tab's test script for the latest send. */
  testResults: TestResult[] | null;
}

let tabCounter = 0;
const newTabId = () => `tab_${Date.now()}_${tabCounter++}`;

function makeTab(partial: Partial<EditorTab> = {}): EditorTab {
  return {
    id: newTabId(),
    title: 'New Request',
    request: createRequestSpec(),
    response: null,
    running: false,
    dirty: false,
    binding: null,
    activePanel: 'params',
    replayNote: null,
    testResults: null,
    ...partial,
  };
}

/** The environment a request resolves against, from the environment store. */
function environmentOf(spec: RequestSpec): EnvironmentEntity | null {
  if (!spec.environment_id) return null;
  return (
    useEnvironmentStore.getState().environments.find((e) => e.id === spec.environment_id) ??
    null
  );
}

/** In cloud mode the frontend writes the request log to Supabase. */
async function logRequestToCloud(
  spec: RequestSpec,
  env: EnvironmentEntity | null,
  source: 'editor' | 'multi_window',
  response: ExecutedResponse
) {
  if (!isCloudMode()) return;
  try {
    await insertRequestLogCloud({
      summary: {
        method: response.method,
        url: response.resolved_url,
        status: response.status,
        status_text: response.status_text,
        time_ms: response.time_ms,
        size_bytes: response.size_bytes,
        env_name: env?.name ?? '',
        source,
        error: response.error,
        response_truncated: false,
      },
      detail: {
        env_id: spec.environment_id ?? '',
        content_type: response.content_type,
        request_json: JSON.stringify(spec),
        response_body: response.body,
        response_headers_json: JSON.stringify(response.headers),
      },
    });
  } catch (err) {
    console.error('Could not write request log to Supabase:', err);
  }
}

/** Persist pm.environment.set(...) updates back to the environment. */
async function persistEnvUpdates(
  env: EnvironmentEntity | null,
  updates: Record<string, string>
) {
  if (!env || Object.keys(updates).length === 0) return;
  const variables = [...env.variables];
  Object.entries(updates).forEach(([key, value]) => {
    const existing = variables.find((v) => v.key === key);
    if (existing) existing.value = value;
    else variables.push({ key, value, enabled: true, secret: false });
  });
  await useEnvironmentStore.getState().update(env.id, {
    name: env.name,
    base_url: env.base_url,
    is_default: env.is_default,
    variables,
  });
}

const failureResponse = (request: RequestSpec, message: string): ExecutedResponse => ({
  status: 0,
  status_text: '',
  time_ms: 0,
  size_bytes: 0,
  content_type: '',
  headers: [],
  body: '',
  error: message,
  resolved_url: request.url,
  method: request.method,
});

interface EditorState {
  tabs: EditorTab[];
  activeTabId: string | null;
  activeTab: () => EditorTab | null;
  openNewTab: (spec?: Partial<RequestSpec>) => string;
  openEndpoint: (
    collectionId: string,
    endpoint: CollectionEndpoint,
    environmentId: string | null
  ) => void;
  openFromRequestHistory: (entry: RequestHistoryEntry) => void;
  closeTab: (id: string) => void;
  setActive: (id: string) => void;
  updateRequest: (id: string, next: RequestSpec) => void;
  setActivePanel: (id: string, panel: RequestPanel) => void;
  setTitle: (id: string, title: string) => void;
  send: (id: string) => Promise<void>;
  markSaved: (id: string, binding: TabBinding, title: string) => void;
  unbindCollection: (collectionId: string) => void;
  unbindEndpoints: (collectionId: string, endpointIds: number[]) => void;
  retitleBoundTab: (collectionId: string, endpointId: number, title: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => {
  const patchTab = (id: string, fields: Partial<EditorTab>) =>
    set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...fields } : t)) }));

  return {
    tabs: [makeTab()],
    activeTabId: null,

    activeTab: () => {
      const { tabs, activeTabId } = get();
      return tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null;
    },

    openNewTab: (spec = {}) => {
      const tab = makeTab({ request: createRequestSpec(spec) });
      set((s) => ({ tabs: [...s.tabs, tab], activeTabId: tab.id }));
      return tab.id;
    },

    openEndpoint: (collectionId, endpoint, environmentId) => {
      // Focus an existing bound tab instead of clobbering unsaved work.
      const existing = get().tabs.find(
        (t) => t.binding?.collectionId === collectionId && t.binding?.endpointId === endpoint.id
      );
      if (existing) {
        set({ activeTabId: existing.id });
        return;
      }
      const tab = makeTab({
        title: endpoint.name || endpoint.path,
        request: specFromEndpoint(endpoint, environmentId),
        binding: { collectionId, endpointId: endpoint.id },
      });
      set((s) => ({ tabs: [...s.tabs, tab], activeTabId: tab.id }));
    },

    openFromRequestHistory: (entry) => {
      const request = parseRequestSpec(entry.request_json);
      let headers: { key: string; value: string }[] = [];
      try {
        headers = JSON.parse(entry.response_headers_json) ?? [];
      } catch {
        headers = [];
      }

      // Replay the recorded response; never re-fire the request implicitly.
      const response: ExecutedResponse = {
        status: entry.status,
        status_text: entry.status_text,
        time_ms: entry.time_ms,
        size_bytes: entry.size_bytes,
        content_type: entry.content_type,
        headers,
        body: entry.response_body,
        error: entry.error,
        resolved_url: entry.url,
        method: entry.method,
      };

      const tab = makeTab({
        title: `${entry.method} ${entry.url}`.slice(0, 48),
        request,
        response,
        replayNote: entry.response_truncated
          ? 'Recorded response was truncated at 512 KB. Press Send to fetch it fresh.'
          : 'Showing the recorded response from history. Press Send to re-run.',
      });
      set((s) => ({ tabs: [...s.tabs, tab], activeTabId: tab.id }));
    },

    closeTab: (id) => {
      set((s) => {
        const idx = s.tabs.findIndex((t) => t.id === id);
        const tabs = s.tabs.filter((t) => t.id !== id);
        // Never leave the editor tab-less.
        if (tabs.length === 0) {
          const fresh = makeTab();
          return { tabs: [fresh], activeTabId: fresh.id };
        }
        const activeTabId =
          s.activeTabId === id ? tabs[Math.max(0, idx - 1)].id : s.activeTabId;
        return { tabs, activeTabId };
      });
    },

    setActive: (id) => set({ activeTabId: id }),

    updateRequest: (id, next) =>
      patchTab(id, { request: next, dirty: true }),

    setActivePanel: (id, activePanel) => patchTab(id, { activePanel }),

    setTitle: (id, title) => patchTab(id, { title, dirty: true }),

    send: async (id) => {
      const tab = get().tabs.find((t) => t.id === id);
      if (!tab || tab.running) return;
      patchTab(id, { running: true, replayNote: null, testResults: null });
      try {
        const env = environmentOf(tab.request);

        // Pre-request script may mutate a copy of the request; a script error
        // aborts the send, Postman-style.
        const pre = runPreRequestScript(tab.request, env);
        if (pre.error) {
          patchTab(id, {
            response: failureResponse(
              tab.request,
              `Pre-request script failed: ${pre.error}`
            ),
          });
          return;
        }
        void persistEnvUpdates(env, pre.envUpdates);

        const result = await executeRequest(pre.spec, 'editor', !isCloudMode());
        void logRequestToCloud(pre.spec, env, 'editor', result.response);

        // Test script runs against the received response.
        const tests = runTestScript(tab.request, env, result.response);
        void persistEnvUpdates(environmentOf(tab.request), tests.envUpdates);

        const results: TestResult[] = tests.error
          ? [
              ...tests.results,
              { name: 'Test script error', passed: false, error: tests.error },
            ]
          : tests.results;

        patchTab(id, {
          response: result.response,
          testResults: results.length > 0 ? results : null,
        });
      } catch (err) {
        patchTab(id, {
          response: failureResponse(
            tab.request,
            describeError(err, 'Could not reach the Parallax backend on port 8787.')
          ),
        });
      } finally {
        patchTab(id, { running: false });
      }
    },

    markSaved: (id, binding, title) => patchTab(id, { binding, title, dirty: false }),

    /** A collection was deleted — its tabs revert to unsaved scratch tabs. */
    unbindCollection: (collectionId) =>
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.binding?.collectionId === collectionId ? { ...t, binding: null, dirty: true } : t
        ),
      })),

    /** Specific requests were deleted — only their tabs revert to scratch. */
    unbindEndpoints: (collectionId, endpointIds) =>
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.binding?.collectionId === collectionId &&
          endpointIds.includes(t.binding.endpointId)
            ? { ...t, binding: null, dirty: true }
            : t
        ),
      })),

    /** A request was renamed in its collection — keep its open tab in sync. */
    retitleBoundTab: (collectionId, endpointId, title) =>
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.binding?.collectionId === collectionId && t.binding.endpointId === endpointId
            ? { ...t, title }
            : t
        ),
      })),
  };
});
