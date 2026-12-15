# Feature: Dashboards and Reporting

| | |
|---|---|
| **Status** | ✅ As-built (F13, F14, F16 nav, F18 reports, F20 billing surfaces) |
| **Audience** | Developers, QA |
| **Depends on** | [ATTENDANCE.md](ATTENDANCE.md), [AD-20](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) (reports origin) |
| **Feeds** | — |

## Dashboards (F13, web + mobile)

| Surface | Principal / Vice Principal | Teacher |
|---|---|---|
| Web `/s/{id}/dashboard` | KPI tiles (classes, submitted today, not submitted), attendance trend chart, activity feed, my-classes | my classes + submission via Attendance (AD-25) |
| Mobile dashboard tab | day summary (`class_day_summary`) with per-class P/A/L counts, submitted badge + **Management card** (Students/Teachers/Reports — AD-25) | today's assigned classes + submitted state |

`class_day_summary(p_school_id, p_date)` is the shared read model: per active class — submitted flag, roster size, P/A/L counts, submitted_at; unsubmitted sorts first; SECURITY INVOKER (reads through the caller's RLS).

## Reports (F18 — web + mobile, principal + VP)

`/s/{schoolId}/reports` — **client-side aggregations over RLS reads** (no new RPCs/tables, per AD-20's registry discipline): attendance overview, class comparison, student-level with a **low-attendance flag (< 90%)**, teacher attendance + submission discipline — selected as the Students/Teachers entity with preset + custom date ranges and a previous-period delta.

The aggregation logic lives once in `@classpulse/shared` (`reports.ts` — `rateOf`, `studentRows`, `teacherRows`) — both apps derive their reports from the same cached range reads. **CSV export ships on both platforms** (web: Blob download; mobile: OS share sheet via `expo-file-system`/`expo-sharing` — `csvEscape`/`buildCsvText` shared in `csv.ts`); **PDF export stays web-only** (AD-25).

## History (F14) & billing surfaces (F20)

History views live with attendance ([ATTENDANCE.md](ATTENDANCE.md)); billing status surfaces as the Settings → Billing section and the **all-role grace banner — the web school shell and the mobile school layout** (AD-25) — with the same ladder copy on both platforms.

## Verified by

`ip2_rpc_tests.sh` (summary counts + unsubmitted nulls + ordering) · shared unit tests (report aggregations `rateOf`, `studentRows`, `teacherRows`; CSV escaping; `navFor` role logic) · web E2E (dashboard KPIs from seed, reports preset range + KPI strip + CSV download) · component tests (kpi-tile, report-table, **mobile billing-banner ladder + settings sections**).
