# Play Store Public Listing — draft assets (#52)

**Status:** 🕘 draft (copy + form answers ready to paste) — submission is gated on #48's
closed-testing clock (12 testers × 14 days). Everything here follows the public-claims
discipline (RE_LAUNCH_READINESS §7.5): every sentence claims only what is shipped and
deployed, and anything not yet verifiable carries an explicit gate in §8.

Sources this copy is derived from (update together, per the glossary-wins rule):

- Landing voice/value props — `web/src/components/landing/landing-page.tsx`
- Pricing literals — `packages/shared/src/billing.ts` (`PRICE_PER_STUDENT = 10`, `TRIAL_DAYS = 30`)
- Data practices — `web/src/components/legal/privacy-page.tsx` (published 2026-12-29)
- Shipped surface — `docs/09-future/PRODUCT_REAUDIT_2026-12-30.md` (all code-side blockers shipped)

## 1. Store identity

| Field | Value | Limit |
|---|---|---|
| App name | `ClassPulse: School Attendance` | 30 ✓ (29) |
| Category | Education | — |
| Contact email | `shifaurrehman2006@gmail.com` (`SUPPORT_EMAIL` in `packages/shared/src/constants.ts`) | — |
| Website | `https://classpulse-web.vercel.app` | — |
| Privacy policy URL | `https://classpulse-web.vercel.app/privacy` | required |

## 2. Short description

Primary (74 / 80):

> Daily roll call in seconds, live dashboards, audit-ready reports and fees.

Alternates if Play's counter or a later pivot demands it:

- (68) `Attendance your teachers will actually submit. Set up in 15 minutes.` — brand hook first; use if fees wording ever drifts.
- (80) `Roll call in seconds. Live dashboards, reports and fee tracking for your school.` — exactly at the limit; risky if the field trims.

## 3. Full description (1,537 / 4,000)

```text
ClassPulse is school attendance your teachers will actually submit — and the dashboard that lets you see every class, every day.

FOR TEACHERS
• Roll call in seconds: open your class and tap through the roster
• Works on any Android phone — no special hardware, no training
• Every submission is timestamped and locked

FOR PRINCIPALS AND SCHOOL HEADS
• Watch the school day fill in, class by class
• Catch at-risk students early with built-in trend views
• Correct mistakes with a full audit trail — who, when, why
• Track teacher attendance too
• Export audit-ready CSV and PDF reports, scoped by class or student

FEES BUILT IN
• Set up your school's fee structure and issue invoices by class
• Record payments, track balances and follow up defaulters
• Share a fee notice or receipt as PDF/CSV straight to WhatsApp

SET UP IN 15 MINUTES
Create your school, add classes and students, invite your teachers. No training sessions, no IT department. A 30-day free trial starts automatically — no card required. After the trial, PKR 10 per student per month.

HOW ACCESS WORKS
Your school's principal signs up and sends invitations — teachers accept the invitation and see only their own classes. Every school's data is isolated and protected by row-level security; ClassPulse stores student names and attendance marks only — no photos, addresses or guardian contacts. See our privacy policy for details: https://classpulse-web.vercel.app/privacy

ClassPulse also runs in any browser at classpulse-web.vercel.app — same account, same data.
```

## 4. Data safety form — draft answers

Mapped 1:1 from the published privacy policy; keep in sync with it (C1 discipline).
Play does not count sub-processors acting on our behalf (Supabase, Vercel, Resend) as
"sharing", so the sharing section is **no** for all types.

