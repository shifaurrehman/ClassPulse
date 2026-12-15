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
| Mobile dashboard tab | **attendance gauge** (arc meter + Students/Teachers pill toggle — students from the day summary, teachers from today's teacher-attendance records; pending-chip warning: `3 classes + teachers pending` / `All submitted`), submitted-fraction stat cards (Classes `2/5` submitted · Students `48/60` marked today · Teachers `2/4` marked), day summary (`class_day_summary`) with per-class P/A/L counts, submitted badge + **Management card** (Students/Teachers/Reports — AD-25) | today's assigned classes + submitted state |

`class_day_summary(p_school_id, p_date)` is the shared read model: per active class — submitted flag, roster size, P/A/L counts, submitted_at; unsubmitted sorts first; SECURITY INVOKER (reads through the caller's RLS).

## Reports (F18 — web + mobile, principal + VP; restructured per AD-26)

`/s/{schoolId}/reports` — **client-side aggregations over RLS reads** (no new RPCs/tables, per AD-20's registry discipline), organized as **three report tabs with drill-downs** (AD-26):

| Tab (default first) | All-… view | Drill-down (click a row) |
|---|---|---|
| **Classes** | Class comparison — roster, sessions held, P/A/L, rate, flagged students; null-rate classes (never submitted) sort first and carry a "No sessions" badge | Class report: KPIs, per-student table (reuse `report-table`), session-by-session log (date, submitted, **on-time** = submitted on the session date in the School timezone) |
| **Students** | At-risk table with the **low-attendance flag (< 90%)**, search + class filter | Student report: summary KPIs + **day-by-day status timeline**; the PDF (summary block + daily log) is the parent-shareable artifact |
| **Teachers** | Teacher attendance **+ submission discipline**: assigned classes, sessions submitted / expected (school days × classes proxy), on-time % | Teacher report: own attendance timeline + per-class submission record |

Drill-downs are addressed with query params on the existing route — `?tab=`, `?class=`, `?student=`, `?teacher=` (attendance `?date=`/`?session=` precedent; no new routes). The shared date-range bar (7d/30d/this month/custom + previous-period delta) and the tab-scoped KPI strip sit above the tabs. **Exports are scoped to exactly what is on screen** — active tab, applied filters, or the open drill-down (fixes the pre-AD-26 behavior where exports ignored the table filters).

The aggregation logic lives once in `@classpulse/shared` (`reports.ts` — `rateOf`, `studentRows`, `teacherRows`, `classRows`, `classSessionLog`, `studentTimeline`, `teacherSubmissionRows`) — both apps derive their reports from the same cached range reads. **CSV export ships on both platforms, scoped to the visible category or drill-down** (web: Blob download; mobile: OS share sheet via `src/lib/share-csv.ts` over `expo-file-system`/`expo-sharing` — `csvEscape`/`buildCsvText` shared in `csv.ts`); **PDF export stays web-only** (AD-25) and carries a key/value summary block above the table.

**Mobile (AD-26 parity):** the reports hub picks a category (Classes · Students · Teachers) with the same preset/custom ranges and a scoped KPI strip; rows push stack screens `/report-class`, `/report-student`, `/report-teacher` carrying the selected window by query param — the class report (KPIs + per-student list + session log), the student report (summary + day-by-day timeline), and the teacher report (own attendance + per-class submission record), each with its own scoped CSV share.

## History (F14) & billing surfaces (F20)

History views live with attendance ([ATTENDANCE.md](ATTENDANCE.md)); billing status surfaces as the Settings → Billing section and the **all-role grace banner — the web school shell and the mobile school layout** (AD-25) — with the same ladder copy on both platforms.

## Verified by

`ip2_rpc_tests.sh` (summary counts + unsubmitted nulls + ordering) · shared unit tests (report aggregations `rateOf`, `studentRows`, `teacherRows`, `classRows`, `classSessionLog` incl. timezone on-time, `studentTimeline`, `teacherSubmissionRows`; CSV escaping; `navFor` role logic) · web E2E (dashboard KPIs from seed, reports class comparison → class drill-down → students tab + scoped CSV download → student timeline → teachers tab) · component tests (kpi-tile, report-table, **class-table, teacher-table, student-report**, mobile billing-banner ladder + settings sections) · mobile screen tests (**reports hub categories + drill wiring + teacher discipline, report-student timeline + empty state**).
