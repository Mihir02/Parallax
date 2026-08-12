import React from 'react';
import { DiffNode } from '../../types/diff';
import { DiffFilterBar } from './DiffFilterBar';
import { SemanticDiffTree } from './SemanticDiffTree';
import { Layers } from 'lucide-react';

interface DiffViewerProps {
  leftLabel: string;
  rightLabel: string;
  diffTree: DiffNode | null;
  /**
   * Namespaces filter and collapse state so simultaneous panels (Quick Compare
   * plus one per multi-window pair) don't share UI state.
   */
  scopeId?: string;
  onOverrideKey: (path: string, overrideKey: string) => void;
  onPrevDiff?: () => void;
  onNextDiff?: () => void;
  activeDiffIndex?: number;
  /** Node id of the currently focused difference; scrolled into view. */
  activeDiffId?: string;
  totalDiffs?: number;
  emptyMessage?: string;
  /**
   * Stacked layout renders each side on its own row instead of side by side,
   * for narrow panels such as the multi-window diff rail.
   */
  stacked?: boolean;
  /**
   * The red/blue label strip above the tree. Pair panels already show the
   * labels in their summary cards, so they turn this off.
   */
  showLabelsHeader?: boolean;
}

/**
 * The single diff surface shared by Quick JSON Compare and API comparison.
 * It renders whatever tree the Rust engine returned; it never computes a diff.
 */
export const DiffViewer: React.FC<DiffViewerProps> = ({
  leftLabel,
  rightLabel,
  diffTree,
  scopeId = 'default',
  onOverrideKey,
  onPrevDiff,
  onNextDiff,
  activeDiffIndex = 0,
  activeDiffId,
  totalDiffs = 0,
  emptyMessage = 'No diff computed yet. Enter JSON inputs and click Compare.',
  stacked = false,
  showLabelsHeader = true,
}) => {
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-surface overflow-hidden">
      <DiffFilterBar
        diffTree={diffTree}
        scopeId={scopeId}
        onPrevDiff={onPrevDiff}
        onNextDiff={onNextDiff}
        activeDiffIndex={activeDiffIndex}
        totalDiffs={totalDiffs}
      />

      {!stacked && showLabelsHeader && (
        <div className="grid grid-cols-[1fr_36px_1fr] bg-surface-container-low border-b border-outline-variant text-[11px] font-mono font-bold tracking-wider uppercase select-none shrink-0">
          <div className="px-3 py-1.5 text-error flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-error shrink-0" />
            <span className="truncate">{leftLabel}</span>
          </div>
          <div className="border-x border-outline-variant flex items-center justify-center text-on-surface-variant/60 font-semibold">
            Diff
          </div>
          <div className="px-3 py-1.5 text-primary flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            <span className="truncate">{rightLabel}</span>
          </div>
        </div>
      )}

      {diffTree ? (
        <SemanticDiffTree
          diffTree={diffTree}
          scopeId={scopeId}
          onOverrideKey={onOverrideKey}
          activeDiffId={activeDiffId}
          leftLabel={leftLabel}
          rightLabel={rightLabel}
          stacked={stacked}
        />
      ) : (
        <div className="flex-1 flex items-center justify-center flex-col text-on-surface-variant gap-2 font-mono text-xs p-6 text-center">
          <Layers className="w-6 h-6 text-primary opacity-60" />
          <span>{emptyMessage}</span>
        </div>
      )}
    </div>
  );
};
