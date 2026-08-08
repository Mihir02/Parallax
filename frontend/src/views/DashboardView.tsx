import React from 'react';

export const DashboardView: React.FC = () => {
  return (
    <main className="flex-1 bg-surface overflow-y-auto relative z-0 flex flex-col p-md md:p-xl lg:p-8 gap-xl">
      {/* Dashboard Top Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-md pb-md border-b border-outline-variant select-none">
        <div>
          <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">Workspace Dashboard</h1>
          <p className="font-body-md text-body-md text-on-surface-variant">Real-time metrics and response divergence analytics across configured environments.</p>
        </div>
        <div className="flex items-center gap-sm">
          <button className="px-md py-sm rounded bg-surface-container-high border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-bright transition-colors flex items-center gap-xs">
            <span className="material-symbols-outlined text-[16px]">filter_alt</span>
            Last 24 Hours
          </button>
          <button className="px-md py-sm rounded bg-primary-container text-on-primary-container font-label-md text-label-md hover:bg-primary transition-colors flex items-center gap-xs">
            <span className="material-symbols-outlined text-[16px]">download</span>
            Export Analytics
          </button>
        </div>
      </header>

      {/* Metrics Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md md:gap-lg select-none">
        <div className="flex flex-col p-lg rounded-xl border border-outline-variant bg-surface-container justify-between h-36">
          <div className="flex justify-between items-center text-on-surface-variant">
            <span className="font-label-md text-label-md uppercase tracking-wider">Divergence Rate</span>
            <span className="material-symbols-outlined text-primary text-[20px]">ssid_chart</span>
          </div>
          <div className="flex items-baseline gap-sm">
            <span className="font-headline-lg text-[32px] font-bold text-on-surface">14.2%</span>
            <span className="font-label-md text-label-md text-emerald-400 font-bold flex items-center">&darr; 2.1%</span>
          </div>
          <span className="font-body-sm text-body-sm text-on-surface-variant">Across 1,240 execution pairs</span>
        </div>

        <div className="flex flex-col p-lg rounded-xl border border-outline-variant bg-surface-container justify-between h-36">
          <div className="flex justify-between items-center text-on-surface-variant">
            <span className="font-label-md text-label-md uppercase tracking-wider">Total Comparisons</span>
            <span className="material-symbols-outlined text-secondary text-[20px]">compare_arrows</span>
          </div>
          <div className="flex items-baseline gap-sm">
            <span className="font-headline-lg text-[32px] font-bold text-on-surface">3,892</span>
            <span className="font-label-md text-label-md text-emerald-400 font-bold flex items-center">&uarr; 18%</span>
          </div>
          <span className="font-body-sm text-body-sm text-on-surface-variant">Active environment pairs</span>
        </div>

        <div className="flex flex-col p-lg rounded-xl border border-outline-variant bg-surface-container justify-between h-36">
          <div className="flex justify-between items-center text-on-surface-variant">
            <span className="font-label-md text-label-md uppercase tracking-wider">Avg Latency Delta</span>
            <span className="material-symbols-outlined text-tertiary text-[20px]">speed</span>
          </div>
          <div className="flex items-baseline gap-sm">
            <span className="font-headline-lg text-[32px] font-bold text-on-surface">18 ms</span>
            <span className="font-label-md text-label-md text-amber-400 font-bold flex items-center">+4 ms</span>
          </div>
          <span className="font-body-sm text-body-sm text-on-surface-variant">Dev vs Production</span>
        </div>

        <div className="flex flex-col p-lg rounded-xl border border-outline-variant bg-surface-container justify-between h-36">
          <div className="flex justify-between items-center text-on-surface-variant">
            <span className="font-label-md text-label-md uppercase tracking-wider">Active Collections</span>
            <span className="material-symbols-outlined text-primary text-[20px]">folder_special</span>
          </div>
          <div className="flex items-baseline gap-sm">
            <span className="font-headline-lg text-[32px] font-bold text-on-surface">12</span>
            <span className="font-label-md text-label-md text-on-surface-variant font-bold">166 endpoints</span>
          </div>
          <span className="font-body-sm text-body-sm text-on-surface-variant">Synced with repository</span>
        </div>
      </section>

      {/* Main Grid: Visual Breakdown & Divergence Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl">
        {/* Divergence Log Table */}
        <section className="lg:col-span-2 flex flex-col gap-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-xs select-none">
            <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">Recent Divergences</h2>
            <button className="font-label-md text-label-md text-primary hover:underline">View History</button>
          </div>

          <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container overflow-hidden">
            <div className="flex items-center gap-md px-md py-xs bg-surface-container-high border-b border-outline-variant text-on-surface-variant font-label-md text-label-md select-none">
              <div className="w-16">Method</div>
              <div className="flex-1">Endpoint</div>
              <div className="w-32">Divergence Type</div>
              <div className="w-24 text-right">Time</div>
            </div>

            <div className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant text-left group">
              <div className="w-16 shrink-0">
                <span className="font-code-sm text-code-sm font-bold text-[#00c896] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase">GET</span>
              </div>
              <div className="flex-1 flex flex-col overflow-hidden">
                <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">/api/v2/users/profile</span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">Dev vs Production</span>
              </div>
              <div className="w-32">
                <span className="font-code-sm text-code-sm text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">Field Removed</span>
              </div>
              <div className="w-24 text-right font-body-sm text-body-sm text-on-surface-variant">10 mins ago</div>
            </div>

            <div className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant text-left group">
              <div className="w-16 shrink-0">
                <span className="font-code-sm text-code-sm font-bold text-[#ff9f1c] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase">POST</span>
              </div>
              <div className="flex-1 flex flex-col overflow-hidden">
                <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">/api/v1/charges/create</span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">Staging vs Production</span>
              </div>
              <div className="w-32">
                <span className="font-code-sm text-code-sm text-rose-400 bg-rose-400/10 px-2 py-0.5 rounded border border-rose-400/20">Type Mismatch</span>
              </div>
              <div className="w-24 text-right font-body-sm text-body-sm text-on-surface-variant">42 mins ago</div>
            </div>

            <div className="flex items-center gap-md px-md py-sm hover:bg-surface-container-highest transition-colors border-b border-outline-variant text-left group">
              <div className="w-16 shrink-0">
                <span className="font-code-sm text-code-sm font-bold text-[#ff4d4d] px-1 py-0.5 rounded-sm inline-block text-center min-w-[32px] uppercase">DEL</span>
              </div>
              <div className="flex-1 flex flex-col overflow-hidden">
                <span className="font-code-md text-code-md text-on-surface truncate group-hover:text-primary transition-colors">/api/v1/sessions/revoke</span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">Dev vs Staging</span>
              </div>
              <div className="w-32">
                <span className="font-code-sm text-code-sm text-purple-400 bg-purple-400/10 px-2 py-0.5 rounded border border-purple-400/20">Status Code</span>
              </div>
              <div className="w-24 text-right font-body-sm text-body-sm text-on-surface-variant">2 hrs ago</div>
            </div>
          </div>
        </section>

        {/* Environment Pair Status */}
        <section className="flex flex-col gap-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-xs select-none">
            <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest flex items-center gap-xs">
              <span className="material-symbols-outlined text-[16px]">sync</span> Environment Status
            </h2>
          </div>

          <div className="flex flex-col gap-sm">
            <div className="p-md rounded-lg border border-outline-variant bg-surface-container flex flex-col gap-xs">
              <div className="flex justify-between items-center">
                <span className="font-label-md text-label-md font-bold text-on-surface">Development &rarr; Production</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">98.4% Match Rate (14 Differences)</span>
            </div>

            <div className="p-md rounded-lg border border-outline-variant bg-surface-container flex flex-col gap-xs">
              <div className="flex justify-between items-center">
                <span className="font-label-md text-label-md font-bold text-on-surface">Staging &rarr; Production</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">99.8% Match Rate (2 Differences)</span>
            </div>

            <div className="p-md rounded-lg border border-outline-variant bg-surface-container flex flex-col gap-xs">
              <div className="flex justify-between items-center">
                <span className="font-label-md text-label-md font-bold text-on-surface">Local Dev &rarr; Staging</span>
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">88.1% Match Rate (64 Differences)</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
