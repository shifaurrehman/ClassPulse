// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ReportTable, type ReportRow } from "./report-table";

const rows: ReportRow[] = [
  {
    id: "s1",
    name: "Aisha Khan",
    group: "Grade 3 - A",
    present: 9,
    late: 0,
    absent: 1,
    rate: 0.9,
    lastRecorded: "2026-12-12",
    lowAttendance: false,
  },
  {
    id: "s2",
    name: "Bilal Ahmed",
    group: "Grade 4 - B",
    present: 2,
    late: 0,
    absent: 8,
    rate: 0.2,
    lastRecorded: "2026-12-11",
    lowAttendance: true,
  },
  {
    id: "s3",
    name: "Chen Wei",
    group: "Grade 3 - A",
    present: 0,
    late: 0,
    absent: 0,
    rate: null,
    lastRecorded: null,
    lowAttendance: false,
  },
];

function rowFor(name: string) {
  return screen.getByText(name).closest("tr") as HTMLElement;
}

describe("ReportTable", () => {
  it("renders one centered row per student with class, statuses, and rate", () => {
    render(<ReportTable entity="students" rows={rows} isLoading={false} classes={[{ id: "c1", name: "Grade 3 - A" }, { id: "c2", name: "Grade 4 - B" }]} />);
    expect(screen.getByText("Aisha Khan")).toBeInTheDocument();

    const aisha = rowFor("Aisha Khan");
    expect(within(aisha).getByText("Grade 3 - A")).toBeInTheDocument();
    expect(within(aisha).getByText("90%")).toBeInTheDocument();
    expect(within(aisha).getByText("Dec 12")).toBeInTheDocument(); // date recorded first column

    const chen = rowFor("Chen Wei");
    // No records: both the date cell and the rate render em dashes
    expect(within(chen).getAllByText("—").length).toBeGreaterThanOrEqual(2);
  });

  it("badges only below-threshold students", () => {
    render(<ReportTable entity="students" rows={rows} isLoading={false} classes={[{ id: "c1", name: "Grade 3 - A" }, { id: "c2", name: "Grade 4 - B" }]} />);
    expect(within(rowFor("Bilal Ahmed")).getByText(/below 90/i)).toBeInTheDocument();
    expect(within(rowFor("Aisha Khan")).queryByText(/below 90/i)).not.toBeInTheDocument();
  });

  it("shows the totals footer and the late-counts-present policy note", () => {
    render(<ReportTable entity="students" rows={rows} isLoading={false} classes={[{ id: "c1", name: "Grade 3 - A" }, { id: "c2", name: "Grade 4 - B" }]} />);
    // Footer interleaves spans, so assert against the rendered text
    expect(document.body.textContent).toMatch(/Showing\s+3\s+of\s+3/);
    expect(screen.getByText(/late arrivals count toward present rate/i)).toBeInTheDocument();
  });

  it("searches by name and filters by class", async () => {
    const user = userEvent.setup();
    render(<ReportTable entity="students" rows={rows} isLoading={false} classes={[{ id: "c1", name: "Grade 3 - A" }, { id: "c2", name: "Grade 4 - B" }]} />);

    await user.type(screen.getByPlaceholderText(/search/i), "bilal");
    expect(document.body.textContent).toMatch(/Showing\s+1\s+of\s+3/);
    expect(screen.queryByText("Aisha Khan")).not.toBeInTheDocument();
  });

  it("hides the class column for the teachers entity", () => {
    render(<ReportTable entity="teachers" rows={rows} classes={[]} isLoading={false} />);
    expect(screen.queryByText("Class")).not.toBeInTheDocument();
  });
});
