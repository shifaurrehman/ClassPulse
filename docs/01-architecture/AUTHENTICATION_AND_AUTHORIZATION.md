# Authentication and Authorization

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Implementing developers, security reviewers |
| **Depends on** | [MULTI_TENANCY.md](MULTI_TENANCY.md), [../03-backend/INVITATION_WORKFLOW.md](../03-backend/INVITATION_WORKFLOW.md) |
| **Feeds** | `06-security/*` (planned), `05-features/AUTHENTICATION.md` (planned) |

## Purpose

Who a caller is, how that is proven, and how every permission decision is made. As-built, including the AD-18 `vice_principal` extension.

## Authentication (identity)

| Concern | As-built |
|---|---|
| Provider | Supabase Auth, email + password — one global account per person (FR-AUTH-01) |
| Email confirmation | disabled (AD-11): an account alone grants access to nothing — Schools only exist via `create_school` or an accepted invitation |
| Profile row | created server-side by the `handle_new_user` trigger on `auth.users`; clients never insert identity data |
| Password reset | Supabase built-in flow (AD-10); local reset emails land in Mailpit |
| Sessions | supabase-js session storage + refresh; web keeps the cookie fresh in middleware; sign-out clears query cache + workspace selection |
| Non-enumeration | invalid credentials/reset get generic messages (FR-AUTH-05) |

## Authorization (permission) — three stacked layers

**Layer 1 — RLS (row visibility).** Every table evaluates policies against `auth.uid()` + `school_memberships` through the `is_school_member` / `has_school_role` helpers. Reads for members; management writes for principals; attendance tables are read-only to clients.

**Layer 2 — RPC in-transaction checks.** The 8 canonical RPCs re-derive identity, role, school and rules inside the write transaction ([RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md)). Errors follow the `classpulse.<code>` convention and the shared package maps them to human messages (NFR-USA-02).

**Layer 3 — UI gating (convenience only).** Nav rendering, disabled buttons, read-only teacher web (AD-02). Never a security fact — layers 1–2 hold without it.

### Role capability matrix (as-built)

| Capability | Teacher | Vice Principal (AD-18) | Principal |
|---|---|---|---|
| See School data (members-scoped tables) | ✅ | ✅ | ✅ |
| Submit student attendance (`submit_attendance`, own assigned classes) | ✅ (mobile) | — | — |
| Submit **teacher** attendance (`submit_teacher_attendance`, AD-19) | ❌ | ✅ (web) | ✅ (web) |
| Correct student attendance (`correct_attendance`) | ❌ | ❌ | ✅ |
| Manage classes / students / enrollments | ❌ | ❌ | ✅ |
| Invite staff / assign teachers to classes | ❌ | ❌ | ✅ |
| Edit School name/timezone / own display name | own display name | own display name | ✅ |

Note: vice principals are staff **viewers + teacher-attendance takers**; management remains principal-only (AD-18's deliberate narrowing).

## Joining a School — the authorization-sensitive flow

1. Principal calls `create_school_invitation` (single-use token, 7-day expiry, sha-256 at rest — AD-06; role `teacher` or `vice_principal` per AD-18).
2. Edge Function delivers it after verifying **caller JWT + token hash + principal-of-school + pending/unexpired** — fail-closed, in order.
3. Invitee signs in (or creates the account with that email — AD-04) and accepts: `accept_school_invitation` checks pending → unexpired → **`email_mismatch`** (only the invited address) → atomically claims and inserts the Membership.
4. Pending invitations grant **zero** access (FR-TEACHER-02); revocation is the only client-touchable invitation write, trigger-guarded.

## Rules that never bend

- Identity is `auth.uid()` — no client-supplied `user_id`, `school_id`, or `role` is ever authorization input (NFR-SEC-02).
- The selected School shapes requests, never results (see [MULTI_TENANCY.md](MULTI_TENANCY.md)).
- The service-role key exists only in the Edge Function's environment; clients hold the publishable key (NFR-SEC-03, BD-01).
- Attendance tables have no client write path at all (AR-10) — RPCs only.

## Where this is tested

`scripts/ip5_security_tests.sh` (39 checks: wrong-role RPCs, cross-tenant, direct writes, escalation) and `scripts/ip6_teacher_attendance.sh` (19 checks: the AD-19 rules) — green locally, against production, and nightly in CI.
