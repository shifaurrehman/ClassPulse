# Security Checklist

| | |
|---|---|
| **Status** | ✅ As-built — the operator/reviewer checklist |
| **Audience** | Operator before exposing to real Schools; reviewers |
| **Depends on** | [SECURITY_MODEL.md](SECURITY_MODEL.md), [DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md) |
| **Feeds** | Release reviews |

## Purpose

The go/no-go list. Items are phrased as verifiable facts; each names where the proof lives.

## Database & access

- [ ] RLS enabled on **all 15 tables** — `ip1_smoke.sh` (policy counts vs the register)
- [ ] Cross-tenant reads return 0 rows; RPC abuse fails closed — `ip5` §1–2 (39 checks, run against production in every deploy + nightly in CI)
- [ ] No client write path to attendance/membership/subscription/invoice tables — `ip5` §3, `ip7`
- [ ] Every SECURITY DEFINER function pins `search_path = ''` with fully-qualified references — migration review (`00003`–`00011`)
- [ ] No DELETE policy exists on any table — `ip5` §5

## Keys & secrets

- [ ] Clients hold only the publishable key (`NEXT_PUBLIC_*` / `EXPO_PUBLIC_*` env)
- [ ] Service-role key exists only in the Supabase secret vault (Edge Function env)
- [ ] No secret literals in the repo — gitleaks pre-commit + CI (the local-stack key is derived from `supabase status`, never committed)
- [ ] `.env*` files gitignored; cloud DB password + tokens live in GitHub secrets
- [ ] Invite tokens: ≥128-bit random, sha-256 at rest, single-use, 7-day expiry — `ip2`

## Application flows

- [ ] Wrong-account invitation acceptance → `email_mismatch`; tampered/reused tokens → `invitation_invalid` — `ip2`, `ip5`
- [ ] Edge Function guard chain intact (JWT, hash match, principal, pending) — `ip2_edge`
- [ ] Roster equality + server-derived dates on both submission RPCs — `ip2`, `ip6`
- [ ] Billing ladder: blocked schools cannot submit but can read everything; payment unblocks instantly — `ip7`
- [ ] Generic, non-enumerating auth errors on both apps — code review + E2E

## Operations

- [ ] Deploys only from `main` via the manual pipeline; verify job must be green (smoke + ip5 + ip6 vs production)
- [ ] Nightly CI db-suites alerting watched (failures mean a regression or an environment change)
- [ ] Payments recorded only via `scripts/billing/record-payment.sh` by the operator (no admin surface exists — D13)
- [ ] Vercel deployment protection off only because the product is public-by-design; the data layer is the gate, not the URL

## Known open items (tracked, not silent)

- Sending domain unverified → invitation emails deliver only to the operator's Resend inbox (user-deferred; unlocks via `INVITATION_FROM_EMAIL`)
- No email dunning (no scheduler) — banners only (AD-24)
- Transfer is two writes (registered debt; retry-safe)
