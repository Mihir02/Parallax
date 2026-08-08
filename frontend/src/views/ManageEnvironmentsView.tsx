import React from 'react';

export const ManageEnvironmentsView: React.FC = () => {
  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden">
      {/* Top Header bar */}
      <div className="h-12 border-b border-outline-variant flex items-center justify-between px-md shrink-0 bg-surface select-none">
        <div className="flex items-center gap-sm">
          <span className="font-headline-md text-headline-md font-bold text-on-surface">Manage Environments</span>
          <div className="h-4 w-px bg-outline-variant mx-xs"></div>
          <span className="font-label-md text-label-md text-on-surface-variant">3 environments configured</span>
        </div>
        <div className="flex items-center gap-sm">
          <button className="px-md py-[4px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors flex items-center gap-xs">
            <span className="material-symbols-outlined text-[16px]">add</span>
            New Environment
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Environment List Sidebar */}
        <div className="w-64 border-r border-outline-variant bg-surface-container-low flex flex-col py-sm gap-xs select-none">
          <div className="px-md py-xs font-label-md text-label-md text-on-surface-variant font-bold uppercase tracking-wider">Environments</div>
          <button className="flex items-center justify-between px-md py-sm bg-surface-container-highest text-primary border-l-2 border-primary text-left font-label-md text-label-md">
            <span className="font-bold truncate">Production</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          </button>
          <button className="flex items-center justify-between px-md py-sm hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface text-left font-label-md text-label-md">
            <span className="truncate">Staging</span>
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
          </button>
          <button className="flex items-center justify-between px-md py-sm hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface text-left font-label-md text-label-md">
            <span className="truncate">Development (Local)</span>
            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
          </button>
        </div>

        {/* Environment Variables Editor Table */}
        <div className="flex-1 flex flex-col bg-surface overflow-y-auto p-md gap-md">
          <div className="flex justify-between items-center pb-xs border-b border-outline-variant">
            <div>
              <h2 className="font-headline-md text-headline-md font-bold text-on-surface">Production Variables</h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Global variables applied when Production environment is selected.</p>
            </div>
            <button className="px-md py-sm rounded bg-surface-variant border border-outline-variant text-on-surface hover:bg-surface-bright font-label-md text-label-md transition-colors">
              Save Variables
            </button>
          </div>

          <div className="flex flex-col font-code-sm text-code-sm border border-outline-variant rounded bg-surface-dim overflow-hidden">
            <div className="flex items-center border-b border-outline-variant text-on-surface-variant bg-surface-container-low px-sm py-[6px] font-label-md text-label-md uppercase tracking-wider text-[10px]">
              <div className="w-8 flex justify-center"></div>
              <div className="flex-1 border-r border-outline-variant px-sm">Variable Key</div>
              <div className="flex-1 border-r border-outline-variant px-sm">Initial Value</div>
              <div className="flex-1 border-r border-outline-variant px-sm">Current Value</div>
              <div className="w-24 px-sm">Secret</div>
            </div>

            {/* Variable Row 1 */}
            <div className="flex items-center border-b border-outline-variant hover:bg-surface-variant group">
              <div className="w-8 flex justify-center text-on-surface-variant">
                <input defaultChecked className="rounded border-outline-variant bg-surface-dim text-primary focus:ring-primary focus:ring-offset-0 w-3 h-3 cursor-pointer" type="checkbox" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" defaultValue="baseUrl" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" defaultValue="https://api.parallax.dev/v1" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" defaultValue="https://api.parallax.dev/v1" />
              </div>
              <div className="w-24 px-sm text-center">
                <span className="text-on-surface-variant text-[11px]">No</span>
              </div>
            </div>

            {/* Variable Row 2 */}
            <div className="flex items-center border-b border-outline-variant hover:bg-surface-variant group">
              <div className="w-8 flex justify-center text-on-surface-variant">
                <input defaultChecked className="rounded border-outline-variant bg-surface-dim text-primary focus:ring-primary focus:ring-offset-0 w-3 h-3 cursor-pointer" type="checkbox" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" defaultValue="apiKey" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" type="password" defaultValue="px_live_998127391827391" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" type="password" defaultValue="px_live_998127391827391" />
              </div>
              <div className="w-24 px-sm text-center">
                <span className="text-emerald-400 font-semibold text-[11px]">Yes</span>
              </div>
            </div>

            {/* Empty New Row */}
            <div className="flex items-center group text-on-surface-variant">
              <div className="w-8 flex justify-center"></div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 placeholder:text-outline outline-none" placeholder="New key" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 placeholder:text-outline outline-none" placeholder="Initial value" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 placeholder:text-outline outline-none" placeholder="Current value" />
              </div>
              <div className="w-24 px-sm text-center">
                <span className="text-outline text-[11px]">-</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
