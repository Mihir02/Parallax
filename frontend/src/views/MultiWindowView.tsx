import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RequestEditor } from '../features/request-editor/RequestEditor';
import { DiffViewer } from '../features/comparison/DiffViewer';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useComparisonStore } from '../stores/useComparisonStore';
import { compareDiff, compareRequests, describeError, executeRequest } from '../api/client';
import { collectDiffNodes } from '../features/comparison/diffNavigation';
import { DiffNode } from '../types/diff';
import { ExecutedResponse, RequestSpec, createRequestSpec } from '../types/request';
import { AlertTriangle, GitCompareArrows, RefreshCw } from 'lucide-react';

type Side = 'left' | 'right';

const errorResponse = (request: RequestSpec, message: string): ExecutedResponse => ({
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

export interface MultiWindowRestoreState {
  left: RequestSpec;
  right: RequestSpec;
  leftLabel: string;
  rightLabel: string;
  overrides: Record<string, string>;
  /** Responses captured when the comparison was originally run. */
  saved: {
    leftBody: string;
    rightBody: string;
    leftStatus: number;
    rightStatus: number;
    leftTimeMs: number;
    rightTimeMs: number;
    method: string;
    path: string;
  };
}

interface MultiWindowViewProps {
  restore?: MultiWindowRestoreState | null;
  onRestoreConsumed?: () => void;
}

/**
 * Two independent request editors sharing one Compare action. Both sides execute
 * for real through Rust and the responses go through the same semantic diff
 * engine Quick JSON Compare uses.
 */
export const MultiWindowView: React.FC<MultiWindowViewProps> = ({
  restore,
  onRestoreConsumed,
}) => {
  const { environments, load: loadEnvironments, defaultEnvironmentId } = useEnvironmentStore();
  const { keyOverrides, setKeyOverride, replaceKeyOverrides } = useComparisonStore();

  const [left, setLeft] = useState<RequestSpec>(() => createRequestSpec());
  const [right, setRight] = useState<RequestSpec>(() => createRequestSpec());
  const [leftLabel, setLeftLabel] = useState('Request A');
  const [rightLabel, setRightLabel] = useState('Request B');

  const [leftResponse, setLeftResponse] = useState<ExecutedResponse | null>(null);
  const [rightResponse, setRightResponse] = useState<ExecutedResponse | null>(null);
  const [leftRunning, setLeftRunning] = useState(false);
  const [rightRunning, setRightRunning] = useState(false);

  const [diffTree, setDiffTree] = useState<DiffNode | null>(null);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [activeDiffIndex, setActiveDiffIndex] = useState(0);

  useEffect(() => {
    loadEnvironments();
  }, [loadEnvironments]);

  // Seed both sides with the default environment on first load.
  useEffect(() => {
    if (environments.length === 0) return;
    const id = defaultEnvironmentId();
    setLeft((p) => (p.environment_id === null ? { ...p, environment_id: id } : p));
    setRight((p) => (p.environment_id === null ? { ...p, environment_id: id } : p));
  }, [environments, defaultEnvironmentId]);

  /**
   * Restore a saved API comparison. The responses stored with the run are
   * replayed and re-diffed rather than re-issuing the live calls: restoring
   * history should show what was recorded, not silently hit third-party APIs.
   * Press Compare to execute both sides again.
   */
  // Held in a ref so a new callback identity from the parent cannot re-trigger
  // (and thereby cancel) the restore below.
  const onRestoreConsumedRef = useRef(onRestoreConsumed);
  onRestoreConsumedRef.current = onRestoreConsumed;

  const [pendingReplay, setPendingReplay] = useState<MultiWindowRestoreState | null>(null);

  useEffect(() => {
    if (!restore) return;
    const { saved } = restore;

    setLeft(restore.left);
    setRight(restore.right);
    setLeftLabel(restore.leftLabel);
    setRightLabel(restore.rightLabel);
    replaceKeyOverrides(restore.overrides);

    const replay = (body: string, status: number, timeMs: number): ExecutedResponse => ({
      status,
      status_text: '',
      time_ms: timeMs,
      size_bytes: body.length,
      content_type: 'application/json',
      headers: [],
      body,
      error: null,
      resolved_url: saved.path,
      method: saved.method,
    });

    setLeftResponse(replay(saved.leftBody, saved.leftStatus, saved.leftTimeMs));
    setRightResponse(replay(saved.rightBody, saved.rightStatus, saved.rightTimeMs));
    setDiffTree(null);
    setDiffError(null);
    setActiveDiffIndex(0);
    // Hand the replay to local state before consuming the prop: the prop is
    // cleared synchronously, and an effect keyed on it would abort mid-flight.
    setPendingReplay(restore);
    onRestoreConsumedRef.current?.();
  }, [restore, replaceKeyOverrides]);

  // Re-diff the stored responses through the shared engine. `pendingReplay` is
  // deliberately left set: clearing it here would change this effect's own
  // dependency and run the cleanup, aborting the request in flight. Each
  // restore supplies a fresh object, so a repeat restore still re-triggers.
  useEffect(() => {
    if (!pendingReplay) return;
    const replay = pendingReplay;

    let cancelled = false;
    (async () => {
      try {
        const res = await compareDiff({
          left: JSON.parse(replay.saved.leftBody),
          right: JSON.parse(replay.saved.rightBody),
          overrides: replay.overrides,
          left_label: replay.leftLabel,
          right_label: replay.rightLabel,
          save_to_history: false,
        });
        if (!cancelled) setDiffTree(res.diff_tree);
      } catch (err) {
        if (!cancelled) {
          setDiffError(
            describeError(err, 'The stored responses could not be diffed. Press Compare to re-run.')
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pendingReplay]);

  const sendOne = async (side: Side) => {
    const request = side === 'left' ? left : right;
    const setRunning = side === 'left' ? setLeftRunning : setRightRunning;
    const setResponse = side === 'left' ? setLeftResponse : setRightResponse;

    setRunning(true);
    try {
      const result = await executeRequest(request);
      setResponse(result.response);
    } catch (err) {
      setResponse(
        errorResponse(request, describeError(err, 'Could not reach the Parallax backend.'))
      );
    } finally {
      setRunning(false);
    }
  };

  const runCompare = useCallback(
    async (overrides: Record<string, string>, persist: boolean) => {
      setComparing(true);
      setLeftRunning(true);
      setRightRunning(true);
      try {
        const result = await compareRequests({
          left,
          right,
          left_label: leftLabel,
          right_label: rightLabel,
          overrides,
          save_to_history: persist,
        });
        setLeftResponse(result.left);
        setRightResponse(result.right);
        setDiffTree(result.diff_tree);
        setDiffError(result.diff_error);
        setActiveDiffIndex(0);
      } catch (err) {
        const message = describeError(err, 'Could not reach the Parallax backend.');
        setLeftResponse(errorResponse(left, message));
        setRightResponse(errorResponse(right, message));
        setDiffTree(null);
        setDiffError(message);
      } finally {
        setComparing(false);
        setLeftRunning(false);
        setRightRunning(false);
      }
    },
    [left, right, leftLabel, rightLabel]
  );

  // Changing the array strategy re-runs both requests through the diff engine
  // but must not create a second history entry for the same investigation.
  const handleOverrideKey = (path: string, overrideKey: string) => {
    const next = { ...keyOverrides, [path]: overrideKey };
    setKeyOverride(path, overrideKey);
    void runCompare(next, false);
  };

  const diffNodes = collectDiffNodes(diffTree);
  const bothReady = Boolean(left.url.trim() && right.url.trim());

  const labelInput = (value: string, onCommit: (v: string) => void, colorClass: string) => (
    <input
      value={value}
      onChange={(e) => onCommit(e.target.value)}
      aria-label="Comparison side label"
      className={`bg-transparent border border-transparent hover:border-outline-variant focus:border-primary rounded px-1.5 py-0.5 font-label-md text-label-md font-bold outline-none w-40 ${colorClass}`}
    />
  );

  return (
    <main className="flex-1 flex min-w-0 h-full overflow-hidden bg-surface">
      {/* Request A */}
      <section className="flex-1 flex flex-col min-w-0 border-r border-outline-variant">
        <header className="h-8 flex justify-between items-center px-panel-padding border-b border-outline-variant bg-surface-container-low select-none shrink-0">
          <div className="flex items-center gap-2 text-on-surface">
            <span className="material-symbols-outlined text-[14px]">view_sidebar</span>
            {labelInput(leftLabel, setLeftLabel, 'text-error')}
          </div>
        </header>
        <RequestEditor
          request={left}
          onChange={setLeft}
          environments={environments}
          response={leftResponse}
          running={leftRunning}
          onSend={() => sendOne('left')}
          compact
          accentClass="bg-error"
        />
      </section>

      {/* Compare rail */}
      <div className="w-14 shrink-0 flex flex-col items-center justify-center gap-3 border-r border-outline-variant bg-surface-container-lowest select-none">
        <button
          onClick={() => void runCompare(keyOverrides, true)}
          disabled={comparing || !bothReady}
          title={
            bothReady
              ? 'Execute both requests and diff their responses'
              : 'Enter a URL on both sides first'
          }
          className="w-11 h-24 rounded bg-secondary-container text-on-secondary-container hover:brightness-125 disabled:opacity-40 disabled:hover:brightness-100 transition-all flex flex-col items-center justify-center gap-1.5 border border-outline-variant"
        >
          {comparing ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <GitCompareArrows className="w-4 h-4" />
          )}
          <span
            className="font-label-md text-label-md font-bold tracking-wider"
            style={{ writingMode: 'vertical-rl' }}
          >
            COMPARE
          </span>
        </button>
      </div>

      {/* Request B */}
      <section className="flex-1 flex flex-col min-w-0 border-r border-outline-variant">
        <header className="h-8 flex justify-between items-center px-panel-padding border-b border-outline-variant bg-surface-container-low select-none shrink-0">
          <div className="flex items-center gap-2 text-on-surface">
            <span className="material-symbols-outlined text-[14px]">view_sidebar</span>
            {labelInput(rightLabel, setRightLabel, 'text-primary')}
          </div>
        </header>
        <RequestEditor
          request={right}
          onChange={setRight}
          environments={environments}
          response={rightResponse}
          running={rightRunning}
          onSend={() => sendOne('right')}
          compact
          accentClass="bg-primary"
        />
      </section>

      {/* Semantic Diff */}
      <section className="w-[38%] min-w-[340px] shrink-0 flex flex-col bg-surface">
        <header className="h-8 flex justify-between items-center px-panel-padding border-b border-outline-variant bg-surface-container-low select-none shrink-0">
          <div className="flex items-center gap-2 text-on-surface font-label-md text-label-md">
            <span className="material-symbols-outlined text-[14px]">difference</span>
            Semantic Diff
          </div>
          <button
            onClick={() => void runCompare(keyOverrides, false)}
            disabled={comparing || !bothReady}
            title="Re-run both requests and refresh the diff"
            className="flex items-center gap-1 px-2 py-0.5 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md disabled:opacity-40"
          >
            <RefreshCw className={`w-3 h-3 ${comparing ? 'animate-spin' : ''}`} />
            Refresh Diff
          </button>
        </header>

        {diffError && (
          <div className="px-panel-padding py-2 border-b border-outline-variant bg-error-container/20 text-error flex items-start gap-2 text-xs shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="break-words select-text">{diffError}</span>
          </div>
        )}

        <DiffViewer
          leftLabel={leftLabel}
          rightLabel={rightLabel}
          diffTree={diffTree}
          onOverrideKey={handleOverrideKey}
          onPrevDiff={() =>
            setActiveDiffIndex((i) => (i > 0 ? i - 1 : Math.max(diffNodes.length - 1, 0)))
          }
          onNextDiff={() =>
            setActiveDiffIndex((i) => (i < diffNodes.length - 1 ? i + 1 : 0))
          }
          activeDiffIndex={activeDiffIndex}
          activeDiffId={diffNodes[activeDiffIndex]?.id}
          totalDiffs={diffNodes.length}
          emptyMessage="Configure both requests, then press Compare."
          stacked
        />
      </section>
    </main>
  );
};
