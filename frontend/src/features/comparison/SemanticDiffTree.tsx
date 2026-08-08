import React from 'react';
import { DiffNode, DiffStatus } from '../../types/diff';
import { useComparisonStore } from '../../stores/useComparisonStore';
import { IdentityKeyMenu } from './IdentityKeyMenu';
import { ChevronRight } from 'lucide-react';

interface SemanticDiffTreeProps {
  diffTree: DiffNode;
  onOverrideKey: (path: string, overrideKey: string) => void;
}

export const SemanticDiffTree: React.FC<SemanticDiffTreeProps> = ({
  diffTree,
  onOverrideKey,
}) => {
  const { filter, expandedNodes, toggleNode } = useComparisonStore();

  const isVisible = (node: DiffNode): boolean => {
    if (filter === 'all') return true;
    if (filter === 'added') return node.agg.added > 0 || node.status === 'added';
    if (filter === 'removed') return node.agg.removed > 0 || node.status === 'removed';
    if (filter === 'modified') return node.agg.modified > 0 || node.status === 'modified';
    if (filter === 'structural') return node.agg.structural > 0 || node.status === 'type_changed';
    return true;
  };

  const renderValue = (val: any, status: DiffStatus, isLeft: boolean) => {
    if (val === undefined) return <span className="text-text-faint/40 italic">--</span>;
    if (val === null) return <span className="text-text-muted font-mono font-bold">null</span>;
    
    const type = typeof val;
    if (type === 'string') {
      return <span className={`font-mono text-emerald-400 break-all ${status === 'removed' && isLeft ? 'line-through opacity-70' : ''}`}>"{val}"</span>;
    }
    if (type === 'number') {
      return <span className="font-mono text-sky-400 font-medium">{val}</span>;
    }
    if (type === 'boolean') {
      return <span className="font-mono text-purple-400 font-semibold">{String(val)}</span>;
    }
    if (type === 'object') {
      if (Array.isArray(val)) return <span className="text-text-faint font-mono">Array[{val.length}]</span>;
      return <span className="text-text-faint font-mono">Object</span>;
    }
    return <span className="font-mono">{String(val)}</span>;
  };

  const renderSpineSymbol = (status: DiffStatus, moved?: boolean) => {
    if (status === 'added') return <span className="text-diff-added font-bold">+</span>;
    if (status === 'removed') return <span className="text-diff-removed font-bold">-</span>;
    if (status === 'modified') return <span className="text-diff-modified font-bold">~</span>;
    if (status === 'type_changed') return <span className="text-diff-structural font-bold">≠</span>;
    if (moved) return <span className="text-text-faint text-[10px]" title="Reordered array element">↔</span>;
    return <span className="text-text-faint/30">&middot;</span>;
  };

  const renderNode = (node: DiffNode, depth: number = 0) => {
    if (!isVisible(node)) return null;

    const isExpanded = expandedNodes[node.id] !== false; // Default expanded
    const isContainer = node.kind === 'object' || node.kind === 'array';

    const getRowBgClass = () => {
      if (node.status === 'added') return 'bg-diff-added/10';
      if (node.status === 'removed') return 'bg-diff-removed/10';
      if (node.status === 'modified') return 'bg-diff-modified/10';
      if (node.status === 'type_changed') return 'bg-diff-structural/10';
      return '';
    };

    return (
      <div key={node.id} className="flex flex-col border-b border-border/40 font-mono text-xs">
        {/* 3-Column Aligned Row */}
        <div
          onClick={() => isContainer && toggleNode(node.id)}
          className={`grid grid-cols-[1fr_36px_1fr] items-baseline hover:brightness-125 transition-all select-text ${
            isContainer ? 'cursor-pointer' : ''
          }`}
        >
          {/* Left Cell (Env A) */}
          <div
            className={`px-3 py-1 flex items-center gap-1.5 min-w-0 flex-wrap ${
              node.status === 'removed' ? getRowBgClass() : node.status === 'modified' ? getRowBgClass() : ''
            }`}
            style={{ paddingLeft: `${depth * 16 + 12}px` }}
          >
            {isContainer && (
              <ChevronRight
                className={`w-3.5 h-3.5 text-text-faint shrink-0 transition-transform ${
                  isExpanded ? 'rotate-90' : ''
                }`}
              />
            )}
            <span className="text-text-muted font-medium shrink-0">
              {node.key}
              <span className="text-text-faint mr-1">:</span>
            </span>

            {!isContainer && renderValue(node.left, node.status, true)}

            {isContainer && node.match && (
              <IdentityKeyMenu
                nodeId={node.id}
                matchInfo={node.match}
                onSelectOverride={(overrideKey) => onOverrideKey(node.id, overrideKey)}
              />
            )}
          </div>

          {/* Spine Column */}
          <div className="flex items-center justify-center h-full border-x border-border/40 font-bold select-none bg-surface-low">
            {renderSpineSymbol(node.status, node.moved)}
          </div>

          {/* Right Cell (Env B) */}
          <div
            className={`px-3 py-1 flex items-center gap-1.5 min-w-0 flex-wrap ${
              node.status === 'added' ? getRowBgClass() : node.status === 'modified' ? getRowBgClass() : ''
            }`}
            style={{ paddingLeft: `${depth * 16 + 12}px` }}
          >
            {isContainer && (
              <ChevronRight
                className={`w-3.5 h-3.5 text-text-faint shrink-0 transition-transform ${
                  isExpanded ? 'rotate-90' : ''
                }`}
              />
            )}
            <span className="text-text-muted font-medium shrink-0">
              {node.key}
              <span className="text-text-faint mr-1">:</span>
            </span>

            {!isContainer && renderValue(node.right, node.status, false)}
          </div>
        </div>

        {/* Children Rows */}
        {isContainer && isExpanded && (
          <div className="flex flex-col">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto bg-bg select-text">
      {/* Sticky Table Header */}
      <div className="sticky top-0 z-10 grid grid-cols-[1fr_36px_1fr] bg-surface border-b border-border text-[11px] font-semibold tracking-wider uppercase select-none">
        <div className="px-3 py-1.5 text-accent">Environment A (Left)</div>
        <div className="border-x border-border flex items-center justify-center text-text-faint">
          Diff
        </div>
        <div className="px-3 py-1.5 text-accent-purple">Environment B (Right)</div>
      </div>

      {/* Tree Content */}
      <div className="flex-1">
        {diffTree.children.length === 0 && (
          <div className="p-8 text-center text-text-faint font-mono text-xs">
            Empty or primitive response payload
          </div>
        )}
        {diffTree.children.map((child) => renderNode(child, 0))}
      </div>
    </div>
  );
};
