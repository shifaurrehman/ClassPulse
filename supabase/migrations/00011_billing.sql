-- 00011_billing.sql
-- Billing foundation (AD-24 / F20 — registered in
-- 00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md before this migration).
--
--   1. school_subscriptions: one row per School, trial auto-created by
--      create_school; stored status is facts only (trialing|active|canceled) —
--      past_due/blocked are ALWAYS derived.
--   2. school_invoices: manual collection records (pending|paid|void).
--   3. helper school_is_blocked (pure; used by the submission gates).
--   4. canonical RPC #9 select_school_plan, #10 school_billing_status
--      (read-model that also performs lazy single-step rollover; no cron).
--   5. create_school gains the auto-trial insert.
--   6. submit_attendance + submit_teacher_attendance gain the billing gate
--      (classpulse.school_blocked — submissions only; reads/management never
--      blocked, NFR-INT-02).

-- 1. subscriptions ----------------------------------------------------------

create table public.school_subscriptions (
  id uuid not null default gen_random_uuid() constraint pk_school_subscriptions primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  seats integer,
  billing_cycle text constraint cq_school_subscriptions_cycle
    check (billing_cycle in ('monthly', 'annual')),
  price_per_student numeric(10, 2) not null default 10.00
    constraint cq_school_subscriptions_price check (price_per_student > 0),
  status text not null default 'trialing' constraint cq_school_subscriptions_status
    check (status in ('trialing', 'active', 'canceled')),
  trial_ends_at timestamptz,
  period_start date,
  period_end date,
  grace_days integer not null default 10
    constraint cq_school_subscriptions_grace check (grace_days between 0 and 60),
  canceled_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- one subscription row per School, ever
  constraint uq_school_subscriptions_school unique (school_id),
  constraint cq_school_subscriptions_period check (
    (period_start is null and period_end is null) or (period_end >= period_start)
  )
);

create trigger tg_school_subscriptions_updated_at before update on public.school_subscriptions
  for each row execute function public.touch_updated_at();

-- 2. invoices ----------------------------------------------------------------

