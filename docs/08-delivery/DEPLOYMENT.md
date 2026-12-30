# Deployment — production state & runbook

| | |
|---|---|
| **Status** | ✅ Web + backend live (2026-12-14) · mobile on cloud config · email sending pending key |
| **Audience** | Operator / developer redeploying or troubleshooting |

## Production endpoints

| Surface | URL |
|---|---|
| Web app | https://classpulse-web.vercel.app |
| Supabase (cloud) | https://xonmliquaeekerzrvxhm.supabase.co — project `classpulse`, ap-south-1 |
| Edge function | `send-school-invitation` (deployed; `APP_URL` set to the web URL) |

## What is deployed

- **Database:** migrations 00001–00010 applied (13 tables, 8 canonical RPCs, `vice_principal` role constraint). Verified by direct catalog queries after push.
- **Web:** Vercel project `classpulse-web` (team `shifaurrehmans-projects`). Vercel settings: framework **Next.js**, Root Directory **`web`**, SSO deployment protection **off** (public production URL). Deploys run from the repo root (`vercel deploy --prod`) so the full monorepo uploads and `packages/shared` resolves; the link file is `.vercel/project.json` (gitignored).
- **Web env vars** (Production + Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (values mirror `supabase/.env`: `CLOUD_URL`, `CLOUD_PUBLISHABLE_KEY`).
- **Edge secrets:** `APP_URL=https://classpulse-web.vercel.app` and `RESEND_API_KEY` are set (2026-12-14). Sending works, but Resend's shared `onboarding@resend.dev` sender only delivers to the Resend account owner's address — a verified sending domain (post-purchase: `supabase secrets set INVITATION_FROM_EMAIL=…`) is needed to reach arbitrary inboxes. **Local development never contacts Resend:** `supabase/.env.local` routes the function through `scripts/resend-mock.mjs` into Mailpit (AD-23); see `scripts/dev.sh`.
- **Mobile:** `mobile/.env` points at the cloud project (`EXPO_PUBLIC_SUPABASE_URL` / `…_ANON_KEY`); the local-stack config is backed up at `mobile/.env.local-stack` — swap back for local development. Both files are gitignored. Expo Go testing works against production; EAS production builds are post-MVP.

## Verification performed at deploy (2026-12-14)

- Production smoke through the real UI: signup → `create_school` → dashboard (`/s/<uuid>/dashboard`) on https://classpulse-web.vercel.app.
- `ip5_security_tests.sh` against cloud via overrides (`DB_URL`/`API_URL`/`ANON`): **39/39 PASS**.
- `ip6_teacher_attendance.sh` against cloud: **19/19 PASS**.
- Test data lives in cloud from these runs (smoke school + suite fixtures) — created only through real flows.

## Deploy via GitHub Actions (active)

A manual full-stack pipeline lives at [`.github/workflows/deploy-production.yml`](../../.github/workflows/deploy-production.yml): **Actions → Deploy production → Run workflow** on `main`. It pushes pending migrations, redeploys the edge function (idempotent), deploys the web app to Vercel from the repo root, then smokes the live URL and — by default — runs the ip5 + ip6 security suites against production. Two dispatch inputs: `skip_migrations` (web-only hotfix) and `run_suites`.

**Decision (updated 2026-12-14):** deploys run through this pipeline (`VERCEL_TOKEN` added; first validation dispatch rides with the Mailpit change). The manual runbook below remains the fallback.

**First validated run (2026-12-14, run [#49279463178](https://github.com/shifaurrehman/ClassPulse/actions/runs/49279463178)):** deploy + verify both green — migrations (no-op), edge function, Vercel web, live smoke, ip5 **39/39**, ip6 **19/19** against production. (The first dispatch [#49277160994](https://github.com/shifaurrehman/ClassPulse/actions/runs/49277160994) failed at the Vercel step — the root `prepare` script ran `lefthook install`, unavailable on Vercel's build container; fixed by guarding the script, PR #7.)

**AD-24 billing deploy (2026-12-14, run [#49309135871](https://github.com/shifaurrehman/ClassPulse/actions/runs/49309135871)):** deploy + verify green — migration 00011 applied, edge function, Vercel web, live smoke, ip5 **39/39**, ip6 **19/19** against production — billing enforcement live. (Recorded retroactively with the entry below.)

**AD-25 platform parity deploy (2026-12-15, run [#49532204350](https://github.com/shifaurrehman/ClassPulse/actions/runs/49532204350)):** deploy + verify green — no pending migrations (the parity program is frontend-only — PRs #16–#20), edge function redeploy, Vercel web, live smoke, ip5 **39/39**, ip6 **19/19** against production.

**AD-26 reports restructure deploy (2026-12-15, run [#49566669255](https://github.com/shifaurrehman/ClassPulse/actions/runs/49566669255)):** deploy + verify green — no pending migrations (reports restructure is frontend-only — PRs #22 web tabs/drill-downs/scoped exports, #23 mobile hub + drill-down screens), edge function redeploy, Vercel web, live smoke, ip5 **39/39**, ip6 **19/19** against production.

**Deploy-drift catch-up deploy (2026-12-30, run [#52725769132](https://github.com/shifaurrehman/ClassPulse/actions/runs/52725769132)):** deploy + verify green — no pending migrations (frontend/docs only; db push verified no-op), edge function redeploy, Vercel web, live smoke, ip5 **39/39**, ip6 **19/19** against production. **Closes the #70 drift**: everything from PRs #60–#90 is now live — the public surface (landing, pricing, install, legal, demo school) renders signed-out (all six routes verified HTTP 200 post-deploy; previously 307 → /login), plus the audit fixes shipped this window (school-switcher role scoping #77, legal-claims corrections #72, reset-link allow-list journey #80, mobile CSV import #73, member-since fix #78, copy alignments #75, App Links `.well-known` endpoints #79 — production answers a direct 404 while fingerprints are unset, support sections #49, Urdu assessment #57, fees design-partner kit #56). **Operational note:** the first dispatch (run #52721709703) failed because the free-tier project had auto-paused after 7 idle days; the operator restored it from the dashboard and the re-dispatch ran clean. Free-tier pausing recurs on idle — see the RELEASE_CHECKLIST gate note before pilot schools depend on the project.

**Required repo secrets** (Settings → Secrets and variables → Actions):

| Secret | Origin | Status |
|---|---|---|
| `VERCEL_TOKEN` | Vercel → Settings → Tokens (Full Account scope) | set |
| `SUPABASE_ACCESS_TOKEN` | supabase.com → Account → Access Tokens | set |
| `SUPABASE_DB_PASSWORD` | cloud DB password (local `supabase/.env` → `CLOUD_DB_PASSWORD`) | set |
| `CLOUD_ANON_KEY` | publishable key (local `supabase/.env` → `CLOUD_PUBLISHABLE_KEY`) | set |
| `EXPO_TOKEN` | expo.dev → Account → Access Tokens (for the manual EAS release workflow) | ⚠️ to set |

**Recommended:** create a `production` environment (Settings → Environments) with required reviewers so even a manual dispatch needs an approval click — the workflow already references it.

## Manual redeploy runbook (fallback)

```bash
# Database migration
cd supabase && set -a && source .env && set +a
SUPABASE_DB_PASSWORD="$CLOUD_DB_PASSWORD" npx supabase db push --remote        # add --yes after review

# Edge function (only if supabase/functions changed)
npx supabase functions deploy send-school-invitation --yes

# Web — from the REPO ROOT (not web/, not supabase/)
vercel deploy --prod --yes
```

Gotchas learned during the first deploy:

1. The Vercel link must live at the **repo root** — a link created inside a subfolder uploads that subfolder only and the server-side Root Directory `web` then fails with *"does not exist"*.
2. Framework and Root Directory set in `.vercel/project.json` are **local-only**; the server-side project settings must be set explicitly (dashboard or `PATCH /v9/projects/:id`).
3. New Vercel projects may enable SSO deployment protection — production returned 404/302-to-SSO until it was disabled.
4. The cloud database idles and refuses pooler connections (`EAUTHQUERY`) until woken — hit `https://<ref>.supabase.co/auth/v1/health` and wait ~60s before `db push`.

## Billing operations (AD-24)

Collection is manual (bank transfer / cash) and confirming money is an **operator action** — there is deliberately no admin role in the product (D13), so principals can never mark invoices paid:

```bash
# list pending invoices (local stack; add DB_URL=… for cloud)
psql "$DB_URL" -c "select i.id, s.name, i.amount, i.due_date from school_invoices i join schools s on s.id=i.school_id where i.status='pending' order by i.due_date;"

# record a payment → the School unblocks on its next billing-status read
scripts/billing/record-payment.sh <invoice-id> bank_transfer "Dec EFT"
```

Blocking is derived, never stored: an unpaid invoice past its due date (issue + 10 days) blocks **attendance submissions only** — reads and management writes always work. Cancelling a subscription (operator-only, via SQL) blocks immediately.

## Secrets inventory (never commit)

| Secret | Lives in | Used by |
|---|---|---|
| Cloud DB password | `supabase/.env` (`CLOUD_DB_PASSWORD`) | migrations, psql, test suites |
| Publishable (anon) key | `supabase/.env` (`CLOUD_PUBLISHABLE_KEY`) | web + mobile env vars |
| `RESEND_API_KEY` | Supabase secrets (**pending from user**) | invitation emails |
| Vercel token | Vercel CLI login (`~/Library/Application Support/com.vercel.cli/`) | deploys |

## Mobile builds (EAS) — manual release pipeline

`mobile/eas.json` defines the profiles: **development** (dev-client APK/simulator), **preview** (internal APK for pilot teachers), **production** (app-bundle + auto-increment, store submission config). The app is linked to **@shifaurrehman/classpulse** (projectId in `app.json`; ids `com.shifaurrehman.classpulse`), and the first preview APK shipped 2026-12-15 (build `426141ef`) — EAS now holds the Android keystore; **deleting the project would lose it**.

Releases are **manual by design** (free Expo account — build minutes are scarce): dispatch the **EAS release (mobile)** workflow (`.github/workflows/eas-release.yml`) with a platform + profile only for a major, locally-tested update. The run shows recent builds first (quota context), then builds and waits — a red run means the remote build failed. Required repo secret: `EXPO_TOKEN` (Expo → Account → Access Tokens; set ✅ 2026-12-17).

**EAS workflow first validated run (2026-12-17, run [#50013976913](https://github.com/shifaurrehman/ClassPulse/actions/runs/50013976913)):** dispatched with `EXPO_TOKEN` from the branch carrying the workflow fixes; preview/android build **`32a8589c`** finished green (~17 min) — teacher install link (also linked by the public `/install` page): `https://expo.dev/accounts/shifaurrehman/projects/classpulse/builds/32a8589c-a681-48d0-8cf9-fa4398c1fdbd`. Two latent workflow bugs surfaced on the first real run and were fixed: the quota-list step ran outside `mobile/`, and the workflow never installed the workspace's node_modules (needed because `eas-cli` evaluates the Expo config before dispatching the remote build).

Between releases, pilot teachers use **Expo Go** against production (works today) or the last installed APK. Note: Expo Go uses Expo's published runtime — production builds pin `runtimeVersion` in `app.json` when store builds begin.
