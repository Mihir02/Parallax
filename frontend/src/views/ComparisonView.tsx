import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { compareDiff, describeError } from '../api/client';
import { DiffNode } from '../types/diff';
import { DiffViewer } from '../features/comparison/DiffViewer';
import { JsonCodeEditor, findJsonError } from '../components/common/JsonCodeEditor';
import { useComparisonStore } from '../stores/useComparisonStore';
import { ancestorIdsOf, collectDiffNodes } from '../features/comparison/diffNavigation';
import { AlertTriangle, Columns, FileJson, Layers, Play, RefreshCw } from 'lucide-react';

export interface QuickCompareRestoreState {
  leftJson: string;
  rightJson: string;
  leftLabel: string;
  rightLabel: string;
  overrides: Record<string, string>;
}

interface ComparisonViewProps {
  restore?: QuickCompareRestoreState | null;
  onRestoreConsumed?: () => void;
}

type ViewMode = 'split' | 'tree' | 'json';

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  restore,
  onRestoreConsumed,
}) => {
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [showInputPanel, setShowInputPanel] = useState(true);

  // Two free-form inputs with user-editable labels. No presets, no demo payloads.
  const [leftInput, setLeftInput] = useState('');
  const [rightInput, setRightInput] = useState('');
  const [leftLabel, setLeftLabel] = useState('Left Input');
  const [rightLabel, setRightLabel] = useState('Right Input');

  const [diffTree, setDiffTree] = useState<DiffNode | null>(null);
  const [activeDiffIndex, setActiveDiffIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const { filter, keyOverrides, setKeyOverride, replaceKeyOverrides, expandNodes } =
    useComparisonStore();

  const diffNodes = useMemo(
    () => collectDiffNodes(diffTree, filter),
    [diffTree, filter]
  );
  const activeDiffId = diffNodes[activeDiffIndex]?.id;

  // Navigating to a difference inside a collapsed subtree must reveal it.
  useEffect(() => {
    if (activeDiffId) expandNodes(ancestorIdsOf(diffTree, activeDiffId));
  }, [activeDiffId, diffTree, expandNodes]);

  // Filter changes can shrink the list out from under the cursor.
  useEffect(() => {
    setActiveDiffIndex((i) => (i >= diffNodes.length ? 0 : i));
  }, [diffNodes.length]);

  const runComparison = useCallback(
    async (overrideMap: Record<string, string>, persist: boolean) => {
      const leftError = findJsonError(leftInput);
      const rightError = findJsonError(rightInput);

      if (!leftInput.trim() || !rightInput.trim()) {
        setError('Paste a JSON document into both inputs, then press Compare.');
        return;
      }
      if (leftError || rightError) {
        // The per-editor banner already points at the line and column.
        setError('Fix the JSON syntax errors above before comparing.');
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await compareDiff({
          left: JSON.parse(leftInput),
          right: JSON.parse(rightInput),
          overrides: overrideMap,
          left_label: leftLabel,
          right_label: rightLabel,
          left_raw: leftInput,
          right_raw: rightInput,
          save_to_history: persist,
        });
        setDiffTree(res.diff_tree);
        setActiveDiffIndex(0);
      } catch (err) {
        setError(describeError(err, 'Could not reach the Parallax backend on port 8787.'));
      } finally {
        setLoading(false);
      }
    },
    [leftInput, rightInput, leftLabel, rightLabel]
  );

  // Restore a saved Quick JSON comparison from History. The diff cannot be
  // computed in this pass because the inputs are still being committed, so the
  // work is deferred to the effect below via a local flag — the `restore` prop
  // itself is cleared immediately and cannot carry that signal.
  const [pendingRestoreDiff, setPendingRestoreDiff] = useState(false);

  // Held in a ref so a new callback identity from the parent cannot re-trigger
  // the restore.
  const onRestoreConsumedRef = useRef(onRestoreConsumed);
  onRestoreConsumedRef.current = onRestoreConsumed;

  useEffect(() => {
    if (!restore) return;
    setLeftInput(restore.leftJson);
    setRightInput(restore.rightJson);
    setLeftLabel(restore.leftLabel);
    setRightLabel(restore.rightLabel);
    replaceKeyOverrides(restore.overrides);
    setDiffTree(null);
    setError(null);
    setPendingRestoreDiff(true);
    onRestoreConsumedRef.current?.();
  }, [restore, replaceKeyOverrides]);

  useEffect(() => {
    if (!pendingRestoreDiff || !leftInput.trim() || !rightInput.trim()) return;
    setPendingRestoreDiff(false);
    // Restoring re-diffs an existing run; it must not add a history entry.
    void runComparison(keyOverrides, false);
  }, [pendingRestoreDiff, leftInput, rightInput, keyOverrides, runComparison]);

  const handleFormat = () => {
    try {
      if (leftInput.trim()) setLeftInput(JSON.stringify(JSON.parse(leftInput), null, 2));
    } catch {
      /* the editor banner already reports the parse error */
    }
    try {
      if (rightInput.trim()) setRightInput(JSON.stringify(JSON.parse(rightInput), null, 2));
    } catch {
      /* ditto */
    }
  };

  // Changing the array strategy re-diffs the same documents; it should not add
  // another history entry for what is one comparison.
  const handleOverrideKey = (path: string, overrideKey: string) => {
    const next = { ...keyOverrides, [path]: overrideKey };
    setKeyOverride(path, overrideKey);
    void runComparison(next, false);
  };

  const step = (delta: number) => {
    if (diffNodes.length === 0) return;
    setActiveDiffIndex((i) => (i + delta + diffNodes.length) % diffNodes.length);
  };

  const modeButton = (
    id: ViewMode,
    label: string,
    Icon: React.ComponentType<{ className?: string }>
  ) => (
    <button
      onClick={() => setViewMode(id)}
      className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 transition-colors ${
        viewMode === id
          ? 'bg-secondary-container text-on-secondary-container font-semibold'
          : 'text-on-surface-variant hover:text-on-surface'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );

  return (
    <main className="flex-1 flex flex-col bg-surface min-w-0 h-full overflow-hidden text-on-surface">
      <div className="bg-surface-dim border-b border-outline-variant flex items-center justify-between px-panel-padding h-12 w-full shrink-0 select-none gap-md">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary font-bold text-[20px]">
            compare_arrows
          </span>
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Quick JSON Compare
          </h1>
        </div>

        <div className="flex items-center gap-sm">
          <button
            onClick={handleFormat}
            title="Format both JSON documents"
            className="px-2.5 py-1.5 bg-surface-container border border-outline-variant rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-primary" />
            <span>Format</span>
          </button>

          <div className="flex items-center bg-surface-container rounded border border-outline-variant p-0.5">
            {modeButton('split', 'Split', Columns)}
            {modeButton('tree', 'Diff Tree', Layers)}
            {modeButton('json', 'JSON Editors', FileJson)}
          </div>

          <button
            onClick={() => void runComparison(keyOverrides, true)}
            disabled={loading}
            className="px-4 py-1.5 bg-primary text-on-primary font-bold rounded hover:brightness-110 active:scale-95 transition-all font-label-md text-label-md flex items-center gap-1.5 disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            <span>{loading ? 'Diffing…' : 'Compare'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-panel-padding py-2 border-b border-outline-variant bg-error-container/20 text-error flex items-center gap-2 text-xs shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span className="select-text">{error}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden relative min-h-0">
        {(viewMode === 'json' || (viewMode === 'split' && showInputPanel)) && (
          <div
            className={`flex border-b border-outline-variant bg-surface min-h-0 ${
              viewMode === 'split' ? 'h-72 shrink-0' : 'flex-1'
            }`}
          >
            <JsonCodeEditor
              label={leftLabel}
              value={leftInput}
              onChange={setLeftInput}
              onSaveLabel={setLeftLabel}
              badgeColor="bg-error"
              placeholder="Paste the first JSON document here…"
            />
            <JsonCodeEditor
              label={rightLabel}
              value={rightInput}
              onChange={setRightInput}
              onSaveLabel={setRightLabel}
              badgeColor="bg-primary"
              placeholder="Paste the second JSON document here…"
            />
          </div>
        )}

        {viewMode === 'split' && (
          <div className="h-7 bg-surface-container-low border-b border-outline-variant flex items-center justify-between px-panel-padding text-[11px] font-mono text-on-surface-variant select-none shrink-0">
            <button
              onClick={() => setShowInputPanel((v) => !v)}
              className="hover:text-on-surface flex items-center gap-1 font-body-md font-medium"
            >
              {showInputPanel ? '▲ Hide JSON Editors' : '▼ Show JSON Editors'}
            </button>
            <span className="text-on-surface-variant/70 truncate">
              Shared Rust diff engine &bull; {leftLabel} vs {rightLabel}
            </span>
          </div>
        )}

        {(viewMode === 'tree' || viewMode === 'split') && (
          <DiffViewer
            leftLabel={leftLabel}
            rightLabel={rightLabel}
            diffTree={diffTree}
            onOverrideKey={handleOverrideKey}
            onPrevDiff={() => step(-1)}
            onNextDiff={() => step(1)}
            activeDiffIndex={activeDiffIndex}
            activeDiffId={activeDiffId}
            totalDiffs={diffNodes.length}
            emptyMessage="Paste two JSON documents above and press Compare."
          />
        )}
      </div>
    </main>
  );
};
