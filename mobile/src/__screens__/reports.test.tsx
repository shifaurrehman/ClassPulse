import { render, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AttendanceRangeSession, TeacherAttendanceRangeSession } from "@classpulse/shared";

const mockSessions = jest.fn();
const mockTeacherSessions = jest.fn();
const mockStudents = jest.fn();
const mockEnrollments = jest.fn();
const mockClasses = jest.fn();
const mockMembers = jest.fn();
const mockAssignments = jest.fn();

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ schoolId: "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802" }),
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/lib/api", () => ({
  useAttendanceRange: () => mockSessions(),
  useTeacherAttendanceRange: () => mockTeacherSessions(),
  useStudents: () => mockStudents(),
  useEnrollments: () => mockEnrollments(),
  useClasses: () => mockClasses(),
  useMembers: () => mockMembers(),
  useAssignments: () => mockAssignments(),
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

import ReportsScreen from "../../app/s/[schoolId]/reports";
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
  mockPush.mockClear();
  mockSessions.mockReturnValue({
    data: [
      session("2026-12-14", "c1", [
        { student_id: "s1", status: "present" },
        { student_id: "s2", status: "absent" },
      ]),
    ],
    isLoading: false,
    error: null,
  });
  mockTeacherSessions.mockReturnValue({
    data: [
      {
        id: "t1",
        session_date: "2026-12-14",
        submitted_at: "2026-12-14T08:00:00Z",
        teacher_attendance_records: [{ membership_id: "m1", status: "present" }],
      },
    ] as unknown as TeacherAttendanceRangeSession[],
    isLoading: false,
    error: null,
  });
  mockStudents.mockReturnValue({
    data: [
      { id: "s1", school_id: SCHOOL_ID, full_name: "Aisha Khan", inactive_at: null },
      { id: "s2", school_id: SCHOOL_ID, full_name: "Bilal Ahmed", inactive_at: null },
    ],
    isLoading: false,
    error: null,
  });
  mockEnrollments.mockReturnValue({
    data: [
      { student_id: "s1", class_id: "c1", status: "active" },
      { student_id: "s2", class_id: "c1", status: "active" },
    ],
    isLoading: false,
    error: null,
  });
  mockClasses.mockReturnValue({
    data: [
      {
        id: "c1",
        school_id: SCHOOL_ID,
        name: "Grade 5 - A",
        archived_at: null,
      },
    ],
    isLoading: false,
    error: null,
  });
  mockMembers.mockReturnValue({
    data: [{ id: "m1", profile: { display_name: "Taylor Reyes" } }],
    isLoading: false,
    error: null,
  });
  mockAssignments.mockReturnValue({
    data: [{ membership_id: "m1", class_id: "c1", ended_at: null }],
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

describe("ReportsScreen (F18/AD-26 hub on mobile)", () => {
  it("defaults to the Classes category with the class comparison", async () => {
    const screenView = await renderScreen(<ReportsScreen />);
    expect(screenView.getByText("Class comparison")).toBeTruthy();
    expect(screenView.getByText("Grade 5 - A")).toBeTruthy();
    expect(screenView.getByText(/2 students · 1 session/)).toBeTruthy();
  });

  it("drills into the class report carrying the range", async () => {
    const user = userEvent.setup();
    const screenView = await renderScreen(<ReportsScreen />);
    await user.press(screenView.getByLabelText("Open Grade 5 - A report"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringMatching(/\/report-class\?classId=c1&from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/),
    );
  });

  it("switches to Students and drills into a student report", async () => {
    const user = userEvent.setup();
    const screenView = await renderScreen(<ReportsScreen />);
    await user.press(screenView.getByLabelText("Show students report"));
    expect(screenView.getByText("Aisha Khan")).toBeTruthy();
    await user.press(screenView.getByLabelText("Open Bilal Ahmed report"));
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining("/report-student?studentId=s2&"));
  });

  it("shows submission discipline on the Teachers category", async () => {
    const user = userEvent.setup();
    const screenView = await renderScreen(<ReportsScreen />);
    await user.press(screenView.getByLabelText("Show teachers report"));
    expect(screenView.getByText("Taylor Reyes")).toBeTruthy();
    expect(screenView.getByText(/1\/1 submitted/)).toBeTruthy();
    expect(screenView.getByText(/100% on time/)).toBeTruthy();
  });

  it("gates teachers out (F18 — principal + vice principal only)", async () => {
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "teacher",
      timezone: "Asia/Karachi",
    });
    const screenView = await renderScreen(<ReportsScreen />);
    expect(screenView.getByText(/principals and vice principals/i)).toBeTruthy();
    expect(screenView.queryByText("Class comparison")).toBeNull();
  });
});
