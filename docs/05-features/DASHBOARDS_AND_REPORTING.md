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
| Web `/s/{id}/dashboard` | KPI tiles (classes, submitted today, not submitted), attendance trend chart, activity feed, my-classes | my classes + links to history (read-only web, AD-02) |
| Mobile dashboard tab | day summary (`class_day_summary`) with per-class P/A/L counts, submitted badge | today's assigned classes + submitted state |

`class_day_summary(p_school_id, p_date)` is the shared read model: per active class — submitted flag, roster size, P/A/L counts, submitted_at; unsubmitted sorts first; SECURITY INVOKER (reads through the caller's RLS).

## Reports (F18 — web, principal + VP)

`/s/{schoolId}/reports` — four tabs built as **client-side aggregations over RLS reads** (no new RPCs/tables, per AD-20's registry discipline):

1. **Attendance overview** — daily present/absent/late across the School
2. **Class comparison** — per-class rates side by side
3. **Student-level** — per-student rates with a **low-attendance flag (< 90%)**
4. **Teacher attendance + submission discipline** — the AD-19 data plus who submitted when

Preset and custom date ranges; **CSV and PDF export generated client-side** (`export.test.ts` unit-tested for escaping/math).

## History (F14) & billing surfaces (F20)

History views live with attendance ([ATTENDANCE.md](ATTENDANCE.md)); billing status surfaces as the Settings → Billing section and the all-role grace banner ([PRICING_STRATEGY.md](../00-foundation/PRICING_STRATEGY.md)).

## Verified by

`ip2_rpc_tests.sh` (summary counts + unsubmitted nulls + ordering) · shared unit tests (report aggregations `rateOf`, `studentRows`, `teacherRows`; CSV escaping; `navFor` role logic) · web E2E (dashboard KPIs from seed, reports preset range + KPI strip + CSV download) · component tests (kpi-tile, report-table).
