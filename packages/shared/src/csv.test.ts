import { describe, expect, it } from "vitest";

import { buildCsvText, csvEscape } from "./csv";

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

describe("buildCsvText", () => {
  it("joins headers and rows with RFC-4180 escaping", () => {
    expect(
      buildCsvText(
        ["Student", "Present", "Rate"],
        [
          ["Aisha Khan", 9, "90%"],
          ["Khan, Aisha", 8, null],
        ],
      ),
    ).toBe('Student,Present,Rate\nAisha Khan,9,90%\n"Khan, Aisha",8,');
  });
});