-- 00005_invitations.sql
-- school_invitations + constraints + status-transition guard + RLS + column grant.

create table public.school_invitations (
  id uuid not null default gen_random_uuid() constraint pk_school_invitations primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  email text not null constraint cq_school_invitations_email_len
    check (length(trim(email)) > 0),
  token_hash text not null,
  status text not null default 'pending' constraint cq_school_invitations_status
    check (status in ('pending', 'accepted', 'expired', 'revoked')),
  expires_at timestamptz not null,
  email_sent_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete cascade,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_school_invitations_token_hash unique (token_hash)
);

-- R-08: one pending invitation per (school, email)
create unique index uq_school_invitations_pending_email
  on public.school_invitations (school_id, email) where status = 'pending';

create index ix_school_invitations_school_pending
  on public.school_invitations (school_id) where status = 'pending';

create trigger tg_school_invitations_updated_at before update on public.school_invitations
  for each row execute function public.touch_updated_at();

-- Guard: clients may only revoke a pending invitation (pending → revoked);
-- pending → accepted / expired happen server-side only (SECURITY DEFINER RPCs);
-- terminal states are immutable. Same-status updates (e.g. email_sent_at stamp
-- on a pending row) pass through.
create function public.guard_school_invitations_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if old.status <> 'pending' then
    raise exception 'classpulse.invalid_transition: invitation is %, terminal states are immutable', old.status
      using errcode = 'check_violation';
  end if;

  if current_user in ('authenticated', 'anon') and new.status <> 'revoked' then
    raise exception 'classpulse.forbidden: clients may only revoke pending invitations'
      using errcode = 'insufficient_privilege';
  end if;

  if new.status not in ('accepted', 'expired', 'revoked') then
    raise exception 'classpulse.invalid_transition: invalid target status %', new.status
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger tg_school_invitations_status_transition
  before update of status on public.school_invitations
  for each row execute function public.guard_school_invitations_status();

-- RLS -----------------------------------------------------------------------

alter table public.school_invitations enable row level security;

create policy school_invitations_select_principal on public.school_invitations
  for select to authenticated
  using (public.has_school_role(school_invitations.school_id, 'principal'));
-- No INSERT policy: create_school_invitation RPC only.

-- Hardening below RLS: revocation is the only client-touchable write —
-- status column only, trigger-guarded.
revoke insert, update, delete on public.school_invitations from authenticated;
grant update (status) on public.school_invitations to authenticated;
