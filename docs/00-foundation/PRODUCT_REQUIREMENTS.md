# Product Requirements

| | |
|---|---|
| **Status** | ✅ Written — Phase 1 |
| **Audience** | Implementing developer, QA, reviewers |
| **Depends on** | [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md), [GLOSSARY.md](GLOSSARY.md), [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md) |
| **Feeds** | [MVP_SCOPE.md](MVP_SCOPE.md), `05-features/*` (planned), `07-testing/ACCEPTANCE_CRITERIA.md` (planned) |

## Purpose

Register the functional and non-functional requirements of the MVP in testable form. Every requirement below is verifiable by observation or test; anything not verifiable was rewritten or moved to [MVP_SCOPE.md](MVP_SCOPE.md) as deferred. Requirement IDs are stable and are referenced by feature specifications and acceptance criteria.

**Convention.** "Shall" statements define required behavior. *Surface* indicates where the requirement is visible: **W** = web, **M** = mobile, **DB** = database/RPC, **EF** = Edge Function. All requirements are MVP ✅ unless marked 🔜 post-MVP (none in this register — deferred items live in [MVP_SCOPE.md](MVP_SCOPE.md)).

## 1. Personas

| Persona | Context | Needs |
|---|---|---|
| **Principal** | Signs up, creates one or more Schools. Non-technical. | Set up the school in minutes; see who was absent today; fix mistakes. |
| **Teacher** | Joins via invitation from a Principal. Uses a personal smartphone. | Take attendance for each assigned class quickly; not be blamed for data loss. |

## 2. Functional requirements

