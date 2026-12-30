# Product Re-Audit — State, Competitors, and What's Next

| | |
|---|---|
| **Status** | ✅ Complete (2026-12-30) |
| **Basis** | Live production verification (2026-12-30), competitor pages fetched live 2026-12-30, delta vs [PRE_LAUNCH_AUDIT.md](PRE_LAUNCH_AUDIT.md) (2026-12-16) and [RE_LAUNCH_READINESS.md](RE_LAUNCH_READINESS.md) (2026-12-18) |
| **Scope** | Whole product: web (live), mobile (code + distribution), backend (verified against production today), commercial state, competitive position, next-feature ranking |

## 1. Executive summary

Since the 2026-12-18 re-audit, **every code-side launch blocker has shipped and deployed** (run [52725769132](https://github.com/shifaurrehman/ClassPulse/actions/runs/52725769132), 2026-12-30): the public surface renders signed-out for the first time, all six audit-found claim bugs and product bugs are fixed, mobile CSV import closed the worst onboarding wall, and the production verify suites are green (ip5 39/39, ip6 19/19). What remains before the first sellable pilot is **operator data, not code**: invitation email delivery (#41), collection bank details (#71), the WhatsApp support number (#49), a fresh pilot APK (#74), and the Play Console clock (#48). The competitive picture **materially improved without our doing anything**: DeskOS tripled its per-student price — PKR 10 is now the cheapest paid per-student rate in the market by 2×, inverting the first audit's "price no longer differentiates" concern. The next code milestone is the **fees module build** (spec'd, partner kit ready), which is also the next table-stakes gap.

## 2. Verification performed (2026-12-30, production, read-only)

| Check | Result |
|---|---|
| Public routes signed-out (`/`, `/pricing`, `/install`, `/privacy`, `/terms`, `/demo` + all `/demo/*` subroutes) | **200** — previously 307 → `/login` (the #70 drift) |
| `/.well-known/assetlinks.json` / `apple-app-site-association` | Direct **404** as designed (App Links verification off until fingerprints are set — #79) |
| Deploy run 52725769132 | deploy + verify green; migrations no-op (frontend-only window); edge function redeployed; smoke OK |
| Security/integration suites vs production | ip5 **39/39**, ip6 **19/19** (from the run log) |
| Web E2E / unit suites (local) | 27/27 journeys incl. the reset journey (#80) and import idempotency (#73); web unit 67/67; mobile 57/57; shared 86/86 — all green in this window's PRs |
| Free-tier project pause | Occurred (first dispatch 52721709703 failed); restored by operator; **recurs on ~7 idle days** — recorded in RELEASE_CHECKLIST |

## 3. Delta since the 2026-12-18 re-audit — every finding, closed or parked

| Re-audit finding (§7 / Tier A–C) | Status now |
|---|---|
| Deploy drift — PRs #60–#69 undeployed, public pages 307 | **Closed** — #70: deployed 2026-12-30 with #60–#90; routes verified; run recorded; drift guardrail in RELEASE_CHECKLIST |
| Legal claims (email routing, backups, notice channel) | **Closed** — #72: corrected + checklist-gated (production redirect allow-list recorded; backup entitlement = the Supabase Pro decision) |
| School switcher showed co-members' roles | **Closed** — #77 (plus two latent import bugs found and fixed during #73's shared extraction) |
| Password-reset links fell back to site root | **Closed** — #80: local allow-list fixed, full journey e2e'd; production allow-list = checklist gate |
| Mobile invitation acceptance opened only the web app | **Code closed** — #79: app.json deep links + env-driven `.well-known` + proxy fix; **live activation waits on** the EAS build + fingerprints (checklist gate) |
| Mobile CSV import missing (platform gap) | **Closed** — #73: full import flow on mobile via shared `buildImportPlan` |
| "How to pay" dead end | **Code closed** — #49/#71 groundwork: bank-details card renders from env, WhatsApp receipt path, one payment phrase everywhere; **activation waits on** bank env vars |
| Support channel absent | **Code closed** — #49: Support sections (web+mobile) + landing contact; honest email-only fallback until the number exists; **activation waits on** WhatsApp Business env |
| Invalid Date on My Schools | **Closed** — #78 |
| Copy drift (landing literals, payment wording) | **Closed** — #75 |
| Pilot APK config unverified (#74) | **Open (operator)** — folded into the next consolidated EAS build |
| Sending domain / `INVITATION_FROM_EMAIL` (#41) | **Open (operator, deliberately sequenced last by the owner, 2026-12-30)** — the single remaining blocker to real teacher onboarding |
| Urdu (PA-05) | **Assessed** — #57: ~700–900 strings, RTL migration is the real cost; go/no-go waits on pilot answers |
| Fees (P1-6) | **Spec'd** — F21 + AD-28 + partner kit; build waits on the design partner |

## 4. Business-readiness re-score (vs PRE_LAUNCH_AUDIT §4 grades)

| Axis | Was | Now | Why |
|---|---|---|---|
| Pricing & packaging | B | **A−** | The model is unchanged (and unlaunched — no repricing before a paying customer, per the original recommendation). The stale positioning concern **inverted**: DeskOS now lists Basic 20 / Standard 30 / Premium 50 per student (fetched live 2026-12-30) — PKR 10 is now 2–5× cheaper than the closest per-student competitor, cheapest paid option in the market at every size. PRICING_STRATEGY's positioning paragraph updated accordingly (this PR). Volume-taper decision stays parked for the 5–10-school review, now as upside room rather than defensive need. |
| Time-to-value | B+ | **A−** | Two of the four breakers closed: bulk import works on **both** platforms (#73); the invoice "How to pay" surface exists. Remaining: invitation email delivery (#41, operator, sequenced last by owner) and teacher install friction (Expo Go + QR — the store listing path, #48/#52). English-only remains a maybe-factor, assessed not blocking (#57). |
| Payment collection | C+ | **B−** | The audit's minimum credible v1 (in-app payment instructions + WhatsApp proof path + 24h operator SLA) is **code-complete**; the card shows honest fallback copy until #71's env vars are set. Manual remains market-normal (PakSchooling: bank transfer or cash, re-verified today). |
| Support & feedback | C | **B−** | In-app Support surfaces ship on both platforms with the response target gated on channel existence (#49); landing contact live. Activation is one env var + a monitored number. |
| Public claims | (§7.5 findings) | **A−** | All three 2026-12-18 mismatches corrected; the claims-vs-system discipline (checklist gates for anything not yet verifiable) is now structural. The landing's "PKR 10 / 30-day" literals derive from shared constants (#75). |
| Product surface | — | **B+** | Full platform parity (AD-25) + CSV import + deep links + reset recovery verified end-to-end. Holding it back from A: no store-listed app yet, pilot APK stale (2026-12-17 build predates #73/#79/#49 mobile work — Expo Go against production is the current teacher path), and the fees gap below. |

## 5. Competitive recheck (pages fetched live 2026-12-30)

| Product | Pricing today | Δ vs 2026-12-16 baseline | Notable |
|---|---|---|---|
| [DeskOS](https://deskosapp.com/pricing) | **Basic 20 / Standard 30 / Premium 50** PKR/student/mo; no volume bands; implementation quoted separately | **Material change** — Standard tripled 10→30, 700+ discount gone, new Basic/Premium tiers | Fee challans (batch print, sibling slips, payment-proof upload), barcode attendance, exams/result cards, parent+student apps, SMS add-on. No Urdu advertised. |
| [PakSchooling](https://www.pakschooling.com/pricing) | Micro 1,500 (75) → Institutional 15,000 (1,000); annual = 4 months free; bank transfer or cash | **Unchanged** | Fees from the smallest tier; one-click WhatsApp to parents from the school's own number; Urdu site + AI in Urdu/English/Roman Urdu; team-assisted CSV import. |
| [KiddieCove](https://kiddiecove.io/pricing) | Growth 4,999 (≤300) · Academy 6,999 (300–600) | **Unchanged** | Parent app all tiers; JazzCash/Easypaisa advertised; 24/7 Urdu & English support. Page carries internal inconsistencies (RAAST listed both included and not; admin-count mismatch) — noted, not relied on. |

**Position read:** ClassPulse at PKR 10/student is now the **cheapest paid per-student product in the market at every school size** — e.g. at 300 students: ClassPulse 3,000 vs DeskOS Basic 6,000 / Standard 9,000, PakSchooling Growth 6,000, KiddieCove 4,999. The original wedge (15-minute setup, no training, no IT) now sits on top of a real price advantage rather than replacing a missing one. The audit's pricing-risk note (losing to DeskOS at 800+) is void.

## 6. Table stakes — where we actually stand

| Stake | Status |
|---|---|
| Attendance (core) | **At parity or better** — dual-platform submission, corrections audit trail, teacher attendance, reports with drill-downs and scoped exports; demo school public |
| Bulk import | **Parity achieved** (#73) — web + mobile, idempotent, partial-failure handling |
| School-side fees | **The remaining gap** — every competitor has it; spec'd (F21/AD-28), partner kit ready; build is the next code milestone |
| Parent reach (WhatsApp) | Interim artifact live (per-student PDF/CSV shared from the school's own WhatsApp); platform BSP alerts stay deferred until fees volume justifies (register rule holds) |
| Exams/result cards, timetable | Deliberate deferral — unchanged reasoning (tuition-center wedge; seasonal); DeskOS/PakSchooling depth here is their enterprise weight, not our segment's daily pain |
| Urdu | Assessed (#57) — decision parked on pilot evidence, cost now known |
| Payment rails | Manual (market-normal); gateway deferred with dated trigger (pairs with fees) |

## 7. What to build next — ranked

**Operator chain (no code; owner sequencing: domain last):**
1. Bank details (#71) + WhatsApp number (#49) → env vars → web redeploy (instant activation of shipped surfaces)
2. Consolidated EAS build → #74 verification + #79 activation (fingerprints → Vercel env) + mobile support/payment cards
3. Play Console + closed testing (#48 — the 14-day clock)
4. Supabase Pro decision (pause protection + backups → closes #72's gate)
5. Sending domain (#41 — sequenced last by owner) → invitations deliver → **first pilot school live**

**Next code milestones (in order):**
1. **Fees Phase A** (migration `00012_fees.sql` + RLS + 3 RPCs + ip-suite extensions) — the biggest table-stakes gap, fully spec'd; starts the moment the design partner's structure is captured (#56 kit). Phase B (web) and C (mobile + share artifacts) follow per FEES.md.
2. **#55 scheduler + billing/low-attendance digests** — unblocked by #41 (email delivery); the retention surface once schools are live.
3. **Parent reach, phase 2** — per-invoice share artifacts ride the fees build; BSP/WhatsApp alerts reopen per the register trigger.
4. **Play listing assets (#52)** — copy + screenshots once closed testing runs.

**Deliberately not next** (register discipline, unchanged): exams, timetable, portals, gateway, offline sync, iOS.

## 8. Reusable re-audit command

For future sessions, the prompt that produced this audit:

> Re-audit the entire ClassPulse product against `docs/09-future/PRE_LAUNCH_AUDIT.md` and `RE_LAUNCH_READINESS.md`: (1) verify live production state read-only (public routes, `.well-known`, deploy run log, suite counts); (2) re-check every prior finding's status — closed / operator-parked / open — citing the PR or issue; (3) re-fetch the three Pakistani competitor pricing pages live and diff against the recorded baseline; (4) re-score the business-readiness axes with the delta; (5) rank what to build next against the table-stakes and deferred registers; (6) land it as a dated audit doc in `docs/09-future/` and fix any strategy doc the new facts made stale.
