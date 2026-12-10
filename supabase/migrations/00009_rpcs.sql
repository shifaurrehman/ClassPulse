-- 00009_rpcs.sql
-- The 7 canonical RPCs per docs/02-database/RPC_FUNCTIONS.md.
-- All SECURITY DEFINER except class_day_summary (SECURITY INVOKER — AD-15 notes
-- the language deviation). Every function: set search_path = '', fully-qualified
-- references, revoke from public/anon, grant to authenticated.
-- Error convention: raise exception 'classpulse.<code>: <message>' — literal
-- templates, values bound via raise args (never spliced).

-- ============================================================================
-- 1. create_school
-- ============================================================================

create function public.create_school(p_name text, p_timezone text)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school public.schools;
  v_local_date date;
  v_year_start date;
  v_year_end date;
begin
  -- 1. name validation
  if p_name is null or length(trim(p_name)) not between 1 and 100 then
    raise exception 'classpulse.invalid_input: school name must be 1-100 characters';
  end if;

  -- 2. timezone validation (IANA name)
  if p_timezone is null or not exists (
    select 1 from pg_catalog.pg_timezone_names t where t.name = p_timezone
  ) then
    raise exception 'classpulse.invalid_input: unknown timezone: %', p_timezone;
  end if;

  if auth.uid() is null then
    raise exception 'classpulse.forbidden: authentication required';
  end if;

  -- 3-5. school + current academic year + creator's Principal Membership,
  -- one transaction (the function body is one).
  insert into public.schools (name, timezone, created_by)
  values (trim(p_name), p_timezone, auth.uid())
  returning * into v_school;

  -- calendar year of the School's local date (refined AD-03)
  v_local_date := (now() at time zone v_school.timezone)::date;
  v_year_start := date_trunc('year', v_local_date)::date;
  v_year_end   := (v_year_start + interval '1 year' - interval '1 day')::date;

  insert into public.academic_years (school_id, label, starts_on, ends_on, is_current)
  values (v_school.id, to_char(v_local_date, 'YYYY'), v_year_start, v_year_end, true);

  insert into public.school_memberships (school_id, profile_id, role)
  values (v_school.id, auth.uid(), 'principal');

  -- 6.
  return v_school;
end;
$$;

-- ============================================================================
-- 2. create_school_invitation
-- ============================================================================

create function public.create_school_invitation(p_school_id uuid, p_email text)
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
      (school_id, email, token_hash, status, expires_at, created_by)
    values (p_school_id, v_email, v_token_hash, 'pending', v_expires_at, auth.uid())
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

-- ============================================================================
-- 3. accept_school_invitation
-- ============================================================================

create function public.accept_school_invitation(p_token text)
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

  -- 3. expiry. NOTE (AD-16): the row's status cannot be persisted as 'expired'
  --    here — the raise below rolls back the whole function transaction. The
  --    row stays 'pending' with a past expires_at; effective expiry is always
  --    computed from expires_at. The token remains unusable either way.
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

  -- 6. Teacher Membership (idempotent under any interleaving).
  --    ON CONFLICT on the constraint name: a column-list target would be
  --    ambiguous against the OUT parameter `school_id`.
  insert into public.school_memberships (school_id, profile_id, role)
  values (v_inv.school_id, auth.uid(), 'teacher')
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
  select s.id, s.name, 'teacher'::text
  from public.schools s
  where s.id = v_inv.school_id;
end;
$$;

-- ============================================================================
-- 4. assign_teacher_to_class
-- ============================================================================

create function public.assign_teacher_to_class(p_class_id uuid, p_teacher_membership_id uuid)
returns public.teacher_assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class public.classes;
  v_membership public.school_memberships;
  v_assignment public.teacher_assignments;
