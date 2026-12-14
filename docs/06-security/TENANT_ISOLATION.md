# Tenant Isolation

| | |
|---|---|
| **Status** | ✅ As-built |
| **Audience** | Security reviewers |
| **Depends on** | [MULTI_TENANCY.md](../01-architecture/MULTI_TENANCY.md) (model), [RLS_POLICIES.md](../02-database/RLS_POLICIES.md) (register) |
| **Feeds** | [RLS_TEST_CASES.md](../07-testing/RLS_TEST_CASES.md) |

## Purpose

The isolation guarantees and **where each is proven**, at review depth. The five-rule model (T-1…T-5) lives in [MULTI_TENANCY.md](../01-architecture/MULTI_TENANCY.md).

## Guarantees and their proofs

| Guarantee | Proof (scripted, reproducible) |
|---|---|
| A member of School A reads **zero** rows of School B — classes, students, memberships, invitations, sessions, records | `ip5` §1 `expect_zero` × 6 |
| Cross-tenant RPC abuse fails closed — inviting into another school, submitting for another school's class, reading another school's summary, assigning across schools, correcting another school's session | `ip5` §2 `expect_error` × 5 (`forbidden`/`not_found`) |
| RPC-only tables cannot be written even with hand-crafted requests — fabricated sessions/records/invitations, correction bypass, self-assignment | `ip5` §3 `expect_deny` × 5 — denials land at the GRANT layer (`permission denied`) or RLS error, both valid |
| Role escalation has no path — teacher self-promotion, principal-promotes-teacher, unauthorized management writes | `ip5` §4 `expect_deny` × 10 |
| No tenant table is deletable by clients | `ip5` §5 |
| Rows cannot be smuggled into another School (insert `with check`) | policy design + `ip5` §4 cross-tenant write attempts |
| Billing state cannot be self-served — teacher/principal cannot mark invoices paid or alter subscriptions directly | `ip7` + revoked privileges on both tables |

## Deliberate intra-tenant visibility (not leaks)

| Who sees what | Why |
|---|---|
| Members see co-members' `display_name`/`email` | principals manage teachers; the profiles co-member join is the mechanism |
| Teachers see all School classes/rosters (read) but submit only for assigned classes | roster visibility (F11) vs AR-07 submission enforcement — assignment scoping is enforced in the RPC, visibility is membership-scoped |
| Invoices/subscriptions are member-visible | staff transparency; writes are operator/RPC-only |

## Environment parity

The same policies run on the local stack and cloud; the deploy pipeline re-runs `ip5` **against production** after every deploy, and CI runs it nightly on a fresh runner-hosted stack — so isolation regressions surface within a day at worst.
