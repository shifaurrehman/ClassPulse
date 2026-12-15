# Feature: Teacher Management (Invitations)

| | |
|---|---|
| **Status** | ✅ As-built (F08, FR-TEACHER-01…07, AD-18 roles) |
| **Audience** | Developers, QA |
| **Depends on** | [INVITATION_WORKFLOW.md](../03-backend/INVITATION_WORKFLOW.md), [EDGE_FUNCTIONS.md](../03-backend/EDGE_FUNCTIONS.md), [AD-04](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md)…[AD-06](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) |
| **Feeds** | [TEACHER_ASSIGNMENTS.md](TEACHER_ASSIGNMENTS.md) |

## Behavior (as built) — web `/s/{schoolId}/teachers` + mobile `/s/{schoolId}/teachers` (stack route — AD-25)

| Step | Actor | Path |
|---|---|---|
| Invite | Principal | `create_school_invitation(p_school_id, p_email, p_role)` → pending row + **raw token returned once**; then `send-school-invitation` (Edge Function) delivers the email — locally via the Resend mock into Mailpit (AD-23) |
| Email failure | Principal | invitation stays pending; the dialog offers an in-session retry; otherwise revoke + re-invite |
| Accept | Invitee | `/invite?token=…` (sign in or create the account with the invited email first — AD-04) → `accept_school_invitation` creates the Membership with the invitation's role (`teacher` or `vice_principal`, AD-18) |
| Revoke | Principal | column-grant-scoped `status` update, trigger-guarded `pending → revoked` only |
| Members list | Principal | all Memberships with profiles (display name, email) |

## Guard chain (each is a tested failure)

`forbidden` (non-principal invites) · `not_found` (school invisible) · `invalid_input` (bad email / duplicate pending) · `already_member` · `invitation_invalid` (unknown/used/tampered token) · `invitation_expired` (7-day expiry) · `email_mismatch` (only the invited address may accept) · Edge-side: 400/401/404/403 `token_mismatch`/409 `invitation_not_sendable`/502 `email_failed`.

## Rules enforced

- Pending invitations grant **zero** access (FR-TEACHER-02); only acceptance creates a Membership.
- Single-use, 7-day expiry, sha-256-at-rest, URL-safe ≥128-bit tokens (AD-06); raw token exists only in the creating client's memory and the email.
- Invitations create **teacher or vice_principal** Memberships only — never principal (AD-05, AD-18).

## Verified by

`ip2_rpc_tests.sh` (full lifecycle + every error) · `ip2_edge_tests.sh` (guard chain + Mailpit delivery) · `ip5_security_tests.sh` (token tampering, cross-email acceptance) · web E2E teacher journey · mobile component tests (`src/__screens__/teachers.test.tsx`: members + roles, VP read-only gating, pending list) — the same RPC/Edge paths run on both surfaces (AD-25).
