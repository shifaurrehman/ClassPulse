// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MembershipWithSchool } from "@classpulse/shared";

// #77 regression: RLS deliberately lets a member read co-memberships within a
// school (migration 00004), so useMySchools must scope its query to the
// session's own profile — without the filter, every co-member's row renders
// as a duplicate school card carrying their role (breaks F04/F05).

const PRINCIPAL_ID = "11111111-1111-1111-1111-111111111111";
const TEACHER_ID = "22222222-2222-2222-2222-222222222222";

/** Rows the RLS policy actually returns for either member of the school. */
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

let mockSessionUserId = PRINCIPAL_ID;

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    session: { user: { id: mockSessionUserId, email: "member@demo.test" } },
    loading: false,
    signOut: vi.fn(),
  }),
}));

// Supabase mock with server semantics: .eq() narrows the visible rows the way
// PostgREST would; a query that skips the filter receives every RLS-visible
// row (both members), which the assertions below catch.
const eqCalls: Array<[string, string]> = [];

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (column: string, value: string) => {
          eqCalls.push([column, value]);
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

import { useMySchools } from "@/lib/api";

function renderUseMySchools() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useMySchools(), { wrapper });
}

beforeEach(() => {
  eqCalls.length = 0;
});

describe("useMySchools (#77)", () => {
  it("scopes the query to the principal's own profile and returns only their membership", async () => {
    mockSessionUserId = PRINCIPAL_ID;
    const { result } = renderUseMySchools();

    await waitFor(() => expect(result.current.data).toHaveLength(1));

    expect(eqCalls).toContainEqual(["profile_id", PRINCIPAL_ID]);
    const [membership] = result.current.data as MembershipWithSchool[];
    expect(membership.profile_id).toBe(PRINCIPAL_ID);
    expect(membership.role).toBe("principal");
    expect(membership.school.name).toBe("Demo Valley School");
  });

  it("scopes the query to the teacher's own profile and returns only their membership", async () => {
    mockSessionUserId = TEACHER_ID;
    const { result } = renderUseMySchools();

    await waitFor(() => expect(result.current.data).toHaveLength(1));

    expect(eqCalls).toContainEqual(["profile_id", TEACHER_ID]);
    const [membership] = result.current.data as MembershipWithSchool[];
    expect(membership.profile_id).toBe(TEACHER_ID);
    expect(membership.role).toBe("teacher");
  });
});