create table public.school_invoices (
  id uuid not null default gen_random_uuid() constraint pk_school_invoices primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  seats integer not null constraint cq_school_invoices_seats check (seats > 0),
  billing_cycle text not null constraint cq_school_invoices_cycle
    check (billing_cycle in ('monthly', 'annual')),
  period_start date not null,
  period_end date not null,
  amount numeric(12, 2) not null constraint cq_school_invoices_amount check (amount >= 0),
  status text not null default 'pending' constraint cq_school_invoices_status
    check (status in ('pending', 'paid', 'void')),
  due_date date not null,
  paid_at timestamptz,
  paid_amount numeric(12, 2),
  payment_method text constraint cq_school_invoices_method
    check (payment_method in ('bank_transfer', 'cash', 'other')),
  note text constraint cq_school_invoices_note_len check (note is null or length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- idempotent lazy rollover: one invoice per period start
  constraint uq_school_invoices_school_period unique (school_id, period_start),
  constraint cq_school_invoices_period check (period_end >= period_start)
);

create index ix_school_invoices_school on public.school_invoices (school_id, created_at desc);

create trigger tg_school_invoices_updated_at before update on public.school_invoices
  for each row execute function public.touch_updated_at();

-- 3. pure state helper ---------------------------------------------------------

-- Blocked (submissions only) when: canceled; or the trial expired more than
-- grace_days ago with no plan period; or today is beyond every PAID period's
-- end + grace_days (no paid period covers today). Pure — never mutates.
create function public.school_is_blocked(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when sub.status = 'canceled' then true
      when sub.status = 'trialing' then
        now() > sub.trial_ends_at + make_interval(days => sub.grace_days)
      when sub.status = 'active' then
        -- current period's invoice is pending and past its due date, OR the
        -- paid period ended long ago with nothing covering today (mirrors
        -- school_billing_status exactly)
        exists (
          select 1 from public.school_invoices inv
          where inv.school_id = p_school_id
            and inv.period_start = sub.period_start
            and inv.status = 'pending'
            and current_date > inv.due_date
        )
        or (
          not exists (
            select 1 from public.school_invoices inv
            where inv.school_id = p_school_id
              and inv.status = 'paid'
              and current_date between inv.period_start and inv.period_end
          )
          and current_date > coalesce(sub.period_end, current_date) + sub.grace_days
        )
      else false
    end
  from public.school_subscriptions sub
  where sub.school_id = p_school_id
$$;

-- 4a. select_school_plan (canonical RPC #9) ------------------------------------

create function public.select_school_plan(p_school_id uuid, p_seats integer, p_billing_cycle text)
returns public.school_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.school_subscriptions;
  v_today date;
  v_period_end date;
  v_amount numeric(12, 2);
  v_due date;
begin
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.not_found: school not found';
  end if;
  if not public.has_school_role(p_school_id, 'principal') then
    raise exception 'classpulse.forbidden: only principals can manage the plan';
  end if;

  if p_seats is null or p_seats not between 1 and 5000
     or p_billing_cycle not in ('monthly', 'annual') then
    raise exception 'classpulse.invalid_plan: seats must be 1-5000 and the cycle monthly or annual';
  end if;

  select * into v_sub from public.school_subscriptions
  where school_id = p_school_id;
  if not found then
    raise exception 'classpulse.not_found: subscription not found';
  end if;
  if v_sub.status = 'canceled' then
    raise exception 'classpulse.invalid_plan: this subscription is canceled — contact support';
  end if;

  -- The new period starts on the School's current local date.
  select ((now() at time zone s.timezone)::date) into v_today
  from public.schools s where s.id = p_school_id;

  v_period_end := (v_today
    + (case when p_billing_cycle = 'annual' then interval '1 year' else interval '1 month' end)
    - interval '1 day')::date;
  v_amount := p_seats * v_sub.price_per_student
    * (case when p_billing_cycle = 'annual' then 10 else 1 end);
  v_due := v_today + v_sub.grace_days;

  update public.school_subscriptions
  set seats = p_seats,
      billing_cycle = p_billing_cycle,
      status = 'active',
      period_start = v_today,
      period_end = v_period_end
  where school_id = p_school_id
  returning * into v_sub;

  -- One invoice per period start. Re-selecting on the same day updates the
  -- still-pending invoice; changing a paid period is rejected.
  insert into public.school_invoices
    (school_id, seats, billing_cycle, period_start, period_end, amount, due_date, created_by)
  values
    (p_school_id, p_seats, p_billing_cycle, v_today, v_period_end, v_amount, v_due, auth.uid())
  on conflict (school_id, period_start) do update
    set seats = excluded.seats,
        billing_cycle = excluded.billing_cycle,
        period_end = excluded.period_end,
        amount = excluded.amount,
        due_date = excluded.due_date
    where public.school_invoices.status = 'pending';

  if not found then
    raise exception 'classpulse.invalid_plan: the invoice for the current period is already paid';
  end if;

  return v_sub;
end;
$$;

-- 4b. school_billing_status (canonical RPC #10) --------------------------------

create function public.school_billing_status(p_school_id uuid)
returns table (
  school_id uuid,
  state text,
  days_remaining integer,
  seats integer,
  billing_cycle text,
  price_per_student numeric,
  grace_days integer,
  trial_ends_at timestamptz,
  period_start date,
  period_end date,
  current_invoice jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r_sub public.school_subscriptions;
  r_inv public.school_invoices;
  v_state text;
  v_days integer;
  v_next_start date;
  v_next_end date;
begin
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.forbidden: you are not a member of this School';
  end if;

  -- NOTE: OUT parameters share names with columns — every reference below
  -- is table-aliased to stay unambiguous.
  select sub.* into r_sub from public.school_subscriptions sub
  where sub.school_id = p_school_id;
  if not found then
    return query select p_school_id, 'none', null::integer, null, null, 10.00, 10,
      null::timestamptz, null::date, null::date, null::jsonb;
    return;
  end if;

  -- Lazy single-step rollover: previous period paid and ended → advance one
  -- cycle, issue the next pending invoice (idempotent). No cron (BD-06);
  -- long absence is handled by the blocked rule instead.
  if r_sub.status = 'active' and r_sub.period_end < current_date then
    select inv.* into r_inv from public.school_invoices inv
    where inv.school_id = p_school_id and inv.period_start = r_sub.period_start;
    if found and r_inv.status = 'paid' then
      v_next_start := r_sub.period_end + 1;
      v_next_end := (v_next_start
        + (case when r_sub.billing_cycle = 'annual' then interval '1 year' else interval '1 month' end)
        - interval '1 day')::date;
      update public.school_subscriptions upd
      set period_start = v_next_start, period_end = v_next_end
      where upd.school_id = p_school_id
      returning upd.* into r_sub;
      insert into public.school_invoices
        (school_id, seats, billing_cycle, period_start, period_end, amount, due_date)
      values
        (p_school_id, r_sub.seats, r_sub.billing_cycle, v_next_start, v_next_end,
         r_sub.seats * r_sub.price_per_student
           * (case when r_sub.billing_cycle = 'annual' then 10 else 1 end),
         v_next_start + r_sub.grace_days)
      -- constraint name, not a column list: OUT params shadow column names
      on conflict on constraint uq_school_invoices_school_period do nothing;
    end if;
  end if;

  select inv.* into r_inv from public.school_invoices inv
  where inv.school_id = p_school_id
  order by inv.period_start desc
  limit 1;

  if r_sub.status = 'canceled' then
    v_state := 'blocked'; v_days := 0;
  elsif r_sub.status = 'trialing' then
    if now() <= r_sub.trial_ends_at then
      v_state := 'trialing';
      v_days := greatest(ceil(extract(epoch from (r_sub.trial_ends_at - now())) / 86400)::int, 0);
    elsif now() <= r_sub.trial_ends_at + make_interval(days => r_sub.grace_days) then
      v_state := 'trial_grace';
      v_days := greatest(
        ceil(extract(epoch from (r_sub.trial_ends_at + make_interval(days => r_sub.grace_days) - now())) / 86400)::int, 0);
    else
      v_state := 'blocked'; v_days := 0;
    end if;
  else -- active
    if r_inv.id is null then
      v_state := 'past_due'; v_days := null;
    elsif r_inv.status = 'paid' and current_date <= r_inv.period_end then
      v_state := 'active';
      v_days := (r_inv.period_end - current_date);
    elsif r_inv.status = 'paid' and current_date > r_inv.period_end then
      v_state := 'active';
      v_days := greatest(r_sub.grace_days - (current_date - r_sub.period_end), 0);
    elsif current_date <= r_inv.due_date then
      v_state := 'past_due';
      v_days := (r_inv.due_date - current_date);
    else
      v_state := 'blocked'; v_days := 0;
    end if;
  end if;

  return query select
    p_school_id,
    v_state,
    v_days,
    r_sub.seats,
    r_sub.billing_cycle,
    r_sub.price_per_student,
    r_sub.grace_days,
    r_sub.trial_ends_at,
    r_sub.period_start,
    r_sub.period_end,
    case when r_inv.id is null then null else jsonb_build_object(
      'id', r_inv.id, 'amount', r_inv.amount, 'status', r_inv.status, 'due_date', r_inv.due_date,
      'period_start', r_inv.period_start, 'period_end', r_inv.period_end
    ) end;
end;
$$;

-- 5. create_school auto-creates the trial subscription -------------------------

create or replace function public.create_school(p_name text, p_timezone text)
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
  if p_name is null or length(trim(p_name)) not between 1 and 100 then
    raise exception 'classpulse.invalid_input: school name must be 1-100 characters';
  end if;

  if p_timezone is null or not exists (
    select 1 from pg_catalog.pg_timezone_names t where t.name = p_timezone
  ) then
    raise exception 'classpulse.invalid_input: unknown timezone: %', p_timezone;
  end if;

  if auth.uid() is null then
    raise exception 'classpulse.forbidden: authentication required';
  end if;

  insert into public.schools (name, timezone, created_by)
  values (trim(p_name), p_timezone, auth.uid())
  returning * into v_school;

  v_local_date := (now() at time zone v_school.timezone)::date;
  v_year_start := date_trunc('year', v_local_date)::date;
  v_year_end   := (v_year_start + interval '1 year' - interval '1 day')::date;

  insert into public.academic_years (school_id, label, starts_on, ends_on, is_current)
  values (v_school.id, to_char(v_local_date, 'YYYY'), v_year_start, v_year_end, true);

  insert into public.school_memberships (school_id, profile_id, role)
  values (v_school.id, auth.uid(), 'principal');

  -- AD-24: every School starts on a 30-day trial.
  insert into public.school_subscriptions (school_id, status, trial_ends_at, created_by)
  values (v_school.id, 'trialing', now() + interval '30 days', auth.uid());

  return v_school;
end;
$$;

-- 6. submission gates -------------------------------------------------------------

create or replace function public.submit_attendance(p_class_id uuid, p_session_date date, p_records jsonb)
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
  select c.* into v_class from public.classes c where c.id = p_class_id;
  if not found then
    raise exception 'classpulse.not_found: class not found';
  end if;
  if v_class.archived_at is not null then
    raise exception 'classpulse.class_archived: class is archived';
  end if;

  -- AD-24 billing gate: submissions only; reads and management writes never block.
  if public.school_is_blocked(v_class.school_id) then
    raise exception 'classpulse.school_blocked: attendance submission is blocked while payment is pending';
  end if;

  select s.timezone into v_timezone from public.schools s where s.id = v_class.school_id;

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

  if p_session_date is distinct from ((now() at time zone v_timezone)::date) then
    raise exception 'classpulse.date_not_today: attendance can only be submitted for the School''s current local date';
  end if;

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

  insert into public.attendance_sessions (school_id, class_id, session_date, submitted_by)
  values (v_class.school_id, p_class_id, p_session_date, auth.uid())
  on conflict (class_id, session_date) do nothing
  returning id into v_session_id;

  if v_session_id is null then
    raise exception 'classpulse.already_submitted: attendance for this class and date has already been submitted';
  end if;

  insert into public.attendance_records (school_id, session_id, student_id, status)
  select v_class.school_id, v_session_id, e.student_id::uuid, e.status
  from jsonb_to_recordset(p_records) as e(student_id text, status text);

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

create or replace function public.submit_teacher_attendance(p_school_id uuid, p_records jsonb)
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

  -- 2.5 AD-24 billing gate: submissions only; reads never block.
  if public.school_is_blocked(p_school_id) then
    raise exception 'classpulse.school_blocked: attendance submission is blocked while payment is pending';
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

  -- 8. counts
  return query
  select v_session_id,
         (select count(*)::int from public.teacher_attendance_records r where r.session_id = v_session_id and r.status = 'present'),
         (select count(*)::int from public.teacher_attendance_records r where r.session_id = v_session_id and r.status = 'absent'),
         (select count(*)::int from public.teacher_attendance_records r where r.session_id = v_session_id and r.status = 'late');
end;
$$;

-- RLS: member read-only on both tables — writes happen only inside the RPCs
-- (select_school_plan, lazy rollover) and operator-side payment recording.

alter table public.school_subscriptions enable row level security;

create policy school_subscriptions_select_member on public.school_subscriptions
  for select to authenticated
  using (public.is_school_member(school_subscriptions.school_id));

alter table public.school_invoices enable row level security;

create policy school_invoices_select_member on public.school_invoices
  for select to authenticated
  using (public.is_school_member(school_invoices.school_id));

-- Hardening below RLS: zero client write route.
revoke insert, update, delete on public.school_subscriptions from authenticated;
revoke insert, update, delete on public.school_invoices from authenticated;

-- Grants (helpers + the two new canonical RPCs; replaced functions keep
-- their existing grants, but restate for safety on fresh environments).
revoke all on function public.school_is_blocked(uuid) from public, anon;
grant execute on function public.school_is_blocked(uuid) to authenticated;

revoke all on function public.select_school_plan(uuid, integer, text) from public, anon;
grant execute on function public.select_school_plan(uuid, integer, text) to authenticated;

revoke all on function public.school_billing_status(uuid) from public, anon;
grant execute on function public.school_billing_status(uuid) to authenticated;
