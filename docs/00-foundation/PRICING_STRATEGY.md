# ClassPulse — Pricing Strategy

| | |
|---|---|
| **Status** | ✅ Decided launch model (product owner, 2026-12-14); validate with pilot schools |
| **Audience** | Product, sales, implementation |
| **Basis** | Public competitor pricing pages reviewed 2026-12-14 |
| **Scope** | Pakistan launch; commercial policy only, not billing implementation |

## The model in one line

**Everything costs PKR 10 per student per month.** Packages are pre-sized for convenience; custom plans price any school at the same unit rate; annual billing buys 12 months for the price of 10; every school starts with a one-month free trial.

## Launch packages (monthly billing)

| Package | Price (PKR/month) | Covers up to | Effective rate |
|---|---|---|---|
| Starter | 750 | 75 students | 10.00 / student |
| Standard | 1,499 | 150 students | 9.99 / student |
| Growth | 2,499 | 250 students | 9.996 / student |
| Custom | 10 × students | any size | 10.00 / student |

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

- 60 students → Starter (750)
- 75 students → Starter (750) — exactly the cap
- 120 students → Standard (1,499)
- 200 students → Growth (2,499) or custom (2,000) — see *Decisions still open*
- 300 students → custom (3,000)
- Annual Growth, paid yearly: 2,499 × 10 = **PKR 24,990/year** (two months free)

### Included

- School, class, student, and teacher setup
- Teacher invitations and class assignments
- Daily student attendance from mobile
- Principal attendance overview, correction, and basic attendance history
- Web and mobile access for the supported roles

Do not advertise fees, parent/student portals, exams, messaging, push notifications, offline attendance, multi-campus management, or other deferred capabilities as included. See [MVP_SCOPE.md](MVP_SCOPE.md).

## Why this position

A flat PKR 10 per student is below every observed per-student rate in the market (entry bands sit at PKR 20+), and the package structure mirrors the capacity-band packaging Pakistani schools already know (PakSchooling sells 75/150/300/600/1,000 bands). One unit price keeps the quote arithmetic trivial for sales: **students × 10**, monthly; **× 10 months** if annual.

## Decisions still open (flag before publishing prices)

| # | Question | Why it matters |
|---|---|---|
| OQ-P1 | **Package vs. custom overlap**: between 151–249 students a custom plan is cheaper than the Growth package (e.g. 200 students: custom 2,000 vs. Growth 2,499; at exactly 250 Growth wins by 1). | If packages are meant as the default, either accept custom-undercut (packages = convenience only) or make custom available only above 250 students. Current text assumes **any school may choose custom** — confirm. |
| OQ-P2 | **Overage mid-cycle**: a school on Starter (≤75) enrolls 10 more students in month 2 — pro-rate the excess at 10/student, or require a package upgrade? | Defines what "up to" means operationally and what the (future) billing system must enforce. |
| OQ-P3 | **Annual on custom plans** — is "2 months free" available on custom pricing as well as packages? | Affects quote math; assume yes unless decided otherwise. |
| OQ-P4 | Payment collection method (bank transfer / cash / gateway) for launch. | PakSchooling advertises bank transfer or cash; a gateway adds cost and a deferred capability (D01). |

## Competitor snapshot

Prices below are copied from the publicly accessible pages on the review date. They are competitor claims, not independently verified offers; pages may change.

| Product | Publicly listed Pakistan pricing | Packaging / notable terms |
|---|---|---|
| [DeskOS](https://deskosapp.com/pricing) | Basic PKR 20, Standard PKR 30, Premium PKR 50 per active student/month | Monthly PKR billing; feature tiers, hosting and mobile apps included; implementation quoted separately. |
| [PakSchooling](https://www.pakschooling.com/pricing) | PKR 1,500/month up to 75 students; PKR 3,000/150; PKR 6,000/300; PKR 9,000/600; PKR 15,000/1,000; Enterprise custom | Capacity-based tiers, 30-day trial with no card, bank transfer or cash; annual payment advertises four months free. |
| [Edusuite](https://edusuite.pk/pricing-and-plans/) | Standard PKR 30, Pro PKR 50, Enterprise PKR 70, Ultimate PKR 100 per student/month | Feature tiers; the page also advertises yearly packages, up to 10% off, and separately quotes starter/pro annual totals for up to 300 students. Its monthly and annual descriptions are not fully consistent, so confirm directly before using annual rates as a benchmark. |

Against this table, ClassPulse undercuts the nearest per-student rate (DeskOS Basic, 20) by half and prices the 75-student band at **half** of PakSchooling's (750 vs. 1,500).

## Implementation boundary

This pricing model does **not** add subscriptions, entitlements, payment processing, or billing data to the MVP. Billing remains deferred under D01 in [MVP_SCOPE.md](MVP_SCOPE.md). Until a billing system exists, use this as a go-to-market quote policy only; do not imply that the application enforces paid plans.

## Review triggers

Revisit the model after the first 5–10 paying schools, or sooner if:

- Hosting, support, or payment costs make the unit price or packages uneconomic.
- Pilot schools consistently reject the price or accept at materially higher prices.
- The OQ-P1…P4 decisions above need to be closed before publishing prices.
- A new product capability supports a genuine, customer-valued tier (e.g. reports exports, portals).
