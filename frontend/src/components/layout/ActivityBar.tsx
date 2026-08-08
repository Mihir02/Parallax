import React from 'react';
import { LayoutDashboard, FileCode, Columns3, History, Settings } from 'lucide-react';
import { useComparisonStore } from '../../stores/useComparisonStore';

interface ActivityBarProps {
  onOpenEnvironments: () => void;
}

export const ActivityBar: React.FC<ActivityBarProps> = ({ onOpenEnvironments }) => {
  const { activeView, setActiveView } = useComparisonStore();

  const navItems = [
    { id: 'single', label: 'Request & Diff', icon: FileCode },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'multi', label: 'Multi-Window', icon: Columns3 },
    { id: 'history', label: 'History Log', icon: History },
  ] as const;

  return (
    <div className="w-12 bg-bg border-r border-border flex flex-col items-center py-3 gap-4 shrink-0 select-none">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeView === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveView(item.id)}
            title={item.label}
            className={`p-2 rounded hover:bg-surface-container-high transition-colors relative group ${
              isActive ? 'text-accent' : 'text-text-faint hover:text-text-muted'
            }`}
          >
            <Icon className="w-5 h-5" />
            {isActive && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-accent rounded-r" />
            )}
          </button>
        );
      })}

      <div className="mt-auto">
        <button
          onClick={onOpenEnvironments}
          title="Manage Environments"
          className="p-2 rounded text-text-faint hover:text-text-muted hover:bg-surface-container-high transition-colors"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
