import React, { useRef, useState } from 'react';
import { PairResult, pairKeyOf, useMultiWindowStore } from '../../stores/useMultiWindowStore';
import { DiffViewer } from '../comparison/DiffViewer';
import { collectDiffNodes } from '../comparison/diffNavigation';
import { formatBytes, statusColor } from '../request-editor/ResponsePane';
import { useComparisonStore } from '../../stores/useComparisonStore';
import { useDragResize } from '../../components/common/SplitPane';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Maximize2,
  Minimize2,
  RefreshCw,
  X,
} from 'lucide-react';

interface PairComparisonPanelProps {
  pair: PairResult;
}

const DEFAULT_BODY_HEIGHT = 380;

const SummaryCard: React.FC<{
  label: string;
  status: number;
  timeMs: number;
  sizeBytes: number;
  url: string;
  accentClass: string;
}> = ({ label, status, timeMs, sizeBytes, url, accentClass }) => (
  <div
    className={`flex-1 min-w-0 bg-surface-container-lowest border border-outline-variant rounded border-t-2 ${accentClass} px-sm py-1.5 flex flex-col gap-0.5`}
  >
    <div className="flex items-center justify-between gap-sm">
      <span className="font-label-md text-label-md font-bold text-on-surface truncate">
        {label}
      </span>
      <span className="flex items-center gap-2 font-mono text-[11px] shrink-0">
        <span className={`font-bold ${statusColor(status)}`}>
          {status === 0 ? 'Failed' : status}
        </span>
        <span className="text-on-surface-variant">{timeMs} ms</span>
        <span className="text-on-surface-variant">{formatBytes(sizeBytes)}</span>
      </span>
    </div>
    <span className="font-mono text-[10px] text-on-surface-variant truncate" title={url}>
      {url}
    </span>
  </div>
);

/**
 * One compared pair: summary header (always visible) over a collapsible,
 * resizable diff body. Memoized so toggling one panel doesn't re-render the
 * (potentially huge) trees of its siblings.
 */
