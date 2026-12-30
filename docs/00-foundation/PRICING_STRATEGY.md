# ClassPulse — Pricing Strategy

| | |
|---|---|
| **Status** | ✅ Decided launch model (product owner, 2026-12-14); validate with pilot schools |
| **Audience** | Product, sales, implementation |
| **Basis** | Public competitor pricing pages reviewed 2026-12-14; DeskOS re-verified 2026-12-16 and 2026-12-30 (product re-audit §5); PakSchooling + KiddieCove re-verified 2026-12-30 |
| **Scope** | Pakistan launch; commercial policy only, not billing implementation |

## The model in one line

**Everything costs PKR 10 per student per month.** Packages are pre-sized for convenience; custom plans price any school at the same unit rate; annual billing buys 12 months for the price of 10; every school starts with a one-month free trial.

## Launch packages (monthly billing)

| Package | Price (PKR/month) | Covers up to | Effective rate |
|---|---|---|---|
| Starter | 750 | 75 students | 10.00 / student |
| Standard | 1,500 | 150 students | 10.00 / student |
| Growth | 2,500 | 250 students | 10.00 / student |
| Custom | 10 × students | any size | 10.00 / student |

**Pricing is linear everywhere** — every package is exactly 10 × its seat count, so packages and custom plans are economically identical: packages are pre-sized bundles (fixed, predictable invoice), custom is exact sizing (pay for precisely the students you have). A school never overpays by choosing either.

Schools above 250 students (and any school that prefers exact sizing) use a **custom plan**: the school picks its expected enrollment and pays PKR 10 per student per month — same unit rate, no package discount or penalty.

| Policy | Decision |
|---|---|
| Billing unit | Students with an active enrollment in the current academic year |
| Trial | **One month free**, no payment card required |
| Annual option | **Two months free** — pay for 10 months, use for 12 |
| Currency and taxes | PKR; applicable taxes, if any, are additional |
| Campuses | One campus per School, consistent with current product scope |
| Staff accounts | No per-staff charge — principals, vice principals, teachers included |

### Worked examples (monthly)

- 60 students → Starter (750) or custom (600) — same rate; package = fixed invoice, custom = exact
- 75 students → Starter (750) — package fits exactly
- 120 students → custom (1,200), or Standard (1,500) if they want 150 seats locked
- 150 students → Standard (1,500) — exactly the cap
- 250 students → Growth (2,500) — exactly the cap
- 300 students → custom (3,000)
- Annual Growth, paid yearly: 2,500 × 10 = **PKR 25,000/year** (two months free)

### Included

- School, class, student, and teacher setup
- Teacher invitations and class assignments
- Daily student attendance from mobile
- Principal attendance overview, correction, and basic attendance history
- Web and mobile access for the supported roles

Do not advertise fees, parent/student portals, exams, messaging, push notifications, offline attendance, multi-campus management, or other deferred capabilities as included. See [MVP_SCOPE.md](MVP_SCOPE.md).

## Why this position

