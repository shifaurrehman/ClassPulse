// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import type { FeeInvoiceRead, SchoolClass } from "@classpulse/shared";

// F21 Phase B (#97): component states for the invoices card — derived badges,
// the defaulters view, and the record-payment dialog's RPC contract.

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockInvoices = vi.fn();
vi.mock("@/lib/api", () => ({
  useFeeInvoices: (_sid: string, filters?: { periodKey?: string; classId?: string }) =>
    mockInvoices(filters),
  useFeeHeads: () => ({ data: [], isLoading: false, error: null }),
  useFeeAssignments: () => ({ data: [], isLoading: false, error: null }),
}));

const mockRpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({ rpc: mockRpc, from: vi.fn() }),
}));

import { FeesInvoicesCard } from "./fees-invoices-card";
import { RecordPaymentDialog } from "./record-payment-dialog";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";
const CLASSES: SchoolClass[] = [
  {
    id: "c1",
    school_id: SCHOOL_ID,
    academic_year_id: "y1",
    name: "Grade 5 - A",
    archived_at: null,
    created_at: "",
    updated_at: "",
  },
];

function invoice(partial: Partial<FeeInvoiceRead>): FeeInvoiceRead {
  return {
    id: "inv1",
    student_id: "s1",
    student_name: "Aisha Khan",
    class_id: "c1",
    class_name: "Grade 5 - A",
    period_key: "2027-01",
    issued_on: "2027-01-01",
    due_on: "2027-01-10",
    amount: 2500,
    paid_amount: 0,
    status: "pending",
    overdue_days: 0,
    ...partial,
  };
}

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FeesInvoicesCard schoolId={SCHOOL_ID} schoolName="Demo Valley School" classes={CLASSES} canRecord />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("FeesInvoicesCard (#97)", () => {
  it("renders derived badges: pending, partial, paid, overdue with days", () => {
    mockInvoices.mockReturnValue({
      data: [
        invoice({ id: "a" }),
        invoice({ id: "b", paid_amount: 1000 }),
        invoice({ id: "c", paid_amount: 2500 }),
        invoice({ id: "d", overdue_days: 6 }),
      ],
      isLoading: false,
      error: null,
    });
    renderCard();

    expect(screen.getAllByText("Pending").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Partial").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Paid").length).toBeGreaterThan(1); // badge + column header
    expect(screen.getByText("Overdue · 6d")).toBeInTheDocument();
    // header summary: 4 shown, outstanding = 2500 + 1500 + 0 + 2500
    expect(screen.getByText("PKR 6,500")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument(); // overdue count in the header
  });

  it("the Defaulters view shows only past-due rows with the honest empty state otherwise", async () => {
    mockInvoices.mockReturnValue({
      data: [invoice({ id: "a" }), invoice({ id: "d", overdue_days: 3 })],
      isLoading: false,
      error: null,
    });
    const first = renderCard();

    await userEvent.click(screen.getByRole("tab", { name: "Defaulters" }));
    expect(screen.getByText("Aisha Khan")).toBeInTheDocument(); // the overdue row
    expect(screen.queryByText("Record payment")).toBeInTheDocument(); // still recordable

    first.unmount();
    mockInvoices.mockReturnValue({
      data: [invoice({ id: "a" })],
      isLoading: false,
      error: null,
    });
    renderCard();
    await userEvent.click(screen.getByRole("tab", { name: "Defaulters" }));
    expect(screen.getByText(/No defaulters/i)).toBeInTheDocument();
  });

  it("paid and void rows offer no record action", () => {
    mockInvoices.mockReturnValue({
      data: [
        invoice({ id: "c", paid_amount: 2500 }),
        invoice({ id: "v", status: "void" }),
      ],
      isLoading: false,
      error: null,
    });
    renderCard();

    expect(screen.getAllByText("Paid").length).toBeGreaterThan(1);
    expect(screen.getByText("Void")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record payment" })).not.toBeInTheDocument();
  });
});

describe("RecordPaymentDialog (#97)", () => {
  function renderDialog(inv: FeeInvoiceRead) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <RecordPaymentDialog
          schoolId={SCHOOL_ID}
          invoice={inv}
          open
          onOpenChange={() => {}}
        />
      </QueryClientProvider>,
    );
  }

  it("pre-fills the balance and submits the RPC contract", async () => {
    const inv = invoice({ paid_amount: 1000 });
    mockRpc.mockResolvedValue({ data: { paid_amount: 2500 }, error: null });
    renderDialog(inv);

    // balance 1500 of 2500 in the description
    expect(screen.getByText(/balance PKR 1,500 of PKR 2,500/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Amount/i)).toHaveValue(1500);

    await userEvent.click(screen.getByRole("button", { name: "Record payment" }));
    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith("record_fee_payment", {
        p_school_id: SCHOOL_ID,
        p_invoice_id: "inv1",
        p_amount: 1500,
        p_paid_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        p_method: "cash",
        p_note: null,
      }),
    );
  });

  it("refuses non-positive amounts client-side", async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    renderDialog(invoice({}));

    await userEvent.clear(screen.getByLabelText(/Amount/i));
    await userEvent.type(screen.getByLabelText(/Amount/i), "0");
    await userEvent.click(screen.getByRole("button", { name: "Record payment" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/greater than zero/i)),
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
