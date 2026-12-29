import { GRACE_DAYS } from "@classpulse/shared";

import { LegalSection, LegalShell, type LegalSection as Section } from "@/components/legal/legal-shell";

/** Public privacy policy (issue #45). Every claim is fact-sourced from the
 *  schema (migrations 00002–00011), docs/06-security/SECURITY_MODEL.md, and
 *  docs/08-delivery/DEPLOYMENT.md — no aspirational statements. Numbers
 *  derive from @classpulse/shared billing constants. */

const CONTACT_EMAIL = "shifaurrehman2006@gmail.com" as const;

const SECTIONS: Section[] = [
  {
    heading: "Who we are",
    paragraphs: [
      "ClassPulse is a school attendance service operated by Shifa Ur Rehman (\"we\", \"us\"). Schools and tuition centres use it to record daily student and teacher attendance. The school that signs up decides which staff members and students are entered into its workspace.",
    ],
  },
  {
    heading: "What we collect",
    bullets: [
      "Accounts: your display name and email address. Passwords are stored only as salted hashes by our authentication provider (Supabase Auth) — never in plain text.",
      "School workspaces: school name, timezone, academic years, classes, teacher assignments, and teacher invitations.",
      "Students: each student's full name and class enrollment — nothing else. ClassPulse never asks for or stores guardian contacts, home addresses, dates of birth, photographs, or any other sensitive category.",
      "Attendance: one present / late / absent mark per student per class session, plus teacher attendance. Corrections keep an audit trail — who corrected, when, and an optional note.",
      "Billing records: your plan, seat count, billing cycle, invoice amounts, statuses, and due dates, plus the payment note recorded when an invoice is settled.",
      "Transactional email: teacher invitations, delivered through Resend; password-reset emails, delivered by our authentication provider (Supabase Auth).",
    ],
  },
  {
    heading: "Where your data lives",
    paragraphs: [
      "ClassPulse's production database, authentication, and storage run on Supabase in the ap-south-1 region (Mumbai, India) — your data is therefore stored outside Pakistan, and you should treat it as a cross-border transfer. The web application is served by Vercel from its global network; teacher-invitation email is delivered by Resend, and password-reset email by Supabase Auth. No other third party receives your data.",
    ],
  },
  {
    heading: "Why we hold it",
    paragraphs: [
      "Only to operate the service you signed up for: recording and reviewing attendance, managing your school's classes and staff access, sending invitations, and billing your subscription. We do not use school or student data for advertising, profiling, or any purpose outside the service, and the site sets no advertising or analytics-tracking cookies.",
    ],
  },
  {
    heading: "How it's protected",
    bullets: [
      "Every school's data is isolated by row-level security: the database denies access by default, and every query is checked against your school's membership before any row is returned or written.",
      "All traffic between you and the service is encrypted in transit (TLS).",
      "Privileged keys live only in a server-side secrets vault — nothing running in your browser or on your teachers' phones can issue administrative actions.",
      "Integrity-critical records (attendance, memberships, billing) have no direct client write path at all; they change only through audited, transactional server routines.",
      "The production database runs on Supabase's managed platform; confirming and recording its backup arrangement is a required gate on our public-launch checklist, and you can additionally export your school's full attendance and roster data at any time (see below).",
    ],
  },
  {
    heading: "Retention, export & deletion",
    paragraphs: [
      `We keep a school's data for as long as its workspace is active (including the ${GRACE_DAYS}-day grace period after a trial or period ends), and billing records for as long as accounting requires. Principals can export attendance and roster data to CSV or PDF at any time from the Reports screen — no request needed.`,
      `To delete a school's data, or your own account, contact us at ${CONTACT_EMAIL}. We action deletion requests promptly and confirm by email.`,
    ],
  },
  {
    heading: "Sharing & sub-processors",
    paragraphs: [
      "We do not sell your data and do not share it with advertisers or data brokers. It is processed only by our sub-processors: Supabase (database, authentication and password-reset email, storage — ap-south-1, Mumbai), Vercel (web application hosting), and Resend (invitation email delivery). If a sub-processor changes, this page is updated first.",
    ],
  },
  {
    heading: "Your school's role",
    paragraphs: [
      "The school or tuition centre that signs up decides what is entered and who gets access. In data-protection terms, the school is the controller of its students' data and ClassPulse acts as the processor, following the school's instructions. If your school needs a formal data processing agreement, we provide a one-page DPA on request.",
    ],
  },
  {
    heading: "Regulatory context",
    paragraphs: [
      "Pakistan's Personal Data Protection Bill remains in draft and no general data-protection law is currently in force there (as of December 2026). The practices on this page are our published commitment regardless of the legal requirement.",
    ],
  },
  {
    heading: "Contact",
    paragraphs: [`Questions or requests about this policy, including deletion requests: ${CONTACT_EMAIL}.`],
  },
];

export function PrivacyPage() {
  return (
    <LegalShell eyebrow="Privacy" title="Privacy policy" updated="29 December 2026">
      {SECTIONS.map((section) => (
        <LegalSection key={section.heading} {...section} />
      ))}
    </LegalShell>
  );
}