| Play question | Answer | Notes |
|---|---|---|
| Collects Personal info → Name | **Yes** | Display name (accounts) and student full names (rosters). Purpose: app functionality. Required. |
| Collects Personal info → Email | **Yes** | Purposes: app functionality, account management (invitations, password resets). Required. |
| Collects App activity → Other actions | **Yes** | Attendance marks (present/late/absent + audit notes) and fee/billing records (plan, invoice amounts, payment note). Purpose: app functionality. Required. |
| Collects Financial info | **No** | No payment methods are collected in-app; subscriptions are settled by bank transfer off-app (§8 gate on #71). |
| All other data types (location, photos, contacts, health, …) | **No** | Privacy policy: "no guardian contacts, home addresses, dates of birth, photographs, or any other sensitive category." |
| Data shared | **No** | No sale, no advertising, no third-party sharing; sub-processors only. |
| Encrypted in transit | **Yes** | TLS everywhere (privacy §"How it's protected"). |
| Users can request data deletion | **Yes** | Via `SUPPORT_EMAIL`; documented on the privacy page. |
| Account-deletion web link | `https://classpulse-web.vercel.app/privacy` | Play requires a URL for apps with account creation; the privacy page documents the deletion path. If a dedicated `/delete-account` route ever ships (#58 register), swap the link. |

## 5. Content rating questionnaire (IARC) — draft answers

| Question | Answer |
|---|---|
| App category | Educational |
| Shares user-generated content publicly / in-app social features | No — exports (CSV/PDF) leave via the OS share sheet; there is no in-app feed, chat or profile |
| Violence, gambling, controlled substances, nudity/sexual content, offensive material | No, all |
| App directed at children | No — users are school staff (see §6) |
| Expected rating | **Everyone** |

## 6. Target audience & categorization

- Target age group: **18+** (teachers, principals, vice principals). Not enrolled in
  Families/Designed for Families.
- Store category: **Education**. Tags: `school`, `attendance`, `teachers`.

## 7. Screenshots & graphics — plan (deferred)

Capture only from a **production-signed build** after #93's consolidated EAS release, so
store images match what teachers actually receive (the #74 lesson: preview artifacts
must embed production config). Store listings take one theme — use **light mode**
(Warm Alabaster, primary) on the same device/frame set for all shots.

| Asset | Spec | Shot |
|---|---|---|
| Phone screenshots (min 2, max 8) | 9:16, ≤ 3840 px, PNG/JPEG | 1. Teacher roll-call roster mid-submit (Grade 5 - A, statuses mixed) · 2. Principal dashboard — day filling in · 3. At-risk students / report drill-down · 4. Fees — defaulters tab · 5. Invoice share sheet over WhatsApp |
| Feature graphic | 1024 × 500 | Day-at-a-glance dashboard hero (Ivy Emerald per design system) |
| App icon | 512 × 512 PNG | Existing Expo icon (`mobile/app.json` → `icon`) |

## 8. Claims register — deliberately not claimed yet

Each row is a sentence we could add once its gate closes (the §7.5 discipline: no
public claim ahead of what the deployed system does).

| Potential claim | Blocking gate | Activate when |
|---|---|---|
| "Invitations arrive in your teachers' inboxes" | #41 — sending domain not verified; invitations currently reach only the operator's own inbox | `INVITATION_FROM_EMAIL` set from a verified domain; a live invite delivered to an external inbox |
| "Pay invoices by bank transfer — details on the invoice" | #71/#93 — bank env vars unset; "How to pay" shows placeholders | Bank details set + web/mobile redeployed; a live invoice inspected |
| "Get help on WhatsApp" | #49/#93 — support channel env-gated | WhatsApp Business number active + in-app get-help surfaces live |
| "Your data is backed up" | #94 — Supabase Pro/PITR decision pending | Backups enabled and recorded (also closes the privacy-page gate sentence) |
| Urdu listing / description | #57 — Urdu go/no-go deferred to pilot data | Register trigger fires (#58) |

## 9. Follow-ups when the listing goes live

1. Production-access request after #48's 12-tester × 14-day requirement completes.
2. Swap the install page's primary CTA to the Play link, keep the APK fallback
   (#52 item 4 → #44; a code change, tracked there — not part of this draft).
3. If store builds pin `runtimeVersion` (DEPLOYMENT.md note), write the OTA/updates
   policy line into this doc.
