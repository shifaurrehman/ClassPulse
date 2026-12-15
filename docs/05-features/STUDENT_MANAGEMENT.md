# Feature: Student Management

| | |
|---|---|
| **Status** | ✅ As-built (F07, FR-STUDENT-01…05, F11 roster) — web + mobile surface (AD-25) |
| **Audience** | Developers, QA |
| **Depends on** | [GLOSSARY](../00-foundation/GLOSSARY.md) (Students, Enrollment) |
| **Feeds** | [ATTENDANCE.md](ATTENDANCE.md) |

## Behavior (as built) — web `/s/{schoolId}/students` + mobile `/s/{schoolId}/students` (stack route — AD-25)

| Operation | Path | Rules |
|---|---|---|
| Create / edit | PostgREST under principal RLS | full name 1–120; students never have accounts (D03/D04) |
| Enroll | insert into `class_students` | one **active** enrollment per student per academic year (`uq_class_students_active_year` → "already actively enrolled" message) |
| Transfer | end old enrollment (`status='inactive'`, `ended_at`) + insert new | **two client writes — known non-atomic trade-off** (retry recovers; registered in `02-database/DATABASE_DESIGN.md` §3) |
| Deactivate | `inactive_at = now()` | soft; history preserved (NFR-INT-02) |
| Roster (F11) | active enrollments per class | visible to teachers (attendance screen) and principals (management + reports) |

Filters and search (by class, by name) are client-side over the RLS-scoped list — identically on both surfaces (AD-25); write actions render principal-only, so VPs get the screen read-only.

## What the database guarantees

- Enrollment rows are composite-FK-bound to the same School's class, student and academic year — cross-School enrollments are unexpressible.
- Deactivation/transfer never touch attendance rows: past sessions and per-student history stay intact and attributable (R-09, NFR-INT-02).

## Verified by

`ip2_rpc_tests.sh` (roster equality in submissions) · `ip5_security_tests.sh` (teacher create-student denied) · web E2E "students page filters by class and searches by name" · mobile component tests (`src/__screens__/students.test.tsx`: list + filters, VP read-only gating, empty state).
