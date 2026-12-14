# Feature: School Creation and Switching

| | |
|---|---|
| **Status** | ✅ As-built (F02, F03, F04, F05, F06, F20 trial hook) |
| **Audience** | Developers, QA |
| **Depends on** | [GLOSSARY](../00-foundation/GLOSSARY.md), [AD-01](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md), [AD-03](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md), [AD-24](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) |
| **Feeds** | [MULTI_TENANCY.md](../01-architecture/MULTI_TENANCY.md) |

## Creation (F02) — one transaction

`create_school(p_name, p_timezone)` does all of the following atomically:

1. validates name (1–100) and IANA timezone against `pg_timezone_names` (`invalid_input` otherwise)
2. inserts the `schools` row (`created_by = auth.uid()`)
3. auto-creates the **current academic year** = the calendar year in the School's timezone (AD-03: label `'2026'`, Jan 1 – Dec 31) — there is no academic-year UI in the MVP
4. inserts the creator's **Principal Membership**
5. **auto-creates the billing trial** (AD-24): `school_subscriptions` row, `trialing`, 30 days

A School can never exist without its year, Principal and trial (FR-SCHOOL-01/02).

## Timezone (AD-01)

Chosen at creation (device default suggested in UI — OQ-02), editable by the Principal in Settings with an explicit confirmation (changing it redefines the school-local "today" for attendance, AR-08). Edit refreshes the shell and clears school-scoped caches.

## Multi-membership + switching (F03/F04/F05/F06)

| Rule | Where enforced |
|---|---|
| One account, many Schools, one role each | `unique (school_id, profile_id)` |
| Switcher lists exactly the caller's Memberships | server-resolved query, never client-asserted (FR-SCHOOL-04) |
| Entering a workspace clears the previous School's caches | `removeQueries(['school'])` on switch — no stale data can render (FR-SCHOOL-06) |
| Role for the session derives from the selected School's Membership, re-resolved per request | web school layout (server) / mobile tabs layout; the Zustand workspace is UI context only |

## Verified by

`ip1_smoke.sh` (RLS baseline) · `ip2_rpc_tests.sh` (create_school vertical slice + validation errors) · `ip7_billing.sh` (trial auto-created with every school) · web E2E principal journey (create → dashboard) · school-section component tests (timezone change flow).
