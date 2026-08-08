import { create } from 'zustand';
import { ProxyExecuteResponse } from '../types/request';

export type DiffFilter = 'all' | 'added' | 'removed' | 'modified' | 'structural';

interface ComparisonState {
  results: ProxyExecuteResponse | null;
  running: boolean;
  filter: DiffFilter;
  keyOverrides: Record<string, string>;
  expandedNodes: Record<string, boolean>;
  activeView: 'single' | 'dashboard' | 'multi' | 'history';
  setResults: (results: ProxyExecuteResponse | null) => void;
  setRunning: (running: boolean) => void;
  setFilter: (filter: DiffFilter) => void;
  setKeyOverride: (path: string, overrideKey: string) => void;
  toggleNode: (nodeId: string) => void;
  setNodeExpanded: (nodeId: string, expanded: boolean) => void;
  setActiveView: (view: 'single' | 'dashboard' | 'multi' | 'history') => void;
  reset: () => void;
}

export const useComparisonStore = create<ComparisonState>((set) => ({
  results: null,
  running: false,
  filter: 'all',
  keyOverrides: {},
  expandedNodes: {},
  activeView: 'single',

  setResults: (results) => set({ results }),
  setRunning: (running) => set({ running }),
  setFilter: (filter) => set({ filter }),

  setKeyOverride: (path, overrideKey) =>
    set((state) => ({
      keyOverrides: { ...state.keyOverrides, [path]: overrideKey },
    })),

  toggleNode: (nodeId) =>
    set((state) => ({
      expandedNodes: {
        ...state.expandedNodes,
        [nodeId]: !state.expandedNodes[nodeId],
      },
    })),

  setNodeExpanded: (nodeId, expanded) =>
    set((state) => ({
      expandedNodes: { ...state.expandedNodes, [nodeId]: expanded },
    })),

  setActiveView: (activeView) => set({ activeView }),

  reset: () =>
    set({
      results: null,
      running: false,
      filter: 'all',
      expandedNodes: {},
    }),
}));
