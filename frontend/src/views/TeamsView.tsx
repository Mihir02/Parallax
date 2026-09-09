import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/useAuthStore';
import { useTeamStore } from '../stores/useTeamStore';
import { SecurityCard } from '../features/account/SecurityCard';
import { formatTimeAgo } from './HistoryView';
import {
  Check,
  CloudOff,
  Crown,
  LogIn,
  Mail,
  Plus,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';

interface TeamsViewProps {
  onOpenAuth: () => void;
}

const fieldClass =
  'bg-surface-dim border border-outline-variant rounded px-sm py-[6px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary';

/** Teams: create, switch, member roster, invitations in and out. */
export const TeamsView: React.FC<TeamsViewProps> = ({ onOpenAuth }) => {
  const { configured, user } = useAuthStore();
  const {
    teams,
    activeTeamId,
    members,
    teamInvitations,
    myInvitations,
    error,
    notice,
    loadTeams,
    loadTeamDetail,
    loadMyInvitations,
    setActiveTeam,
    createTeam,
    invite,
    revokeInvitation,
    acceptInvitation,
    declineInvitation,
    removeMember,
    setMemberRole,
  } = useTeamStore();

  const [newTeamName, setNewTeamName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'owner'>('member');

  const activeTeam = teams.find((t) => t.id === activeTeamId) ?? null;
  const isOwner = activeTeam?.role === 'owner';

  useEffect(() => {
    if (!user) return;
    void loadTeams();
    void loadMyInvitations();
  }, [user, loadTeams, loadMyInvitations]);

  useEffect(() => {
    if (user && activeTeamId) void loadTeamDetail();
  }, [user, activeTeamId, loadTeamDetail]);

  if (!configured) {
    return (
      <main className="flex-1 flex items-center justify-center bg-surface p-8">
        <div className="max-w-lg flex flex-col items-center gap-3 text-center">
          <CloudOff className="w-8 h-8 text-on-surface-variant opacity-60" />
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Cloud sync is not configured
          </h1>
          <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
            Create a free Supabase project, run <code className="font-mono">supabase/schema.sql</code>{' '}
            in its SQL editor, then set <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> at build time. Accounts,
            persistent storage, and team collaboration switch on automatically.
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex-1 flex items-center justify-center bg-surface p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Users className="w-8 h-8 text-primary opacity-70" />
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Sign in to collaborate
          </h1>
          <p className="font-body-sm text-body-sm text-on-surface-variant max-w-md">
            Accounts keep your collections, environments, and history in Supabase and let you
            share a workspace with your team.
          </p>
          <button
            onClick={onOpenAuth}
            className="mt-2 px-6 py-2 rounded bg-primary text-on-primary font-bold font-label-md text-label-md hover:brightness-110 transition-all flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" /> Sign In / Create Account
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-y-auto">
      <div className="h-12 border-b border-outline-variant flex items-center gap-sm px-md shrink-0 bg-surface select-none">
        <Users className="w-5 h-5 text-primary" />
        <span className="font-headline-md text-headline-md font-bold">Teams</span>
        <div className="h-4 w-px bg-outline-variant mx-xs" />
        <span className="font-label-md text-label-md text-on-surface-variant">
          Signed in as {user.email}
        </span>
      </div>

      {error && (
        <div className="px-md py-2 border-b border-outline-variant bg-error-container/20 text-error text-xs shrink-0 select-text">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-md py-2 border-b border-outline-variant bg-primary/10 text-primary text-xs shrink-0 select-text">
          {notice}
        </div>
      )}

      <div className="p-md flex flex-col gap-lg max-w-4xl w-full mx-auto">
        {/* Invitations addressed to me */}
        {myInvitations.length > 0 && (
          <section className="flex flex-col gap-sm">
            <h2 className="font-label-md text-label-md font-bold text-tertiary uppercase tracking-widest flex items-center gap-2">
              <Mail className="w-3.5 h-3.5" /> Invitations for you
            </h2>
            <div className="flex flex-col border border-tertiary/40 rounded-lg bg-tertiary/5 divide-y divide-outline-variant/40 overflow-hidden">
              {myInvitations.map((inv) => (
                <div key={inv.id} className="flex items-center gap-md px-md py-sm">
                  <div className="flex-1 min-w-0">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      {inv.team_name ?? 'A team'}
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant ml-2">
                      invited you as {inv.role} · {formatTimeAgo(inv.created_at)}
                    </span>
                  </div>
                  <button
                    onClick={() => void acceptInvitation(inv.token)}
                    className="px-md py-1 rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md font-bold transition-colors flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </button>
                  <button
                    onClick={() => void declineInvitation(inv.id)}
                    title="Decline"
                    className="p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-error transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* My teams */}
        <section className="flex flex-col gap-sm">
          <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
            Your teams
          </h2>
          <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container divide-y divide-outline-variant/40 overflow-hidden">
            {teams.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTeam(t.id)}
                className={`flex items-center gap-md px-md py-sm text-left transition-colors ${
                  t.id === activeTeamId
                    ? 'bg-secondary-container/20'
                    : 'hover:bg-surface-container-highest'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    t.id === activeTeamId ? 'bg-primary' : 'bg-outline-variant'
                  }`}
                />
                <span className="font-label-md text-label-md font-bold text-on-surface flex-1 truncate">
                  {t.name}
                </span>
                {t.role === 'owner' && (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-tertiary">
                    <Crown className="w-3 h-3" /> owner
                  </span>
                )}
                {t.id === activeTeamId && (
                  <span className="font-mono text-[10px] text-primary">active</span>
                )}
              </button>
            ))}
            {teams.length === 0 && (
              <div className="px-md py-sm font-body-sm text-body-sm text-on-surface-variant">
                No teams yet — create one below to start syncing your workspace.
              </div>
            )}
          </div>

          <div className="flex items-center gap-sm">
            <input
              className={`${fieldClass} flex-1`}
              placeholder="New team name (e.g. Platform QA)"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newTeamName.trim()) {
                  void createTeam(newTeamName.trim());
                  setNewTeamName('');
                }
              }}
            />
            <button
              onClick={() => {
                if (newTeamName.trim()) {
                  void createTeam(newTeamName.trim());
                  setNewTeamName('');
                }
              }}
              disabled={!newTeamName.trim()}
              className="px-md py-[6px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md font-bold transition-colors disabled:opacity-50 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Create Team
            </button>
          </div>
        </section>

        {/* Active team detail */}
        {activeTeam && (
          <section className="flex flex-col gap-sm">
            <h2 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-widest">
              {activeTeam.name} — members
            </h2>
            <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container divide-y divide-outline-variant/40 overflow-hidden">
              {members.map((m) => (
                <div key={m.user_id} className="flex items-center gap-md px-md py-sm">
                  <span className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold font-label-md shrink-0">
                    {m.email[0]?.toUpperCase() ?? '?'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="font-label-md text-label-md text-on-surface truncate block">
                      {m.display_name || m.email}
                      {m.user_id === user.id && (
                        <span className="text-on-surface-variant font-normal"> (you)</span>
                      )}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant truncate block">
                      {m.email}
                    </span>
                  </div>
                  {isOwner ? (
                    <select
                      value={m.role}
                      onChange={(e) => {
                        const next = e.target.value as 'owner' | 'member';
                        if (next !== m.role) void setMemberRole(m.user_id, next);
                      }}
                      title="Change role (a team always keeps at least one owner)"
                      aria-label={`Role for ${m.email}`}
                      className={`font-mono text-[10px] px-1 py-0.5 rounded border bg-surface-dim outline-none cursor-pointer ${
                        m.role === 'owner'
                          ? 'border-tertiary/40 text-tertiary'
                          : 'border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      <option value="owner">owner</option>
                      <option value="member">member</option>
                    </select>
                  ) : (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                        m.role === 'owner'
                          ? 'border-tertiary/40 bg-tertiary/10 text-tertiary'
                          : 'border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      {m.role}
                    </span>
                  )}
                  {isOwner && m.user_id !== user.id && (
                    <button
                      onClick={() => {
                        if (window.confirm(`Remove ${m.email} from ${activeTeam.name}?`)) {
                          void removeMember(m.user_id);
                        }
                      }}
                      title="Remove from team"
                      className="p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-error hover:border-error/50 transition-colors"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Invite */}
            {isOwner && (
              <div className="flex items-center gap-sm">
                <input
                  type="email"
                  className={`${fieldClass} flex-1`}
                  placeholder="teammate@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'member' | 'owner')}
                  className={`${fieldClass} cursor-pointer`}
                  aria-label="Invite role"
                >
                  <option value="member">Member</option>
                  <option value="owner">Owner</option>
                </select>
                <button
                  onClick={() => {
                    void invite(inviteEmail.trim(), inviteRole).then((ok) => {
                      if (ok) setInviteEmail('');
                    });
                  }}
                  disabled={!inviteEmail.trim()}
                  className="px-md py-[6px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md font-bold transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  <Mail className="w-3.5 h-3.5" /> Invite
                </button>
              </div>
            )}
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Invitees get a sign-in email; once they're in, the invitation appears at the top
              of this screen for them to accept. (Supabase's built-in mailer is limited to a
              couple of emails per hour — configure custom SMTP in the Supabase dashboard for
              real teams.)
            </p>

            {/* Pending invitations */}
            {teamInvitations.length > 0 && (
              <div className="flex flex-col gap-1">
                <h3 className="font-label-md text-label-md font-bold text-on-surface-variant uppercase tracking-wider text-[10px]">
                  Pending invitations
                </h3>
                <div className="flex flex-col border border-outline-variant rounded-lg bg-surface-container divide-y divide-outline-variant/40 overflow-hidden">
                  {teamInvitations.map((inv) => (
                    <div key={inv.id} className="flex items-center gap-md px-md py-2">
                      <Mail className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                      <span className="font-mono text-xs text-on-surface flex-1 truncate">
                        {inv.email}
                      </span>
                      <span className="font-mono text-[10px] text-on-surface-variant">
                        {inv.role} · {formatTimeAgo(inv.created_at)}
                      </span>
                      {isOwner && (
                        <button
                          onClick={() => void revokeInvitation(inv.id)}
                          title="Revoke invitation"
                          className="p-1 rounded text-on-surface-variant hover:text-error transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <SecurityCard />
      </div>
    </main>
  );
};
