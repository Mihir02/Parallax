import React from 'react';
import { useCollectionStore } from '../../stores/useCollectionStore';

interface HeaderProps {
  proxyConnected?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ proxyConnected = true }) => {
  const isDemo = useCollectionStore((state) => state.isDemo);

  return (
    <header className="h-10 bg-surface-container border-b border-border flex items-center px-4 gap-3 shrink-0 select-none">
      <div className="flex items-center gap-1 font-mono font-bold text-sm tracking-wider text-text-primary">
        <span>PARA</span>
        <span className="text-accent font-bold">||</span>
        <span>AX</span>
      </div>
      
      <span className="text-[11px] text-text-faint hidden md:inline">
        semantic diff for API responses across environments &middot; proxied
      </span>

      <div className="ml-auto flex items-center gap-2 font-mono text-[10.5px]">
        {isDemo && (
          <span className="px-2 py-0.5 rounded border border-diff-modified/30 bg-diff-modified/10 text-diff-modified">
            demo mode &mdash; responses simulated
          </span>
        )}

        <span
          className={`px-2 py-0.5 rounded border ${
            proxyConnected
              ? 'border-diff-added/30 bg-diff-added/10 text-diff-added'
              : 'border-diff-removed/30 bg-diff-removed/10 text-diff-removed'
          }`}
        >
          {proxyConnected ? 'proxy connected' : 'proxy offline'}
        </span>
      </div>
    </header>
  );
};