begin
  -- 1. class exists and is active
  select * into v_class from public.classes c where c.id = p_class_id;
  if not found then
    raise exception 'classpulse.not_found: class not found';
  end if;
  if v_class.archived_at is not null then
    raise exception 'classpulse.class_archived: class is archived';
  end if;

  -- 2. principal of the class's school
  if not public.has_school_role(v_class.school_id, 'principal') then
    raise exception 'classpulse.forbidden: only principals can assign teachers';
  end if;

  -- 3. membership exists and belongs to the same school
  select * into v_membership from public.school_memberships m
  where m.id = p_teacher_membership_id and m.school_id = v_class.school_id;
  if not found then
    raise exception 'classpulse.not_found: teacher membership not found in this School';
  end if;

  -- 4. AD-05: invitations create Teacher Memberships only
  if v_membership.role <> 'teacher' then
    raise exception 'classpulse.not_teacher: memberships with the principal role cannot be assigned to classes';
  end if;

  -- 5. duplicate-active / reactivate-ended (FR-ASSIGN-01)
  select * into v_assignment from public.teacher_assignments ta
  where ta.class_id = p_class_id and ta.membership_id = p_teacher_membership_id
  order by ta.ended_at desc nulls first
  limit 1;

  if found then
    if v_assignment.ended_at is null then
      raise exception 'classpulse.duplicate_assignment: this teacher is already actively assigned to this class';
    end if;
    update public.teacher_assignments set ended_at = null
    where id = v_assignment.id
    returning * into v_assignment;
    return v_assignment;
  end if;

  -- 6.
  insert into public.teacher_assignments (school_id, class_id, membership_id)
  values (v_class.school_id, p_class_id, p_teacher_membership_id)
  returning * into v_assignment;

  return v_assignment;
end;
$$;

-- ============================================================================
-- 5. submit_attendance — the core transaction (AR-01..AR-08)
-- ============================================================================

