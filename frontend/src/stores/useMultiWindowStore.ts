import { create } from 'zustand';
import { DiffNode } from '../types/diff';
import { ExecutedResponse, RequestSpec, createRequestSpec } from '../types/request';
import {
  HistoryItem,
  compareDiff,
  compareRequests,
  describeError,
  executeRequest,
} from '../api/client';
import { parseRequestSpec } from '../features/collections/endpointSpec';
import { runPreRequestScript } from '../features/request-editor/scripting';
import { useEnvironmentStore } from './useEnvironmentStore';
import {
  insertComparisonCloud,
  insertRequestLogCloud,
  isCloudMode,
  strategyLabel,
} from '../api/data';

/** Apply a window's pre-request script; null spec means the send must abort. */
function applyPreRequest(spec: RequestSpec): { spec: RequestSpec | null; error: string | null } {
  const env =
    useEnvironmentStore.getState().environments.find((e) => e.id === spec.environment_id) ??
    null;
  const outcome = runPreRequestScript(spec, env);
  if (outcome.error) return { spec: null, error: outcome.error };
  return { spec: outcome.spec, error: null };
}

export const MAX_WINDOWS = 4;

export interface CompareWindow {
  id: string;
  label: string;
  request: RequestSpec;
  response: ExecutedResponse | null;
  running: boolean;
  /** Relative share of the window row's width; kept normalized to sum 1. */
  widthFraction: number;
}

export interface PairSummary {
  leftLabel: string;
  rightLabel: string;
  statusA: number;
  statusB: number;
  timeAMs: number;
  timeBMs: number;
  sizeA: number;
  sizeB: number;
  urlA: string;
  urlB: string;
}

export interface PairResult {
  leftWindowId: string;
  rightWindowId: string;
  diffTree: DiffNode | null;
  diffError: string | null;
  comparing: boolean;
  collapsed: boolean;
  activeDiffIndex: number;
  overrides: Record<string, string>;
  summary: PairSummary | null;
}

export const pairKeyOf = (leftId: string, rightId: string) => `${leftId}::${rightId}`;

let windowCounter = 0;
const newWindowId = () => `win_${Date.now()}_${windowCounter++}`;

const WINDOW_LABELS = ['Request A', 'Request B', 'Request C', 'Request D'];

function makeWindow(index: number): CompareWindow {
  return {
    id: newWindowId(),
    label: WINDOW_LABELS[index] ?? `Request ${index + 1}`,
    request: createRequestSpec(),
    response: null,
    running: false,
    widthFraction: 1,
  };
}

