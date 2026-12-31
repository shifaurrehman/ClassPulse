# Feature: School-Side Fees (F21)

| | |
|---|---|
| **Status** | 🚧 Phases A–C shipped (#96 migration/RLS/RPCs; #97 web surfaces; #98 mobile surfaces + per-invoice parent artifact on both platforms — web CSV/PDF, mobile CSV share); Phase D tracked as #99 |
| **Audience** | Developers, QA, the product owner, and the design-partner school |
| **Depends on** | [GLOSSARY](../00-foundation/GLOSSARY.md) (planned registry entries), [STUDENT_MANAGEMENT.md](STUDENT_MANAGEMENT.md) (Students, Enrollment), [PRICING_STRATEGY.md](../00-foundation/PRICING_STRATEGY.md) (AD-24 — the manual-collection precedent this module mirrors) |
| **Feeds** | Planned migration `00012_fees.sql`, web fee surfaces, mobile fee surfaces, defaulter reporting |

## Purpose and the scope guardrail

Every Pakistani competitor has a fees module (audit §3.4 — the biggest table-stakes gap): a school adopting ClassPulse still needs a second system for its **own** fee collection. F21 closes that gap — **school-side fees are a different domain from the SaaS subscription** (AD-24): separate tables, separate RPCs, and no interaction with the SaaS billing ladder in either direction. The school collects its own money directly (bank transfer or cash — manual collection first, mirroring AD-24; a JazzCash/Easypaisa gateway is a dated P2 once invoice volume justifies ~2.5–3% per-transaction fees).

**Registered product stance (AD-28): fees are reporting-only.** A defaulter is a *report row*, never a block — no fee state gates any product capability, for anyone, ever. This is the deliberate contrast with the SaaS ladder (which blocks attendance submissions only); a school's fee disputes are its own business, and the product never becomes the enforcer in them.

## Actors

| Actor | Fee capabilities |
|---|---|
| Principal | Structures, issuing, recording, reports — all writes |
| Vice Principal | Same as Principal (the AD-18 management stance) |
| Teacher | **None** — fee tables deny teachers at the RLS layer; fee data is office-staff territory |

## Behavior (planned)

| Operation | Path | Rules |
|---|---|---|
| Define fee heads | `fee_heads` inserts under principal/VP RLS | Named heads (e.g. "Monthly Tuition", "Admission Fee", "Exam Fee") with a period type `monthly \| term \| one_time` and a default amount; archivable (`archived_at`), never deleted. |
| Assign per class | `fee_assignments` | Head × Class × academic-year with an explicit amount (the default is a creation convenience, not a live link). One row per triple (`uq_fee_assign_head_class_year`). Bulk-assign a head to every class in one action. |
| Issue a period | RPC `issue_fee_invoices` | Generates **one invoice per actively-enrolled student** of the assigned classes for a period key (`YYYY-MM` for monthly, a term label, or a one-off label). `amount` is a **snapshot** — later structure edits never mutate issued invoices. Idempotent per (student, period key): re-issuing skips existing rows and reports counts. `due_on` supplied by the caller. |
| Record a payment | RPC `record_fee_payment` | Appends an immutable row (amount, `paid_on`, method `cash \| bank_transfer`, note ≤ 500, recorded-by attribution). The invoice reads as **paid** once `paid_amount ≥ amount` (derived, not stored). Payments are never edited or deleted; a misrecording is corrected with an offsetting entry + note (the immutable-audit stance; a correction flow can follow the attendance-correction precedent post-partner). |
| Report defaulters | Read RPC + shared aggregation | `fee_invoices_read` returns the school's invoices (+ paid sums); a **shared aggregation** (`defaulterRows`, the `reports.ts` pattern) derives overdue days (`due_on < today`, not fully paid) and partial state. Nothing about defaulter status is stored — the AD-24 lesson: derive, never store. |
| Reach the parent | Per-invoice share artifact | Web: PDF + CSV (the AD-26 artifact pattern). Mobile: CSV share (AD-25 cut parity). The school sends it **from its own WhatsApp number** — the market's channel; a platform BSP integration stays deferred until fee volume makes parent alerts revenue-relevant (audit §4.4). |

Filters and views mirror the reports suite: a period selector, class/student drill-downs, and an at-risk-style **defaulters tab** (`overdue days`, `amount due`, `partial` badge).

## Data model sketch (planned migration `00012_fees.sql`)

Follows the locked conventions: school-scoped rows, composite FKs where a row references two tenant entities, check-constraint enums (`cq_*`), `created_at`/`updated_at` + touch triggers, RLS deny-by-default.

| Planned table | Columns (sketch) | Guarantees |
|---|---|---|
| `fee_heads` | `id`, `school_id`, `name` (1–80), `period` (`monthly \| term \| one_time`), `default_amount` (≥ 0), `archived_at` | Soft archive only; cross-school heads unexpressible. |
| `fee_assignments` | `id`, `school_id`, `fee_head_id`, `class_id`, `academic_year_id`, `amount` (≥ 0); unique triple | Composite FKs to same-school class + year; one amount per head×class×year. |
| `student_fee_invoices` | `id`, `school_id`, `student_id`, `academic_year_id`, `period_key`, `issued_on`, `due_on`, `amount` (snapshot), `paid_amount` (derived from payments, stored for read speed), `status` (`pending \| void` — **paid is derived**); unique (student, academic_year, period_key) | Snapshot pricing; idempotent issuing; void is the only edit. |
| `fee_payments` | `id`, `school_id`, `invoice_id`, `amount`, `paid_on`, `method` (`cash \| bank_transfer`), `note` (≤ 500), `recorded_by` | Append-only; composite FK binds the payment to the same school's invoice. |

**Registered v1 trade-off — no invoice-lines table.** An invoice snapshots one total (all assigned heads summed at issue time); per-head visibility lives in the *structure*, not the invoice. If the design partner needs per-head invoices (some schools bill transport separately), add `student_fee_invoice_lines` in the build — the unique constraint and snapshot rules extend naturally. Deferred pending partner feedback, not designed around preemptively.

## RPC sketch (names locked in the GLOSSARY planned registry)

All three follow the locked RPC discipline: `SECURITY DEFINER`, `search_path=''`, fully-qualified names, in-transaction role checks, `classpulse.*` error codes, `p_school_id` first.

| RPC | Purpose | Authorized caller |
|---|---|---|
| `issue_fee_invoices(p_school_id, p_period_key, p_due_on, p_class_ids)` | Create pending invoices for actively-enrolled students of the given classes; skip already-issued (student, period) pairs; return created/skipped counts. | Principal or Vice Principal of the School |
| `record_fee_payment(p_school_id, p_invoice_id, p_amount, p_paid_on, p_method, p_note)` | Append one payment row; refresh the invoice's `paid_amount`. | Principal or Vice Principal of the School |
| `fee_invoices_read(p_school_id, p_period_key?, p_class_id?, p_student_id?)` | Read-model: invoices with paid sums and student/class context, newest first. | Principal or Vice Principal of the School |

Error contracts: `classpulse.fee_head_archived`, `classpulse.fee_invoice_not_found`, `classpulse.fee_invoice_void`, `classpulse.forbidden` (non-principal/VP) — following the existing register in `02-database/RPC_FUNCTIONS.md`.

**RLS sketch:** all four tables deny-by-default; principals/VPs read+write; **teachers denied entirely** (fee data never crosses to teaching surfaces); clients hold only the publishable key — the integrity tables have no direct client write path (RPCs only), mirroring the attendance/billing precedent (S-5).

## Open questions — the design-partner conversation (close before the migration)

**The conversation is scripted** in [FEES_DESIGN_PARTNER_KIT.md](../09-future/FEES_DESIGN_PARTNER_KIT.md) — including the canonical test-case template the partner's real fee structure fills, which becomes the Phase A seed and test fixture. The kit's sign-off block is the "partner signed up" record for issue #56.

| # | Question | Provisional default (build proceeds with this if unanswered) |
|---|---|---|
| OQ-F1 | **Period mix** — monthly tuition, term fees, one-off fees: which does the partner actually bill, and does one school mix them? | All three period types ship; the partner's real structure becomes the canonical seed/test case. |
| OQ-F2 | **Sibling discounts** — flat per-student discount, per-family, or none? | An invoice-level `discount` column (default 0) on `student_fee_invoices`; per-family modeling deferred. |
| OQ-F3 | **Arrears carry-forward** — do unpaid old periods appear on (or add into) new invoices? | Display-only: the defaulter report shows arrears; new invoices never auto-include them. |
| OQ-F4 | **Partial payments** — accepted? How displayed? | Accepted (payments append); the invoice shows a **Partial** badge while `0 < paid_amount < amount` — derived, never stored. |

## Build plan (90-day window)

- **Phase A — foundation (migration `00012_fees.sql`):** four tables + RLS + three RPCs; extend the ip-suite scripts (ip2 RPC checks, ip5 teacher-denial checks) in the same change; register F21 in the GLOSSARY as built (planned → as-built).
- **Phase B — web:** fee structures admin (heads + assignments), period issuing with a preview of counts, payment recording on the invoice card, the **Defaulters** report tab; E2E journey seeded through the real RPCs (TD-10: no service-role shortcuts).
- **Phase C — mobile + reach:** fee surfaces under Settings-style management cards (principal/VP only) + the per-invoice CSV share artifact.
- **Phase D — design-partner pilot:** their real fee structure documented as the canonical test case; iterate on the OQ answers; **beta at ≥2 schools** (the audit's success bar) before the gateway conversation reopens.

## Verified by (planned)

`ip2_rpc_tests.sh` (issuing idempotency + payment math) · `ip5_security_tests.sh` (teacher denied on all four tables; cross-tenant unexpressible) · web component tests (issue/record/defaulter states) · E2E real-flow journey (issue → record → defaulter clears) · mobile component tests (fee card states, VP parity, teacher absence).
