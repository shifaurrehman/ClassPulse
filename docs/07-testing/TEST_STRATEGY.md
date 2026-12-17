# Test Strategy

| | |
|---|---|
| **Status** | ✅ T1 live (unit + web E2E) · ✅ T2 live (component + mobile units) · ✅ T3 live (CI + `test:db` + pre-push units) |
| **Audience** | Developers adding features, reviewers |
| **Depends on** | [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md), [AD-22](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) |

## Why

Make the code predictable: every layer of risk gets a matching automated check. The pyramid is deliberately bottom-heavy — most value per millisecond lives in pure-logic unit tests; the DB/RPC/RLS layer was already covered by the shell suites and stays there.

## The pyramid (tool per layer — AD-22)

| Layer | Tool | Scope | Command |
|---|---|---|---|
| Unit (pure logic) | **Vitest** — `packages/shared`, `web` | zod schemas, error mapping (`parseClassPulseError`), timezone math (`isoDateInTimeZone`, AR-08 display), report aggregations (`rateOf`, `studentRows`, `teacherRows`), CSV escaping, role-aware nav (`navFor`) | `npm run test:unit` |
| Web E2E (journeys) | **Playwright** (chromium) | login → dashboard KPIs, attendance day view, students filters, reports export download, teacher nav/gating + **teacher web-submission journey** (AD-25) | `npm run test:e2e` |
| DB / RPC / RLS / Edge | **shell suites** `scripts/ip*.sh` | schema+RLS smoke, RPC contract + every `classpulse.<code>`, invitation security, cross-tenant matrix, teacher attendance, billing ladder (AD-24: `ip7_billing.sh`) | `npm run test:db` (local stack; `DB_URL`/`API_URL`/`ANON` overrides target cloud) |

## Conventions

- **E2E runs against the local Supabase stack only** — never production. `web/e2e/global-setup.ts` reseeds via `scripts/seed_demo.sh`, so journeys see deterministic data (principal/vice/taylor/morgan). The same seed feeds the public read-only demo: `scripts/export_demo_snapshot.sh` reads it (write-free) into the committed `web/src/demo/snapshot.json` (issue #51, AD-27) — re-run both when the seed shape changes.
- **Next 16 allows one dev server per project**: the suite reuses the developer's `next dev` on :3000 (`reuseExistingServer` locally; CI starts its own). Journeys are read-only against the app — the seed mutates the DB, not the server.
- **No MSW**: component tests (T2) mock at the module boundary; Supabase-coupled hooks are covered by E2E and the shell suites, not by mocked-HTTP unit tests.
- **Test data through real flows** — the demo seed is the only fixture factory.
- Teacher journey forces an empty `storageState` (`test.describe` scope) because the project authenticates as principal.

## Deferred

- **Device-level mobile E2E (Maestro/Detox)** — needs simulators and build time; the web E2E already exercises the shared Supabase flows. Revisit post-T3.

## CI (T3 — live)

`.github/workflows/ci.yml`: every PR/push to main runs **lint + typecheck + unit + web E2E** (the E2E job stands up a real local Supabase stack on the runner via `.github/actions/setup-local-stack`, which also carries the postgrest `v17.1` tag workaround). A **nightly** (03:30 UTC) / manually dispatchable job runs the full DB suites via `npm run test:db` on the same runner-hosted stack. Docs-only changes skip CI. `lefthook` pre-push gained `test:unit`.

## T2 (component + mobile)

Web component tests (Vitest + Testing Library/jsdom): settings sections, `kpi-tile` count-up (fake timers), `report-table` fixtures, `take-attendance-panel` — skipping `components/ui/*` shadcn primitives and the recharts chart (E2E covers it). Mobile: jest-expo + Testing Library RN — the school store, error mapping, login validation, and the attendance status reducer (shared), plus the AD-25 parity components: `teacher-attendance-panel`, the students/teachers/settings screens (role gating), and `billing-banner` ladder copy. `moduleNameMapper` pins `^react$`/`^react-dom$` to `mobile/node_modules` — workspace hoisting otherwise splits the React instance between app and Testing Library; RNTL v14's `render` is async and presses go through `userEvent`.
