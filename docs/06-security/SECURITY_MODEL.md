# Security Model

| | |
|---|---|
| **Status** | ✅ As-built |
| **Audience** | Security reviewers, developers |
| **Depends on** | [AUTHENTICATION_AND_AUTHORIZATION.md](../01-architecture/AUTHENTICATION_AND_AUTHORIZATION.md), [RLS_POLICIES.md](../02-database/RLS_POLICIES.md) |
| **Feeds** | [TENANT_ISOLATION.md](TENANT_ISOLATION.md), [ROLE_PERMISSION_MATRIX.md](ROLE_PERMISSION_MATRIX.md), [THREAT_MODEL.md](THREAT_MODEL.md) |

## Purpose

The one-page statement of how ClassPulse stays safe. Detail lives in the linked documents; this page is the model.

## The five invariants

| # | Invariant | Mechanism |
|---|---|---|
| S-1 | **Identity is server-anchored** — every decision starts from `auth.uid()` in the JWT | supabase-js sessions; PostgREST maps the JWT per request; no client claim is ever authorization input (NFR-SEC-01/02) |
| S-2 | **Deny by default** — RLS on all 15 tables, additive allow-list policies only | `RLS_POLICIES.md` register + `ip1_smoke.sh` counts |
| S-3 | **Writes that matter happen in transactions with rules** | 10 canonical RPCs, SECURITY DEFINER, `search_path=''`, fully-qualified references, explicit grants (BD-02/03) |
| S-4 | **Privileged material has one home** — the service-role key exists only in the Edge Function vault; clients hold the publishable key | NFR-SEC-03, BD-01; gitleaks blocks key literals in the repo |
| S-5 | **Integrity-critical tables have no client write path at all** | attendance tables, memberships, academic years, subscriptions, invoices: privileges revoked below RLS (AR-10, DD-10, AD-24) |

## Layered defense (belt and braces)

1. **Table privileges** (GRANT/REVOKE) — some routes don't exist at all for clients
2. **RLS policies** — row visibility + `with check` anti-smuggling
3. **Composite FKs** — cross-School references are unexpressible
4. **RPC in-transaction checks** — role/assignment/date/roster/billing re-validated on every write
5. **Guard triggers** — invitation status and assignment-end transitions only move in allowed directions

## Secrets inventory (as operated)

| Secret | Lives | Never in |
|---|---|---|
| Publishable key | client env (`NEXT_PUBLIC_*` / `EXPO_PUBLIC_*`) | — (designed public) |
| Service-role key | Supabase secret vault → Edge Function env | clients, repo |
| `RESEND_API_KEY` | Supabase secret vault | repo, clients |
| Cloud DB password | gitignored `supabase/.env`, GitHub secret `SUPABASE_DB_PASSWORD` | repo |
| Vercel / Supabase access tokens | GitHub secrets | repo |
| Invitation tokens | sha-256 at rest; raw token only in the creating client's memory + the email | any table or read API |

## Verification cadence

`ip5_security_tests.sh` (39 checks) on every deploy pipeline run against production + nightly in CI on a runner-hosted stack; `ip6`/`ip7` cover the AD-19/AD-24 surfaces. [SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md) is the operator-facing list.
