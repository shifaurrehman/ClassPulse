# Acceptance Criteria

| | |
|---|---|
| **Status** | ✅ As-built — feature → proof matrix |
| **Audience** | Product owner, QA, reviewers |
| **Depends on** | [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md) (F01–F20 done-when), all suites |
| **Feeds** | Release sign-off |

## Purpose

The definition-of-done ledger: every feature F01–F20 with its positive path **and** its verified negative case(s) (positive-only = not done, per IMPLEMENTATION_PHASES). Proof codes: **ip1/ip2/ip2e/ip5/ip6/ip7** shell suites · **U** unit/component tests · **E2E** Playwright · **PC** [PILOT_CHECKLIST](../08-delivery/PILOT_CHECKLIST.md) manual loop.

| Feature | Done when (positive) | Negative case verified | Proof |
|---|---|---|---|
| F01 Authentication | signup/login/logout/reset work; profile row server-created | generic errors; cross-user profile edit denied | ip1, ip5, U, E2E |
| F02 School creation | one transaction: school + year + principal (+ trial, F20) | blank name / bad timezone rejected | ip2, ip7, E2E |
| F03 Multi-membership | one account, many schools, role each | duplicate membership impossible (unique) | ip2, U |
| F04 School switcher | lists exactly member schools; cache cleared on switch | non-member school → redirect (web) / 0 rows | E2E, ip5 |
| F05 Role resolution | server-side per request; nav adapts | client role claims ignored (RLS floor) | ip5, E2E |
| F06 Class management | create/rename/archive | teacher writes denied; archived class rejects submissions | ip2, ip5 |
| F07 Student management | create/edit/enroll/transfer/deactivate; history preserved | double enrollment rejected; teacher create denied | ip2, ip5, E2E |
| F08 Teacher invitation | email → accept → membership; pending grants nothing | wrong account `email_mismatch`; reuse `invitation_invalid`; expiry; tamper | ip2, ip2e, ip5, PC |
| F09 Assignments | assign/reject-dup/reactivate/end | self-assignment denied; ended stays ended client-side | ip2, ip5 |
| F10 Teacher class list | exactly assigned classes | other schools'/unassigned classes invisible | ip5, U |
| F11 Roster | active roster visible where needed | roster equality enforced on submit | ip2 |
| F12 Attendance submission | ≤30s defaults+exceptions flow; atomic | already/date/roster/offline/not-assigned/blocked all rejected with clear errors | ip2, ip7, U, PC |
| F13 Principal overview | day summary counts + submitted flag | outsider `forbidden` | ip2, E2E |
| F14 History | per-class range + per-student views (W+M) | blocked schools still read history | E2E, ip7 |
| F15 Correction | audited, changed-only stamps | teacher correction `forbidden`; no delete path | ip2, ip5 |
| F16 Role-aware navigation | correct nav/tabs per role per app | data layer holds even with wrong UI | U (navFor), E2E |
| F18 Reports | four tabs, ranges, CSV+PDF export | unit math + escaping verified | U, E2E |
| F19 Settings | account/school/appearance sections write correctly | timezone change confirms + refreshes | U, E2E |
| F20 Billing foundation | trial → plan → invoice → grace → block → unblock ladder | submissions-only blocking; principal cannot self-pay; plan gating | ip7, U, PC |

## Sign-off rule

A release ships when: all suites green locally, CI green on the release PR, deploy verify green (smoke + ip5 + ip6 vs production), and the PILOT_CHECKLIST loop passes on production with real flows. Any red → stop-ship.
