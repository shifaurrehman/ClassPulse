# Database Design

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer |
| **Depends on** | [../00-foundation/GLOSSARY.md](../00-foundation/GLOSSARY.md), [../00-foundation/MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md), [../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) |
| **Feeds** | [ERD.md](ERD.md), [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md), [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md), [RLS_POLICIES.md](RLS_POLICIES.md), [RPC_FUNCTIONS.md](RPC_FUNCTIONS.md), [MIGRATION_STRATEGY.md](MIGRATION_STRATEGY.md) |

## Purpose

State the design rules every table, constraint and policy in this database obeys, and the write-access matrix that defines which tables clients may touch. Column-level definitions live in [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md); this document is the constitution they follow.

## 1. Design rules

| # | Rule | Why |
|---|---|---|
| DD-01 | UUID primary keys (`gen_random_uuid()`), never sequential ints | Non-guessable ids in URLs (`/s/{schoolId}/...`) without leaking scale |
| DD-02 | `timestamptz` for all timestamps; `date` for attendance dates and academic-year bounds | Attendance is a *local-date* concept (AR-08); wall dates must never inherit a time or zone |
| DD-03 | Every School-owned row carries `school_id` | The tenant column every RLS policy anchors on |
| DD-04 | Composite foreign keys `(referenced_id, school_id)` wherever a row points at another School-owned row | A row in School A can never reference a row in School B — enforced by the FK, not by app code |
| DD-05 | Soft lifecycles: `archived_at`, `ended_at`, `inactive_at` — no hard `DELETE` of business data | Attendance history must survive class archival, unenrollment and assignment ends (NFR-INT-02) |
| DD-06 | Lifecycle states are timestamps or constrained enums — never free text | See [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md) |
| DD-07 | All authorization derives from `auth.uid()` + `school_memberships` — never from client-supplied values (NFR-SEC-01/02) | The database is the authorization boundary |
| DD-08 | Writes that must be multi-statement, rule-checked or role-restricted happen in RPC functions; simple single-row management CRUD may go through PostgREST under principal RLS policies | Transactional integrity where rules exist (AR-04), speed of delivery where they don't |
| DD-09 | RLS enabled on **all** 11 tables, deny-by-default; SECURITY DEFINER only on RPC/helper functions with pinned `search_path = ''` and fully-qualified references | NFR-SEC-04; no search-path hijacking |
| DD-10 | `attendance_sessions` / `attendance_records` have **no** client write path of any kind (AR-10) — table-level `INSERT/UPDATE/DELETE` privileges revoked from `authenticated` in addition to absent policies | Defense in depth on the integrity-critical tables |

## 2. Schema overview

- **Schema `public`**: the 11 canonical tables (see [GLOSSARY registry](../00-foundation/GLOSSARY.md#tables-11--exhaustive-for-the-mvp)).
- **Schema `auth`**: Supabase-managed `auth.users` — one row per Account. Never written directly by this product; a trigger mirrors new users into `public.profiles`.
- **Extensions**: `pgcrypto` (Supabase installs it in schema `extensions`; use `extensions.digest()` for token hashing; `gen_random_bytes()` is core). No other extensions required.

### Profiles trigger

Signups create the `profiles` row server-side, so clients never insert identity data:

```sql
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), lower(new.email));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

`profiles.email` is a denormalized copy of the auth email (needed because clients cannot read `auth.users`; principals must see teacher emails). It is set at signup and refreshed by `accept_school_invitation` if it differs — a known sync gap (see `09-future/TECHNICAL_DEBT.md`, planned).

### Internal helper functions

RLS policies repeat the same membership test everywhere; centralize it so policies cannot drift:

```sql
create function public.is_school_member(p_school_id uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school_id and m.profile_id = auth.uid()
  );
$$;

create function public.has_school_role(p_school_id uuid, p_role text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = p_school_id and m.profile_id = auth.uid()
      and m.role = p_role
  );
$$;
```

`revoke all … from public, anon; grant execute … to authenticated;` on both. These are **internal helpers, not client RPCs** — they are not part of the canonical 7.

## 3. Write-access matrix

The single most important table in this document. "Principal/Teacher" means *of the row's School, verified via membership*. RPC-only means: no RLS write policy exists and table privileges are revoked — writes happen inside SECURITY DEFINER functions.

| Table | Client SELECT | Client INSERT | Client UPDATE | Client DELETE |
|---|---|---|---|---|
| `profiles` | own row + co-members' rows | ❌ (trigger only) | own row | ❌ |
| `schools` | members | ❌ RPC (`create_school`) | Principal (name, timezone) | ❌ |
| `school_memberships` | members of that School | ❌ RPC only | ❌ | ❌ |
| `school_invitations` | Principal of that School | ❌ RPC only | ⚠️ `status` column only (revoke pending → revoked), guarded by trigger | ❌ |
| `academic_years` | members | ❌ (auto-created in `create_school`) | ❌ | ❌ |
| `classes` | members | Principal | Principal | ❌ (archive via `archived_at`) |
| `students` | members | Principal | Principal | ❌ (`inactive_at`) |
| `class_students` | members | Principal | Principal (`status`, `ended_at`) | ❌ |
| `teacher_assignments` | members | ❌ RPC only (`assign_teacher_to_class`) | ⚠️ `ended_at` column only (Principal, transition-guarded) | ❌ |
| `attendance_sessions` | members | ❌ RPC only (`submit_attendance`, `correct_attendance` session stamp) | ❌ | ❌ |
| `attendance_records` | members | ❌ RPC only (`submit_attendance`, `correct_attendance`) | ❌ | ❌ |

Two deliberate consequences (both documented as MVP trade-offs):

- **Class transfer** (FR-STUDENT-05) is two client writes (set old Enrollment inactive, insert new). A partial failure leaves the Student unenrolled in the new Class — recoverable by retry; flagged in `09-future/TECHNICAL_DEBT.md`.
- **Student deactivation** ends all active Enrollments before setting `inactive_at`, also as two client writes. If the second write fails, the Student remains active but unenrolled until retry; the app refreshes affected queries on either outcome.
- **Invitation revocation** (FR-TEACHER-05) is a column-privilege-scoped UPDATE (`status`), with a trigger permitting only `pending → revoked`.

## 4. Timestamps and timezone handling

- All `created_at`/`updated_at`/`*_at` columns: `timestamptz not null default now()`; `updated_at` maintained by a standard per-table trigger (`extensions.moddatetime` or equivalent).
- "The School's current local date" (AR-08) is computed **only** in SQL: `(now() at time zone s.timezone)::date`. Clients may display a local date but never submit a trusted one — `submit_attendance` re-derives and compares.
- The auto-created academic year spans the current **calendar year** in the School's timezone (refinement of [AD-03](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register)); date editing is post-MVP.

## 5. What is deliberately absent

No billing tables, no messaging, no timetables, no notifications, no campuses, no import staging (D01–D12 in [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md#deferred-capabilities)). No `school_memberships.status` column (existence = active) and no `attendance_sessions.status` column (existence = submitted) — see the [glossary enums](../00-foundation/GLOSSARY.md#roles-and-enums).
