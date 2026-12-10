# Row Level Security Policies

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer, security reviewers |
| **Depends on** | [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md) |
| **Feeds** | `06-security/TENANT_ISOLATION.md`, `06-security/ROLE_PERMISSION_MATRIX.md`, `07-testing/RLS_TEST_CASES.md` (planned) |

## Purpose

The complete RLS policy register — every policy on every table, in copy-ready form, plus the privilege hardening that operates *below* RLS. Identity always comes from `auth.uid()`; access always from `school_memberships` via the helper functions ([DATABASE_DESIGN.md](DATABASE_DESIGN.md#internal-helper-functions)). No policy ever reads a client-supplied `school_id` for authorization — the row's own `school_id` is what's tested (NFR-SEC-02).

## 0. Baseline (applies to all 11 tables)

```sql
alter table public.<table> enable row level security;
```

- Deny-by-default: no policy ⇒ no access for `authenticated`/`anon`.
- **No `FORCE ROW LEVEL SECURITY`**: SECURITY DEFINER RPCs owned by `postgres` must bypass RLS to do their validated work.
- **No `DELETE` policies exist anywhere** in the MVP (DD-05).
- Policy naming: `<table>_<action>_<who>`.

## 1. Identity & tenant root

```sql
-- profiles: self + co-members of any shared School
create policy profiles_select on public.profiles for select to authenticated
using ( profiles.id = auth.uid()
        or exists (select 1 from public.school_memberships a
                   join public.school_memberships b on a.school_id = b.school_id
                   where a.profile_id = auth.uid() and b.profile_id = profiles.id) );

create policy profiles_update_self on public.profiles for update to authenticated
using (profiles.id = auth.uid()) with check (profiles.id = auth.uid());
-- no insert policy: rows come from the handle_new_user trigger only

-- schools
create policy schools_select_member on public.schools for select to authenticated
using (public.is_school_member(schools.id));

create policy schools_update_principal on public.schools for update to authenticated
using (public.has_school_role(schools.id, 'principal'))
with check (public.has_school_role(schools.id, 'principal'));
-- no insert policy: create_school RPC only

-- school_memberships: see your School's members
create policy school_memberships_select on public.school_memberships for select to authenticated
using ( school_memberships.profile_id = auth.uid()
        or public.is_school_member(school_memberships.school_id) );
-- no insert/update/delete policies: RPC-created only

-- academic_years
create policy academic_years_select_member on public.academic_years for select to authenticated
using (public.is_school_member(academic_years.school_id));
-- no write policies: created inside create_school only
```

## 2. Invitations

```sql
create policy school_invitations_select_principal on public.school_invitations
  for select to authenticated
  using (public.has_school_role(school_invitations.school_id, 'principal'));
-- no insert policy (create_school_invitation RPC)
-- update: column-scoped revocation only — see §5 hardening
```

## 3. Management tables (principal-gated CRUD)

```sql
-- classes
create policy classes_select_member on public.classes for select to authenticated
using (public.is_school_member(classes.school_id));
create policy classes_insert_principal on public.classes for insert to authenticated
with check (public.has_school_role(classes.school_id, 'principal'));
create policy classes_update_principal on public.classes for update to authenticated
using (public.has_school_role(classes.school_id, 'principal'))
with check (public.has_school_role(classes.school_id, 'principal'));

-- students  (identical shape)
create policy students_select_member on public.students for select to authenticated
using (public.is_school_member(students.school_id));
create policy students_insert_principal on public.students for insert to authenticated
with check (public.has_school_role(students.school_id, 'principal'));
create policy students_update_principal on public.students for update to authenticated
using (public.has_school_role(students.school_id, 'principal'))
with check (public.has_school_role(students.school_id, 'principal'));

-- class_students (enrollments)  (identical shape)
create policy class_students_select_member on public.class_students for select to authenticated
using (public.is_school_member(class_students.school_id));
create policy class_students_insert_principal on public.class_students for insert to authenticated
with check (public.has_school_role(class_students.school_id, 'principal'));
create policy class_students_update_principal on public.class_students for update to authenticated
using (public.has_school_role(class_students.school_id, 'principal'))
with check (public.has_school_role(class_students.school_id, 'principal'));

-- teacher_assignments: read for members; ended_at update for principals (§5 narrows the column)
create policy teacher_assignments_select_member on public.teacher_assignments for select to authenticated
using (public.is_school_member(teacher_assignments.school_id));
create policy teacher_assignments_update_principal on public.teacher_assignments for update to authenticated
using (public.has_school_role(teacher_assignments.school_id, 'principal'))
with check (public.has_school_role(teacher_assignments.school_id, 'principal'));
-- no insert policy: assign_teacher_to_class RPC only
```

Note on `classes_insert_principal` etc.: `with check` tests the **row being written**, so a principal cannot smuggle a row into another School even with a hand-crafted request.

## 4. Attendance (read-only to clients — AR-10)

```sql
create policy attendance_sessions_select_member on public.attendance_sessions
  for select to authenticated
using (public.is_school_member(attendance_sessions.school_id));

create policy attendance_records_select_member on public.attendance_records
  for select to authenticated
using (public.is_school_member(attendance_records.school_id));

-- That is all. No insert/update/delete policies exist on either table, ever.
```

## 5. Hardening below RLS

RLS says "which rows"; column privileges say "which operations reach the table at all". Belt and braces on every RPC-only table:

```sql
-- attendance: clients have zero write route (AR-10), even if a policy were mis-added later
revoke insert, update, delete on public.attendance_sessions, public.attendance_records
  from authenticated;

-- membership & academic years: RPC-created only
revoke insert, update, delete on public.school_memberships, public.academic_years from authenticated;
revoke insert on public.schools from authenticated;

-- invitations: only the status column, only to trigger the revoke guard
revoke insert, update, delete on public.school_invitations from authenticated;
grant update (status) on public.school_invitations to authenticated;

-- teacher_assignments: only ended_at may be touched by clients
revoke insert, update, delete on public.teacher_assignments from authenticated;
grant update (ended_at) on public.teacher_assignments to authenticated;
```

The `tg_school_invitations_status_transition` and `tg_teacher_assignments_ended_at` triggers ([DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md#guard-triggers-business-transitions)) constrain what those single-column updates may do.

## 6. RPC function grants

```sql
-- all 7 canonical RPCs:
revoke all on function public.<rpc>(...) from public, anon;
grant execute on function public.<rpc>(...) to authenticated;
-- helpers is_school_member / has_school_role: same treatment
```

## 7. What these policies deliberately do NOT allow

| Tempting shortcut | Why rejected |
|---|---|
| `using (school_id = <client-supplied>)` anywhere | Client state is never authorization (NFR-SEC-02) |
| Teacher `update` on `class_students` (e.g. to "fix" a roster) | Roster changes are Principal-only (FR-ASSIGN/FR-STUDENT owners) |
| Any `delete` policy | History preservation (DD-05); lifecycle is soft |
| `attendance_records` update policy for principals | Corrections must run through `correct_attendance` so audit columns are stamped atomically (AR-06) |
| Policies granting cross-School reads to "platform" role | No such role exists in the MVP |

Test coverage for every policy above is specified in `07-testing/RLS_TEST_CASES.md` (planned) and summarized in `06-security/ROLE_PERMISSION_MATRIX.md` (planned).
