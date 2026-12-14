// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  useCurrentYear: () => ({
    data: { label: "2026", starts_on: "2026-01-01", ends_on: "2026-12-31" },
  }),
}));

import { AboutSection } from "./about-section";

const PROPS = {
  schoolId: "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802",
  schoolName: "Demo Valley School",
  timezone: "Asia/Karachi",
};

describe("AboutSection", () => {
  it("shows the stacked server facts", () => {
    render(<AboutSection {...PROPS} />);
    expect(screen.getByText("Demo Valley School")).toBeInTheDocument();
    expect(screen.getByText("Asia/Karachi")).toBeInTheDocument();
    expect(screen.getByText(/2026 \(2026-01-01 – 2026-12-31\)/)).toBeInTheDocument();
    expect(screen.getByText(PROPS.schoolId)).toBeInTheDocument();
  });

  it("copies the tenant UUID and confirms", async () => {
    // fireEvent (not user-event) keeps our clipboard stub in place
    const { fireEvent } = await import("@testing-library/react");
    render(<AboutSection {...PROPS} />);
    fireEvent.click(screen.getByRole("button", { name: /copy/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(PROPS.schoolId);
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });
});
