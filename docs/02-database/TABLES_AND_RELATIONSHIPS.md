# Tables and Relationships

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer |
| **Depends on** | [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [ERD.md](ERD.md), [GLOSSARY.md](../00-foundation/GLOSSARY.md) |
| **Feeds** | [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md), [RLS_POLICIES.md](RLS_POLICIES.md), `03-backend/*`, [MIGRATION_STRATEGY.md](MIGRATION_STRATEGY.md) |

## Purpose

Column-level definition of the 11 canonical tables — the direct source for writing migrations. Unique constraints, checks and indexes are summarized per table and exhaustively listed in [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md); policies live in [RLS_POLICIES.md](RLS_POLICIES.md).

**Common conventions (not repeated per table):** PK `id uuid not null default gen_random_uuid()`; `created_at timestamptz not null default now()`; `updated_at timestamptz not null default now()` (trigger-maintained); all FKs `on delete cascade` unless noted; `{entity}_id` columns are `uuid not null`. Text columns carry `check (length(trim(col)) > 0)` where noted "nonblank".

## 1. `profiles`

Mirror of an Account (created by trigger — [DATABASE_DESIGN.md](DATABASE_DESIGN.md#2-schema-overview)).

| Column | Type | Constraints / notes |
|---|---|---|
| id | uuid | PK; references `auth.users(id) on delete cascade` |
| display_name | text | not null; nonblank, ≤ 80 |
| email | text | not null; lowercased copy of auth email; `unique` |
| created_at / updated_at | timestamptz | standard |

## 2. `schools`

| Column | Type | Constraints / notes |
|---|---|---|
| name | text | not null; nonblank, ≤ 100 |
| timezone | text | not null; IANA name (e.g. `Asia/Karachi`); validity checked against `pg_timezone_names` inside `create_school` (AD-01) |
| created_by | uuid | not null; → `profiles(id)` (audit; not exposed in UI) |

## 3. `school_memberships`

The role table — the center of every permission check.

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| profile_id | uuid | → `profiles(id)` |
| role | text | not null; `check (role in ('principal','teacher'))` |

`unique (school_id, profile_id)` and `unique (id, school_id)` (referenced by `teacher_assignments` composite FK). No status column (existence = active). Created only by `create_school` / `accept_school_invitation`.

## 4. `school_invitations`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| email | text | not null; lowercased; valid email format (checked in RPC) |
| token_hash | text | not null; `unique`; sha-256 hex of the raw token (AD-06) — raw token never stored |
| status | text | not null default `'pending'`; `check (status in ('pending','accepted','expired','revoked'))` |
| expires_at | timestamptz | not null; set to `now() + interval '7 days'` by the creating RPC |
| email_sent_at | timestamptz | null; stamped by `send-school-invitation` |
| created_by | uuid | not null; → `profiles(id)` |
| accepted_at | timestamptz | null |
| accepted_by | uuid | null; → `profiles(id)` |

`'expired'` is set lazily when an expired token is presented; list views compute effective expiry from `expires_at`. Revocation is the only client-touchable write: column grant on `status` + trigger guard `pending → revoked` (see [RLS_POLICIES.md](RLS_POLICIES.md#5-hardening-below-rls)).

## 5. `academic_years`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| label | text | not null; e.g. `'2026'` (calendar year in School timezone — refined AD-03) |
| starts_on | date | not null; Jan 1 of the label year |
| ends_on | date | not null; Dec 31 of the label year; `check (ends_on > starts_on)` |
| is_current | boolean | not null default true; partial unique — exactly one current per School |

`unique (school_id, label)`; `unique (id, school_id)` (composite FK target). Rows created only by `create_school` in the MVP.

## 6. `classes`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| academic_year_id | uuid | composite FK `(academic_year_id, school_id) → academic_years(id, school_id)` |
| name | text | not null; nonblank, ≤ 80; unique within the academic year |
| archived_at | timestamptz | null = active (lifecycle per DD-05) |

## 7. `students`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| full_name | text | not null; nonblank, ≤ 120 |
| inactive_at | timestamptz | null = active |

Minimal by design (FR-STUDENT-01); no guardian/DOB fields in MVP. `unique (id, school_id)` (composite FK target).

## 8. `class_students` — Enrollment

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| class_id | uuid | composite FK `(class_id, school_id) → classes(id, school_id)` |
| student_id | uuid | composite FK `(student_id, school_id) → students(id, school_id)` |
| academic_year_id | uuid | composite FK `(academic_year_id, school_id) → academic_years(id, school_id)`; denormalized from class for the one-active-per-year rule |
| status | text | not null default `'active'`; `check (status in ('active','inactive'))` |
| enrolled_at | timestamptz | not null default now() |
| ended_at | timestamptz | null; set when Enrollment ends (transfer/deactivation) |

Partial unique `(student_id, academic_year_id) where status = 'active'` enforces FR-STUDENT-03 (R-04).

## 9. `teacher_assignments`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| class_id | uuid | composite FK `(class_id, school_id) → classes(id, school_id)` |
| membership_id | uuid | composite FK `(membership_id, school_id) → school_memberships(id, school_id)`; RPC additionally requires `role = 'teacher'` (not expressible as FK) |
| assigned_at | timestamptz | not null default now() |
| ended_at | timestamptz | null = active |

Partial unique `(class_id, membership_id) where ended_at is null` (R-05). Client write surface: `ended_at` column only, transition-guarded (null → timestamp).

## 10. `attendance_sessions`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| class_id | uuid | composite FK `(class_id, school_id) → classes(id, school_id)` |
| session_date | date | not null; `unique (class_id, session_date)` = AR-01 |
| submitted_at | timestamptz | not null default now() |
| submitted_by | uuid | not null; → `profiles(id)` — the submitting Teacher |
| last_corrected_at | timestamptz | null |
| last_corrected_by | uuid | null; → `profiles(id)` |

`unique (id, school_id)` (composite FK target). No status column — existence means submitted. Rows created only inside `submit_attendance`; session-level correction stamps only via `correct_attendance`.

## 11. `attendance_records`

| Column | Type | Constraints / notes |
|---|---|---|
| school_id | uuid | → `schools(id)` |
| session_id | uuid | composite FK `(session_id, school_id) → attendance_sessions(id, school_id)` |
| student_id | uuid | composite FK `(student_id, school_id) → students(id, school_id)` |
| status | text | not null; `check (status in ('present','absent','late'))` — FR-ATT-07 |
| corrected_by | uuid | null; → `profiles(id)` (AD-07) |
| corrected_at | timestamptz | null |
| correction_note | text | null; ≤ 500 |

`unique (session_id, student_id)` (R-07). No client write path (AR-10).

## Relationship summary

See [ERD.md](ERD.md) for the diagram and R-01…R-09. The composite-FK chain in one sentence: every child row (`class_students`, `teacher_assignments`, `attendance_sessions`, `attendance_records`, …) references its parent **plus** `school_id`, and the parent's `unique (id, school_id)` makes the pairing a database guarantee — a cross-School reference cannot be expressed by any client, RPC or future bug that forgets a check (DD-04).
