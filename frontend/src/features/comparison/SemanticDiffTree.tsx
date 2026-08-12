import React, { useEffect, useMemo, useRef } from 'react';
import { DiffNode, DiffStatus } from '../../types/diff';
import { useComparisonStore } from '../../stores/useComparisonStore';
import { IdentityKeyMenu } from './IdentityKeyMenu';
import { matchesFilter } from './diffNavigation';
import { ChevronRight } from 'lucide-react';

interface SemanticDiffTreeProps {
  diffTree: DiffNode;
  scopeId: string;
  onOverrideKey: (path: string, overrideKey: string) => void;
  activeDiffId?: string;
  leftLabel: string;
  rightLabel: string;
  stacked?: boolean;
}

/**
 * Above this node count, unchanged branches start collapsed. Large API
 * responses (thousands of fields) would otherwise produce an enormous DOM
 * that makes every interaction feel laggy — and the unchanged 95% of it is
 * noise anyway.
 */
const AUTO_COLLAPSE_NODE_BUDGET = 300;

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

function countNodes(node: DiffNode): number {
  return 1 + node.children.reduce((sum, c) => sum + countNodes(c), 0);
}

export const SemanticDiffTree: React.FC<SemanticDiffTreeProps> = ({
  diffTree,
  scopeId,
  onOverrideKey,
  activeDiffId,
  leftLabel,
  rightLabel,
  stacked = false,
}) => {
  const filter = useComparisonStore((s) => s.filters[scopeId] ?? 'all');
  const collapsedNodes = useComparisonStore((s) => s.collapsedNodes);
  const setNodeCollapsed = useComparisonStore((s) => s.setNodeCollapsed);
  const activeRef = useRef<HTMLDivElement>(null);

  const autoCollapse = useMemo(
    () => countNodes(diffTree) > AUTO_COLLAPSE_NODE_BUDGET,
    [diffTree]
  );

  // Bring the focused difference into view when Previous/Next moves it.
  useEffect(() => {
    if (activeDiffId && activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeDiffId]);

  const rendered = useMemo(() => {
    const renderNode = (node: DiffNode, depth: number): React.ReactNode => {
      if (!matchesFilter(node, filter)) return null;

      const isContainer = node.kind === 'object' || node.kind === 'array';
      // Explicit user choice wins; otherwise big trees fold unchanged branches.
      const stored = collapsedNodes[`${scopeId}:${node.id}`];
      const defaultCollapsed = autoCollapse && node.status === 'unchanged';
      const isExpanded = !(stored ?? defaultCollapsed);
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

      const collapsedHint = isContainer && !isExpanded && node.children.length > 0 && (
        <span className="text-[10px] text-on-surface-variant/50 font-mono shrink-0">
          {node.children.length} {node.children.length === 1 ? 'field' : 'fields'}
        </span>
      );

      const matchMenu = isContainer && node.match && (
        <IdentityKeyMenu
          matchInfo={node.match}
          onSelectOverride={(overrideKey) => onOverrideKey(node.id, overrideKey)}
        />
      );

      const row = stacked ? (
        <div className="flex flex-col">
          <div
            className={`px-3 py-0.5 flex items-center gap-1.5 flex-wrap ${
              node.status === 'removed' ||
              node.status === 'modified' ||
              node.status === 'type_changed'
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
            {!isContainer &&
              node.status !== 'added' &&
              renderValue(node.left, node.status === 'removed')}
            {collapsedHint}
            {matchMenu}
          </div>
          {!isContainer && node.status !== 'unchanged' && node.status !== 'removed' && (
            <div
              className={`px-3 py-0.5 flex items-center gap-1.5 flex-wrap ${bg}`}
              style={indent}
            >
              <span className="w-3.5 shrink-0" />
              <span className="text-primary/70 text-[9px] uppercase tracking-wide shrink-0 w-6">
                B
              </span>
              {keyCell}
              {renderValue(node.right, false)}
            </div>
          )}
        </div>
      ) : (
        // items-stretch (the grid default) rather than items-baseline: baseline
        // alignment let long wrapped strings paint past their row box and over
        // the rows below.
        <div className="grid grid-cols-[1fr_36px_1fr]">
          <div
            className={`px-3 py-1 flex items-center gap-1.5 min-w-0 flex-wrap ${
              node.status === 'removed' ||
              node.status === 'modified' ||
              node.status === 'type_changed'
                ? bg
                : ''
            }`}
            style={indent}
          >
            {chevron}
            {keyCell}
            {!isContainer && renderValue(node.left, node.status === 'removed')}
            {collapsedHint}
            {matchMenu}
          </div>

          <div className="flex items-center justify-center border-x border-outline-variant/40 font-bold select-none bg-surface-container-lowest">
            {renderSpine(node.status, node.moved)}
          </div>

          <div
            className={`px-3 py-1 flex items-center gap-1.5 min-w-0 flex-wrap ${
              node.status === 'added' ||
              node.status === 'modified' ||
              node.status === 'type_changed'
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
            onClick={() => isContainer && setNodeCollapsed(scopeId, node.id, isExpanded)}
            className={`font-mono text-xs select-text ${
              isContainer ? 'cursor-pointer hover:bg-surface-container-low/40' : ''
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

    return diffTree.children.map((child) => renderNode(child, 0));
  }, [
    diffTree,
    filter,
    collapsedNodes,
    scopeId,
    autoCollapse,
    activeDiffId,
    onOverrideKey,
    setNodeCollapsed,
    stacked,
  ]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-auto select-text">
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
        rendered
      )}
    </div>
  );
};
