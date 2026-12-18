# Re-Launch Readiness Audit — delta + fresh end-to-end verification

| | |
|---|---|
| **Status** | ✅ Written 2026-12-18 (verification run 2026-12-17/18 on `main` @ c29c8f0; live-site checks read-only) |
| **Audience** | Product owner, operator |
| **Depends on** | [PRE_LAUNCH_AUDIT.md](PRE_LAUNCH_AUDIT.md) (PR #40, 2026-12-16), [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md), [TEST_STRATEGY.md](../07-testing/TEST_STRATEGY.md), [DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md), [ENVIRONMENT_VARIABLES.md](../08-delivery/ENVIRONMENT_VARIABLES.md), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md), master tracker #59 |
| **Feeds** | Go/no-go for charging the first real school; issue filings; tracker #59 update |

Method note: unlike the first audit (traced, not timed), this one **ran the product**. All functional verification ran against the **local Supabase stack** (TD-10 discipline; production touched read-only via GETs). Every claim below cites the command run or file read this session. The timed journey was driven by an agent through a real browser (Playwright) and a real Android emulator (Expo Go + Maestro) — timing therefore measures the *mechanical* flow, not a human's typing speed; friction items are listed separately.

---

## 1. Executive summary

**Verdict: the product core is ready; the go-to-market shell is not deployed, and two operator actions gate the first invoice.** Since PR #40, ten PRs (#60–#69) shipped the entire business shell — landing, pricing, install, legal, demo, CSV import, payment instructions. The full first-school journey now runs **end-to-end in 17 seconds agent-driven** (warm stack; §5) with zero product defects found on web or mobile, and every automated suite is green (§4). But: **production is still running the 2026-12-15 build** — none of #60–#69 is deployed, and the live site redirects every public page to `/login` (§7.1). Email delivery (#41), the Play Console clock (#48), the support channel (#49), and the payment bank details remain operator actions, and the invoice "How to pay" block currently dead-ends (§7.3).

**The 5 do-first actions** (details §8):

1. **Dispatch the production deploy pipeline** — the public site does not exist until #60–#69 deploy (minutes; the reason it hasn't happened is process, not code).
2. **Buy + verify the sending domain, set `INVITATION_FROM_EMAIL`** (#41) — confirmed still unset; the core invite loop cannot reach a real teacher's inbox.
3. **Open the Play Console account and start the 12-tester × 14-day closed test** (#48) — the longest lead-time item; starts only when started.
4. **Open the collection bank account and set the six `PAYMENT_BANK_*` env vars** — the pending invoice currently tells the school nothing actionable (§7.3).
5. **Stand up the WhatsApp support channel** (#49) — the billing UI already promises "WhatsApp the transfer receipt… recorded within 24 hours"; today there is no number to WhatsApp.

---

## 2. Delta since the first audit (blockers B1–B7 → now)

| First-audit blocker | Status now | Evidence |
|---|---|---|
| B1 sending domain / `INVITATION_FROM_EMAIL` | ⚠️ **still open** (#41) | `ENVIRONMENT_VARIABLES.md:42` ⚠️ row; Mailpit shows `From: onboarding@resend.dev` on the trial invite (2026-12-17) |
| B2 public landing + pricing | ✅ shipped (#42/#43, PRs #60/#61) — **but not deployed** (§7.1) | `web/src/app/page.tsx`, `pricing/`; E2E landing/pricing specs green |
| B3 legal docs | ✅ shipped (#45/#46, PR #62) — **not deployed**; 3 copy defects found (§7.5) | `privacy/`, `terms/`, `DPA_TEMPLATE.md`; legal.spec 5/5 |
| B4 `EXPO_TOKEN` + preview APK | ✅ **resolved** (#47) — token set 2026-12-17, EAS workflow validated, preview build `32a8589c` | `DEPLOYMENT.md:105-107` (run #50013976913 green); expo.dev build page reachable signed-out with Install (rendered anonymously 2026-12-17) |
| B5 Play Console + closed testing | ❌ not started (#48) | no account/build artifacts anywhere in repo/issues |
| B6 support channel | ❌ not started (#49) — and billing copy already promises it (§7.4) | no support surface in web/mobile settings; no public contact link |
| B7 demo school | ✅ shipped (#51, PR #66) — **not deployed**; snapshot fresh | `web/src/demo/snapshot.json` exported_at 2026-12-17T10:30Z; demo.spec 3/3 |

Also shipped since #40: CSV import (#54, PR #65), invoice payment instructions (#53, PR #67), fees spec F21 (#56, PR #68 — spec only, no code: migrations stop at `00011_billing.sql`), mobile chrome-stability fix (#30, PR #69), DeskOS pricing-narrative fix (#50, PR #63).

---

## 3. Verification performed (all local stack, 2026-12-17/18)

| Suite / check | Result |
|---|---|
| `npm run test:db` (ip1, ip2_rpc, ip2_edge, ip5, ip6, ip7) | **ALL GREEN** — 45 + 14 + 39 + 19 + 24 checks incl. full billing ladder (trial → grace → blocked → payment → unblock → lazy rollover) |
| Web E2E `npx playwright test` | **24/24** (journeys ×8, import, landing/pricing/install/legal/demo) |
| Timed first-school journey (agent-driven, warm stack) | **17.2 s end-to-end, zero defects** (§5) |
| Mobile teacher daily loop (Android emulator, Expo Go) | ✅ login → roster → status change → submit → read-only state (§6.1) |
| Mobile-only school creation (emulator) | ✅ signup → school (tz autodetect `Asia/Karachi`) → class → students (§6.2) |
| Billing operator path | ✅ `pending.sh` reference column (`CP-XXXXXXXX-XXXXXXXX`) matches invoice card; `record-payment.sh` flips pending → paid (bank_transfer, `paid_at` set) — verified live |
| Demo snapshot freshness | ✅ exported 2026-12-17T10:30Z (same day as last seed change) |
| Production read-only smoke | ⚠️ all public routes 307 → `/login?next=…` (§7.1); `/login`, `/invite` render 200 |
| Migrations | ✅ repo = cloud-known set `00001`–`00011` (no migration merged since the 2026-12-15 deploy applied them → no drift possible) |

---

## 4. What is verified working (the launch-grade core)

- **The attendance loop, both platforms.** Web: teacher submission + principal correction with audit cell (`12/18/2026 · "Parent called — arrived late"`) seen live. Mobile: submission + read-only confirmation with per-student pills (emulator screenshots on file). Atomicity/RLS: ip2/ip5 suites.
- **Full first-school journey** (§5): signup → school → classes → CSV import → invite → email → teacher accept → assign → submit → dashboard → correction → per-student PDF → plan selection → invoice. Every step through real flows, nothing bypassed.
- **Billing ladder + operator collection.** ip7 24/24; `record-payment.sh` live-verified; mobile renders trial/past-due/blocked pills (demo school seeded in blocked state shows "Blocked · Submissions paused" on the mobile dashboard).
- **Parent artifact.** Per-student PDF export downloaded live: 7,748 B, valid `%PDF-`; mobile scoped-CSV share covered by `report-student.test.tsx` + share-csv lib.
- **Public-page truth.** Pricing math all derived from `packages/shared/src/billing.ts` and arithmetically correct (75×10=750 … 250×10×10=25,000); legal pages disclose the block ladder accurately; demo renders from the committed snapshot with honest read-only banners.
- **Mobile chrome stability (#30).** Fix merged (PR #69) with height-reservation test; my emulator session drove many tab/screen transitions with no jitter observed. Recommend closing #30 (comment on file).

---

## 5. The timed first-school journey (web, launch gate)

Agent-driven via Playwright on `http://localhost:3000` (warm dev server; local Mailpit for email). Fresh users/school each run; final clean run 2026-12-18:

| Step | Δ | Cumulative |
|---|---|---|
| Principal signup → /schools | 1.9 s | 1.9 s |
| Create school (tz autodetect `Asia/Karachi`) → dashboard | 1.1 s | 3.1 s |
| Two classes created | 1.3 s | 4.4 s |
| 8 students imported via CSV | 1.1 s | 5.5 s |
| Teacher invitation sent | 0.6 s | 6.1 s |
| Invitation email received (Mailpit) + link extracted | 2.0 s | 8.1 s |
| Teacher accepts (account created + membership) | 1.6 s | 9.7 s |
| Principal assigns teacher to class | 1.7 s | 11.4 s |
| Teacher submits attendance (1 absent) | 1.2 s | 12.6 s |
| Principal dashboard KPIs live | 1.5 s | 14.2 s |
| Principal correction saved (audited) | 1.0 s | 15.1 s |
| Per-student PDF exported (parent artifact) | 1.1 s | 16.3 s |
| Plan selected (Starter 75 → PKR 750 pending invoice) | 0.8 s | 17.1 s |
| Invoice "How to pay" block seen | 0.1 s | **17.2 s** |

**Reading.** The 15-minute TTV promise is comfortably safe for the *mechanical* flow even at 50–100× human pacing; the honest first-day frictions are: (a) invitation email depends on #41 for real delivery; (b) a 150-student school needs the CSV import (present on web) — manual entry would take ~1 h; (c) the day-1 dashboard's Teachers-Present KPI is blank until a VP/principal submits *teacher* attendance (discoverability nit); (d) the plan-selection invoice dead-ends on payment instructions (§7.3).

**Mobile-only trial (emulator):** signup → "Account created ✓" → sign-in → **Create a School works entirely on mobile** (timezone auto-detected), class created, students added one-by-one (~20–30 s/student human pace; the second saved *unenrolled* because the class select is optional — minor). Mobile plan sheet (presets + cycle + confirm) verified. **Mobile-only school is viable for small rosters; bulk onboarding is a web-only capability today** (registered cut per #54 — but see §8 B-1 for the platform-independence recommendation). Teacher invite *acceptance* happens in a browser (the emailed link opens the web `/invite`), which works on phone browsers — no deep link into the app exists.

---

## 6. Platform independence & role completeness

**Registered cuts (acceptable, documented):** mobile PDF export (AD-25), mobile theme toggle (AD-25 — follows system; confirmed in settings), web-only CSV import UI (#54 — shared `import.ts` is platform-neutral), teacher-attendance corrections (AD-19).

**Verified parity this session:** auth/4 modes, school create/switch, classes, students CRUD, attendance submit, dashboards, reports 3-tab + drill-downs + CSV share, settings (account/school/billing), billing states + How-to-pay, invitations (send on both; accept via web link). Mobile nav gating is content-level (tabs render for all roles; Reports/management hidden for teachers) vs web's nav-item splicing — both verified by tests + this session.

**True gaps found:** none beyond the CSV-import asymmetry above. **No surface advertises fees/exams/portals/messaging as available** — keyword sweep clean; fees is spec-only (F21) with no code and no overpromising copy.

**Role completeness:** principal/VP/teacher all exercised (trial principal; seeded teacher taylor on mobile; VP read-only variants covered by component tests + ip6 for teacher attendance). Students/parents remain login-less by design (D03/D04); the parent artifact (PDF/CSV over WhatsApp) verified live.

---

## 7. Production + commercial state (read-only)

### 7.1 Deploy drift — the big one
Last production deploy: **2026-12-15T14:44Z** (run for AD-26). All ten merges of 2026-12-17 (#60–#69) are **undeployed**. Live verification 2026-12-17: `/`, `/pricing`, `/install`, `/privacy`, `/terms`, `/demo*` all `307 → /login?next=…`; only `/login` and `/invite` render — i.e. **the public web presence does not exist in production**. Root cause: deploys are manual `workflow_dispatch` (by design) and none was dispatched for the release train. Not a code bug; a release-process miss. **Action: dispatch `deploy-production.yml`, then record the run in `DEPLOYMENT.md`** (per user decision this audit reports only).

### 7.2 Environment/secrets inventory (vs `ENVIRONMENT_VARIABLES.md`)
- `INVITATION_FROM_EMAIL` — ⚠️ unset (#41): invites deliver only to the Resend owner's inbox.
- `NEXT_PUBLIC_PAYMENT_BANK_NAME/_ACCOUNT_TITLE/_ACCOUNT_NUMBER` + `EXPO_PUBLIC_*` trio — unset: invoice card renders the fallback (§7.3).
- `EXPO_TOKEN` — ✅ set 2026-12-17 (EAS workflow validated).

### 7.3 The "How to pay" dead end
Live-trial confirmation: with the bank vars unset, the pending invoice shows only *"Your ClassPulse contact will share bank details during onboarding."* — no bank, no account number, no reference to copy is wrong (reference exists), no contact link, no WhatsApp number. Combined with §7.4, a paying school has **no in-app path to know where to send money**. Unblock: operator opens/chooses the account → set six env vars → next deploy.

### 7.4 Support channel
#49 untouched: no WhatsApp number, no in-app get-help, no public contact link (footer links product routes only; sole published contact is a personal Gmail on the legal pages). Meanwhile the billing UI on **both platforms** already prints *"WhatsApp the transfer receipt to your ClassPulse contact — payments are recorded within 24 hours"* (`billing-section.tsx:215-218`, mobile `settings.tsx:420-423`) — an unbacked operator promise shown to every paying school.

### 7.5 Public-claims audit (repo state — becomes live on deploy)
- **MISMATCH:** privacy policy says transactional email (invitations **and password resets**) is "delivered by Resend" — resets actually go through Supabase Auth's own mailer (`privacy-page.tsx:27`; only the invitation edge function uses Resend).
- **UNEVIDENCED:** privacy claims "The hosting platform maintains scheduled backups of the production database" — `MIGRATION_STRATEGY.md:52` still lists "enable Supabase PITR before launch" as planned. Enable PITR or soften the sentence.
- **OVERPROMISE:** terms say pricing/terms changes "are announced in the app before they take effect" — no announcement mechanism exists (`terms-page.tsx:67`).
- **Copy inconsistency:** pricing fine print "invoices are paid by bank transfer" vs terms "bank transfer or cash" vs DB `bank_transfer|cash|other`.
- **STALE-RISK:** landing hardcodes "PKR 10 / 30-day" literals while its comment claims derivation from shared constants (pricing page does derive properly). `/install`'s `APK_URL`+`APK_UPDATED` are a manually-paired constant (current as of 2026-12-17).
- Clean: fees/exams/portals/messaging overpromise sweep; demo disclosure; pricing arithmetic; legal block-ladder disclosure; residency statement vs DPA.

### 7.6 Mobile distribution
Preview build `32a8589c` (2026-12-17) page is publicly reachable signed-out with an Install control (rendered anonymously this session). **Unverified:** which `EXPO_PUBLIC_SUPABASE_URL` the APK embeds — `eas.json` profiles carry no env blocks and no local `EXPO_TOKEN` was available to inspect build env; if the EAS project env is unset the APK cannot sign in. First-week verify: `eas build:view` / install the APK and attempt login (§8 B-6). Play Store: #48 not started — the 14-day clock is the critical path for #52.

---

## 8. Ranked actions

### Tier A — launch blockers (nothing may be sold until done)

| # | What | Why it blocks | Effort / fastest unblock |
|---|---|---|---|
| A-1 | **Dispatch production deploy** (#60–#69) | No public site, no install page, no legal pages, no demo exist in production | Operator: one `workflow_dispatch` + verify (minutes); then record in `DEPLOYMENT.md` |
| A-2 | **#41 sending domain → `INVITATION_FROM_EMAIL`** | Real teachers can't receive invites; the core loop fails for any real school | Operator: buy domain (~PKR 2–3k/yr), verify in Resend, set secret, redeploy edge fn |
| A-3 | **#48 Play Console + start closed test** | Longest lead time (12 testers × 14 continuous days) before the store listing (#52) can exist | Operator: $25 account + ID verification; upload the existing AAB; enroll pilot teachers |
| A-4 | **Payment bank env vars** (new issue) | The pending invoice's "How to pay" is a dead end — a school cannot know where to pay | Operator: decide account; then 6 env vars + redeploy (trivial) |
| A-5 | **#49 WhatsApp Business + in-app get-help** | No support channel exists, yet billing copy already promises WhatsApp receipt flow + 24 h recording SLA | Operator: number + hours; agent-buildable: Settings → Support section (web+mobile) |

### Tier B — first-week actions (important, not gating the first sale)

1. **Mobile bulk import or explicit guidance** — mobile-only onboarding works but is per-student (~1 h for 150); either ship a mobile import UI on the shared `packages/shared/src/import.ts` or document "bulk setup happens once on web".
2. **Privacy-policy fixes** — Resend/reset misattribution; backups sentence (or enable PITR); terms announcement promise.
3. **Close #30** with emulator evidence + height-reservation test (fix verified this session).
4. **Verify the preview APK's embedded Supabase env** (§7.6) — `eas build:view` or install-and-login.
5. **Deploy-process guardrail** — checklist line in `RELEASE_CHECKLIST.md` ("dispatch deploy after merge batch") or scheduled reminder; the 10-PR drift must not recur.
6. **Demo snapshot cadence** — re-run `seed_demo.sh` + `export_demo_snapshot.sh` with each release train (fresh today).
7. **Copy alignments** — landing literals → shared constants; pricing/terms payment-method wording.
8. **#56 fees design-partner recruitment** (spec is ready; the 90-day build needs a partner school) and **#30 tablet dogfood** continuation.
9. TD-05 (mobile token migration) / TD-06 (muted-contrast decision) — carry per debt register.

### Tier C — post-launch (unchanged)
#55 scheduler + email digests (needs A-2's domain), #52 public Play listing (after A-3's clock), #57 Urdu assessment, payment gateway / WhatsApp API / push / exams / timetable / portals per the P2 and D registers.

---

## Appendix — research log

Run 2026-12-17/18 on `main` @ c29c8f0: `supabase db reset` + `npm run test:db` (all suites); `npx playwright test` 24/24; bespoke journey spec (deleted after the run — never committed) driving the exact §5 steps with per-step timestamps; Android emulator (Medium_Phone AVD, Expo Go, Maestro point-taps + adb screencaps, ~15 screenshots on file in `/tmp/mob-*.png`); `scripts/billing/pending.sh` + `record-payment.sh` live; production probes: `curl -sL` page walk, `gh run list` for deploy/EAS histories; expo.dev build page rendered signed-out in headless Chromium. Env-state checks read `ENVIRONMENT_VARIABLES.md`, `mobile/.env` (local IP corrected to the current LAN address for the trial — local-only file). Not verifiable this session: cloud migration diff via direct DB connection (no prod credentials locally — the deploy pipeline's verify stage remains the sanctioned check; last green verify 2026-12-15 with no migrations merged since), and the APK's embedded env (no local EAS token).
