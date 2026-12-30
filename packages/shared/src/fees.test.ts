import { describe, expect, it } from "vitest";

import { feeInvoiceBadge, feeInvoiceBadgeLabel, monthlyPeriodKey } from "./fees";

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
