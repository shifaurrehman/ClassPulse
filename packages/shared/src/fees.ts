// School-side fees (F21 / AD-28). Types mirror the 00012_fees.sql schema and
// the fee_invoices_read RPC; the badge helper is the ONE derivation both
// platforms render — paid/partial/overdue are never stored (AD-28 rule:
// derive, never store).

export type FeePeriodType = "monthly" | "term" | "one_time";

export interface FeeHead {
  id: string;
  school_id: string;
  name: string;
  period: FeePeriodType;
  default_amount: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeeAssignment {
  id: string;
  school_id: string;
  fee_head_id: string;
  class_id: string;
  academic_year_id: string;
  amount: number;
  created_at: string;
  updated_at: string;
  head?: Pick<FeeHead, "id" | "name" | "period"> | null;
}

/** Row shape returned by the fee_invoices_read RPC (canonical #13). */
export interface FeeInvoiceRead {
  id: string;
  student_id: string;
  student_name: string;
  class_id: string | null;
  class_name: string | null;
  period_key: string;
  issued_on: string;
  due_on: string;
  amount: number;
  paid_amount: number;
  status: "pending" | "void";
  overdue_days: number;
}

/** The one rendered derivation — nothing here is stored server-side. */
export type FeeInvoiceBadge = "paid" | "partial" | "pending" | "overdue" | "void";

export function feeInvoiceBadge(invoice: {
  status: FeeInvoiceRead["status"];
  amount: number;
  paid_amount: number;
  overdue_days: number;
}): FeeInvoiceBadge {
  if (invoice.status === "void") return "void";
  if (invoice.paid_amount >= invoice.amount) return "paid";
  if (invoice.overdue_days > 0) return "overdue";
  if (invoice.paid_amount > 0) return "partial";
  return "pending";
}

/** Human label for a badge (web pills + mobile cards share it). */
export function feeInvoiceBadgeLabel(badge: FeeInvoiceBadge): string {
  switch (badge) {
    case "paid":
      return "Paid";
    case "partial":
      return "Partial";
    case "pending":
      return "Pending";
    case "overdue":
      return "Overdue";
    case "void":
      return "Void";
  }
}

/** Default period key for the issue form: the school-local calendar month. */
export function monthlyPeriodKey(today: Date): string {
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

// ---------------------------------------------------------------------------
// Parent share artifact (F21 Phase C, #98): one content builder both
// platforms render — web as CSV + PDF (download), mobile as CSV (share
// sheet). Parent-readable by design: who, what period, what's owed.

export interface InvoiceArtifact {
  /** Key/value summary block (PDF header; also the share text). */
  summary: Array<{ label: string; value: string }>;
  headers: string[];
  rows: string[][];
  filenameStem: string;
}

export function feeInvoiceArtifact(
  invoice: FeeInvoiceRead,
  schoolName: string,
): InvoiceArtifact {
  const balance = Math.max(Number(invoice.amount) - Number(invoice.paid_amount), 0);
  const badge = feeInvoiceBadgeLabel(feeInvoiceBadge(invoice));
  return {
    summary: [
      { label: "School", value: schoolName },
      { label: "Student", value: invoice.student_name },
      { label: "Class", value: invoice.class_name ?? "—" },
      { label: "Period", value: invoice.period_key },
      { label: "Status", value: badge },
      { label: "Issued", value: invoice.issued_on },
      { label: "Due", value: invoice.due_on },
      { label: "Amount", value: `${Number(invoice.amount).toFixed(2)} PKR` },
      { label: "Paid", value: `${Number(invoice.paid_amount).toFixed(2)} PKR` },
      { label: "Balance", value: `${balance.toFixed(2)} PKR` },
    ],
    headers: ["Item", "Detail"],
    rows: [
      ["School", schoolName],
      ["Student", invoice.student_name],
      ["Class", invoice.class_name ?? "—"],
      ["Period", invoice.period_key],
      ["Status", badge],
      ["Issued on", invoice.issued_on],
      ["Due on", invoice.due_on],
      ["Amount (PKR)", Number(invoice.amount).toFixed(2)],
      ["Paid (PKR)", Number(invoice.paid_amount).toFixed(2)],
      ["Balance (PKR)", balance.toFixed(2)],
    ],
    filenameStem: `fee-invoice-${invoice.period_key}-${invoice.student_name.replace(/\s+/g, "-")}`,
  };
}
