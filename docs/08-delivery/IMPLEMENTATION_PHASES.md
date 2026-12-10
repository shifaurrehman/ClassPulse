# Implementation Phases

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1, pulled forward) |
| **Audience** | Implementing developer |
| **Depends on** | [TWO_DAY_EXECUTION_PLAN.md](TWO_DAY_EXECUTION_PLAN.md), [../02-database/MIGRATION_STRATEGY.md](../02-database/MIGRATION_STRATEGY.md), [../03-backend/BACKEND_DESIGN.md](../03-backend/BACKEND_DESIGN.md) |
| **Feeds** | `DEPLOYMENT_GUIDE.md` (planned), `RELEASE_CHECKLIST.md` (planned) |

## Purpose

The build decomposed into six dependency-ordered phases (IP-0…IP-5) that schedule time in [TWO_DAY_EXECUTION_PLAN.md](TWO_DAY_EXECUTION_PLAN.md) maps onto. Each phase lists scope, inputs (docs to keep open), and **exit criteria** — objective conditions for calling it done. Phases are strictly ordered except where noted.

## Dependency graph

```mermaid
flowchart TD
    IP0[IP-0 Setup] --> IP1[IP-1 Database]
    IP1 --> IP2[IP-2 Backend functions]
    IP2 --> IP3[IP-3 Web app]
    IP2 --> IP4[IP-4 Mobile app]
    IP3 --> IP5[IP-5 Harden + deploy]
    IP4 --> IP5
```

IP-3 and IP-4 can interleave (e.g. scaffold mobile during a long web stretch), but each needs IP-2's RPCs.

## IP-0 — Setup (0.5h)

**Scope:** Supabase project, auth config (email confirmation off — AD-11), secrets storage, Vercel/EAS project shells, repo hygiene (`.gitignore` for `node_modules`, `.env*`).
**Inputs:** [../03-backend/EDGE_FUNCTIONS.md](../03-backend/EDGE_FUNCTIONS.md) (secrets list), `ENVIRONMENT_VARIABLES.md` (planned).
**Exit:** `supabase db reset` runs clean on an empty project; web + mobile scaffolds boot.

## IP-1 — Database (3.5h)

**Scope:** migrations 00001–00008 exactly per [MIGRATION_STRATEGY.md](../02-database/MIGRATION_STRATEGY.md): tables → constraints/composite FKs → RLS → revokes.
**Inputs:** [../02-database/TABLES_AND_RELATIONSHIPS.md](../02-database/TABLES_AND_RELATIONSHIPS.md), [DATABASE_CONSTRAINTS.md](../02-database/DATABASE_CONSTRAINTS.md), [RLS_POLICIES.md](../02-database/RLS_POLICIES.md).
**Exit:** reset green; 11 tables with RLS enabled; policy count matches the register; signup via dashboard creates a `profiles` row; a hand-rolled cross-tenant query as `authenticated` returns zero rows.

## IP-2 — Backend functions (3.5h + 1.5h Edge)

**Scope:** the 7 RPCs (00009) per [RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md) contracts, then `send-school-invitation` per [EDGE_FUNCTIONS.md](../03-backend/EDGE_FUNCTIONS.md).
**Exit:** every error code in the [error table](../02-database/RPC_FUNCTIONS.md#error-convention) reproduced at least once from SQL/HTTP (this doubles as the seed of `07-testing/DATABASE_TESTS.md`, planned); invitation email delivered to a real inbox; `email_mismatch` and `token_mismatch` verified.

## IP-3 — Web app (5h)

**Scope:** Next.js scaffold, `@classpulse/shared`, `/login`, `/schools`, `/invite`, school workspace (dashboard, classes, students, teachers, attendance) per routes in [GLOSSARY](../00-foundation/GLOSSARY.md#routes); state per `04-frontend/*` (planned — TanStack keys include `schoolId`, switcher clears cache).
**Exit:** a second account can be invited, accept, appear as Teacher; principal manages classes/students/assignments; day overview + correction work end-to-end.

## IP-4 — Mobile app (4.5h)

**Scope:** Expo scaffold, login/schools/switcher, class list (teacher = assignments only), attendance submission screen, role-aware tabs, principal day summary.
**Exit:** teacher submits attendance on-device (or emulator); duplicate submission and offline attempts produce correct errors; principal sees the summary update.

## IP-5 — Harden + deploy (3h + buffer)

**Scope:** scripted security spot tests (cross-tenant, wrong-role, token abuse) per `07-testing/RLS_TEST_CASES.md` (planned); deploy web (Vercel) + mobile (EAS); rotate keys; run `RELEASE_CHECKLIST.md` (planned).
**Exit:** production URL + installed build pass the IP-3/IP-4 exit flows; checklist all green.

## Definition of done (per feature)

A feature F01–F16 is done when: its done-when row in [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md#in-scope--the-16-mvp-features) holds **and** its negative case is verified (the thing that must fail, fails). Positive path only = not done.