export const PairComparisonPanel: React.FC<PairComparisonPanelProps> = React.memo(
  ({ pair }) => {
    // Narrow selectors: subscribing to the whole windows array would re-render
    // this (potentially huge) panel on every keystroke in any request editor.
    const leftLabel = useMultiWindowStore(
      (s) => s.windows.find((w) => w.id === pair.leftWindowId)?.label ?? null
    );
    const rightLabel = useMultiWindowStore(
      (s) => s.windows.find((w) => w.id === pair.rightWindowId)?.label ?? null
    );
    const comparePair = useMultiWindowStore((s) => s.comparePair);
    const setPairOverride = useMultiWindowStore((s) => s.setPairOverride);
    const togglePairCollapsed = useMultiWindowStore((s) => s.togglePairCollapsed);
    const setPairDiffIndex = useMultiWindowStore((s) => s.setPairDiffIndex);
    const dismissPair = useMultiWindowStore((s) => s.dismissPair);

    const key = pairKeyOf(pair.leftWindowId, pair.rightWindowId);
    const filter = useComparisonStore((s) => s.filters[key] ?? 'all');

    // Body height is per-panel and user-adjustable: drag the bottom edge, or
    // maximize to fill most of the viewport.
    const [bodyHeight, setBodyHeight] = useState(DEFAULT_BODY_HEIGHT);
    const [maximized, setMaximized] = useState(false);
    const bodyRef = useRef<HTMLDivElement>(null);
    const resize = useDragResize((_x, clientY) => {
      const top = bodyRef.current?.getBoundingClientRect().top;
      if (top === undefined) return;
      setMaximized(false);
      setBodyHeight(Math.min(window.innerHeight - 160, Math.max(200, clientY - top)));
    });

    if (leftLabel === null || rightLabel === null) return null;

    const summary = pair.summary;
    const diffNodes = collectDiffNodes(pair.diffTree, filter);
    const totalChanges = pair.diffTree
      ? pair.diffTree.agg.added +
        pair.diffTree.agg.removed +
        pair.diffTree.agg.modified +
        pair.diffTree.agg.structural
      : 0;

    const step = (delta: number) => {
      if (diffNodes.length === 0) return;
      setPairDiffIndex(
        key,
        (pair.activeDiffIndex + delta + diffNodes.length) % diffNodes.length
      );
    };

    return (
      <section className="flex flex-col border border-outline-variant rounded bg-surface min-h-0 shrink-0">
        {/* Header row: cards + differences chip + controls */}
        {/* <header
          className="flex items-center gap-sm px-sm py-1.5 cursor-pointer select-none shrink-0"
          onClick={() => togglePairCollapsed(key)}
          title={pair.collapsed ? 'Expand comparison' : 'Collapse comparison'}
        >
          <ChevronDown
            className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform ${
              pair.collapsed ? '-rotate-90' : ''
            }`}
          />

          {summary ? (
            <div className="flex items-center gap-sm flex-1 min-w-0">
              <SummaryCard
                label={summary.leftLabel}
                status={summary.statusA}
                timeMs={summary.timeAMs}
                sizeBytes={summary.sizeA}
                url={summary.urlA}
                accentClass="border-t-error"
              />
              <SummaryCard
                label={summary.rightLabel}
                status={summary.statusB}
                timeMs={summary.timeBMs}
                sizeBytes={summary.sizeB}
                url={summary.urlB}
                accentClass="border-t-primary"
              />
            </div>
          ) : (
            <span className="flex-1 font-label-md text-label-md text-on-surface-variant">
              {leftLabel} ↔ {rightLabel}
            </span>
          )}

          {pair.comparing ? (
            <span className="flex items-center gap-1 font-mono text-[11px] text-on-surface-variant shrink-0">
              <RefreshCw className="w-3 h-3 animate-spin" /> comparing…
            </span>
          ) : pair.diffTree ? (
            totalChanges === 0 ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-400/30 bg-emerald-400/10 text-emerald-400 font-mono text-[11px] shrink-0">
                <CheckCircle2 className="w-3 h-3" /> identical
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded border border-amber-400/30 bg-amber-400/10 text-amber-400 font-mono text-[11px] shrink-0">
                <AlertTriangle className="w-3 h-3" /> {totalChanges}{' '}
                {totalChanges === 1 ? 'difference' : 'differences'}
              </span>
            )
          ) : null}

          <button
            onClick={(e) => {
              e.stopPropagation();
              void comparePair(pair.leftWindowId, pair.rightWindowId, false);
            }}
            disabled={pair.comparing}
            title="Re-run both requests and refresh this diff"
            className="flex items-center gap-1 px-2 py-0.5 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md disabled:opacity-40 shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${pair.comparing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setMaximized((v) => !v);
              if (pair.collapsed) togglePairCollapsed(key);
            }}
            title={maximized ? 'Restore panel size' : 'Expand the diff panel'}
            aria-label={maximized ? 'Restore panel size' : 'Expand the diff panel'}
            className="text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              dismissPair(key);
            }}
            title="Dismiss this comparison"
            aria-label="Dismiss this comparison"
            className="text-on-surface-variant hover:text-error transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </header> */}

        {pair.diffError && !pair.collapsed && (
          <div className="px-sm py-1.5 border-t border-outline-variant bg-error-container/20 text-error flex items-start gap-2 text-xs shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="break-words select-text">{pair.diffError}</span>
          </div>
        )}

        {/* Collapsible, resizable diff body */}
        {!pair.collapsed && (
          <>
            <div
              ref={bodyRef}
              className="border-t border-outline-variant flex flex-col min-h-0"
              style={{ height: maximized ? 'calc(100vh - 180px)' : bodyHeight }}
            >
              <DiffViewer
                leftLabel={summary?.leftLabel ?? leftLabel}
                rightLabel={summary?.rightLabel ?? rightLabel}
                diffTree={pair.diffTree}
                scopeId={key}
                showLabelsHeader={false}
                onOverrideKey={(path, overrideKey) => setPairOverride(key, path, overrideKey)}
                onPrevDiff={() => step(-1)}
                onNextDiff={() => step(1)}
                activeDiffIndex={pair.activeDiffIndex}
                activeDiffId={diffNodes[pair.activeDiffIndex]?.id}
                totalDiffs={diffNodes.length}
                emptyMessage={
                  pair.comparing
                    ? 'Running both requests…'
                    : 'No diff yet — press the compare button between the two windows.'
                }
              />
            </div>
            <div
              {...resize}
              role="separator"
              aria-orientation="horizontal"
              title="Drag to resize this panel"
              className="h-[5px] shrink-0 cursor-row-resize bg-surface-container-lowest hover:bg-primary/60 active:bg-primary transition-colors rounded-b"
              style={{ touchAction: 'none' }}
            />
          </>
        )}
      </section>
    );
  },
  (prev, next) => prev.pair === next.pair
);

PairComparisonPanel.displayName = 'PairComparisonPanel';
