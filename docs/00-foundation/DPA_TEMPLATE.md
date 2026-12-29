# ClassPulse — Data Processing Agreement (template)

| | |
|---|---|
| **Status** | ✅ Template — completed per school on request (issue #46) |
| **Audience** | School administrators asking for a formal DPA |
| **Basis** | Schema + `docs/06-security/SECURITY_MODEL.md` + `docs/08-delivery/DEPLOYMENT.md` (as-built 2026-12-17) |

One page by design: fill in the bracketed fields, sign, and return. The
sub-processor list and security measures below describe the production system
exactly — do not edit them without changing the system first.

## 1. Parties

This agreement is between **[School / tuition centre legal name]**
("the School", the **controller**) and **Shifa Ur Rehman, operator of
ClassPulse** ("the Processor").

Effective date: **[date]** · Term: the duration of the School's ClassPulse
subscription (including trial and grace periods).

## 2. Subject matter

The Processor operates the ClassPulse attendance service. On the School's
behalf and instructions, the Processor processes: staff account names and
email addresses; the school's class structure; **student full names and class
enrollments (no other student data is collected)**; attendance marks and their
correction audit trail; and billing records. The School is responsible for the
lawfulness of the data it enters and for the accuracy of that data.

## 3. Sub-processors

| Sub-processor | Purpose | Location |
|---|---|---|
| Supabase (Supabase, Inc.) | Database, authentication (including password-reset email), file storage | ap-south-1 — Mumbai, India (cross-border from Pakistan) |
| Vercel (Vercel, Inc.) | Web application hosting | Global CDN |
| Resend (Resend, Inc.) | Transactional email delivery (teacher invitations) | US / EU |

The School's data is hosted in **ap-south-1 (Mumbai, India)**. The Processor
will notify the School before adding or replacing a sub-processor.

## 4. Security measures

- **Tenant isolation by row-level security:** the database denies access by
  default; every query is checked against school membership before any row is
  returned or written (SECURITY_MODEL invariant S-2).
- **Encrypted transport:** all traffic over TLS (S-1, server-anchored identity).
- **Password storage:** salted hashes only, by the authentication provider.
- **Privileged access:** service keys are confined to a server-side secrets
  vault; no client application can issue administrative actions (S-4).
- **Integrity tables** (attendance, memberships, billing) have no direct client
  write path — changes occur only through audited, transactional routines (S-5).
- **Backups:** the production database runs on Supabase's managed platform;
  its backup arrangement (plan entitlement and the point-in-time-recovery
  decision) is confirmed and recorded on the public-launch checklist.

## 5. Data subject rights & deletion

The School handles requests from its staff, students, and guardians directly;
the Processor assists on request. The School's data can be exported (CSV/PDF)
at any time. On termination or documented request, the School's data is
deleted; billing records are retained only as long as accounting requires.
Requests: **shifaurrehman2006@gmail.com**.

## 6. Audit & breach handling

The Processor will notify the School of any confirmed security breach
affecting its data without undue delay, and will assist a reasonable security
review of the service during the term.
