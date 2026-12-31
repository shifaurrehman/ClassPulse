# Web Application

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md), [ROUTING_AND_NAVIGATION.md](ROUTING_AND_NAVIGATION.md) |
| **Feeds** | `05-features/*` (planned) |

## Purpose

The as-built Next.js app: route tree, the school shell pattern, and what each screen does. Web is the Principal's console; Teachers get their full submission surface — AD-25 parity supersedes AD-02's read-only web view.

## Route tree (`web/src/app`)

| Route | Type | Visible to | What it does |
|---|---|---|---|
| `/login` | client | public | split-screen sign-in — marketing showcase panel (static product preview) beside the auth form; sign in / sign up / password reset / update (`?reset=1`, `?update=1`, `?next=`; RHF + shared schemas), icon-inset inputs with password toggle, theme toggle |
| `/schools` | client | authed | topbar (brand · glass theme toggle · account chip · sign out) + My Schools: school cards (role pill, timezone, member-since footer) · empty state (hero + 3-step strip + **sample-school preview** — clearly Sample-marked, never navigates) + Create School modal (name + timezone, AD-01) |
| `/invite` | client | public+token | accept invitation; prompts sign-in when logged out; `email_mismatch` handled explicitly |
| `/s/[schoolId]` layout | **server** | members only | re-verifies Membership + resolves role per request; non-members → `/schools`; renders the shell |
| `…/dashboard` | client | all | KPI tiles, trend chart, activity feed (principal) / my classes (teacher) |
| `…/classes` | client | all | principal: create/rename/archive; teacher: assigned classes only; VP: same view as teacher (read-only) |
| `…/students` | client | principal (writes) · VP read-only (AD-25) | create/edit/deactivate, enroll/transfer (two-write trade-off), filters + search |
| `…/teachers` | client | principal (writes) · VP read-only (AD-25) | invite (RPC → Edge Function, with in-dialog retry), members list, revoke, assign/unassign |
| `…/attendance` | client | all | role-aware tabs — teacher: **Take attendance** (default; assigned-class roster, tap-cycle, atomic submit — F12 on web, AD-25) · Day view (read-only) · History; principal/VP: Day view (`class_day_summary`), session drill-down + **correction dialog (principal)**, history range, **Teachers tab = teacher-attendance submission (AD-19)** |
| `…/reports` | client | principal+VP | three report tabs — **Classes (default) · Students · Teachers** — each with a query-param drill-down (`?tab|class|student|teacher=`) and exports scoped to what is on screen (F18, AD-26) |
| `…/fees` | client | principal+VP | office-only fee surfaces (F21 Phase B, #97, AD-28): fee heads + per-class assignments, idempotent period issuing with counts preview, invoices with derived badges (paid/partial/overdue — never stored), **defaulters view**, append-only payment recording via the three canonical RPCs; teachers get an honest notice (RLS denies the data) |
| `…/settings` | client | all | profile, school name/timezone (AD-21 semantics), appearance, about (F19) |

Supporting files: `school-shell.tsx` (client shell: nav + switcher + role banner), `nav.ts` (`navFor(schoolId, role)` — pure, unit-tested), `middleware.ts` (session refresh + auth gate).

## The school shell pattern

1. **Server layout guard**: session → Membership for `params.schoolId` → redirect if absent; passes `{schoolId, schoolName, timezone, role}` into the shell. This is F05's per-request role resolution.
2. **Client shell**: role-aware nav (`navFor`), School switcher (clears the whole `['school']` query tree — FR-SCHOOL-06), sign-out (clears query cache + Zustand + session).
3. **Screens**: client components over `src/lib/api.ts` hooks.

## Data + mutation conventions

- Reads: `useMySchools`, `useClasses`, `useRoster`, `useDaySummary`, `useHistory`, … — all keyed via the shared `qk` factory.
- Management writes go through PostgREST inserts/updates under principal RLS (classes, students, enrollments, revocation, assignment-end); rule-laden writes go through `supabase.rpc` (the canonical RPCs — attendance submission/correction, teacher attendance, invitations, billing).
- Every mutation maps errors through `parseClassPulseError` → toast (sonner); expected constraint violations (duplicate class name, double enrollment) get specific friendly copy.
- The invite flow keeps the raw token **only in dialog memory** for a retry; after that, revoke + re-invite (AD-06).

## Theme

`next-themes` (class strategy, persisted) with the ClassPulse design tokens — both light and dark are first-class; see [UI_COMPONENTS.md](UI_COMPONENTS.md).
