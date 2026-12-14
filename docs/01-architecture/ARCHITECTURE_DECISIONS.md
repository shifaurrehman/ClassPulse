# Architecture Decision Records

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (retrospective, as-built) |
| **Audience** | Everyone reviewing or extending the system |
| **Depends on** | [../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) (AD register) |
| **Feeds** | Future change proposals (new ADRs append here) |

## Purpose

The significant architecture decisions, each with context and consequences. Product-level underspecifications live in the **AD register**; ADRs are the *system-shape* decisions. Rule: a new ADR is required before any locked-stack substitution or new table/RPC beyond the registry.

## Register

| ADR | Decision | One-line consequence |
|---|---|---|
| ADR-001 | **No custom backend server** — Supabase only (Auth, PostgREST, RPCs, 1 Edge Function) | ~6–10h of the 48h budget saved; all logic lives where the data lives; the trade is "more SQL, zero backend TypeScript" |
| ADR-002 | **Postgres is the authorization + business-logic layer** (RLS policies + `SECURITY DEFINER` RPCs with in-transaction checks) | Authorization cannot be bypassed by any client; rules are enforceable and testable in one place (ip5/ip6 suites) |
| ADR-003 | **Shared TS package consumed as source** — `@classpulse/shared` ships `.ts`, no build step (Next `transpilePackages`, jest/Metro mappings) | One definition of schemas/types/keys; zero release/versioning ceremony; both bundlers already transpile TS |
| ADR-004 | **Expo Go over a dev client** for mobile development (OQ-03) | Zero native build time during the MVP; NativeWind v3-line keeps Expo Go compatibility; EAS builds remain post-MVP |
| ADR-005 | **Exactly one Edge Function** (`send-school-invitation`), `verify_jwt = true` | The service-role key has one home; fail-closed guard chain; anything else stays in Postgres |
| ADR-006 | **Local email = Resend-shaped mock on the host** (`resend-mock.mjs` → Mailpit) instead of SMTP from the function | Identical wire path in dev and prod; sidesteps the edge-runtime container network (raw TCP blocked, `127.0.0.1` is container-local — AD-23) |
| ADR-007 | **npm workspaces monorepo** (root lockfile; web/mobile/shared) | One install, one lockfile, hoisted deps; React pinned per-app where versions differ |
| ADR-008 | **Vercel for web**, deployed from the repo root | Monorepo-aware builds with `transpilePackages`; server-side Root Directory `web`; manual pipeline dispatch on main only |
| ADR-009 | **Local-first Supabase CLI workflow** (`db reset` rebuilds from migrations; push to cloud only from green) | Seconds-fast schema iteration; the same migration files are the production source of truth |
| ADR-010 | **Test pyramid per AD-22**: Vitest / jest-expo units, Playwright E2E vs the local stack, shell suites for DB/RLS/RPC, CI in T3 | Every risk layer has a matching automated check; E2E never touches production |

## Detail: the decisions with the sharpest edges

### ADR-002 — Postgres as the logic layer
**Context:** a 48h budget with multi-tenant integrity requirements (AR-01…AR-10) and one developer. **Decision:** writes that must be rule-checked happen in PL/pgSQL RPCs; reads happen through RLS; simple management CRUD goes through PostgREST under principal policies (DD-08). **Consequences:** the "API surface" is generated, not written; every rule is testable via SQL harnesses (45+39+19 scripted checks); UI freedom is bounded by what RPCs expose.

### ADR-006 — Mock, not SMTP
**Context:** the function must send email; production uses Resend; local runs must not. First attempt (SMTP client inside the function) failed: the edge runtime blocks raw TCP, and `127.0.0.1` inside the function is the *container's* loopback. **Decision:** keep one delivery path (the Resend protocol) and retarget it locally with `RESEND_API_URL` → a zero-dep Node mock that SMTPs into Mailpit. **Consequences:** dev exercises the exact production wire shape; the mock is one more process (auto-started by `scripts/dev.sh` and the test suite); the container-network constraint is documented once, in AD-23.

### ADR-008 — Vercel from the repo root
**Context:** monorepo with `web/` + `packages/shared`. **Decision:** deploy with `vercel deploy --prod` from the root (server-side Root Directory `web`, link file gitignored at `.vercel/`). **Consequences:** `packages/shared` resolves at build time; the lefthook `prepare` script needed a guard for Vercel's container (recorded after the first pipeline failure); deploys are manual dispatches on main, never auto-on-push.

## Change process

1. Proposal → append an ADR here (context/decision/consequences) **before** implementation.
2. If it touches product scope → AD entry in [ASSUMPTIONS_AND_CONSTRAINTS.md](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) as well.
3. If it touches names → the [GLOSSARY](../00-foundation/GLOSSARY.md) registry changes with it.
