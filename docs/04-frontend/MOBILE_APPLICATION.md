# Mobile Application

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md), [ROUTING_AND_NAVIGATION.md](ROUTING_AND_NAVIGATION.md) |
| **Feeds** | `05-features/ATTENDANCE.md` (planned) |

## Purpose

The as-built Expo app. Mobile exists primarily so **Teachers can take attendance in ≤30s per class** (NFR-USA-01); principals/VPs get dashboards and history.

## File map (`mobile/app`, Expo Router)

| File | Route | What it does |
|---|---|---|
| `_layout.tsx` | root | Auth provider, query client, theme |
| `index.tsx` | `/` | session-aware redirect (`/schools` or `/login`) |
| `login.tsx` | `/login` | sign in / sign up / reset (shared schemas) |
| `schools.tsx` | `/schools` | My Schools + create (timezone defaults to device — OQ-02) |
| `invite.tsx` | `/invite` | accept invitation (`?token=`) |
| `s/[schoolId]/_layout.tsx` | tabs shell | verifies Membership client-side, resolves role, renders tabs: Dashboard · Classes · Attendance |
| `s/[schoolId]/dashboard.tsx` | tab | role-aware overview; principal: day summary (F13) |
| `s/[schoolId]/classes.tsx` | tab | teacher: exactly their assigned classes (F10); principal: all classes |
| `s/[schoolId]/attendance.tsx` | tab | **the core screen** — see below |

Supporting: `src/lib/api.ts` (hooks), `src/lib/attendance-draft.ts` (pure status-cycling logic, unit-tested), `src/lib/school-store.ts`, `src/components/ui.tsx` (primitives), `workspace-header.tsx`.

## The attendance screen (F12) — as built

1. **Pick a class** (assigned only — the list itself is the AR-07 mirror) → roster loads (F11), every student defaulted **present** (AR-03) via `defaultDraft()`.
2. **Tap exceptions** — status chip cycles present → absent → late (`cycleStatus()`, immutable; logic extracted and unit-tested).
3. **Submit** → `submit_attendance(classId, schoolLocalToday, full roster)` — the client submits the complete set; the server re-derives the date (AR-08) and validates roster equality (AR-02).
4. **States handled explicitly**: `already_submitted` → read-only submitted view (AR-05); `roster_mismatch` → "reopen the class" message; offline → hard gate with a clear message, nothing queued (AR-09, NFR-COMP-01).
5. **History** (F14): last-30-days session list + per-student drill-down (`StudentHistory`) with correction notes.

## Platform decisions

| Decision | Detail |
|---|---|
| Distribution | **Expo Go** (OQ-03 resolved — no dev client needed); EAS production builds post-MVP ([DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md)) |
| Styling | NativeWind (Tailwind on RN), class-per-element, same token vocabulary as web |
| Testing | jest-expo units for pure logic + store; the submission journey is covered by the DB/RPC suites and web E2E (shared backend paths) |
| Env | `mobile/.env` (cloud) with `mobile/.env.local-stack` backup for local dev; `EXPO_PUBLIC_*` only |

## Non-goals on mobile (by scope)

No management screens (web-only), no reports/settings (AD-20), no submission UI for principals/VPs beyond viewing — and no offline queue (D10): the offline gate is honest by design.
