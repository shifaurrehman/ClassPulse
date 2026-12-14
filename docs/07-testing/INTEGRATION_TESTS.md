# Integration Tests

| | |
|---|---|
| **Status** | ✅ As-built — the layers between units and DB suites |
| **Audience** | Developers, QA |
| **Depends on** | [TEST_STRATEGY.md](TEST_STRATEGY.md) |
| **Feeds** | [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) |

## Purpose

What exercises **real components together** (app + API + database + function runtime), how, and where the seams are deliberately not covered.

## Web E2E — Playwright (`npm run test:e2e`)

Against the **local Supabase stack only** (never production); `globalSetup` reseeds deterministic demo data (`scripts/seed_demo.sh`: principal/vice/taylor/morgan, Demo Valley School, sessions through today); the suite reuses the developer's `next dev` on :3000 (Next 16 singleton; CI starts its own via the composite action).

| Journey | Asserts |
|---|---|
| `auth.setup` | principal session persisted as storageState |
| principal dashboard | seeded KPIs render; teacher summary present |
| attendance day view | submitted classes with counts; Teachers tab (AD-19) present |
| students page | class filter + name search behave |
| reports | preset range, KPI strip, **CSV export download** |
| teacher journey (empty storageState) | read-only web: correct nav, no management screens |

## Edge Function integration — `ip2_edge_tests.sh`

Real HTTP against `supabase functions serve` (the actual edge-runtime container) + the Resend mock (AD-23): full guard chain and **delivery into Mailpit verified via Mailpit's API**, including the `email_sent_at` stamp and retry-preserving failure semantics.

## Component tests (Vitest jsdom)

Settings sections, billing section (all ladder states, plan gating by role, price rendering), KPI tile, report table — mocked at the module boundary (`@/lib/api`), no MSW by design (AD-22).

## Mobile integration surface

Pure logic + store are unit-tested (jest-expo). The submission journey's server semantics are covered by `ip2`/`ip6`/`ip7` against the same RPCs the app calls; device-level E2E is deferred (registered).

## Deliberate seams

| Seam | Not covered by | Because |
|---|---|---|
| Production UI | E2E (local only) | journeys mutate; production is verified by smoke + read-only assertions in the deploy pipeline + the [PILOT_CHECKLIST](../08-delivery/PILOT_CHECKLIST.md) |
| Real Resend delivery | local suites | external side effect; production send verified once with the operator's inbox (domain pending) |
| Mobile on-device flows | automation | Expo Go + manual checklist; EAS builds post-MVP |

## Cadence

E2E + component tests: every PR (CI), pre-push locally. Edge suite: `test:db` + nightly. All layers green is the merge bar.
