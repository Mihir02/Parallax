import { DiffNode } from '../../types/diff';
import { DiffFilter } from '../../stores/useComparisonStore';

/** True when a node itself represents a change (not merely contains one). */
export function isChanged(node: DiffNode): boolean {
  return node.status !== 'unchanged';
}

/** Does this node, or anything under it, match the active filter? */
export function matchesFilter(node: DiffNode, filter: DiffFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'added':
      return node.agg.added > 0 || node.status === 'added';
    case 'removed':
      return node.agg.removed > 0 || node.status === 'removed';
    case 'modified':
      return node.agg.modified > 0 || node.status === 'modified';
    case 'structural':
      return node.agg.structural > 0 || node.status === 'type_changed';
    default:
      return true;
  }
}

/**
 * Flatten the tree into the ordered list of navigable differences, skipping
 * container nodes that are only "modified" because a descendant changed —
 * stepping through those would stop on every ancestor before the real change.
 */
export function collectDiffNodes(
  tree: DiffNode | null,
  filter: DiffFilter = 'all'
): DiffNode[] {
  if (!tree) return [];
  const out: DiffNode[] = [];

  const walk = (node: DiffNode) => {
    const isContainer = node.kind === 'object' || node.kind === 'array';
    const isLeafChange = isChanged(node) && (!isContainer || node.children.length === 0);
    const isWholeContainerChange =
      isContainer && (node.status === 'added' || node.status === 'removed');

    if ((isLeafChange || isWholeContainerChange) && matchesFilter(node, filter)) {
      out.push(node);
      // An added/removed subtree is one difference, not one per descendant.
      if (isWholeContainerChange) return;
    }
    node.children.forEach(walk);
  };

  tree.children.forEach(walk);
  return out;
}

/** Ancestor node ids of `targetId`, so navigation can auto-expand the path. */
export function ancestorIdsOf(tree: DiffNode | null, targetId: string): string[] {
  if (!tree) return [];
  const path: string[] = [];

  const walk = (node: DiffNode, trail: string[]): boolean => {
    if (node.id === targetId) {
      path.push(...trail);
      return true;
    }
    return node.children.some((child) => walk(child, [...trail, node.id]));
  };

  tree.children.forEach((child) => walk(child, []));
  return path;
}
