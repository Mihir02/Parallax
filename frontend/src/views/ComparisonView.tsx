import React, { useEffect, useMemo } from 'react';
import { DiffViewer } from '../features/comparison/DiffViewer';
import { JsonCodeEditor } from '../components/common/JsonCodeEditor';
import { SplitPane } from '../components/common/SplitPane';
import { useComparisonStore } from '../stores/useComparisonStore';
import { useQuickCompareStore } from '../stores/useQuickCompareStore';
import { ancestorIdsOf, collectDiffNodes } from '../features/comparison/diffNavigation';
import { AlertTriangle, Columns, FileJson, Layers, Play, RefreshCw } from 'lucide-react';

const SCOPE = 'quick-compare';

/** Quick JSON Compare: two free-form documents through the shared Rust diff. */
export const ComparisonView: React.FC = () => {
  const {
    leftInput,
    rightInput,
    leftLabel,
    rightLabel,
    diffTree,
    loading,
    error,
    viewMode,
    showInputPanel,
    activeDiffIndex,
    setLeftInput,
    setRightInput,
    setLeftLabel,
    setRightLabel,
    setViewMode,
    setShowInputPanel,
    setActiveDiffIndex,
    formatBoth,
    runComparison,
  } = useQuickCompareStore();

  const filter = useComparisonStore((s) => s.filters[SCOPE] ?? 'all');
  const keyOverrides = useComparisonStore((s) => s.keyOverrides);
  const setKeyOverride = useComparisonStore((s) => s.setKeyOverride);
  const expandNodes = useComparisonStore((s) => s.expandNodes);

  const diffNodes = useMemo(() => collectDiffNodes(diffTree, filter), [diffTree, filter]);
  const activeDiffId = diffNodes[activeDiffIndex]?.id;

  // Navigating to a difference inside a collapsed subtree must reveal it.
  useEffect(() => {
    if (activeDiffId) expandNodes(SCOPE, ancestorIdsOf(diffTree, activeDiffId));
  }, [activeDiffId, diffTree, expandNodes]);

  // Filter changes can shrink the list out from under the cursor.
  useEffect(() => {
    if (activeDiffIndex >= diffNodes.length) setActiveDiffIndex(0);
  }, [diffNodes.length, activeDiffIndex, setActiveDiffIndex]);

  // Changing the array strategy re-diffs without a second history entry.
  const handleOverrideKey = (path: string, overrideKey: string) => {
    const next = { ...keyOverrides, [path]: overrideKey };
    setKeyOverride(path, overrideKey);
    void runComparison(next, false);
  };

  const step = (delta: number) => {
    if (diffNodes.length === 0) return;
    setActiveDiffIndex((activeDiffIndex + delta + diffNodes.length) % diffNodes.length);
  };

  const modeButton = (
    id: typeof viewMode,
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

  const editors = (
    <div className="flex flex-1 min-h-0 bg-surface">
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
  );

  const diffArea = (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="h-7 bg-surface-container-low border-b border-outline-variant flex items-center justify-between px-panel-padding text-[11px] font-mono text-on-surface-variant select-none shrink-0">
        <button
          onClick={() => setShowInputPanel(!showInputPanel)}
          className="hover:text-on-surface flex items-center gap-1 font-body-md font-medium"
        >
          {showInputPanel ? '▲ Hide JSON Editors' : '▼ Show JSON Editors'}
        </button>
        <span className="text-on-surface-variant/70 truncate">
          Shared Rust diff engine &bull; {leftLabel} vs {rightLabel}
        </span>
      </div>
      <DiffViewer
        leftLabel={leftLabel}
        rightLabel={rightLabel}
        diffTree={diffTree}
        scopeId={SCOPE}
        onOverrideKey={handleOverrideKey}
        onPrevDiff={() => step(-1)}
        onNextDiff={() => step(1)}
        activeDiffIndex={activeDiffIndex}
        activeDiffId={activeDiffId}
        totalDiffs={diffNodes.length}
        emptyMessage="Paste two JSON documents above and press Compare."
      />
    </div>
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
            onClick={formatBoth}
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
        {viewMode === 'json' && editors}
        {viewMode === 'tree' && diffArea}
        {viewMode === 'split' &&
          (showInputPanel ? (
            <SplitPane
              direction="vertical"
              storageKey="quickCompare.editorsDiff"
              defaultFraction={0.42}
              minFraction={0.15}
              maxFraction={0.85}
              className="flex-1"
            >
              {editors}
              {diffArea}
            </SplitPane>
          ) : (
            diffArea
          ))}
      </div>
    </main>
  );
};
