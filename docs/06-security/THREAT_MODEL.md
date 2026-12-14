# Threat Model

| | |
|---|---|
| **Status** | ✅ As-built |
| **Audience** | Security reviewers |
| **Depends on** | [SECURITY_MODEL.md](SECURITY_MODEL.md), [ROLE_PERMISSION_MATRIX.md](ROLE_PERMISSION_MATRIX.md) |
| **Feeds** | [SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md) |

## Purpose

The adversaries we designed against, what they can attempt, and where it dies. Stride-flavored but kept honest and concrete.

## Adversaries and outcomes

| # | Adversary / scenario | Attempt | Where it dies | Proven by |
|---|---|---|---|---|
| T-1 | Curious teacher | read another School's data | RLS — 0 rows | `ip5` §1 |
| T-2 | Malicious authenticated user | fabricate/edit attendance, self-assign, forge invitations | revoked privileges / RLS error / RPC checks | `ip5` §3 |
| T-3 | Escalation attempt | promote self or others to principal | membership writes are RPC-only; no role-write path | `ip5` §4 |
| T-4 | Cross-tenant principal (rival school) | invite/submit/correct/assign into another School | `not_found`/`forbidden` in RPCs; composite FKs | `ip5` §2 |
| T-5 | Token thief | use someone else's invitation link | `email_mismatch` — membership lands only on the invited address | `ip2`, `ip5` |
| T-6 | Token replay/forger | reuse accepted token; guess/tamper tokens | `invitation_invalid`; 256-bit random, sha-256 at rest, single-use atomic claim | `ip2`, `ip5` (truncated-token case) |
| T-7 | Email spammer (authenticated) | trigger invitation emails for others' invitations | Edge Function recomputes sha256(token) + principal check (`token_mismatch`/`forbidden`) | `ip2_edge` |
| T-8 | Service-role seeker | extract the service-role key from clients | it exists only in the Edge Function vault; clients ship the publishable key; gitleaks blocks literals | repo hooks, BD-01 |
| T-9 | Roster manipulator | submit a partial or padded roster | server-side set equality (`roster_mismatch`) — the client's roster is never trusted | `ip2` |
| T-10 | Backdated submitter | submit for yesterday/another date | server-derived school-local date (`date_not_today`) | `ip2` |
| T-11 | Race exploiter | two concurrent submissions/acceptances | unique constraint + `on conflict do nothing` / atomic claim — exactly one winner | design (AR-01, NFR-INT-01) |
| T-12 | Billing evader | mark own invoice paid; alter subscription | both tables RPC/operator-only; principals have no write path | `ip7`, revoked grants |
| T-13 | Data destroyer | DELETE anything | no delete policies; lifecycle is soft (DD-05) | `ip5` §5 |
| T-14 | Search-path hijacker | exploit SECURITY DEFINER functions | `set search_path = ''` + fully-qualified references on every definer function (BD-03) | migration review |

## Accepted risks (registered, monitored)

| Risk | Rationale |
|---|---|
| Co-member email visibility | required for teacher management; small-school trust model |
| Supabase built-in email rate limits (OQ-01) | PA-07 volumes; Resend carries invitations |
| `onboarding@resend.dev` delivers only to the owner's inbox | until a sending domain is verified (deliberate, user-deferred) |
| No email dunning reminders | no scheduler in the stack; in-app banners only (AD-24) |
| Transfer is two non-atomic writes | retry recovers; registered technical debt |

## Trust boundaries

Browser/app (untrusted UI state) → Kong gateway (JWT) → PostgREST/RLS (row truth) → RPC transactions (rule truth) → Edge Function (the only service-role holder) → Resend/Mailpit (outbound only).
