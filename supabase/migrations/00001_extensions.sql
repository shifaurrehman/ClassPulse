-- 00001_extensions.sql
-- Ensure pgcrypto is available (Supabase pre-installs it into the `extensions` schema).
-- Used for: extensions.digest(token, 'sha256') in invitation token hashing.
-- gen_random_uuid() / gen_random_bytes() are core since PG13/14 and need no extension.

create extension if not exists pgcrypto with schema extensions;

-- updated_at maintenance (DATABASE_DESIGN §4: "extensions.moddatetime or
-- equivalent"). Self-contained equivalent so no extension enablement is
-- required on any environment; every table trigger tg_<table>_updated_at
-- calls this.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
