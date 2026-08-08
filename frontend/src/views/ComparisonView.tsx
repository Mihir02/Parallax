import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { compareDiff, createHistoryItem } from '../api/client';
import { DiffNode } from '../types/diff';
import { DiffViewer } from '../features/comparison/DiffViewer';
import { JsonCodeEditor } from '../components/common/JsonCodeEditor';
import { useComparisonStore } from '../stores/useComparisonStore';
import { RefreshCw, Play, FileJson, Columns, Layers } from 'lucide-react';

const INITIAL_LEFT = JSON.stringify(
  {
    id: 'usr_1001',
    name: 'Alex Chen',
    role: 'admin',
    profile: {
      email: 'alex@example.com',
      avatar: 'https://dev.cdn.com/u/1001.jpg',
      settings: {
        theme: 'dark',
        notifications: true,
      },
    },
    roles: ['developer', 'reviewer'],
    projects: [
      { id: 'proj-2', name: 'Payment Gateway', active: true, stars: 45 },
      { id: 'proj-1', name: 'Auth Microservice', active: true, stars: 120 },
    ],
  },
  null,
  2
);

const INITIAL_RIGHT = JSON.stringify(
  {
    id: 'usr_1001',
    name: 'Alex Chen',
    role: 'superadmin',
    profile: {
      email: 'alex@example.com',
      avatar: 'https://prod.cdn.com/u/1001.jpg',
      phone: '+1-555-0199',
      settings: {
        theme: 'dark',
        notifications: false,
      },
    },
    roles: ['developer', 'lead_reviewer', 'deployer'],
    projects: [
      { id: 'proj-1', name: 'Auth Microservice', active: true, stars: 150 },
      { id: 'proj-2', name: 'Payment Gateway', active: false, stars: 45 },
      { id: 'proj-3', name: 'Analytics Pipeline', active: true, stars: 88 },
    ],
  },
  null,
  2
);

