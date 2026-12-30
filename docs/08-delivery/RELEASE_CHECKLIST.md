# Release Checklist

| | |
|---|---|
| **Status** | ✅ As-built |
| **Audience** | Developers, operators |
| **Depends on** | [DEPLOYMENT.md](DEPLOYMENT.md) (pipeline details), [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) |
| **Feeds** | — |

The release train: **branch → PR → CI → user merges → dispatch deploy → verify → record**. Web deploys are pipeline-only; mobile releases go through EAS separately (§Mobile).

## Before merge (every PR)

- [ ] Branch off `main` (lefthook `branch-guard` blocks direct commits/pushes to `main` — never bypass it).
- [ ] Conventional Commits subject ≤ 72 chars (lefthook `commit-msg` enforces).
- [ ] No `console.log` / debug leftovers (`debug-guard`), no junk files (`junk-guard`), no secrets (`secrets`), no AI attribution lines (repo rule, CLAUDE.md).
- [ ] CI green on the PR: lint (0 warnings), typecheck (web runs `next typegen` first), unit suites (shared + web + mobile), web E2E vs the local stack.
- [ ] Docs touched for anything the docs set describes (as-built discipline — a merged change that contradicts a doc is a bug in one of them).
- [ ] **The user merges** — merges are a human action in this repo.

## Release to production (web + backend)

1. [ ] `gh workflow run deploy-production.yml --ref main` (dispatch after merge; the workflow takes a `skip_migrations` input for frontend-only changes — still safe to run without it, `db push` is a no-op when nothing is pending).
   - **Drift guardrail (#70):** production once fell 10 merges behind while deploys waited — if a merge lands and no deploy follows the same working day, treat the deploy as overdue and dispatch it; never let `main` and production diverge by more than a day's merges.
   - **Pause check:** free-tier Supabase auto-pauses after ~7 idle days and the run fails at *Link Supabase project* ("project is paused") — restore from the dashboard, then re-dispatch. This stops being acceptable once pilot schools depend on the project (see the launch gates).
2. [ ] Watch the run to green — both jobs:
   - **deploy** — link/push migrations → deploy edge function → Vercel web;
   - **verify** — live smoke (HTTP 200), ip5 security **39/39**, ip6 integration **19/19** against production.
3. [ ] A failed run is a stopped release: diagnose from the run log; the manual redeploy runbook in [DEPLOYMENT.md](DEPLOYMENT.md#manual-redeploy-runbook-fallback) is the fallback path. Vercel-side rollback: redeploy the previous deployment from the Vercel dashboard (migrations are forward-only — `db push` has no down).
4. [ ] Record the validated run in DEPLOYMENT.md's run log (run id, date, what shipped, suites' counts) as a small docs PR.
5. [ ] If the release changed user-facing behavior: update [PILOT_CHECKLIST.md](PILOT_CHECKLIST.md) dogfood notes accordingly.

## One-time public-launch gates

- [ ] **Support channel live** (#49): set up the WhatsApp Business number,
      then set `NEXT_PUBLIC_SUPPORT_WHATSAPP` (Vercel) and
      `EXPO_PUBLIC_SUPPORT_WHATSAPP` (EAS) — the in-app Support cards and the
      landing footer automatically switch from the email-only fallback to the
      wa.me link and the published response target.
- [ ] **App Links / Universal Links verification** (#79): after the web deploy
      is live and a signed EAS build exists — fetch the Android SHA-256
      fingerprint (`eas credentials -p android`) and the Apple team ID, set
      `NEXT_PUBLIC_APP_LINKS_ANDROID_FINGERPRINTS` /
      `NEXT_PUBLIC_APP_LINKS_APPLE_TEAM_ID` in Vercel, verify both
      `/.well-known` endpoints return 200 with the statement JSON (Google's
      Asset Links tester + Apple's AASA validator), install the build, and
      confirm an emailed invitation link opens the app at /invite with the
      browser fallback when uninstalled. Record the verification in
      [DEPLOYMENT.md](DEPLOYMENT.md).
- [ ] **Production auth redirect allow-list** (#80): read the production
      project's Auth URL configuration (dashboard → Authentication → URL
      Configuration; read-only) and record `site_url` plus every
      `additional_redirect_url` in [DEPLOYMENT.md](DEPLOYMENT.md) as launch
      evidence. It must contain the deployed web origin (password-reset links
      redirect to `<origin>/login?update=1`) and, once #79's native
      invitation acceptance ships, the `classpulse://` scheme entries.
- [ ] **Production database backups** (#72): confirm the Supabase project's
      backup entitlement (the plan tier's scheduled backups, and whether the
      point-in-time-recovery add-on is enabled) and record the decision in
      [DEPLOYMENT.md](DEPLOYMENT.md). The privacy policy and DPA describe
      backups as checklist-gated, so this must be actioned and documented
      before the public-launch deploy.

## Mobile (EAS — independent of web deploys)

- [ ] Dev dogfood: Expo Go against a dev server (`npx expo start` in `mobile/`, scan the QR) — no build needed.
- [ ] **Release = manual dispatch** (free Expo account; build minutes are scarce — never on push/PR): run the mobile test suite locally, dogfood in Expo Go, *then* dispatch the **EAS release (mobile)** workflow with platform + profile (`preview` = internal APK, `production` = store bundle). Check the build quota on expo.dev first; the workflow also lists recent builds before spending minutes.
- [ ] First store submission additionally needs Apple/Google credentials on EAS (`eas submit`, `submit.production` scaffolded).

## What is *not* a release step

- Local stack / Mailpit mock are dev-only (AD-23); nothing about them ships.
- Operator billing actions (`scripts/billing/record-payment.sh`) are runtime ops, not releases — see DEPLOYMENT.md §Billing operations.
