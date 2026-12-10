-- 00004_schools_years_memberships.sql
-- schools, academic_years, school_memberships + uniques/indexes + RLS + revokes.
-- Also: profiles_select policy (co-members) — lives here because it references
-- school_memberships (AD-13) — and the membership helper functions
-- is_school_member / has_school_role (AD-14; MIGRATION_STRATEGY fallback:
-- "put helpers in 00004 if in doubt").

-- schools ------------------------------------------------------------------

create table public.schools (
  id uuid not null default gen_random_uuid() constraint pk_schools primary key,
  name text not null constraint cq_schools_name_len
    check (length(trim(name)) between 1 and 100),
  timezone text not null constraint cq_schools_timezone_len
    check (length(trim(timezone)) > 0),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.schools is 'Tenant root: name, timezone (AD-01).';

create trigger tg_schools_updated_at before update on public.schools
  for each row execute function public.touch_updated_at();

-- academic_years -------------------------------------------------------------

create table public.academic_years (
  id uuid not null default gen_random_uuid() constraint pk_academic_years primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  label text not null constraint cq_academic_years_label_len
    check (length(trim(label)) between 1 and 20),
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cq_academic_years_dates check (ends_on > starts_on),
  constraint uq_academic_years_school_label unique (school_id, label),
  constraint uq_academic_years_id_school unique (id, school_id)
);

-- R-03: exactly one current academic year per School
create unique index uq_academic_years_school_current
  on public.academic_years (school_id) where is_current;

create trigger tg_academic_years_updated_at before update on public.academic_years
  for each row execute function public.touch_updated_at();

-- school_memberships ----------------------------------------------------------

create table public.school_memberships (
  id uuid not null default gen_random_uuid() constraint pk_school_memberships primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null constraint cq_school_memberships_role
    check (role in ('principal', 'teacher')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_school_memberships_school_profile unique (school_id, profile_id),
  constraint uq_school_memberships_id_school unique (id, school_id)
);

create index ix_school_memberships_profile on public.school_memberships (profile_id);

create trigger tg_school_memberships_updated_at before update on public.school_memberships
  for each row execute function public.touch_updated_at();

-- Membership helpers (internal — not part of the canonical 7 RPCs) ------------

create function public.is_school_member(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school_id and m.profile_id = auth.uid()
  );
$$;

create function public.has_school_role(p_school_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school_id and m.profile_id = auth.uid()
      and m.role = p_role
  );
$$;

revoke all on function public.is_school_member(uuid) from public, anon;
revoke all on function public.has_school_role(uuid, text) from public, anon;
grant execute on function public.is_school_member(uuid) to authenticated;
grant execute on function public.has_school_role(uuid, text) to authenticated;

-- RLS -------------------------------------------------------------------------

alter table public.schools enable row level security;

create policy schools_select_member on public.schools
  for select to authenticated
  using (public.is_school_member(schools.id));

create policy schools_update_principal on public.schools
  for update to authenticated
  using (public.has_school_role(schools.id, 'principal'))
  with check (public.has_school_role(schools.id, 'principal'));
-- No INSERT policy: create_school RPC only.

alter table public.academic_years enable row level security;

create policy academic_years_select_member on public.academic_years
  for select to authenticated
  using (public.is_school_member(academic_years.school_id));
-- No write policies: rows are created inside create_school only.

alter table public.school_memberships enable row level security;

create policy school_memberships_select on public.school_memberships
  for select to authenticated
  using (
    school_memberships.profile_id = auth.uid()
    or public.is_school_member(school_memberships.school_id)
  );
-- No insert/update/delete policies: RPC-created only.

-- profiles co-member select (deferred from 00002 — AD-13)
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    profiles.id = auth.uid()
    or exists (
      select 1 from public.school_memberships a
      join public.school_memberships b on a.school_id = b.school_id
      where a.profile_id = auth.uid() and b.profile_id = profiles.id
    )
  );

-- Hardening below RLS (RLS_POLICIES §5) ---------------------------------------

revoke insert, update, delete on public.school_memberships from authenticated;
revoke insert, update, delete on public.academic_years from authenticated;
revoke insert on public.schools from authenticated;
