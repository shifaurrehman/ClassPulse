# Pilot Onboarding Checklist

| | |
|---|---|
| **Status** | ✅ Written — Phase 7 (pilot readiness) |
| **Audience** | Operator onboarding the first real Schools |
| **Depends on** | [DEPLOYMENT.md](DEPLOYMENT.md), [PRICING_STRATEGY.md](../00-foundation/PRICING_STRATEGY.md) (AD-24) |
| **Feeds** | First pilot schools |

## Purpose

A run-through of the whole product on **production** before onboarding a real School — every step is a real flow (no seeded data), and each has a "must fail correctly" negative check where one exists. If any step fails, stop and fix before onboarding anyone.

**Production URLs:** web https://classpulse-web.vercel.app · mobile: Expo Go scanning the dev QR (mobile/.env points at cloud).

## Pre-flight (operator, once)

- [ ] `scripts/billing/pending.sh` with `DB_URL=<cloud>` runs clean (empty lists are fine)
- [ ] Mailpit **not** involved in production — invitation emails go via Resend to the account owner's inbox only, until a sending domain is verified
- [ ] You can sign in to https://classpulse-web.vercel.app/login

## The dogfood loop (~15 minutes)

1. **Principal signs up** on web (Create account) → lands on `/schools`, empty state visible
2. **Create a School** (name + your city's timezone) → dashboard renders; **trial banner: "Trial — 30 days left"** visible to every role
3. **Class + students**: create a class, add 2–3 students, enroll them
4. **Invite a teacher** (Teachers → Invite, use **your own Resend-account email**) →
   - [ ] email arrives in that inbox with one CTA link
   - [ ] negative: inviting the same email again while pending → "invitation is already pending"
5. **Teacher accepts** from the email link (sign in with the invited email first) → success screen → school appears in their switcher
6. **Assign the teacher** to the class (Teachers → Assign)
7. **Teacher on mobile** (Expo Go): sign in → school → class listed → **take attendance** (tap exceptions) → submitted badge
   - [ ] negative: second submission same day → "already submitted" read-only state
8. **Principal reviews**: attendance day view shows the class submitted with counts; open the session; **correct one record** with a note → audit line visible
9. **Billing**: Settings → Billing → choose a plan (e.g. Growth annual → **PKR 25,000** preview) → Confirm → pending invoice appears with a 10-day due date; banner switches to **"Payment overdue — blocked in 10 days"** after the due date (or immediately shows "Payment due" state)
10. **Operator records the payment**:
    ```bash
    DB_URL=<cloud-url> scripts/billing/pending.sh                       # find the invoice id
    DB_URL=<cloud-url> scripts/billing/record-payment.sh <id> bank_transfer "pilot"
    ```
    - [ ] banner clears on reload; attendance submissions work again
11. **Block path** (optional, on a throwaway school): let the trial lapse past 10 days (or rewind via SQL on a test school) → **blocked banner**, submissions rejected with the clear message, **all history still readable**, plan selection still possible, payment unblocks

## After the loop

- [ ] `DB_URL=<cloud> scripts/billing/pending.sh` — the dogfood school's invoice shows **paid**
- [ ] ip5/ip6 suites against cloud (they run automatically in the deploy pipeline; re-run manually if anything was touched)
- [ ] Delete nothing — the dogfood school can be renamed and reused as the demo school

## Known live constraints (tell pilots the truth)

| Constraint | Effect | Fix path |
|---|---|---|
| No sending domain | Invitation emails deliver **only to the operator's Resend inbox** | Purchase + verify a domain, then `supabase secrets set INVITATION_FROM_EMAIL=…` |
| No email reminders | Billing warnings are in-app banners only | Post-MVP (needs a scheduler) |
| Expo Go distribution | Teachers install Expo Go, then scan the QR | EAS standalone builds (post-MVP) |
