import React, { useState } from 'react';
import { executeProxy, ProxyResponseData } from '../api/client';

export const RequestEditorView: React.FC = () => {
  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'DELETE'>('GET');
  const [url, setUrl] = useState<string>('https://jsonplaceholder.typicode.com/todos/1');
  const [loading, setLoading] = useState<boolean>(false);
  const [response, setResponse] = useState<ProxyResponseData>({
    status: 200,
    statusText: 'OK',
    time: 124,
    size: 283,
    contentType: 'application/json',
    body: JSON.stringify(
      {
        userId: 1,
        id: 1,
        title: 'delectus aut autem',
        completed: false,
      },
      null,
      2
    ),
  });

  const handleSend = async () => {
    setLoading(true);
    const res = await executeProxy({
      url,
      method,
    });
    setResponse(res);
    setLoading(false);
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden">
      {/* Request Header bar */}
      <div className="bg-surface border-b border-outline-variant flex items-center gap-sm px-panel-padding h-10 w-full shrink-0 select-none">
        <div className="flex items-center gap-xs cursor-pointer hover:bg-surface-container-high p-xs rounded -ml-xs text-on-surface-variant">
          <span className="material-symbols-outlined text-[18px]">arrow_right</span>
          <span className="font-code-md text-code-md text-on-surface truncate max-w-[200px]">Live Endpoint Query</span>
        </div>
        <div className="flex-1"></div>
        {/* Environment Selector */}
        <div className="flex items-center border border-outline-variant rounded bg-surface-dim px-sm py-[4px] cursor-pointer hover:border-outline text-on-surface-variant font-code-sm text-code-sm gap-xs">
          <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
          Production
          <span className="material-symbols-outlined text-[16px]">expand_more</span>
        </div>
        {/* Actions */}
        <div className="flex items-center gap-sm">
          <button className="px-md py-[4px] rounded bg-surface-variant border border-outline-variant text-on-surface hover:bg-surface-bright font-label-md text-label-md transition-colors">
            Save
          </button>
          <button
            onClick={handleSend}
            disabled={loading}
            className="px-md py-[4px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors flex items-center gap-xs disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]">{loading ? 'sync' : 'send'}</span>
            {loading ? 'Executing...' : 'Send'}
          </button>
        </div>
      </div>

      {/* URL Bar Area */}
      <div className="p-panel-padding border-b border-outline-variant flex items-center gap-sm bg-surface-container-lowest shrink-0">
        <div className="flex flex-1 items-center border border-outline-variant rounded bg-surface-dim focus-within:border-primary focus-within:ring-1 focus-within:ring-primary overflow-hidden h-10 transition-all">
          {/* Method Selector */}
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as any)}
            className="px-sm h-full flex items-center border-r border-outline-variant bg-surface-container-low cursor-pointer hover:bg-surface-variant text-on-surface font-code-md text-code-md font-bold method-get gap-xs select-none outline-none appearance-none pr-6"
          >
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="DELETE">DEL</option>
          </select>

          {/* URL Input */}
          <input
            className="flex-1 bg-transparent border-none text-on-surface font-code-md text-code-md px-sm focus:ring-0 w-full placeholder:text-on-surface-variant outline-none"
            placeholder="Enter request URL"
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
      </div>

      {/* Request Configuration (Upper Half) */}
      <div className="flex-1 flex flex-col min-h-0 border-b border-outline-variant bg-surface">
        {/* Request Tabs */}
        <div className="flex px-md border-b border-outline-variant bg-surface-container-lowest shrink-0 h-8">
          <button className="px-sm h-full font-label-md text-label-md text-primary border-b-2 border-primary">Params</button>
          <button className="px-sm h-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors border-b-2 border-transparent">
            Headers <span className="text-[10px] bg-surface-variant px-[4px] rounded ml-xs">2</span>
          </button>
          <button className="px-sm h-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors border-b-2 border-transparent">Auth</button>
          <button className="px-sm h-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors border-b-2 border-transparent flex items-center gap-xs">
            Body <div className="w-1.5 h-1.5 rounded-full bg-surface-variant"></div>
          </button>
          <button className="px-sm h-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors border-b-2 border-transparent">Scripts</button>
        </div>

        {/* Params Table */}
        <div className="flex-1 overflow-y-auto p-panel-padding bg-surface">
          <div className="flex flex-col font-code-sm text-code-sm w-full border border-outline-variant rounded bg-surface-dim">
            <div className="flex items-center border-b border-outline-variant text-on-surface-variant bg-surface-container-low px-sm py-[6px]">
              <div className="w-8 flex justify-center"></div>
              <div className="flex-1 border-r border-outline-variant px-sm">Key</div>
              <div className="flex-1 border-r border-outline-variant px-sm">Value</div>
              <div className="flex-1 px-sm">Description</div>
            </div>

            <div className="flex items-center border-b border-outline-variant hover:bg-surface-variant group">
              <div className="w-8 flex justify-center text-on-surface-variant">
                <input defaultChecked className="rounded border-outline-variant bg-surface-dim text-primary focus:ring-primary focus:ring-offset-0 w-3 h-3 cursor-pointer" type="checkbox" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" defaultValue="limit" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 outline-none" defaultValue="50" />
              </div>
              <div className="flex-1 relative flex items-center">
                <input className="w-full bg-transparent border-none text-on-surface-variant px-sm py-[6px] focus:ring-0 outline-none" defaultValue="" />
                <button className="opacity-0 group-hover:opacity-100 absolute right-sm text-on-surface-variant hover:text-error transition-opacity">
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            </div>

            <div className="flex items-center group text-on-surface-variant">
              <div className="w-8 flex justify-center"></div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 placeholder:text-outline outline-none" placeholder="New key" />
              </div>
              <div className="flex-1 border-r border-outline-variant relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 placeholder:text-outline outline-none" placeholder="Value" />
              </div>
              <div className="flex-1 relative">
                <input className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] focus:ring-0 placeholder:text-outline outline-none" placeholder="Description" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Response Viewer (Lower Half) */}
      <div className="flex-1 flex flex-col min-h-0 bg-surface-dim">
        {/* Response Status Header */}
        <div className="flex items-center justify-between px-md py-[6px] border-b border-outline-variant bg-surface-container-lowest shrink-0">
          <div className="flex items-center gap-md font-code-sm text-code-sm">
            <div className="flex items-center gap-xs">
              <span className="text-on-surface-variant">Status:</span>
              <span className={`font-bold flex items-center gap-xs ${response.status >= 400 ? 'text-rose-400' : 'text-emerald-500'}`}>
                {response.status} {response.statusText}
                <div className={`w-1.5 h-1.5 rounded-full ${response.status >= 400 ? 'bg-rose-400' : 'bg-emerald-500'}`}></div>
              </span>
            </div>
            <div className="flex items-center gap-xs text-on-surface-variant">
              <span>Time:</span>
              <span className="text-on-surface font-semibold">{response.time} ms</span>
            </div>
            <div className="flex items-center gap-xs text-on-surface-variant">
              <span>Size:</span>
              <span className="text-on-surface font-semibold">{response.size} B</span>
            </div>
          </div>

          <div className="flex items-center gap-sm">
            <button
              onClick={() => navigator.clipboard.writeText(response.body)}
              className="text-on-surface-variant hover:text-on-surface transition-colors"
              title="Copy Response"
            >
              <span className="material-symbols-outlined text-[16px]">content_copy</span>
            </button>
          </div>
        </div>

        {/* Response Tabs */}
        <div className="flex px-md border-b border-outline-variant bg-surface-container-low shrink-0 h-8">
          <button className="px-sm h-full font-label-md text-label-md text-primary border-b-2 border-primary">Pretty</button>
          <button className="px-sm h-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors border-b-2 border-transparent">Raw</button>
        </div>

        {/* Code Content View */}
        <div className="flex-1 overflow-auto bg-[#0d0d0d] relative font-code-md text-code-md leading-relaxed selection:bg-surface-container-high p-md">
          {response.error ? (
            <div className="text-rose-400 font-mono text-sm">{response.error}</div>
          ) : (
            <pre className="m-0 text-on-surface font-mono"><code>{response.body}</code></pre>
          )}
        </div>
      </div>
    </main>
  );
};
