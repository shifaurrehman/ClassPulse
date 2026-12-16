# Pre-Launch Audit — features + business readiness

| | |
|---|---|
| **Status** | ✅ Written 2026-12-16 (point-in-time; competitor data as-of 2026-12-16) |
| **Audience** | Product owner, operator |
| **Depends on** | [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md) (F01–F20, D01–D12), [PRICING_STRATEGY.md](../00-foundation/PRICING_STRATEGY.md), [PILOT_CHECKLIST.md](../08-delivery/PILOT_CHECKLIST.md), [RELEASE_CHECKLIST.md](../08-delivery/RELEASE_CHECKLIST.md), [POST_MVP_ROADMAP.md](POST_MVP_ROADMAP.md), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) |
| **Feeds** | Go/no-go for charging real schools; next roadmap revision |

Method note: every internal claim cites a repo path read for this audit; every competitor claim cites a URL with its as-of date. Time-to-value was assessed by **tracing** `web/e2e/journeys.spec.ts` and the documented pilot loop — not by a timed live run; where research was inconclusive the entry says so. Currency conversions INR→PKR ≈ 3.2 and USD→PKR ≈ 280 are indicative late-2026 approximations, not verified rates.

---

## 1. Executive summary

**Verdict: not yet — one focused commercial-hardening sprint (≈ 1–2 weeks, mostly non-code) separates ClassPulse from charging its first real school.** The product core is genuinely launch-grade: the attendance loop is atomic, RLS-verified (ip5 39/39 against production — `docs/08-delivery/DEPLOYMENT.md` run log), billing enforcement is live, and full platform parity shipped (AD-25). What is missing is the **business shell**: no public landing or pricing page (`web/src/app/page.tsx` redirects to `/login`), no legal documents anywhere in the repo, teacher-invitation email that only reaches the operator's own inbox (`docs/08-delivery/ENVIRONMENT_VARIABLES.md` ⚠️ rows), a mobile install path that depends on Expo Go with the release workflow's `EXPO_TOKEN` secret unset, and no support channel. Meanwhile the competitive floor moved: **DeskOS now lists a standard rate of PKR 10/student/month** (live page, 2026-12-16) — identical to ClassPulse's unit price — and eSkooly offers a free tier covering attendance, fees, exams and report cards. ClassPulse's defensible wedge is **time-to-value and support intimacy**, not price.

**The 5 highest-leverage next actions** (details in §5):

1. **Buy + verify a sending domain; set `INVITATION_FROM_EMAIL`** — until then the core product loop (invite a teacher) cannot run for any real school; this is the single hard blocker.
2. **Ship a public landing + pricing page + install-instructions page** — there is currently nothing to send a prospect; the design system, redesigned auth/schools screens and sample-school preview are raw material already on `main` (a navigable demo school follows as P1-5).
3. **Publish privacy policy + terms of service + a data-residency statement** — two pages of writing; without them, charging for SaaS holding student data is a B2B credibility gap (and Pakistani draft data-protection law makes explicitness cheap insurance).
4. **Set `EXPO_TOKEN`, release the preview APK via the merged EAS workflow, create the Play Console account and start closed testing immediately** — the 12-tester × 14-continuous-day requirement for new personal accounts is a clock that only starts when you start it; pilot teachers are the testers.
5. **Retire the "half the nearest competitor" pricing claim and decide the 800-student story** — DeskOS at PKR 10 standard (8 for 700+) with 10× the module list makes the current claim in `PRICING_STRATEGY.md` false as of 2026-12-16; keep PKR 10 for pilots, but fix the messaging and pre-decide a volume taper.

---

## 2. Verified feature inventory

### 2.1 Shipped & verified

