import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { Student } from "@classpulse/shared";

const mockStudents = jest.fn();
const mockEnrollments = jest.fn();
const mockClasses = jest.fn();
const mockYear = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ schoolId: "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802" }),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock("@/lib/api", () => ({
  useStudents: () => mockStudents(),
  useEnrollments: () => mockEnrollments(),
  useClasses: () => mockClasses(),
  useCurrentYear: () => mockYear(),
}));

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({ rpc: jest.fn(), from: jest.fn() }),
}));

import StudentsScreen from "../../app/s/[schoolId]/students";
import { useSchoolStore } from "@/lib/school-store";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

const students: Student[] = [
  {
    id: "s1",
    school_id: SCHOOL_ID,
    full_name: "Aisha Khan",
    inactive_at: null,
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
  },
  {
    id: "s2",
    school_id: SCHOOL_ID,
    full_name: "Bilal Ahmed",
    inactive_at: null,
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
  },
];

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
  mockStudents.mockReturnValue({ data: students, isLoading: false, error: null });
  mockEnrollments.mockReturnValue({ data: [], isLoading: false, error: null });
  mockClasses.mockReturnValue({ data: [], isLoading: false, error: null });
  mockYear.mockReturnValue({
    data: {
      id: "y1",
      school_id: SCHOOL_ID,
      label: "2026",
      starts_on: "2026-01-01",
      ends_on: "2026-12-31",
      is_current: true,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    isLoading: false,
  });
  useSchoolStore.getState().setActive({
    schoolId: SCHOOL_ID,
    schoolName: "Demo Valley School",
    role: "principal",
    timezone: "Asia/Karachi",
  });
});

describe("StudentsScreen (F07 on mobile, AD-25)", () => {
  it("renders the student list with write actions for principals", async () => {
    const screen = await renderScreen(<StudentsScreen />);
    expect(screen.getByText("Aisha Khan")).toBeTruthy();
    expect(screen.getByText("Bilal Ahmed")).toBeTruthy();
    expect(screen.getByText("Add student")).toBeTruthy();
    expect(screen.getAllByText("Enroll")).toHaveLength(2);
    expect(screen.getAllByText("Edit")).toHaveLength(2);
    expect(screen.getAllByText("Deactivate")).toHaveLength(2);
  });

  it("renders read-only for vice principals — no write actions (AD-18/AD-25)", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "vice_principal",
      timezone: "Asia/Karachi",
    });
    const screen = await renderScreen(<StudentsScreen />);
    expect(screen.getByText("Aisha Khan")).toBeTruthy();
    expect(screen.queryByText("Add student")).toBeNull();
    expect(screen.queryByText("Enroll")).toBeNull();
    expect(screen.queryByText("Edit")).toBeNull();
    expect(screen.queryByText("Deactivate")).toBeNull();
  });

  it("shows an honest empty state", async () => {
    mockStudents.mockReturnValue({ data: [], isLoading: false, error: null });
    const screen = await renderScreen(<StudentsScreen />);
    expect(screen.getByText(/No students yet/i)).toBeTruthy();
  });
});