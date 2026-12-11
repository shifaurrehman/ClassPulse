-- 00010_teacher_attendance.sql
-- Vice Principal role + Teacher attendance (AD-18, AD-19 — registered in
-- 00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md before this migration).
--
--   1. school_memberships.role gains 'vice_principal'
--   2. school_invitations gains role ('teacher' | 'vice_principal')
--   3. teacher_attendance_sessions / teacher_attendance_records (mirrors the
--      student attendance integrity model: one session per School per
--      school-local date, one record per teacher Membership, RPC-only writes)
--   4. create_school_invitation gains p_role (default 'teacher')
--   5. accept_school_invitation creates the Membership with invitation.role
--   6. submit_teacher_attendance (canonical RPC #8)

-- 1. role enum ------------------------------------------------------------
alter table public.school_memberships
  drop constraint cq_school_memberships_role;

alter table public.school_memberships
  add constraint cq_school_memberships_role
  check (role in ('principal', 'vice_principal', 'teacher'));

-- 2. invitation role ------------------------------------------------------
alter table public.school_invitations
  add column role text not null default 'teacher'
  constraint cq_school_invitations_role check (role in ('teacher', 'vice_principal'));

-- 3a. sessions ------------------------------------------------------------
create table public.teacher_attendance_sessions (
  id uuid not null default gen_random_uuid() constraint pk_teacher_attendance_sessions primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  session_date date not null,
  submitted_at timestamptz not null default now(),
  submitted_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- AD-19: exactly one session per School per date
  constraint uq_teacher_attendance_sessions_school_date unique (school_id, session_date),
  constraint uq_teacher_attendance_sessions_id_school unique (id, school_id)
);

create trigger tg_teacher_attendance_sessions_updated_at before update on public.teacher_attendance_sessions
  for each row execute function public.touch_updated_at();

-- 3b. records -------------------------------------------------------------
create table public.teacher_attendance_records (
  id uuid not null default gen_random_uuid() constraint pk_teacher_attendance_records primary key,
  session_id uuid not null,
  school_id uuid not null references public.schools (id) on delete cascade,
  membership_id uuid not null,
  status text not null constraint cq_teacher_attendance_records_status
    check (status in ('present', 'absent', 'late')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- R-07 analogue: one record per teacher Membership per session. No
  -- correction columns in v1 (AD-19: a submitted day is immutable).
  constraint uq_teacher_attendance_records_session_membership unique (session_id, membership_id),
  constraint uq_teacher_attendance_records_id_school unique (id, school_id),
  foreign key (session_id, school_id)
    references public.teacher_attendance_sessions (id, school_id) on delete cascade,
  foreign key (membership_id, school_id)
    references public.school_memberships (id, school_id) on delete cascade
);

create index ix_teacher_attendance_records_session on public.teacher_attendance_records (session_id);

create trigger tg_teacher_attendance_records_updated_at before update on public.teacher_attendance_records
  for each row execute function public.touch_updated_at();

-- 3c. RLS + hardening (member visibility, zero client write path) --------
alter table public.teacher_attendance_sessions enable row level security;
alter table public.teacher_attendance_records enable row level security;

create policy teacher_attendance_sessions_select_member on public.teacher_attendance_sessions
  for select to authenticated
  using (public.is_school_member(school_id));

create policy teacher_attendance_records_select_member on public.teacher_attendance_records
  for select to authenticated
  using (public.is_school_member(school_id));

-- Hardening below RLS: zero write route for clients, even if a policy were
-- added later without intent (mirrors 00008 / AR-10 / DD-10).
revoke insert, update, delete on public.teacher_attendance_sessions from authenticated;
revoke insert, update, delete on public.teacher_attendance_records from authenticated;

-- 4. create_school_invitation gains p_role --------------------------------
-- Different arg list => overload, so drop the 2-arg version explicitly.
drop function public.create_school_invitation(uuid, text);

create function public.create_school_invitation(p_school_id uuid, p_email text, p_role text default 'teacher')
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation_id uuid;
  v_token text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_email text;
  v_role text;
  v_constraint text;
begin
  -- 1. principal of the school (not_found when invisible to caller)
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.not_found: school not found';
  end if;
  if not public.has_school_role(p_school_id, 'principal') then
    raise exception 'classpulse.forbidden: only principals can invite teachers';
  end if;

  -- 2. normalize + validate email
  v_email := lower(trim(coalesce(p_email, '')));
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'classpulse.invalid_input: invalid email address';
  end if;

  -- 2b. invitation role (AD-18)
  v_role := lower(trim(coalesce(p_role, 'teacher')));
  if v_role not in ('teacher', 'vice_principal') then
    raise exception 'classpulse.invalid_input: invitation role must be teacher or vice_principal';
  end if;

  -- 3. already a member?
  if exists (
    select 1
    from public.school_memberships m
    join public.profiles p on p.id = m.profile_id
    where m.school_id = p_school_id and p.email = v_email
  ) then
    raise exception 'classpulse.already_member: this email already holds a Membership in the School';
  end if;

  -- 4. opaque URL-safe token, >= 128 bits (32 bytes)
  v_token := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_');
  v_token := regexp_replace(v_token, '=+$', '');

  -- 5. hash at rest; 7-day expiry (AD-06)
  v_token_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');
  v_expires_at := now() + interval '7 days';

  begin
    insert into public.school_invitations
      (school_id, email, role, token_hash, status, expires_at, created_by)
    values (p_school_id, v_email, v_role, v_token_hash, 'pending', v_expires_at, auth.uid())
    returning id into v_invitation_id;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = CONSTRAINT_NAME;
      if v_constraint = 'uq_school_invitations_pending_email' then
        raise exception 'classpulse.invalid_input: an invitation is already pending for this email';
      else
        raise;
      end if;
  end;

  -- 6. raw token exists only in this response
  return query select v_invitation_id, v_token, v_expires_at;
end;
$$;

revoke all on function public.create_school_invitation(uuid, text, text) from public, anon;
grant execute on function public.create_school_invitation(uuid, text, text) to authenticated;

-- 5. accept_school_invitation honors the invitation's role ---------------
create or replace function public.accept_school_invitation(p_token text)
returns table (school_id uuid, school_name text, role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv record;
  v_auth_email text;
  v_profile_email text;
  v_hash text;
  v_claimed boolean;
begin
  if auth.uid() is null then
    raise exception 'classpulse.forbidden: authentication required';
  end if;

  -- authoritative email: live auth email, falling back to the profiles copy
  select lower(u.email) into v_auth_email from auth.users u where u.id = auth.uid();
  select p.email into v_profile_email from public.profiles p where p.id = auth.uid();
  if v_auth_email is null then
    v_auth_email := v_profile_email;
  end if;

  -- 1. lookup by hash
  if p_token is null then
    raise exception 'classpulse.invitation_invalid: unknown or already used token';
  end if;
  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
  select * into v_inv from public.school_invitations i where i.token_hash = v_hash;
  if not found then
    raise exception 'classpulse.invitation_invalid: unknown or already used token';
  end if;

  -- 2. must be pending
  if v_inv.status <> 'pending' then
    raise exception 'classpulse.invitation_invalid: unknown or already used token';
  end if;

  -- 3. expiry (AD-16: status stays 'pending' with a past expires_at)
  if now() > v_inv.expires_at then
    raise exception 'classpulse.invitation_expired: this invitation has expired';
  end if;

  -- 4. only the invited address may accept (FR-TEACHER-03)
  if v_auth_email is null or v_auth_email <> v_inv.email then
    raise exception 'classpulse.email_mismatch: this invitation was sent to a different email address';
  end if;

  -- 5. atomic claim; concurrent loser re-reads and continues if now accepted
  update public.school_invitations
  set status = 'accepted', accepted_at = now(), accepted_by = auth.uid()
  where id = v_inv.id and status = 'pending';
  v_claimed := found;

  if not v_claimed then
    select status, accepted_by into v_inv.status, v_inv.accepted_by
    from public.school_invitations where id = v_inv.id;
    if v_inv.status <> 'accepted' then
      raise exception 'classpulse.invitation_invalid: unknown or already used token';
    end if;
  end if;

  -- 6. Membership with the invitation's role (AD-18), idempotent under any
  --    interleaving. ON CONFLICT on the constraint name: a column-list target
  --    would be ambiguous against the OUT parameter `school_id`.
  insert into public.school_memberships (school_id, profile_id, role)
  values (v_inv.school_id, auth.uid(), v_inv.role)
  on conflict on constraint uq_school_memberships_school_profile do nothing;

  -- 7. best-effort refresh of profiles.email if the auth email changed
  begin
    update public.profiles set email = v_auth_email
    where id = auth.uid() and email <> v_auth_email;
  exception
    when unique_violation then null;  -- leave stale rather than fail acceptance
  end;

  -- 8.
  return query
  select s.id, s.name, v_inv.role
  from public.schools s
  where s.id = v_inv.school_id;
end;
$$;

-- 6. submit_teacher_attendance (canonical RPC #8 — AD-19) ----------------
create function public.submit_teacher_attendance(p_school_id uuid, p_records jsonb)
returns table (session_id uuid, present int, absent int, late int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_today date;
  v_total int;
  v_distinct int;
  v_elem jsonb;
  v_membership_id uuid;
  v_status text;
  v_session_id uuid;
begin
  -- 1. school exists and caller is a member (not_found when invisible)
  if not exists (select 1 from public.schools s where s.id = p_school_id) then
    raise exception 'classpulse.not_found: school not found';
  end if;

  -- 2. vice_principal or principal of the school (AD-18)
  if not (
    public.has_school_role(p_school_id, 'vice_principal')
    or public.has_school_role(p_school_id, 'principal')
  ) then
    raise exception 'classpulse.forbidden: only vice principals or principals can submit teacher attendance';
  end if;

  -- 3. School-local date is authoritative and derived server-side (AR-08)
  select s.timezone into v_timezone from public.schools s where s.id = p_school_id;
  v_today := (now() at time zone v_timezone)::date;

  -- 4. validate records
  if jsonb_typeof(p_records) <> 'array' then
    raise exception 'classpulse.invalid_input: records must be a JSON array of {membership_id, status}';
  end if;
  v_total := jsonb_array_length(p_records);
  if v_total = 0 then
    raise exception 'classpulse.invalid_input: records must be a JSON array of {membership_id, status}';
  end if;
  select count(distinct value->>'membership_id') into v_distinct from jsonb_array_elements(p_records);
  if v_distinct <> v_total then
    raise exception 'classpulse.invalid_input: duplicate membership_id in records';
  end if;
  for v_elem in select * from jsonb_array_elements(p_records) loop
    v_membership_id := nullif(v_elem->>'membership_id', '')::uuid;
    v_status := v_elem->>'status';
    if v_membership_id is null or v_status is null or v_status not in ('present', 'absent', 'late') then
      raise exception 'classpulse.invalid_input: each record must be an object with membership_id and a valid status';
    end if;
  end loop;

  -- 5. roster: ALL teacher memberships of the school; sets must be equal
  if (
    select count(*)
    from public.school_memberships m
    where m.school_id = p_school_id and m.role = 'teacher'
  ) <> v_total
  or exists (
    select 1
    from jsonb_array_elements(p_records) e
    where not exists (
      select 1 from public.school_memberships m
      where m.id = (e->>'membership_id')::uuid
        and m.school_id = p_school_id
        and m.role = 'teacher'
    )
  ) then
    raise exception 'classpulse.roster_mismatch: submitted teachers do not match the School''s teacher roster';
  end if;

  -- 6. one session per school per day, atomically claimed (AD-19)
  insert into public.teacher_attendance_sessions (school_id, session_date, submitted_by)
  values (p_school_id, v_today, auth.uid())
  on conflict (school_id, session_date) do nothing
  returning id into v_session_id;

  if v_session_id is null then
    raise exception 'classpulse.already_submitted: teacher attendance for this School and date has already been submitted';
  end if;

  -- 7. bulk-insert one record per roster entry
  insert into public.teacher_attendance_records (session_id, school_id, membership_id, status)
  select v_session_id, p_school_id, (e->>'membership_id')::uuid, e->>'status'
  from jsonb_array_elements(p_records) e;

  -- 8.
  return query select
    v_session_id,
    (select count(*) from public.teacher_attendance_records r where r.session_id = v_session_id and r.status = 'present')::int,
    (select count(*) from public.teacher_attendance_records r where r.session_id = v_session_id and r.status = 'absent')::int,
    (select count(*) from public.teacher_attendance_records r where r.session_id = v_session_id and r.status = 'late')::int;
end;
$$;

revoke all on function public.submit_teacher_attendance(uuid, jsonb) from public, anon;
grant execute on function public.submit_teacher_attendance(uuid, jsonb) to authenticated;