### 2.1 Authentication (FR-AUTH)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-AUTH-01 | The system shall let a person create one global account with email + password; account creation shall also create a matching `profiles` row. | W, M, DB | One account per person across all Schools; no account is school-scoped. |
| FR-AUTH-02 | The system shall support login and logout with valid credentials, with sessions persisting across app restarts. | W, M | Supabase Auth sessions. |
| FR-AUTH-03 | After login, the system shall show the list of Schools where the user has a Membership and nothing else until a School is selected. | W, M | Drives `/schools`. |
| FR-AUTH-04 | The system shall allow password reset via email. | W, M | Adopted default [AD-10](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |
| FR-AUTH-05 | The system shall reject invalid credentials, unknown emails and duplicate signups with generic, non-enumerating error messages. | W, M | No feedback that reveals whether an email exists. |

### 2.2 School & membership (FR-SCHOOL)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-SCHOOL-01 | The system shall allow any authenticated user to create a School through the `create_school` RPC; the creator shall immediately hold a Principal Membership in it. | W, M, DB | Self-service; no approval step. |
| FR-SCHOOL-02 | `create_school` shall also create exactly one current **academic year** for the new School. | DB | Adopted default [AD-03](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |
| FR-SCHOOL-03 | The system shall capture the School's IANA timezone at creation and let the Principal edit it. | W, DB | Adopted default [AD-01](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register); underpins FR-ATT-06. |
| FR-SCHOOL-04 | The School switcher shall list only Schools where the current user has a Membership, resolved server-side. | W, M | Never a client-asserted list. |
| FR-SCHOOL-05 | On selecting a School, the system shall resolve the user's role from that School's Membership and adapt navigation and permissions accordingly. | W, M, DB | Role comes from `school_memberships.role`, checked server-side. |
| FR-SCHOOL-06 | Switching Schools shall clear all School-scoped client caches so no data from the previous School is displayed. | W, M | Detailed in `04-frontend/STATE_MANAGEMENT.md` (planned). |

### 2.3 Class management (FR-CLASS)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-CLASS-01 | The system shall let a Principal create a Class belonging to the School's current academic year, with a name unique within that year. | W, DB | e.g. "Grade 5 – A". |
| FR-CLASS-02 | The system shall let a Principal rename or edit a Class. | W, DB | |
| FR-CLASS-03 | The system shall let a Principal archive a Class; archived classes stop appearing for new attendance but keep all history. | W, DB | Soft state, never hard delete. |

### 2.4 Student management (FR-STUDENT)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-STUDENT-01 | The system shall let a Principal create a Student owned by the School (name + minimal fields); Students never have accounts. | W, DB | |
| FR-STUDENT-02 | The system shall let a Principal edit a Student's details. | W, DB | |
| FR-STUDENT-03 | The system shall let a Principal enroll a Student into a Class; the database shall enforce **at most one active Enrollment per Student per academic year**. | W, DB | Constraint, not app logic. |
| FR-STUDENT-04 | The system shall display the roster of active enrollments for a Class. | W, M | Mobile: teachers see the roster while taking attendance. |
| FR-STUDENT-05 | The system shall let a Principal deactivate a Student or move the Student to another Class (ending the old Enrollment, creating a new one); all prior attendance shall remain intact and queryable. | W, DB | History preservation is a data rule, not a UI behavior. |

### 2.5 Teacher management & invitations (FR-TEACHER)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-TEACHER-01 | The system shall let a Principal send a School invitation to an email address via `create_school_invitation`, causing an invitation email with an accept link. | W, DB, EF | Email sent by `send-school-invitation` Edge Function. |
| FR-TEACHER-02 | A pending invitation shall grant **zero** access to the School; only acceptance creates a Membership. | DB | Membership rows are created only by `accept_school_invitation`. |
| FR-TEACHER-03 | The system shall support both invitees with an existing account (accept after login) and invitees without one (account creation via invite link), without allowing the inviter to set or know any password. | DB, EF | Adopted default [AD-04](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |
| FR-TEACHER-04 | The system shall let a Principal list the School's Memberships and pending School invitations with status. | W | |
| FR-TEACHER-05 | The system shall let a Principal revoke a pending invitation, after which its token is unusable. | W, DB | |
| FR-TEACHER-06 | Invitations shall be single-use, expire after 7 days, and store only a hash of the token. | DB, EF | Adopted default [AD-06](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |
| FR-TEACHER-07 | MVP invitations shall create **Teacher** Memberships only. | DB | Adopted default [AD-05](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |

### 2.6 Teacher assignments (FR-ASSIGN)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-ASSIGN-01 | The system shall let a Principal assign a Teacher Membership to a Class via `assign_teacher_to_class`, preventing duplicates. | W, DB | Assignments are many-to-many; classes never rely on a single teacher column. |
| FR-ASSIGN-02 | The system shall let a Principal end a Teacher assignment; historical attendance remains attributed. | W, DB | |
| FR-ASSIGN-03 | A Teacher shall see only the classes of their active assignments within the selected School. | W, M, DB | Enforced by RLS, not by UI filtering. |

### 2.7 Attendance (FR-ATT)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-ATT-01 | The database shall allow **at most one Attendance session per Class per date**. | DB | Unique constraint. |
| FR-ATT-02 | Submitting attendance shall create one Attendance record for every student with an active Enrollment in the Class, defaulting to `present` unless the Teacher marks an exception (`absent` / `late`). | M, DB | Teacher marks exceptions, not the full list. |
| FR-ATT-03 | `submit_attendance` shall create the session and all records **atomically** — all rows or none. | DB | Single transactional RPC. |
| FR-ATT-04 | A Teacher shall not be able to modify a submitted Attendance session; a second submission for the same Class and date shall be rejected. | DB | Correction is the only edit path (FR-ATT-10). |
| FR-ATT-05 | A Teacher shall be able to submit attendance only for a Class with an active Teacher assignment for them. | DB | RPC check + RLS. |
| FR-ATT-06 | A Teacher shall be able to submit attendance only for the School's **current local date**, computed from the School's timezone server-side. | DB | Adopted default [AD-01](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |
| FR-ATT-07 | Attendance status values shall be exactly `present`, `absent`, `late`. | DB | Enum/ CHECK constraint. |
| FR-ATT-08 | The system shall give a Principal a per-class summary of any date via `class_day_summary` (submitted vs not, counts per status). | W, M, DB | Powers the overview screen. |
| FR-ATT-09 | The system shall show basic attendance history: per Class by date range, and per Student. | W, M | "Basic" — see [MVP_SCOPE.md](MVP_SCOPE.md). |
| FR-ATT-10 | A Principal shall be able to correct records of a submitted session via `correct_attendance`; each correction shall be stamped with who, when, and an optional note. No time window applies in the MVP. | W, DB | Adopted defaults [AD-07](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register), [AD-08](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |
| FR-ATT-11 | Authenticated clients shall have **no direct write path** to `attendance_sessions` or `attendance_records`; writes occur only inside RPC functions. | DB | RLS deny + no exposing grants. |

### 2.8 Navigation (FR-NAV)

| ID | Requirement | Surface | Notes |
|---|---|---|---|
| FR-NAV-01 | Both apps shall render navigation from the resolved role for the selected School (Principal vs Teacher). | W, M | Route lists are canonical in [GLOSSARY.md](GLOSSARY.md#routes). |
| FR-NAV-02 | A Teacher signing into the web app shall get a read-only view (their classes and attendance history) with no management screens. | W | Adopted default [AD-02](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register). |

## 3. Non-functional requirements

| ID | Requirement | Area |
|---|---|---|
| NFR-SEC-01 | All authorization decisions shall be enforced in PostgreSQL (RLS policies and RPC checks). Client-side role or School information shall never be trusted as authorization input. | Security |
| NFR-SEC-02 | No client-provided `school_id`, role or `user_id` shall be trusted for authorization; identity comes from `auth.uid()` and access from Membership rows. | Security |
| NFR-SEC-03 | Clients shall hold only the Supabase publishable key; the service-role key shall exist only inside Edge Functions. | Security |
| NFR-SEC-04 | RLS shall be enabled on every table containing tenant data, with deny-by-default policies. | Security |
| NFR-INT-01 | Attendance submission and correction shall be atomic and constraint-consistent under concurrent attempts (two teachers, same class/date: exactly one wins, the other gets a clear error). | Integrity |
| NFR-INT-02 | Attendance history shall remain intact and attributable when a Student is deactivated, transfers Class, or a Teacher assignment ends. | Integrity |
| NFR-PERF-01 | Attendance submission and day-overview loads shall complete in under ~2 s on a typical 4G connection (target, not SLA). | Performance |
| NFR-PERF-02 | School-scoped list screens (classes, students, teachers) shall render within ~1 s for a school of the assumed scale. | Performance |
| NFR-USA-01 | A Teacher shall be able to submit attendance for a class of 30 students in ≤ ~30 s using defaults + exceptions. | Usability |
| NFR-USA-02 | All destructive or rejected operations shall surface human-readable errors (validation, permission, connectivity), never silent failures. | Usability |
| NFR-MAINT-01 | Both apps shall consume types, Zod schemas and constants from the shared TypeScript package; no duplicated schema definitions across apps. | Maintainability |
| NFR-MAINT-02 | Naming shall follow the canonical registry in [GLOSSARY.md](GLOSSARY.md) in code, SQL and docs. | Maintainability |
| NFR-COMP-01 | Mobile attendance submission shall require network connectivity; offline attempts shall fail with an explicit message and queue nothing (offline sync is post-MVP). | Compatibility |

Assumed school scale behind the performance targets: see [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md#3-product-assumptions).

## 4. Deferred requirements

Nothing in this register is deferred. The consciously deferred capabilities (billing, portals, exams, offline sync, …) with rationale live in [MVP_SCOPE.md](MVP_SCOPE.md#deferred-capabilities) and `09-future/POST_MVP_ROADMAP.md` (planned).

## 5. Traceability

| Requirement area | Feature specification (Phase 5) | Verified by (Phase 6) |
|---|---|---|
| FR-AUTH | `05-features/AUTHENTICATION.md` | `07-testing/RLS_TEST_CASES.md`, `07-testing/ACCEPTANCE_CRITERIA.md` |
| FR-SCHOOL | `05-features/SCHOOL_CREATION_AND_SWITCHING.md` | same |
| FR-CLASS / FR-STUDENT | `05-features/CLASS_MANAGEMENT.md`, `05-features/STUDENT_MANAGEMENT.md` | same |
| FR-TEACHER | `05-features/TEACHER_MANAGEMENT.md` | `07-testing/RLS_TEST_CASES.md` (invitation security) |
| FR-ASSIGN | `05-features/TEACHER_ASSIGNMENTS.md` | same |
| FR-ATT | `05-features/ATTENDANCE.md` | `07-testing/DATABASE_TESTS.md`, `07-testing/INTEGRATION_TESTS.md` |
| FR-NAV | `04-frontend/ROUTING_AND_NAVIGATION.md` | `07-testing/ACCEPTANCE_CRITERIA.md` |
| NFR-* | `06-security/*` | `06-security/SECURITY_CHECKLIST.md`, `07-testing/*` |

The full requirement → test-case matrix is produced in `07-testing/ACCEPTANCE_CRITERIA.md` (planned).
