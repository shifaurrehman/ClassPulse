import { render } from "@testing-library/react-native";

import type { SchoolBillingStatus } from "@classpulse/shared";

const mockStatus = jest.fn();
const mockPush = jest.fn();

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

jest.mock("@/lib/api", () => ({ useBillingStatus: () => mockStatus() }));

jest.mock("@/lib/supabase", () => ({ getSupabaseClient: () => ({ rpc: jest.fn() }) }));

import { BillingBanner } from "@/components/billing-banner";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

const base = {
  school_id: SCHOOL_ID,
  days_remaining: 10,
  seats: 75,
  billing_cycle: "monthly" as const,
  price_per_student: 10,
  grace_days: 10,
  trial_ends_at: "2026-12-25",
  period_start: "2026-12-15",
  period_end: "2027-01-14",
  current_invoice: null,
};

const statusFor = (state: SchoolBillingStatus["state"], days: number | null = 10) =>
  ({ ...base, state, days_remaining: days }) as SchoolBillingStatus;

async function renderBanner() {
  return render(<BillingBanner schoolId={SCHOOL_ID} />);
}

beforeEach(() => {
  mockPush.mockClear();
});

describe("BillingBanner (AD-24 ladder on mobile — web copy parity)", () => {
  it("renders the trial countdown during trialing", async () => {
    mockStatus.mockReturnValue({ data: statusFor("trialing", 21) });
    const banner = await renderBanner();
    expect(banner.getByText(/Trial — 21 days left/)).toBeTruthy();
    expect(banner.getByText("Settings")).toBeTruthy();
  });

  it("warns with the block countdown during trial_grace", async () => {
    mockStatus.mockReturnValue({ data: statusFor("trial_grace", 8) });
    const banner = await renderBanner();
    expect(
      banner.getByText(/Trial ended — attendance submission will be blocked in 8 days/),
    ).toBeTruthy();
  });

  it("warns with the block countdown when past due", async () => {
    mockStatus.mockReturnValue({ data: statusFor("past_due", 3) });
    const banner = await renderBanner();
    expect(
      banner.getByText(/Payment overdue — attendance submission will be blocked in 3 days/),
    ).toBeTruthy();
  });

  it("renders the blocked bar while blocked (reads stay intact)", async () => {
    mockStatus.mockReturnValue({ data: statusFor("blocked", 0) });
    const banner = await renderBanner();
    expect(
      banner.getByText(/Attendance submission is blocked while payment is pending/),
    ).toBeTruthy();
    expect(
      banner.getByText(/everything already recorded stays available/),
    ).toBeTruthy();
  });

  it("stays hidden when active, canceled or unknown", async () => {
    for (const state of ["active", "canceled", "none"] as const) {
      mockStatus.mockReturnValue({ data: statusFor(state) });
      const banner = await renderBanner();
      expect(banner.queryByText(/Trial|blocked|overdue/i)).toBeNull();
    }
  });

  it("reserves its height while the billing status loads (#30 — no content jump)", async () => {
    mockStatus.mockReturnValue({ data: undefined, isLoading: true });
    const banner = await renderBanner();
    // The strip renders with the banner's exact metrics; the invisible text
    // mirrors the real line height so nothing below shifts when data lands.
    expect(banner.getByText(".")).toBeTruthy();
    expect(banner.queryByText(/Trial|blocked|overdue/i)).toBeNull();
  });
});