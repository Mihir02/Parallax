import React from 'react';
import { useComparisonStore, DiffFilter } from '../../stores/useComparisonStore';
import { DiffNode } from '../../types/diff';
import { CheckCircle2, AlertTriangle, ChevronUp, ChevronDown } from 'lucide-react';

interface DiffFilterBarProps {
  diffTree: DiffNode | null;
  onPrevDiff?: () => void;
  onNextDiff?: () => void;
  activeDiffIndex?: number;
  totalDiffs?: number;
}

export const DiffFilterBar: React.FC<DiffFilterBarProps> = ({
  diffTree,
  onPrevDiff,
  onNextDiff,
  activeDiffIndex = 0,
  totalDiffs = 0,
}) => {
  const { filter, setFilter } = useComparisonStore();

  const agg = diffTree?.agg || { added: 0, removed: 0, modified: 0, structural: 0 };
  const totalChanges = agg.added + agg.removed + agg.modified + agg.structural;
  const isIdentical = totalChanges === 0;

  const filters: { id: DiffFilter; label: string; symbol: string; count?: number; dotColor?: string }[] = [
    { id: 'all', label: 'All Fields', symbol: '☰' },
    { id: 'added', label: 'Added', symbol: '+', count: agg.added, dotColor: 'text-diff-added font-bold' },
    { id: 'removed', label: 'Removed', symbol: '−', count: agg.removed, dotColor: 'text-diff-removed font-bold' },
    { id: 'modified', label: 'Modified', symbol: '≈', count: agg.modified, dotColor: 'text-diff-modified font-bold' },
    { id: 'structural', label: 'Structural', symbol: '◇', count: agg.structural, dotColor: 'text-diff-structural font-bold' },
  ];

  return (
    <div className="flex items-center justify-between px-3 py-1.5 select-none border-b border-outline-variant bg-surface-container-low shrink-0 flex-wrap gap-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        {filters.map((f) => {
          const isActive = filter === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`text-xs px-2.5 py-1 rounded border flex items-center gap-1.5 font-medium transition-colors ${
                isActive
                  ? 'border-primary/40 bg-primary/10 text-on-surface font-semibold'
                  : 'border-outline-variant bg-transparent text-on-surface-variant hover:border-outline hover:text-on-surface'
              }`}
            >
              <span className={`font-mono text-xs ${f.dotColor || 'text-on-surface-variant'}`}>{f.symbol}</span>
              <span>{f.label}</span>
              {f.count !== undefined && (
                <span className="font-mono text-[11px] text-text-faint">({f.count})</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 font-mono text-xs">
        {/* Difference Navigation Buttons */}
        {totalDiffs > 0 && (
          <div className="flex items-center gap-1 bg-surface-container px-2 py-0.5 rounded border border-outline-variant text-[11px]">
            <span className="text-on-surface-variant font-medium mr-1">
              Diff {activeDiffIndex + 1} of {totalDiffs}
            </span>
            <button
              onClick={onPrevDiff}
              title="Previous difference"
              className="p-0.5 rounded hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onNextDiff}
              title="Next difference"
              className="p-0.5 rounded hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {isIdentical ? (
            <span className="text-diff-added flex items-center gap-1 font-sans text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Identical responses
            </span>
          ) : (
            <span className="text-diff-modified flex items-center gap-1 font-sans text-xs font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" /> Divergence: {totalChanges} differences
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
