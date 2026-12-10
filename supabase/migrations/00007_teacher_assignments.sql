-- 00007_teacher_assignments.sql
-- teacher_assignments + composite FKs + partial unique + ended_at guard + RLS
-- + column grant.

create table public.teacher_assignments (
  id uuid not null default gen_random_uuid() constraint pk_teacher_assignments primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid not null,
  membership_id uuid not null,
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (class_id, school_id)
    references public.classes (id, school_id) on delete cascade,
  foreign key (membership_id, school_id)
    references public.school_memberships (id, school_id) on delete cascade
);

-- R-05: no duplicate active assignment
create unique index uq_teacher_assignments_active
  on public.teacher_assignments (class_id, membership_id) where ended_at is null;

create index ix_teacher_assignments_membership_active
  on public.teacher_assignments (membership_id) where ended_at is null;

create index ix_teacher_assignments_class_active
  on public.teacher_assignments (class_id) where ended_at is null;

create trigger tg_teacher_assignments_updated_at before update on public.teacher_assignments
  for each row execute function public.touch_updated_at();

-- Guard: clients may only END an active assignment (ended_at null → value).
-- Reactivation goes through assign_teacher_to_class (server-side).
create function public.guard_teacher_assignments_ended_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if old.ended_at is not null or new.ended_at is null then
      raise exception 'classpulse.invalid_transition: only ending an active assignment is allowed'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger tg_teacher_assignments_ended_at
  before update of ended_at on public.teacher_assignments
  for each row execute function public.guard_teacher_assignments_ended_at();

-- RLS -----------------------------------------------------------------------

alter table public.teacher_assignments enable row level security;

create policy teacher_assignments_select_member on public.teacher_assignments
  for select to authenticated
  using (public.is_school_member(teacher_assignments.school_id));

create policy teacher_assignments_update_principal on public.teacher_assignments
  for update to authenticated
  using (public.has_school_role(teacher_assignments.school_id, 'principal'))
  with check (public.has_school_role(teacher_assignments.school_id, 'principal'));
-- No INSERT policy: assign_teacher_to_class RPC only.

-- Hardening below RLS: only ended_at may be touched by clients.
revoke insert, update, delete on public.teacher_assignments from authenticated;
grant update (ended_at) on public.teacher_assignments to authenticated;
