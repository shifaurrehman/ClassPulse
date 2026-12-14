# Edge Functions

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer |
| **Depends on** | [BACKEND_DESIGN.md](BACKEND_DESIGN.md), [../02-database/RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md#2-create_school_invitation), [INVITATION_WORKFLOW.md](INVITATION_WORKFLOW.md) |
| **Feeds** | `08-delivery/ENVIRONMENT_VARIABLES.md` (planned), `05-features/TEACHER_MANAGEMENT.md` (planned) |

## Purpose

Contract for the MVP's single Edge Function. Supabase Edge Functions exist here for exactly two reasons neither PostgREST nor SQL can do: hold the **service-role key** and perform **outbound email**. Nothing else may grow into an Edge Function during the MVP (scope guardrail, [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md#scope-guardrails)).

## `send-school-invitation`

Delivers the invitation email for an invitation created by [`create_school_invitation`](../02-database/RPC_FUNCTIONS.md#2-create_school_invitation).

| Property | Value |
|---|---|
| Path | `https://<project>.supabase.co/functions/v1/send-school-invitation` |
| Method | `POST` (`OPTIONS` for browser CORS preflight) |
| Caller auth | Supabase JWT of the inviting Principal (client uses `supabase.functions.invoke` — attaches automatically) |
| Runtime config | `verify_jwt = true` |
| Secrets / configuration (server only) | `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` (injected), `RESEND_API_KEY`, `APP_URL`, `INVITATION_FROM_EMAIL` |

Set `INVITATION_FROM_EMAIL` to an address/domain verified in Resend for normal delivery. If unset, the function uses `ClassPulse <onboarding@resend.dev>`, which Resend may restrict to its account owner's test recipient.

Browser preflight requests are answered without requiring a JWT. CORS allows any origin so web clients can call the function from local, preview and production deployments; this is not an authorization mechanism. The actual `POST` still requires the caller's verified Supabase JWT, and the function does not use browser cookies. Native clients do not rely on CORS.

### Request

```json
{ "invitationId": "uuid", "token": "url-safe-token-from-rpc" }
```

### Verification steps (in order — fail closed)

| # | Check | Failure |
|---|---|---|
| 1 | Body shape: both fields present, `invitationId` is a UUID, token ≤ 128 chars | `400 { "error": "invalid_input" }` |
| 2 | Caller identity: decode JWT → `sub` (the Principal's profile id) | `401` |
| 3 | Service-role read of the invitation row | `404 { "error": "invitation_not_found" }` |
| 4 | Recompute `sha256(token)`; must equal stored `token_hash` | `403 { "error": "token_mismatch" }` — blocks any authenticated user from spam-triggering emails for others' invitations |
| 5 | Caller is Principal of `invitation.school_id` (service-role membership read) | `403 { "error": "forbidden" }` |
| 6 | Invitation `status = 'pending'` and `expires_at` in the future | `409 { "error": "invitation_not_sendable" }` |

### Action

1. Compose email: subject `"You're invited to join <School name> on ClassPulse"`, body naming the invited role (Teacher or Vice Principal — AD-18) with one CTA button linking `<<APP_URL>/invite?token=<token>>` (deep link on mobile — see `04-frontend/ROUTING_AND_NAVIGATION.md`, planned).
2. Send via Resend (`https://api.resend.com/emails`, using `INVITATION_FROM_EMAIL`; see AD-09).
3. On success: service-role update `school_invitations.email_sent_at = now()`.
4. Respond `200 { "sent": true }`.

| Failure | Response | State |
|---|---|---|
| Resend error / 5xx | `502 { "error": "email_failed" }` | invitation unchanged, still `pending` — Principal can retry the send |

### Security properties

- Raw token transits Principal → function → invitee's email; it is never stored raw, logged, or returned by any read API.
- The function is the **only** MVP code holding the service-role key (NFR-SEC-03); even a malicious client cannot reach PostgREST with it.
- Sending is idempotent-safe: re-invoking for the same invitation re-sends the same accept link; `email_sent_at` is overwritten, nothing else changes.

## Deployment

```bash
supabase functions deploy send-school-invitation --no-verify-jwt false
supabase secrets set RESEND_API_KEY=… APP_URL=https://… INVITATION_FROM_EMAIL="ClassPulse <noreply@verified-domain>"
```

Full variable reference: `08-delivery/ENVIRONMENT_VARIABLES.md` (planned). Development: local runs never contact real Resend — `RESEND_API_URL` points the function at `scripts/resend-mock.mjs`, which delivers into the local stack's Mailpit (AD-23). Real Resend remains the production path (AD-09); production sends need a verified domain (watch item [OQ-01](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md#5-open-questions-and-watch-items)).
