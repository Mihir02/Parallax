import { create } from 'zustand';
import { requireSupabase, supabase } from '../lib/supabase';

export interface Team {
  id: string;
  name: string;
  created_by: string;
  role: 'owner' | 'member';
}

export interface TeamMember {
  user_id: string;
  role: 'owner' | 'member';
  email: string;
  display_name: string | null;
}

export interface TeamInvitation {
  id: string;
  team_id: string;
  email: string;
  role: 'owner' | 'member';
  token: string;
  created_at: string;
  team_name?: string;
}

const ACTIVE_TEAM_KEY = 'parallax.activeTeam';

interface TeamState {
  teams: Team[];
  activeTeamId: string | null;
  members: TeamMember[];
  /** Open invitations sent for the active team. */
  teamInvitations: TeamInvitation[];
  /** Invitations addressed to the signed-in user's email. */
  myInvitations: TeamInvitation[];
  loading: boolean;
  error: string | null;
  /** Success/info message from the last action (e.g. invite email status). */
  notice: string | null;
  loadTeams: () => Promise<void>;
  setActiveTeam: (id: string | null) => void;
  loadTeamDetail: () => Promise<void>;
  loadMyInvitations: () => Promise<void>;
  createTeam: (name: string) => Promise<Team | null>;
  invite: (email: string, role: 'owner' | 'member') => Promise<boolean>;
  revokeInvitation: (id: string) => Promise<void>;
  acceptInvitation: (token: string) => Promise<string | null>;
  declineInvitation: (id: string) => Promise<void>;
  removeMember: (userId: string) => Promise<void>;
  setMemberRole: (userId: string, role: 'owner' | 'member') => Promise<void>;
  clearNotice: () => void;
  reset: () => void;
}

