# Database Tests

| | |
|---|---|
| **Status** | ✅ As-built (suites live; this page maps them) |
| **Audience** | Developers, QA |
| **Depends on** | [TEST_STRATEGY.md](TEST_STRATEGY.md), [RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md) |
| **Feeds** | [RLS_TEST_CASES.md](RLS_TEST_CASES.md), [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) |

## Purpose

The database-layer test inventory: what each shell suite proves, how to run it, and its as-built pass state. All suites create their fixtures **through real flows** (auth API signups + RPCs); the only harness interventions are documented time/date rewinds on rows the real flows created.

## The suites (`npm run test:db`)

| Suite | Scope | Checks | Proves |
|---|---|---|---|
| `ip1_smoke.sh` | schema baseline | RLS enabled on all tables, policy counts vs the register, signup→profiles trigger, non-member sees 0 rows | the foundation didn't drift |
| `ip2_rpc_tests.sh` | the student-attendance world | **45** | every `classpulse.<code>` error reproduced at least once + the vertical slice + atomic submit semantics + corrections auditing + summary counts |
| `ip2_edge_tests.sh` | Edge Function | **14** | fail-closed guard chain (401/400/404/403×2/409) + **real delivery into Mailpit** via the Resend mock (AD-23) + `email_sent_at` stamping |
| `ip5_security_tests.sh` | isolation & abuse | **39** | the threat matrix: cross-tenant reads/RPC abuse, direct-write bypass, role escalation, deletes, token tampering ([RLS_TEST_CASES.md](RLS_TEST_CASES.md)) |
| `ip6_teacher_attendance.sh` | AD-19 surface | **19** | teacher-attendance rules: one session/school/day, full teacher roster, role gates, billing-gate coexistence |
| `ip7_billing.sh` | AD-24 ladder | **24** | trial auto-creation, plan selection + invoice math (750/1,500/2,500/custom, annual ×10), grace countdowns, blocked submissions with reads intact, payment unblock, lazy rollover |

## Conventions

- **Roles**: each check runs as `authenticated` with `request.jwt.claims` pinned to a real signup's `sub` — exactly what PostgREST does per request.
- **Denials are valid in three forms** (`expect_deny`): `permission denied` (GRANT layer), RLS error, or silent `UPDATE 0` — all are correct denies.
- **Harness-only manipulations**: rewinding `trial_ends_at`, invoice `due_date`, or period dates to reach otherwise-time-gated states; never used to create data.
- **Targets**: local stack by default; `DB_URL`/`API_URL`/`ANON` overrides point the same suites at production (used by the deploy pipeline for ip5/ip6).

## Cadence

Every local iteration (`npm run test:db`) · every deploy (ip5 + ip6 vs production) · nightly CI on a runner-hosted stack · billing (ip7) runs locally and in the nightly job.

## Not covered here (by design)

Unit-level logic (Vitest/jest — `TEST_STRATEGY.md`), browser journeys (Playwright), device-level mobile E2E (deferred).
