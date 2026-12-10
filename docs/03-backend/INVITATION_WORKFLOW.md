# Invitation Workflow

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer, QA |
| **Depends on** | [../02-database/RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md), [EDGE_FUNCTIONS.md](EDGE_FUNCTIONS.md), [API_CONTRACTS.md](API_CONTRACTS.md) |
| **Feeds** | `05-features/TEACHER_MANAGEMENT.md` (planned), `07-testing/RLS_TEST_CASES.md` (planned) |

## Purpose

The complete School invitation lifecycle: creation, delivery, acceptance — for both invitee kinds (existing Account, no Account) — plus revocation and expiry. Security-critical flow: every branch below exists because a naive version of it is exploitable (see `06-security/THREAT_MODEL.md`, planned).

## 1. Full sequence

```mermaid
sequenceDiagram
    participant PR as Principal (web)
    participant R1 as create_school_invitation
    participant EF as send-school-invitation
    participant IV as Invitee
    participant R2 as accept_school_invitation

    PR->>R1: p_school_id, p_email (JWT)
    R1->>R1: principal? email valid? not already member?
    R1->>R1: token = random 32B · hash = sha256(token)
    R1->>R1: insert pending, expires in 7d (AD-06)
    R1-->>PR: invitation_id + raw token (never stored)
    PR->>EF: { invitationId, token } (JWT)
    EF->>EF: token hash matches? caller is principal? pending & unexpired?
    EF->>IV: email: single CTA → <APP_URL>/invite?token=…
    EF->>EF: stamp email_sent_at
    IV->>IV: opens link → /invite screen
    alt has Account
        IV->>IV: sign in (or already signed in)
    else no Account
        IV->>IV: create account with that email (AD-04 refined)
    end
    IV->>R2: p_token (JWT of invitee)
    R2->>R2: hash match? pending? unexpired? (else expired → mark + fail)
    R2->>R2: caller profile.email == invitation.email? (email_mismatch)
    R2->>R2: claim invitation atomically (pending → accepted)
    R2->>R2: insert teacher membership (idempotent)
    R2-->>IV: { school_id, school_name, role: "teacher" }
    IV->>IV: school switcher now shows the new School
```

## 2. Why each guard exists

| Guard | Attack it stops |
|---|---|
| Token hash comparison in the Edge Function (step 4) | Any authenticated user triggering invitation emails for invitations they don't own (mail spam / phishing surface) |
| Principal-of-school check in both RPC and function | A Teacher of School A inviting themselves/others into A or any other school |
| `email_mismatch` on acceptance | A stolen or guessed token being accepted by a *different* Account — membership only ever lands on the invited email (FR-TEACHER-03) |
| Atomic claim (`pending → accepted` in one guarded UPDATE) | Two concurrent accepts from two tabs/sessions double-creating state |
| `already_member` at creation + `on conflict do nothing` at accept | Duplicate memberships under any interleaving |
| 7-day expiry, single-use, hashed at rest (AD-06) | Token replay and database-dump leakage of usable tokens |
| Raw token returned only to the creating Principal's client, once | No read API or table ever exposes a usable token |

## 3. Lifecycle states

```mermaid
stateDiagram-v2
    [*] --> pending: create_school_invitation
    pending --> accepted: accept_school_invitation (email match + claim)
    pending --> revoked: Principal revoke (FR-TEACHER-05)
    pending --> expired: lazy — expired token presented, or shown by expires_at
    accepted --> [*]
    revoked --> [*]
    expired --> [*]
```

Terminal states are immutable (`tg_school_invitations_status_transition`). Re-inviting the same email after terminal state = create a **new** invitation (allowed once no pending one exists — `uq_school_invitations_pending_email`).

## 4. Edge cases (test targets)

| Case | Behavior |
|---|---|
| Invitee already a member of the School | creation fails `already_member` |
| Pending invitation already exists for email | creation fails (pending-unique) — UI offers "re-send email" instead |
| Invitee logged into the *wrong* account on `/invite` | `email_mismatch` + UI prompts to switch account |
| Token reused after acceptance | `invitation_invalid` |
| Token past expiry | lazily marked `expired`, then `invitation_expired` |
| Revoked then token presented | `invitation_invalid` |
| Email delivery fails (Resend 5xx) | invitation stays pending, `email_failed` surfaced, retry available |
| Invitee account email casing differs | emails lowercased on both create and accept before comparison |
