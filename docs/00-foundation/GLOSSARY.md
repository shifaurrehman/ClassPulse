# Glossary and Canonical Naming Registry

| | |
|---|---|
| **Status** | ✅ Written — Phase 1 |
| **Audience** | Everyone touching code, SQL or docs |
| **Depends on** | [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) |
| **Feeds** | **All documents** — this is the single source of truth for names |

## Purpose

Fix the meaning of every domain term and the exact spelling of every canonical name (tables, RPCs, roles, enums, routes, keys). If any document or piece of code disagrees with this registry, this file wins and the other one is wrong. Later phases elaborate signatures and columns; they may not rename anything registered here.

## Canonical terms

| Term | Definition |
|---|---|
| **School** | The tenant. A self-service created organization that owns classes, students, invitations, attendance. Everything School-owned carries a `school_id`. |
| **Principal** | The management role within one School, held via Membership. Full management authority inside that School; no cross-School or platform authority. |
| **Vice Principal** | The staff-management role within one School, held via Membership (AD-18). Operates under the Principal: sees School data as a member and may submit **teacher attendance**; holds no management authority (students, classes, invitations and corrections remain Principal-only). |
| **Teacher** | The staff role within one School, held via Membership. Can submit attendance only for classes with an active Teacher assignment. |
| **Membership** | A row in `school_memberships`: one profile in one School with exactly one role. Created only by `create_school` (creator → Principal) or `accept_school_invitation` (→ Teacher or Vice Principal per the invitation's role). |
| **School invitation** | A pending offer of a Teacher Membership, addressed to an email: single-use token with expiry, hashed at rest. Grants nothing until accepted. |
| **Academic year** | A per-School period (label, start/end dates) framing classes and enrollments. Exactly one is *current* per School in the MVP; auto-created with the School (AD-03). |
| **Class** | A teaching unit within a School and academic year (e.g. "Grade 5 – A"). Named uniquely within its academic year; archivable, never hard-deleted. |
| **Student** | A School-owned learner record. Students never have accounts or logins. |
| **Enrollment** | A row in `class_students`: a Student in a Class for an academic year, `active` or `inactive`. At most one active Enrollment per Student per academic year. |
| **Teacher assignment** | A row in `teacher_assignments`: a Teacher Membership attached to a Class. Many-to-many; classes never rely on a single teacher column. |
| **Attendance session** | One Class's attendance for one date (`attendance_sessions`). Exists only after a successful `submit_attendance`; never edited by Teachers. |
| **Attendance record** | One Student's status within an Attendance session (`attendance_records`): `present`, `absent` or `late`, plus correction audit columns. |

### Secondary terms

| Term | Definition |
|---|---|
| **Account** | A global Supabase Auth identity (email + password). One per person, spanning all Schools. |
| **Profile** | The `profiles` row mirroring an Account (display name, etc.). Created at signup. |
| **Tenant** | Technical synonym for School, used only as an adjective ("tenant isolation", "tenant tables"). |
| **Workspace** | The client-side context of the currently selected School: a selection filter for UI and queries — **never** an authorization fact. |
| **Roster** | The list of Students with active Enrollments in a Class. |
| **Day summary** | The `class_day_summary` view of a date: per class, submitted or not, counts per status. |
| **Auth session** | The Supabase Auth login session. The bare word "session" is banned — see [Anti-terms](#anti-terms). |

## Naming registry

### Tables (15 — exhaustive for the MVP)

| # | Table | One-line purpose |
|---|---|---|
| 1 | `profiles` | One row per Account; global identity anchor for memberships and attributions. |
| 2 | `schools` | Tenant root: name, timezone (AD-01). |
| 3 | `school_memberships` | Profile ↔ School with role `principal` \| `vice_principal` \| `teacher` (AD-18). |
| 4 | `school_invitations` | Pending Teacher/Vice Principal invitations: email, role, token hash, expiry, status. |
| 5 | `academic_years` | Per-School period; `is_current` on exactly one per School. |
| 6 | `classes` | Teaching unit per School + academic year; archivable. |
| 7 | `students` | School-owned learner record. |
| 8 | `class_students` | Enrollment: Student ↔ Class; `active` \| `inactive`. |
| 9 | `teacher_assignments` | Teacher Membership ↔ Class; active or ended. |
| 10 | `attendance_sessions` | One per Class per date; created only by `submit_attendance`. |
| 11 | `attendance_records` | One per Student per Attendance session; status + correction audit columns. |
| 12 | `teacher_attendance_sessions` | One per School per date; created only by `submit_teacher_attendance` (AD-19). |
| 13 | `teacher_attendance_records` | One per teacher Membership per Teacher Attendance session; status only (no corrections in v1, AD-19). |
| 14 | `school_subscriptions` | One per School: plan facts + trial window; `past_due`/`blocked` are derived, never stored (AD-24). |
| 15 | `school_invoices` | Manual collection records per billing period; marked paid operator-side only (AD-24). |

No additional tables may be introduced in the MVP without an ADR and an update to this registry.

#### Planned tables — school-side fees (F21 spec, issue #56; not built)

Names locked early per the registry discipline; the build (planned migration `00012_fees.sql`) promotes these to the as-built list above. Sketches in [05-features/FEES.md](../05-features/FEES.md).

| Planned table | One-line purpose |
|---|---|
| `fee_heads` | Named fee head per School (tuition, admission, exam…) with period type `monthly \| term \| one_time` and a default amount; archivable. |
| `fee_assignments` | Head × Class × academic year with an explicit amount — the per-class fee structure. |
| `student_fee_invoices` | One invoice per actively-enrolled student per period key; `amount` is a snapshot; **paid is derived** from payments, never stored. |
| `fee_payments` | Append-only manual collection records (cash/bank) with recorded-by attribution; corrections are offsetting entries. |

### Roles and enums

| Value domain | Values (exhaustive) |
|---|---|
| `school_memberships.role` | `principal` · `vice_principal` · `teacher` (AD-18) |
| `school_invitations.role` | `teacher` · `vice_principal` (AD-18) |
| Attendance status | `present` · `absent` · `late` |
| `class_students.status` (Enrollment) | `active` · `inactive` |
| `school_invitations.status` | `pending` · `accepted` · `expired` · `revoked` |
| `school_memberships` | No status column in the MVP — existence of the row means active. |
| `attendance_sessions` | No status column in the MVP — existence means submitted; `submitted_at` / `submitted_by` recorded. |
| `classes` lifecycle | `archived_at` timestamp (NULL = active) — no separate status enum. |

### RPC functions (10 — exhaustive, names locked)

Signatures and error contracts are specified in `02-database/RPC_FUNCTIONS.md` (planned); names and purposes are locked here.

| RPC | Purpose | Authorized caller |
|---|---|---|
| `create_school` | Create School + current academic year + creator's Principal Membership in one transaction. | Any authenticated user |
| `create_school_invitation` | Create a single-use School invitation for a Teacher or Vice Principal (AD-18); returns the raw token for delivery. | Principal of the School |
| `accept_school_invitation` | Consume a valid token; create the Membership with the invitation's role. | Any authenticated user holding the token |
| `assign_teacher_to_class` | Attach a Teacher Membership to a Class (rejects duplicates). | Principal of the School |
| `submit_attendance` | Atomically create the Attendance session + records for one Class and date. | Teacher with an active assignment to the Class |
| `submit_teacher_attendance` | Atomically create the Teacher Attendance session + records for one School and date (AD-19). | Vice Principal or Principal of the School |
| `correct_attendance` | Update records of a submitted session; stamps audit columns. | Principal of the School |
| `class_day_summary` | Per-class summary for a date (or range): submitted flag + status counts. | Member of the School |
| `select_school_plan` | End the trial / switch plan: set seats + billing cycle, start a new period, issue the pending invoice (AD-24). | Principal of the School |
| `school_billing_status` | Effective billing state (trialing / grace / active / past_due / blocked), days remaining, plan facts, current invoice; performs lazy period rollover (AD-24). | Member of the School |

#### Planned RPC functions — school-side fees (F21 spec, issue #56; not built)

| Planned RPC | Purpose | Authorized caller |
|---|---|---|
| `issue_fee_invoices` | Create pending invoices for a period key across the given classes; idempotent per (student, period). | Principal or Vice Principal of the School |
| `record_fee_payment` | Append one immutable payment; refresh the invoice's paid total (paid is derived). | Principal or Vice Principal of the School |
| `fee_invoices_read` | Fee read-model: invoices with paid sums and student/class context (defaulter reporting derives from this — nothing about default is stored). | Principal or Vice Principal of the School |

### Edge Functions (1)

| Function | Purpose |
|---|---|
| `send-school-invitation` | Sends the invitation email for an invitation created by `create_school_invitation`; verifies the caller is the inviting Principal and the token hash; holds the service-role key server-side. Contract in `03-backend/EDGE_FUNCTIONS.md`. |

### Routes

Role notes: **platform parity (AD-25)** — every capability ships on both web and mobile; the mobile list below gains the management/report/settings routes, and the web list is unchanged (routes already exist). Teacher attendance (AD-19) and principal corrections live inside `/s/{schoolId}/attendance` on both platforms — no separate route. `/invite` is an adopted default (AD-12). `/reports` and `/settings` originated as web stubs (AD-20) and are now real surfaces (F18/F19). Report drill-downs address the existing `/reports` route with query params — `?tab=`, `?class=`, `?student=`, `?teacher=` (AD-26; the `?date=`/`?session=` precedent) — no new route entries.

| App | Routes |
|---|---|
| Web (Next.js) | `/login` · `/schools` · `/invite` · `/s/{schoolId}/dashboard` · `/s/{schoolId}/classes` · `/s/{schoolId}/students` · `/s/{schoolId}/teachers` · `/s/{schoolId}/attendance` · `/s/{schoolId}/reports` (AD-20) · `/s/{schoolId}/settings` (AD-20) |
| Mobile (Expo Router) | `/login` · `/schools` · `/invite` · `/s/{schoolId}/dashboard` · `/s/{schoolId}/classes` · `/s/{schoolId}/attendance` · `/s/{schoolId}/students` (AD-25) · `/s/{schoolId}/teachers` (AD-25) · `/s/{schoolId}/reports` (AD-25) · `/s/{schoolId}/report-class` · `/s/{schoolId}/report-student` · `/s/{schoolId}/report-teacher` (AD-26 drill-downs; class/student/teacher id + range by query param) · `/s/{schoolId}/settings` (AD-25) |

`{schoolId}` is the School's UUID. Server-side checks re-verify membership for the route's School on every request — the URL is not authorization.

### Query key convention

Shape: `[domain, schoolId?, entity, params?]`. Every School-scoped query key **must** contain the `schoolId`. Examples: `['schools']` · `['school', schoolId, 'classes']` · `['school', schoolId, 'students', classId]` · `['school', schoolId, 'attendance', isoDate]`. Full invalidation rules: `04-frontend/STATE_MANAGEMENT.md` (planned).

### Package names

| Package | Contents |
|---|---|
| `@classpulse/shared` | TypeScript types, Zod schemas, constants (statuses, roles, route builders, query-key factory). Confirmed in Phase 4. |
| `web` · `mobile` | The two applications consuming the shared package. |

## Anti-terms

Use the left word. The right-hand words must not appear in code, docs or UI copy.

| ✅ Say | ❌ Don't say |
|---|---|
| School | institution, academy, organization, org, campus (a School *has* one campus) |
| Student | pupil, learner, child |
| Class | course, section, grade (a Class *name* may contain "Grade 5", but the concept is Class) |
| Attendance session | period, daily record, attendance sheet |
| Attendance record | check-in, mark, entry |
| School invitation | invite code, join link (the *token* travels in a link; the *invitation* is the row) |
| Principal | admin, school admin, owner, headmaster |
| Teacher | instructor, educator, staff (in the role sense) |
| Membership | enrollment-in-school, school role (the role is an attribute of Membership) |
| Enrollment | class registration, class membership |
| Teacher assignment | class teacher, homeroom assignment |
| Attendance session **or** auth session | "session" alone — always qualify which kind |
| superadmin / platform admin | *(does not exist in the MVP — never reference as an actor)* |

## ID conventions

| Prefix | Meaning | Defined in |
|---|---|---|
| `FR-<AREA>-nn` | Functional requirement | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) |
| `NFR-<AREA>-nn` | Non-functional requirement | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) |
| `Fnn` | MVP feature (F01–F16) | [MVP_SCOPE.md](MVP_SCOPE.md) |
| `AR-nn` | Attendance rule (AR-01–AR-10) | [MVP_SCOPE.md](MVP_SCOPE.md#attendance-rules) |
| `Dnn` | Deferred capability | [MVP_SCOPE.md](MVP_SCOPE.md#deferred-capabilities) |
| `PAnn` | Product assumption | [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md) |
| `AD-nn` | Adopted default (AD-01–AD-12) | [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register) |
| `OQ-nn` | Open question / watch item | [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md) |
| `ADR-nn` | Architecture decision record | `01-architecture/ARCHITECTURE_DECISIONS.md` (planned) |
| `TC-<AREA>-nnn` | Test case | `07-testing/*` (planned) |
