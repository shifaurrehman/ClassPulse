# Two-Day Execution Plan

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1, pulled forward) |
| **Audience** | The single implementing developer |
| **Depends on** | [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md), [../02-database/MIGRATION_STRATEGY.md](../02-database/MIGRATION_STRATEGY.md), [../03-backend/BACKEND_DESIGN.md](../03-backend/BACKEND_DESIGN.md) |
| **Feeds** | [IMPLEMENTATION_PHASES.md](IMPLEMENTATION_PHASES.md), `RELEASE_CHECKLIST.md` (planned) |

## Purpose

Hour-by-hour schedule for the 48-hour build, with checkpoints and a pre-agreed cut list. Assumptions: one experienced developer, full-time, documentation from Phases 1–3 in hand, distractions excluded. If a block overruns, apply the cut list — do not silently skip security or integrity work.

## Day 1 — foundation: database, backend, web vertical slice

| Time | Block | Deliverable | Checkpoint (stop if red) |
|---|---|---|---|
| 0:00–0:30 | **Setup** | Supabase project (region near users), publishable + service keys stored, email confirmation OFF (AD-11), repo pushed | project URL responds |
| 0:30–4:00 | **Migrations 00001–00008** | All tables, constraints, composite FKs, RLS policies, revokes per [MIGRATION_STRATEGY.md](../02-database/MIGRATION_STRATEGY.md) | `supabase db reset` green; SQL smoke test: RLS check query shows 11 enabled tables; cross-School select returns 0 rows |
| 4:00–7:30 | **RPCs (00009)** | `create_school` → `submit_attendance` → remaining 5, contracts per [RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md) | run each RPC's error cases in SQL editor as a fake user; **vertical slice works**: sign up → create school → principal membership exists |
| 7:30–9:00 | **Edge Function** | `send-school-invitation` deployed + secrets set ([EDGE_FUNCTIONS.md](../03-backend/EDGE_FUNCTIONS.md)) | real email arrives at your inbox; wrong-token and wrong-caller cases rejected |
| 9:00–10:00 | **Dinner / buffer** | — | — |
| 10:00–13:00 | **Web scaffold + auth + schools** | Next.js + Tailwind + shadcn + `@classpulse/shared`; `/login`, `/schools` (list + create), `/invite` | second browser profile: new user creates School A; invited flow reaches pending invitation |
| 13:00–15:00 | **Web management** | `/s/[schoolId]/classes`, `/students`, `/teachers` (invite + assign), switcher + cache clearing | principal can build a full school: 1 class, 3 students, 1 invited-and-accepted teacher, 1 assignment |
| 15:00–16:00 | **Web attendance overview** | `/s/[schoolId]/attendance`: day view via `class_day_summary`, drill-down, correction dialog | — |

**Day 1 exit criteria:** a complete school can be created and staffed from the web app; database integrity and RLS verified manually; ~2h of buffer left or spent.

## Day 2 — mobile, hardening, ship

| Time | Block | Deliverable | Checkpoint |
|---|---|---|---|
| 0:00–1:00 | **Mobile scaffold** | Expo + Expo Router + NativeWind + shared package; `/login`, `/schools`, switcher | Expo Go (or dev client — OQ-03) logs in and lists Schools |
| 1:00–3:30 | **Attendance screen** | `/s/[schoolId]/classes` → class detail: roster defaulted present, exception taps, atomic submit, submitted/already-submitted states, offline gate | teacher account submits real attendance; second attempt rejected; airplane-mode attempt blocked with message |
| 3:30–4:30 | **Teacher/Principal mobile views** | role-aware tabs; principal day summary (`class_day_summary`) | teacher cannot see management screens (nav + data both absent) |
| 4:30–6:00 | **History** | web + mobile history lists (F14, basic) | — |
| 6:00–7:30 | **Security spot tests** | cross-tenant select, wrong-role RPC, token reuse, `email_mismatch` — scripted, per `07-testing/RLS_TEST_CASES.md` (planned) | all red attempts stay red |
| 7:30–9:00 | **Deploy** | web → Vercel (env vars), mobile → EAS dev build / TestFlight internal; production Supabase keys rotated out of local env | live URL + installed app pass the Day-1 exit flow end-to-end |
| 9:00–10:00 | **Buffer / polish** | error toasts, empty states, loading skeletons | — |

## Critical path

```mermaid
flowchart LR
    M[migrations] --> R[RPCs] --> E[Edge Function] --> W[web slice] --> MO[mobile] --> T[spot tests] --> D[deploy]
```

Slippage in migrations/RPCs eats the mobile buffer first — the database *is* the product; UI polish is not on the path.

## Cut list (in order, when overrunning)

1. Mobile Principal view (keep teacher submission — it is the product's point)
2. Web UI polish: skeletons → spinners, empty states → text
3. F14 history views → day view only
4. Correction UI → SQL-editor runbook (RPC still exists and is tested)
5. Never cut: RLS, attendance RPC rules, invitation guards, spot tests

## Standing rules

- After each block: commit + push (small commits, database before UI).
- Any new underspecified decision → add an AD entry in [ASSUMPTIONS_AND_CONSTRAINTS.md](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md), then code it. No silent guesses.
- Test data only through the real flows (auth, `create_school`, invitations) — never seed membership rows by hand.
