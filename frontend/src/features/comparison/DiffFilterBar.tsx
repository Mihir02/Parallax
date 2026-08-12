import React from 'react';
import { useComparisonStore, DiffFilter } from '../../stores/useComparisonStore';
import { DiffNode } from '../../types/diff';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Diff,
  LayoutList,
  MinusCircle,
  PlusCircle,
  Shapes,
} from 'lucide-react';

interface DiffFilterBarProps {
  diffTree: DiffNode | null;
  scopeId: string;
  onPrevDiff?: () => void;
  onNextDiff?: () => void;
  activeDiffIndex?: number;
  totalDiffs?: number;
}

const FILTERS: {
  id: DiffFilter;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}[] = [
  { id: 'all', label: 'All Fields', Icon: LayoutList, colorClass: 'text-on-surface-variant' },
  { id: 'added', label: 'Added', Icon: PlusCircle, colorClass: 'text-emerald-400' },
  { id: 'removed', label: 'Removed', Icon: MinusCircle, colorClass: 'text-error' },
  { id: 'modified', label: 'Modified', Icon: Diff, colorClass: 'text-secondary' },
  { id: 'structural', label: 'Structural', Icon: Shapes, colorClass: 'text-tertiary' },
];

export const DiffFilterBar: React.FC<DiffFilterBarProps> = ({
  diffTree,
  scopeId,
  onPrevDiff,
  onNextDiff,
  activeDiffIndex = 0,
  totalDiffs = 0,
}) => {
  const filter = useComparisonStore((s) => s.filters[scopeId] ?? 'all');
  const setScopedFilter = useComparisonStore((s) => s.setFilter);

  const agg = diffTree?.agg ?? { added: 0, removed: 0, modified: 0, structural: 0 };
  const totalChanges = agg.added + agg.removed + agg.modified + agg.structural;
  const counts: Record<DiffFilter, number | undefined> = {
    all: undefined,
    added: agg.added,
    removed: agg.removed,
    modified: agg.modified,
    structural: agg.structural,
  };

  return (
    <div className="flex items-center justify-between px-3 py-1.5 select-none border-b border-outline-variant bg-surface-container-low shrink-0 flex-wrap gap-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        {FILTERS.map(({ id, label, Icon, colorClass }) => {
          const isActive = filter === id;
          const count = counts[id];
          return (
            <button
              key={id}
              onClick={() => setScopedFilter(scopeId, id)}
              aria-pressed={isActive}
              title={`Show ${label.toLowerCase()}`}
              className={`text-xs px-2 py-1 rounded border flex items-center gap-1.5 transition-colors ${
                isActive
                  ? 'border-primary/50 bg-primary/10 text-on-surface font-semibold'
                  : 'border-outline-variant bg-transparent text-on-surface-variant hover:border-outline hover:text-on-surface font-medium'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />
              <span>{label}</span>
              {count !== undefined && (
                <span className="font-mono text-[11px] text-on-surface-variant/70">({count})</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 font-mono text-xs">
        {totalDiffs > 0 && (
          <div className="flex items-center gap-1 bg-surface-container px-2 py-0.5 rounded border border-outline-variant text-[11px]">
            <span className="text-on-surface-variant font-medium mr-1">
              Diff {activeDiffIndex + 1} of {totalDiffs}
            </span>
            <button
              onClick={onPrevDiff}
              title="Previous difference"
              aria-label="Previous difference"
              className="p-0.5 rounded hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onNextDiff}
              title="Next difference"
              aria-label="Next difference"
              className="p-0.5 rounded hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {diffTree && (
          <span className="flex items-center gap-1.5">
            {totalChanges === 0 ? (
              <span className="text-emerald-400 flex items-center gap-1 font-body-md text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Identical
              </span>
            ) : (
              <span className="text-secondary flex items-center gap-1 font-body-md text-xs font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" /> Divergence: {totalChanges}{' '}
                {totalChanges === 1 ? 'difference' : 'differences'}
              </span>
            )}
          </span>
        )}
      </div>
    </div>
  );
};
