import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { MembershipWithProfile, SchoolInvitation } from "@classpulse/shared";

const mockMembers = jest.fn();
const mockInvitations = jest.fn();
const mockAssignments = jest.fn();
const mockClasses = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ schoolId: "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802" }),
}));

jest.mock("@/lib/api", () => ({
  useMembers: () => mockMembers(),
  useInvitations: () => mockInvitations(),
  useAssignments: () => mockAssignments(),
  useClasses: () => mockClasses(),
}));

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({ rpc: jest.fn(), from: jest.fn(), functions: { invoke: jest.fn() } }),
}));

import TeachersScreen from "../../app/s/[schoolId]/teachers";
import { useSchoolStore } from "@/lib/school-store";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

const membership = (
  id: string,
  role: MembershipWithProfile["role"],
  name: string,
): MembershipWithProfile => ({
  id,
  school_id: SCHOOL_ID,
  profile_id: `p-${id}`,
  role,
  created_at: "2026-12-01T08:00:00Z",
  profile: { id: `p-${id}`, display_name: name, email: `${name.toLowerCase()}@demo.test` },
});

const members = [
  membership("m1", "principal", "Priya Principal"),
  membership("m2", "teacher", "Taylor Teacher"),
  membership("m3", "vice_principal", "Vera Vice"),
];

const invitation: SchoolInvitation = {
  id: "inv1",
  school_id: SCHOOL_ID,
  email: "newteacher@school.edu",
  role: "teacher",
  status: "pending",
  expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  email_sent_at: new Date().toISOString(),
  created_at: new Date().toISOString(),
  created_by: "p1",
  accepted_at: null,
  accepted_by: null,
};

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
  mockMembers.mockReturnValue({ data: members, isLoading: false, error: null });
  mockInvitations.mockReturnValue({ data: [invitation], isLoading: false, error: null });
  mockAssignments.mockReturnValue({ data: [], isLoading: false, error: null });
  mockClasses.mockReturnValue({ data: [], isLoading: false, error: null });
  useSchoolStore.getState().setActive({
    schoolId: SCHOOL_ID,
    schoolName: "Demo Valley School",
    role: "principal",
    timezone: "Asia/Karachi",
  });
});

describe("TeachersScreen (F08/F09 on mobile, AD-25)", () => {
  it("renders members with their roles for principals, with write actions", async () => {
    const screen = await renderScreen(<TeachersScreen />);
    expect(screen.getByText("Taylor Teacher")).toBeTruthy();
    expect(screen.getByText("Vice Principal")).toBeTruthy();
    expect(screen.getByText("Invite staff")).toBeTruthy();
    expect(screen.getByText("Assign to class")).toBeTruthy();
    expect(screen.getByText("Revoke")).toBeTruthy();
  });

  it("renders read-only for vice principals — no write actions (AD-18/AD-25)", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "vice_principal",
      timezone: "Asia/Karachi",
    });
    const screen = await renderScreen(<TeachersScreen />);
    expect(screen.getByText("Taylor Teacher")).toBeTruthy();
    expect(screen.queryByText("Invite staff")).toBeNull();
    expect(screen.queryByText("Assign to class")).toBeNull();
    expect(screen.queryByText("Revoke")).toBeNull();
    expect(screen.queryByText("End")).toBeNull();
  });

  it("lists pending invitations with effective expiry", async () => {
    const screen = await renderScreen(<TeachersScreen />);
    expect(screen.getByText("newteacher@school.edu")).toBeTruthy();
  });
});