-- 00012_fees.sql
-- School-side fees foundation (F21 Phase A / AD-28 — registered in
-- 00-foundation/GLOSSARY.md's planned registry and ASSUMPTIONS_AND_CONSTRAINTS
-- (AD-28) before this migration existed).
--
--   1. fee_heads: named per-School fee head (tuition, admission, exam…) with
--      a period type and default amount; archivable, never deleted.
--   2. fee_assignments: head × class × academic year with an explicit amount
--      (the per-class fee structure). Unique triple.
--   3. student_fee_invoices: one invoice per actively-enrolled student per
--      period key. `amount` is a snapshot at issue time; `paid_amount` is
--      maintained by record_fee_payment (derived from payments, stored for
--      read speed); status is pending|void — PAID IS DERIVED, NEVER STORED.
--   4. fee_payments: append-only manual collection records (cash/bank) with
--      recorded-by attribution. Never updated or deleted; a misrecording is
--      corrected with an offsetting entry + note (AD-28 stance).
--
-- Registered stances (AD-28): school-side fees are a SEPARATE domain from
-- the SaaS subscription (AD-24) — zero interaction with the billing ladder.
-- Fees are REPORTING-ONLY: no fee state gates any capability. Fee surfaces
-- are principal/VP only — teachers are denied at the RLS layer entirely.
--
--   5. canonical RPCs #11 issue_fee_invoices (idempotent per student×period),
--      #12 record_fee_payment (append + paid refresh), #13 fee_invoices_read
--      (read-model; defaulter reporting derives from it — nothing about
--      default is stored).

-- 1. fee heads --------------------------------------------------------------

create table public.fee_heads (
  id uuid not null default gen_random_uuid() constraint pk_fee_heads primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null constraint cq_fee_heads_name_len
    check (length(trim(name)) between 1 and 80),
  period text not null constraint cq_fee_heads_period
    check (period in ('monthly', 'term', 'one_time')),
  default_amount numeric(12, 2) not null default 0
    constraint cq_fee_heads_amount check (default_amount >= 0),
  archived_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- one live-or-archived head per name per School (re-creating an archived
  -- name is an unarchive, not a second row)
  constraint uq_fee_heads_school_name unique (school_id, name),
  -- composite-FK target for fee_assignments (same-School binding)
  constraint uq_fee_heads_id_school unique (id, school_id)
);

create index ix_fee_heads_school on public.fee_heads (school_id);

create trigger tg_fee_heads_updated_at before update on public.fee_heads
  for each row execute function public.touch_updated_at();

-- 2. fee assignments ----------------------------------------------------------

create table public.fee_assignments (
  id uuid not null default gen_random_uuid() constraint pk_fee_assignments primary key,
  school_id uuid not null,
  fee_head_id uuid not null,
  class_id uuid not null,
  academic_year_id uuid not null,
  amount numeric(12, 2) not null constraint cq_fee_assignments_amount check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_fee_assignments_id_school unique (id, school_id),
  -- one amount per head × class × year (GLOSSARY planned registry)
  constraint uq_fee_assign_head_class_year unique (fee_head_id, class_id, academic_year_id),
  -- composite FKs bind every reference to the SAME School's tenant entities
  constraint fk_fee_assignments_head
    foreign key (fee_head_id, school_id) references public.fee_heads (id, school_id) on delete cascade,
  constraint fk_fee_assignments_class
    foreign key (class_id, school_id) references public.classes (id, school_id) on delete cascade,
  constraint fk_fee_assignments_year
    foreign key (academic_year_id, school_id) references public.academic_years (id, school_id) on delete cascade
);

create index ix_fee_assignments_class_year on public.fee_assignments (class_id, academic_year_id);

create trigger tg_fee_assignments_updated_at before update on public.fee_assignments
  for each row execute function public.touch_updated_at();

-- 3. student fee invoices ------------------------------------------------------

create table public.student_fee_invoices (
  id uuid not null default gen_random_uuid() constraint pk_student_fee_invoices primary key,
  school_id uuid not null,
  student_id uuid not null,
  academic_year_id uuid not null,
  period_key text not null constraint cq_fee_invoices_period_key_len
    check (length(trim(period_key)) between 1 and 40),
  issued_on date not null,
  due_on date not null,
  -- snapshot at issue time; later structure edits never mutate issued invoices
  amount numeric(12, 2) not null constraint cq_fee_invoices_amount check (amount >= 0),
  -- derived from payments (maintained by record_fee_payment), stored for
  -- read speed; "paid" itself is NEVER a stored status
  paid_amount numeric(12, 2) not null default 0
    constraint cq_fee_invoices_paid check (paid_amount >= 0),
  status text not null default 'pending' constraint cq_fee_invoices_status
    check (status in ('pending', 'void')),
  issued_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_fee_invoices_id_school unique (id, school_id),
  -- idempotent issuing: one invoice per student × year × period key
  constraint uq_fee_invoices_student_year_period unique (student_id, academic_year_id, period_key),
  constraint cq_fee_invoices_due check (due_on >= issued_on),
  constraint fk_fee_invoices_student
    foreign key (student_id, school_id) references public.students (id, school_id) on delete cascade,
  constraint fk_fee_invoices_year
    foreign key (academic_year_id, school_id) references public.academic_years (id, school_id) on delete cascade
);

