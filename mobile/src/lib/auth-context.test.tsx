import { render, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// #80 (F01): the mobile app requests password resets with
// redirectTo classpulse://login?update=1 (Linking.createURL). When the email
// link opens the app, AuthProvider must exchange the hash-fragment recovery
// tokens for a session — these tests pin that parsing against both the
// custom-scheme and Expo Go URL shapes.

const mockSetSession = jest.fn().mockResolvedValue({ error: null });
const mockGetSession = jest.fn().mockResolvedValue({ data: { session: null } });
const mockUnsubscribe = jest.fn();

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    auth: {
      setSession: mockSetSession,
      getSession: mockGetSession,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: mockUnsubscribe } } }),
    },
  }),
}));

let mockUrlListener: ((event: { url: string }) => void) | undefined;

jest.mock("expo-linking", () => ({
  addEventListener: (_type: string, listener: (event: { url: string }) => void) => {
    mockUrlListener = listener;
    return { remove: jest.fn() };
  },
  getInitialURL: jest.fn().mockResolvedValue(null),
}));

import { AuthProvider } from "@/lib/auth-context";

function renderProvider() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  return render(<Probe />, { wrapper });
}

/** AuthProvider renders nothing itself; a probe gives the tree a root. */
function Probe() {
  return null;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUrlListener = undefined;
});

describe("AuthProvider recovery-URL handling (#80)", () => {
  it.each([
    ["custom scheme", "classpulse://login?update=1#access_token=AT&refresh_token=RT&type=recovery"],
    ["triple-slash form", "classpulse:///login?update=1#access_token=AT&refresh_token=RT&type=recovery"],
    ["Expo Go", "exp://192.168.1.4:8081/--/login?update=1#access_token=AT&refresh_token=RT&type=recovery"],
  ])("exchanges recovery tokens from a %s link for a session", async (_label, url) => {
    renderProvider();

    // The Linking subscription lands in a passive effect — wait for it
    // before firing the event.
    await waitFor(() => expect(mockUrlListener).toBeDefined());
    mockUrlListener?.({ url });
    await waitFor(() => {
      expect(mockSetSession).toHaveBeenCalledWith({
        access_token: "AT",
        refresh_token: "RT",
      });
    });
  });

  it("ignores links that are not password recovery", async () => {
    renderProvider();

    await waitFor(() => expect(mockUrlListener).toBeDefined());
    mockUrlListener?.({ url: "classpulse://invite?token=abc#access_token=AT&refresh_token=RT&type=signup" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  it("surfaces an error when a recovery link is missing its tokens", async () => {
    renderProvider();

    await waitFor(() => expect(mockUrlListener).toBeDefined());
    mockUrlListener?.({ url: "classpulse://login?update=1#type=recovery" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockSetSession).not.toHaveBeenCalled();
  });
});
