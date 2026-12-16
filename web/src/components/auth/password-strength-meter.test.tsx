// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PasswordStrengthMeter, scorePassword } from "./password-strength-meter";

describe("scorePassword (mock heuristic, verbatim)", () => {
  it("scores an empty password 0", () => {
    expect(scorePassword("")).toBe(0);
  });
  it("scores a short non-empty password 1 (Weak)", () => {
    expect(scorePassword("abc")).toBe(1);
  });
  it("scores 8+ plain characters 2 (Fair)", () => {
    expect(scorePassword("password")).toBe(2);
  });
  it("scores uppercase + digit 3 (Good)", () => {
    expect(scorePassword("Password1")).toBe(3);
  });
  it("scores symbol + length ≥ 10 4 (Strong)", () => {
    expect(scorePassword("Password1!x")).toBe(4);
  });
});

describe("PasswordStrengthMeter", () => {
  it("renders no label and an unmet requirement pill for an empty password", () => {
    render(<PasswordStrengthMeter value="" />);
    expect(screen.getByText("At least 8 characters")).not.toHaveClass("text-status-present-text");
    // No strength label text node beyond the empty string
    expect(screen.queryByText(/Weak|Fair|Good|Strong/)).not.toBeInTheDocument();
  });

  it("marks the requirement pill emerald once ≥ 8 characters", () => {
    render(<PasswordStrengthMeter value="password" />);
    expect(screen.getByText("At least 8 characters")).toHaveClass("text-status-present-text");
    expect(screen.getByText("Fair")).toBeInTheDocument();
  });

  it("labels Strong for the top score", () => {
    render(<PasswordStrengthMeter value="Password1!x" />);
    expect(screen.getByText("Strong")).toBeInTheDocument();
    expect(screen.getByText("Strong")).toHaveClass("text-status-present-text");
  });
});