create index ix_fee_invoices_school_due on public.student_fee_invoices (school_id, due_on);
create index ix_fee_invoices_school_period on public.student_fee_invoices (school_id, period_key);

create trigger tg_student_fee_invoices_updated_at before update on public.student_fee_invoices
  for each row execute function public.touch_updated_at();

-- 4. fee payments (append-only) -------------------------------------------------

create table public.fee_payments (
  id uuid not null default gen_random_uuid() constraint pk_fee_payments primary key,
  school_id uuid not null,
  invoice_id uuid not null,
  amount numeric(12, 2) not null constraint cq_fee_payments_amount check (amount > 0),
  paid_on date not null,
  method text not null constraint cq_fee_payments_method
    check (method in ('cash', 'bank_transfer')),
  note text constraint cq_fee_payments_note_len check (note is null or length(note) <= 500),
  recorded_by uuid references public.profiles (id) on delete set null,
  -- append-only: no updated_at, no touch trigger, no client write path —
  -- corrections are offsetting entries (AD-28)
  created_at timestamptz not null default now(),
  constraint uq_fee_payments_id_school unique (id, school_id),
  constraint fk_fee_payments_invoice
    foreign key (invoice_id, school_id) references public.student_fee_invoices (id, school_id) on delete cascade
);

create index ix_fee_payments_invoice on public.fee_payments (invoice_id);
create index ix_fee_payments_school_paid on public.fee_payments (school_id, paid_on desc);

