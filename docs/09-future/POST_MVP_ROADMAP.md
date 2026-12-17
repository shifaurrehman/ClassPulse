# Post-MVP Roadmap

| | |
|---|---|
| **Status** | ✅ Written (living document — revisit after pilot feedback) |
| **Audience** | Product owner, developers |
| **Depends on** | [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md) (D01–D12 register), [PRICING_STRATEGY.md](../00-foundation/PRICING_STRATEGY.md), [PILOT_CHECKLIST.md](../08-delivery/PILOT_CHECKLIST.md) |
| **Feeds** | — |

Everything below is 🔜 **post-MVP** by definition. Sequencing is a recommendation, not a commitment; the pilot dogfood loop (PILOT_CHECKLIST) is the intended re-prioritizer. Each item names the register entry it lifts.

## Near term — unblock real usage

| Item | Lifts | Sketch |
|---|---|---|
| **Sending domain + verified sender** | AD-23 tail, billing reminders | Purchase a domain, verify in Resend, `supabase secrets set INVITATION_FROM_EMAIL=…` — invitations then reach arbitrary inboxes (today only the account owner's). Prerequisite for any email feature. |
| **EAS store builds** | scaffolded, never run | `eas.json` profiles exist (`development` / `preview` / `production`); first run needs `eas login`, then internal testing tracks before store review. |
| **Bulk CSV import** (students/classes) | D12 | Onboarding more than a handful of students by hand is the first wall a real school hits. Parse client-side, create via existing RPC/write paths; keep RLS as the enforcer. |
| **Fees & invoices for schools** | D02 | Today billing is the SaaS's own subscription (AD-24). A school-side fees module (fee structures, student invoices, payments) is the natural commercial extension — manual collection first, mirroring AD-24's stance. **Spec merged (F21, issue #56, AD-28): [05-features/FEES.md](../05-features/FEES.md)** — build in the 90-day window; design-partner school validates OQ-F1…F4 before the migration. |

## Mid term — deepen the daily workflow

| Item | Lifts | Sketch |
|---|---|---|
| **Payment gateway** | D01 remainder | Automate what `record-payment.sh` does today; webhook → invoice paid → instant unblock. Keep the manual path as fallback. |
| **Scheduled reminders (email)** | TD-09 | Billing and low-attendance digests need a scheduler (Supabase cron/pg_cron or GitHub Actions schedule calling an edge function). |
| **Timetables** | D06 | Time-of-day scheduling for classes; feeds "today's classes" and expected-session counts (would replace the AD-26 school-days proxy — see TD-04). |
| **Parent/student access** | D03/D04 | Interim: the single-student PDF/CSV from reports (AD-26) is the shareable artifact. Real portals need new roles, scoped reads, and a product decision on what parents see. |
| **Messaging / announcements** | D07 | Principal → teachers; school → parents once D03 lands. |
| **Push notifications** | D08 | Needs EAS + expo-notifications; pairs with reminders. |

## Far term — scale and breadth

| Item | Lifts | Sketch |
|---|---|---|
| **Exams & grading** | D05 | Attendance is the only recorded activity today; grading brings term/year structures and its own report family. |
| **Advanced analytics** | D11 remainder | F13/F14/F18 shipped trends, dashboards, and the report suite; what remains is *predictive* work (risk scoring, intervention tracking) — not more tables. |
| **Multiple campuses** | D09 | Campus entity above School; tenant model already isolates by school_id, so this is modeling + UI, not a rewrite. |
| **Offline attendance sync** | D10 | Deliberately honest-online today (NFR-COMP-01); a queue-and-sync draft model is the sketch if pilot demand is real. |

## Registered cuts to revisit

- Mobile PDF export (AD-25) — mobile reports share CSV; revisit if parents/students become mobile users.
- Mobile appearance toggle (AD-25) — mobile follows the system theme.
- Teacher-attendance correction RPC (AD-19) — no v1 correction path for teacher attendance.
