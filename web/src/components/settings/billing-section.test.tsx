// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({ rpc: vi.fn(), from: vi.fn() }),
}));

const mockStatus = vi.fn();
const mockInvoices = vi.fn();
vi.mock("@/lib/api", () => ({
  useBillingStatus: () => mockStatus(),
  useInvoices: () => mockInvoices(),
}));

const mockPaymentDetails = vi.fn();
vi.mock("@/lib/payment-config", () => ({
  getPaymentDetails: () => mockPaymentDetails(),
}));

import { BillingSection } from "./billing-section";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";
const base = {
  school_id: SCHOOL_ID,
  days_remaining: 30,
  seats: 250,
  billing_cycle: "monthly" as const,
  price_per_student: 10,
  grace_days: 10,
  trial_ends_at: "2027-01-13",
  period_start: "2026-12-14",
  period_end: "2027-01-13",
};

function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("BillingSection (AD-24)", () => {
  it("shows the trial countdown during trialing", () => {
    mockStatus.mockReturnValue({ data: { ...base, state: "trialing", seats: null, billing_cycle: null, current_invoice: null } });
    mockInvoices.mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<BillingSection schoolId={SCHOOL_ID} role="principal" />);
    expect(screen.getByText(/Trial — 30 days left/)).toBeInTheDocument();
    expect(screen.getByText("Choose a plan")).toBeInTheDocument();
  });

  it("shows the blocked state and the pending invoice", () => {
    mockStatus.mockReturnValue({
      data: {
        ...base,
        state: "blocked",
        days_remaining: 0,
        current_invoice: {
          id: "inv1", amount: 2500, status: "pending", due_date: "2026-12-24",
          period_start: "2026-12-14", period_end: "2027-01-13",
        },
      },
    });
    mockInvoices.mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<BillingSection schoolId={SCHOOL_ID} role="teacher" />);
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText(/Attendance submission blocked — payment pending/)).toBeInTheDocument();
    expect(screen.getByText("PKR 2,500")).toBeInTheDocument();
    // teachers cannot change plans
    expect(screen.queryByText("Confirm plan")).not.toBeInTheDocument();
  });

  it("previews the annual price (2 months free) for the selected plan", () => {
    mockStatus.mockReturnValue({ data: { ...base, state: "trialing", seats: null, billing_cycle: null, current_invoice: null } });
    mockInvoices.mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<BillingSection schoolId={SCHOOL_ID} role="principal" />);
    expect(screen.getByText("PKR 750")).toBeInTheDocument(); // 75 seats, monthly default
  });

  it("lists invoices with status badges", () => {
    mockStatus.mockReturnValue({ data: { ...base, state: "active", days_remaining: 30, current_invoice: null } });
    mockInvoices.mockReturnValue({
      data: [
        {
          id: "inv1", school_id: SCHOOL_ID, seats: 250, billing_cycle: "monthly" as const,
          period_start: "2026-12-14", period_end: "2027-01-13", amount: 2500,
          status: "paid" as const, due_date: "2026-12-24", paid_at: "2026-12-20",
          paid_amount: 2500, payment_method: "bank_transfer", note: null, created_at: "2026-12-14",
        },
      ],
      isLoading: false,
    });
    renderWithProviders(<BillingSection schoolId={SCHOOL_ID} role="principal" />);
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText(/bank transfer/)).toBeInTheDocument();
    // appears in the plan preview AND the invoice row
    expect(screen.getAllByText("PKR 2,500").length).toBe(2);
  });

  it("shows how to pay on the pending invoice when bank details are configured (#53)", () => {
    mockPaymentDetails.mockReturnValue({
      bank: "Meezan Bank",
      title: "ClassPulse Collections",
      account: "PK00MEZN0000000000123456",
    });
    mockStatus.mockReturnValue({
      data: {
        ...base,
        state: "past_due",
        days_remaining: 5,
        current_invoice: {
          id: "inv1", amount: 2500, status: "pending", due_date: "2026-12-24",
          period_start: "2026-12-14", period_end: "2027-01-13",
        },
      },
    });
    mockInvoices.mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<BillingSection schoolId={SCHOOL_ID} role="principal" />);
    expect(screen.getByText("How to pay")).toBeInTheDocument();
    expect(screen.getByText("Meezan Bank · ClassPulse Collections")).toBeInTheDocument();
    expect(screen.getByText("PK00MEZN0000000000123456")).toBeInTheDocument();
    // Reconciliation reference derived from school + invoice ids.
    expect(screen.getByText("CP-EE1F0EBB-INV1")).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp the transfer receipt/i)).toBeInTheDocument();
  });

  it("falls back to the onboarding contact when bank details are unset (#53)", () => {
    mockPaymentDetails.mockReturnValue(null);
    mockStatus.mockReturnValue({
      data: {
        ...base,
        state: "past_due",
        days_remaining: 5,
        current_invoice: {
          id: "inv1", amount: 2500, status: "pending", due_date: "2026-12-24",
          period_start: "2026-12-14", period_end: "2027-01-13",
        },
      },
    });
    mockInvoices.mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<BillingSection schoolId={SCHOOL_ID} role="principal" />);
    expect(screen.getByText(/will share bank details during onboarding/i)).toBeInTheDocument();
    // The reference still renders — reconciliation works even pre-config.
    expect(screen.getByText("CP-EE1F0EBB-INV1")).toBeInTheDocument();
    expect(screen.queryByText("Meezan Bank")).not.toBeInTheDocument();
  });
});
