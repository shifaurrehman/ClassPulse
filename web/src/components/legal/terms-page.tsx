import Link from "next/link";

import {
  ANNUAL_MONTHS_BILLED,
  GRACE_DAYS,
  PRICE_PER_STUDENT,
  TRIAL_DAYS,
} from "@classpulse/shared";

import { LegalSection, LegalShell, type LegalSection as Section } from "@/components/legal/legal-shell";

/** Public terms of service (issue #46). The billing ladder (trial → grace →
 *  submissions blocked; reads never blocked; instant unblock on payment) is
 *  the mandatory disclosure — it mirrors 00011_billing.sql and the constants
 *  in @classpulse/shared exactly. Commercial terms match
 *  docs/00-foundation/PRICING_STRATEGY.md (AD-24: no proration). */

const CONTACT_EMAIL = "shifaurrehman2006@gmail.com" as const;

const SECTIONS: Section[] = [
  {
    heading: "The service",
    paragraphs: [
      "ClassPulse records daily student and teacher attendance for schools and tuition centres, through a web app for principals and a mobile app for principals and teachers. One account can belong to more than one school, with a different role in each. The principal who creates a school workspace owns it and invites its teachers.",
    ],
  },
  {
    heading: "Your account & your data",
    paragraphs: [
      "Keep your password secure; you are responsible for activity under your account. Each school is responsible for the accuracy of the student, class, and staff information it enters, and for only recording data it has the right to hold. Teachers' access is granted and revoked by their school's principal.",
    ],
  },
  {
    heading: "The free trial",
    paragraphs: [
      `Every school starts with a ${TRIAL_DAYS}-day free trial. No payment card is required, and no invoice is raised during the trial.`,
    ],
  },
  {
    heading: "What happens if a plan isn't paid",
    bullets: [
      `When the trial ends without a paid plan, the school enters a ${GRACE_DAYS}-day grace period with a visible countdown.`,
      "If the grace period also passes, the school is blocked — but only new attendance submissions are blocked. Marking the roll is disabled until a payment is recorded.",
      "Everything else keeps working while blocked: attendance history, reports, exports, and every management screen remain fully readable and usable.",
      "The block lifts immediately once your payment is recorded.",
    ],
    paragraphs: [
      "This is the service's designed behavior, disclosed here so it never comes as a surprise.",
    ],
  },
  {
    heading: "Plans & payment",
    paragraphs: [
      `Every plan is PKR ${PRICE_PER_STUDENT} per student per month — the packages and worked examples are on our pricing page. Plans are billed monthly, or annually (pay for ${ANNUAL_MONTHS_BILLED} months, use for 12).`,
      "Invoices carry a due date and are paid by bank transfer or cash; once payment is received we record it against the invoice and your school unblocks immediately. Changing plans starts a fresh billing period — unused time isn't prorated.",
    ],
  },
  {
    heading: "Your data, export & termination",
    paragraphs: [
      "You can export attendance and roster data to CSV or PDF at any time from the Reports screen. You can stop using ClassPulse at any time; export whatever you need before terminating. On request, we delete a school's data after termination.",
    ],
  },
  {
    heading: "The service & changes to it",
    paragraphs: [
      "The service is provided as-is. We may improve or change features; material changes to pricing or to these terms are posted on this page and on our pricing page — with a revised effective date on this page — before they take effect. We do not guarantee uninterrupted service and, to the extent permitted by law, we are not liable for indirect or consequential losses.",
    ],
  },
  {
    heading: "Governing law",
    paragraphs: ["These terms are governed by the laws of Pakistan."],
  },
  {
    heading: "Contact",
    paragraphs: [`Questions about these terms: ${CONTACT_EMAIL}.`],
  },
];

export function TermsPage() {
  return (
    <LegalShell eyebrow="Legal" title="Terms of service" updated="29 December 2026">
      {SECTIONS.map((section) => (
        <LegalSection key={section.heading} {...section} />
      ))}
      <p className="border-t border-line pt-6 text-[13px] text-ink-secondary">
        Plan prices and worked examples:{" "}
        <Link
          href="/pricing"
          className="font-semibold text-brand-text transition-colors hover:underline"
        >
          ClassPulse pricing
        </Link>
        .
      </p>
    </LegalShell>
  );
}
