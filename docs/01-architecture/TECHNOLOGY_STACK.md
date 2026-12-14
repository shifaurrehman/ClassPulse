# Technology Stack

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built versions) |
| **Audience** | Developers, operators |
| **Depends on** | [../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md#1-technology-constraints-locked) |
| **Feeds** | [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), `04-frontend/*` |

## Purpose

The locked stack ([constraints §1](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md#1-technology-constraints-locked)), recorded with **as-built versions** and what each piece is used for. Substitutions still require an ADR.

## As-built stack

| Area | Technology | Version (as-built) | Used for |
|---|---|---|---|
| Auth + DB + API | **Supabase** | project `classpulse`, ap-south-1 · Postgres 17 | Auth (email+password), PostgREST auto-API, RLS, RPCs, Edge runtime |
| DB access (clients) | `@supabase/supabase-js` + `@supabase/ssr` | supabase-js 2.x · ssr 0.12 | All client↔backend calls; web session cookies |
| Web framework | **Next.js** (App Router) + React + TypeScript | Next 16.5 · React 19.3 | Principal app, teacher read-only view |
| Web styling | **Tailwind CSS** + **shadcn/ui** | Tailwind 4.x · shadcn (radix) | Design system tokens ([UI_COMPONENTS.md](../04-frontend/UI_COMPONENTS.md)) |
| Mobile | **Expo** + Expo Router + React Native + TypeScript | SDK 58 · RN 0.88 | Teacher attendance app (Expo Go — OQ-03 resolved) |
| Mobile styling | **NativeWind** (Tailwind on RN) | Tailwind 3.4 line | Shared visual language with web |
| Server state | **TanStack Query** | v5 | All reads; key factory + invalidation ([STATE_MANAGEMENT.md](../04-frontend/STATE_MANAGEMENT.md)) |
| Client state | **Zustand** | v5 | Workspace (active School) selection only |
| Forms | **React Hook Form** + resolvers | RHF 7 · standard-schema | Every form, validated by shared Zod schemas |
| Validation | **Zod** | 3.25 (Standard-Schema capable) | Single source in `@classpulse/shared` (NFR-MAINT-01) |
| Email (prod) | **Resend** | REST `POST /emails` | Invitation email (AD-09); sender restricted until domain verified |
| Email (local) | Mailpit + `scripts/resend-mock.mjs` | — | Resend-shaped local loop (AD-23) |
| Charts (web) | Recharts via shadcn `chart` | — | Dashboard trend (F13 area) |
| Unit tests | **Vitest** (shared, web) · **jest-expo** + Testing Library (mobile) | — | [TEST_STRATEGY.md](../07-testing/TEST_STRATEGY.md) |
| E2E | **Playwright** (chromium) | 1.6x | Web journeys against the local stack |
| Repo hygiene | lefthook + gitleaks + conventional commits | — | branch/commit guards, secrets scanning |
| CI/CD | GitHub Actions | — | `ci.yml`, `deploy-production.yml` |
| Hosting | **Vercel** (web) · Supabase cloud (backend) · Expo Go (mobile distribution) | — | [DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md) |

## Deliberate exclusions (still holding)

No custom backend server (ADR-001), no queues/cron/webhooks (BD-06), no push, no offline sync (D10), no billing/portal/exam/timetable features (D01–D12), no second Edge Function, no superadmin (D13). Post-MVP extensions that *did* land are registered decisions, not drift: `vice_principal` role + teacher attendance (AD-18/19), reports (F18), settings (F19).

## Monorepo layout

```
ClassPulse/
├─ packages/shared/   @classpulse/shared — types, schemas, constants (consumed as TS source)
├─ web/               Next.js app (Vercel deploys from repo root)
├─ mobile/            Expo Router app
├─ supabase/          config, migrations 00001–00010, functions/, gitignored env files
├─ scripts/           dev.sh, test-db.sh, resend-mock.mjs, ip*.sh suites, seed_demo.sh, hooks/
└─ .github/           workflows (ci, deploy-production), actions, skills (UI design system)
```

Version policy: dependency majors move via a dedicated PR that rides CI (all three jobs); the stack *categories* are locked per the constraints register.