export const useTeamStore = create<TeamState>((set, get) => ({
  teams: [],
  activeTeamId: localStorage.getItem(ACTIVE_TEAM_KEY),
  members: [],
  teamInvitations: [],
  myInvitations: [],
  loading: false,
  error: null,
  notice: null,

  loadTeams: async () => {
    if (!supabase) return;
    set({ loading: true, error: null });
    try {
      const sb = requireSupabase();
      const uid = (await sb.auth.getUser()).data.user?.id;
      if (!uid) return;
      // RLS lets members see every membership row of their teams, so this must
      // filter to the signed-in user or each team appears once per member.
      const { data, error } = await sb
        .from('team_members')
        .select('role, teams ( id, name, created_by )')
        .eq('user_id', uid);
      if (error) throw error;

      const teams: Team[] = (data ?? [])
        .filter((r: any) => r.teams)
        .map((r: any) => ({
          id: r.teams.id,
          name: r.teams.name,
          created_by: r.teams.created_by,
          role: r.role,
        }));

      // Keep the persisted selection when it's still valid; else first team.
      const current = get().activeTeamId;
      const activeTeamId = teams.some((t) => t.id === current)
        ? current
        : teams[0]?.id ?? null;
      if (activeTeamId) localStorage.setItem(ACTIVE_TEAM_KEY, activeTeamId);
      else localStorage.removeItem(ACTIVE_TEAM_KEY);

      set({ teams, activeTeamId });
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    } finally {
      set({ loading: false });
    }
  },

  setActiveTeam: (id) => {
    if (id) localStorage.setItem(ACTIVE_TEAM_KEY, id);
    else localStorage.removeItem(ACTIVE_TEAM_KEY);
    set({ activeTeamId: id, members: [], teamInvitations: [] });
  },

  loadTeamDetail: async () => {
    const teamId = get().activeTeamId;
    if (!supabase || !teamId) {
      set({ members: [], teamInvitations: [] });
      return;
    }
    try {
      const sb = requireSupabase();
      const [membersRes, invitesRes] = await Promise.all([
        sb.from('team_members').select('user_id, role').eq('team_id', teamId),
        sb
          .from('team_invitations')
          .select('*')
          .eq('team_id', teamId)
          .is('accepted_at', null),
      ]);
      if (membersRes.error) throw membersRes.error;
      if (invitesRes.error) throw invitesRes.error;

      // Fetch profiles as a second query rather than a PostgREST embed — the
      // embed requires a direct FK to profiles, which older schema installs
      // (FK to auth.users) don't have.
      const memberRows = membersRes.data ?? [];
      const ids = memberRows.map((r: any) => r.user_id);
      const profilesById = new Map<string, { email: string; display_name: string | null }>();
      if (ids.length > 0) {
        const { data: profs, error: profErr } = await sb
          .from('profiles')
          .select('id, email, display_name')
          .in('id', ids);
        if (profErr) throw profErr;
        (profs ?? []).forEach((p: any) => profilesById.set(p.id, p));
      }

      set({
        members: memberRows.map((r: any) => ({
          user_id: r.user_id,
          role: r.role,
          email: profilesById.get(r.user_id)?.email ?? '(unknown)',
          display_name: profilesById.get(r.user_id)?.display_name ?? null,
        })),
        teamInvitations: invitesRes.data ?? [],
      });
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    }
  },

  loadMyInvitations: async () => {
    if (!supabase) return;
    try {
      const sb = requireSupabase();
      const email = (await sb.auth.getUser()).data.user?.email?.toLowerCase();
      if (!email) return;
      const { data, error } = await sb
        .from('team_invitations')
        .select('*')
        .eq('email', email)
        .is('accepted_at', null);
      if (error) throw error;
      set({
        myInvitations: (data ?? []).map((r: any) => ({
          id: r.id,
          team_id: r.team_id,
          email: r.email,
          role: r.role,
          token: r.token,
          created_at: r.created_at,
          // Denormalized by the invite RPC (newer schema); RLS hides the team
          // row itself from non-members, so an embed can't resolve the name.
          team_name: r.team_name || undefined,
        })),
      });
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    }
  },

  createTeam: async (name) => {
    try {
      const sb = requireSupabase();
      const { data, error } = await sb.rpc('create_team', { team_name: name });
      if (error) throw error;
      await get().loadTeams();
      get().setActiveTeam(data.id);
      return { id: data.id, name: data.name, created_by: data.created_by, role: 'owner' };
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
      return null;
    }
  },

  invite: async (email, role) => {
    const teamId = get().activeTeamId;
    if (!teamId) return false;
    try {
      const sb = requireSupabase();
      const { error } = await sb.rpc('invite_to_team', {
        t: teamId,
        invite_email: email,
        invite_role: role,
      });
      if (error) throw error;
      await get().loadTeamDetail();

      // Email the invitee a sign-in link so people who aren't on the platform
      // yet get pulled in; the in-app invitation is waiting once they arrive.
      // Uses Supabase's magic-link mail — customize the template (and add
      // custom SMTP for real volume) in the Supabase dashboard.
      const { error: mailError } = await sb.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: window.location.origin,
        },
      });
      set({
        error: null,
        notice: mailError
          ? `Invitation recorded for ${email}, but the email could not be sent (${mailError.message}). They can still sign up with that address and accept here.`
          : `Invitation recorded and a sign-in email was sent to ${email}.`,
      });
      return true;
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
      return false;
    }
  },

  revokeInvitation: async (id) => {
    try {
      const sb = requireSupabase();
      const { error } = await sb.from('team_invitations').delete().eq('id', id);
      if (error) throw error;
      await get().loadTeamDetail();
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    }
  },

  acceptInvitation: async (token) => {
    try {
      const sb = requireSupabase();
      const { data, error } = await sb.rpc('accept_invitation', { invite_token: token });
      if (error) throw error;
      await get().loadTeams();
      await get().loadMyInvitations();
      get().setActiveTeam(data as string);
      return data as string;
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
      return null;
    }
  },

  declineInvitation: async (id) => {
    try {
      const sb = requireSupabase();
      const { error } = await sb.from('team_invitations').delete().eq('id', id);
      if (error) throw error;
      await get().loadMyInvitations();
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    }
  },

  removeMember: async (userId) => {
    const teamId = get().activeTeamId;
    if (!teamId) return;
    try {
      const sb = requireSupabase();
      const { error } = await sb
        .from('team_members')
        .delete()
        .eq('team_id', teamId)
        .eq('user_id', userId);
      if (error) throw error;
      await get().loadTeamDetail();
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    }
  },

  setMemberRole: async (userId, role) => {
    const teamId = get().activeTeamId;
    if (!teamId) return;
    try {
      const sb = requireSupabase();
      const { error } = await sb.rpc('set_member_role', {
        t: teamId,
        member: userId,
        new_role: role,
      });
      if (error) throw error;
      await Promise.all([get().loadTeamDetail(), get().loadTeams()]);
    } catch (err: any) {
      set({ error: String(err?.message ?? err) });
    }
  },

  clearNotice: () => set({ notice: null }),

  reset: () =>
    set({
      teams: [],
      activeTeamId: null,
      members: [],
      teamInvitations: [],
      myInvitations: [],
      notice: null,
    }),
}));

/** True when data operations should target Supabase instead of local SQLite. */
export function cloudModeActive(): boolean {
  if (!supabase) return false;
  const { activeTeamId, teams } = useTeamStore.getState();
  return Boolean(activeTeamId && teams.some((t) => t.id === activeTeamId));
}
