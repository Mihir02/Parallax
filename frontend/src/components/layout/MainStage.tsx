import React from 'react';
import { useComparisonStore } from '../../stores/useComparisonStore';
import { useCollectionStore } from '../../stores/useCollectionStore';
import { RequestEditor } from '../../features/request-editor/RequestEditor';
import { DiffMetaHeader } from '../../features/comparison/DiffMetaHeader';
import { DiffFilterBar } from '../../features/comparison/DiffFilterBar';
import { SemanticDiffTree } from '../../features/comparison/SemanticDiffTree';
import { DashboardView } from '../../features/dashboard/DashboardView';
import { HistoryView } from '../../features/history/HistoryView';
import { MultiWindowView } from '../../features/multi-window/MultiWindowView';
import { Button } from '../ui/Button';
import { DEMO_COLLECTION } from '../../stores/useCollectionStore';

interface MainStageProps {
  onRunComparison: () => void;
}

export const MainStage: React.FC<MainStageProps> = ({ onRunComparison }) => {
  const { activeView, results, running, keyOverrides, setKeyOverride } = useComparisonStore();
  const { collection, getSelectedEndpoint, varValues, setCollection } = useCollectionStore();

  const selectedEndpoint = getSelectedEndpoint();

  const handleDemo = () => {
    const endpoints = [
      { id: 0, name: "List products", method: "GET", path: "/v2/products", query: "?limit=20", headers: [], body: null, folder: "Catalog" },
      { id: 1, name: "Get product", method: "GET", path: "/v2/products/prd_284", query: "", headers: [], body: null, folder: "Catalog" },
      { id: 2, name: "Get order detail", method: "GET", path: "/v2/orders/ord_9War31", query: "", headers: [], body: null, folder: "Orders" },
      { id: 3, name: "Create order", method: "POST", path: "/v2/orders", query: "", headers: [], body: '{"sku":"TSHIRT-M","qty":2}', folder: "Orders" },
      { id: 4, name: "Health check", method: "GET", path: "/healthz", query: "", headers: [], body: null, folder: "" },
    ];
    setCollection(
      {
        id: 'demo_col',
        name: 'Orders API — demo',
        endpoints,
        vars: { baseUrl: 'https://api.staging.acme.dev' },
      },
      true
    );
  };

  if (activeView === 'dashboard') return <DashboardView />;
  if (activeView === 'history') return <HistoryView />;
  if (activeView === 'multi') return <MultiWindowView />;

  // Default Single Request & Diff Stage
  return (
    <main className="flex-1 min-w-0 flex flex-col bg-bg overflow-hidden">
      {!collection ? (
        /* Empty State */
        <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center select-none">
          <div className="font-mono text-4xl text-border font-bold select-none">{'{ } || { }'}</div>
          <div className="max-w-md text-sm text-text-muted leading-relaxed">
            Import a Postman collection, select an endpoint, configure base URLs, and run. Both responses land side-by-side with identity-aware semantic comparison.
          </div>
          <Button variant="primary" size="lg" onClick={handleDemo} className="mt-2">
            Try Demo Collection
          </Button>
        </div>
      ) : running ? (
        /* Running State */
        <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center select-none">
          <div className="font-mono text-sm text-accent animate-pulse">
            &harr; Executing parallel requests against Environment A &amp; Environment B...
          </div>
          <div className="text-xs text-text-faint">
            Comparing JSON response payloads the moment both endpoints return.
          </div>
        </div>
      ) : (
        /* Active Request & Diff Stage */
        <div className="flex-1 flex flex-col min-h-0">
          <RequestEditor endpoint={selectedEndpoint} varValues={varValues} />

          {results && results.diff_tree ? (
            <div className="flex-1 flex flex-col min-h-0">
              <DiffMetaHeader results={results} />
              <DiffFilterBar diffTree={results.diff_tree} />
              <SemanticDiffTree
                diffTree={results.diff_tree}
                onOverrideKey={setKeyOverride}
              />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-xs font-mono text-text-faint select-none">
              Click <span className="text-accent mx-1 font-semibold">Run &amp; Compare</span> in the sidebar to execute dual HTTP requests and generate the semantic diff tree.
            </div>
          )}
        </div>
      )}
    </main>
  );
};
