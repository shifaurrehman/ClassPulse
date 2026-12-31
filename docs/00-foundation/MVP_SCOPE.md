# MVP Scope

| | |
|---|---|
| **Status** | ✅ Written — Phase 1 |
| **Audience** | Implementing developer, reviewers, stakeholders |
| **Depends on** | [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md), [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md), [GLOSSARY.md](GLOSSARY.md) |
| **Feeds** | All later documents — this is the scope contract |

## Purpose

Define exactly what the 48-hour MVP contains and, just as importantly, what it does not. Every feature below has a testable done-when. If a capability is not listed here as MVP ✅, it must not appear in implementation, and documents must not assume it. Deferred items are tracked with IDs (`Dnn`) so later documents can reference them without re-litigating.

## In scope — the MVP + post-MVP extension features

Surfaces: **W** = web, **M** = mobile. Feature IDs `F01`–`F20` are referenced throughout the documentation (`F17`–`F20` are the registered post-MVP scope extensions; **F21** is spec-only — issue #56, build in the 90-day window).

| ID | Feature | Actors | Surface | Done when |
|---|---|---|---|---|
| F01 | Authentication (sign up / log in / log out, password reset) | Anyone | W, M | New user can create an account and log in; FR-AUTH-01…05 hold. |
| F02 | School creation (self-service) | Authenticated user | W, M | `create_school` makes the School + current academic year + creator's Principal Membership in one transaction. |
| F03 | Multiple School memberships per account | Principal, Teacher | W, M | One account can hold Memberships in several Schools simultaneously, each with its own role. |
| F04 | School switcher | All members | W, M | User sees exactly their member Schools; selecting one enters that workspace and clears the previous School's caches. |
| F05 | School-specific role resolution | All members | W, M, DB | Role always derives from the selected School's Membership server-side; nav and permissions adapt. |
| F06 | Class management | Principal | W, M | Principal can create, rename, archive classes in the current academic year. |
| F07 | Student management | Principal | W, M | Principal can create/edit Students, enroll them (one active Enrollment per academic year), deactivate, and transfer preserving history. |
| F08 | Teacher invitation | Principal (inviter), Teacher (invitee) | W, M, DB, EF | Invitation email sent; acceptance creates a Teacher Membership; pending invitations grant nothing. |
| F09 | Teacher-class assignment | Principal | W, M | `assign_teacher_to_class` links a Teacher Membership to a Class; duplicates rejected; assignment can end. |
| F10 | Teacher class list | Teacher | W, M | Teacher sees exactly their assigned classes in the selected School. |
| F11 | Student roster | Teacher, Principal | M, W | Active roster per class is visible while taking attendance and in management views. |
| F12 | Daily attendance submission | Teacher | W, M | Teacher submits one atomic session per class per date; defaults `present`, marks exceptions; rules in [Attendance rules](#attendance-rules). |
| F13 | Principal attendance overview | Principal | W, M | Per-class day summary (`class_day_summary`) shows submitted/not-submitted and status counts; mobile dashboard adds an attendance gauge (arc %) toggleable between students and teachers. |
| F14 | Basic attendance history | Teacher, Principal | W, M | Per-class date-range view and per-student view of past sessions. |
| F15 | Principal attendance correction | Principal | W, M | `correct_attendance` updates records of a submitted session, audited (who/when/note). |
| F16 | Role-aware navigation (web + mobile) | All members | W, M | Principals and Teachers each get correct nav for the selected School; every capability is reachable on both platforms (AD-25). |
| F17 | Teacher attendance (AD-18, AD-19) | Vice Principal, Principal | W, M | `submit_teacher_attendance` records one session per School per day covering all teacher Memberships; Principal dashboard shows Teachers present/absent KPIs. Post-MVP scope extension, registered in ASSUMPTIONS_AND_CONSTRAINTS. |
| F18 | Reports (AD-20 follow-up, restructured AD-26) | Principal, Vice Principal | W, M | Read-model reports over client-side aggregations of RLS reads (no new RPCs/tables), organized as three tabs with drill-downs: **Classes** (all-classes comparison + individual class report with session log), **Students** (at-risk table with low-attendance flag < 90% + individual student report with day-by-day timeline), **Teachers** (all-teachers attendance + submission discipline + individual teacher report). Preset + custom date ranges; exports scoped to the visible tab/filters/drill-down — CSV and PDF generated client-side on web, mobile gets view + CSV share. PDF export stays web-only (AD-25). |
| F19 | Settings (AD-21) | All members | W, M | Sectioned settings page: Account (display name via `profiles_update_self`, password change via Supabase auth), Appearance (light/dark/system), School profile (name + timezone via `schools_update_principal`, principals only, timezone behind a confirmation), and read-only school/role/year info. No new RPCs, tables, or write paths. The appearance toggle stays web-only — mobile follows the system theme (AD-25). |
| F20 | Billing foundation (AD-24) | Principal (writes), All members (status) | W, M, DB | Linear PKR 10/student plans (packages 750/1,500/2,500 + custom), 1-month trial auto-created with the School, annual = 2 months free on everything, grace ladder (default 10 days) with countdown banners, `school_blocked` on attendance submissions only when unpaid past grace, operator-side payment recording (`scripts/billing/record-payment.sh`), manual bank/cash collection — no gateway. |
| F21 | School-side fees — **Phases A–C shipped** (migration, web surfaces, mobile + parent artifact; #96–#98); Phase D (partner beta) pending #99 | Principal, Vice Principal (teachers denied at RLS) | W, M, DB | Fee heads + per-class×year assignments, idempotent per-period invoice issuing with snapshot pricing, append-only payment recording (**paid derived, never stored**), derived defaulter reporting — **reporting-only: no fee state ever blocks anything**, and the per-invoice PDF/CSV share artifact reaches parents via the school's own WhatsApp. Manual collection first (no gateway — dated P2); separate domain from the SaaS subscription. Spec: [05-features/FEES.md](../05-features/FEES.md); planned tables/RPCs registered in GLOSSARY. |

Deliberate boundary decisions inside these features (all adopted defaults, see [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md#4-adopted-defaults-register)): academic years are auto-created at School creation with no management UI (AD-03); invitations create Teacher Memberships only (AD-05); corrections have no time window (AD-08); Teachers submit attendance on web too (AD-02 superseded by AD-25 platform parity); a `/invite` route exists on both apps (AD-12).

## Attendance rules

Locked domain rules for F12–F15. These are product law: later design documents (→ `03-backend/ATTENDANCE_WORKFLOW.md`, `02-database/DATABASE_CONSTRAINTS.md`, planned) must satisfy every line.

**Statuses:** `present` · `absent` · `late` — no others.

| # | Rule |
|---|---|
| AR-01 | One Attendance session per Class per date (uniqueness enforced by the database). |
| AR-02 | A submission covers all students with an active Enrollment in the Class at submission time. |
| AR-03 | Default status is `present`; the Teacher marks exceptions only. |
| AR-04 | Submission is atomic through the `submit_attendance` RPC: session + all records, or nothing. |
| AR-05 | Teachers cannot overwrite a submitted session; re-submission for the same Class/date is rejected. |
| AR-06 | Principals may correct a submitted session through the authorized `correct_attendance` operation; every correction is audited. |
| AR-07 | Teachers can submit only for classes with an active Teacher assignment of theirs. |
| AR-08 | Teacher submission is limited to the School's current local date, computed server-side from the School timezone. |
| AR-09 | Mobile submission requires network connectivity; there is no offline queue (D10). |
| AR-10 | No direct client writes to attendance tables under any role (RPC is the only write path). |

## Deferred capabilities

Consciously out of the MVP. Each item lists what the MVP does instead, so the boundary is unambiguous. Post-MVP sequencing: `09-future/POST_MVP_ROADMAP.md` (planned).

| ID | Capability | MVP behavior instead |
|---|---|---|
| D01 | Billing & subscriptions | **Partially lifted (AD-24/F20):** plans, trial, invoices and grace-then-block enforcement exist (manual bank/cash collection, no gateway). Still deferred: payment processing/gateway, proration, email dunning. |
| D02 | Fees & invoices | 🕘 Spec merged (F21, issue #56 — [05-features/FEES.md](../05-features/FEES.md)): fee structures, student invoices, append-only payments, defaulter reporting; manual collection first (AD-28). **Dated commitment: build lands in the 90-day window** (Phase A migration → web → mobile/reach → design-partner beta at ≥2 schools). |
| D03 | Parent portal | Parents do not exist as accounts; Students have no login. |
| D04 | Student portal | Same as D03. |
| D05 | Exams & grading | Attendance is the only recorded academic activity. |
| D06 | Timetables | A Teacher sees "today's classes" as simply their assigned classes; no time-of-day scheduling. |
| D07 | Messaging | No in-app or email messaging outside the single invitation email. |
| D08 | Push notifications | No push of any kind; refresh-based UI only. |
| D09 | Multiple campuses | One campus per School; no campus entity. |
| D10 | Offline attendance sync | Online-only submission with explicit connectivity errors (NFR-COMP-01). |
| D11 | Advanced analytics | Trend chart, dashboards, and the tabbed/drill-down report suite with exports ship (F13, F14, F18/AD-26); what stays deferred is *advanced* analytics — risk scoring, intervention tracking, comparative/predictive work. |
| D12 | Bulk CSV import | ✅ Shipped (2026-12-17, issue #54): students/classes CSV import on the web — shared parser, dry-run preview, existing RLS-scoped write paths. |

Adjacent configuration-level deferrals (not product features): custom SMTP is swapped in post-MVP if Supabase built-in email limits bite (AD-09); platform superadmin tooling does not exist (D13, operational scope).

## Scope guardrails

Hard boundaries protecting the 48-hour budget — violations are defects, not enhancements:

1. **No new roles.** Exactly `principal` and `teacher`. No school Admin, no superadmin UI.
2. **No second backend.** Supabase only: Auth, PostgreSQL with RLS, RPCs, one Edge Function. No custom API server.
3. **No changes to the locked stack** (see [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md#1-technology-constraints-locked)). Substitutions require an ADR in `01-architecture/ARCHITECTURE_DECISIONS.md` (planned).
4. **No direct attendance writes** from clients — ever, for any role (AR-10).
5. **No feature ships half-in**: a deferred item must not leave orphan tables, dead UI or stub endpoints behind.
6. **English-only UI** in the MVP.

## Non-goals vs deferred

- *Deferred* (D01–D13): planned for post-MVP, tracked in the roadmap.
- *Non-goals*: things this product may never do or that are out of its problem space (e.g. hosting other tenants' custom apps). The MVP documentation only tracks deferrals.
