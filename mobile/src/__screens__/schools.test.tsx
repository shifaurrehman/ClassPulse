import { render, screen, waitFor } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

// React Query batches observer notifications on a setTimeout; under parallel
// worker load that timer can outlast waitFor's window and flake the only
// mobile test that drives a real query. Make notifications synchronous.
notifyManager.setScheduler((callback) => callback());

// #77 regression (F04/F05): renders the real schools screen with the real
// useMySchools hook against a supabase mock that reproduces RLS semantics —
// a member can read co-memberships, so the screen must show exactly one
// entry per school carrying the caller's own role.

const PRINCIPAL_ID = "11111111-1111-1111-1111-111111111111";
const TEACHER_ID = "22222222-2222-2222-2222-222222222222";

const rlsVisibleRows = [
  {
    id: "m-principal",
    school_id: "school-1",
    profile_id: PRINCIPAL_ID,
    role: "principal" as const,
    created_at: "2026-12-01",
    school: { id: "school-1", name: "Demo Valley School", timezone: "Asia/Karachi" },
  },
  {
    id: "m-teacher",
    school_id: "school-1",
    profile_id: TEACHER_ID,
    role: "teacher" as const,
    created_at: "2026-12-02",
    school: { id: "school-1", name: "Demo Valley School", timezone: "Asia/Karachi" },
  },
];

jest.mock("expo-router", () => ({
  Redirect: () => null,
  router: { push: jest.fn(), replace: jest.fn() },
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    session: { user: { id: TEACHER_ID, email: "taylor@demo.test" } },
    loading: false,
    error: null,
    signOut: jest.fn(),
  }),
}));

// PostgREST-style mock: .eq() narrows the RLS-visible rows; a client that
// skips the profile_id filter renders both memberships (the #77 symptom).
const mockEqCalls: Array<[string, string]> = [];

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    rpc: jest.fn(),
    functions: { invoke: jest.fn() },
    from: (table: string) => ({
      select: () => ({
        eq: (column: string, value: string) => {
          mockEqCalls.push([column, value]);
          return {
            order: async () => ({
              data:
                table === "school_memberships"
                  ? rlsVisibleRows.filter(
                      (row) => row[column as keyof (typeof rlsVisibleRows)[number]] === value,
                    )
                  : [],
              error: null,
            }),
          };
        },
        order: async () => ({ data: rlsVisibleRows, error: null }),
      }),
    }),
  }),
}));

jest.mock("@react-native-picker/picker", () => ({
  Picker: () => null,
}));

import SchoolsScreen from "../../app/schools";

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

describe("SchoolsScreen (#77)", () => {
  beforeEach(() => {
    mockEqCalls.length = 0;
  });

  it("renders exactly one entry per school with the caller's own role", async () => {
    renderScreen(<SchoolsScreen />);

    await waitFor(
      () => {
        expect(screen.getByText("Demo Valley School")).toBeTruthy();
      },
      { timeout: 4000, interval: 50 },
    );

    // The list query is scoped to the signed-in teacher's profile.
    expect(mockEqCalls).toContainEqual(["profile_id", TEACHER_ID]);

    // One card per school — not one per co-membership.
    expect(screen.queryAllByText("Demo Valley School")).toHaveLength(1);

    // The teacher sees their own role, never the principal's.
    expect(screen.getByText(/Teacher · Asia\/Karachi/)).toBeTruthy();
    expect(screen.queryByText(/Principal · /)).toBeNull();
  });
});
