// Billing constants + math (AD-24 / F20). Canonical model:
// linear PKR 10 per student per month; annual = 10 monthly payments
// (2 months free) on every plan, packages included; custom = same rate.

import { z } from "zod";

export const PRICE_PER_STUDENT = 10;
export const TRIAL_DAYS = 30;
export const GRACE_DAYS = 10;
export const CURRENCY = "PKR";
/** Annual cycles bill 10 months for 12 (two months free — pricing OQ-P3: yes). */
export const ANNUAL_MONTHS_BILLED = 10;
export const MIN_SEATS = 1;
export const MAX_SEATS = 5000;

export const BILLING_CYCLES = ["monthly", "annual"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export interface PlanPreset {
  id: "starter" | "standard" | "growth";
  name: string;
  seats: number;
}

/** Package presets from PRICING_STRATEGY.md — prices are computed, never stored. */
export const PLAN_PRESETS: PlanPreset[] = [
  { id: "starter", name: "Starter", seats: 75 },
  { id: "standard", name: "Standard", seats: 150 },
  { id: "growth", name: "Growth", seats: 250 },
];

/** The billable amount for one cycle: seats × 10, ×10 months when annual. */
export function planPrice(seats: number, cycle: BillingCycle): number {
  const months = cycle === "annual" ? ANNUAL_MONTHS_BILLED : 1;
  return seats * PRICE_PER_STUDENT * months;
}

/** "PKR 25,000" */
export function formatPkr(amount: number): string {
  return `${CURRENCY} ${amount.toLocaleString("en-PK")}`;
}

/** Derived billing states (server computes; this mirrors for typing/UI). */
export const BILLING_STATES = [
  "trialing",
  "trial_grace",
  "active",
  "past_due",
  "blocked",
  "canceled",
  "none",
] as const;
export type BillingState = (typeof BILLING_STATES)[number];

export interface SchoolBillingStatus {
  school_id: string;
  state: BillingState;
  /** Days until the next transition (trial end, due date, or block). Null when N/A. */
  days_remaining: number | null;
  seats: number | null;
  billing_cycle: BillingCycle | null;
  price_per_student: number;
  grace_days: number;
  trial_ends_at: string | null;
  period_start: string | null;
  period_end: string | null;
  current_invoice: {
    id: string;
    amount: number;
    status: "pending" | "paid" | "void";
    due_date: string;
    period_start: string;
    period_end: string;
  } | null;
}

export interface SchoolInvoice {
  id: string;
  school_id: string;
  seats: number;
  billing_cycle: BillingCycle;
  period_start: string;
  period_end: string;
  amount: number;
  status: "pending" | "paid" | "void";
  due_date: string;
  paid_at: string | null;
  paid_amount: number | null;
  payment_method: string | null;
  note: string | null;
  created_at: string;
}

export const selectPlanSchema = z.object({
  seats: z
    .number()
    .int("Seats must be a whole number")
    .min(MIN_SEATS, `At least ${MIN_SEATS} student`)
    .max(MAX_SEATS, `At most ${MAX_SEATS} students — contact us for larger schools`),
  billing_cycle: z.enum(BILLING_CYCLES),
});
export type SelectPlanInput = z.infer<typeof selectPlanSchema>;

/** Transfer narration reference for MANUAL collection (issue #53): derived
 *  from the school + invoice so the operator can reconcile a bank transfer
 *  against the pending invoice (scripts/billing/pending.sh prints the same
 *  string). Short, uppercase, unambiguous for a bank app's reference field. */
export function paymentReference(schoolId: string, invoiceId: string): string {
  return `CP-${schoolId.slice(0, 8)}-${invoiceId.slice(0, 8)}`.toUpperCase();
}

/** Bank details for the "How to pay" block — sourced from platform env
 *  (web NEXT_PUBLIC_*, mobile EXPO_PUBLIC_*), never hardcoded per school.
 *  Undefined parts render the onboarding-contact fallback. */
export interface PaymentDetails {
  bank: string;
  title: string;
  account: string;
}
