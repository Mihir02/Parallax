import React from 'react';

export const MultiWindowView: React.FC = () => {
  return (
    <main className="flex-1 flex bg-surface min-w-0 h-full overflow-hidden">
      {/* Window 1 (Development) */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-outline-variant bg-surface relative">
        <div className="h-8 flex justify-between items-center px-panel-padding border-b border-outline-variant bg-surface-container-low select-none">
          <div className="flex items-center gap-2 text-on-surface font-label-md text-label-md">
            <span className="material-symbols-outlined text-[14px]">view_sidebar</span>
            Editor Group 1
          </div>
          <div className="flex items-center gap-2">
            <button className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        </div>

        <div className="p-panel-padding flex flex-col gap-2 border-b border-outline-variant bg-surface-container-lowest select-none">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-error"></span>
            <select className="bg-transparent border border-outline-variant rounded px-2 py-1 text-on-surface font-code-sm text-code-sm focus:ring-0 cursor-pointer font-bold outline-none">
              <option>Development (Local)</option>
              <option>Staging</option>
            </select>
          </div>
          <div className="flex gap-2">
            <div className="flex items-center gap-sm flex-1 min-w-0 bg-surface-variant border border-outline-variant rounded px-2 py-1">
              <span className="text-[10px] font-bold text-tertiary-container">GET</span>
              <input className="bg-transparent border-none w-full text-on-surface font-code-md text-code-md focus:ring-0 p-0 outline-none" type="text" defaultValue="/api/v2/users/profile" />
            </div>
            <button className="px-4 py-1.5 bg-secondary hover:bg-secondary/90 text-on-secondary rounded font-label-md text-label-md font-bold shadow-sm transition-colors flex items-center gap-1">
              Send
            </button>
          </div>
        </div>

        <div className="h-8 flex items-center px-panel-padding border-b border-outline-variant bg-surface-dim font-code-sm text-code-sm text-on-surface-variant select-none">
          Response Body (JSON) - 200 OK
        </div>

        <div className="flex-1 overflow-auto p-panel-padding font-code-sm text-code-sm leading-relaxed">
          <pre className="text-on-surface">
            <code>{`{
  "id": "usr_987654321",
  "status": "active",
  "profile": {
    "first_name": "Alex",
    "last_name": "Chen",
`}
              <div className="diff-removed -mx-panel-padding px-panel-padding py-0.5">
                <span className="text-primary-fixed-dim">"avatar_url"</span>: <span className="text-tertiary">"https://dev.cdn.com/u/123.jpg"</span>,
              </div>
              <div className="diff-modified -mx-panel-padding px-panel-padding py-0.5">
                <span className="text-primary-fixed-dim">"last_login"</span>: <span className="text-tertiary">"2023-10-25T14:30:00Z"</span>,
              </div>
              {`    "preferences": {
      "theme": "dark",
      "notifications": true
    }
  },
  "features": [
    "beta_access",
    "api_v2"
  ]
}`}
            </code>
          </pre>
        </div>
      </div>

      {/* Window 2 (Staging) */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-outline-variant bg-surface relative">
        <div className="h-8 flex justify-between items-center px-panel-padding border-b border-outline-variant bg-surface-container-low select-none">
          <div className="flex items-center gap-2 text-on-surface font-label-md text-label-md">
            <span className="material-symbols-outlined text-[14px]">view_sidebar</span>
            Editor Group 2
          </div>
          <div className="flex items-center gap-2">
            <button className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        </div>

        <div className="p-panel-padding flex flex-col gap-2 border-b border-outline-variant bg-surface-container-lowest select-none">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-tertiary"></span>
            <select className="bg-transparent border border-outline-variant rounded px-2 py-1 text-on-surface font-code-sm text-code-sm focus:ring-0 cursor-pointer font-bold outline-none">
              <option>Staging</option>
              <option>Development (Local)</option>
            </select>
          </div>
          <div className="flex gap-2">
            <div className="flex items-center gap-sm flex-1 min-w-0 bg-surface-variant border border-outline-variant rounded px-2 py-1">
              <span className="text-[10px] font-bold text-tertiary-container">GET</span>
              <input className="bg-transparent border-none w-full text-on-surface font-code-md text-code-md focus:ring-0 p-0 outline-none" type="text" defaultValue="/api/v2/users/profile" />
            </div>
            <button className="px-4 py-1.5 bg-secondary hover:bg-secondary/90 text-on-secondary rounded font-label-md text-label-md font-bold shadow-sm transition-colors flex items-center gap-1">
              Send
            </button>
          </div>
        </div>

        <div className="h-8 flex items-center px-panel-padding border-b border-outline-variant bg-surface-dim font-code-sm text-code-sm text-on-surface-variant select-none">
          Response Body (JSON) - 200 OK
        </div>

        <div className="flex-1 overflow-auto p-panel-padding font-code-sm text-code-sm leading-relaxed">
          <pre className="text-on-surface">
            <code>{`{
  "id": "usr_987654321",
  "status": "active",
  "profile": {
    "first_name": "Alex",
    "last_name": "Chen",
`}
              <div className="diff-added -mx-panel-padding px-panel-padding py-0.5">
                <span className="text-primary-fixed-dim">"avatar_url"</span>: <span className="text-tertiary">"https://staging.cdn.com/u/123.jpg"</span>,
              </div>
              <div className="diff-modified -mx-panel-padding px-panel-padding py-0.5">
                <span className="text-primary-fixed-dim">"last_login"</span>: <span className="text-tertiary">"2023-10-26T08:00:00Z"</span>,
              </div>
              {`    "preferences": {
      "theme": "dark",
      "notifications": true
    }
  },
  "features": [
    "beta_access",
    "api_v2"
  ]
}`}
            </code>
          </pre>
        </div>
      </div>

      {/* Window 3 (Production) */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface relative">
        <div className="h-8 flex justify-between items-center px-panel-padding border-b border-outline-variant bg-surface-container-low select-none">
          <div className="flex items-center gap-2 text-on-surface font-label-md text-label-md">
            <span className="material-symbols-outlined text-[14px]">view_sidebar</span>
            Editor Group 3
          </div>
          <div className="flex items-center gap-2">
            <button className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        </div>

        <div className="p-panel-padding flex flex-col gap-2 border-b border-outline-variant bg-surface-container-lowest select-none">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary"></span>
            <select className="bg-transparent border border-outline-variant rounded px-2 py-1 text-on-surface font-code-sm text-code-sm focus:ring-0 cursor-pointer font-bold outline-none">
              <option>Production (v2.1)</option>
              <option>Production (v2.0)</option>
            </select>
          </div>
          <div className="flex gap-2">
            <div className="flex items-center gap-sm flex-1 min-w-0 bg-surface-variant border border-outline-variant rounded px-2 py-1">
              <span className="text-[10px] font-bold text-tertiary-container">GET</span>
              <input className="bg-transparent border-none w-full text-on-surface font-code-md text-code-md focus:ring-0 p-0 outline-none" type="text" defaultValue="/api/v2/users/profile" />
            </div>
            <button className="px-4 py-1.5 bg-secondary hover:bg-secondary/90 text-on-secondary rounded font-label-md text-label-md font-bold shadow-sm transition-colors flex items-center gap-1">
              Send
            </button>
          </div>
        </div>

        <div className="h-8 flex items-center px-panel-padding border-b border-outline-variant bg-surface-dim font-code-sm text-code-sm text-on-surface-variant select-none">
          Response Body (JSON) - 200 OK
        </div>

        <div className="flex-1 overflow-auto p-panel-padding font-code-sm text-code-sm leading-relaxed">
          <pre className="text-on-surface">
            <code>{`{
  "id": "usr_987654321",
  "status": "active",
  "profile": {
    "first_name": "Alex",
    "last_name": "Chen",
`}
              <div className="diff-added -mx-panel-padding px-panel-padding py-0.5">
                <span className="text-primary-fixed-dim">"profile_image_url"</span>: <span className="text-tertiary">"https://prod.cdn.com/u/123.jpg"</span>,
              </div>
              <div className="diff-modified -mx-panel-padding px-panel-padding py-0.5">
                <span className="text-primary-fixed-dim">"last_login"</span>: <span className="text-tertiary">"2023-10-26T09:15:22Z"</span>,
              </div>
              {`    "preferences": {
      "theme": "dark",
      "notifications": true
    }
  },
  "features": [
    "beta_access",
    "api_v2"
  ]
}`}
            </code>
          </pre>
        </div>
      </div>
    </main>
  );
};
