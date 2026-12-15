# Feature: Attendance

| | |
|---|---|
| **Status** | ✅ As-built (F11–F15, AR-01…AR-10, AD-19 teacher attendance, AD-24 billing gate) |
| **Audience** | Developers, QA |
| **Depends on** | [ATTENDANCE_WORKFLOW.md](../03-backend/ATTENDANCE_WORKFLOW.md), [MVP_SCOPE](../00-foundation/MVP_SCOPE.md#attendance-rules) |
| **Feeds** | [DASHBOARDS_AND_REPORTING.md](DASHBOARDS_AND_REPORTING.md) |

## Student attendance (F12) — web + mobile (AD-25 parity)

1. Teacher opens an **assigned** class → roster loads, everyone defaulted **present** (AR-03); tapping a status cycles present → absent → late (pure `attendance-draft.ts` in `@classpulse/shared`, unit-tested once for both apps). Web surface: Attendance → **Take attendance** tab (the teacher's default view); mobile surface: the Attendance tab.
2. Submit → `submit_attendance(class, schoolLocalToday, full roster)` — **one function call = one transaction** (AR-04): session insert (`on conflict do nothing`, AR-01/05) + one record per active enrollment (AR-02, set-equality validated server-side).
3. Date is **always re-derived server-side** from the School's timezone (AR-08) — `date_not_today` otherwise.
4. States handled explicitly: `already_submitted` → read-only view; `roster_mismatch` → "reopen the class"; offline (mobile) → hard gate, nothing queued (AR-09, D10); `school_blocked` → toast/banner + reads intact.
5. **Correction (F15, principal — web + mobile)**: `correct_attendance` updates only changed records, stamps `corrected_by/at/note` + session `last_corrected_*`; no time window (AD-08); teachers have no route (AR-06). Mobile correction lives in the Attendance screen's session-records drill-down (status cycle + note, principal-only UI).

## Teacher attendance (AD-19) — web + mobile (AD-25 parity)

`submit_teacher_attendance(school, records)` — vice principals and principals submit **one session per School per school-local date** covering **all teacher Memberships** (snapshot roster); no corrections in v1. Surfaces: web Attendance → Teachers tab (`teacher-attendance-panel`); mobile Attendance → **Teachers** section (same panel behavior: roster defaults present, tap-cycle, offline gate, immutable read-only submitted view).

## Billing gate (AD-24)

Both submission RPCs raise `school_blocked` when the School's derived billing state is blocked (trial or invoice long unpaid). **Reads and corrections/history are never blocked** — NFR-INT-02.

## History (F14)

Web: day view (`class_day_summary`), session drill-down, date-range list, per-student view. Mobile: session list with **selectable 30/90/365-day ranges** + per-student drill-down with correction notes.

## Rule → enforcement map

Complete table in [ATTENDANCE_WORKFLOW.md §5](../03-backend/ATTENDANCE_WORKFLOW.md) — every AR rule names its constraint, RPC step or client gate.

## Verified by

`ip2_rpc_tests.sh` (every error + atomicity semantics) · `ip5_security_tests.sh` (fabrication/edit bypass denied) · `ip6_teacher_attendance.sh` (24 checks) · `ip7_billing.sh` (gate) · shared units (draft cycling — `attendance-draft.test.ts`) · web E2E (day view, teacher tab, **teacher web-submission journey**) · mobile component tests (`teacher-attendance-panel.test.tsx`: roster default-present, cycle, immutable submitted view, offline gate).
