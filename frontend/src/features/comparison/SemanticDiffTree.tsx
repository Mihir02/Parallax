import React, { useEffect, useRef } from 'react';
import { DiffNode, DiffStatus } from '../../types/diff';
import { useComparisonStore } from '../../stores/useComparisonStore';
import { IdentityKeyMenu } from './IdentityKeyMenu';
import { matchesFilter } from './diffNavigation';
import { ChevronRight } from 'lucide-react';

interface SemanticDiffTreeProps {
  diffTree: DiffNode;
  onOverrideKey: (path: string, overrideKey: string) => void;
  activeDiffId?: string;
  leftLabel: string;
  rightLabel: string;
  stacked?: boolean;
}

const STATUS_BG: Record<DiffStatus, string> = {
  unchanged: '',
  added: 'bg-emerald-400/10',
  removed: 'bg-error/10',
  modified: 'bg-secondary/10',
  type_changed: 'bg-tertiary/10',
};

const renderValue = (val: any, strike: boolean) => {
  if (val === undefined) return <span className="text-on-surface-variant/40 italic">--</span>;
  if (val === null) return <span className="text-on-surface-variant font-bold">null</span>;

  const strikeClass = strike ? 'line-through opacity-70' : '';
  switch (typeof val) {
    case 'string':
      return <span className={`text-emerald-400 break-all ${strikeClass}`}>"{val}"</span>;
    case 'number':
      return <span className={`text-sky-400 font-medium ${strikeClass}`}>{val}</span>;
    case 'boolean':
      return <span className={`text-purple-400 font-semibold ${strikeClass}`}>{String(val)}</span>;
    case 'object':
      return (
        <span className="text-on-surface-variant/70">
          {Array.isArray(val) ? `Array[${val.length}]` : 'Object'}
        </span>
      );
    default:
      return <span className={strikeClass}>{String(val)}</span>;
  }
};

const renderSpine = (status: DiffStatus, moved?: boolean) => {
  if (status === 'added') return <span className="text-emerald-400 font-bold">+</span>;
  if (status === 'removed') return <span className="text-error font-bold">−</span>;
  if (status === 'modified') return <span className="text-secondary font-bold">≈</span>;
  if (status === 'type_changed') return <span className="text-tertiary font-bold">◇</span>;
  if (moved)
    return (
      <span className="text-on-surface-variant/70 text-[10px]" title="Reordered array element">
        ↔
      </span>
    );
  return <span className="text-on-surface-variant/25">·</span>;
};

export const SemanticDiffTree: React.FC<SemanticDiffTreeProps> = ({
  diffTree,
  onOverrideKey,
  activeDiffId,
  leftLabel,
  rightLabel,
  stacked = false,
}) => {
  const { filter, collapsedNodes, toggleNode } = useComparisonStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  // Bring the focused difference into view when Previous/Next moves it.
  useEffect(() => {
    if (activeDiffId && activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeDiffId]);

  const renderNode = (node: DiffNode, depth: number): React.ReactNode => {
    if (!matchesFilter(node, filter)) return null;

    const isContainer = node.kind === 'object' || node.kind === 'array';
    const isExpanded = !collapsedNodes[node.id];
    const isActive = node.id === activeDiffId;
    const bg = STATUS_BG[node.status];
    const indent = { paddingLeft: `${depth * 14 + 12}px` };

    const keyCell = (
      <span className="text-on-surface-variant font-medium shrink-0">
        {node.key}
        <span className="text-on-surface-variant/50 mr-1">:</span>
      </span>
    );

    const chevron = isContainer && (
      <ChevronRight
        className={`w-3.5 h-3.5 text-on-surface-variant/60 shrink-0 transition-transform ${
          isExpanded ? 'rotate-90' : ''
        }`}
      />
    );

    const matchMenu = isContainer && node.match && (
      <IdentityKeyMenu
        matchInfo={node.match}
        onSelectOverride={(overrideKey) => onOverrideKey(node.id, overrideKey)}
      />
    );

    const row = stacked ? (
      // Narrow panel: left over right, each on its own line.
      <div className="flex flex-col">
        <div
          className={`px-3 py-0.5 flex items-center gap-1.5 flex-wrap ${
            node.status === 'removed' || node.status === 'modified' || node.status === 'type_changed'
              ? bg
              : ''
          }`}
          style={indent}
        >
          {chevron}
          <span className="text-error/70 text-[9px] uppercase tracking-wide shrink-0 w-6">
            {node.status === 'added' ? '' : 'A'}
          </span>
          {keyCell}
          {!isContainer && node.status !== 'added' && renderValue(node.left, node.status === 'removed')}
          {matchMenu}
        </div>
        {!isContainer && node.status !== 'unchanged' && node.status !== 'removed' && (
          <div className={`px-3 py-0.5 flex items-center gap-1.5 flex-wrap ${bg}`} style={indent}>
            <span className="w-3.5 shrink-0" />
            <span className="text-primary/70 text-[9px] uppercase tracking-wide shrink-0 w-6">B</span>
            {keyCell}
            {renderValue(node.right, false)}
          </div>
        )}
      </div>
    ) : (
      <div className="grid grid-cols-[1fr_36px_1fr] items-baseline">
        <div
          className={`px-3 py-1 flex items-center gap-1.5 min-w-0 flex-wrap ${
            node.status === 'removed' || node.status === 'modified' || node.status === 'type_changed'
              ? bg
              : ''
          }`}
          style={indent}
        >
          {chevron}
          {keyCell}
          {!isContainer && renderValue(node.left, node.status === 'removed')}
          {matchMenu}
        </div>

        <div className="flex items-center justify-center h-full border-x border-outline-variant/40 font-bold select-none bg-surface-container-lowest">
          {renderSpine(node.status, node.moved)}
        </div>

        <div
          className={`px-3 py-1 flex items-center gap-1.5 min-w-0 flex-wrap ${
            node.status === 'added' || node.status === 'modified' || node.status === 'type_changed'
              ? bg
              : ''
          }`}
          style={indent}
        >
          {chevron}
          {keyCell}
          {!isContainer && renderValue(node.right, false)}
        </div>
      </div>
    );

    return (
      <div key={node.id} className="flex flex-col border-b border-outline-variant/25">
        <div
          ref={isActive ? activeRef : undefined}
          onClick={() => isContainer && toggleNode(node.id)}
          className={`font-mono text-xs hover:brightness-125 transition-all select-text ${
            isContainer ? 'cursor-pointer' : ''
          } ${isActive ? 'ring-1 ring-inset ring-primary bg-primary/5' : ''}`}
        >
          {row}
        </div>

        {isContainer && isExpanded && node.children.length > 0 && (
          <div className="flex flex-col">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 flex flex-col overflow-auto select-text">
      {stacked && (
        <div className="sticky top-0 z-10 flex items-center gap-3 px-3 py-1 bg-surface-container-low border-b border-outline-variant text-[10px] font-mono uppercase tracking-wider select-none shrink-0">
          <span className="flex items-center gap-1 text-error truncate">
            <span className="w-2 h-2 rounded-full bg-error shrink-0" /> A · {leftLabel}
          </span>
          <span className="flex items-center gap-1 text-primary truncate">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" /> B · {rightLabel}
          </span>
        </div>
      )}

      {diffTree.children.length === 0 ? (
        <div className="p-8 text-center text-on-surface-variant font-mono text-xs">
          Empty or primitive response payload.
        </div>
      ) : (
        diffTree.children.map((child) => renderNode(child, 0))
      )}
    </div>
  );
};