| Feature | Evidence |
|---|---|
| F01 Authentication (signup/login/logout/reset) | `docs/05-features/AUTHENTICATION.md`; E2E teacher journey `web/e2e/journeys.spec.ts:97` |
| F02 School creation (school + year + principal + trial, one transaction) | `create_school` in `supabase/migrations/00009_rpcs.sql`; trial hook `00011_billing.sql`; `ip7_billing.sh` |
| F03–F05 Multi-school memberships, switcher, role resolution | `docs/05-features/SCHOOL_CREATION_AND_SWITCHING.md`; `unique (school_id, profile_id)` |
| F06 Class management (create/rename/archive, soft-only) | `docs/05-features/CLASS_MANAGEMENT.md`; `classes_insert/update_principal` policies |
| F07 Student management (create/edit/enroll/deactivate/transfer, history preserved) | `docs/05-features/STUDENT_MANAGEMENT.md` |
| F08 Teacher/VP invitation (hashed single-use tokens, 7-day expiry, edge-function email) | `docs/05-features/TEACHER_MANAGEMENT.md`; `supabase/functions/send-school-invitation/` |
| F09–F11 Assignments, teacher class list, rosters | `docs/05-features/TEACHER_ASSIGNMENTS.md`; `assign_teacher_to_class` |
| F12 Student attendance (atomic submit, AR-01…AR-10 enforced in DB) | `submit_attendance` in `00009_rpcs.sql`; `ip2_rpc_tests.sh` 45/45 |
| F13 Dashboards + `class_day_summary` read model (web KPIs, mobile gauge) | `docs/05-features/DASHBOARDS_AND_REPORTING.md` |
| F14 Attendance history (web range views; mobile 30/90/365 + drill-downs) | same |
| F15 Principal corrections (audited, no time window) | `correct_attendance`; audit columns per AD-07 |
| F16 Role-aware navigation on both platforms (parity AD-25) | route tables in `docs/00-foundation/GLOSSARY.md` §Routes; verified against `web/src/app/s/[schoolId]/**` and `mobile/app/s/[schoolId]/**` |
| F17 Teacher attendance (VP/principal, one session/school/day; no corrections — registered cut) | `submit_teacher_attendance` in `00010_teacher_attendance.sql`; `ip6` 19/19 |
| F18 Reports: 3 tabs + drill-downs + scoped CSV/PDF (web) & CSV share (mobile) | `docs/05-features/DASHBOARDS_AND_REPORTING.md` (AD-26); `packages/shared/src/reports.ts` |
| F19 Settings (account, appearance-web, school profile w/ timezone confirm) | `docs/05-features/` set; `web/src/app/s/[schoolId]/settings/page.tsx` |
| F20 Billing foundation (trial 30d → grace 10d → block submissions only; manual collection) | `00011_billing.sql` (gate raises at lines 404/527); `packages/shared/src/billing.ts` constants match `PRICING_STRATEGY.md` exactly |
| Security posture | ip5 39/39 vs production (`docs/08-delivery/DEPLOYMENT.md`); threat model `docs/06-security/THREAT_MODEL.md` |
| Registry parity | 10 canonical RPCs grep-confirmed in migrations; `docs/DOCUMENTATION_AUDIT.md` (2026-12-15) mechanically verified 15 tables / 10 RPCs / routes |

### 2.2 Half-shipped / degraded (works, with known constraints)

