# Migration Strategy

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer |
| **Depends on** | [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md), [RLS_POLICIES.md](RLS_POLICIES.md), [RPC_FUNCTIONS.md](RPC_FUNCTIONS.md) |
| **Feeds** | `08-delivery/DEPLOYMENT_GUIDE.md` (planned), implementation |

## Purpose

How the schema is delivered: file layout, ordering, and the rule that each migration is self-contained (DDL + policies + grants together, so the database is never left with an unprotected table). **Migrations are specified here, not written** — writing them is the first implementation task (see [../08-delivery/TWO_DAY_EXECUTION_PLAN.md](../08-delivery/TWO_DAY_EXECUTION_PLAN.md)).

## Tooling

- Supabase CLI (`supabase init`, `supabase db push`) against a single project; SQL files in `supabase/migrations/`.
- Local-first loop for the 2-day build: `supabase db reset` re-applies everything from scratch — cheap safety while iterating. Push to the cloud project only from a green local state.
- No down-migrations in the MVP (greenfield, single developer); each migration is forward-only and idempotence is not required.

## Ordering (9 migrations)

Order is dependency-driven — a referenced table (and its composite-FK `unique (id, school_id)`) must exist before its children; helpers must exist before any policy that calls them.

| File | Contents | Depends on |
|---|---|---|
| `00001_extensions.sql` | ensure `pgcrypto` available (Supabase pre-installs into `extensions`) | — |
| `00002_profiles.sql` | `profiles` + `handle_new_user` trigger on `auth.users` + profiles RLS | — |
| `00003_membership_helpers.sql` | `is_school_member`, `has_school_role` + grants | 00002 (references `school_memberships` — created in 00004, so this file only *creates functions*; SQL functions are lazy — see note below) | 
| `00004_schools_years_memberships.sql` | `schools`, `academic_years`, `school_memberships` + uniques/indexes + RLS + revokes | 00002 |
| `00005_invitations.sql` | `school_invitations` + constraints + `tg_school_invitations_status_transition` + RLS + column grant | 00004 |
| `00006_classes_students.sql` | `classes`, `students`, `class_students` + composite FKs + partial uniques + RLS | 00004 |
| `00007_teacher_assignments.sql` | `teacher_assignments` + composite FKs + partial unique + `tg_teacher_assignments_ended_at` + RLS + column grant | 00004, 00006 |
| `00008_attendance.sql` | `attendance_sessions`, `attendance_records` + constraints + RLS + **table-level write revokes** | 00006 |
| `00009_rpcs.sql` | the 7 canonical RPCs + grants (+ update helper grants if needed) | 00003–00008 |

> Note on 00003: SQL-language functions only resolve their table references at call time, so creating them before `school_memberships` exists is safe *for SQL* functions. If implemented as `plpgsql`, move helper creation after 00004 — simpler rule for a tired 2 a.m. brain: **put helpers in 00004 if in doubt.**

## Rules

1. **One concern per migration** in the order above; never edit an applied migration — append a new one (forward-only).
2. **RLS travels with its table**: the `create table`, its `enable row level security`, its policies and its revokes live in the same file. An unprotected table must never exist on any branch, even briefly.
3. **Every SECURITY DEFINER function** ships with `set search_path = ''`, fully-qualified object references, and its grant/revoke pair in the same migration.
4. **Seed data: none.** All state is created through auth flows and `create_school`. Test fixtures live in the test suite, not migrations (→ `07-testing/DATABASE_TESTS.md`, planned).
5. **Verify after 00009** with the smoke script: enable RLS check query (all 11 tables), policy count per table vs [RLS_POLICIES.md](RLS_POLICIES.md), and `select public.create_school('Test School', 'Asia/Karachi')` as a role-owning test user.

## Environment flow

```
local (supabase db reset)  →  preview/QA project (supabase db push)  →  production project (same push, tagged release)
```

One Supabase project for dev+demo during the 2-day build is acceptable (PA-07 scale); the guide to splitting projects post-MVP is `08-delivery/DEPLOYMENT_GUIDE.md` (planned). Production backups: confirm the plan's backup entitlement and the point-in-time-recovery decision before launch — see the one-time launch gates in `08-delivery/RELEASE_CHECKLIST.md`.
