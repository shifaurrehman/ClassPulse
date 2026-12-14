# Feature: Authentication

| | |
|---|---|
| **Status** | ✅ As-built (F01, FR-AUTH-01…05) |
| **Audience** | Developers, QA |
| **Depends on** | [AUTHENTICATION_AND_AUTHORIZATION.md](../01-architecture/AUTHENTICATION_AND_AUTHORIZATION.md), [AD-10](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md), [AD-11](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) |
| **Feeds** | Every other feature doc |

## Behavior (as built)

| Step | Surface | What happens |
|---|---|---|
| Sign up | W + M | email + password + display name → Supabase Auth; **email confirmation disabled** (AD-11) — account exists immediately; `handle_new_user` trigger creates the `profiles` row server-side (display name from metadata, email lowercased) |
| Sign in | W + M | `signInWithPassword`; sessions persist across restarts; web middleware/proxy refreshes the cookie per request |
| Sign out | W + M | clears session; also clears the TanStack cache and the workspace selection, then redirects to `/login` |
| Password reset | W + M | Supabase built-in email (AD-10); local resets land in Mailpit; web returns to `/login?reset=1` |
| Session restore | W + M | `getSession()` + `onAuthStateChange` in the auth context on app start |

## Rules enforced

- **One global account per person** — accounts are not school-scoped; Memberships are (F03).
- **Generic errors** (FR-AUTH-05): invalid credentials, unknown emails and duplicate signups all produce the same non-enumerating message on both apps.
- An account alone grants **nothing**: Schools arrive only via `create_school` or an accepted invitation.

## Validation (client)

Shared Zod schemas (`signUpSchema`, `signInSchema`, `resetPasswordSchema` in `@classpulse/shared`): display name 1–80, email format + lowercased, password ≥ 8 (signup) / non-empty (signin).

## Verified by

- `scripts/ip1_smoke.sh` — signup creates the profiles row (real auth API).
- `scripts/ip5_security_tests.sh` — profile write isolation, cross-user updates denied.
- Web E2E: auth setup + teacher journey (empty storageState) exercise both roles' login.

## Known gaps (registered, not bugs)

- `profiles.email` is a signup-time copy, refreshed opportunistically on invitation acceptance (documented in `02-database/DATABASE_DESIGN.md`).
- No MFA, no OAuth, no email change flow — out of MVP scope.
