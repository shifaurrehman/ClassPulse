-- 00006_classes_students.sql
-- classes, students, class_students + composite FKs + partial uniques + RLS.

-- classes --------------------------------------------------------------------

create table public.classes (
  id uuid not null default gen_random_uuid() constraint pk_classes primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  academic_year_id uuid not null,
  name text not null constraint cq_classes_name_len
    check (length(trim(name)) between 1 and 80),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_classes_year_name unique (academic_year_id, name),
  constraint uq_classes_id_school unique (id, school_id),
  foreign key (academic_year_id, school_id)
    references public.academic_years (id, school_id) on delete cascade
);

create index ix_classes_school_year on public.classes (school_id, academic_year_id);

create trigger tg_classes_updated_at before update on public.classes
  for each row execute function public.touch_updated_at();

-- students ---------------------------------------------------------------------

create table public.students (
  id uuid not null default gen_random_uuid() constraint pk_students primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  full_name text not null constraint cq_students_name_len
    check (length(trim(full_name)) between 1 and 120),
  inactive_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_students_id_school unique (id, school_id)
);

create index ix_students_school on public.students (school_id) where inactive_at is null;

create trigger tg_students_updated_at before update on public.students
  for each row execute function public.touch_updated_at();

-- class_students (Enrollment) ----------------------------------------------------

create table public.class_students (
  id uuid not null default gen_random_uuid() constraint pk_class_students primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid not null,
  student_id uuid not null,
  academic_year_id uuid not null,
  status text not null default 'active' constraint cq_class_students_status
    check (status in ('active', 'inactive')),
  enrolled_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (class_id, school_id)
    references public.classes (id, school_id) on delete cascade,
  foreign key (student_id, school_id)
    references public.students (id, school_id) on delete cascade,
  foreign key (academic_year_id, school_id)
    references public.academic_years (id, school_id) on delete cascade
);

-- R-04 = FR-STUDENT-03: at most one active Enrollment per Student per academic year
create unique index uq_class_students_active_year
  on public.class_students (student_id, academic_year_id) where status = 'active';

create index ix_class_students_class_active
  on public.class_students (class_id) where status = 'active';

create index ix_class_students_student on public.class_students (student_id);

create trigger tg_class_students_updated_at before update on public.class_students
  for each row execute function public.touch_updated_at();

-- RLS (management tables — principal-gated CRUD) ----------------------------------

alter table public.classes enable row level security;

create policy classes_select_member on public.classes
  for select to authenticated
  using (public.is_school_member(classes.school_id));

create policy classes_insert_principal on public.classes
  for insert to authenticated
  with check (public.has_school_role(classes.school_id, 'principal'));

create policy classes_update_principal on public.classes
  for update to authenticated
  using (public.has_school_role(classes.school_id, 'principal'))
  with check (public.has_school_role(classes.school_id, 'principal'));

alter table public.students enable row level security;

create policy students_select_member on public.students
  for select to authenticated
  using (public.is_school_member(students.school_id));

create policy students_insert_principal on public.students
  for insert to authenticated
  with check (public.has_school_role(students.school_id, 'principal'));

create policy students_update_principal on public.students
  for update to authenticated
  using (public.has_school_role(students.school_id, 'principal'))
  with check (public.has_school_role(students.school_id, 'principal'));

alter table public.class_students enable row level security;

create policy class_students_select_member on public.class_students
  for select to authenticated
  using (public.is_school_member(class_students.school_id));

create policy class_students_insert_principal on public.class_students
  for insert to authenticated
  with check (public.has_school_role(class_students.school_id, 'principal'));

create policy class_students_update_principal on public.class_students
  for update to authenticated
  using (public.has_school_role(class_students.school_id, 'principal'))
  with check (public.has_school_role(class_students.school_id, 'principal'));
-- No DELETE policies anywhere (DD-05); lifecycles are soft.
