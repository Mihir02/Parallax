-- ============================================================================
-- Parallax cloud schema for Supabase
-- Run this once in your Supabase project: SQL Editor → New query → paste → Run.
-- Idempotent: safe to re-run.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
-- Mirror of auth.users for display names / member lists.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, coalesce(new.email, ''), split_part(coalesce(new.email, ''), '@', 1))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------- teams
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  -- References profiles (not auth.users) so PostgREST can join member rows to
  -- display names; profiles itself cascades from auth.users.
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
alter table public.team_members enable row level security;

-- Migration for installs created before the FK target changed.
alter table public.team_members drop constraint if exists team_members_user_id_fkey;
alter table public.team_members add constraint team_members_user_id_fkey
  foreign key (user_id) references public.profiles(id) on delete cascade;

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  token uuid not null default gen_random_uuid(),
  invited_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  -- Denormalized so invitees can see which team invited them: RLS hides the
  -- team row itself from non-members.
  team_name text not null default ''
);
alter table public.team_invitations enable row level security;
alter table public.team_invitations add column if not exists team_name text not null default '';
update public.team_invitations inv
  set team_name = t.name
  from public.teams t
  where t.id = inv.team_id and inv.team_name = '';

-- Membership checks as SECURITY DEFINER so policies can use them without
-- recursing into team_members' own RLS.
create or replace function public.is_team_member(t uuid)
returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from team_members where team_id = t and user_id = auth.uid()
  );
$$;

create or replace function public.is_team_owner(t uuid)
returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from team_members
    where team_id = t and user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.shares_team_with(other uuid)
returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from team_members a
    join team_members b on a.team_id = b.team_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- profiles: yourself + teammates.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.shares_team_with(id));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update
  using (id = auth.uid());

-- teams: visible to members; owners manage. Creation goes through create_team().
drop policy if exists teams_select on public.teams;
create policy teams_select on public.teams for select
  using (public.is_team_member(id));
drop policy if exists teams_update on public.teams;
create policy teams_update on public.teams for update
  using (public.is_team_owner(id));
drop policy if exists teams_delete on public.teams;
create policy teams_delete on public.teams for delete
  using (public.is_team_owner(id));

-- team_members: members see the roster; owners remove anyone, members leave.
-- Inserts happen only via the RPCs below.
drop policy if exists team_members_select on public.team_members;
create policy team_members_select on public.team_members for select
  using (public.is_team_member(team_id));
drop policy if exists team_members_delete on public.team_members;
create policy team_members_delete on public.team_members for delete
  using (public.is_team_owner(team_id) or user_id = auth.uid());

