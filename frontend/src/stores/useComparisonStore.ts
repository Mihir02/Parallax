import { create } from 'zustand';

export type DiffFilter = 'all' | 'added' | 'removed' | 'modified' | 'structural';

/**
 * UI state for diff panels. Several DiffViewers can be on screen at once
 * (Quick Compare plus one per multi-window pair), so filter and collapse state
 * are namespaced by a `scopeId` — node ids like `$.items` repeat across panels.
 *
 * Collapse state is tri-state: an entry records an explicit user choice
 * (true = collapsed, false = expanded); no entry means "use the default",
 * which lets large trees auto-collapse unchanged branches.
 */
interface ComparisonState {
  filters: Record<string, DiffFilter>;
  /** Keyed `${scopeId}:${nodeId}`; value is the user's explicit choice. */
  collapsedNodes: Record<string, boolean>;
  /** Array-matching strategy per array path — Quick JSON Compare's overrides. */
  keyOverrides: Record<string, string>;
  filterFor: (scopeId: string) => DiffFilter;
  setFilter: (scopeId: string, filter: DiffFilter) => void;
  setNodeCollapsed: (scopeId: string, nodeId: string, collapsed: boolean) => void;
  expandNodes: (scopeId: string, nodeIds: string[]) => void;
  setKeyOverride: (path: string, overrideKey: string) => void;
  replaceKeyOverrides: (overrides: Record<string, string>) => void;
  reset: () => void;
}

const scoped = (scopeId: string, nodeId: string) => `${scopeId}:${nodeId}`;

export const useComparisonStore = create<ComparisonState>((set, get) => ({
  filters: {},
  collapsedNodes: {},
  keyOverrides: {},

  filterFor: (scopeId) => get().filters[scopeId] ?? 'all',

  setFilter: (scopeId, filter) =>
    set((s) => ({ filters: { ...s.filters, [scopeId]: filter } })),

  setNodeCollapsed: (scopeId, nodeId, collapsed) =>
    set((s) => ({
      collapsedNodes: { ...s.collapsedNodes, [scoped(scopeId, nodeId)]: collapsed },
    })),

  // Explicit expansion (not deletion): navigation must be able to reveal
  // branches that the large-tree default would otherwise keep collapsed.
  expandNodes: (scopeId, nodeIds) =>
    set((s) => {
      if (nodeIds.length === 0) return s;
      const collapsedNodes = { ...s.collapsedNodes };
      nodeIds.forEach((id) => {
        collapsedNodes[scoped(scopeId, id)] = false;
      });
      return { collapsedNodes };
    }),

  setKeyOverride: (path, overrideKey) =>
    set((s) => ({ keyOverrides: { ...s.keyOverrides, [path]: overrideKey } })),

  replaceKeyOverrides: (keyOverrides) => set({ keyOverrides }),

  reset: () => set({ filters: {}, collapsedNodes: {}, keyOverrides: {} }),
}));
