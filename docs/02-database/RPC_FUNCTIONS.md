# RPC Functions — Contracts

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer |
| **Depends on** | [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md), [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md), [GLOSSARY.md](../00-foundation/GLOSSARY.md) |
| **Feeds** | [../03-backend/API_CONTRACTS.md](../03-backend/API_CONTRACTS.md), [../03-backend/ATTENDANCE_WORKFLOW.md](../03-backend/ATTENDANCE_WORKFLOW.md), [../03-backend/INVITATION_WORKFLOW.md](../03-backend/INVITATION_WORKFLOW.md), `07-testing/DATABASE_TESTS.md` (planned) |

## Purpose

Full contracts for the 7 canonical RPCs. These functions are the **only** write path for memberships, invitations, assignments and attendance ([write-access matrix](DATABASE_DESIGN.md#3-write-access-matrix)). Each function: SECURITY DEFINER (except `class_day_summary`), `set search_path = ''`, every reference fully qualified, `revoke … from public, anon; grant … to authenticated`.

## Error convention

Errors are raised as `raise exception 'classpulse.<code>: <message>'` using `format()`-built strings (no user input in format strings). Clients match on the `classpulse.` prefix of the PostgREST error message.

| Code | Raised by | Meaning |
|---|---|---|
| `invalid_input` | all | malformed/failed validation of arguments |
| `not_found` | several | referenced row invisible to this caller |
| `forbidden` | several | caller's role doesn't allow the operation |
| `class_archived` | assign, submit | class has `archived_at` set |
| `already_member` | create_school_invitation | email already holds a Membership in the School |
| `invitation_invalid` | accept_school_invitation | unknown/used token |
| `invitation_expired` | accept_school_invitation | token past `expires_at` |
| `email_mismatch` | accept_school_invitation | logged-in account's email ≠ invitation email |
| `not_teacher` | assign_teacher_to_class | target membership's role ≠ `teacher` |
| `duplicate_assignment` | assign_teacher_to_class | active assignment already exists |
| `not_assigned` | submit_attendance | no active teacher assignment for this caller+class |
| `date_not_today` | submit_attendance | `p_session_date` ≠ School's current local date (AR-08) |
| `roster_mismatch` | submit_attendance | submitted set ≠ active enrollments (AR-02) |
| `already_submitted` | submit_attendance | session exists for class+date (AR-01/05) |

## 1. `create_school`

```sql
create function public.create_school(p_name text, p_timezone text)
returns public.schools
language plpgsql security definer set search_path = ''
```

| Step | Action | Failure |
|---|---|---|
| 1 | Validate `p_name` (nonblank, ≤ 100) | `invalid_input` |
| 2 | Validate `p_timezone` against `pg_catalog.pg_timezone_names` | `invalid_input` |
| 3 | Insert `schools` (`created_by = auth.uid()`) | — |
| 4 | Compute local date `d = (now() at time zone p_timezone)::date`; insert `academic_years` (`label = to_char(d,'YYYY')`, `starts_on = date_trunc('year', d)`, `ends_on = last day`, `is_current = true`) | — |
| 5 | Insert `school_memberships` (school, `auth.uid()`, `'principal'`) | — |
| 6 | Return inserted `schools` row | — |

Steps 3–5 are one transaction — a School can never exist without its year and Principal (FR-SCHOOL-01/02).

## 2. `create_school_invitation`

```sql
create function public.create_school_invitation(p_school_id uuid, p_email text)
returns table (invitation_id uuid, token text, expires_at timestamptz)
```

| Step | Action | Failure |
|---|---|---|
| 1 | `has_school_role(p_school_id, 'principal')` else `forbidden`/`not_found` | FR-TEACHER-01 |
| 2 | Normalize email to lowercase; validate format (regex `^[^@\s]+@[^@\s]+\.[^@\s]+$`) | `invalid_input` |
| 3 | Reject if a Membership exists for `(school, email)` via `profiles` lookup | `already_member` |
| 4 | Generate token: `encode(gen_random_bytes(32), 'base64')` → URL-safe replace `+/=` | — |
| 5 | `token_hash = encode(extensions.digest(token, 'sha256'), 'hex')`; `expires_at = now() + interval '7 days'`; insert `status='pending'` (pending-unique index also guards duplicates → map to `invalid_input` with "invitation already pending") | AD-06 |
| 6 | Return `invitation_id`, **raw token**, `expires_at` — raw token exists only in this response, never stored | — |

## 3. `accept_school_invitation`

```sql
create function public.accept_school_invitation(p_token text)
returns table (school_id uuid, school_name text, role text)
```

| Step | Action | Failure |
|---|---|---|
| 1 | Hash `p_token`; select invitation by `token_hash` | none → `invitation_invalid` |
| 2 | `status` must be `'pending'` | else `invitation_invalid` (used/revoked) |
| 3 | If `now() > expires_at`: set `status='expired'` and fail | `invitation_expired` |
| 4 | Caller's `profiles.email` must equal invitation email | `email_mismatch` — only the invited address may accept (FR-TEACHER-03) |
| 5 | Atomically claim: `update school_invitations set status='accepted', accepted_at=now(), accepted_by=auth.uid() where id=? and status='pending' returning` — 0 rows ⇒ another concurrent accept won; re-read and continue if now `accepted` | — |
| 6 | Insert membership `(school, auth.uid(), 'teacher')` (`on conflict (school_id, profile_id) do nothing` — idempotent re-accept) | — |
| 7 | Refresh `profiles.email` if auth email changed | — |
| 8 | Return school id/name + role for the confirmation screen | — |

## 4. `assign_teacher_to_class`

```sql
create function public.assign_teacher_to_class(p_class_id uuid, p_teacher_membership_id uuid)
returns public.teacher_assignments
```

| Step | Action | Failure |
|---|---|---|
| 1 | Load class; must exist and `archived_at is null` | `not_found` / `class_archived` |
| 2 | `has_school_role(class.school_id, 'principal')` | `forbidden` |
| 3 | Load membership `p_teacher_membership_id`; must belong to same `school_id` | `not_found` |
| 4 | Membership `role = 'teacher'` | `not_teacher` (AD-05) |
| 5 | If an active assignment exists → `duplicate_assignment`; if a previously-ended one exists → clear its `ended_at` (reactivate) and return it | FR-ASSIGN-01 |
| 6 | Insert new row, return it | — |

## 5. `submit_attendance` — the core transaction

```sql
create function public.submit_attendance(p_class_id uuid, p_session_date date, p_records jsonb)
returns table (session_id uuid, present int, absent int, late int)
```

| Step | Action | Failure | Rule |
|---|---|---|---|
| 1 | Load class; exists, `archived_at is null` | `not_found` / `class_archived` | — |
| 2 | Caller has an **active** assignment: `teacher_assignments` join `school_memberships` (`profile_id = auth.uid()`, `role='teacher'`, `ended_at is null`) for this class | `not_assigned` | AR-07 |
| 3 | `p_session_date = (now() at time zone school.timezone)::date` | `date_not_today` | AR-08 |
| 4 | Validate `p_records` is an array of `{student_id, status}`; every `status in ('present','absent','late')`; no duplicate `student_id` | `invalid_input` | FR-ATT-07 |
| 5 | Compute active roster (active enrollments of class); the **sets must be equal** — no missing, no unknown students | `roster_mismatch` | AR-02 |
| 6 | `insert into attendance_sessions … on conflict (class_id, session_date) do nothing returning id` — no row returned ⇒ | `already_submitted` | AR-01, AR-05, NFR-INT-01 |
| 7 | Bulk-insert one `attendance_records` row per roster entry with the submitted status | — | AR-02, AR-04 |
| 8 | Return session id + per-status counts | — | — |

The client renders the full roster defaulted to `present` and submits the complete set (exceptions changed) — the server treats it as authoritative input and validates coverage itself. Steps 6–7 succeed or roll back together: **one function call = one transaction** (AR-04).

## 6. `correct_attendance`

```sql
create function public.correct_attendance(p_session_id uuid, p_records jsonb, p_note text default null)
returns setof public.attendance_records
```

| Step | Action | Failure |
|---|---|---|
| 1 | Load session (with school) | `not_found` |
| 2 | `has_school_role(school_id, 'principal')` | `forbidden` — AR-06 |
| 3 | Validate `p_records`: array of `{record_id, status}`; statuses valid; note ≤ 500 | `invalid_input` |
| 4 | For each entry: record must belong to `p_session_id` | `not_found` |
| 5 | `update … set status=?, corrected_by=auth.uid(), corrected_at=now(), correction_note=p_note where id=? and status is distinct from ?` — only **changed** rows are stamped and returned | audit precision |
| 6 | Stamp session `last_corrected_at/by` if any row changed | AD-07 |

No time window (AD-08). Teachers have no route here — the RPC checks principal, and no other write path to records exists.

## 7. `class_day_summary` (read model)

```sql
create function public.class_day_summary(p_school_id uuid, p_date date)
returns table (class_id uuid, class_name text, is_submitted boolean,
                total_students int, present_count int, absent_count int,
                late_count int, submitted_at timestamptz)
language sql stable security invoker set search_path = ''
```

`SECURITY INVOKER` — it reads through the caller's RLS. Body: validate `is_school_member(p_school_id)` (else `forbidden`), then left-join active classes → active roster counts → the date's session and its status counts. Unsubmitted classes return `is_submitted = false` with null counts (F13). Serves the Principal overview on both apps; per-teacher lists come from regular table selects under RLS.

## 8. `submit_teacher_attendance` (AD-18, AD-19)

```sql
create function public.submit_teacher_attendance(p_school_id uuid, p_records jsonb)
returns table (session_id uuid, present int, absent int, late int)
```

| Step | Action | Failure | Rule |
|---|---|---|---|
| 1 | Load school; exists | `not_found` | — |
| 2 | Caller `has_school_role(p_school_id, 'vice_principal')` **or** `has_school_role(p_school_id, 'principal')` | `forbidden` | AD-18 |
| 3 | School-local date is derived from `schools.timezone` server-side (no date parameter — same authority model as AR-08) | — | — |
| 4 | Validate `p_records` is an array of `{membership_id, status}`; every `status in ('present','absent','late')`; no duplicate `membership_id` | `invalid_input` | FR-ATT-07 analogue |
| 5 | Compute roster: **all** `school_memberships` with `role='teacher'` for the School; the **sets must be equal** — no missing, no unknown memberships | `roster_mismatch` | AD-19 (snapshot) |
| 6 | `insert into teacher_attendance_sessions … on conflict (school_id, session_date) do nothing returning id` — no row returned ⇒ | `already_submitted` | AD-19 (one per School per day) |
| 7 | Bulk-insert one `teacher_attendance_records` row per roster membership with the submitted status | — | AD-19 |
| 8 | Return session id + per-status counts | — | — |

One function call = one transaction (AR-04 analogue). **No correction RPC in v1** (AD-19) — a submitted day is immutable; `teacher_attendance_records` carries no correction columns.

## Grants

```sql
revoke all on function public.create_school(text, text) from public, anon;
-- …identical for the other seven…
grant execute on function public.create_school(text, text) to authenticated;
-- …identical for the other seven…
```

Sequence-level flows using these contracts: [../03-backend/INVITATION_WORKFLOW.md](../03-backend/INVITATION_WORKFLOW.md), [../03-backend/ATTENDANCE_WORKFLOW.md](../03-backend/ATTENDANCE_WORKFLOW.md).
