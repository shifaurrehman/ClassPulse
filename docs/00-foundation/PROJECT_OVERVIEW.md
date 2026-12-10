# Project Overview

| | |
|---|---|
| **Status** | ✅ Written — Phase 1 |
| **Audience** | Implementing developer, future contributors |
| **Depends on** | — (entry point) |
| **Feeds** | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md), [MVP_SCOPE.md](MVP_SCOPE.md), [../01-architecture/HLD.md](../01-architecture/HLD.md) (planned) |

## Purpose

Explain what ClassPulse is, who it serves, the core product loop, and the shape of the system — enough context that every later document can be read on its own. This document is authoritative for product framing; it does not repeat detailed requirements (see [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)) or scope boundaries (see [MVP_SCOPE.md](MVP_SCOPE.md)).

## 1. What ClassPulse is

ClassPulse is a **multi-tenant School Management SaaS**. A **School** is the tenant. One person has **one global account** and can belong to multiple Schools; each **Membership** carries exactly one role — **Principal** or **Teacher** — scoped to that School.

Concrete example of the model the product is built around:

- User A creates School A → automatically becomes its **Principal**.
- The same User A is invited to School B → becomes a **Teacher** there.
- After login, User A picks a School and enters the corresponding workspace. The app resolves role, permissions and visible features from that School's membership — never from anything the client asserts.

The MVP concentrates on one daily workflow: **taking and reviewing attendance**. Everything else in the product exists to make that loop safe, fast and correct.

## 2. Who it is for

| Actor | Description | Primary surface |
|---|---|---|
| **Principal** | Creates the School (self-service), manages classes, students and teachers, reviews and corrects attendance. | Web (Next.js); mobile also supported |
| **Teacher** | Joins by invitation, submits daily attendance for assigned classes. | Mobile (Expo); web read-only |

There is no school-level Admin role and no platform superadmin in the MVP. Platform operation is out of scope — see [MVP_SCOPE.md](MVP_SCOPE.md).

## 3. Product principles

1. **Security is a property of the database, not the UI.** PostgreSQL RLS and RPC functions independently verify every access. The selected School in app state is only a *selection context* — never an authorization fact.
2. **Scope discipline.** The MVP must be achievable by one experienced developer in ~48 hours. Deferred features are listed, not sneaked in. See [MVP_SCOPE.md](MVP_SCOPE.md).
3. **One source of truth for names.** Tables, RPCs, roles, routes and enums are canonical in [GLOSSARY.md](GLOSSARY.md).
4. **Buy the platform, build the product.** Supabase (auth, database, edge functions), shadcn/ui, Expo managed workflow. No custom backend server.
5. **Data integrity survives the product.** Attendance history outlives class changes and student inactivation; constraints live in the database, not in application code.

## 4. The MVP story

The full product loop the MVP must support:

```mermaid
flowchart TD
    A[Principal signs up] --> B[Creates School<br/>auto becomes Principal<br/>current academic year auto-created]
    B --> C[Creates classes<br/>adds students, enrolls them]
    C --> D[Invites Teachers by email]
    D --> E[Teacher accepts invitation<br/>membership becomes active]
    E --> F[Principal assigns Teacher to class]
    F --> G[Teacher submits daily attendance<br/>all students default present,<br/>mark exceptions, submit atomically]
    G --> H[Principal reviews day overview<br/>corrects records when needed]
```

Two entry paths exist into this loop: a brand-new Principal signing up and creating a School, and an existing account receiving a School invitation and gaining a second (or first) membership with the Teacher role.

## 5. System at a glance

```mermaid
flowchart LR
    W["Web · Next.js + React<br/>TypeScript · Tailwind · shadcn/ui<br/>Principal-first"]
    M["Mobile · Expo + Expo Router<br/>TypeScript · NativeWind<br/>Principal + Teacher"]
    SP["@classpulse/shared<br/>types · Zod schemas · constants"]
    subgraph S["Supabase — single project, shared DB"]
        AUTH["Auth<br/>email + password"]
        PG[("PostgreSQL<br/>11 tables · RLS on all tenant tables")]
        RPC["7 RPC functions<br/>transactional writes"]
        EF["Edge Function<br/>send-school-invitation"]
    end
    W --> SP
    M --> SP
    W -- "publishable key" --> AUTH
    M -- "publishable key" --> AUTH
    W -- "REST + RPC" --> PG
    M -- "REST + RPC" --> PG
    W --> RPC
    M --> RPC
    EF -- "service-role key (server only)" --> AUTH
    EF -- "service-role key (server only)" --> PG
```

Key facts, each detailed in a later document:

- **One shared PostgreSQL database**; tenant isolation by `school_id` columns + Row Level Security, not by separate databases. (→ `01-architecture/MULTI_TENANCY.md`)
- **All attendance writes go through transactional RPC functions.** No authenticated client can write `attendance_sessions` or `attendance_records` directly. (→ `02-database/RPC_FUNCTIONS.md`, `02-database/RLS_POLICIES.md`)
- **Invitations** combine a principal-invoked RPC with an Edge Function that uses Auth Admin operations — the service-role key never leaves the server side. (→ `03-backend/EDGE_FUNCTIONS.md`)
- **Two clients, one shared TypeScript package** for types, Zod schemas and constants. (→ `04-frontend/SHARED_PACKAGE.md`)

## 6. Platforms

| Platform | Stack | Roles served | MVP focus |
|---|---|---|---|
| Web | Next.js, React, TypeScript, Tailwind CSS, shadcn/ui | Principal (Teacher: read-only) | School management: classes, students, teachers, attendance review |
| Mobile | React Native, Expo, Expo Router, TypeScript, NativeWind | Principal + Teacher | Teacher's daily attendance; Principal dashboard & overview |

Both clients use Supabase JS, TanStack Query, Zustand, React Hook Form and Zod. See [GLOSSARY.md](GLOSSARY.md) for the canonical route list of each app.

## 7. What the MVP is not

No billing, fees, parent/student portals, exams, timetables, messaging, push notifications, offline sync, multiple campuses, advanced analytics or bulk import. The full deferred list with rationale is in [MVP_SCOPE.md](MVP_SCOPE.md); the post-MVP evolution is in `09-future/POST_MVP_ROADMAP.md` (planned).

## 8. Success criteria for the MVP

The MVP succeeds when, on a fresh Supabase project:

1. A new user signs up, creates a School, and lands in a Principal workspace.
2. A second existing account, invited by email, accepts and appears as a Teacher of that School.
3. The Principal assigns the Teacher to a class; the Teacher sees exactly that class on mobile.
4. The Teacher submits attendance for today (defaults present, exceptions marked) in one atomic operation; a second submission attempt is rejected.
5. The Principal sees the day's overview and can correct a record, with the correction audited.
6. Every step above is rejected when attempted across Schools or with the wrong role — enforced by the database, verified by tests.

These criteria are expanded into testable acceptance criteria in `07-testing/ACCEPTANCE_CRITERIA.md` (planned).

## 9. Where to go next

| Question | Document |
|---|---|
| What exactly must be built, requirement by requirement? | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) |
| What is in and out of scope? | [MVP_SCOPE.md](MVP_SCOPE.md) |
| What are we assuming; which defaults were adopted? | [ASSUMPTIONS_AND_CONSTRAINTS.md](ASSUMPTIONS_AND_CONSTRAINTS.md) |
| What do the terms mean, exactly? | [GLOSSARY.md](GLOSSARY.md) |
| Documentation index and conventions | [../README.md](../README.md) |
