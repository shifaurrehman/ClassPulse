// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { StudentReport } from "./student-report";

describe("StudentReport", () => {
  const base = {
    studentName: "Aisha Khan",
    className: "Grade 5 - A",
    present: 7,
    late: 1,
    absent: 2,
    rate: 0.8,
    lowAttendance: true,
    timeline: [
      { date: "2026-12-12", className: "Grade 5 - A", status: "absent" },
      { date: "2026-12-11", className: "Grade 5 - A", status: "late" },
      { date: "2026-12-10", className: "Grade 5 - A", status: "present" },
    ],
    schoolName: "Demo Valley School",
    fromIso: "2026-12-10",
    toIso: "2026-12-12",
    isLoading: false,
    onBack: vi.fn(),
  };

  it("renders the summary KPIs and the day-by-day timeline newest first", () => {
    render(<StudentReport {...base} />);
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText(/attendance by day/i)).toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText("Dec 12")).toBeInTheDocument();
    expect(within(items[0]).getByText(/absent/i)).toBeInTheDocument();
    expect(within(items[2]).getByText("Dec 10")).toBeInTheDocument();
    expect(within(items[2]).getByText(/present/i)).toBeInTheDocument();
  });

  it("navigates back via the breadcrumb", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<StudentReport {...base} onBack={onBack} />);
    await user.click(screen.getByRole("button", { name: /all students/i }));
    expect(onBack).toHaveBeenCalled();
  });

  it("offers CSV and PDF exports scoped to the student", () => {
    render(<StudentReport {...base} />);
    expect(screen.getByRole("button", { name: /export csv/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download pdf/i })).toBeInTheDocument();
  });

  it("shows an empty state when the range has no records", () => {
    render(<StudentReport {...base} timeline={[]} rate={null} />);
    expect(screen.getByText(/no attendance recorded in this range/i)).toBeInTheDocument();
  });
});
