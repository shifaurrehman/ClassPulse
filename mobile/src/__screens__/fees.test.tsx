import { fireEvent, render, waitFor } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

// F21 Phase C (#98): the principal runs the whole fee workflow on mobile —
// structure → issue → record → share — with VP parity and teacher absence
// (AD-28: fee data never crosses to teaching surfaces).

notifyManager.setScheduler((callback) => callback());

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

const HEAD = {
  id: "head1",
  school_id: SCHOOL_ID,
  name: "Monthly Tuition",
  period: "monthly" as const,
  default_amount: 2500,
  archived_at: null,
  created_at: "",
  updated_at: "",
};

const INVOICES = [
  {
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
    status: "pending" as const,
    overdue_days: 0,
  },
  {
    id: "inv2",
    student_id: "s2",
    student_name: "Bilal Ahmed",
    class_id: "c1",
    class_name: "Grade 5 - A",
    period_key: "2027-01",
    issued_on: "2027-01-01",
    due_on: "2026-12-20",
    amount: 2500,
    paid_amount: 1000,
    status: "pending" as const,
    overdue_days: 6,
  },
];

let mockRole: "principal" | "vice_principal" | "teacher" = "principal";

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ schoolId: SCHOOL_ID }),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ session: { user: { id: "u1" } }, loading: false, error: null, signOut: jest.fn() }),
}));

jest.mock("@/lib/api", () => ({
  useClasses: () => ({
    data: [
      {
        id: "c1",
        school_id: SCHOOL_ID,
        academic_year_id: "y1",
        name: "Grade 5 - A",
        archived_at: null,
        created_at: "",
        updated_at: "",
      },
    ],
    isLoading: false,
    error: null,
  }),
  useEnrollments: () => ({
    data: [
      {
        id: "e1",
        school_id: SCHOOL_ID,
        class_id: "c1",
        student_id: "s1",
        academic_year_id: "y1",
        status: "active",
        enrolled_at: "",
        ended_at: null,
        created_at: "",
        updated_at: "",
      },
    ],
    isLoading: false,
    error: null,
  }),
  useFeeHeads: () => ({ data: [HEAD], isLoading: false, error: null }),
  useFeeAssignments: () => ({
    data: [
      {
        id: "a1",
        school_id: SCHOOL_ID,
        fee_head_id: "head1",
        class_id: "c1",
        academic_year_id: "y1",
        amount: 2500,
        created_at: "",
        updated_at: "",
        head: { id: "head1", name: "Monthly Tuition", period: "monthly" },
      },
    ],
    isLoading: false,
    error: null,
  }),
  useFeeInvoices: () => ({ data: INVOICES, isLoading: false, error: null }),
}));

const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    rpc: mockRpc,
    functions: { invoke: jest.fn() },
    from: mockFrom,
  }),
}));

const mockShare = jest.fn().mockResolvedValue(undefined);
jest.mock("@/lib/share-csv", () => ({
  shareInvoiceCsv: (...args: unknown[]) => mockShare(...args),
}));

jest.mock("@react-native-picker/picker", () => ({
  Picker: () => null,
}));

import FeesScreen from "../../app/s/[schoolId]/fees";
import { useSchoolStore } from "@/lib/school-store";

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider>{ui}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockRole = "principal";
  mockRpc.mockReset().mockResolvedValue({ data: null, error: null });
  mockFrom.mockReset().mockReturnValue({
    insert: () => ({ then: Promise.resolve({ error: null }) }),
    upsert: jest.fn().mockResolvedValue({ error: null }),
  });
  mockFrom.mockImplementation(() => ({
    insert: jest.fn().mockResolvedValue({ error: null }),
    upsert: jest.fn().mockResolvedValue({ error: null }),
  }));
  mockShare.mockClear();
  useSchoolStore.setState({
    active: {
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: mockRole,
      timezone: "Asia/Karachi",
    },
  });
});

describe("FeesScreen (#98)", () => {
  it("renders the fee workflow with derived badges and balances", async () => {
    const screen = await renderScreen(<FeesScreen />);

    expect(screen.getByText("Fee structure")).toBeTruthy();
    expect(screen.getByText("Monthly Tuition")).toBeTruthy();
    expect(screen.getByText(/1 class\b/)).toBeTruthy(); // assignment count in the head row
    expect(screen.getByText("Aisha Khan")).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
    // overdue outranks partial: Bilal paid 1000 but is 6 days past due
    expect(screen.getByText("Overdue · 6d")).toBeTruthy();
    expect(screen.getByText(/PKR 1,000 paid of PKR 2,500/)).toBeTruthy();
  });

  it("the Defaulters view narrows to overdue rows", async () => {
    const screen = await renderScreen(<FeesScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Defaulters only" }));
    expect(screen.getByText("Bilal Ahmed")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Aisha Khan")).toBeNull());
  });

  it("records a payment through the canonical RPC", async () => {
    const screen = await renderScreen(<FeesScreen />);

    const recordButtons = screen.getAllByText("Record payment");
    fireEvent.press(recordButtons[0]); // Aisha's row action

    await waitFor(() => {
      expect(screen.getByText("Method")).toBeTruthy(); // inline form opened
    });
    fireEvent.press(screen.getAllByText("Record payment")[1]); // row action, then the open form's submit

    await waitFor(
      () => {
        expect(mockRpc).toHaveBeenCalledWith(
          "record_fee_payment",
          expect.objectContaining({ p_invoice_id: "inv1", p_amount: 2500, p_method: "cash" }),
        );
      },
      { timeout: 4000, interval: 50 },
    );
  }, 15_000);

  it("shares the per-invoice CSV artifact (parent reach)", async () => {
    const screen = await renderScreen(<FeesScreen />);

    fireEvent.press(screen.getAllByText("Share invoice")[0]);
    await waitFor(() => {
      expect(mockShare).toHaveBeenCalledWith(
        INVOICES[0],
        "Demo Valley School",
      );
    });
  });

  it("issues a period through the RPC for the selected class", async () => {
    const screen = await renderScreen(<FeesScreen />);

    fireEvent.press(screen.getAllByText(/Grade 5 - A/)[0]); // issue checkbox row renders before invoice rows
    fireEvent.press(screen.getByText("Issue invoices"));

    await waitFor(
      () => {
        expect(mockRpc).toHaveBeenCalledWith(
          "issue_fee_invoices",
          expect.objectContaining({ p_school_id: SCHOOL_ID, p_class_ids: ["c1"] }),
        );
      },
      { timeout: 4000, interval: 50 },
    );
  }, 15_000);

});
