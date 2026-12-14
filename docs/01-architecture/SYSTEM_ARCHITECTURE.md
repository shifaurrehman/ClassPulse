# System Architecture

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Implementing developers, reviewers |
| **Depends on** | [HLD.md](HLD.md), [../03-backend/BACKEND_DESIGN.md](../03-backend/BACKEND_DESIGN.md) |
| **Feeds** | [MULTI_TENANCY.md](MULTI_TENANCY.md), `04-frontend/*` |

## Purpose

How requests actually flow through the as-built system, why each boundary exists, and the runtime topology that makes local development faithful to production.

## Request lifecycles

### 1. Page load (web)

```mermaid
sequenceDiagram
    participant B as Browser
    participant MW as middleware (proxy)
    participant NL as next server
    participant S as Supabase

    B->>MW: GET /s/{schoolId}/dashboard
    MW->>S: refresh session cookie (getSession)
    alt no session
        MW-->>B: 307 /login?next=…
    else session
        MW->>NL: request
        NL->>S: membership? role? (server layout guard)
        alt not a member
            NL-->>B: redirect /schools
        else member
            NL-->>B: shell + role → client screens fetch via RLS
        end
    end
```

The URL is never authorization: the school layout re-verifies Membership **server-side on every request** (F05) and resolves the role for the shell.

### 2. RPC write (e.g. `submit_attendance`)

Client (`supabase.rpc`) → Kong → PostgREST → `SECURITY DEFINER` PL/pgSQL function. Identity comes from `auth.uid()` inside the transaction; every rule (assignment, school-local date, roster equality, uniqueness) is checked there; business failures raise `classpulse.<code>` ([RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md)). One function call = one transaction (AR-04).

### 3. Edge Function (invitation email)

Web → `supabase.functions.invoke('send-school-invitation')` (JWT attached) → fail-closed guard chain (body → sub → invitation read → sha256(token) → principal → pending/unexpired) → deliver → stamp `email_sent_at`. Delivery is the Resend wire protocol; locally `RESEND_API_URL` retargets it at the mock (AD-23).

## Boundaries and why they exist

| Boundary | What crosses it | Why |
|---|---|---|
| Client → Supabase | publishable key only; every call carries the user's JWT | NFR-SEC-03: no client can hold anything privileged; the service-role key exists only inside the Edge Function |
| PostgREST → tables | SQL under RLS with `auth.uid()` | deny-by-default row visibility (NFR-SEC-04) |
| PostgREST → RPCs | in-function checks inside the write transaction | multi-statement integrity (DD-08) — the database is the only writer of memberships, invitations, assignments, attendance |
| Edge runtime → world | outbound `fetch` only | platform constraint (no raw TCP from functions — AD-23 documents the concrete failure); the function's power is bounded to the invitation email |

## Runtime topology — local vs production

| | Local | Production |
|---|---|---|
| Edge Function process | `supabase functions serve` executes the function **inside the edge-runtime Docker container** on `supabase_network_ClassPulse` | Supabase's managed runtime |
| What `127.0.0.1` means inside a function | the **container's** loopback — not the dev machine; host processes are reached via `host.docker.internal` | n/a |
| PostgREST image | CLI pin `postgrest:v17.1`; upstream publishes `v17.1-middleware` — the retag workaround ships in `scripts` + CI (`setup-local-stack`) | managed, irrelevant |
| Web | `next dev` on the host (hot reload) | Vercel build from repo root (`transpilePackages` resolves `@classpulse/shared`) |

The container-loopback fact is why the local email loop is a **Resend-shaped mock on the host** rather than the function speaking SMTP: `fetch` to `host.docker.internal:54326` is the only bridge that behaves identically in dev and prod (ADR-006).

## Deployment shape

Three idempotent pushes, no server processes to restart ([DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md)):

1. `supabase db push` — forward-only migrations, recorded in `schema_migrations`
2. `supabase functions deploy` — bundle upload
3. `vercel deploy --prod` — web build

The GitHub Actions pipeline chains exactly these, then smokes the live URL and runs the ip5/ip6 security suites against production. CI (`ci.yml`) runs lint + typecheck + unit + E2E on every PR, and the DB suites nightly on a runner-hosted local stack ([TEST_STRATEGY.md](../07-testing/TEST_STRATEGY.md)).
