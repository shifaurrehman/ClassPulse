-- 00008_attendance.sql
-- attendance_sessions, attendance_records + constraints + RLS + table-level
-- write revokes. No client write path of any kind (AR-10 / DD-10).

-- attendance_sessions ---------------------------------------------------------

create table public.attendance_sessions (
  id uuid not null default gen_random_uuid() constraint pk_attendance_sessions primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid not null,
  session_date date not null,
  submitted_at timestamptz not null default now(),
  submitted_by uuid not null references public.profiles (id) on delete cascade,
  last_corrected_at timestamptz,
  last_corrected_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- AR-01: one Attendance session per Class per date
  constraint uq_attendance_sessions_class_date unique (class_id, session_date),
  constraint uq_attendance_sessions_id_school unique (id, school_id),
  foreign key (class_id, school_id)
    references public.classes (id, school_id) on delete cascade
);

create index ix_attendance_sessions_school_date
  on public.attendance_sessions (school_id, session_date);

create trigger tg_attendance_sessions_updated_at before update on public.attendance_sessions
  for each row execute function public.touch_updated_at();

-- attendance_records ------------------------------------------------------------

create table public.attendance_records (
  id uuid not null default gen_random_uuid() constraint pk_attendance_records primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  session_id uuid not null,
  student_id uuid not null,
  status text not null constraint cq_attendance_records_status
    check (status in ('present', 'absent', 'late')),
  corrected_by uuid references public.profiles (id) on delete set null,
  corrected_at timestamptz,
  correction_note text constraint cq_attendance_records_note_len
    check (correction_note is null or length(correction_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- R-07: one record per Student per session
  constraint uq_attendance_records_session_student unique (session_id, student_id),
  foreign key (session_id, school_id)
    references public.attendance_sessions (id, school_id) on delete cascade,
  foreign key (student_id, school_id)
    references public.students (id, school_id) on delete cascade
);

create index ix_attendance_records_session on public.attendance_records (session_id);

create index ix_attendance_records_student on public.attendance_records (student_id);

create trigger tg_attendance_records_updated_at before update on public.attendance_records
  for each row execute function public.touch_updated_at();

-- RLS: read-only to clients — AR-10. That is all; no write policies, ever. ----

alter table public.attendance_sessions enable row level security;

create policy attendance_sessions_select_member on public.attendance_sessions
  for select to authenticated
  using (public.is_school_member(attendance_sessions.school_id));

alter table public.attendance_records enable row level security;

create policy attendance_records_select_member on public.attendance_records
  for select to authenticated
  using (public.is_school_member(attendance_records.school_id));

-- Hardening below RLS: zero write route for clients, even if a policy were
-- mis-added later (DD-10).
revoke insert, update, delete on public.attendance_sessions from authenticated;
revoke insert, update, delete on public.attendance_records from authenticated;
