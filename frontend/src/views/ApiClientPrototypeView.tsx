import React, { useEffect, useState } from 'react';
import { HistoryItem } from '../api/client';
import { listComparisons } from '../api/data';
import { useCollectionStore } from '../stores/useCollectionStore';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useEditorStore } from '../stores/useEditorStore';
import { useUiStore } from '../stores/useUiStore';
import { methodClass } from '../features/request-editor/methodColors';
import { formatTimeAgo } from './HistoryView';

interface ApiClientPrototypeViewProps {
  onImport?: () => void;
}

const ActionCard: React.FC<{
  onClick: () => void;
  icon: string;
  iconClass: string;
  title: string;
  subtitle: string;
  primary?: boolean;
}> = ({ onClick, icon, iconClass, title, subtitle, primary }) => (
  <button
    onClick={onClick}
    className={`group flex flex-col text-left p-lg rounded-xl border transition-all duration-200 h-40 justify-between ${
      primary
        ? 'border-primary/30 bg-primary/5 hover:bg-primary/10 hover:border-primary'
        : 'border-outline-variant bg-surface-container hover:bg-surface-container-high hover:border-outline'
    }`}
  >
    <div
      className={`w-10 h-10 rounded-lg flex items-center justify-center ${
        primary
          ? 'bg-primary-container text-on-primary-container'
          : 'bg-surface-bright border border-outline-variant'
      }`}
    >
      <span className={`material-symbols-outlined ${iconClass}`}>{icon}</span>
    </div>
    <div className="flex flex-col gap-1">
      <h3
        className={`font-label-md text-label-md font-bold ${
          primary ? 'text-primary' : 'text-on-surface group-hover:text-primary transition-colors'
        }`}
      >
        {title}
      </h3>
      <p className="font-body-sm text-body-sm text-on-surface-variant">{subtitle}</p>
    </div>
  </button>
);

export const ApiClientPrototypeView: React.FC<ApiClientPrototypeViewProps> = ({ onImport }) => {
  const [recent, setRecent] = useState<HistoryItem[]>([]);
  const { collections, load: loadCollections } = useCollectionStore();
  const { environments, load: loadEnvironments, defaultEnvironmentId } = useEnvironmentStore();
  const openEndpoint = useEditorStore((s) => s.openEndpoint);
  const setActiveScreen = useUiStore((s) => s.setActiveScreen);

  useEffect(() => {
    void loadCollections();
    void loadEnvironments();
    listComparisons()
      .then((items) => setRecent(items.slice(0, 5)))
      .catch(() => setRecent([]));
  }, [loadCollections, loadEnvironments]);

  return (
    <div className="flex-1 bg-surface overflow-y-auto flex flex-col">
      <div className="max-w-6xl mx-auto w-full p-md md:p-xl flex flex-col gap-xl">
        <header className="border-b border-outline-variant flex flex-col gap-sm py-md w-full">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">
            Welcome to Parallax
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-xl">
            Send requests through the Rust engine, compare environments side by side, and diff any
            two JSON documents semantically.
          </p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md md:gap-lg">
          <ActionCard
            primary
            onClick={() => setActiveScreen('request_editor')}
            icon="add"
            iconClass=""
            title="New HTTP Request"
            subtitle="Draft and send an endpoint query."
          />
          <ActionCard
            onClick={() => onImport?.()}
            icon="data_object"
            iconClass="text-tertiary"
            title="Import Collection"
            subtitle="Postman v2.x collection JSON."
          />
          <ActionCard
            onClick={() => setActiveScreen('environments')}
            icon="cloud_sync"
            iconClass="text-secondary"
            title="Create Environment"
            subtitle="Base URLs, variables, or Postman import."
          />
          <ActionCard
            onClick={() => setActiveScreen('multi_window')}
            icon="compare"
            iconClass="text-on-surface"
            title="Compare APIs"
            subtitle="Side-by-side windows with semantic diff."
          />
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl pb-xl">
          <section className="lg:col-span-2 flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-xs">
              <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
                Recent Comparisons
              </h2>
              <button
                onClick={() => setActiveScreen('history')}
                className="font-label-md text-label-md text-primary hover:underline"
              >
                View All
              </button>
            </div>
            <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container overflow-hidden">
              {recent.length === 0 ? (
                <div className="px-md py-lg font-body-sm text-body-sm text-on-surface-variant text-center">
                  Nothing yet — run a comparison and it will show up here.
                </div>
              ) : (
                recent.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveScreen('history')}
                    className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant last:border-0 text-left group"
                  >
                    <div className="w-16 shrink-0">
                      <span
                        className={`font-code-sm text-code-sm font-bold uppercase ${methodClass(
                          item.method
                        )}`}
                      >
                        {item.method || 'JSON'}
                      </span>
                    </div>
                    <div className="flex-1 flex flex-col overflow-hidden">
                      <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">
                        {item.left_label} ↔ {item.right_label}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        {item.comparison_type} &bull; {item.source}
                      </span>
                    </div>
                    <div className="w-24 text-right hidden sm:block font-body-sm text-body-sm text-on-surface-variant">
                      {formatTimeAgo(item.created_at)}
                    </div>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-xs">
              <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
                Collections
              </h2>
              <span className="font-label-md text-label-md text-on-surface-variant">
                {environments.length} env
              </span>
            </div>
            <div className="flex flex-col gap-sm">
              {collections.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    if (c.endpoints[0]) {
                      openEndpoint(c.id, c.endpoints[0], defaultEnvironmentId());
                      setActiveScreen('request_editor');
                    }
                  }}
                  className="flex items-center p-md rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-highest hover:border-outline transition-all text-left gap-md group"
                >
                  <div className="w-10 h-10 rounded bg-surface-bright flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-tertiary">folder_special</span>
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <span className="font-label-md text-label-md font-bold text-on-surface truncate group-hover:text-primary transition-colors">
                      {c.name}
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                      {c.endpoints.length} endpoints
                    </span>
                  </div>
                </button>
              ))}

              <button
                onClick={() => onImport?.()}
                className="flex items-center p-md rounded-lg border border-dashed border-outline-variant hover:bg-surface-container-low transition-all justify-center group h-20"
              >
                <span className="font-label-md text-label-md text-on-surface-variant group-hover:text-on-surface flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px]">add</span> Import a
                  collection
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