As of 2026-12-30, **price is again a differentiator in our favor**: DeskOS's live page lists Basic 20 / Standard 30 / Premium 50 per active student with no volume bands and implementation quoted separately — PKR 10 is now the cheapest paid per-student rate in the market at every school size (re-verified row below; [PRODUCT_REAUDIT_2026-12-30.md](../09-future/PRODUCT_REAUDIT_2026-12-30.md) §5). The wedge it stacks on is unchanged: **time-to-value and support intimacy** — a 15-minute setup, no training sessions, no IT department — the axis where a 56-module suite with separately quoted implementation is a weakness, and where a free tier's self-setup burden bites. The packaging keeps what Pakistani schools already know (capacity bands, like PakSchooling's 75/150/300/600/1,000), and one unit price keeps the quote arithmetic trivial for sales: **students × 10**, monthly; **× 10 months** if annual.

## Decisions still open (flag before publishing prices)

| # | Question | Why it matters |
|---|---|---|
| OQ-P2 | **Seat counts mid-cycle**: with linear pricing the natural rule is *bill active enrollments × 10 each cycle* — counts then self-adjust and package caps are cosmetic. Open only if packages should act as **hard caps** (enrollments beyond the seat count blocked or surcharged). | Defines what the (future) billing system enforces: measure-and-bill vs. entitle-and-block. |
| OQ-P3 | **Annual on custom plans** — is "2 months free" available on custom pricing as well as packages? | Affects quote math; assume yes unless decided otherwise. |
| OQ-P4 | Payment collection method (bank transfer / cash / gateway) for launch. | PakSchooling advertises bank transfer or cash; a gateway adds cost and a deferred capability (D01). |

**Resolved (2026-12-14):** pricing is **linear at PKR 10/student everywhere** — packages priced exactly at 10 × seats (750 / 1,500 / 2,500), custom at 10 × students for any size. The earlier package-vs-custom undercut is gone by construction: no choice can overpay.

## Competitor snapshot

Prices below are copied from the publicly accessible pages on the review date. They are competitor claims, not independently verified offers; pages may change. All three primary rows re-verified 2026-12-30 (product re-audit §5 — DeskOS repriced to Basic 20 / Standard 30 / Premium 50 with no volume bands); the remaining rows are as of the original 2026-12-14 review.

| Product | Publicly listed Pakistan pricing | Packaging / notable terms |
|---|---|---|
| [DeskOS](https://deskosapp.com/pricing) | **Basic 20 / Standard 30 / Premium 50** per active student/month, no volume bands — as of 2026-12-30 (repriced from Standard 10 with 700+ → 8, per the 2026-12-16 baseline) | Monthly PKR billing; implementation and AI-suite credits quoted separately; fee challans, barcode attendance, exams/result cards, parent+student apps. |
| [PakSchooling](https://www.pakschooling.com/pricing) | PKR 1,500/month up to 75 students; PKR 3,000/150; PKR 6,000/300; PKR 9,000/600; PKR 15,000/1,000; Enterprise custom | Capacity-based tiers, 30-day trial with no card, bank transfer or cash; annual payment advertises four months free. |
| [Edusuite](https://edusuite.pk/pricing-and-plans/) | Standard PKR 30, Pro PKR 50, Enterprise PKR 70, Ultimate PKR 100 per student/month | Feature tiers; the page also advertises yearly packages, up to 10% off, and separately quotes starter/pro annual totals for up to 300 students. Its monthly and annual descriptions are not fully consistent, so confirm directly before using annual rates as a benchmark. |

Reading the table (as of 2026-12-30): at PKR 10 we are the **cheapest paid per-student option at every school size** — DeskOS's repricing (Basic 20 / Standard 30 / Premium 50, no volume bands) removed the old 700+ boundary entirely, and no other competitor's floor comes close (PakSchooling Micro 1,500 at 75 students ≈ 20/student; KiddieCove Growth 4,999 at 300 ≈ 17/student). The volume-taper rule below stays pre-committed as review-time headroom, not a defensive need.

## Implementation (v1 — AD-24)

The record-keeping and enforcement half of this model is implemented as **F20 / AD-24**: `school_subscriptions` (trial auto-created with the School) and `school_invoices`; RPCs `select_school_plan` (principal) and `school_billing_status` (member read-model with lazy rollover); the grace ladder ends in `classpulse.school_blocked` on attendance submissions only — reads and management writes are never blocked; payments are recorded operator-side (`scripts/billing/record-payment.sh`), matching the manual bank/cash collection above. Still deferred: payment gateway, proration (plan switches start a fresh period), email reminders (in-app countdown banners only).

## Review triggers

Revisit the model after the first 5–10 paying schools, or sooner if:

- Hosting, support, or payment costs make the unit price or packages uneconomic.
- Pilot schools consistently reject the price or accept at materially higher prices.
- The OQ-P1…P4 decisions above need to be closed before publishing prices.
- A new product capability supports a genuine, customer-valued tier (e.g. reports exports, portals).

**Volume taper — pre-committed rule (2026-12-17, audit §4.1):** at the 5–10-paying-school review, if **≥2 paying schools exceed 250 students**, introduce a taper — **PKR 10 up to 250 students, PKR 8 beyond** — applied to custom plans and any future package sizing alike. Until then the flat PKR 10 stands: the audit's simulation shows DeskOS's 700+ band (PKR 8) undercuts a flat 10 only above ~700 students, and repricing before the first paying customer optimizes nothing.
