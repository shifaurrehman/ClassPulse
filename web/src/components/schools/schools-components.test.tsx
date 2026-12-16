// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SchoolsEmptyState } from "./empty-state";
import { SchoolCard } from "./school-card";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", () => ({ useClearSchoolCache: () => vi.fn() }));

describe("SchoolCard", () => {
  it("renders identity, role pill, timezone, and the member-since footer", () => {
    render(
      <SchoolCard
        schoolId="s1"
        name="Demo Valley School"
        timezone="Asia/Karachi"
        role="principal"
        footerNote="Member since Dec 2026"
      />,
    );
    expect(screen.getByText("Demo Valley School")).toBeInTheDocument();
    expect(screen.getByText("Asia/Karachi")).toBeInTheDocument();
    expect(screen.getByText("Principal")).toBeInTheDocument();
    expect(screen.getByText("Member since Dec 2026")).toBeInTheDocument();
    expect(screen.getByText(/open dashboard/i)).toBeInTheDocument();
    expect(screen.queryByText("Sample")).not.toBeInTheDocument();
  });

  it("marks sample cards and toasts instead of navigating", async () => {
    const user = userEvent.setup();
    const onSampleClick = vi.fn();
    render(
      <SchoolCard
        schoolId="sample-1"
        name="Demo Valley School"
        timezone="Asia/Karachi"
        role="principal"
        footerNote="4 classes · 16 students"
        sample
        onSampleClick={onSampleClick}
      />,
    );
    expect(screen.getByText("Sample")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /demo valley school/i }));
    expect(onSampleClick).toHaveBeenCalled();
  });
});

describe("SchoolsEmptyState", () => {
  it("shows the user's email in the invite copy and the three steps", () => {
    render(
      <SchoolsEmptyState email="priya@demo.test" onCreate={vi.fn()} onPreview={vi.fn()} />,
    );
    expect(screen.getByText("priya@demo.test")).toBeInTheDocument();
    expect(screen.getByText("You don’t belong to any school yet")).toBeInTheDocument();
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("Set up your school")).toBeInTheDocument();
    expect(screen.getByText("Add classes & teachers")).toBeInTheDocument();
    expect(screen.getByText("Track & export reports")).toBeInTheDocument();
  });

  it("wires both CTAs to their handlers", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    const onPreview = vi.fn();
    render(<SchoolsEmptyState email="a@b.test" onCreate={onCreate} onPreview={onPreview} />);
    await user.click(screen.getByRole("button", { name: /create your first school/i }));
    await user.click(screen.getByRole("button", { name: /preview with sample school/i }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onPreview).toHaveBeenCalledTimes(1);
  });
});
