# Environment Variables

| | |
|---|---|
| **Status** | ✅ As-built |
| **Audience** | Developers, operators |
| **Depends on** | [DEPLOYMENT.md](DEPLOYMENT.md) (where the cloud values live), [TECHNOLOGY_STACK.md](../01-architecture/TECHNOLOGY_STACK.md) |
| **Feeds** | [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) |

One rule above all: **env files are never committed** (`web/.env*`, `mobile/.env*`, `supabase/.env*` are gitignored; lefthook's `secrets` and `junk-guard` hooks scan staged files, and CI's composite action derives values at runtime instead of embedding key literals). Every variable below is a *name*; values live only in the listed locations.

## Web app (Next.js — client-exposed by design)

| Variable | Purpose | Dev | Production |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Cloud project URL | `web/.env.local` (derived from `supabase status -o env` against the **local** stack) | Vercel project env |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key | same | same |
| `NEXT_PUBLIC_PAYMENT_BANK_NAME` | Collection bank for the invoice "How to pay" block (issue #53) | unset — the billing card shows the onboarding-contact fallback | set when the operator account opens (plain env, no secret) |
| `NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE` | Account title for the same block | same | same |
| `NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER` | Account number/IBAN for the same block | same | same |
| `NEXT_PUBLIC_APP_LINKS_ANDROID_FINGERPRINTS` | SHA-256 certificate fingerprint(s) for `/.well-known/assetlinks.json` — comma-delimited, from `eas credentials -p android` (issue #79) | unset — endpoint 404s; Android App Links stay unverified (browser fallback) | public identifier, no secret |
| `NEXT_PUBLIC_APP_LINKS_APPLE_TEAM_ID` | Apple Developer team ID for `/.well-known/apple-app-site-association` (issue #79) | unset — endpoint 404s; Universal Links stay unverified | public identifier, no secret |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | WhatsApp support number, digits only (E.164 without `+`) — powers the Settings Support card and the landing footer contact (issue #49) | unset — honest email-only fallback; the response target is NOT published | set when the WhatsApp Business number is live (plain env, no secret) |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for `metadataBase`, `robots.ts` and `sitemap.ts` (absolute OG/canonical URLs) | unset — defaults to `https://classpulse-web.vercel.app` | set only if the production origin ever changes (plain env, no secret) |

`web/.env.example` documents the Supabase pair. These are publishable credentials — safe for the browser; RLS is the enforcement layer. Bank details are public information by nature; when unset, the pending-invoice card tells the school their ClassPulse contact will share details during onboarding.

## Mobile app (Expo — client-exposed by design)

| Variable | Purpose | Dev |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Cloud project URL | `mobile/.env` (cloud) · `mobile/.env.local-stack` (local stack) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Publishable key | same two files |
| `EXPO_PUBLIC_PAYMENT_BANK_NAME` | Collection bank for the invoice "How to pay" block (issue #53) | unset — fallback copy renders |
| `EXPO_PUBLIC_PAYMENT_ACCOUNT_TITLE` | Account title for the same block | same |
| `EXPO_PUBLIC_PAYMENT_ACCOUNT_NUMBER` | Account number/IBAN for the same block | same |
| `EXPO_PUBLIC_SUPPORT_WHATSAPP` | WhatsApp support number, digits only — the Settings Support card's wa.me action (issue #49; web parity) | unset — email-only fallback card |

`mobile/.env.example` documents the Supabase pair. Expo Go reads `.env`; switch to the local stack by swapping the file contents (both are gitignored).

## Edge Function `send-school-invitation` (Deno, secrets in the Supabase vault)

| Variable | Purpose | Where set |
|---|---|---|
| `RESEND_API_KEY` | Resend API key — required for real email | Cloud vault ✅ · never local (see AD-23) |
| `APP_URL` | Absolute web base for invitation links | Cloud vault ✅ (`https://classpulse-web.vercel.app`) |
| `INVITATION_FROM_EMAIL` | Verified sender (needs a purchased domain) | ⚠️ **not set** — falls back to Resend's shared `onboarding@resend.dev`, which only delivers to the account owner's inbox |
| `RESEND_API_URL` | Override endpoint — **local mock only** | `supabase/.env.local` → `scripts/resend-mock.mjs` (AD-23) |

## Local mock & test scripts (never leave this machine)

| Variable | Consumer | Default |
|---|---|---|
| `RESEND_MOCK_PORT` | `scripts/resend-mock.mjs` | `54326` |
| `MAILPIT_SMTP_HOST` / `MAILPIT_SMTP_PORT` | local `config.toml` (Edge → Mailpit relay) | `host.docker.internal` / `54325` |
| `DB_URL`, `API_URL`, `ANON` | `scripts/test-db.sh` (nightly db suites vs cloud) | local stack values; CI overrides with cloud targets |

## CI / deploy pipeline

Repo secrets (Settings → Secrets and variables → Actions) — inventory and status in [DEPLOYMENT.md](DEPLOYMENT.md#required-repo-secrets): `VERCEL_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `CLOUD_ANON_KEY` (all set), plus `EXPO_TOKEN` for the manual EAS release workflow (Expo → Account → Access Tokens; set ✅ 2026-12-17 — first workflow build `32a8589c`, run log in [DEPLOYMENT.md](DEPLOYMENT.md#mobile-builds-eas--manual-release-pipeline)).

Workflow-level constants in `.github/workflows/deploy-production.yml` (not secret): `SUPABASE_REF`, `VERCEL_ORG`, `VERCEL_PROJECT`, `PRODUCTION_URL`. The EAS workflow (`.github/workflows/eas-release.yml`) takes platform + profile as dispatch inputs and holds no constants.

## Gotchas

- `supabase functions serve` runs inside the edge-runtime container — reach host processes via `host.docker.internal`, never `127.0.0.1` (AD-23).
- Adding a variable: register it here first, then set it where the table says — and update `.env.example` if client-facing.
