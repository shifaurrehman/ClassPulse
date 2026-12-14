# RLS Test Cases

| | |
|---|---|
| **Status** | ✅ As-built — maps `ip5_security_tests.sh` (39 checks) to the policy register |
| **Audience** | Security reviewers, QA |
| **Depends on** | [RLS_POLICIES.md](../02-database/RLS_POLICIES.md), [TENANT_ISOLATION.md](../06-security/TENANT_ISOLATION.md) |
| **Feeds** | [SECURITY_CHECKLIST.md](../06-security/SECURITY_CHECKLIST.md) |

## Purpose

Every row-level security guarantee with its scripted proof. Case IDs `TC-RLS-nnn` are documentation keys into `ip5`'s sections (§ numbers below); "P" marks the passing behavior observed on every run.

## §1 Cross-tenant reads (member of A vs School B)

| Case | Check | Result |
|---|---|---|
| TC-RLS-001 | principal A selects School B's classes → 0 rows | P |
| TC-RLS-002 | principal A selects School B's students → 0 rows | P |
| TC-RLS-003 | principal A selects School B's memberships → 0 rows | P |
| TC-RLS-004 | principal A selects School B's invitations → 0 rows (already principal-only) | P |
| TC-RLS-005 | teacher A selects School B's attendance sessions → 0 rows | P |
| TC-RLS-006 | teacher A selects School B's attendance records → 0 rows | P |

## §2 Cross-tenant RPC abuse

| Case | Check | Result |
|---|---|---|
| TC-RLS-010 | principal A invites into School B → `not_found` | P |
| TC-RLS-011 | teacher submits attendance for School B's class → `not_assigned`/`not_found` | P |
| TC-RLS-012 | principal A reads School B's day summary → `forbidden` | P |
| TC-RLS-013 | principal A assigns a teacher to School B's class → `not_found` | P |
| TC-RLS-014 | principal B corrects School A's session → `forbidden`/`not_found` | P |

## §3 Direct-write bypass (RPC-only routes)

| Case | Check | Denial form | Result |
|---|---|---|---|
| TC-RLS-020 | teacher fabricates an attendance session | GRANT | P |
| TC-RLS-021 | teacher fabricates an attendance record | GRANT | P |
| TC-RLS-022 | teacher edits a record (correction bypass) | GRANT | P |
| TC-RLS-023 | teacher self-assigns to a class | GRANT | P |
| TC-RLS-024 | teacher fabricates an invitation row | GRANT | P |

## §4 Role escalation & unauthorized management

| Case | Check | Denial form | Result |
|---|---|---|---|
| TC-RLS-030 | teacher promotes self to principal (INSERT membership) | GRANT | P |
| TC-RLS-031 | principal escalates a teacher to principal (UPDATE role) | GRANT | P |
| TC-RLS-032 | teacher renames a class | RLS | P |
| TC-RLS-033 | teacher archives a rival School's class (cross-tenant) | 0 rows | P |
| TC-RLS-034 | teacher creates a student | RLS | P |
| TC-RLS-035 | principal inserts a `schools` row directly (bypassing `create_school`) | GRANT | P |
| TC-RLS-036 | teacher edits school settings | RLS | P |
| TC-RLS-037 | teacher edits another user's profile | 0 rows | P |
| TC-RLS-038 | principal writes a class into a rival School (`with check`) | RLS | P |

## §5 Deletes

| Case | Check | Result |
|---|---|---|
| TC-RLS-040..049 | DELETE attempts across tenant tables — no policy exists anywhere | P (all denied) |

## Adjacent suites covering policy-adjacent behavior

`ip1` (policy counts vs register — catches *missing* policies), `ip7` (billing tables: no client write path; principals cannot mark invoices paid), `ip2_edge` (service-role reads are guard-chained, not RLS — by design).

## Cadence

Every deploy (against production) + nightly CI (fresh runner stack). A failure here is a stop-ship.