| Item | Constraint | Evidence |
|---|---|---|
| Invitation email | Delivers **only to the Resend account owner's inbox** — arbitrary teachers cannot be invited by email | `docs/08-delivery/ENVIRONMENT_VARIABLES.md:36` (⚠️ `INVITATION_FROM_EMAIL` not set); `PILOT_CHECKLIST.md` constraints table |
| Payment collection | Operator records payments by shell script after manual bank transfer/cash; no in-app payment instructions for the school | `scripts/billing/record-payment.sh`; `docs/08-delivery/DEPLOYMENT.md` §Billing operations |
| Billing reminders | In-app banners only; no scheduler exists (TD-09) | `docs/09-future/TECHNICAL_DEBT.md` TD-09 |
| Mobile distribution | Expo Go against production + one internal preview APK; release workflow can't run (`EXPO_TOKEN` unset); no store presence | `DEPLOYMENT.md` §Mobile builds; `ENVIRONMENT_VARIABLES.md:49` |
| Demo story | "Preview with sample school" toggle is client-only and **non-navigating**; seed demo school is a test-only path | `web/src/app/schools/page.tsx:16`; `scripts/seed_demo.sh` (TD-10) |
| Expected sessions in teacher reports | Proxy overcounts mid-range assignment starts | TD-04 |
| Reports drill-down URLs | Write-only after mount (browser Back doesn't re-seed view) | TD-03 |
| Student transfer | Two non-atomic client writes (retry recovers) | `docs/05-features/STUDENT_MANAGEMENT.md` |
| Teacher attendance corrections | None in v1 (registered cut) | AD-19 |
| Language | English-only UI | PA-05, `docs/00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md`; vs Urdu-supporting competitors (§3) |

### 2.3 Missing entirely (a school would reasonably expect)

School-side **fees & invoices** (D02), **exams/gradebook/result cards** (D05), **timetables** (D06), **homework**, **parent/student portals** (D03/D04), **any parent communication** — messaging/push/SMS/WhatsApp (D07/D08), **online payment gateway** (D01 remainder), **bulk CSV import** (D12), **transport**, **multi-campus** (D09), plus business-shell items absent from the product docs because they were never in scope: **public landing/pricing pages** (root redirects, `web/src/app/page.tsx:8-14`), **privacy policy / ToS / DPA** (no matches repo-wide), **app-store presence**, **support channel/SLA**, **scheduler** for digests, and **platform ops tooling** (D13 — invoice status is psql-only).

### 2.4 Launch-blockers list (cross-checked)

From `PILOT_CHECKLIST.md` "Known live constraints", `ENVIRONMENT_VARIABLES.md` ⚠️ rows, `DEPLOYMENT.md` secrets table, and this audit's code checks:

| # | Blocker | Status today | Unblocks |
|---|---|---|---|
| B1 | Sending domain → `INVITATION_FROM_EMAIL` | ⚠️ unset — email reaches owner inbox only | Core loop for real schools |
| B2 | Public landing + pricing page | ❌ none — `/` redirects to `/login` | Any outbound marketing/sales |
| B3 | Legal docs (privacy, ToS, residency statement) | ❌ none | Charging schools credibly |
| B4 | `EXPO_TOKEN` secret | ⚠️ unset — merged EAS release workflow cannot run | Reliable mobile distribution |
| B5 | Play Console account + closed testing | ❌ not started (12 testers × 14 continuous days — a lead-time clock) | Store listing (P1) |
| B6 | Support channel for pilots | ❌ none documented (dogfood loop is internal) | Operating paying pilots |
| B7 | Demo school a prospect can touch | ◐ sample preview non-navigating; seed is test-only | Cold outbound sales (warm-network charging survives on in-person walkthroughs — hence P1-5, not P0) |

`RELEASE_CHECKLIST.md` itself contains no unchecked one-time gates — it is a per-release process loop (branch → PR → CI → user merges → dispatch → verify → record) and is being followed; the genuine blockers above all sit in the runtime/ops layer, not the release train.

---

## 3. Competitive benchmark

### 3.1 Competitor profiles (all pricing pages fetched live 2026-12-16 unless noted)

**Pakistan market (primary):**

| Product | Segment | Pricing (as of 2026-12-16) | Table-stakes coverage | Perceived weaknesses |
|---|---|---|---|---|
| [DeskOS](https://deskosapp.com/pricing) | Schools, all sizes | **Standard PKR 10/student/mo**; discounted packages: <200 → 2,000 · <300 → 2,500 · <400 → 3,350 · <500 → 4,250 · <700 → 5,500 · 700+ → PKR 8/student; implementation quoted separately | Fees, attendance, exams & result cards, push alerts, teacher/parent/student apps, basic AI, SMS add-on, multi-branch add-on, data migration, 56 modules claimed | Implementation fee + sales-led onboarding; per-module breadth implies complexity; WhatsApp-only sales contact |
| [PakSchooling](https://www.pakschooling.com/pricing) | Schools, academies, madrasas | Micro 1,500 (≤75) · Starter 3,000 (≤150) · Growth 6,000 (≤300) · Advanced 9,000 (≤600) · Institutional 15,000 (≤1000) · Enterprise custom; **annual = 4 months free**; 30-day trial no card; **bank transfer or cash** | Attendance, fees, automatic result cards, one-click **WhatsApp to parents from the school's own number**, parent browser portal, CSV import (team-assisted), multi-branch from Starter, AI assistant, Urdu site, 2G/3G-light client | Capacity-band pricing punishes mid-band (100 students → Starter 3,000); no per-teacher apps emphasis; annual-only discount |
| [KiddieCove](https://kiddiecove.io/pricing) | Small schools, Montessori, daycares | Growth PKR 4,999 (≤300) · Academy 6,999 (300–600) · Enterprise custom; parent app included; 48-hour setup | Fee management, attendance analytics, **parent app (Android & iOS)**, bulk import, JazzCash/Easypaisa/bank integrations, multi-campus (Academy+), RAAST (upcoming), 24/7 **Urdu & English support** | Flat price is poor value under ~150 students; no exams/result cards advertised (early-education focus); child-tracking upsell tier |
| [eSkooly](https://www.eskooly.com) / [pricing](https://eskooly.com/pricing.php) | Small schools (Pakistan-origin, global) | **Free basic tier** (admissions, attendance, exams, fees, report cards — "no restrictions"); PRO self-hosted $67–$999 one-time; desktop ~$96/yr ([pro.eskooly.com](https://pro.eskooly.com)) | Wide free module list | Self-setup/self-host orientation; free tier support and polish are the typical complaints; competitors target it explicitly ([KiddieCove blog](https://kiddiecove.io/blogs/kiddiecove-vs-eskooly)) |
| [Edusuite](https://edusuite.pk/pricing-and-plans/) | Schools | Standard **30 / Pro 50 / Ent 70 / Ultimate 100 PKR/student/mo**; yearly: Starter 85,000 & Pro 150,000 for ≤300 students (−10% yearly promos); a free plan is referenced | Full ERP: admissions, attendance, fees, exams, timetable, alerts | 3–10× ClassPulse per-student; dated site; quote-led sales |
| (context) OurSchoolSoftware, Jantrah, Timeline | Various | Not re-verified 2026-12-16 (vendor marketing pages) | Biometric attendance + WhatsApp alerts are the recurring pitch | n/a — listed as [market-scan context](https://jantrah.com/school-management-software-and-mobile-app) only |

**India / regional (benchmark context):**

| Product | Segment | Pricing (as of 2026-12-16) | Notes |
|---|---|---|---|
| [Teachmint](https://www.teachmint.com/en-global) | K-12 → now pivoting to Teachmint X hardware | The famous **free tier has largely ended**: 14–15-day trial then subscription ([Schoolites](https://schoolites.com/compare/teachmint-pricing)); third parties list ~$5/user/yr ([TrustRadius](https://www.trustradius.com/products/teachmint/pricing), [SoftwareAdvice](https://www.softwareadvice.com/lms/teachmint-profile)); floor ~₹999/mo per a competitor ([Igniter](https://www.igniterapp.com/teachmint-alternative)) | Homepage is now an interactive-panel hardware pitch — ERP is quote-based and secondary on the page |
| [Classplus](https://classplusapp.com/growth/classplus-vs-graphy) | Coaching institutes | Flat: **Grow ₹29,999/yr; Enterprise ₹39,999/2yr** (~PKR 8,000/mo equiv.); ~₹1,000/mo promo ([EduExtent](https://eduextent.com/classplus), [Peerseek](https://peerseek.io/alternatives/classplus)) | Content-selling/online-class oriented; flat fee is excellent >200 students |
| [Fedena](https://fedena.com/pricing-and-plans) | Classic SIS, mid/large | Cloud: **$999 / $1,399 / $1,699 per institute/year**, unlimited students ([Scribd copy of rate card](https://www.scribd.com/document/841495976/Fedena-SaaS-2025-2026-USD)); India listings ₹50k–1L+GST ([G2](https://www.g2.com/products/fedena/reviews)) | Per-institute pricing is cheap per-student at scale; legacy-complex reputation |
| [MyClassCampus](https://softwarestreets.com/myclasscampus) | Schools/colleges | Not published; third-party estimate **₹100–200/student/yr** ([mPencil comparison](https://www.mpencil.in)); demo-led | Thin public data — figures are competitor-cited, treat as indicative |

### 3.2 Price simulation (monthly, PKR, list prices)

| School size | **ClassPulse** | DeskOS | PakSchooling | KiddieCove | Edusuite (Std 30) | eSkooly |
|---|---|---|---|---|---|---|
| 100 students | **1,000** | 2,000 (U200 pkg) | 3,000 (Starter; Micro caps at 75) | 4,999 | 3,000 | **0 (free)** |
| 300 students | **3,000** | 3,350 (U400 pkg) | 6,000 (Growth) | 4,999 (≤300) | 9,000 (or 85k/yr ≈ 7,083/mo) | 0 |
| 800 students | 8,000 | **6,400** (8 × 800) | 15,000 (Institutional) | Enterprise custom | 24,000 | 0 |
| ClassPulse annual (=10 monthly payments) | 10,000 / 30,000 / 80,000 per year | — | annual = 4 months free | — | yearly −10% | — |

Reading: ClassPulse is cheapest-or-tied **up to ~700 students** against every paid Pakistani competitor, but DeskOS's 700+ rate (PKR 8) undercuts it at scale, and eSkooly is free below that decision entirely. The repo's claim "below every observed per-student rate in the market (entry bands sit at PKR 20+)" (`docs/00-foundation/PRICING_STRATEGY.md` §Why this position, based on a 2026-12-14 snapshot) **no longer holds**: DeskOS's live page lists standard PKR 10 with discounted bands (effective ~8.3–8.5/student at band capacity). Whether the page changed in the last two days or the earlier snapshot captured a different page, the live page is what a prospect sees.

### 3.3 Feature-gap matrix

Legend: ✓ shipped · ◐ partial/advertised-with-caveats · ✗ not offered · ? unknown/ unverifiable from public pages. Marks for competitors reflect their public pricing/product pages fetched 2026-12-16; Indian entries are lower-confidence (quote-based sales, module lists not re-verified page-by-page).

| Feature | ClassPulse | DeskOS | PakSchooling | KiddieCove | eSkooly | Teachmint | Classplus | Fedena | Table stakes (PK market)? |
|---|---|---|---|---|---|---|---|---|---|
| Student information (SIS) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ | **Y** |
| Student attendance | ✓ (atomic, corrected, audited) | ✓ | ✓ | ✓ | ✓ | ✓ | ◐ | ✓ | **Y** |
| Teacher/staff attendance | ✓ (F17 — differentiator) | ◐ | ? | ✗ | ? | ◐ | ✗ | ◐ | ◐ |
| School-side fees & invoices | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **Y** |
| Exams / gradebook / result cards | ✗ | ✓ | ✓ (auto result cards) | ✗ (not advertised) | ✓ | ✓ | ✓ | ✓ | **Y for schools; ◐ for tuition centers** |
| Timetable | ✗ | ? (56 modules claimed) | ? | ✗ | ? | ✓ | ✗ | ✓ | ◐ |
| Homework / assignments | ✗ | ? | ? | ✗ | ? | ✓ | ✓ | ◐ | ◐ |
| Parent communication (WhatsApp/SMS/push) | ✗ | ✓ push (+SMS add-on) | ✓ WhatsApp from own number | ✓ (parent app chat) | ? | ✓ | ◐ | ◐ | **Y** |
| Parent app / portal | ✗ (PDF/CSV artifact interim) | ✓ | ◐ (browser portal + WhatsApp) | ✓ (Android & iOS) | ? | ✓ | ◐ | ✓ | ◐ (WhatsApp-first market) |
| Online fee payment (gateway) | ✗ | ◐ | ✗ (bank/cash) | ◐ (JazzCash/Easypaisa; RAAST upcoming) | ◐ | ✓ | ✓ | ◐ | ◐ |
| Online classes / content | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | N |
| Transport module | ✗ | ? | ? | ◐ (child tracking, top tier) | ? | ✓ | ✗ | ◐ | N |
| Bulk CSV import | ✗ | ✓ (paid migration add-on) | ✓ (team-assisted) | ✓ | ? | ✓ | ✓ | ✓ | **Y** (onboarding) |
| Multi-branch / campus | ✗ (D09) | ◐ (add-on) | ✓ (from Starter) | ◐ (Academy+) | ? | ✓ | ◐ | ✓ | N (v1 segment) |
| Staff mobile app | ✓ (web + mobile parity) | ✓ | ◐ | ◐ | ◐ | ✓ | ✓ | ✓ | **Y** |

### 3.4 Table stakes vs deliberate deferrals — the explicit answer

**Table stakes ClassPulse lacks (cannot credibly sell into a *school* without a plan for them):**

1. **School-side fees** — every Pakistani competitor has it; a school that adopts ClassPulse still needs a second system (or a register) for its own fee collection. Positioning must promise it and date it, or restrict the wedge to tuition centers. → P1 start / §5.
2. **Parent communication via WhatsApp** — the market's default channel (PakSchooling sells it in every plan; DeskOS pushes alerts + SMS). ClassPulse's interim artifact (student PDF/CSV report) is honest but not *reach*. → phased plan in §5.
3. **Bulk import** — onboarding friction is the first wall the docs themselves predict (`docs/09-future/POST_MVP_ROADMAP.md` near-term). → P1, with operator-assisted import as the pilot-era stopgap (same stance AD-24 took for payments).

**Deliberate deferrals that are defensible for v1 (and why):**

- **Exams/result cards** — genuinely table stakes for *schools*, but ClassPulse's beachhead per `docs/00-foundation/PROJECT_OVERVIEW.md` is small schools/tuition centers where attendance+fees is the daily pain; exams are seasonal. Defer with a dated commitment; revisit if pilot mix skews to schools. (D05)
- **Timetable, homework** — adjacency, not gating; timetable would improve the expected-sessions proxy (TD-04) but no competitor wins deals on it alone. (D06)
- **Online classes/content, transport** — different product category (Teachmint/Classplus territory); N in the stakes column. (non-goals territory; D-list respects this)
- **Multi-campus** — v1 segment is single-campus by construction (D09); PakSchooling only starts it at Starter anyway.
- **Offline sync** — honest-online is a defensible small-school stance where connectivity is assumed at submission time (NFR-COMP-01); revisit on pilot evidence. (D10)
- **Parent portal (full)** — WhatsApp-first market means a browser portal is not the entry ticket; the PDF artifact + WhatsApp is the wedge-compatible interim. (D03/D04)

---

## 4. Business-readiness scorecard

**1. Pricing & packaging — B.** The model is coherent and verified end-to-end: linear PKR 10 everywhere, packages pre-sized not discounted, annual = 2 months free, trial 30 days, enforcement live in production (`packages/shared/src/billing.ts`; `00011_billing.sql`). The simulation (§3.2) shows it is the cheapest paid option up to ~700 students. Two issues: (a) the **positioning claim is stale** — DeskOS at PKR 10 standard (8 at 700+) with far more modules means price no longer differentiates; (b) at 800 students ClassPulse (8,000) loses to DeskOS (6,400) while PA-01 assumes schools up to ~1,000. **Recommendation:** keep PKR 10 for the pilot cohort — repricing before a single paying customer optimizes nothing — but (1) rewrite the market-positioning paragraph in `PRICING_STRATEGY.md`, (2) pre-commit a volume taper decision (e.g. 10 up to 250, 8 beyond) to apply at the documented 5–10-school review, and (3) sell explicitly on *15-minute setup, no training, no IT* — the axis where DeskOS's 56 modules and quoted implementation are a weakness, and where free eSkooly's self-setup burden bites.

**2. Time-to-value — B+.** Method: traced, not timed — `web/e2e/journeys.spec.ts` (6 tests incl. the teacher web-submission journey) plus the documented ~15-minute dogfood loop (`PILOT_CHECKLIST.md`), which was executed against production (fixes from a real Android-tablet dogfood merged 2026-12-16). A non-technical principal can plausibly finish signup → school → class → attendance → report inside 15 minutes **for a tiny school**. What breaks it: (a) the invitation-email constraint means the *teacher* half of the loop cannot complete for a real school today (B1 — the single worst TTV breaker); (b) manual student entry — a 150-student school is ~150 forms (D12), i.e. hours, not minutes; (c) teacher install = "install Expo Go, then scan a QR" — fragile for non-technical staff, and `mobile/.env` currently points at the local stack, not cloud (verified 2026-12-16: `EXPO_PUBLIC_SUPABASE_URL=http://192.168.0.115:54321`; the EAS release profiles carry the cloud env); (d) English-only UI (PA-05) in a market where rivals advertise Urdu support/sites. None of these is a product-code defect; all are §5 roadmap items.

**3. Payment collection — C+.** Enforcement is solid (derived blocking, instant unblock on payment, reads never blocked — `00011_billing.sql`), but *collection* is an operator with psql (`scripts/billing/record-payment.sh`). Market check: manual is not disqualifying — **PakSchooling, the most locally-tuned competitor, also collects by bank transfer or cash with no card** ([pricing FAQ](https://www.pakschooling.com/pricing), 2026-12-16). Minimum credible v1 for a paid pilot: (1) surface **payment instructions (bank details + reference format) on the pending invoice screen** — today the school has no in-app way to know where to pay; (2) a WhatsApp proof-of-payment flow to the operator (market convention — every PK competitor runs sales/support on WhatsApp); (3) operator SLA: record within 24h. Gateway research: JazzCash/Easypaisa merchant gateways run ~2.5–3% per transaction and are checkout-oriented (recurring billing needs custom logic or an aggregator like PayFast) ([JazzCash gateway](https://www.jazzcash.com.pk/business/accept-payments/payment-gateway), [fee discussion](https://www.reddit.com/r/PakistaniTech/comments/1pzq7bg/jazzcasheasypaisa_payment_gateway), 2026-12-16) — a sound P2 once invoice volume justifies it; KiddieCove already advertises JazzCash/Easypaisa, so it becomes a differentiator gap at the *school-side fees* stage more than at SaaS-subscription stage.

**4. Communication reach — D.** Verified reality: exactly one outbound channel exists — the invitation email (owner-inbox-restricted until B1) — plus in-app billing banners; D07/D08 mean no messaging, no push, no SMS, no digests, and TD-09 means no scheduler to ever send one. Competitors run parent communication as a headline feature (PakSchooling's one-click WhatsApp from the school's own number; DeskOS push alerts + SMS add-on). Cheapest credible v1, in order: (1) **email digests once the domain lands** — billing countdown + weekly low-attendance digest via Resend, driven by a scheduler (the documented plan: GitHub Actions cron → edge function, TD-09/roadmap); (2) **push notifications** become viable only with store builds (expo-notifications; pairs with B4/B5); (3) **WhatsApp Business API** — utility messages ≈ PKR 2.79/message in Pakistan ([OnCloud API analysis](https://oncloudapi.com/blogs/whatsapp-business-api-pricing-2026-what-it-actually-costs-in-pakistan-uae-india-usa-canada-uk-bangladesh), [Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), 2026-12-16) — for ~50–100 alerts/month/school that's PKR ~150–300/month/school, viable *later*, but BSP onboarding + template approval is real work: defer until the school-side fees module makes parent alerts revenue-relevant. Fatality assessment: for the **attendance-first pilot wedge, D is survivable** (the principal is the buyer and lives in the app); for the **fees-era product it is fatal** — no Pakistani parent pays a fee because of an email.

**5. Marketing surface — F.** Nothing public exists: the root route is an auth-gated redirect (`web/src/app/page.tsx`), there is no pricing page, no demo a prospect can touch (sample preview is non-navigating, `web/src/app/schools/page.tsx:16`; `scripts/seed_demo.sh` is a test path), no install-instructions page. Raw material is unusually good and already merged: a design system with light/dark parity, redesigned login/signup and My Schools screens (PRs #35–#39), and a sample-school preview toggle. Minimum launch website: one landing page (what it is: *attendance your teachers will actually submit*; 3 screenshots; PKR 10/student; free month), `/pricing` (the linear model is a *story*: "no packages to game — students × 10"), a **navigable read-only demo school** (extend the preview concept; seed via real flows per repo rule), a teacher-install page (APK link + Play link when live), and a WhatsApp contact button (universal local convention — DeskOS, PakSchooling, KiddieCove all close on WhatsApp).

**6. Legal & data — D-.** No privacy policy, terms of service, DPA, or security/residency statement exists anywhere in the repo (search verified). Regulatory reality (as of 2026-12-16): Pakistan has **no general personal data-protection law in force** — the Personal Data Protection Bill remains draft ([DataGuidance](https://www.dataguidance.com/jurisdictions/pakistan), [DLA Piper PK guide](https://www.dlapiperdataprotection.com/guide.pdf?c=PK), [ICLG PK chapter](https://iclg.com/practice-areas/data-protection-laws-and-regulations/pakistan)); PECA (2016, amended) covers cybercrime facets. So the legal *compulsion* is low — but the practical bar is not: a principal handing over student names and attendance will ask where data lives, and the honest answer (Supabase **ap-south-1, Mumbai** — cross-border from Pakistan; email via Resend, US/EU) should be a published statement, not a shrug. Minimum: privacy policy (what is collected, why, where hosted, retention, deletion on request), ToS (trial/grace/block ladder disclosure — important: the product *blocks attendance submissions* when unpaid, and that behavioral consequence must be contractually explicit), a one-page DPA template for schools that ask, and a security note (RLS, encrypted transport, nightly backups are claimable facts from `docs/06-security/*` and Supabase defaults). Cheap, high-trust-per-hour.

**7. Support & feedback loop — C.** The internal loop is real and documented: `PILOT_CHECKLIST.md` dogfood steps, repo issues as tracker, merged dogfood-fix PRs (#27–#32) within days of discovery — for a solo operation this is genuinely good practice. What doesn't exist is anything *external*: no support channel, hours, or response target a paying principal could be told about; every competitor publishes one (KiddieCove: 24/7 Urdu & English; PakSchooling: priority WhatsApp; DeskOS: WhatsApp). Minimum: a WhatsApp Business number, a stated response target (e.g. same-day before 8pm PKT), and a one-page "how to get help" in-app (Settings → Support) linking a feedback email/issue form. Keep the honest framing: pilot-era support is *founder-grade*, and that intimacy is also the sales pitch.

**8. Mobile distribution — D+.** Today: Expo Go (fragile for non-technical teachers; runtime drifts with SDK bumps) plus one internal preview APK built 2026-12-15; the merged EAS release workflow (`mobile/eas.json` profiles; `.github/workflows/eas-release.yml`) **cannot run because `EXPO_TOKEN` is unset** (`ENVIRONMENT_VARIABLES.md:49`, `DEPLOYMENT.md` §Mobile builds). Play Store launch requirements (as of 2026-12-16): US$25 one-time registration, Developer Distribution Agreement, government-ID identity verification (organizations need a D-U-N-S number), the **Data safety form** declaring collection/sharing, and — for **personal accounts created after 2023-11-13** — a closed test with **≥12 testers opted in continuously for 14 days** before production access ([Play Console getting started](https://support.google.com/googleplay/android-developer/answer/6112435), [app-testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465); the older "20 testers" figure was reduced to 12 in Dec 2024). Plan: set `EXPO_TOKEN` now (minutes), ship the preview APK via the workflow, open the Play account this week, and enroll pilot teachers as the closed-test cohort — the 14-day clock then expires on its own while pilots run. iOS is a deliberate later step (Apple developer account US$99/yr; the market is Android-first for teachers).

---

## 5. Prioritized what-next roadmap (ICE-scored)

ICE = Impact × Confidence × Ease, each 1–10 (higher = better). Confidence is about the *expected outcome*, not the effort.

### P0 — launch blockers (before charging real schools)

| # | Item | ICE | Note |
|---|---|---|---|
| P0-1 | Sending domain + Resend verification + `supabase secrets set INVITATION_FROM_EMAIL` | **10×10×9 = 900** | Already the roadmap's #1 near-term item; ~PKR 2–3k/year for a domain. Everything else in GTM is theater until teachers can be invited. |
| P0-2 | Public landing + `/pricing` + install page (Vercel, existing app or separate route group) | 9×9×7 = 567 | Design system + redesigned screens already on `main`; mostly content work. |
| P0-3 | Privacy policy + ToS (+ residency & security statement, DPA template) | 8×9×9 = 648 | Writing-only; §4.6 enumerates the content. |
| P0-4 | `EXPO_TOKEN` secret + preview-APK release via merged workflow + Play Console account + **start the 12-tester/14-day closed test** | 8×9×8 = 576 | The clock is the reason to start now even though the public listing is P1. |
| P0-5 | Support channel (WhatsApp Business) + in-app "get help" + response target | 7×9×9 = 567 | Hours of work; required to operate paying pilots. |
| P0-6 | Fix pricing narrative: update the stale DeskOS row/claim in `PRICING_STRATEGY.md`; decide (don't necessarily ship) the volume taper | 7×8×9 = 504 | Prevents selling on a claim a prospect can falsify in one click. |

### P1 — fast-follow, first 60 days post-launch

| # | Item | ICE | Note |
|---|---|---|---|
| P1-1 | Bulk CSV import (students/classes) — client-side parse through existing write paths | 9×9×6 = 486 | Roadmap near-term already; stopgap until then = operator-assisted import via real flows (seed-script pattern, TD-10 discipline). |
| P1-2 | Payment instructions on the pending invoice + WhatsApp proof flow | 7×9×8 = 504 | Makes manual collection self-explanatory; tiny UI + copy change. |
| P1-3 | Scheduler (GH Actions cron → edge function) + billing & low-attendance **email** digests | 7×8×6 = 336 | Lifts TD-09; depends on P0-1's domain. |
| P1-4 | Public Play Store listing (after the 14-day clock) + data-safety form | 7×8×6 = 336 | Follows P0-4; teacher-install page links straight to it. |
| P1-5 | Navigable read-only demo school (extend the sample-preview concept; seeded through real flows) | 6×8×6 = 288 | Converts the landing page's CTA into a product experience. |
| P1-6 | **School-side fees module — design + one design-partner pilot** (fee structures, student invoices, payments; manual collection first, mirroring AD-24) | 10×7×4 = 280 | The strategic item: the biggest table-stakes gap (§3.4). Start the spec in P1; build lands in the 90-day window. |
| P1-7 | Urdu localization assessment (PA-05 revisit) | 6×6×4 = 144 | Competitors advertise Urdu; decide after pilot feedback, not before. |

### P2 — deliberate deferrals (with the reason)

| Item | Reason to defer |
|---|---|
| Payment gateway (JazzCash/Easypaisa/RAAST) | ~2.5–3% fees + merchant onboarding + recurring-billing custom work; manual is market-normal (PakSchooling) at pilot scale; revisit with school-side fees when *parent* payments, not SaaS invoices, are in scope. |
| WhatsApp Business API parent alerts | PKR ~2.79/utility-msg is affordable but BSP setup + templates + the absent parent surface make it follow the fees module. |
| Push notifications (expo-notifications) | Needs store builds (P0-4/P1-4) to matter; in-app pending states suffice for pilots. |
| Exams / gradebook / result cards | Seasonal, schema-heavy; tuition-center wedge doesn't need it day 1; date it publicly if school-mix grows (§3.4). |
| Timetable | Improves TD-04 proxy but doesn't gate sales. |
| Parent/student portals | WhatsApp-first market; PDF/CSV artifact is the interim wedge. |
| Online classes, transport, multi-campus, offline sync | Different product category or v1-segment mismatch (§3.4). |
| iOS app | Android-first teacher base; US$99/yr + review overhead when demand appears. |
| Proration on plan switches | Documented AD-24 cut; acceptable while switching is rare. |

---

## 6. 30/60/90-day plan to the first 10 paying schools

**Days 0–30 — unblock and pilot (target: 3 schools live, 1 paying).**
Execute P0-1…P0-6 in the first week (domain, landing/pricing, legal, EXPO_TOKEN + APK + Play closed test started, WhatsApp support, pricing-copy fix). Onboard 2–3 hand-picked schools/tuition centers from the founder's network — 30–150 students each; operator performs CSV import on their behalf (stopgap until P1-1); walk each principal through the 15-minute loop in person or on WhatsApp video. Run billing in earnest: trial → plan selection → bank transfer → 24h payment recording. Weekly: 30-minute feedback call per school; file issues the same day (existing dogfood discipline, now external). Success = 3 schools submitting attendance daily for ≥2 consecutive weeks; ≥1 converts to paid within the trial + grace window; zero unresolved P0-severity bugs.

**Days 31–60 — self-serve the onboarding (target: 6 schools live, 4 paying).**
Ship P1-1 (CSV import — onboarding must survive without the operator), P1-2 (invoice payment instructions), P1-3 (billing + low-attendance email digests), P1-4 (public Play listing; switch the install page to it). Publish the demo school (P1-5). Begin charging the second cohort strictly through the standard flow (no concierge import) to prove self-serve TTV; track signup→first-attendance-submission time as the core metric (target: same day). Start the fees-module spec with one design-partner school (P1-6). Success = 6 live schools, ≥4 paid invoices, median TTV < 1 day, Play listing live.

**Days 61–90 — decide the scale story (target: 10+ schools, 10 paying).**
Complete the fees module with the design partner (manual collection first — the AD-24 pattern repeated at the school level); use it as the anchor feature for the second wave of outreach to *schools* (not just tuition centers). Make the volume-taper pricing decision from real pilot data (the documented 5–10-school review trigger in `PRICING_STRATEGY.md`); if ≥2 pilots are >250 students, ship the taper. Close the annual-discount conversation with every stable monthly payer (2 months free = retention). Success = 10 paying schools, ≥2 annual, fees module in beta at ≥2 schools, and a revised `POST_MVP_ROADMAP.md` informed by which deferred item the pilots actually demanded.

---

## Appendix — research log

Internal: all repo paths cited inline were read 2026-12-16 on `main` @ 9d79999; RPC registry re-derived by grep over `supabase/migrations/*.sql`; route tables file-walked. External pages fetched 2026-12-16: DeskOS, PakSchooling, Edusuite, KiddieCove, eSkooly, Teachmint (pricing + homepage); search-mediated (not fetched page-by-page): Classplus, Fedena, MyClassCampus, Teachmint third-party pricing, JazzCash/Easypaisa fees, WhatsApp PKR rates, Pakistan PDPB status, Play Console policies. Items marked ? or "not re-verified" above reflect that boundary honestly.
