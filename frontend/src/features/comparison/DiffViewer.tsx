import React from 'react';
import { DiffNode } from '../../types/diff';
import { DiffFilterBar } from './DiffFilterBar';
import { SemanticDiffTree } from './SemanticDiffTree';
import { Layers } from 'lucide-react';

interface DiffViewerProps {
  leftLabel: string;
  rightLabel: string;
  diffTree: DiffNode | null;
  onOverrideKey: (path: string, overrideKey: string) => void;
  onPrevDiff?: () => void;
  onNextDiff?: () => void;
  activeDiffIndex?: number;
  totalDiffs?: number;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  leftLabel,
  rightLabel,
  diffTree,
  onOverrideKey,
  onPrevDiff,
  onNextDiff,
  activeDiffIndex = 0,
  totalDiffs = 0,
}) => {
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-surface overflow-hidden">
      {/* Diff Filter & Navigation Bar */}
      <DiffFilterBar
        diffTree={diffTree}
        onPrevDiff={onPrevDiff}
        onNextDiff={onNextDiff}
        activeDiffIndex={activeDiffIndex}
        totalDiffs={totalDiffs}
      />

      {/* Dynamic Header with Custom Input Labels */}
      <div className="sticky top-0 z-10 grid grid-cols-[1fr_36px_1fr] bg-surface-container-low border-b border-outline-variant text-[11px] font-mono font-bold tracking-wider uppercase select-none shrink-0">
        <div className="px-3 py-1.5 text-error flex items-center gap-2 truncate">
          <span className="w-2 h-2 rounded-full bg-error shrink-0"></span>
          <span className="truncate">{leftLabel}</span>
        </div>
        <div className="border-x border-outline-variant flex items-center justify-center text-text-faint font-semibold">
          Diff
        </div>
        <div className="px-3 py-1.5 text-primary flex items-center gap-2 truncate">
          <span className="w-2 h-2 rounded-full bg-primary shrink-0"></span>
          <span className="truncate">{rightLabel}</span>
        </div>
      </div>

      {/* Diff Tree Body */}
      {diffTree ? (
        <SemanticDiffTree diffTree={diffTree} onOverrideKey={onOverrideKey} />
      ) : (
        <div className="flex-1 flex items-center justify-center flex-col text-text-muted gap-2 font-mono text-xs">
          <Layers className="w-6 h-6 text-primary opacity-60 animate-pulse" />
          <span>No diff computed yet. Enter JSON inputs and click Compare.</span>
        </div>
      )}
    </div>
  );
};