create function public.submit_attendance(p_class_id uuid, p_session_date date, p_records jsonb)
returns table (session_id uuid, present int, absent int, late int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class public.classes;
  v_timezone text;
  v_session_id uuid;
  v_total int;
  v_distinct int;
  v_roster_count int;
  v_present int;
  v_absent int;
  v_late int;
  v_elem jsonb;
  v_status text;
begin
  -- 1. class exists and is active
  select c.* into v_class
  from public.classes c
  where c.id = p_class_id;
  select s.timezone into v_timezone
  from public.schools s
  where s.id = v_class.school_id;
  if not found then
    raise exception 'classpulse.not_found: class not found';
  end if;
  if v_class.archived_at is not null then
    raise exception 'classpulse.class_archived: class is archived';
  end if;

  -- 2. caller holds an ACTIVE Teacher assignment for this class (AR-07)
  if not exists (
    select 1
    from public.teacher_assignments ta
    join public.school_memberships m on m.id = ta.membership_id
    where ta.class_id = p_class_id
      and ta.ended_at is null
      and m.profile_id = auth.uid()
      and m.role = 'teacher'
  ) then
    raise exception 'classpulse.not_assigned: you are not actively assigned to this class';
  end if;

  -- 3. School-local date (AR-08)
  if p_session_date is distinct from ((now() at time zone v_timezone)::date) then
    raise exception 'classpulse.date_not_today: attendance can only be submitted for the School''s current local date';
  end if;

  -- 4. validate p_records: array of {student_id, status}, valid statuses, no dupes
  if p_records is null or jsonb_typeof(p_records) <> 'array' then
    raise exception 'classpulse.invalid_input: records must be a JSON array of {student_id, status}';
  end if;

  for v_elem in select jsonb_array_elements(p_records) as elem loop
    if jsonb_typeof(v_elem) <> 'object'
       or jsonb_typeof(coalesce(v_elem->'student_id', 'null'::jsonb)) <> 'string'
       or jsonb_typeof(coalesce(v_elem->'status', 'null'::jsonb)) <> 'string' then
      raise exception 'classpulse.invalid_input: each record must be an object with string student_id and status';
    end if;
    v_status := v_elem->>'status';
    if v_status not in ('present', 'absent', 'late') then
      raise exception 'classpulse.invalid_input: invalid attendance status: %', v_status;
    end if;
    begin
      perform (v_elem->>'student_id')::uuid;
    exception
      when invalid_text_representation then
        raise exception 'classpulse.invalid_input: invalid student_id';
    end;
  end loop;

  select count(*), count(distinct e.student_id) into v_total, v_distinct
  from jsonb_to_recordset(p_records) as e(student_id text);
  if v_total <> v_distinct then
    raise exception 'classpulse.invalid_input: duplicate student_id in records';
  end if;

  -- 5. roster set equality (AR-02): no missing, no unknown students
  select count(*) into v_roster_count
  from public.class_students cs
  where cs.class_id = p_class_id and cs.status = 'active';

  if v_total <> v_roster_count
     or exists (
       select 1
       from jsonb_to_recordset(p_records) as e(student_id text)
       where not exists (
         select 1 from public.class_students cs
         where cs.class_id = p_class_id
           and cs.status = 'active'
           and cs.student_id = e.student_id::uuid
       )
     ) then
    raise exception 'classpulse.roster_mismatch: submitted students do not match the active roster';
  end if;

  -- 6. one session per class per date; loser gets a clean error (AR-01/05, NFR-INT-01)
  insert into public.attendance_sessions (school_id, class_id, session_date, submitted_by)
  values (v_class.school_id, p_class_id, p_session_date, auth.uid())
  on conflict (class_id, session_date) do nothing
  returning id into v_session_id;

  if v_session_id is null then
    raise exception 'classpulse.already_submitted: attendance for this class and date has already been submitted';
  end if;

  -- 7. bulk insert records (AR-04: steps 6-7 roll back together)
  insert into public.attendance_records (school_id, session_id, student_id, status)
  select v_class.school_id, v_session_id, e.student_id::uuid, e.status
  from jsonb_to_recordset(p_records) as e(student_id text, status text);

  -- 8.
  select
    count(*) filter (where r.status = 'present'),
    count(*) filter (where r.status = 'absent'),
    count(*) filter (where r.status = 'late')
  into v_present, v_absent, v_late
  from public.attendance_records r
  where r.session_id = v_session_id;

  return query select v_session_id, v_present, v_absent, v_late;
end;
$$;

-- ============================================================================
-- 6. correct_attendance (AR-06, AD-07, AD-08)
-- ============================================================================

create function public.correct_attendance(p_session_id uuid, p_records jsonb, p_note text default null)
returns setof public.attendance_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_distinct int;
  v_elem jsonb;
  v_status text;
begin
  -- 1. session must exist
  if not exists (select 1 from public.attendance_sessions s where s.id = p_session_id) then
    raise exception 'classpulse.not_found: attendance session not found';
  end if;

  -- 2. principal of the session's school (AR-06)
  if not public.has_school_role(
    (select s.school_id from public.attendance_sessions s where s.id = p_session_id), 'principal'
  ) then
    raise exception 'classpulse.forbidden: only principals can correct attendance';
  end if;

  -- 3. validate payload + note
  if p_records is null or jsonb_typeof(p_records) <> 'array' then
    raise exception 'classpulse.invalid_input: records must be a JSON array of {record_id, status}';
  end if;
  if p_note is not null and length(p_note) > 500 then
    raise exception 'classpulse.invalid_input: correction note must be at most 500 characters';
  end if;

  for v_elem in select jsonb_array_elements(p_records) as elem loop
    if jsonb_typeof(v_elem) <> 'object'
       or jsonb_typeof(coalesce(v_elem->'record_id', 'null'::jsonb)) <> 'string'
       or jsonb_typeof(coalesce(v_elem->'status', 'null'::jsonb)) <> 'string' then
      raise exception 'classpulse.invalid_input: each record must be an object with string record_id and status';
    end if;
    v_status := v_elem->>'status';
    if v_status not in ('present', 'absent', 'late') then
      raise exception 'classpulse.invalid_input: invalid attendance status: %', v_status;
    end if;
    begin
      perform (v_elem->>'record_id')::uuid;
    exception
      when invalid_text_representation then
        raise exception 'classpulse.invalid_input: invalid record_id';
    end;
  end loop;

  select count(*), count(distinct e.record_id) into v_total, v_distinct
  from jsonb_to_recordset(p_records) as e(record_id text);
  if v_total <> v_distinct then
    raise exception 'classpulse.invalid_input: duplicate record_id in records';
  end if;

  -- 4. every referenced record must belong to this session
  if exists (
    select 1
    from jsonb_to_recordset(p_records) as e(record_id text)
    where not exists (
      select 1 from public.attendance_records r
      where r.id = e.record_id::uuid and r.session_id = p_session_id
    )
  ) then
    raise exception 'classpulse.not_found: a referenced record does not belong to this session';
  end if;

  -- 5. update only CHANGED rows; stamp audit columns; return them
  return query
  with input as materialized (
    select e.record_id::uuid as record_id, e.status as status
    from jsonb_to_recordset(p_records) as e(record_id text, status text)
  )
  update public.attendance_records r
  set status = i.status,
      corrected_by = auth.uid(),
      corrected_at = now(),
      correction_note = p_note
  from input i
  where r.id = i.record_id
    and r.session_id = p_session_id
    and r.status is distinct from i.status
  returning r.*;

  -- 6. session-level stamp only when something changed
  if found then
    update public.attendance_sessions
    set last_corrected_at = now(), last_corrected_by = auth.uid()
    where id = p_session_id;
  end if;
end;
$$;

-- ============================================================================
-- 7. class_day_summary (read model; SECURITY INVOKER — reads through caller RLS)
--    Implemented as plpgsql to raise classpulse.forbidden (AD-15).
-- ============================================================================

create function public.class_day_summary(p_school_id uuid, p_date date)
returns table (class_id uuid, class_name text, is_submitted boolean,
                total_students int, present_count int, absent_count int,
                late_count int, submitted_at timestamptz)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.forbidden: you are not a member of this School';
  end if;

  return query
  select c.id,
         c.name,
         (sess.id is not null) as is_submitted,
         coalesce(roster.total, 0)::int,
         recs.present_count::int,
         recs.absent_count::int,
         recs.late_count::int,
         sess.submitted_at
  from public.classes c
  left join public.attendance_sessions sess
    on sess.class_id = c.id and sess.session_date = p_date
  left join lateral (
    select count(*) as total
    from public.class_students cs
    where cs.class_id = c.id and cs.status = 'active'
  ) roster on true
  left join lateral (
    select count(*) filter (where r.status = 'present') as present_count,
           count(*) filter (where r.status = 'absent') as absent_count,
           count(*) filter (where r.status = 'late') as late_count
    from public.attendance_records r
    where r.session_id = sess.id
  ) recs on sess.id is not null
  where c.school_id = p_school_id
    and c.archived_at is null
  order by is_submitted asc, c.name asc;
end;
$$;

-- ============================================================================
-- Grants (RLS_POLICIES §6)
-- ============================================================================

revoke all on function public.create_school(text, text) from public, anon;
revoke all on function public.create_school_invitation(uuid, text) from public, anon;
revoke all on function public.accept_school_invitation(text) from public, anon;
revoke all on function public.assign_teacher_to_class(uuid, uuid) from public, anon;
revoke all on function public.submit_attendance(uuid, date, jsonb) from public, anon;
revoke all on function public.correct_attendance(uuid, jsonb, text) from public, anon;
revoke all on function public.class_day_summary(uuid, date) from public, anon;

grant execute on function public.create_school(text, text) to authenticated;
grant execute on function public.create_school_invitation(uuid, text) to authenticated;
grant execute on function public.accept_school_invitation(text) to authenticated;
grant execute on function public.assign_teacher_to_class(uuid, uuid) to authenticated;
grant execute on function public.submit_attendance(uuid, date, jsonb) to authenticated;
grant execute on function public.correct_attendance(uuid, jsonb, text) to authenticated;
grant execute on function public.class_day_summary(uuid, date) to authenticated;
