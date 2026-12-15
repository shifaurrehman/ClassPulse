// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ClassRow } from "@classpulse/shared";

import { ClassTable } from "./class-table";

const rows: ClassRow[] = [
  {
    classId: "c1",
    className: "Grade 5 - A",
    rosterSize: 24,
    sessionsHeld: 6,
    present: 130,
    late: 8,
    absent: 6,
    rate: 0.96,
    flaggedStudents: 1,
    lastRecorded: "2026-12-12",
  },
  {
    classId: "c2",
    className: "Grade 6 - B",
    rosterSize: 18,
    sessionsHeld: 0,
    present: 0,
    late: 0,
    absent: 0,
    rate: null,
    flaggedStudents: 0,
    lastRecorded: null,
  },
];

function rowFor(name: string) {
  return screen.getByText(name).closest("tr") as HTMLElement;
}

describe("ClassTable", () => {
  it("renders one row per class with roster, sessions, and rate", () => {
    render(<ClassTable rows={rows} isLoading={false} />);
    const c1 = rowFor("Grade 5 - A");
    expect(within(c1).getByText("24")).toBeInTheDocument();
    expect(within(c1).getByText("96%")).toBeInTheDocument();
    expect(within(c1).getByText("1")).toBeInTheDocument(); // flagged
  });

  it("badges classes with no sessions in range", () => {
    render(<ClassTable rows={rows} isLoading={false} />);
    expect(within(rowFor("Grade 6 - B")).getByText(/no sessions/i)).toBeInTheDocument();
  });

  it("drills into a class on row click", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    render(<ClassTable rows={rows} isLoading={false} onRowClick={onRowClick} />);
    await user.click(screen.getByText("Grade 5 - A"));
    expect(onRowClick).toHaveBeenCalledWith(expect.objectContaining({ classId: "c1" }));
  });
});
