import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AttendanceRangeSession } from "@classpulse/shared";

const mockSessions = jest.fn();
const mockStudents = jest.fn();
const mockEnrollments = jest.fn();
const mockClasses = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({
    schoolId: "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802",
    studentId: "s1",
    from: "2026-12-10",
    to: "2026-12-14",
  }),
}));

jest.mock("@/lib/api", () => ({
  useAttendanceRange: () => mockSessions(),
  useStudents: () => mockStudents(),
  useEnrollments: () => mockEnrollments(),
  useClasses: () => mockClasses(),
}));

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({ rpc: jest.fn(), from: jest.fn() }),
}));

jest.mock("expo-file-system", () => ({
  File: jest.fn(),
  Paths: { cache: "/cache" },
}));

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(false),
  shareAsync: jest.fn(),
}));

import ReportStudentScreen from "../../app/s/[schoolId]/report-student";
import { useSchoolStore } from "@/lib/school-store";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

function session(
  date: string,
  classId: string,
  records: Array<{ student_id: string; status: string }>,
): AttendanceRangeSession {
  return {
    id: `${date}-${classId}`,
    class_id: classId,
    session_date: date,
    submitted_at: `${date}T09:00:00Z`,
    attendance_records: records,
  } as AttendanceRangeSession;
}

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
  mockSessions.mockReturnValue({
    data: [
      session("2026-12-10", "c1", [{ student_id: "s1", status: "present" }]),
      session("2026-12-11", "c1", [{ student_id: "s1", status: "late" }]),
      session("2026-12-14", "c1", [{ student_id: "s1", status: "absent" }]),
      session("2026-12-14", "c1", [{ student_id: "s2", status: "present" }]), // other student
    ],
    isLoading: false,
    error: null,
  });
  mockStudents.mockReturnValue({
    data: [{ id: "s1", school_id: SCHOOL_ID, full_name: "Aisha Khan", inactive_at: null }],
    isLoading: false,
    error: null,
  });
  mockEnrollments.mockReturnValue({
    data: [{ student_id: "s1", class_id: "c1", status: "active" }],
    isLoading: false,
    error: null,
  });
  mockClasses.mockReturnValue({
    data: [{ id: "c1", school_id: SCHOOL_ID, name: "Grade 5 - A", archived_at: null }],
    isLoading: false,
    error: null,
  });
  useSchoolStore.getState().setActive({
    schoolId: SCHOOL_ID,
    schoolName: "Demo Valley School",
    role: "principal",
    timezone: "Asia/Karachi",
  });
});

describe("ReportStudentScreen (AD-26 drill-down on mobile)", () => {
  it("renders the student summary and only their day-by-day timeline", async () => {
    const screenView = await renderScreen(<ReportStudentScreen />);
    expect(screenView.getByText("Aisha Khan")).toBeTruthy();
    expect(screenView.getByText("67%")).toBeTruthy(); // 2 present + 1 late of 3
    expect(screenView.getByText("Present · Late · Absent")).toBeTruthy();
    expect(screenView.getByText("Attendance by day")).toBeTruthy();
    // Four date matches: the heading's window plus three timeline entries for
    // s1 only (s2's records are excluded).
    expect(screenView.getAllByText(/2026-12-/)).toHaveLength(4);
  });

  it("offers the scoped CSV export", async () => {
    const screenView = await renderScreen(<ReportStudentScreen />);
    expect(screenView.getByText("Export student CSV")).toBeTruthy();
  });

  it("shows the honest empty state for an unknown student", async () => {
    mockSessions.mockReturnValue({ data: [], isLoading: false, error: null });
    const screenView = await renderScreen(<ReportStudentScreen />);
    expect(screenView.getByText(/No attendance recorded for this student/i)).toBeTruthy();
  });
});
