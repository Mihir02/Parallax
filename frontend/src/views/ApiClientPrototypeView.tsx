import React from 'react';

interface ApiClientPrototypeViewProps {
  onNavigate?: (screen: string) => void;
}

export const ApiClientPrototypeView: React.FC<ApiClientPrototypeViewProps> = ({ onNavigate }) => {
  return (
    <div className="flex-1 bg-surface overflow-y-auto relative z-0 flex flex-col">
      {/* Ambient top glow */}
      <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none"></div>

      <div className="max-w-6xl mx-auto w-full p-md md:p-xl lg:p-32 flex flex-col gap-xl lg:gap-12 relative z-10">
        {/* Welcome Header */}
        <header className="bg-surface-dim border-b border-outline-variant flex flex-col gap-sm py-md w-full flex-shrink-0 z-10 transition-colors duration-150 ease-in-out">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">Welcome to Parallax</h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-xl">
            Select an API request from the workspace tree, or start a new task below. Connect to environments to manage your variables seamlessly.
          </p>
        </header>

        {/* Bento Grid Actions */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md md:gap-lg">
          {/* Primary Action Card */}
          <button
            onClick={() => onNavigate?.('request_editor')}
            className="group flex flex-col text-left p-lg rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 hover:border-primary transition-all duration-200 h-40 justify-between relative overflow-hidden"
          >
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/10 rounded-full blur-xl group-hover:bg-primary/20 transition-all"></div>
            <div className="text-primary w-10 h-10 rounded-lg bg-primary-container flex items-center justify-center shadow-[0_0_15px_rgba(77,142,255,0.2)]">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>add</span>
            </div>
            <div className="flex flex-col gap-1 z-10">
              <h3 className="font-label-md text-label-md text-primary font-bold">New HTTP Request</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Draft a new endpoint query.</p>
            </div>
          </button>

          {/* Secondary Action Cards */}
          <button
            onClick={() => onNavigate?.('environments')}
            className="group flex flex-col text-left p-lg rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high hover:border-outline transition-all duration-200 h-40 justify-between"
          >
            <div className="text-on-surface w-10 h-10 rounded-lg bg-surface-bright flex items-center justify-center border border-outline-variant">
              <span className="material-symbols-outlined text-tertiary">data_object</span>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-label-md text-label-md text-on-surface font-bold group-hover:text-primary transition-colors">Import Collection</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">OpenAPI, Postman, or cURL.</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate?.('environments')}
            className="group flex flex-col text-left p-lg rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high hover:border-outline transition-all duration-200 h-40 justify-between"
          >
            <div className="text-on-surface w-10 h-10 rounded-lg bg-surface-bright flex items-center justify-center border border-outline-variant">
              <span className="material-symbols-outlined text-secondary">cloud_sync</span>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-label-md text-label-md text-on-surface font-bold group-hover:text-primary transition-colors">Create Environment</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Setup global variables.</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate?.('comparison')}
            className="group flex flex-col text-left p-lg rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high hover:border-outline transition-all duration-200 h-40 justify-between relative overflow-hidden"
          >
            <div className="absolute right-0 top-0 bottom-0 w-1/3 border-l border-outline-variant bg-surface-dim opacity-50 group-hover:opacity-100 transition-opacity"></div>
            <div className="text-on-surface w-10 h-10 rounded-lg bg-surface-bright flex items-center justify-center border border-outline-variant z-10">
              <span className="material-symbols-outlined text-on-surface">compare</span>
            </div>
            <div className="flex flex-col gap-1 z-10">
              <h3 className="font-label-md text-label-md text-on-surface font-bold group-hover:text-primary transition-colors">Quick Compare</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Diff two JSON responses.</p>
            </div>
          </button>
        </section>

        {/* Data Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl">
          {/* Recent Sessions */}
          <section className="lg:col-span-2 flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-xs">
              <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">Recent Sessions</h2>
              <button onClick={() => onNavigate?.('history')} className="font-label-md text-label-md text-primary hover:underline">View All</button>
            </div>
            <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container overflow-hidden">
              <div className="flex items-center gap-md px-md py-xs bg-surface-container-high border-b border-outline-variant text-on-surface-variant font-label-md text-label-md">
                <div className="w-16">Method</div>
                <div className="flex-1">Endpoint</div>
                <div className="w-24 text-right hidden sm:block">Time</div>
              </div>

              <button onClick={() => onNavigate?.('request_editor')} className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant last:border-0 text-left group">
                <div className="w-16 shrink-0">
                  <span className="font-code-sm text-code-sm font-bold text-[#00c896] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">GET</span>
                </div>
                <div className="flex-1 flex flex-col overflow-hidden">
                  <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">/api/v1/payments/charges/ch_1Nx32Z</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant truncate">Payments API &bull; Production</span>
                </div>
                <div className="w-24 text-right hidden sm:block font-body-sm text-body-sm text-on-surface-variant">2 hrs ago</div>
              </button>

              <button onClick={() => onNavigate?.('request_editor')} className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant last:border-0 text-left group">
                <div className="w-16 shrink-0">
                  <span className="font-code-sm text-code-sm font-bold text-[#ff9f1c] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">POST</span>
                </div>
                <div className="flex-1 flex flex-col overflow-hidden">
                  <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">/auth/graphql/introspect</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant truncate">Authentication &bull; Staging</span>
                </div>
                <div className="w-24 text-right hidden sm:block font-body-sm text-body-sm text-on-surface-variant">Yesterday</div>
              </button>

              <button onClick={() => onNavigate?.('request_editor')} className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant last:border-0 text-left group">
                <div className="w-16 shrink-0">
                  <span className="font-code-sm text-code-sm font-bold text-[#ff4d4d] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase tracking-tight">DEL</span>
                </div>
                <div className="flex-1 flex flex-col overflow-hidden">
                  <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">/users/delete/u_891273</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant truncate">User Management &bull; Local dev</span>
                </div>
                <div className="w-24 text-right hidden sm:block font-body-sm text-body-sm text-on-surface-variant">3 days ago</div>
              </button>
            </div>
          </section>

          {/* Pinned Collections */}
          <section className="flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-xs">
              <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest flex items-center gap-xs">
                <span className="material-symbols-outlined text-[16px]">keep</span> Pinned
              </h2>
            </div>
            <div className="flex flex-col gap-sm">
              <button className="flex items-center p-md rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-highest hover:border-outline transition-all text-left gap-md group">
                <div className="w-10 h-10 rounded bg-surface-bright flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-tertiary group-hover:scale-110 transition-transform">folder_special</span>
                </div>
                <div className="flex flex-col overflow-hidden">
                  <span className="font-label-md text-label-md font-bold text-on-surface truncate group-hover:text-primary transition-colors">Stripe Core API</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant truncate">142 Endpoints</span>
                </div>
              </button>

              <button className="flex items-center p-md rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-highest hover:border-outline transition-all text-left gap-md group">
                <div className="w-10 h-10 rounded bg-surface-bright flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-secondary group-hover:scale-110 transition-transform">folder_special</span>
                </div>
                <div className="flex flex-col overflow-hidden">
                  <span className="font-label-md text-label-md font-bold text-on-surface truncate group-hover:text-primary transition-colors">Internal Microservices</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant truncate">24 Endpoints</span>
                </div>
              </button>

              <button className="flex items-center p-md rounded-lg border border-dashed border-outline-variant bg-transparent hover:bg-surface-container-low transition-all text-center justify-center group h-20">
                <span className="font-label-md text-label-md text-on-surface-variant group-hover:text-on-surface flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px]">add</span> Pin a collection
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
