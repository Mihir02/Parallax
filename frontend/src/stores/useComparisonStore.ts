import { create } from 'zustand';

export type DiffFilter = 'all' | 'added' | 'removed' | 'modified' | 'structural';

interface ComparisonState {
  filter: DiffFilter;
  /** Array-matching strategy per array path, e.g. { "$.items": "sku" }. */
  keyOverrides: Record<string, string>;
  /** Node ids explicitly collapsed by the user; everything else is expanded. */
  collapsedNodes: Record<string, boolean>;
  setFilter: (filter: DiffFilter) => void;
  setKeyOverride: (path: string, overrideKey: string) => void;
  replaceKeyOverrides: (overrides: Record<string, string>) => void;
  toggleNode: (nodeId: string) => void;
  expandNodes: (nodeIds: string[]) => void;
  reset: () => void;
}

export const useComparisonStore = create<ComparisonState>((set) => ({
  filter: 'all',
  keyOverrides: {},
  collapsedNodes: {},

  setFilter: (filter) => set({ filter }),

  setKeyOverride: (path, overrideKey) =>
    set((state) => ({
      keyOverrides: { ...state.keyOverrides, [path]: overrideKey },
    })),

  replaceKeyOverrides: (keyOverrides) => set({ keyOverrides }),

  toggleNode: (nodeId) =>
    set((state) => ({
      collapsedNodes: {
        ...state.collapsedNodes,
        [nodeId]: !state.collapsedNodes[nodeId],
      },
    })),

  expandNodes: (nodeIds) =>
    set((state) => {
      if (nodeIds.length === 0) return state;
      const collapsedNodes = { ...state.collapsedNodes };
      nodeIds.forEach((id) => delete collapsedNodes[id]);
      return { collapsedNodes };
    }),

  reset: () => set({ filter: 'all', keyOverrides: {}, collapsedNodes: {} }),
}));