-- 5a. issue_fee_invoices (canonical RPC #11) --------------------------------------

create function public.issue_fee_invoices(
  p_school_id uuid,
  p_period_key text,
  p_due_on date,
  p_class_ids uuid[]
)
returns table (created int, skipped int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_class record;
  v_amount numeric(12, 2);
  v_class_count int;
  v_created int := 0;
  v_skipped int := 0;
  v_before int;
  v_after int;
begin
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.not_found: school not found';
  end if;
  if not (
    public.has_school_role(p_school_id, 'principal')
    or public.has_school_role(p_school_id, 'vice_principal')
  ) then
    raise exception 'classpulse.forbidden: only principals or vice principals can issue fee invoices';
  end if;

  if p_period_key is null or length(trim(p_period_key)) not between 1 and 40 then
    raise exception 'classpulse.invalid_input: period key must be 1-40 characters (e.g. 2027-01, Term 1)';
  end if;
  if p_due_on is null then
    raise exception 'classpulse.invalid_input: a due date is required';
  end if;
  if p_class_ids is null or array_length(p_class_ids, 1) is null then
    raise exception 'classpulse.invalid_input: at least one class id is required';
  end if;

  -- issued_on is the School's current local date (AR-08 discipline)
  select ((now() at time zone s.timezone)::date) into v_today
  from public.schools s where s.id = p_school_id;
  if p_due_on < v_today then
    raise exception 'classpulse.invalid_input: the due date cannot be in the past';
  end if;

  select count(*) into v_class_count
  from public.classes c
  where c.id = any(p_class_ids) and c.school_id = p_school_id;
  if v_class_count <> array_length(p_class_ids, 1) then
    raise exception 'classpulse.not_found: every class must belong to this School';
  end if;

  for v_class in
    select c.id, c.name, c.archived_at, c.academic_year_id
    from public.classes c
    where c.id = any(p_class_ids) and c.school_id = p_school_id
    order by c.name
  loop
    if v_class.archived_at is not null then
      raise exception 'classpulse.class_archived: class % is archived', v_class.name;
    end if;

    -- snapshot: sum of the class's active (non-archived-head) assignments
    select coalesce(sum(a.amount), 0) into v_amount
    from public.fee_assignments a
    join public.fee_heads h on h.id = a.fee_head_id
    where a.class_id = v_class.id
      and a.academic_year_id = v_class.academic_year_id
      and h.archived_at is null;

    if v_amount = 0 then
      raise exception 'classpulse.invalid_input: class % has no active fee assignments — define the fee structure first', v_class.name;
    end if;

    -- invoices this class's active roster already carries for the period
    select count(*) into v_before
    from public.student_fee_invoices i
    join public.class_students cs
      on cs.student_id = i.student_id
     and cs.class_id = v_class.id
     and cs.status = 'active'
    where i.school_id = p_school_id
      and i.academic_year_id = v_class.academic_year_id
      and i.period_key = trim(p_period_key);

    -- one row per actively-enrolled student; already-issued (student, year,
    -- period) pairs conflict-skip — re-issuing is idempotent
    insert into public.student_fee_invoices
      (school_id, student_id, academic_year_id, period_key, issued_on, due_on, amount, issued_by)
    select p_school_id, cs.student_id, v_class.academic_year_id,
           trim(p_period_key), v_today, p_due_on, v_amount, auth.uid()
    from public.class_students cs
    where cs.class_id = v_class.id
      and cs.status = 'active'
    on conflict (student_id, academic_year_id, period_key) do nothing;

    select count(*) into v_after
    from public.student_fee_invoices i
    join public.class_students cs
      on cs.student_id = i.student_id
     and cs.class_id = v_class.id
     and cs.status = 'active'
    where i.school_id = p_school_id
      and i.academic_year_id = v_class.academic_year_id
      and i.period_key = trim(p_period_key);

    v_created := v_created + (v_after - v_before);
    v_skipped := v_skipped + v_before;
  end loop;

  return query select v_created::int, v_skipped::int;
end;
$$;

-- 5b. record_fee_payment (canonical RPC #12) ---------------------------------------

create function public.record_fee_payment(
  p_school_id uuid,
  p_invoice_id uuid,
  p_amount numeric,
  p_paid_on date,
  p_method text,
  p_note text default null
)
returns table (invoice_id uuid, amount numeric, paid_amount numeric, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_invoice public.student_fee_invoices;
begin
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.not_found: school not found';
  end if;
  if not (
    public.has_school_role(p_school_id, 'principal')
    or public.has_school_role(p_school_id, 'vice_principal')
  ) then
    raise exception 'classpulse.forbidden: only principals or vice principals can record fee payments';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'classpulse.invalid_input: payment amount must be positive';
  end if;
  if p_method not in ('cash', 'bank_transfer') then
    raise exception 'classpulse.invalid_input: method must be cash or bank_transfer';
  end if;
  if p_note is not null and length(p_note) > 500 then
    raise exception 'classpulse.invalid_input: note must be at most 500 characters';
  end if;

  select ((now() at time zone s.timezone)::date) into v_today
  from public.schools s where s.id = p_school_id;
  if p_paid_on is null or p_paid_on > v_today then
    raise exception 'classpulse.invalid_input: paid-on cannot be in the future';
  end if;

  select * into v_invoice
  from public.student_fee_invoices
  where id = p_invoice_id and school_id = p_school_id
  for update;
  if not found then
    raise exception 'classpulse.fee_invoice_not_found: fee invoice not found in this School';
  end if;
  if v_invoice.status = 'void' then
    raise exception 'classpulse.fee_invoice_void: this invoice is void';
  end if;

  insert into public.fee_payments
    (school_id, invoice_id, amount, paid_on, method, note, recorded_by)
  values
    (p_school_id, p_invoice_id, p_amount, p_paid_on, p_method, p_note, auth.uid());

  -- table-alias everything: the OUT parameters (amount, paid_amount, status)
  -- shadow bare column names in plpgsql (the school_billing_status precedent)
  update public.student_fee_invoices inv
  set paid_amount = inv.paid_amount + p_amount
  where inv.id = p_invoice_id
  returning inv.amount, inv.paid_amount, inv.status
  into v_invoice.amount, v_invoice.paid_amount, v_invoice.status;

  return query select p_invoice_id, v_invoice.amount, v_invoice.paid_amount, v_invoice.status;
end;
$$;

-- 5c. fee_invoices_read (canonical RPC #13) ----------------------------------------

create function public.fee_invoices_read(
  p_school_id uuid,
  p_period_key text default null,
  p_class_id uuid default null,
  p_student_id uuid default null
)
returns table (
  id uuid,
  student_id uuid,
  student_name text,
  class_id uuid,
  class_name text,
  period_key text,
  issued_on date,
  due_on date,
  amount numeric,
  paid_amount numeric,
  status text,
  overdue_days int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  if not public.is_school_member(p_school_id) then
    raise exception 'classpulse.forbidden: you are not a member of this School';
  end if;
  -- Fee data is office-staff territory: teachers denied at the RLS layer and
  -- here (AD-28; the read-model is the only fee read path).
  if not (
    public.has_school_role(p_school_id, 'principal')
    or public.has_school_role(p_school_id, 'vice_principal')
  ) then
    raise exception 'classpulse.forbidden: fee records are available to principals and vice principals only';
  end if;

  select ((now() at time zone s.timezone)::date) into v_today
  from public.schools s where s.id = p_school_id;

  return query
  select
    i.id,
    i.student_id,
    st.full_name,
    ec.id,
    ec.name,
    i.period_key,
    i.issued_on,
    i.due_on,
    i.amount,
    i.paid_amount,
    i.status,
    -- derived defaulter math: unpaid-or-partial and past due (reporting-only)
    case
      when i.status = 'pending' and i.paid_amount < i.amount and i.due_on < v_today
        then (v_today - i.due_on)::int
      else 0
    end
  from public.student_fee_invoices i
  join public.students st on st.id = i.student_id
  left join lateral (
    -- the student's active enrollment in the invoice's academic year gives
    -- the class context for drill-downs
    select c.id, c.name
    from public.class_students cs
    join public.classes c on c.id = cs.class_id
    where cs.student_id = i.student_id
      and cs.academic_year_id = i.academic_year_id
      and cs.status = 'active'
    limit 1
  ) ec on true
  where i.school_id = p_school_id
    and (p_period_key is null or i.period_key = p_period_key)
    and (p_student_id is null or i.student_id = p_student_id)
    and (p_class_id is null or ec.id = p_class_id)
  order by i.issued_on desc, st.full_name;
end;
$$;

-- RLS ------------------------------------------------------------------------
-- All four tables: deny by default; principal/VP read; teachers denied
-- entirely (fee data never crosses to teaching surfaces). Heads and
-- assignments carry the only direct client write path (structure admin);
-- invoices and payments are RPC-only (the attendance/billing precedent, S-5).

alter table public.fee_heads enable row level security;
alter table public.fee_assignments enable row level security;
alter table public.student_fee_invoices enable row level security;
alter table public.fee_payments enable row level security;

create policy fee_heads_select_office on public.fee_heads
  for select to authenticated
  using (
    public.has_school_role(fee_heads.school_id, 'principal')
    or public.has_school_role(fee_heads.school_id, 'vice_principal')
  );

create policy fee_heads_insert_office on public.fee_heads
  for insert to authenticated
  with check (
    public.has_school_role(fee_heads.school_id, 'principal')
    or public.has_school_role(fee_heads.school_id, 'vice_principal')
  );

create policy fee_heads_update_office on public.fee_heads
  for update to authenticated
  using (
    public.has_school_role(fee_heads.school_id, 'principal')
    or public.has_school_role(fee_heads.school_id, 'vice_principal')
  );

create policy fee_assignments_select_office on public.fee_assignments
  for select to authenticated
  using (
    public.has_school_role(fee_assignments.school_id, 'principal')
    or public.has_school_role(fee_assignments.school_id, 'vice_principal')
  );

create policy fee_assignments_insert_office on public.fee_assignments
  for insert to authenticated
  with check (
    public.has_school_role(fee_assignments.school_id, 'principal')
    or public.has_school_role(fee_assignments.school_id, 'vice_principal')
  );

create policy fee_assignments_update_office on public.fee_assignments
  for update to authenticated
  using (
    public.has_school_role(fee_assignments.school_id, 'principal')
    or public.has_school_role(fee_assignments.school_id, 'vice_principal')
  );

-- Invoices: member-of-office read happens through fee_invoices_read (RPC);
-- no client select policy is needed, and none is granted — the RPC is the
-- only read path, keeping the teacher denial total.
-- Payments: same — RPC-written, RPC-read (via the invoice read-model).

-- Hardening below RLS: invoices and payments have ZERO client write route —
-- they change only inside the RPCs (the attendance/billing precedent, S-5).
-- Voiding an invoice is an operator-side action until a void RPC is
-- registered (AD-28 kept the RPC surface at three). Heads and assignments
-- keep their grants — the office policies above are the sanctioned client
-- write path (structure admin); deletes are revoked everywhere (archive,
-- never delete).
revoke insert, update, delete on public.student_fee_invoices from authenticated;
revoke insert, update, delete on public.fee_payments from authenticated;
revoke delete on public.fee_heads from authenticated;
revoke delete on public.fee_assignments from authenticated;

-- Grants (the three new canonical RPCs).
revoke all on function public.issue_fee_invoices(uuid, text, date, uuid[]) from public, anon;
grant execute on function public.issue_fee_invoices(uuid, text, date, uuid[]) to authenticated;

revoke all on function public.record_fee_payment(uuid, uuid, numeric, date, text, text) from public, anon;
grant execute on function public.record_fee_payment(uuid, uuid, numeric, date, text, text) to authenticated;

revoke all on function public.fee_invoices_read(uuid, text, uuid, uuid) from public, anon;
grant execute on function public.fee_invoices_read(uuid, text, uuid, uuid) to authenticated;
