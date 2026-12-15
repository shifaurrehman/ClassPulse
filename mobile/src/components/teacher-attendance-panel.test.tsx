import { render, userEvent } from "@testing-library/react-native";

import type { MembershipWithProfile } from "@classpulse/shared";

const mockMembers = jest.fn();
const mockAttendance = jest.fn();
const mockMutate = jest.fn();

jest.mock("@/lib/api", () => ({
  useMembers: () => mockMembers(),
  useTeacherAttendance: () => mockAttendance(),
  useSubmitTeacherAttendance: () => ({ mutate: mockMutate, isPending: false }),
}));

let mockNetInfo = { isConnected: true, isInternetReachable: true };
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => mockNetInfo,
}));

import { TeacherAttendancePanel } from "@/components/teacher-attendance-panel";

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
  membership("m1", "teacher", "Taylor"),
  membership("m2", "teacher", "Morgan"),
  membership("m3", "principal", "Amira"),
];

beforeEach(() => {
  mockNetInfo = { isConnected: true, isInternetReachable: true };
  mockMembers.mockReturnValue({ data: members, isLoading: false, error: null });
  mockAttendance.mockReturnValue({ data: null, isLoading: false });
  mockMutate.mockClear();
});

async function renderPanel() {
  // RNTL v14: render is async — the returned queries exist only after await.
  return render(
    <TeacherAttendancePanel
      schoolId={SCHOOL_ID}
      today="2026-12-15"
      timeZone="Asia/Karachi"
    />,
  );
}

describe("TeacherAttendancePanel (AD-19, mobile parity)", () => {
  it("shows only teacher memberships, all defaulted present (AR-03 analogue)", async () => {
    const panel = await renderPanel();
    expect(panel.getByText("Taylor")).toBeTruthy();
    expect(panel.getByText("Morgan")).toBeTruthy();
    // The principal membership is not part of the roster.
    expect(panel.queryByText("Amira")).toBeNull();
    expect(panel.getAllByText("Present")).toHaveLength(2);
  });

  it("cycles a teacher's status present → absent → late on tap", async () => {
    const panel = await renderPanel();
    const user = userEvent.setup();

    await user.press(panel.getByLabelText("Taylor: Present. Tap to change status."));
    expect(panel.getByText("Absent")).toBeTruthy();

    await user.press(panel.getByLabelText("Taylor: Absent. Tap to change status."));
    expect(panel.getByText("Late")).toBeTruthy();
  });

  it("submits the full teacher roster with the marked exceptions", async () => {
    const panel = await renderPanel();
    const user = userEvent.setup();

    await user.press(panel.getByLabelText("Taylor: Present. Tap to change status."));
    await user.press(panel.getByText("Submit teacher attendance"));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith([
      { membership_id: "m1", status: "absent" },
      { membership_id: "m2", status: "present" },
    ]);
  });

  it("renders the read-only view once today's session is submitted (immutable)", async () => {
    mockAttendance.mockReturnValue({
      data: {
        session: {
          id: "s1",
          school_id: SCHOOL_ID,
          session_date: "2026-12-15",
          submitted_at: "2026-12-15T08:30:00Z",
          submitted_by: "vp",
        },
        records: [
          {
            id: "r1",
            session_id: "s1",
            school_id: SCHOOL_ID,
            membership_id: "m1",
            status: "present",
            created_at: "2026-12-15T08:30:00Z",
            updated_at: "2026-12-15T08:30:00Z",
            membership: {
              id: "m1",
              role: "teacher",
              profile: { display_name: "Taylor", email: "taylor@demo.test" },
            },
          },
        ],
      },
      isLoading: false,
    });
    const panel = await renderPanel();

    expect(panel.getByText(/immutable for the day/)).toBeTruthy();
    expect(panel.getByText("Taylor")).toBeTruthy();
    expect(panel.queryByText("Submit teacher attendance")).toBeNull();
  });

  it("gates submission while offline (AR-09 / D10 — nothing is queued)", async () => {
    mockNetInfo = { isConnected: false, isInternetReachable: false };
    const panel = await renderPanel();

    // The gate is honest: an explicit offline message, nothing queued.
    expect(
      panel.getByText(/You appear to be offline/),
    ).toBeTruthy();
  });
});