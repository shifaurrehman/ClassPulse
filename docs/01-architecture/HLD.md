# High-Level Design

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Everyone technical; start here for the system shape |
| **Depends on** | [GLOSSARY.md](../00-foundation/GLOSSARY.md), [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md) |
| **Feeds** | Everything below it in this directory |

## Purpose

One page: what the system is made of, how the pieces talk, and where each responsibility lives. Written against the **as-built** system (MVP + the AD-17…AD-23 extensions), not an aspiration.

## The system in one diagram

```mermaid
flowchart LR
    subgraph clients
        WEB[Web · Next.js 16 · Vercel]
        MOB[Mobile · Expo SDK 58 · Expo Go]
    end
    subgraph supabase["Supabase project classpulse (ap-south-1)"]
        AUTH[Auth · email+password]
        GATE[Kong API gateway]
        PGR[PostgREST · auto-REST + RLS]
        PG[(PostgreSQL · 13 tables · 8 RPCs · RLS)]
        EDGE[Edge Function · send-school-invitation]
    end
    RESEND[Resend · invitation email]
    MAILPIT[Mailpit · local inbox]

    WEB -- "publishable key" --> GATE
    MOB -- "publishable key" --> GATE
    GATE --> AUTH
    GATE --> PGR --> PG
    GATE --> EDGE
    EDGE -- "production" --> RESEND
    EDGE -- "local (RESEND_API_URL → mock)" --> MAILPIT
```

**There is no custom backend server** (ADR-001). Business logic lives in PostgreSQL: RLS policies are the authorization layer and PL/pgSQL RPC functions are the transactional write paths. The one Edge Function exists solely for what Postgres cannot do — hold the service-role key and send email ([EDGE_FUNCTIONS.md](../03-backend/EDGE_FUNCTIONS.md), AD-23).

## Component inventory (as-built)

| Piece | Runs where | Responsibility |
|---|---|---|
| Web (`web/`) | Vercel · Next.js 16 App Router | Principal management + read-only teacher view; reports (F18), settings (F19), teacher-attendance submission (AD-19) |
| Mobile (`mobile/`) | Expo Go (SDK 58, Expo Router) | Teacher attendance submission (F12) + dashboards + history |
| `@classpulse/shared` | consumed as TS source by both apps | Types, Zod schemas, constants, routes, query keys, error mapping, date helpers |
| Supabase Postgres | cloud `classpulse` + local Docker stack | 13 tables, composite-FK tenant isolation, RLS on every table, 8 RPCs ([GLOSSARY](../00-foundation/GLOSSARY.md#tables-13--exhaustive-for-the-mvp)) |
| `send-school-invitation` | Supabase Edge runtime | Invitation email; service-role key lives only here (NFR-SEC-03) |
| `scripts/resend-mock.mjs` | dev machine only (AD-23) | Local email loop: Resend wire shape → Mailpit |
| CI / deploy | GitHub Actions | `ci.yml` (lint+typecheck+unit+E2E, nightly DB suites), `deploy-production.yml` (migrations → function → Vercel → smoke → security suites) |

## Two environments, one architecture

| Concern | Local (dev) | Production |
|---|---|---|
| Postgres + Auth + REST | Supabase CLI Docker stack (`supabase start`), ports 54321-54327 | `xonmliquaeekerzrvxhm.supabase.co` |
| Web | `next dev` :3000 | `classpulse-web.vercel.app` |
| Edge Function | `supabase functions serve` — runs **inside the edge-runtime container** (AD-23 network note) | Supabase cloud runtime |
| Invitation email | mock → Mailpit (`:54324`) — never external | Resend (`onboarding@resend.dev` until a domain is verified) |
| Data creation | real flows only; suites create their own fixtures | real flows only |

Local-first is the delivery loop: `scripts/dev.sh` starts everything; `supabase db reset` rebuilds the database from migrations in seconds; the same migrations then push to cloud (`MIGRATION_STRATEGY.md`).

## Reading paths down

- **"How does a request get authorized?"** → [AUTHENTICATION_AND_AUTHORIZATION.md](AUTHENTICATION_AND_AUTHORIZATION.md)
- **"How are Schools isolated?"** → [MULTI_TENANCY.md](MULTI_TENANCY.md)
- **"Why no API server / why Postgres holds the logic?"** → [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) + [ADR register](ARCHITECTURE_DECISIONS.md)
- **"What runs on the user's devices?"** → `../04-frontend/FRONTEND_ARCHITECTURE.md`
- **"What is deployed where?"** → [../08-delivery/DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md)
