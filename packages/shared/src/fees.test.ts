import { describe, expect, it } from "vitest";

import {
  feeInvoiceArtifact,
  feeInvoiceBadge,
  feeInvoiceBadgeLabel,
  monthlyPeriodKey,
  type FeeInvoiceRead,
} from "./fees";

const base = {
  status: "pending" as const,
  amount: 2500,
  paid_amount: 0,
  overdue_days: 0,
};

describe("feeInvoiceBadge (F21 derived — never stored)", () => {
  it("marks fully-paid invoices paid (derived from payments)", () => {
    expect(feeInvoiceBadge({ ...base, paid_amount: 2500 })).toBe("paid");
    expect(feeInvoiceBadge({ ...base, paid_amount: 3000 })).toBe("paid"); // overpay reads paid
  });

  it("marks partially-paid invoices partial while not past due", () => {
    expect(feeInvoiceBadge({ ...base, paid_amount: 1000 })).toBe("partial");
  });

  it("marks unpaid past-due invoices overdue (the defaulter row)", () => {
    expect(feeInvoiceBadge({ ...base, overdue_days: 5 })).toBe("overdue");
  });

  it("overdue wins over partial — a defaulter with a partial payment still reads overdue", () => {
    expect(feeInvoiceBadge({ ...base, paid_amount: 1000, overdue_days: 5 })).toBe("overdue");
  });

  it("pending when nothing paid and not past due", () => {
    expect(feeInvoiceBadge(base)).toBe("pending");
  });

  it("void is void regardless of payments", () => {
    expect(feeInvoiceBadge({ ...base, status: "void", paid_amount: 2500 })).toBe("void");
  });

  it("labels every badge", () => {
    for (const badge of ["paid", "partial", "pending", "overdue", "void"] as const) {
      expect(feeInvoiceBadgeLabel(badge)).toMatch(/^[A-Z][a-z]+$/);
    }
  });
});

describe("monthlyPeriodKey", () => {
  it("formats the calendar month with zero padding", () => {
    expect(monthlyPeriodKey(new Date(2027, 0, 15))).toBe("2027-01");
    expect(monthlyPeriodKey(new Date(2026, 11, 31))).toBe("2026-12");
  });
});

describe("feeInvoiceArtifact (parent share, #98)", () => {
  const invoice: FeeInvoiceRead = {
    id: "inv1",
    student_id: "s1",
    student_name: "Aisha Khan",
    class_id: "c1",
    class_name: "Grade 5 - A",
    period_key: "2027-01",
    issued_on: "2027-01-01",
    due_on: "2027-01-10",
    amount: 2500,
    paid_amount: 1000,
    status: "pending",
    overdue_days: 0,
  };

  it("carries every parent-relevant fact with the derived status", () => {
    const artifact = feeInvoiceArtifact(invoice, "Demo Valley School");
    expect(artifact.summary).toContainEqual({ label: "Student", value: "Aisha Khan" });
    expect(artifact.summary).toContainEqual({ label: "Balance", value: "1500.00 PKR" });
    expect(artifact.summary).toContainEqual({ label: "Status", value: "Partial" });
    expect(artifact.rows).toHaveLength(10);
    expect(artifact.filenameStem).toBe("fee-invoice-2027-01-Aisha-Khan");
  });

  it("reflects the defaulter state when overdue", () => {
    const artifact = feeInvoiceArtifact(
      { ...invoice, overdue_days: 5, paid_amount: 0 },
      "Demo Valley School",
    );
    expect(artifact.summary).toContainEqual({ label: "Status", value: "Overdue" });
    expect(artifact.summary).toContainEqual({ label: "Balance", value: "2500.00 PKR" });
  });
});
