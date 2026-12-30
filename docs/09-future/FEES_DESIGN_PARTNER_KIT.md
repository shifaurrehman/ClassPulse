# Fees Design-Partner Kit (F21)

| | |
|---|---|
| **Status** | 📋 Ready — waiting on the partner conversation (issue #56, last open acceptance criterion) |
| **Audience** | Operator (runs the conversation), design-partner principal |
| **Basis** | [FEES.md](../05-features/FEES.md) OQ-F1…F4 + AD-28; the 30/60/90 plan's design-partner leg |
| **Feeds** | The canonical fee-structure test case → `00012_fees.sql` seed + test fixtures (Phase A) |

## Purpose

The spec half of #56 is merged ([FEES.md](../05-features/FEES.md), AD-28, GLOSSARY planned registry). What closes the ticket is the **design partner**: one pilot school whose real fee structure becomes the canonical test case. This kit makes that a fill-in task, not a design exercise — run the conversation, capture the answers, paste them into the template below, and the build has its seed data and its OQ decisions in one artifact.

## Who to recruit

One school from the pilot cohort where **the principal personally collects fees** (not an accountant who'd import an existing system's habits). The recruiting ask, honestly framed:

> "We're building the fees module next and want to design it around one real school's fee structure instead of guessing. It's a 20-minute conversation about how you bill — and you get it first, shaped the way you work."

**"Signed up"** for the acceptance criterion = the sign-off block at the bottom of this file, filled.

## The 20-minute conversation

Ask in this order — each maps to a registered open question in [FEES.md](../05-features/FEES.md). Capture numbers verbatim; do not round.

### 1. What do you charge, and how often? (OQ-F1 — period mix)

- "Walk me through every fee you collect from one student in a year — tuition, admission, exams, anything else."
- For each: is it **monthly**, **per term**, or **one-time**? Does the amount differ by class?
- **Evidence to capture:** a redacted photo/copy of their fee register or one real invoice (every line, amounts visible, names hidden).
- *Why it matters:* decides whether all three period types carry real weight in v1 or one is decorative — and this structure literally becomes the seed data.

### 2. Discounts — who pays less, and how is it decided? (OQ-F2)

- "Does any student pay a different amount than the standard — siblings, hardship, staff children, scholarships?"
- How is the reduced amount tracked today — on the bill itself or a separate register?
- *Why it matters:* the provisional default is an invoice-level discount; per-family modeling is deferred. A partner with heavy sibling discounts pushes that boundary.

### 3. When someone doesn't pay, what actually happens? (OQ-F3 — arrears)

- "Show me a student who owed money from last term — where does that number live in your current bookkeeping? Does it appear on this term's bill?"
- *Why it matters:* the provisional default is display-only arrears (the defaulter report shows history; new invoices never auto-include it). Schools that roll arrears into the next bill need that surfaced now, not discovered in beta.

### 4. Part payments and receipts (OQ-F4)

- "Do parents ever pay half now, half later? How do you record that?"
- What does a parent accept as proof — a handwritten receipt, WhatsApp message, nothing?
- *Why it matters:* confirms the partial-payment display and the per-invoice share artifact (the WhatsApp-sent PDF/CSV) matches what parents actually accept.

### Close

- "If you issued fees for all classes next Monday, what would you do first in the app?" — the answer is the Phase B walkthrough script.
- Book the beta check-in: **beta at ≥2 schools** is the audit's success bar (Phase D); the partner is school #1.

## Canonical test-case template

Fill with the partner's real numbers — this becomes the `00012_fees.sql` seed and the ip2/E2E fixture (TD-10: real write paths, no shortcuts).

```
School:            [name]        Captured: [date]        By: [operator]
Academic year:     [label]

Fee heads (every recurring charge):
  name                        period (monthly|term|one_time)   default amount (PKR)
  [e.g. Monthly Tuition]      [monthly]                        [2500]
  [e.g. Admission Fee]        [one_time]                       [5000]
  [ … one row per real head ]

Assignments (only where a class differs from the default):
  head                        class                 amount (PKR)
  [ … rows, or "all classes at default" ]

Period conventions:
  Monthly due day:            [e.g. 10th, same day every month]
  Term labels:                [e.g. "Term 1"…"Term 3", or none if monthly-only]
  Issue timing:               [e.g. issued on the 1st, due the 10th]

Discounts in practice:        [none | per-student flat | per-family | describe]
Arrears behavior:             [display-only (default) | rolled into next invoice | describe]
Part payments:                [accepted | not accepted]; receipt = [handwritten | WhatsApp | other]
Parent-reach channel:         [WhatsApp with PDF/CSV artifact | other]

OQ decisions (close each in FEES.md after this file is filled):
  OQ-F1 period mix:           [answer]
  OQ-F2 discounts:            [answer]
  OQ-F3 arrears:              [answer]
  OQ-F4 partial payments:     [answer]
  Per-head invoices needed?   [yes → add student_fee_invoice_lines per AD-28 | no (default)]
```

## How the answers flow back

1. Paste the template's OQ decisions into [FEES.md](../05-features/FEES.md)'s open-questions table — each row moves from *provisional default* to *closed by partner evidence (date)*.
2. If the partner needs per-head invoices or family-level discounts, note it against **AD-28**'s registered v1 trade-off before Phase A starts — the registered extension path exists precisely for this.
3. The filled structure above is the input to Phase A's seed + fixtures and the Phase B walkthrough script.
4. #56 closes when this file's sign-off block is filled and the OQ table is updated. The **build** remains its own ticket (Phase A–D per FEES.md).

## Sign-off (the "partner signed up" record)

| | |
|---|---|
| School / principal | ______________________ |
| Conversation date | ______________________ |
| Kit sections completed | ☐ conversation ☐ template ☐ OQ decisions transferred to FEES.md |
