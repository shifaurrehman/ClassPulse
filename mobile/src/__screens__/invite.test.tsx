import { fireEvent, render, waitFor } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

// #79: an emailed invitation link (https://<domain>/invite?token=…) opens
// the installed app directly to its token-aware screen once App Links /
// Universal Links verify. expo-router maps the https path to this route, so
// the deep-linked entry shape is useLocalSearchParams({ token }) — these
// tests pin the whole mobile acceptance journey without the web app.

notifyManager.setScheduler((callback) => callback());

const TOKEN = "invite-token-123";

let mockSession: { user: { id: string; email: string } } | null = null;

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ token: TOKEN }),
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  Link: ({ children }: { children: ReactNode }) => children,
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    session: mockSession,
    loading: false,
    error: null,
    signOut: jest.fn(),
  }),
}));

const mockRpc = jest.fn();

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    rpc: mockRpc,
    functions: { invoke: jest.fn() },
    from: jest.fn(),
  }),
}));

import InviteScreen from "../../app/invite";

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
  mockSession = null;
  mockRpc.mockReset();
});

describe("InviteScreen deep-linked journey (#79)", () => {
  it("asks a signed-out invitee to sign in or create an account, returning to the invite", async () => {
    const screen = await renderScreen(<InviteScreen />);

    expect(screen.getByText("You’re invited")).toBeTruthy();
    expect(
      screen.getByText(/Sign in or create an account using the invited email/i),
    ).toBeTruthy();
    expect(screen.getByText("Sign in or create account")).toBeTruthy();
  });

  it("accepts the invitation through the RPC and opens the school", async () => {
    mockSession = { user: { id: "u1", email: "taylor@demo.test" } };
    mockRpc.mockResolvedValue({
      data: [{ school_id: "school-1", school_name: "Demo Valley School", role: "teacher" }],
      error: null,
    });

    const screen = await renderScreen(<InviteScreen />);

    // The invited-email check is stated and enforced server-side (RPC).
    expect(screen.getByText(/invitation can only be accepted by the invited email/i)).toBeTruthy();

    fireEvent.press(screen.getByText("Accept invitation"));

    await waitFor(
      () => {
        expect(screen.getByText("Welcome to Demo Valley School")).toBeTruthy();
      },
      { timeout: 4000, interval: 50 },
    );
    expect(mockRpc).toHaveBeenCalledWith("accept_school_invitation", { p_token: TOKEN });
    expect(screen.getByText("Open Demo Valley School")).toBeTruthy();
  });

  it("surfaces a rejected acceptance instead of failing silently", async () => {
    mockSession = { user: { id: "u1", email: "someone@demo.test" } };
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: "This invitation was sent to a different email address." },
    });

    const screen = await renderScreen(<InviteScreen />);
    fireEvent.press(screen.getByText("Accept invitation"));

    await waitFor(
      () => {
        expect(screen.getByText(/different email address/i)).toBeTruthy();
      },
      { timeout: 4000, interval: 50 },
    );
    expect(screen.getByText("Accept invitation")).toBeTruthy(); // still retryable
  });
});
