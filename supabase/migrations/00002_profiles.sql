-- 00002_profiles.sql
-- profiles + handle_new_user trigger on auth.users + profiles RLS.
-- Per AD-13: RLS enabled here with the self-contained update policy; the
-- co-member select policy (references school_memberships, created in 00004)
-- ships in 00004. Until then profiles is deny-by-default for SELECT.

create table public.profiles (
  id uuid not null default gen_random_uuid() constraint pk_profiles primary key,
  display_name text not null constraint cq_profiles_display_name_len
    check (length(trim(display_name)) between 1 and 80),
  email text not null constraint cq_profiles_email_len
    check (length(trim(email)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_profiles_email unique (email)
);

comment on table public.profiles is
  'One row per Account; global identity anchor. Created only by the handle_new_user trigger.';

-- updated_at maintenance (standard trigger on all tables)
create trigger tg_profiles_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Server-side profile creation: clients never insert identity data.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    lower(new.email)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS --------------------------------------------------------------------

alter table public.profiles enable row level security;

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (profiles.id = auth.uid())
  with check (profiles.id = auth.uid());

-- No INSERT policy: rows come from the handle_new_user trigger only.
-- No DELETE policy anywhere in the MVP (DD-05).
-- profiles_select (co-members) is created in 00004 — see AD-13.
