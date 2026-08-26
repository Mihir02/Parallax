import { create } from 'zustand';
import { DiffNode } from '../types/diff';
import { HistoryItem, compareDiff, describeError } from '../api/client';
import { findJsonError } from '../components/common/JsonCodeEditor';
import { useComparisonStore } from './useComparisonStore';
import { insertComparisonCloud, isCloudMode, strategyLabel } from '../api/data';

export type QuickCompareViewMode = 'split' | 'tree' | 'json';

interface QuickCompareState {
  leftInput: string;
  rightInput: string;
  leftLabel: string;
  rightLabel: string;
  diffTree: DiffNode | null;
  loading: boolean;
  error: string | null;
  viewMode: QuickCompareViewMode;
  showInputPanel: boolean;
  activeDiffIndex: number;
  setLeftInput: (v: string) => void;
  setRightInput: (v: string) => void;
  setLeftLabel: (v: string) => void;
  setRightLabel: (v: string) => void;
  setViewMode: (v: QuickCompareViewMode) => void;
  setShowInputPanel: (v: boolean) => void;
  setActiveDiffIndex: (i: number) => void;
  formatBoth: () => void;
  runComparison: (overrides: Record<string, string>, persist: boolean) => Promise<void>;
  restoreFromHistory: (item: HistoryItem) => void;
}

export const useQuickCompareStore = create<QuickCompareState>((set, get) => ({
  leftInput: '',
  rightInput: '',
  leftLabel: 'Left Input',
  rightLabel: 'Right Input',
  diffTree: null,
  loading: false,
  error: null,
  viewMode: 'split',
  showInputPanel: true,
  activeDiffIndex: 0,

  setLeftInput: (leftInput) => set({ leftInput }),
  setRightInput: (rightInput) => set({ rightInput }),
  setLeftLabel: (leftLabel) => set({ leftLabel }),
  setRightLabel: (rightLabel) => set({ rightLabel }),
  setViewMode: (viewMode) => set({ viewMode }),
  setShowInputPanel: (showInputPanel) => set({ showInputPanel }),
  setActiveDiffIndex: (activeDiffIndex) => set({ activeDiffIndex }),

  formatBoth: () => {
    const { leftInput, rightInput } = get();
    try {
      if (leftInput.trim()) set({ leftInput: JSON.stringify(JSON.parse(leftInput), null, 2) });
    } catch {
      /* the editor banner already reports the parse error */
    }
    try {
      if (rightInput.trim()) set({ rightInput: JSON.stringify(JSON.parse(rightInput), null, 2) });
    } catch {
      /* ditto */
    }
  },

  runComparison: async (overrides, persist) => {
    const { leftInput, rightInput, leftLabel, rightLabel } = get();

    if (!leftInput.trim() || !rightInput.trim()) {
      set({ error: 'Paste a JSON document into both inputs, then press Compare.' });
      return;
    }
    if (findJsonError(leftInput) || findJsonError(rightInput)) {
      set({ error: 'Fix the JSON syntax errors above before comparing.' });
      return;
    }

    set({ loading: true, error: null });
    try {
      const cloud = isCloudMode();
      const res = await compareDiff({
        left: JSON.parse(leftInput),
        right: JSON.parse(rightInput),
        overrides,
        left_label: leftLabel,
        right_label: rightLabel,
        left_raw: leftInput,
        right_raw: rightInput,
        save_to_history: persist && !cloud,
      });
      if (persist && cloud) {
        const agg = res.diff_tree.agg;
        void insertComparisonCloud({
          comparison_type: 'JSON Compare',
          source: 'User Input',
          endpoint_name: '',
          method: '',
          path: '',
          left_label: leftLabel,
          right_label: rightLabel,
          env_a_name: '',
          env_b_name: '',
          status_a: 0,
          status_b: 0,
          time_a_ms: 0,
          time_b_ms: 0,
          added_count: agg.added,
          removed_count: agg.removed,
          modified_count: agg.modified,
          structural_count: agg.structural,
          left_json: leftInput,
          right_json: rightInput,
          array_strategy: strategyLabel(overrides),
          overrides_json: JSON.stringify(overrides),
          left_request_json: '',
          right_request_json: '',
        }).catch((err) => console.error('Could not write comparison history:', err));
      }
      set({ diffTree: res.diff_tree, activeDiffIndex: 0 });
    } catch (err) {
      set({ error: describeError(err, 'Could not reach the Parallax backend on port 8787.') });
    } finally {
      set({ loading: false });
    }
  },

  restoreFromHistory: (item) => {
    let overrides: Record<string, string> = {};
    try {
      overrides = JSON.parse(item.overrides_json || '{}') ?? {};
    } catch {
      overrides = {};
    }

    set({
      leftInput: item.left_json,
      rightInput: item.right_json,
      leftLabel: item.left_label,
      rightLabel: item.right_label,
      diffTree: null,
      error: null,
      activeDiffIndex: 0,
    });
    useComparisonStore.getState().replaceKeyOverrides(overrides);
    // Restoring re-diffs an existing run; it must not add a history entry.
    void get().runComparison(overrides, false);
  },
}));
