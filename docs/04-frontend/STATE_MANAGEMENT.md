# State Management

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md), [GLOSSARY.md](../00-foundation/GLOSSARY.md#query-key-convention) |
| **Feeds** | Both application docs |

## Purpose

What state exists, where each kind lives, and the invalidation rules. The guiding split: **server state belongs to TanStack Query; the only global client state is the workspace selection; everything else is local component state.**

## Layer 1 — Server state: TanStack Query

**Keys** come from the shared factory (`qk` in `@classpulse/shared/src/queryKeys.ts`) so both apps share one convention: `[domain, schoolId?, entity, params?]`. Every school-scoped key embeds the `schoolId` (GLOSSARY §Query key convention):

```
qk.schools                          ['schools']
qk.school(id).classes               ['school', id, 'classes']
qk.school(id).summary(isoDate)      ['school', id, 'attendance', isoDate]
qk.school(id).history(from, to)     ['school', id, 'history', from, to]
```

**Defaults** (both apps): `staleTime 30s`, `retry 1`, no refetch-on-focus.

### Invalidation rules (as-built)

| Event | Invalidate |
|---|---|
| Any management write (class/student/enrollment/assignment/invitation) | that entity's key **and** every dependent key (e.g. enrollment → roster(classId), summary(date) for affected dates) |
| `submit_attendance` / `submit_teacher_attendance` | `summary(today)`, the class's session queries, history |
| `correct_attendance` | `session(sessionId)` + `summary(date)` |
| Accept invitation | `['schools']` (the new Membership appears in the switcher) |
| **School switch** (F04/FR-SCHOOL-06) | `removeQueries(['school'])` — the whole subtree, not invalidation |
| Sign out | `queryClient.clear()` + Zustand clear |

## Layer 2 — Workspace selection: Zustand

`useSchoolStore` holds `{ schoolId, schoolName, role, timezone } | null`. It is **selection context only** ([GLOSSARY: Workspace]): it never gates authorization, and it is *set from* server-resolved values (web school layout / mobile tabs layout), never asserted by the client. The `timezone` is display-only — AR-08's authoritative date is always server-side.

## Layer 3 — Auth session: supabase-js

`AuthProvider` (both apps) exposes `{ session, loading, signOut }` backed by `getSession()` + `onAuthStateChange`. Sign-out clears all layers (query cache → store → session → redirect).

## Layer 4 — Forms: React Hook Form

Every form uses RHF with `standardSchemaResolver` + the shared Zod schemas (`signInSchema`, `createSchoolSchema`, `submitAttendanceSchema`, …). Submit handlers perform the Supabase call and map failures through `parseClassPulseError` — form state never holds server data.

## What deliberately does NOT live in client state

- **Authorization facts** — role/school access is re-derived server-side per request (NFR-SEC-01/02).
- **Attendance draft persistence** — the draft lives in component state only; nothing is queued or persisted offline (AR-09, D10). The cycling *logic* is a pure, unit-tested module (`attendance-draft.ts`).
- **Business rules** — validation client-side is UX; enforcement is in the RPCs (ADR-002).
