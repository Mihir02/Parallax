import React from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useTeamStore } from '../../stores/useTeamStore';
import { useUiStore } from '../../stores/useUiStore';
import { CloudOff, LogIn, LogOut, Users } from 'lucide-react';

interface AccountPanelProps {
  collapsed: boolean;
  onOpenAuth: () => void;
}

/** Sidebar block: sign-in state, active team switcher, sign out. */
export const AccountPanel: React.FC<AccountPanelProps> = ({ collapsed, onOpenAuth }) => {
  const { configured, user, signOut } = useAuthStore();
  const teams = useTeamStore((s) => s.teams);
  const activeTeamId = useTeamStore((s) => s.activeTeamId);
  const setActiveTeam = useTeamStore((s) => s.setActiveTeam);
  const myInvitations = useTeamStore((s) => s.myInvitations);
  const setActiveScreen = useUiStore((s) => s.setActiveScreen);

  if (!configured) {
    return (
      <div
        className={`border-b border-outline-variant px-sm py-2 flex items-center gap-sm text-on-surface-variant select-none ${
          collapsed ? 'justify-center' : ''
        }`}
        title="Cloud sync not configured — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable accounts"
      >
        <CloudOff className="w-4 h-4 shrink-0 opacity-60" />
        {!collapsed && (
          <span className="font-label-md text-label-md truncate opacity-60">Local only</span>
        )}
      </div>
    );
  }

  if (!user) {
    return (
      <div className={`border-b border-outline-variant p-sm ${collapsed ? 'flex justify-center' : ''}`}>
        <button
          onClick={onOpenAuth}
          title="Sign in to sync your workspace"
          className={`flex items-center gap-sm rounded bg-primary-container text-on-primary-container hover:bg-primary transition-colors font-label-md text-label-md font-bold ${
            collapsed ? 'p-2 justify-center' : 'w-full px-sm py-2 justify-center'
          }`}
        >
          <LogIn className="w-4 h-4 shrink-0" />
          {!collapsed && 'Sign In'}
        </button>
      </div>
    );
  }

  if (collapsed) {
    return (
      <div className="border-b border-outline-variant py-2 flex flex-col items-center gap-1">
        <button
          onClick={() => setActiveScreen('teams')}
          title={`${user.email} — manage teams`}
          className="relative w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold font-label-md"
        >
          {(user.email ?? '?')[0].toUpperCase()}
          {myInvitations.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-tertiary" />
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="border-b border-outline-variant p-sm flex flex-col gap-sm select-none">
      <div className="flex items-center gap-sm min-w-0">
        <span className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold font-label-md shrink-0">
          {(user.email ?? '?')[0].toUpperCase()}
        </span>
        <span className="font-label-md text-label-md text-on-surface truncate flex-1" title={user.email ?? ''}>
          {user.email}
        </span>
        <button
          onClick={() => void signOut()}
          title="Sign out"
          aria-label="Sign out"
          className="text-on-surface-variant hover:text-error transition-colors shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-xs">
        <select
          value={activeTeamId ?? ''}
          onChange={(e) => setActiveTeam(e.target.value || null)}
          title="Active team — data is scoped to this team"
          aria-label="Active team"
          className="flex-1 min-w-0 bg-surface-dim border border-outline-variant rounded px-1.5 py-1 font-code-sm text-[11px] text-on-surface outline-none cursor-pointer hover:border-outline"
        >
          {teams.length === 0 && <option value="">No team yet</option>}
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => setActiveScreen('teams')}
          title={
            myInvitations.length > 0
              ? `Manage teams — ${myInvitations.length} pending invitation(s)`
              : 'Manage teams'
          }
          className="relative p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors shrink-0"
        >
          <Users className="w-3.5 h-3.5" />
          {myInvitations.length > 0 && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-tertiary" />
          )}
        </button>
      </div>
    </div>
  );
};
