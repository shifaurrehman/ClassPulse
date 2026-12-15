// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TeacherTable, type TeacherReportRow } from "./teacher-table";

const rows: TeacherReportRow[] = [
  {
    id: "m1",
    name: "Taylor Reyes",
    present: 9,
    late: 1,
    absent: 0,
    rate: 1,
    lastRecorded: "2026-12-12",
    lowAttendance: false,
    assignedClasses: 2,
    submissions: 11,
    expected: 12,
    onTimeRate: 1,
  },
  {
    id: "m2",
    name: "Morgan Lee",
    present: 4,
    late: 1,
    absent: 5,
    rate: 0.5,
    lastRecorded: "2026-12-11",
    lowAttendance: true,
    assignedClasses: 1,
    submissions: 3,
    expected: 6,
    onTimeRate: 0.33,
  },
];

function rowFor(name: string) {
  return screen.getByText(name).closest("tr") as HTMLElement;
}

describe("TeacherTable", () => {
  it("renders attendance plus submission-discipline columns", () => {
    render(<TeacherTable rows={rows} isLoading={false} />);
    const taylor = rowFor("Taylor Reyes");
    expect(within(taylor).getByText("2")).toBeInTheDocument(); // classes
    expect(within(taylor).getAllByText("11").length).toBeGreaterThanOrEqual(1);
    // Attendance rate and on-time both render as 100% for Taylor.
    expect(within(taylor).getAllByText("100%")).toHaveLength(2);
  });

  it("shows the submitted/expected split per teacher", () => {
    render(<TeacherTable rows={rows} isLoading={false} />);
    expect(document.body.textContent).toMatch(/3\s*\/\s*6/);
  });

  it("searches by name", async () => {
    const user = userEvent.setup();
    render(<TeacherTable rows={rows} isLoading={false} />);
    await user.type(screen.getByPlaceholderText(/search/i), "morgan");
    expect(screen.queryByText("Taylor Reyes")).not.toBeInTheDocument();
    expect(screen.getByText("Morgan Lee")).toBeInTheDocument();
  });

  it("drills into a teacher on row click", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    render(<TeacherTable rows={rows} isLoading={false} onRowClick={onRowClick} />);
    await user.click(screen.getByText("Morgan Lee"));
    expect(onRowClick).toHaveBeenCalledWith(expect.objectContaining({ id: "m2" }));
  });
});
