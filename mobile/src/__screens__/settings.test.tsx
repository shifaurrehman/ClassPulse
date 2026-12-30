import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { SchoolBillingStatus } from "@classpulse/shared";

const mockBillingStatus = jest.fn();
const mockInvoices = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ schoolId: "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802" }),
}));

jest.mock("@/lib/api", () => ({
  useBillingStatus: () => mockBillingStatus(),
  useInvoices: () => mockInvoices(),
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    session: {
      user: { id: "u1", email: "taylor@demo.test", user_metadata: { display_name: "Taylor Teacher" } },
    },
    loading: false,
    error: null,
    signOut: jest.fn(),
  }),
}));

const mockPaymentDetails = jest.fn();
jest.mock("@/lib/payment-config", () => ({
  getPaymentDetails: () => mockPaymentDetails(),
}));

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({ rpc: jest.fn(), from: jest.fn(), auth: { updateUser: jest.fn() } }),
}));

import SettingsScreen from "../../app/s/[schoolId]/(tabs)/settings";
import { useSchoolStore } from "@/lib/school-store";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

const billing = (state: SchoolBillingStatus["state"]) =>
  ({
    school_id: SCHOOL_ID,
    state,
    days_remaining: 12,
    seats: 75,
    billing_cycle: "monthly",
    price_per_student: 10,
    grace_days: 10,
    trial_ends_at: "2026-12-25",
    period_start: "2026-12-15",
    period_end: "2027-01-14",
    current_invoice: null,
  }) as SchoolBillingStatus;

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
  mockBillingStatus.mockReturnValue({ data: billing("trialing"), isLoading: false });
  mockInvoices.mockReturnValue({ data: [], isLoading: false });
});

describe("SettingsScreen (F19 on mobile, AD-25)", () => {
  it("renders account, school and billing sections with plan selection for principals", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "principal",
      timezone: "Asia/Karachi",
    });
    const screen = await renderScreen(<SettingsScreen />);
    expect(screen.getByText("Save display name")).toBeTruthy();
    expect(screen.getByText("Update password")).toBeTruthy();
    expect(screen.getByText("Save school changes")).toBeTruthy();
    expect(screen.getByText("Confirm plan")).toBeTruthy();
    expect(screen.getByText(/PKR 750/)).toBeTruthy(); // Starter 75 seats monthly preview
    expect(screen.getByText(/Trial — 12 days left/)).toBeTruthy();
  });

  it("renders the school profile read-only for vice principals", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "vice_principal",
      timezone: "Asia/Karachi",
    });
    const screen = await renderScreen(<SettingsScreen />);
    expect(screen.getByText(/Only principals can change school settings/i)).toBeTruthy();
    expect(screen.queryByText("Save school changes")).toBeNull();
    // Billing status still renders for every role — but plan selection is hidden.
    expect(screen.getByText(/Trial — 12 days left/)).toBeTruthy();
    expect(screen.queryByText("Confirm plan")).toBeNull();
    expect(screen.getByText(/Only principals can change the plan/i)).toBeTruthy();
  });

  it("renders read-only for teachers too (school + plan writes principal-only)", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "teacher",
      timezone: "Asia/Karachi",
    });
    const screen = await renderScreen(<SettingsScreen />);
    expect(screen.queryByText("Save school changes")).toBeNull();
    expect(screen.queryByText("Confirm plan")).toBeNull();
  });

  it("shows how to pay on the pending invoice when bank details are configured (#53)", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "principal",
      timezone: "Asia/Karachi",
    });
    mockPaymentDetails.mockReturnValue({
      bank: "Meezan Bank",
      title: "ClassPulse Collections",
      account: "PK00MEZN0000000000123456",
    });
    mockBillingStatus.mockReturnValue({
      data: {
        ...billing("past_due"),
        days_remaining: 5,
        current_invoice: {
          id: "inv1", amount: 750, status: "pending", due_date: "2026-12-24",
          period_start: "2026-12-15", period_end: "2027-01-14",
        },
      } as SchoolBillingStatus,
      isLoading: false,
    });
    const screen = await renderScreen(<SettingsScreen />);
    expect(screen.getByText("How to pay")).toBeTruthy();
    expect(screen.getByText("Meezan Bank · ClassPulse Collections")).toBeTruthy();
    expect(screen.getByText("PK00MEZN0000000000123456")).toBeTruthy();
    // Reconciliation reference derived from school + invoice ids.
    expect(screen.getByText("CP-EE1F0EBB-INV1")).toBeTruthy();
    expect(screen.getByText(/WhatsApp the payment receipt/i)).toBeTruthy();
  });

  it("falls back to the onboarding contact when bank details are unset (#53)", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "principal",
      timezone: "Asia/Karachi",
    });
    mockPaymentDetails.mockReturnValue(null);
    mockBillingStatus.mockReturnValue({
      data: {
        ...billing("past_due"),
        days_remaining: 5,
        current_invoice: {
          id: "inv1", amount: 750, status: "pending", due_date: "2026-12-24",
          period_start: "2026-12-15", period_end: "2027-01-14",
        },
      } as SchoolBillingStatus,
      isLoading: false,
    });
    const screen = await renderScreen(<SettingsScreen />);
    expect(screen.getByText(/will share bank details during onboarding/i)).toBeTruthy();
    // The reference still renders — reconciliation works even pre-config.
    expect(screen.getByText("CP-EE1F0EBB-INV1")).toBeTruthy();
  });
  it("shows the Support card email-only while the WhatsApp number is unset (#49)", async () => {
    delete process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP;
    const screen = await renderScreen(<SettingsScreen />);

    expect(screen.getByText("Support")).toBeTruthy();
    expect(screen.getByText(/being set up/i)).toBeTruthy();
    expect(screen.getByText(/Email shifaurrehman2006@gmail.com/i)).toBeTruthy();
    // The #72 rule: no published response target without the channel.
    expect(screen.queryByText(/WhatsApp replies/i)).toBeNull();
  });

  it("shows the wa.me action and response target when the number is configured (#49)", async () => {
    process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP = "923001234567";
    try {
      const screen = await renderScreen(<SettingsScreen />);

      expect(screen.getByText(/WhatsApp replies the same day before 8pm/i)).toBeTruthy();
      expect(screen.getByText("WhatsApp us")).toBeTruthy();
      expect(screen.getByText(/Email shifaurrehman2006@gmail.com/i)).toBeTruthy();
      expect(screen.queryByText(/being set up/i)).toBeNull();
    } finally {
      delete process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP;
    }
  });
});