function normalized(windows: CompareWindow[]): CompareWindow[] {
  const total = windows.reduce((sum, w) => sum + w.widthFraction, 0) || 1;
  return windows.map((w) => ({ ...w, widthFraction: w.widthFraction / total }));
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

interface MultiWindowState {
  windows: CompareWindow[];
  pairs: Record<string, PairResult>;
  addWindow: () => void;
  mirrorToNext: (sourceId: string) => void;
  closeWindow: (id: string) => void;
  updateRequest: (id: string, next: RequestSpec) => void;
  setLabel: (id: string, label: string) => void;
  setEnvironmentSeeded: (environmentId: string | null) => void;
  sendOne: (id: string) => Promise<void>;
  comparePair: (leftId: string, rightId: string, persist: boolean) => Promise<void>;
  setPairOverride: (pairKey: string, path: string, overrideKey: string) => void;
  togglePairCollapsed: (pairKey: string) => void;
  setPairDiffIndex: (pairKey: string, index: number) => void;
  dismissPair: (pairKey: string) => void;
  setWidthFractions: (fractions: Record<string, number>) => void;
  restoreFromHistory: (item: HistoryItem) => void;
}

export const useMultiWindowStore = create<MultiWindowState>((set, get) => {
  const patchWindow = (id: string, fields: Partial<CompareWindow>) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, ...fields } : w)),
    }));

  const patchPair = (key: string, fields: Partial<PairResult>) =>
    set((s) => ({
      pairs: s.pairs[key] ? { ...s.pairs, [key]: { ...s.pairs[key], ...fields } } : s.pairs,
    }));

  return {
    windows: normalized([makeWindow(0), makeWindow(1)]),
    pairs: {},

    addWindow: () => {
      set((s) => {
        if (s.windows.length >= MAX_WINDOWS) return s;
        const win = makeWindow(s.windows.length);
        // Clone the last *configured* window: the dominant workflow is "same
        // request against another environment", so a new window starts as a
        // ready-to-tweak copy instead of a blank form.
        const source =
          [...s.windows].reverse().find((w) => w.request.url.trim()) ??
          s.windows[s.windows.length - 1];
        if (source) {
          win.request = JSON.parse(JSON.stringify(source.request)) as RequestSpec;
        }
        return { windows: normalized([...s.windows, win]) };
      });
    },

    /**
     * Mirror a window's request into its right-hand neighbor (creating one at
     * the end if needed). The neighbor keeps its own environment when it has
     * chosen a different one — that's the whole point of mirroring.
     */
    mirrorToNext: (sourceId) => {
      set((s) => {
        const idx = s.windows.findIndex((w) => w.id === sourceId);
        if (idx === -1) return s;
        const source = s.windows[idx];
        const copy = (targetEnv: string | null): RequestSpec => {
          const cloned = JSON.parse(JSON.stringify(source.request)) as RequestSpec;
          if (targetEnv && targetEnv !== source.request.environment_id) {
            cloned.environment_id = targetEnv;
          }
          return cloned;
        };

        if (idx === s.windows.length - 1) {
          if (s.windows.length >= MAX_WINDOWS) return s;
          const win = makeWindow(s.windows.length);
          win.request = copy(null);
          return { windows: normalized([...s.windows, win]) };
        }

        const target = s.windows[idx + 1];
        return {
          windows: s.windows.map((w) =>
            w.id === target.id
              ? { ...w, request: copy(target.request.environment_id) }
              : w
          ),
        };
      });
    },

    closeWindow: (id) => {
      set((s) => {
        if (s.windows.length <= 2) return s;
        const windows = normalized(s.windows.filter((w) => w.id !== id));
        // A pair referencing a closed window has nothing left to show.
        const pairs = Object.fromEntries(
          Object.entries(s.pairs).filter(
            ([, p]) => p.leftWindowId !== id && p.rightWindowId !== id
          )
        );
        return { windows, pairs };
      });
    },

    updateRequest: (id, request) => patchWindow(id, { request }),
    setLabel: (id, label) => patchWindow(id, { label }),

    /** Seed windows that have no environment yet with the workspace default. */
    setEnvironmentSeeded: (environmentId) => {
      if (!environmentId) return;
      set((s) => ({
        windows: s.windows.map((w) =>
          w.request.environment_id === null
            ? { ...w, request: { ...w.request, environment_id: environmentId } }
            : w
        ),
      }));
    },

    sendOne: async (id) => {
      const win = get().windows.find((w) => w.id === id);
      if (!win || win.running) return;
      patchWindow(id, { running: true });
      try {
        const pre = applyPreRequest(win.request);
        if (!pre.spec) {
          patchWindow(id, {
            response: failureResponse(
              win.request,
              `Pre-request script failed: ${pre.error}`
            ),
          });
          return;
        }
        const result = await executeRequest(pre.spec, 'multi_window', !isCloudMode());
        if (isCloudMode()) {
          const env =
            useEnvironmentStore
              .getState()
              .environments.find((e) => e.id === pre.spec!.environment_id) ?? null;
          void insertRequestLogCloud({
            summary: {
              method: result.response.method,
              url: result.response.resolved_url,
              status: result.response.status,
              status_text: result.response.status_text,
              time_ms: result.response.time_ms,
              size_bytes: result.response.size_bytes,
              env_name: env?.name ?? '',
              source: 'multi_window',
              error: result.response.error,
              response_truncated: false,
            },
            detail: {
              env_id: pre.spec.environment_id ?? '',
              content_type: result.response.content_type,
              request_json: JSON.stringify(pre.spec),
              response_body: result.response.body,
              response_headers_json: JSON.stringify(result.response.headers),
            },
          }).catch((err) => console.error('Could not write request log:', err));
        }
        patchWindow(id, { response: result.response });
      } catch (err) {
        patchWindow(id, {
          response: failureResponse(
            win.request,
            describeError(err, 'Could not reach the Parallax backend.')
          ),
        });
      } finally {
        patchWindow(id, { running: false });
      }
    },

    comparePair: async (leftId, rightId, persist) => {
      const { windows, pairs } = get();
      const left = windows.find((w) => w.id === leftId);
      const right = windows.find((w) => w.id === rightId);
      if (!left || !right) return;

      const key = pairKeyOf(leftId, rightId);
      const existing = pairs[key];
      const overrides = existing?.overrides ?? {};

      set((s) => ({
        pairs: {
          ...s.pairs,
          [key]: {
            leftWindowId: leftId,
            rightWindowId: rightId,
            diffTree: existing?.diffTree ?? null,
            diffError: null,
            comparing: true,
            collapsed: false,
            activeDiffIndex: 0,
            overrides,
            summary: existing?.summary ?? null,
          },
        },
      }));
      patchWindow(leftId, { running: true });
      patchWindow(rightId, { running: true });

      try {
        // Pre-request scripts run for both sides before the paired execution.
        const preLeft = applyPreRequest(left.request);
        const preRight = applyPreRequest(right.request);
        const scriptError = preLeft.error ?? preRight.error;
        if (!preLeft.spec || !preRight.spec) {
          patchPair(key, {
            diffError: `Pre-request script failed: ${scriptError}`,
            comparing: false,
          });
          return;
        }

        const cloud = isCloudMode();
        const result = await compareRequests({
          left: preLeft.spec,
          right: preRight.spec,
          left_label: left.label,
          right_label: right.label,
          overrides,
          save_to_history: persist && !cloud,
        });

        if (persist && cloud) {
          const agg = result.diff_tree?.agg ?? {
            added: 0,
            removed: 0,
            modified: 0,
            structural: 0,
          };
          const envName = (id2: string | null) =>
            useEnvironmentStore.getState().environments.find((e) => e.id === id2)?.name ?? '';
          void insertComparisonCloud({
            comparison_type: 'API Compare',
            source: 'API Response',
            endpoint_name: result.left.resolved_url,
            method: result.left.method,
            path: result.left.resolved_url,
            left_label: result.left_label,
            right_label: result.right_label,
            env_a_name: envName(left.request.environment_id),
            env_b_name: envName(right.request.environment_id),
            status_a: result.left.status,
            status_b: result.right.status,
            time_a_ms: result.left.time_ms,
            time_b_ms: result.right.time_ms,
            added_count: agg.added,
            removed_count: agg.removed,
            modified_count: agg.modified,
            structural_count: agg.structural,
            left_json: result.left.body,
            right_json: result.right.body,
            array_strategy: strategyLabel(overrides),
            overrides_json: JSON.stringify(overrides),
            left_request_json: JSON.stringify(left.request),
            right_request_json: JSON.stringify(right.request),
          }).catch((err) => console.error('Could not write comparison history:', err));
        }
        patchWindow(leftId, { response: result.left });
        patchWindow(rightId, { response: result.right });
        patchPair(key, {
          diffTree: result.diff_tree,
          diffError: result.diff_error,
          comparing: false,
          activeDiffIndex: 0,
          summary: {
            leftLabel: result.left_label,
            rightLabel: result.right_label,
            statusA: result.left.status,
            statusB: result.right.status,
            timeAMs: result.left.time_ms,
            timeBMs: result.right.time_ms,
            sizeA: result.left.size_bytes,
            sizeB: result.right.size_bytes,
            urlA: result.left.resolved_url,
            urlB: result.right.resolved_url,
          },
        });
      } catch (err) {
        const message = describeError(err, 'Could not reach the Parallax backend.');
        patchPair(key, { diffError: message, diffTree: null, comparing: false });
      } finally {
        patchWindow(leftId, { running: false });
        patchWindow(rightId, { running: false });
      }
    },

    // Changing an array strategy re-diffs the same pair without a new history row.
    setPairOverride: (pairKey, path, overrideKey) => {
      const pair = get().pairs[pairKey];
      if (!pair) return;
      const overrides = { ...pair.overrides, [path]: overrideKey };
      patchPair(pairKey, { overrides });
      void get().comparePair(pair.leftWindowId, pair.rightWindowId, false);
    },

    togglePairCollapsed: (pairKey) =>
      patchPair(pairKey, { collapsed: !get().pairs[pairKey]?.collapsed }),

    setPairDiffIndex: (pairKey, activeDiffIndex) => patchPair(pairKey, { activeDiffIndex }),

    dismissPair: (pairKey) =>
      set((s) => {
        const pairs = { ...s.pairs };
        delete pairs[pairKey];
        return { pairs };
      }),

    setWidthFractions: (fractions) =>
      set((s) => ({
        windows: normalized(
          s.windows.map((w) =>
            fractions[w.id] !== undefined ? { ...w, widthFraction: fractions[w.id] } : w
          )
        ),
      })),

    /**
     * Restore a saved API comparison into the first two windows, replaying the
     * RECORDED responses and re-diffing them through the shared engine.
     * Nothing is re-executed until the user presses Send or Compare.
     */
    restoreFromHistory: (item) => {
      const { windows } = get();
      const [w1, w2] = windows;
      if (!w1 || !w2) return;

      let overrides: Record<string, string> = {};
      try {
        overrides = JSON.parse(item.overrides_json || '{}') ?? {};
      } catch {
        overrides = {};
      }

      const replay = (body: string, status: number, timeMs: number): ExecutedResponse => ({
        status,
        status_text: '',
        time_ms: timeMs,
        size_bytes: body.length,
        content_type: 'application/json',
        headers: [],
        body,
        error: null,
        resolved_url: item.path,
        method: item.method,
      });

      patchWindow(w1.id, {
        label: item.left_label,
        request: parseRequestSpec(item.left_request_json),
        response: replay(item.left_json, item.status_a, item.time_a_ms),
      });
      patchWindow(w2.id, {
        label: item.right_label,
        request: parseRequestSpec(item.right_request_json),
        response: replay(item.right_json, item.status_b, item.time_b_ms),
      });

      const key = pairKeyOf(w1.id, w2.id);
      set((s) => ({
        pairs: {
          ...s.pairs,
          [key]: {
            leftWindowId: w1.id,
            rightWindowId: w2.id,
            diffTree: null,
            diffError: null,
            comparing: true,
            collapsed: false,
            activeDiffIndex: 0,
            overrides,
            summary: {
              leftLabel: item.left_label,
              rightLabel: item.right_label,
              statusA: item.status_a,
              statusB: item.status_b,
              timeAMs: item.time_a_ms,
              timeBMs: item.time_b_ms,
              sizeA: item.left_json.length,
              sizeB: item.right_json.length,
              urlA: item.path,
              urlB: item.path,
            },
          },
        },
      }));

      void (async () => {
        try {
          const res = await compareDiff({
            left: JSON.parse(item.left_json),
            right: JSON.parse(item.right_json),
            overrides,
            left_label: item.left_label,
            right_label: item.right_label,
            save_to_history: false,
          });
          patchPair(key, { diffTree: res.diff_tree, comparing: false });
        } catch (err) {
          patchPair(key, {
            comparing: false,
            diffError: describeError(
              err,
              'The stored responses could not be diffed. Press Compare to re-run.'
            ),
          });
        }
      })();
    },
  };
});
