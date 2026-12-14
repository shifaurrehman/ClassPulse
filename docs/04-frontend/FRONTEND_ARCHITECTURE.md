# Frontend Architecture

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [../01-architecture/HLD.md](../01-architecture/HLD.md), [GLOSSARY.md](../00-foundation/GLOSSARY.md) |
| **Feeds** | [WEB_APPLICATION.md](WEB_APPLICATION.md), [MOBILE_APPLICATION.md](MOBILE_APPLICATION.md), [STATE_MANAGEMENT.md](STATE_MANAGEMENT.md) |

## Purpose

The shape both apps share: where data comes from, where state lives, how errors surface, and how the two platforms divide the work. One mental model, two renderers.

## The shape

```mermaid
flowchart TD
    subgraph apps
        W[web/ · Next.js]
        M[mobile/ · Expo Router]
    end
    SH["@classpulse/shared — types · zod schemas · constants · routes · query keys · parseClassPulseError · dates"]
    HOOKS["per-app hooks (src/lib/api.ts) — supabase reads/writes"]
    Q[(TanStack Query cache)]
    Z[(Zustand — workspace selection only)]
    SB[(Supabase — Auth · PostgREST · RPCs)]

    W --> SH
    M --> SH
    W --> HOOKS
    M --> HOOKS
    HOOKS <--> Q
    HOOKS --> SB
    W <--> Z
    M <--> Z
```

Both apps are **thin clients over one backend**: no app-side orchestration, no client-side business rules beyond input validation (Zod) and display logic. Anything rule-shaped lives in Postgres (ADR-002).

## Division of labor

| Concern | Web (Next.js) | Mobile (Expo) |
|---|---|---|
| Principal management (classes, students, teachers, invitations, assignments) | ✅ full | ❌ |
| Attendance overview + correction | ✅ (correction is web-only, F15) | overview only |
| Reports (F18) / Settings (F19) | ✅ web-only routes (AD-20/21) | ❌ |
| Teacher-attendance submission (AD-19) | ✅ (Attendance → Teachers tab) | ❌ |
| **Student attendance submission (F12)** | ❌ none (read-only teacher web — AD-02) | ✅ **the product's point** |
| Daily roster + statuses | read | take |

## Cross-cutting rules (both apps)

1. **Every Supabase call carries only the publishable key**; identity comes from the session JWT (BD-01).
2. **Server state is TanStack Query's, not React's** — components never hold fetched data locally; keys come from the shared `qk` factory and always embed `schoolId` ([STATE_MANAGEMENT.md](STATE_MANAGEMENT.md)).
3. **The workspace selection is the only global client state** (Zustand) and is a UI filter, never authorization ([MULTI_TENANCY.md](../01-architecture/MULTI_TENANCY.md)).
4. **All forms are React Hook Form + shared Zod schemas**; submit handlers translate `classpulse.<code>` errors via `parseClassPulseError` and surface human messages (NFR-USA-02). Nothing fails silently.
5. **Dates for display** use the shared helpers (`schoolToday`, ISO-date math); the authoritative school-local date is always re-derived server-side (AR-08).
6. **Design system**: every UI change follows the ClassPulse design system (Ivy Emerald & Warm Stone) — see [UI_COMPONENTS.md](UI_COMPONENTS.md).

## Server/client split (web) vs all-client (mobile)

- Web: the **school layout is a server component** that re-verifies Membership per request and hands the resolved role to a client shell ([WEB_APPLICATION.md](WEB_APPLICATION.md)); middleware refreshes the session cookie and gates routes. Screens themselves are client components driven by TanStack Query.
- Mobile: everything is client-side; route guards read the session from the auth context and every data read is already RLS-scoped — an unauthorised user simply sees zero rows.
