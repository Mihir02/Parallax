import React, { useEffect, useRef } from 'react';
import { RequestEditor } from '../features/request-editor/RequestEditor';
import { PairComparisonPanel } from '../features/multi-window/PairComparisonPanel';
import { SplitPane, useDragResize } from '../components/common/SplitPane';
import {
  MAX_WINDOWS,
  pairKeyOf,
  useMultiWindowStore,
} from '../stores/useMultiWindowStore';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useCollectionStore } from '../stores/useCollectionStore';
import { specFromEndpoint } from '../features/collections/endpointSpec';
import { CopyPlus, GitCompareArrows, Plus, RefreshCw, X } from 'lucide-react';

/** Accent colors cycled across windows so sides stay tellable-apart. */
const ACCENTS = ['bg-error', 'bg-primary', 'bg-tertiary', 'bg-secondary'];
const LABEL_TEXT = ['text-error', 'text-primary', 'text-tertiary', 'text-secondary'];

const DEFAULT_LABEL = /^Request [A-Z]$/;

/**
 * N request windows side by side (2–4), a compare button floating on the
 * boundary between every adjacent pair, and a stack of collapsible comparison
 * panels below. All state lives in useMultiWindowStore and survives screen
 * switches.
 */
export const MultiWindowView: React.FC = () => {
  const { environments, load: loadEnvironments, defaultEnvironmentId } = useEnvironmentStore();
  const collections = useCollectionStore((s) => s.collections);
  const loadCollections = useCollectionStore((s) => s.load);

  const windows = useMultiWindowStore((s) => s.windows);
  const pairs = useMultiWindowStore((s) => s.pairs);
  const addWindow = useMultiWindowStore((s) => s.addWindow);
  const mirrorToNext = useMultiWindowStore((s) => s.mirrorToNext);
  const closeWindow = useMultiWindowStore((s) => s.closeWindow);
  const updateRequest = useMultiWindowStore((s) => s.updateRequest);
  const setLabel = useMultiWindowStore((s) => s.setLabel);
  const setEnvironmentSeeded = useMultiWindowStore((s) => s.setEnvironmentSeeded);
  const sendOne = useMultiWindowStore((s) => s.sendOne);
  const comparePair = useMultiWindowStore((s) => s.comparePair);
  const setWidthFractions = useMultiWindowStore((s) => s.setWidthFractions);

  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadEnvironments();
    void loadCollections();
  }, [loadEnvironments, loadCollections]);

  useEffect(() => {
    if (environments.length > 0) setEnvironmentSeeded(defaultEnvironmentId());
  }, [environments, defaultEnvironmentId, setEnvironmentSeeded]);

  const pairList = Object.values(pairs);
  const anyComparing = pairList.some((p) => p.comparing);

  /** True while the window still carries a name we assigned, not the user. */
  const isAutoLabel = (label: string) =>
    DEFAULT_LABEL.test(label) ||
    environments.some((e) => e.name === label) ||
    collections.some((c) => c.endpoints.some((ep) => ep.name === label));

  /**
   * Route request edits through here so choosing an environment renames the
   * window after it (Prod / Staging / …) while auto-assigned names last.
   */
  const handleRequestChange = (windowId: string, next: Parameters<typeof updateRequest>[1]) => {
    const win = windows.find((w) => w.id === windowId);
    if (win && next.environment_id !== win.request.environment_id && isAutoLabel(win.label)) {
      const env = environments.find((e) => e.id === next.environment_id);
      if (env) setLabel(windowId, env.name);
    }
    updateRequest(windowId, next);
  };

  /** Load a saved collection request into a window. */
  const loadEndpointInto = (windowId: string, ref: string) => {
    const [collectionId, endpointIdRaw] = ref.split(':');
    const collection = collections.find((c) => c.id === collectionId);
    const endpoint = collection?.endpoints.find((e) => e.id === Number(endpointIdRaw));
    const win = windows.find((w) => w.id === windowId);
    if (!collection || !endpoint || !win) return;

    const spec = specFromEndpoint(
      endpoint,
      win.request.environment_id ?? defaultEnvironmentId()
    );
    updateRequest(windowId, spec);
    // Adopt the request's name unless the user already renamed the window.
    if (isAutoLabel(win.label)) setLabel(windowId, endpoint.name || win.label);
  };

  /** One click, every adjacent pair compared. */
  const compareAll = () => {
    for (let i = 0; i < windows.length - 1; i += 1) {
      const left = windows[i];
      const right = windows[i + 1];
      if (left.request.url.trim() && right.request.url.trim()) {
        void comparePair(left.id, right.id, true);
      }
    }
  };

  /** Drag handler for the boundary between windows[i] and windows[i+1]. */
  const makeBoundaryResize = (leftIndex: number) => (clientX: number) => {
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const left = windows[leftIndex];
    const right = windows[leftIndex + 1];
    if (!left || !right) return;

    const before = windows.slice(0, leftIndex).reduce((s, w) => s + w.widthFraction, 0);
    const pairTotal = left.widthFraction + right.widthFraction;
    const pointerFraction = (clientX - rect.left) / rect.width;
    const leftShare = Math.min(pairTotal - 0.12, Math.max(0.12, pointerFraction - before));
    setWidthFractions({ [left.id]: leftShare, [right.id]: pairTotal - leftShare });
  };

  const hasEndpoints = collections.some((c) => c.endpoints.length > 0);

  return (
    <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-surface">
      {/* Toolbar */}
      <div className="h-8 flex items-center justify-between px-panel-padding border-b border-outline-variant bg-surface-container-low select-none shrink-0">
        <div className="flex items-center gap-2 font-label-md text-label-md text-on-surface">
          <GitCompareArrows className="w-3.5 h-3.5 text-secondary" />
          Multi-Window Comparison
          <span className="text-on-surface-variant">
            · {windows.length} {windows.length === 1 ? 'window' : 'windows'}
          </span>
          {anyComparing && <RefreshCw className="w-3 h-3 animate-spin text-secondary" />}
        </div>
        <div className="flex items-center gap-sm">
          {windows.length >= 3 && (
            <button
              onClick={compareAll}
              disabled={anyComparing}
              title="Compare every adjacent pair of windows at once"
              className="flex items-center gap-1 px-2 py-0.5 rounded border border-secondary/40 bg-secondary/10 text-secondary hover:bg-secondary/20 transition-colors font-label-md text-label-md disabled:opacity-40"
            >
              <GitCompareArrows className="w-3 h-3" /> Compare all
            </button>
          )}
          <button
            onClick={addWindow}
            disabled={windows.length >= MAX_WINDOWS}
            title={
              windows.length >= MAX_WINDOWS
                ? `Up to ${MAX_WINDOWS} windows`
                : 'Add another window (starts as a copy of the last one — just switch its environment)'
            }
            className="flex items-center gap-1 px-2 py-0.5 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md disabled:opacity-40"
          >
            <Plus className="w-3 h-3" /> Add window
          </button>
        </div>
      </div>

      <SplitPane
        direction="vertical"
        storageKey="multiWindow.rows"
        defaultFraction={pairList.length > 0 ? 0.55 : 0.9}
        minFraction={0.15}
        maxFraction={0.9}
        className="flex-1"
      >
        {/* Window row */}
        <div ref={rowRef} className="flex flex-row min-h-0 h-full">
          {windows.map((win, i) => (
            <React.Fragment key={win.id}>
              <section
                className="flex flex-col min-w-0 min-h-0"
                style={{
                  flexBasis: `${win.widthFraction * 100}%`,
                  flexGrow: 0,
                  flexShrink: 1,
                }}
              >
                <header className="h-8 flex justify-between items-center px-sm border-b border-outline-variant bg-surface-container-low select-none shrink-0 gap-1">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span className="material-symbols-outlined text-[14px] text-on-surface-variant shrink-0">
                      view_sidebar
                    </span>
                    <input
                      value={win.label}
                      onChange={(e) => setLabel(win.id, e.target.value)}
                      aria-label="Window label"
                      className={`bg-transparent border border-transparent hover:border-outline-variant focus:border-primary rounded px-1 py-0.5 font-label-md text-label-md font-bold outline-none w-full min-w-0 ${
                        LABEL_TEXT[i % LABEL_TEXT.length]
                      }`}
                    />
                  </div>

                  {/* Load a saved request from a collection */}
                  {hasEndpoints && (
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) loadEndpointInto(win.id, e.target.value);
                      }}
                      title="Load a saved request from a collection"
                      aria-label="Load from collection"
                      className="bg-surface-dim border border-outline-variant rounded text-on-surface-variant font-code-sm text-[11px] px-1 py-0.5 outline-none cursor-pointer max-w-[130px] shrink-0 hover:border-outline"
                    >
                      <option value="">Load…</option>
                      {collections.map((c) => (
                        <optgroup key={c.id} label={c.name}>
                          {c.endpoints.map((ep) => (
                            <option key={ep.id} value={`${c.id}:${ep.id}`}>
                              {ep.method} {ep.name || ep.path}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  )}

                  <button
                    onClick={() => mirrorToNext(win.id)}
                    disabled={
                      i === windows.length - 1 &&
                      windows.length >= MAX_WINDOWS
                    }
                    title="Mirror this request into the next window (keeps that window's environment)"
                    aria-label={`Mirror ${win.label} to the next window`}
                    className="text-on-surface-variant hover:text-primary transition-colors shrink-0 disabled:opacity-40"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                  </button>

                  {windows.length > 2 && (
                    <button
                      onClick={() => closeWindow(win.id)}
                      title="Close this window"
                      aria-label={`Close ${win.label}`}
                      className="text-on-surface-variant hover:text-error transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </header>

                <RequestEditor
                  request={win.request}
                  onChange={(next) => handleRequestChange(win.id, next)}
                  environments={environments}
                  response={win.response}
                  running={win.running}
                  onSend={() => void sendOne(win.id)}
                  compact
                  accentClass={ACCENTS[i % ACCENTS.length]}
                />
              </section>

              {/* Boundary between adjacent windows: thin drag strip with a
                  floating compare button popping over both sides. */}
              {i < windows.length - 1 && (
                <WindowBoundary
                  leftLabel={win.label}
                  rightLabel={windows[i + 1].label}
                  comparing={Boolean(pairs[pairKeyOf(win.id, windows[i + 1].id)]?.comparing)}
                  disabled={!win.request.url.trim() || !windows[i + 1].request.url.trim()}
                  onCompare={() => void comparePair(win.id, windows[i + 1].id, true)}
                  onResize={makeBoundaryResize(i)}
                />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Comparison panels area */}
        <div className="flex flex-col gap-sm p-sm overflow-y-auto min-h-0 h-full bg-surface-dim">
          {pairList.length === 0 ? (
            <div className="flex-1 flex items-center justify-center flex-col gap-2 text-on-surface-variant font-mono text-xs text-center p-4">
              <GitCompareArrows className="w-5 h-5 text-secondary opacity-60" />
              <span>
                Use <span className="text-on-surface">Load…</span> to pull a saved request into a
                window (or type one), pick each window's environment, then press the round
                compare button on the seam between them.
                <br />
                <span className="text-on-surface-variant/70">
                  Tip: “Add window” clones the last window — just switch its environment.
                </span>
              </span>
            </div>
          ) : (
            pairList.map((pair) => (
              <PairComparisonPanel
                key={pairKeyOf(pair.leftWindowId, pair.rightWindowId)}
                pair={pair}
              />
            ))
          )}
        </div>
      </SplitPane>
    </main>
  );
};

interface WindowBoundaryProps {
  leftLabel: string;
  rightLabel: string;
  comparing: boolean;
  disabled: boolean;
  onCompare: () => void;
  onResize: (clientX: number) => void;
}

/**
 * The boundary between two adjacent windows: a thin drag handle for resizing,
 * with a round compare button floating on top of the seam. Click and drag are
 * separate elements, so neither gesture can misfire the other.
 */
const WindowBoundary: React.FC<WindowBoundaryProps> = ({
  leftLabel,
  rightLabel,
  comparing,
  disabled,
  onCompare,
  onResize,
}) => {
  const drag = useDragResize((clientX) => onResize(clientX));

  return (
    <div className="relative w-[7px] shrink-0 z-10" style={{ touchAction: 'none' }}>
      {/* Drag strip */}
      <div
        {...drag}
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize the windows"
        className="absolute inset-0 cursor-col-resize bg-outline-variant/60 hover:bg-primary/70 active:bg-primary transition-colors"
      />

      {/* Floating compare button, popping over both windows */}
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          if (!disabled && !comparing) onCompare();
        }}
        disabled={disabled || comparing}
        title={
          disabled
            ? 'Enter a URL in both windows first'
            : `Compare ${leftLabel} with ${rightLabel}`
        }
        aria-label={`Compare ${leftLabel} with ${rightLabel}`}
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border shadow-lg flex items-center justify-center transition-all ${
          disabled
            ? 'bg-surface-container border-outline-variant text-on-surface-variant/50 cursor-not-allowed'
            : 'bg-secondary-container text-on-secondary-container border-outline hover:scale-110 hover:brightness-125 cursor-pointer'
        }`}
      >
        {comparing ? (
          <RefreshCw className="w-4 h-4 animate-spin" />
        ) : (
          <GitCompareArrows className="w-4 h-4" />
        )}
      </button>
    </div>
  );
};
