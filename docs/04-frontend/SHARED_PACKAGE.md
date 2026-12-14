# Shared Package

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [GLOSSARY.md](../00-foundation/GLOSSARY.md#package-names) |
| **Feeds** | Both application docs, [STATE_MANAGEMENT.md](STATE_MANAGEMENT.md) |

## Purpose

`@classpulse/shared` (`packages/shared`): the single definition of types, validation, constants and conventions consumed by both apps — **no duplicated schema or key definitions anywhere** (NFR-MAINT-01).

## Contents (`packages/shared/src`)

| Module | Exports | Notes |
|---|---|---|
| `constants.ts` | `ROLES` (+ `roleLabel`), `INVITATION_ROLES` (AD-18), `ATTENDANCE_STATUSES` (+ display meta), `ENROLLMENT_STATUSES`, `INVITATION_STATUSES`, `TIMEZONES` picker list | the locked enum sets, once |
| `types.ts` | row shapes for all 13 tables + RPC result types (`snake_case`, mirroring PostgREST) | the as-built schema in TS |
| `schemas.ts` | Zod schemas for every form/RPC payload (`signUpSchema` … `correctAttendanceSchema`) | one validation source for web + mobile |
| `errors.ts` | `parseClassPulseError` (maps `classpulse.<code>` → human messages, incl. the offline case NFR-COMP-01), `isClassPulseCode` | the error convention's client half |
| `routes.ts` | `webRoutes` / `mobileRoutes` builders | canonical route lists as code |
| `queryKeys.ts` | the `qk` factory | GLOSSARY key convention; `['school']` subtree semantics |
| `dates.ts` | `schoolToday`, `isoDateInTimeZone`, `addDays`, `humanDate`, `shortDate` | display-only date math (AR-08 stays server-side) |

Tests (`dates/errors/schemas.test.ts`) run in the shared workspace — part of `npm run test:unit`.

## Consumption model (ADR-003)

The package ships **TypeScript source** — no build step, no versioning ceremony:

| Consumer | Mechanism |
|---|---|
| Next (web) | workspace dep + `transpilePackages: ["@classpulse/shared"]` in `next.config.ts` |
| Metro (mobile) | workspace dep; Metro transpiles the symlinked source |
| jest (mobile) | `moduleNameMapper` → `../packages/shared/src/index.ts` |
| Vitest (shared, web) | direct source import |

Changes are therefore **immediately effective in both apps** — treat the package with the same care as a locked API: additive changes are safe; renames/removals must update both apps in the same PR.

## Rules

1. If a name exists in [GLOSSARY](../00-foundation/GLOSSARY.md), the shared package uses it verbatim (NFR-MAINT-02).
2. App-specific code (components, hooks, styles) never goes here — only things true for **both** apps.
3. New error codes require a message in `errors.ts` in the same change that adds them.
