import { describe, expect, it, vi } from "vitest";

// export.ts imports jspdf at module top; keep the browser-only PDF machinery
// out of the node test environment — only csvEscape is under test here.
vi.mock("jspdf", () => ({ jsPDF: class {} }));
vi.mock("jspdf-autotable", () => ({ default: vi.fn() }));

import { csvEscape } from "@/lib/export";

describe("csvEscape (RFC-4180)", () => {
  it("leaves plain values untouched", () => {
    expect(csvEscape("Grade 3 - A")).toBe("Grade 3 - A");
    expect(csvEscape(98.5)).toBe("98.5");
    expect(csvEscape("2026-12-09")).toBe("2026-12-09");
  });
  it("quotes cells containing commas, quotes, or newlines", () => {
    expect(csvEscape("Khan, Aisha")).toBe('"Khan, Aisha"');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
  });
  it("renders null and undefined as empty cells", () => {
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(undefined)).toBe("");
  });
});