-- invitations: visible to the team and to the invitee (by email);
-- owners or the invitee can delete (revoke / decline).
drop policy if exists team_invitations_select on public.team_invitations;
create policy team_invitations_select on public.team_invitations for select
  using (
    public.is_team_member(team_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
drop policy if exists team_invitations_delete on public.team_invitations;
create policy team_invitations_delete on public.team_invitations for delete
  using (
    public.is_team_owner(team_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- --------------------------------------------------------------- team RPCs
create or replace function public.create_team(team_name text)
returns public.teams
language plpgsql security definer set search_path = public as $$
declare
  t public.teams;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if coalesce(trim(team_name), '') = '' then
    raise exception 'Team name is required';
  end if;
  insert into teams (name, created_by)
  values (trim(team_name), auth.uid())
  returning * into t;
  insert into team_members (team_id, user_id, role) values (t.id, auth.uid(), 'owner');
  return t;
end $$;

create or replace function public.invite_to_team(t uuid, invite_email text, invite_role text default 'member')
returns public.team_invitations
language plpgsql security definer set search_path = public as $$
declare
  inv public.team_invitations;
  normalized text := lower(trim(invite_email));
begin
  if not public.is_team_owner(t) then
    raise exception 'Only the team owner can invite members';
  end if;
  if normalized !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if invite_role not in ('owner', 'member') then
    raise exception 'Role must be owner or member';
  end if;
  if exists (
    select 1 from team_members m join profiles p on p.id = m.user_id
    where m.team_id = t and lower(p.email) = normalized
  ) then
    raise exception 'That person is already a member of this team';
  end if;

  select * into inv from team_invitations
  where team_id = t and lower(email) = normalized and accepted_at is null
  limit 1;
  if found then
    return inv;
  end if;

  insert into team_invitations (team_id, email, role, invited_by, team_name)
  values (
    t, normalized, invite_role, auth.uid(),
    coalesce((select name from teams where id = t), '')
  )
  returning * into inv;
  return inv;
end $$;

create or replace function public.accept_invitation(invite_token uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  inv public.team_invitations;
begin
  select * into inv from team_invitations
  where token = invite_token
    and accepted_at is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''));
  if not found then
    raise exception 'Invitation not found for your account (was it sent to this email?)';
  end if;

  insert into team_members (team_id, user_id, role)
  values (inv.team_id, auth.uid(), inv.role)
  on conflict (team_id, user_id) do nothing;

  update team_invitations set accepted_at = now() where id = inv.id;
  return inv.team_id;
end $$;

-- Owners can promote members and demote owners (including other owners), but
-- never below one remaining owner.
create or replace function public.set_member_role(t uuid, member uuid, new_role text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  owner_count int;
begin
  if not public.is_team_owner(t) then
    raise exception 'Only a team owner can change roles';
  end if;
  if new_role not in ('owner', 'member') then
    raise exception 'Role must be owner or member';
  end if;
  if not exists (select 1 from team_members where team_id = t and user_id = member) then
    raise exception 'That person is not a member of this team';
  end if;

  if new_role = 'member' then
    select count(*) into owner_count
    from team_members where team_id = t and role = 'owner';
    if owner_count <= 1 and exists (
      select 1 from team_members
      where team_id = t and user_id = member and role = 'owner'
    ) then
      raise exception 'A team needs at least one owner — promote someone else first';
    end if;
  end if;

  update team_members set role = new_role
  where team_id = t and user_id = member;
end $$;

grant execute on function public.create_team(text) to authenticated;
grant execute on function public.invite_to_team(uuid, text, text) to authenticated;
grant execute on function public.accept_invitation(uuid) to authenticated;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;

-- ------------------------------------------------------------- data tables
-- Payloads are stored as jsonb mirroring Parallax's existing shapes, so local
-- and cloud modes share one set of frontend types.

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  data jsonb not null default '{"endpoints": [], "vars": {}}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.collections enable row level security;

create table if not exists public.environments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  base_url text not null default '',
  is_default boolean not null default false,
  variables jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.environments enable row level security;

create table if not exists public.comparison_history (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  data jsonb not null
);
alter table public.comparison_history enable row level security;
create index if not exists idx_comparison_history_team_time
  on public.comparison_history (team_id, created_at desc);

create table if not exists public.request_history (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  summary jsonb not null,
  detail jsonb not null default '{}'
);
alter table public.request_history enable row level security;
create index if not exists idx_request_history_team_time
  on public.request_history (team_id, created_at desc);

-- One policy set per data table: any team member can read and write.
do $$
declare
  tbl text;
begin
  foreach tbl in array array['collections', 'environments', 'comparison_history', 'request_history']
  loop
    execute format('drop policy if exists %I_select on public.%I', tbl, tbl);
    execute format(
      'create policy %I_select on public.%I for select using (public.is_team_member(team_id))',
      tbl, tbl);
    execute format('drop policy if exists %I_insert on public.%I', tbl, tbl);
    execute format(
      'create policy %I_insert on public.%I for insert with check (public.is_team_member(team_id))',
      tbl, tbl);
    execute format('drop policy if exists %I_update on public.%I', tbl, tbl);
    execute format(
      'create policy %I_update on public.%I for update using (public.is_team_member(team_id))',
      tbl, tbl);
    execute format('drop policy if exists %I_delete on public.%I', tbl, tbl);
    execute format(
      'create policy %I_delete on public.%I for delete using (public.is_team_member(team_id))',
      tbl, tbl);
  end loop;
end $$;
