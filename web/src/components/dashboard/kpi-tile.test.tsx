// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UsersIcon } from "lucide-react";

import { KpiTile } from "./kpi-tile";

// Reduced motion: useCountUp resolves on the first animation frame — stub
// matchMedia so the final value renders deterministically without fake timers.
vi.stubGlobal(
  "matchMedia",
  vi.fn().mockReturnValue({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }),
);

describe("KpiTile", () => {
  it("renders the counted-up value, label, and sublabel", async () => {
    render(
      <KpiTile
        label="Students Present"
        icon={UsersIcon}
        value={17}
        delta={null}
        progress={85}
        sublabel="of 20 students"
      />,
    );
    expect(screen.getByText("Students Present")).toBeInTheDocument();
    expect(await screen.findByText("17")).toBeInTheDocument(); // after the animation frame
    expect(screen.getByText("of 20 students")).toBeInTheDocument();
  });

  it("renders an em dash for null values — never a fake 0", () => {
    render(<KpiTile label="Attendance today" icon={UsersIcon} value={null} delta={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("formats values through the provided formatter", async () => {
    render(
      <KpiTile
        label="Attendance rate"
        icon={UsersIcon}
        value={925}
        delta={null}
        format={(n) => `${(n / 10).toFixed(1)}%`}
      />,
    );
    expect(await screen.findByText("92.5%")).toBeInTheDocument();
  });

  it("shows a loading state while data is pending", () => {
    render(<KpiTile label="Absent" icon={UsersIcon} value={3} delta={null} loading />);
    expect(screen.queryByText("3")).not.toBeInTheDocument();
  });
});
