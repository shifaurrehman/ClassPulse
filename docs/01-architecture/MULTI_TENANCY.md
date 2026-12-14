# Multi-Tenancy

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Implementing developers, security reviewers |
| **Depends on** | [../02-database/DATABASE_DESIGN.md](../02-database/DATABASE_DESIGN.md), [../02-database/RLS_POLICIES.md](../02-database/RLS_POLICIES.md) |
| **Feeds** | `06-security/TENANT_ISOLATION.md` (planned), [AUTHENTICATION_AND_AUTHORIZATION.md](AUTHENTICATION_AND_AUTHORIZATION.md) |

## Purpose

How one shared PostgreSQL database safely hosts many Schools, and why the isolation holds even when application code is buggy. This is the as-built statement of the tenant model.

## The model in five rules

| # | Rule | Enforced by |
|---|---|---|
| T-1 | **School = tenant.** Every School-owned row carries `school_id` (DD-03) | schema: every tenant table has the column; all 13 tables listed in [GLOSSARY](../00-foundation/GLOSSARY.md#tables-13--exhaustive-for-the-mvp) |
| T-2 | **A row can only reference rows of its own School** | composite FKs `(referenced_id, school_id)` on every child table (DD-04) — a cross-School reference is unexpressible, not merely checked |
| T-3 | **Access derives from Membership, never from client claims** | `auth.uid()` → `school_memberships` via the `is_school_member` / `has_school_role` helpers inside every policy (DD-07, NFR-SEC-01/02) |
| T-4 | **Row visibility is deny-by-default** | RLS enabled on **all 13 tables**; policies are additive allow-lists; no `FORCE ROW LEVEL SECURITY` so `SECURITY DEFINER` RPCs can do validated work |
| T-5 | **One account, many Schools, one role each** (F03) | Membership uniqueness `unique (school_id, profile_id)`; role is a column of the row, resolved per request |

## The defense stack (belt and braces)

Isolation does not rest on a single mechanism:

| Layer | What it guarantees | Failure it covers |
|---|---|---|
| Table privileges (GRANT/REVOKE) | attendance tables, memberships, academic years: clients have **zero** write route; invitations/assignments expose a single guarded column | a policy mis-added later would still not grant writes ([RLS §5](../02-database/RLS_POLICIES.md#5-hardening-below-rls)) |
| RLS policies | selects/updates only for members of the row's own School; `with check` blocks smuggling rows into another School | buggy client code, hand-crafted requests |
| Composite FKs | a child cannot point at another School's parent | application-layer bugs forgetting a school check |
| RPC in-transaction checks | role/assignment/date/roster rules re-validated on every write | UI-level gating alone |
| Guard triggers | invitation status transitions and assignment endings only move in allowed directions | column-grant surface abuse |

## The client-selected School is not a fact

The "workspace" (Zustand selection + `schoolId` in the URL) is a **UI filter only** ([GLOSSARY](../00-foundation/GLOSSARY.md)): it decides *what the client asks about*, never *what the database returns*. Every screen re-derives role from Membership server-side (web school layout) or via RLS-scoped reads (mobile). Switching Schools clears the entire school-scoped query cache (FR-SCHOOL-06).

## Verification (as-built, scripted)

- `scripts/ip5_security_tests.sh` — 39 checks: cross-tenant selects, RPC abuse from other tenants, direct-write bypass attempts, role escalation, deletes, token tampering. Green on the local stack and against production ([DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md)); runs nightly in CI.
- `scripts/ip1_smoke.sh` — RLS-enabled check on all tables + policy counts vs the register.
- The composite-FK and partial-unique constraint registers live in [../02-database/DATABASE_CONSTRAINTS.md](../02-database/DATABASE_CONSTRAINTS.md).

## Known boundaries (deliberate)

- **Co-member profile visibility**: members of a shared School can see each other's `display_name`/`email` (`profiles_select` co-member join) — required so Principals can see teacher emails; documented trade-off.
- **Invitation reads are principal-only**; teachers never see invitation rows.
- **No platform/admin role exists** (D13) — nothing crosses tenants because nothing has authority to.
