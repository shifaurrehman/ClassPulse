# Mobile Application

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md), [ROUTING_AND_NAVIGATION.md](ROUTING_AND_NAVIGATION.md) |
| **Feeds** | `05-features/ATTENDANCE.md` (planned) |

## Purpose

The as-built Expo app. Mobile exists primarily so **Teachers can take attendance in ≤30s per class** (NFR-USA-01); principals/VPs get dashboards and history — and, since AD-25 parity, **teacher attendance submission** (VP/principal) and **principal corrections**.

## File map (`mobile/app`, Expo Router)

| File | Route | What it does |
|---|---|---|
| `_layout.tsx` | root | Auth provider, query client, theme |
| `index.tsx` | `/` | session-aware redirect (`/schools` or `/login`) |
| `login.tsx` | `/login` | sign in / sign up / reset (shared schemas) |
| `schools.tsx` | `/schools` | My Schools + create (timezone defaults to device — OQ-02) |
| `invite.tsx` | `/invite` | accept invitation (`?token=`); registered as an Android App Link / iOS Universal Link on the production domain (#79) — the emailed HTTPS link opens the app directly, with the web route as the not-installed fallback |
| `s/[schoolId]/_layout.tsx` | stack shell | verifies Membership client-side, resolves role, renders the **billing banner (AD-24)** + the `(tabs)` group + the AD-25 management stack routes (students, teachers, reports) |
| `s/[schoolId]/(tabs)/_layout.tsx` | tabs | Dashboard · Classes · Attendance · Settings — role-aware content (F16) |
| `s/[schoolId]/(tabs)/dashboard.tsx` | tab | role-aware overview — principal/VP: day summary (F13) + **Management card** (Students/Teachers/Reports); teacher: my classes |
| `s/[schoolId]/(tabs)/classes.tsx` | tab | teacher: exactly their assigned classes (F10); principal: create/rename/archive (F06) + archived list |
| `s/[schoolId]/(tabs)/attendance.tsx` | tab | **the core screen** — role-aware: teacher submission flow; principal/VP day overview + Teachers section (AD-19) + corrections — see below |
| `s/[schoolId]/(tabs)/settings.tsx` | tab | Settings (F19, AD-25): Account (display name + password), School profile (principal-only writes, AD-21 semantics), Billing status + plan selection + invoices (AD-24) |
| `s/[schoolId]/students.tsx` | stack | Students management (F07, AD-25): list + filters + search, create/edit, enroll/transfer, deactivate; principal-only **Import students from CSV** entry |
| `s/[schoolId]/fees.tsx` | stack | Fee workflow (F21 Phase C, #98, AD-25 parity): structure (heads + assign-to-all), period issuing with preview, invoices with derived badges + defaulters segment, inline payment recording via the canonical RPCs, and the per-invoice CSV share artifact; teachers get the honest office notice |
| `s/[schoolId]/import-students.tsx` | stack | Roster CSV import (#73, principal-only): document-picker file selection, template via share sheet, shared `parseStudentsCsv` + `buildImportPlan` preview (identical dry-run to web), commit through the same classes → students → enrollments inserts under RLS; idempotent re-runs |
| `s/[schoolId]/teachers.tsx` | stack | Teachers (F08/F09, AD-25): members + role badges, invite (RPC → Edge Function, in-sheet retry), revoke, assign/end |
| `s/[schoolId]/reports.tsx` | stack | Reports hub (F18, AD-25/AD-26): principal/VP picks a category — **Classes (class comparison) · Students · Teachers (attendance + submission discipline)** — with preset/custom ranges, a scoped KPI strip, and **CSV via share sheet scoped to the visible category** (PDF web-only) |
| `s/[schoolId]/report-{class,student,teacher}.tsx` | stack | Report drill-downs (AD-26): the selected window travels by param; class report (KPIs + per-student list + session log), student report (summary + day-by-day timeline), teacher report (own attendance + per-class submission record); each with its own scoped CSV share |

Supporting: `src/lib/api.ts` (hooks incl. members/teacher-attendance), `src/components/teacher-attendance-panel.tsx` (AD-19), `src/lib/school-store.ts`, `src/components/ui.tsx` (primitives), `src/lib/share-csv.ts` (scoped report share), `src/lib/api-logger.ts` (dev-only fetch interceptor — logs every Supabase request + result to the Metro terminal; `__DEV__`-gated, `console.debug` per the debug-guard), `workspace-header.tsx`. The pure status-cycling logic lives in `@classpulse/shared` (`attendance-draft.ts`), unit-tested there.

## The attendance screen — as built (AD-25 parity)

Role-aware: **teacher** → submission flow; **principal/VP** → Students/Teachers toggle. History (F14) renders for every role.

### Student attendance (F12 — teacher)

1. **Pick a class** (assigned only — the list itself is the AR-07 mirror) → roster loads (F11), every student defaulted **present** (AR-03) via `defaultDraft()`.
2. **Tap exceptions** — status chip cycles present → absent → late (`cycleStatus()`, immutable). The draft logic now lives in `@classpulse/shared/attendance-draft.ts` — unit-tested once for web + mobile.
3. **Submit** → `submit_attendance(classId, schoolLocalToday, full roster)` — the client submits the complete set; the server re-derives the date (AR-08) and validates roster equality (AR-02).
4. **States handled explicitly**: `already_submitted` → read-only submitted view (AR-05); `roster_mismatch` → "reopen the class" message; offline → hard gate with a clear message, nothing queued (AR-09, NFR-COMP-01); `school_blocked` → explicit notice (reads stay intact, NFR-INT-02).

### Students / Teachers sections (principal + VP)

- **Students** — the existing day-overview cards (F13). Vice principals land here too: the pre-parity build sent VP down the teacher branch (empty — VPs hold no assignments); AD-25 fixes that to the principal/VP branch.
- **Teachers** — AD-19 teacher attendance (`src/components/teacher-attendance-panel.tsx`): roster = teacher Memberships defaulted present, tap-cycle chips, offline gate, one `submit_teacher_attendance` per school-day; the submitted day renders read-only ("immutable for the day" — no corrections in v1).

### Corrections (F15 — principal only, AR-06)

Session records drill-down gains a principal-only correct flow: tap cycles a record's status, an optional ≤500-char note, then `correct_attendance` submits **only changed records** (audited `corrected_by/at/note`); the RPC guard remains the boundary.

## Platform decisions

| Decision | Detail |
|---|---|
| Distribution | **Expo Go** (OQ-03 resolved — no dev client needed); EAS production builds post-MVP ([DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md)) |
| Styling | NativeWind (Tailwind on RN), class-per-element, same token vocabulary as web |
| Testing | jest-expo units for pure logic + store, plus component tests (`teacher-attendance-panel.test.tsx`); the web submission journey is covered by web E2E (shared backend paths + shared draft logic). `moduleNameMapper` pins `^react$`/`^react-dom$` to `mobile/node_modules` — workspace hoisting otherwise splits the React instance between app and Testing Library |
| Env | `mobile/.env` (cloud) with `mobile/.env.local-stack` backup for local dev; `EXPO_PUBLIC_*` only |

## Non-goals on mobile (by scope)

Full platform parity as of AD-25: management, reports (view + CSV share) and settings ship on mobile — reports follow the AD-26 structure (three categories + stack drill-downs). Registered cuts: **PDF export stays web-only** (mobile reports view + CSV), and there is **no appearance/theme toggle** — mobile follows the system theme. No offline queue (D10): the offline gate is honest by design.
