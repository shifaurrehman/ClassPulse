// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({ rpc: vi.fn(), from: vi.fn() }),
}));

const mockAssignments = vi.fn();
const mockRoster = vi.fn();
const mockSubmittedSessionId = vi.fn();
const mockMutate = vi.fn();
const mockSession = vi.fn();

vi.mock("@/lib/api", () => ({
  useMyTeacherAssignments: () => mockAssignments(),
  useRoster: () => mockRoster(),
  useSessionIdForClassDate: () => mockSubmittedSessionId(),
  useSubmitAttendance: () => ({ mutate: mockMutate, isPending: false }),
  useAttendanceSession: () => mockSession(),
}));

import { TakeAttendancePanel } from "./take-attendance-panel";
import { useSchoolStore } from "@/lib/school-store";

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";

const assignments = [
  {
    id: "a1",
    school_id: SCHOOL_ID,
    class_id: "c-a",
    membership_id: "m1",
    assigned_at: "2026-12-01T08:00:00Z",
    ended_at: null,
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
    class: { id: "c-a", name: "Grade 5 – A" },
  },
  {
    id: "a2",
    school_id: SCHOOL_ID,
    class_id: "c-b",
    membership_id: "m1",
    assigned_at: "2026-12-01T08:00:00Z",
    ended_at: null,
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
    class: { id: "c-b", name: "Grade 6 – B" },
  },
];

const roster = (enrollmentId: string, studentId: string, name: string) => ({
  id: enrollmentId,
  school_id: SCHOOL_ID,
  class_id: "c-b",
  student_id: studentId,
  academic_year_id: "y1",
  status: "active" as const,
  enrolled_at: "2026-12-01T08:00:00Z",
  ended_at: null,
  created_at: "2026-12-01T08:00:00Z",
  updated_at: "2026-12-01T08:00:00Z",
  student: { id: studentId, full_name: name },
});

function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("TakeAttendancePanel (F12 on web, AD-25)", () => {
  beforeEach(() => {
    mockAssignments.mockReturnValue({ data: assignments, isLoading: false, error: null });
    mockRoster.mockReturnValue({
      data: [roster("e1", "s1", "Aisha Khan"), roster("e2", "s2", "Bilal Ahmed")],
      isLoading: false,
      error: null,
    });
    mockSubmittedSessionId.mockReturnValue({ data: null, isLoading: false });
    mockSession.mockReturnValue({ data: null, isLoading: false });
    mockMutate.mockClear();
    useSchoolStore.getState().setActive({
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "teacher",
      timezone: "Asia/Karachi",
    });
  });

  it("renders an honest empty state when the teacher has no assignments", () => {
    mockAssignments.mockReturnValue({ data: [], isLoading: false, error: null });
    renderWithProviders(<TakeAttendancePanel schoolId={SCHOOL_ID} />);
    expect(
      screen.getByText("No classes are assigned to you in this School."),
    ).toBeInTheDocument();
  });

  it("shows assigned classes and defaults the whole roster to present (AR-03)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TakeAttendancePanel schoolId={SCHOOL_ID} />);

    await user.click(screen.getByRole("button", { name: "Grade 6 – B" }));
    expect(screen.getByText("Aisha Khan")).toBeInTheDocument();
    expect(screen.getByText("Bilal Ahmed")).toBeInTheDocument();
    // Every student renders as a Present chip.
    const aisha = screen.getByText("Aisha Khan").closest("tr") as HTMLElement;
    expect(within(aisha).getByText("Present")).toBeInTheDocument();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("cycles a status present → absent → late on click (mobile parity)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TakeAttendancePanel schoolId={SCHOOL_ID} />);
    await user.click(screen.getByRole("button", { name: "Grade 6 – B" }));

    const aisha = screen.getByText("Aisha Khan").closest("tr") as HTMLElement;
    const chip = within(aisha).getByRole("button", { name: /Aisha Khan: Present/ });
    await user.click(chip);
    expect(within(aisha).getByText("Absent")).toBeInTheDocument();
    await user.click(within(aisha).getByRole("button", { name: /Aisha Khan: Absent/ }));
    expect(within(aisha).getByText("Late")).toBeInTheDocument();
  });

  it("submits the complete roster with the marked exceptions (AR-02/AR-04)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TakeAttendancePanel schoolId={SCHOOL_ID} />);
    await user.click(screen.getByRole("button", { name: "Grade 6 – B" }));

    const aisha = screen.getByText("Aisha Khan").closest("tr") as HTMLElement;
    await user.click(within(aisha).getByRole("button", { name: /Aisha Khan: Present/ }));

    await user.click(screen.getByRole("button", { name: "Submit attendance" }));
    expect(mockMutate).toHaveBeenCalledTimes(1);
    const [input] = mockMutate.mock.calls[0];
    expect(input.class_id).toBe("c-b");
    expect(input.records).toEqual([
      { student_id: "s1", status: "absent" },
      { student_id: "s2", status: "present" },
    ]);
  });

  it("shows the read-only session when today's attendance is already submitted (AR-05)", async () => {
    mockSubmittedSessionId.mockReturnValue({ data: "sess-1", isLoading: false });
    mockSession.mockReturnValue({
      data: {
        session: {
          id: "sess-1",
          school_id: SCHOOL_ID,
          class_id: "c-b",
          session_date: "2026-12-15",
          submitted_at: "2026-12-15T08:30:00Z",
          submitted_by: "taylor",
          last_corrected_at: null,
          last_corrected_by: null,
          created_at: "2026-12-15T08:30:00Z",
          updated_at: "2026-12-15T08:30:00Z",
          class: { id: "c-b", name: "Grade 6 – B" },
        },
        records: [
          {
            id: "r1",
            school_id: SCHOOL_ID,
            session_id: "sess-1",
            student_id: "s1",
            status: "present",
            corrected_by: null,
            corrected_at: null,
            correction_note: null,
            created_at: "2026-12-15T08:30:00Z",
            updated_at: "2026-12-15T08:30:00Z",
            student: { id: "s1", full_name: "Aisha Khan" },
          },
        ],
      },
      isLoading: false,
    });
    const user = userEvent.setup();
    renderWithProviders(<TakeAttendancePanel schoolId={SCHOOL_ID} />);

    // Picking an already-submitted class swaps to the read-only drill-down.
    await user.click(screen.getByRole("button", { name: "Grade 6 – B" }));
    expect(screen.getByText(/Grade 6 – B · /)).toBeInTheDocument();
    expect(screen.getByText("Aisha Khan")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Submit attendance" }),
    ).not.toBeInTheDocument();
  });
});