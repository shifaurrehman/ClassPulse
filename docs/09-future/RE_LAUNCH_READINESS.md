# Re-Launch Readiness Audit — delta + fresh end-to-end verification

| | |
|---|---|
| **Status** | ✅ Written 2026-12-18 (verification run 2026-12-17/18 on `main` @ c29c8f0; live-site checks read-only) |
| **Audience** | Product owner, operator |
| **Depends on** | [PRE_LAUNCH_AUDIT.md](PRE_LAUNCH_AUDIT.md) (PR #40, 2026-12-16), [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md), [TEST_STRATEGY.md](../07-testing/TEST_STRATEGY.md), [DEPLOYMENT.md](../08-delivery/DEPLOYMENT.md), [ENVIRONMENT_VARIABLES.md](../08-delivery/ENVIRONMENT_VARIABLES.md), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md), master tracker #59 |
| **Feeds** | Go/no-go for charging the first real school; issue filings; tracker #59 update |

Method note: functional checks used the **local Supabase stack** (TD-10 discipline; production touched read-only via GETs). This report distinguishes the original audit's clean-reset/timed trial from the independent follow-up's partial real-flow checks. The original 17.2-second journey and mobile emulator flow are historical evidence, not reproduced end-to-end in the follow-up; timing measures the mechanical flow, not a human's typing speed.

---

## 1. Executive summary

**Verdict: NO-GO for charging a real school today.** Production redirects public routes to login; production invitations cannot reach arbitrary teachers; the invoice lacks bank details; and this follow-up found unregistered gaps: the school switcher displays co-members as the current user's role (#77), invitation email links land in the web app instead of the native app (#79), bulk CSV import has no mobile implementation (#73), and the local password-reset email does not reach the password-update form (#80). The pilot APK's production Supabase configuration is also unverified (#74). Legal claims must be corrected before deployment (#72).

The original audit reported a 17.2-second end-to-end trial and green clean-reset DB suites. This independent follow-up did **not** reproduce that full journey: the local web trial reached teacher assignment only, the combined trial spec is absent from the repository, and the DB suites failed during auth/setup on the already-running stack. Expo Go rendered the mobile sign-in screen against the local stack, but the mobile journey was not completed. See §§3–6 for evidence limits; do not treat the 15-minute promise as independently re-verified.

**Start these in order, in parallel where possible** (details §8):

1. Correct the public legal claims (#72), then deploy #60–#69 (#70) after the owner authorizes dispatch; public routes are currently unavailable.
2. Buy/verify the sending domain and set `INVITATION_FROM_EMAIL` (#41); real teachers cannot receive invitations today.
3. Fix the role switcher (#77) and native invitation handoff (#79); both affect the core role workflow and strict mobile-only operation.
4. Build mobile CSV import (#73); web-only setup is not an allowed parity cut and harms the 15-minute TTV promise for larger rosters.
5. Fix password-reset redirects (#80), verify the pilot APK target (#74), configure payment details (#71), and either stand up the promised support channel or remove the WhatsApp/24-hour promise (#49).

The Play Console's 14-day clock (#48) is worth starting early, but is **not a hard first-sale gate** if the internal APK path is validated or the first school operates web-only. Production deployment remains owner-controlled; no production workflow was dispatched.

---

## 2. Delta since the first audit (blockers B1–B7 → now)

| First-audit blocker | Status now | Evidence |
|---|---|---|
| B1 sending domain / `INVITATION_FROM_EMAIL` | ⚠️ **still open** (#41) | `ENVIRONMENT_VARIABLES.md:42` ⚠️ row; Mailpit shows `From: onboarding@resend.dev` on the trial invite (2026-12-17) |
| B2 public landing + pricing | ✅ shipped (#42/#43, PRs #60/#61) — **but not deployed** (§7.1) | `web/src/app/page.tsx`, `pricing/`; E2E landing/pricing specs green |
| B3 legal docs | ✅ shipped (#45/#46, PR #62) — **not deployed**; 3 copy defects found (§7.5) | `privacy/`, `terms/`, `DPA_TEMPLATE.md`; legal.spec 5/5 |
| B4 `EXPO_TOKEN` + preview APK | ✅ **workflow validated** (#47); secret value not inspected; preview build `32a8589c` | `DEPLOYMENT.md:105-107` (run #50013976913 green); expo.dev build page reachable signed-out with Install (rendered anonymously 2026-12-17) |
| B5 Play Console + closed testing | ❌ not started (#48) | no account/build artifacts anywhere in repo/issues |
| B6 support channel | ❌ not started (#49) — and billing copy already promises it (§7.4) | no support surface in web/mobile settings; no public contact link |
| B7 demo school | ✅ shipped (#51, PR #66) — **not deployed**; snapshot fresh | `web/src/demo/snapshot.json` exported_at 2026-12-17T10:30Z; demo.spec 3/3 |

Also shipped since #40: CSV import (#54, PR #65), invoice payment instructions (#53, PR #67), fees spec F21 (#56, PR #68 — spec only, no code: migrations stop at `00011_billing.sql`), mobile chrome-stability fix (#30, PR #69), DeskOS pricing-narrative fix (#50, PR #63).

---

## 3. Verification performed (local stack unless marked read-only, 2026-12-17/18)

| Suite / check | Result |
|---|---|
| Web E2E `npx playwright test` | **24/24 passed** in the earlier follow-up run. Coverage includes `journeys.spec.ts`, `import.spec.ts`, and public landing/pricing/install/legal/demo specs; it does not contain a single signup-to-invoice trial spec. |
| Unit/component tests | **174 passed** in the earlier follow-up run (shared 74, web 56, mobile 44). Mobile screen tests cover roster/teacher/report/settings/attendance components, not the complete native onboarding journey. |
| `npm run test:db` clean-reset run | The original audit reports all suites green after `supabase db reset`; this follow-up did not reset the shared local stack, so that result was not independently reproduced. |
| `npm run test:db` independent rerun | **Not green:** `ip2_rpc_tests` passed 45/45; `ip2_edge_tests` passed 3 and failed 11 with invalid-JWT/setup symptoms; `ip5_security_tests` passed 5 and failed 34 after signup IDs were blank; `ip6` stopped because signup returned no user ID; `ip7` passed 1 and failed 23 with empty fixture IDs. These are failed test runs, not evidence that the underlying SQL/RLS assertions found a successful bypass. The local stack was not reset to avoid destroying pre-existing local data. |
| First-school journey | The independent web run reached principal signup → school → class → CSV import → invitation in Mailpit → teacher acceptance → assignment. It did **not** reach attendance, reports/PDF, plan selection, or the invoice payment block. The reported 17.2-second full run is therefore not independently confirmed or reproducible from a committed trial spec. |
| Password reset | A real local web reset request returned “Reset link sent” and Mailpit received the email, but the link redirected to the site root instead of `/login?update=1`; the new-password form was not reached (#80). Mobile callback and production redirect allow-lists remain unverified. |
| Android / mobile | Pixel 9 Pro AVD + Expo Go loaded the local JavaScript bundle and displayed the sign-in screen. Attendance, mobile-only school creation, and the APK install/sign-in path were not completed in this follow-up. |
| Billing operator path | The original audit reports `pending.sh` and `record-payment.sh` verified. The independent DB billing suite failed during fixture setup; the full trial's plan/payment steps were not reached. |
| Demo snapshot freshness | Export timestamp 2026-12-17T10:30Z; the original audit reports it matches the last seed change. |
| Production read-only smoke | On `classpulse-web.vercel.app`, `/`, `/pricing`, `/install`, `/privacy`, `/terms`, and `/demo` return 307 to `/login`; `/login` and `/invite` return 200. No production dispatch or writes were made. |
| Migrations | The prior read-only comparison found repo/local/cloud migration versions `00001`–`00011` aligned. F21 remains spec-only; no fee migration/code is present. |

### 3.1 Independent follow-up limits

The failed DB rerun was performed against the existing local stack without a reset. Auth setup returned blank user IDs in several scripts, and the edge suite received `UNAUTHORIZED_INVALID_JWT_FORMAT`; downstream failures then used empty fixture IDs. This does not overturn the earlier fresh-reset run, but until a clean isolated local run passes again, that earlier result is historical evidence rather than a reproduced check. Do not reset the shared local database without the owner's approval.

The repository contains no `web/e2e/trial.spec.ts`; invoking that path finds no tests. The 24 passing web E2E tests are valuable route/component journeys but do not establish the reported 17.2-second signup-to-invoice timing. The current independent web journey stopped after teacher assignment.

---

## 4. What is verified working (with evidence boundaries)

- **Web attendance/report coverage:** `web/e2e/journeys.spec.ts` covers teacher submission, principal dashboard/attendance views, report drill-downs, and CSV export. The current independent real-flow run stopped before attendance submission or PDF export, so those end-to-end steps were not personally re-run here.
- **Web CSV import:** `web/e2e/import.spec.ts` verifies principal preview, commit, and idempotent rerun. The flow is web-only today.
- **Mobile component coverage:** mobile tests cover teacher attendance UI, teacher/student management screens, reports, and settings. This follow-up loaded the native sign-in screen but did not exercise the complete mobile workflow.
- **Local invitation behavior:** a real local principal invite reached Mailpit, the wrong account was rejected, and the invited account accepted and was assigned to a class. This was a partial real-flow test; production email remains blocked by #41.
- **Password-reset request:** the local UI sent the reset email and Mailpit received it, but the callback returned to the landing page instead of the password-update form (#80).
- **Public marketing copy:** local E2E specs cover landing, pricing, install, legal, and demo surfaces. Production is still gated by #70, and three legal claims require correction under #72.
- **Migration boundary:** the repository contains migrations only through `00011`; the F21 fees module is spec-only and no public page claims it is available.

---

## 5. The reported timed first-school journey (web; not reproduced end-to-end in this follow-up)

The original audit reports an agent-driven Playwright run on `http://localhost:3000` with local Mailpit and fresh accounts. The table preserves that run's reported timings; this follow-up did not reproduce the full journey, and the one-off trial spec was deleted rather than committed:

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

**Reading.** The earlier timing suggests the mechanical web path can be fast, but the 15-minute TTV promise is **not independently verified** until the full path can be rerun and timed. Real email still depends on #41; payment details and the invoice handoff depend on #71/#49. Larger rosters need bulk import to avoid one-by-one entry.

**Mobile-only status:** the original audit reports mobile school creation, class/student entry, and plan selection on an emulator. This follow-up only confirmed that Expo Go loads the login screen against local Supabase; it did not reproduce those steps. The emailed invite is a web URL and opens web `/invite`, not the native app (#79). Bulk CSV import is absent from mobile and is not one of AD-25's registered cuts (#73).

---

## 6. Platform independence & role completeness

AD-25 permits exactly two registered platform cuts: **mobile PDF export** and **mobile appearance/theme toggle** (mobile follows system theme). Web-only CSV import and web-only invite acceptance are **not** registered cuts. `W` = works, `C` = registered cut, `G` = true gap. Role-restricted cells marked `W (role)` mean the capability is correctly hidden/denied for that role, not missing.

| Capability | Principal web | Principal mobile | VP web | VP mobile | Teacher web | Teacher mobile |
|---|---|---|---|---|---|---|
| Sign up / login | W (R5) | W (login screen loaded; not submitted) | W (shared flow; VP-specific login not re-run) | W (shared flow; not re-run) | W (R5 acceptance) | W (shared flow; not re-run) |
| Password reset | G (#80; web callback fell back to root) | G (#80; app callback unverified) | G (#80; shared auth flow) | G (#80; app callback unverified) | G (#80; shared auth flow) | G (#80; app callback unverified) |
| Create school / timezone | W (R5) | W (original run; not re-run) | W (F02; authenticated creator becomes principal) | W (F02; not re-run) | W (F02; authenticated creator becomes principal) | W (F02; not re-run) |
| Switch school / resolve current role | G (#77) | G (#77; same unfiltered query) | G (#77) | G (#77) | G (#77) | G (#77) |
| Classes create/rename/archive | W (R5) | W (original run; not re-run) | W (read-only by role) | W (read-only by role) | W (assigned-class view only) | W (assigned-class view only) |
| Students add/edit/deactivate/enroll/transfer | W (R5/R2) | W (original run; not re-run) | W (read-only by role) | W (read-only by role) | W (roster only) | W (roster only; R3) |
| Bulk CSV import | W (R2) | G (#73) | W (role-restricted) | W (role-restricted) | W (role-restricted) | W (role-restricted) |
| Send invitations / assign teachers | W (R5) | W (R3 screen tests; full flow not re-run) | W (read-only by role) | W (read-only by role) | W (role-restricted) | W (role-restricted) |
| Accept teacher/VP invitation | W (R5; local email flow) | G (#79; email opens web `/invite`) | W (R5; invited account) | G (#79) | W (R5; invited account) | G (#79) |
| Submit student attendance | W (read-only by role) | W (read-only by role) | W (read-only by role) | W (read-only by role) | W (E1) | W (R3; component coverage, native flow not re-run) |
| Correct student attendance | W (original audit reports a live correction; not in E1) | W (source path; no committed screen test found; not re-run) | W (read-only by role) | W (read-only by role) | W (read-only by role) | W (read-only by role) |
| Submit teacher attendance | W (read-only by role) | W (read-only by role) | W (read-only by role) | W (read-only by role) | W (E1) | W (R3; native flow not re-run) |
| Dashboards / KPIs | W (E1) | W (R3; original run, not re-run) | W (E1) | W (R3; original run, not re-run) | W (E1; role-specific) | W (R3; role-specific, not re-run) |
| Reports: 3 tabs, drill-downs, CSV | W (E1) | W (R3; CSV share) | W (E1) | W (R3; CSV share) | W (role-restricted) | W (role-restricted) |
| Reports: PDF export | W (available; not re-run in this follow-up) | C (AD-25) | W (available; not re-run in this follow-up) | C (AD-25) | W (role-restricted) | W (role-restricted) |
| Settings: account / school / billing | W (R5/R6; role-gated writes) | W (R3; role-gated, not re-run) | W (R6; read-only school settings) | W (R3; read-only school settings) | W (R6; read-only school settings) | W (R3; read-only school settings) |
| Appearance setting | W (R6; persisted web toggle) | C (AD-25; follows system) | W (R6; persisted web toggle) | C (AD-25; follows system) | W (R6; persisted web toggle) | C (AD-25; follows system) |
| Plan selection / invoice states | W (principal writes; original audit/R6) | W (original run; not re-run) | W (read-only status; R6) | W (read-only status; R3) | W (read-only status; R6) | W (read-only status; R3) |
| Actionable payment instructions | G (#71; bank values unset) | G (#71; bank values unset) | W (not payer; invoice state readable) | W (not payer; invoice state readable) | W (not payer; invoice state readable) | W (not payer; invoice state readable) |
| Legal / demo / public pages | G (#70; local E2E works) | G (#70; production pages redirect) | G (#70; local E2E works) | G (#70; production pages redirect) | G (#70; local E2E works) | G (#70; production pages redirect) |

**Evidence key:** R1 = `web/e2e/journeys.spec.ts`; R2 = `web/e2e/import.spec.ts`; R3 = mobile screen/component tests (`students.test.tsx`, `teachers.test.tsx`, `teacher-attendance-panel.test.tsx`, `reports.test.tsx`, `settings.test.tsx`); R4 = the original clean-reset DB test run (independent rerun failed at fixture setup; §3.1); R5 = the partial local real-flow web trial through teacher assignment; R6 = web settings component tests (`account-section.test.tsx`, `appearance-section.test.tsx`, `billing-section.test.tsx`). E1 = the earlier 24/24 Playwright run. Cells explicitly marked “not re-run” or “no committed screen test” must not be interpreted as fresh end-to-end verification.

**Role completeness:** the product roles are Principal, Vice Principal, and Teacher. Students and parents have no logins by design (D03/D04); the parent-facing artifact is per-student PDF/CSV shared by the school. Mobile PDF is the only registered export cut. Fees are F21/spec-only, and no page advertises fees, exams, portals, or messaging as available.

---

## 7. Production + commercial state (read-only)

### 7.1 Deploy drift — the big one
Last production deploy: **2026-12-15T14:44Z** (run for AD-26). All ten merges of 2026-12-17 (#60–#69) are **undeployed**. Read-only GETs against `https://classpulse-web.vercel.app`: `/`, `/pricing`, `/install`, `/privacy`, `/terms`, and `/demo` return `307 → /login?next=…`; `/login` and `/invite` return 200. The public web presence therefore does not exist for logged-out prospects. Deploys are manual `workflow_dispatch`; none was dispatched for this release train. **Action: after correcting the legal claims in #72, the owner must authorize dispatch of `deploy-production.yml` and record the run in `DEPLOYMENT.md`. This audit did not dispatch it.**

### 7.2 Environment/secrets inventory (vs `ENVIRONMENT_VARIABLES.md`)
- `INVITATION_FROM_EMAIL` — ⚠️ unset per `ENVIRONMENT_VARIABLES.md` (#41): invites deliver only to the Resend owner's inbox.
- `NEXT_PUBLIC_PAYMENT_BANK_NAME/_ACCOUNT_TITLE/_ACCOUNT_NUMBER` + `EXPO_PUBLIC_*` trio — unset: invoice card renders the fallback (§7.3).
- `EXPO_TOKEN` — the EAS workflow was validated 2026-12-17 per `DEPLOYMENT.md`; this follow-up did not inspect the remote secret value.
- No local `EXPO_TOKEN` was available to inspect the EAS project environment; the APK's embedded Supabase target remains unverified (#74). Vercel/EAS secret values were not read directly.

### 7.3 The "How to pay" dead end
The original audit's local trial reports that, with bank vars unset, the pending invoice shows only *"Your ClassPulse contact will share bank details during onboarding."* The reference still exists, but there are no bank details or direct support contact in the card. The independent follow-up did not reach plan selection; the unset environment rows and fallback copy were verified from the repository. Unblock: operator chooses the collection account → set six env vars → redeploy.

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
Preview build `32a8589c` (2026-12-17) is the recorded artifact linked from the local `/install` page. **Unverified:** the APK's embedded `EXPO_PUBLIC_SUPABASE_URL` and anon key; `eas.json` profiles carry no env blocks and no local `EXPO_TOKEN` was available to inspect remote configuration. Verify with EAS metadata or static artifact inspection without creating production test data (#74). Production `/install` is currently behind #70. The Play Store 14-day clock (#48) is for eventual public listing, not a hard first-sale gate if this internal APK is validated or a school runs web-only.

---

## 8. Ranked actions

### Tier A — launch blockers (nothing may be sold until done)

| Rank | What | Why it blocks | Effort / fastest unblock |
|---|---|---|---|
| A-1 | Correct the public legal claims (#72) before deployment | Privacy/terms currently make inaccurate or unverified claims; deployment would expose them to schools | Agent-buildable copy edits; operator verifies backup entitlement or approves softened wording |
| A-2 | Deploy PRs #60–#69 (#70), after #72; dispatch only with owner approval | Prospects are redirected to login on every public route; no public landing, pricing, install, legal, or demo experience exists | Operator: manual workflow dispatch + route smoke; never dispatched by this audit |
| A-3 | Buy/verify sending domain; set `INVITATION_FROM_EMAIL` (#41) | Production invitations only reach the Resend account owner; schools cannot onboard real teachers through the expected flow | Operator: domain/DNS + Resend verification; set secret and redeploy edge function |
| A-4 | Fix current-user membership scoping (#77) | Principal and teacher both see duplicate school cards with the co-member's role, violating F04/F05 | Agent-buildable: filter `profile_id` in both apps; regression test same-school principal/teacher |
| A-5 | Make invitation links open native mobile acceptance (#79) | Email link opens web `/invite`; mobile-only teacher onboarding leaves the native app | Agent-buildable routing + Android/iOS link association and fallback; preserve token/email checks |
| A-6 | Implement mobile CSV import (#73) | Web-only import is not an AD-25 registered cut; large mobile-only rosters lose parity and TTV | Agent-buildable mobile file picker/preview using shared parser and real write paths |
| A-7 | Fix password-reset redirects (#80) | The real local reset email returns to the landing page, not the new-password form; production allow-list is unverified | Agent-buildable web/mobile callback updates plus correct local/Supabase redirect allow-lists; production verification stays read-only |
| A-8 | Verify the pilot APK's production Supabase target (#74) | Mobile-only installation/sign-in is not proven; actual misconfiguration is not confirmed | Operator EAS access or static artifact inspection; no production test writes |
| A-9 | Set bank details for web and mobile (#71) | The invoice currently shows only a fallback promise to share details later, not where to pay | Operator chooses collection account; set six env vars and redeploy |
| A-10 | Provide real support or remove the WhatsApp/24-hour promise (#49) | The billing UI promises a WhatsApp receipt workflow/SLA but publishes no usable support channel | Operator provisions a channel; agent can add help/contact UI or remove unsupported promise |

### Tier B — first-week actions (important, not gating the first sale)

1. **Start Play Console testing (#48) in parallel** — the 12-tester × 14-day clock is the path to public Play listing #52, but direct APK/web-only pilots can proceed once #74 is verified.
2. **Deploy-process guardrail** — add a release checklist item so a merged public-page batch cannot remain undeployed.
3. **Close #30 with tablet dogfood** — the code fix shipped, but this follow-up did not reproduce the reported emulator stability run.
4. **Demo snapshot cadence** — export after each release train; the currently committed snapshot is dated 2026-12-17.
5. **Copy alignment (#75)** — derive landing price literals from shared constants and reconcile payment-method wording.
6. **#56 fees design-partner recruitment** — F21 is spec-only and is not to be presented as shipped.
7. TD-05 mobile token migration and TD-06 muted-contrast decision per the debt register.
8. **#78 Invalid Date** — fix the membership-card date display; low-severity polish, not a charge gate.

### Tier C — post-launch / deliberately deferred

#55 scheduler and email digests (requires #41); #52 public Play listing after #48 eligibility; #57 Urdu assessment; payment gateway, WhatsApp API, push, exams, timetable, and parent/student portals remain deferred per F21 and the D-register. Students and parents continue to have no logins (D03/D04); the school shares per-student PDF/CSV artifacts.

---

## Appendix — research log

Original audit run 2026-12-17/18 on `main` @ c29c8f0: the author reports `supabase db reset` + all `npm run test:db` suites green, `npx playwright test` 24/24, a bespoke journey spec deleted after timing, Android emulator/Expo Go/Maestro, and billing operator scripts verified. Those results are retained as the original run's claims, not silently substituted for this independent follow-up.

Independent follow-up: web E2E 24/24 and unit suites 174/174 had passed in the prior verification; a later `npm run test:db` on the existing local stack failed as detailed in §3.1. A manual web run used real local UI flows through teacher assignment, then stopped. A Pixel 9 Pro AVD loaded Expo Go and the local JS bundle to the sign-in screen; no mobile workflow was completed. Production checks were GET-only against `classpulse-web.vercel.app`; no production workflow dispatch or writes occurred. The previously noted read-only migration comparison found `00001`–`00011` aligned; F21 remains without migration/code.