export const ComparisonView: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'split' | 'tree' | 'json'>('split');
  const [showInputPanel, setShowInputPanel] = useState<boolean>(true);

  // Independent Inputs & Custom Labels State
  const [leftInput, setLeftInput] = useState<string>(INITIAL_LEFT);
  const [rightInput, setRightInput] = useState<string>(INITIAL_RIGHT);
  const [leftLabel, setLeftLabel] = useState<string>('Left Input');
  const [rightLabel, setRightLabel] = useState<string>('Right Input');

  const [diffTree, setDiffTree] = useState<DiffNode | null>(null);
  const [activeDiffIndex, setActiveDiffIndex] = useState<number>(0);
  const { keyOverrides, setKeyOverride } = useComparisonStore();

  // Recursively extract all non-unchanged diff nodes for difference navigation
  const diffNodesList = useMemo(() => {
    if (!diffTree) return [];
    const list: DiffNode[] = [];
    const collect = (node: DiffNode) => {
      if (node.status !== 'unchanged') {
        list.push(node);
      }
      if (node.children) {
        node.children.forEach(collect);
      }
    };
    if (diffTree.children) {
      diffTree.children.forEach(collect);
    }
    return list;
  }, [diffTree]);

  const runComparison = useCallback(
    async (overrideMap?: Record<string, string>) => {
      let leftVal: any;
      let rightVal: any;

      try {
        leftVal = JSON.parse(leftInput);
      } catch (e) {
        return; // Handled inline by JsonCodeEditor
      }

      try {
        rightVal = JSON.parse(rightInput);
      } catch (e) {
        return; // Handled inline by JsonCodeEditor
      }

      setLoading(true);
      const activeOverrides = overrideMap || keyOverrides;
      const res = await compareDiff({
        left: leftVal,
        right: rightVal,
        overrides: activeOverrides,
      });

      if (res && res.diff_tree) {
        setDiffTree(res.diff_tree);
        setActiveDiffIndex(0);

        // Save to History (source: "User Input", comparison_type: "JSON Compare")
        const agg = res.diff_tree.agg || { added: 0, removed: 0, modified: 0, structural: 0 };
        createHistoryItem({
          comparison_type: 'JSON Compare',
          source: 'User Input',
          left_label: leftLabel,
          right_label: rightLabel,
          left_json: leftInput,
          right_json: rightInput,
          array_strategy: activeOverrides['$'] || 'Auto',
          added_count: agg.added,
          removed_count: agg.removed,
          modified_count: agg.modified,
          structural_count: agg.structural,
        });
      }
      setLoading(false);
    },
    [leftInput, rightInput, leftLabel, rightLabel, keyOverrides]
  );

  useEffect(() => {
    runComparison();
  }, []);

  const handleFormatJson = () => {
    try {
      if (leftInput.trim()) setLeftInput(JSON.stringify(JSON.parse(leftInput), null, 2));
      if (rightInput.trim()) setRightInput(JSON.stringify(JSON.parse(rightInput), null, 2));
    } catch (e) {
      // Ignored if invalid
    }
  };

  const handleOverrideKey = (path: string, overrideKey: string) => {
    const newOverrides = { ...keyOverrides, [path]: overrideKey };
    setKeyOverride(path, overrideKey);
    runComparison(newOverrides);
  };

  const handlePrevDiff = () => {
    if (diffNodesList.length === 0) return;
    setActiveDiffIndex((prev) => (prev > 0 ? prev - 1 : diffNodesList.length - 1));
  };

  const handleNextDiff = () => {
    if (diffNodesList.length === 0) return;
    setActiveDiffIndex((prev) => (prev < diffNodesList.length - 1 ? prev + 1 : 0));
  };

  return (
    <main className="flex-1 flex flex-col bg-surface min-w-0 h-full overflow-hidden text-on-surface">
      {/* Top Bar Header */}
      <div className="bg-surface-dim border-b border-outline-variant flex items-center justify-between px-panel-padding h-12 w-full shrink-0 select-none">
        <div className="flex items-center gap-md">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary font-bold text-[20px]">
              compare_arrows
            </span>
            <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
              Quick JSON Compare
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-sm">
          <button
            onClick={handleFormatJson}
            title="Format both JSON payloads"
            className="px-2.5 py-1.5 bg-surface-container border border-outline-variant rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-primary" />
            <span>Format</span>
          </button>

          {/* View Mode Switches */}
          <div className="flex items-center bg-surface-container rounded border border-outline-variant p-0.5">
            <button
              onClick={() => setViewMode('split')}
              className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 transition-colors ${
                viewMode === 'split'
                  ? 'bg-secondary-container text-on-secondary-container font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
            <button
              onClick={() => setViewMode('tree')}
              className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 transition-colors ${
                viewMode === 'tree'
                  ? 'bg-secondary-container text-on-secondary-container font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Diff Tree</span>
            </button>
            <button
              onClick={() => setViewMode('json')}
              className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 transition-colors ${
                viewMode === 'json'
                  ? 'bg-secondary-container text-on-secondary-container font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>JSON Editors</span>
            </button>
          </div>

          <button
            onClick={() => runComparison()}
            disabled={loading}
            className="px-4 py-1.5 bg-primary text-on-primary font-bold rounded hover:brightness-110 active:scale-95 transition-all font-label-md text-label-md flex items-center gap-1.5 shadow-[0_0_12px_rgba(77,142,255,0.4)] disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            <span>{loading ? 'Diffing...' : 'Compare'}</span>
          </button>
        </div>
      </div>

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Developer-Grade JSON Editors (Left & Right) */}
        {(viewMode === 'json' || (viewMode === 'split' && showInputPanel)) && (
          <div
            className={`flex border-b border-outline-variant bg-surface ${
              viewMode === 'split' ? 'h-64 shrink-0' : 'flex-1'
            }`}
          >
            <JsonCodeEditor
              label={leftLabel}
              value={leftInput}
              onChange={setLeftInput}
              onSaveLabel={setLeftLabel}
              badgeColor="bg-error"
            />
            <JsonCodeEditor
              label={rightLabel}
              value={rightInput}
              onChange={setRightInput}
              onSaveLabel={setRightLabel}
              badgeColor="bg-primary"
            />
          </div>
        )}

        {/* Toggle Panel in Split Mode */}
        {viewMode === 'split' && (
          <div className="h-7 bg-surface-container-low border-b border-outline-variant flex items-center justify-between px-panel-padding text-[11px] font-mono text-text-muted select-none shrink-0">
            <button
              onClick={() => setShowInputPanel(!showInputPanel)}
              className="hover:text-on-surface flex items-center gap-1 font-sans font-medium"
            >
              <span>{showInputPanel ? '▲ Hide JSON Editors' : '▼ Show JSON Editors'}</span>
            </button>
            <span className="text-text-faint">
              Shared Rust Diff Engine &bull; {leftLabel} vs {rightLabel}
            </span>
          </div>
        )}

        {/* Reusable Diff Viewer */}
        {(viewMode === 'tree' || viewMode === 'split') && (
          <DiffViewer
            leftLabel={leftLabel}
            rightLabel={rightLabel}
            diffTree={diffTree}
            onOverrideKey={handleOverrideKey}
            onPrevDiff={handlePrevDiff}
            onNextDiff={handleNextDiff}
            activeDiffIndex={activeDiffIndex}
            totalDiffs={diffNodesList.length}
          />
        )}
      </div>
    </main>
  );
};
