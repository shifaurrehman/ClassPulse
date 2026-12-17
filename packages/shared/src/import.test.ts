import { describe, expect, it } from "vitest";

import { parseCsvRecords, parseStudentsCsv, STUDENTS_CSV_TEMPLATE } from "./import";

describe("parseCsvRecords (RFC-4180)", () => {
  it("parses plain rows and strips a leading BOM", () => {
    const text = "﻿class,name\nGrade 5 - A,Fatima Noor";
    expect(parseCsvRecords(text)).toEqual([
      ["class", "name"],
      ["Grade 5 - A", "Fatima Noor"],
    ]);
  });

  it("handles LF, CRLF, and lone CR line endings", () => {
    expect(parseCsvRecords("a,b\nc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
    expect(parseCsvRecords("a,b\r\nc,d\r\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
    expect(parseCsvRecords("a,b\rc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("keeps quoted commas and escaped quotes inside cells", () => {
    expect(parseCsvRecords('"Grade 5 - A","Noor, Fatima"')).toEqual([
      ["Grade 5 - A", "Noor, Fatima"],
    ]);
    expect(parseCsvRecords('"Ali ""The Great"" Hamza"')).toEqual([['Ali "The Great" Hamza']]);
  });

  it("keeps a quoted newline inside a cell and flushes an unterminated last row", () => {
    expect(parseCsvRecords('"a\nb",c')).toEqual([["a\nb", "c"]]);
    expect(parseCsvRecords("a,b")).toEqual([["a", "b"]]);
  });

  it("treats a stray quote mid-cell as data (lenient like Excel)", () => {
    expect(parseCsvRecords("O'Neil,5\"2")).toEqual([["O'Neil", '5"2']]);
  });
});

describe("parseStudentsCsv", () => {
  it("parses the shipped template", () => {
    const result = parseStudentsCsv(STUDENTS_CSV_TEMPLATE);
    expect(result.fatal).toBeNull();
    expect(result.okCount).toBe(2);
    expect(result.rows[0]).toEqual({ row: 2, ok: true, className: "Grade 5 - A", studentName: "Fatima Noor" });
  });

  it("trims whitespace around both cells", () => {
    const result = parseStudentsCsv("class,name\n  Grade 5 - A ,  Fatima Noor  ");
    expect(result.rows[0]).toEqual({ row: 2, ok: true, className: "Grade 5 - A", studentName: "Fatima Noor" });
  });

  it("rejects an empty file, a header-only file, and a missing header", () => {
    expect(parseStudentsCsv("").fatal).toMatch(/empty/i);
    expect(parseStudentsCsv("\n\n").fatal).toMatch(/empty/i);
    expect(parseStudentsCsv("class,name\n").rows).toEqual([]);
    expect(parseStudentsCsv("Grade 5 - A,Fatima Noor").fatal).toMatch(/header/i);
    expect(parseStudentsCsv("classname,x").fatal).toMatch(/header/i);
  });

  it("reports per-row errors: wrong column count, bounds, empty cells", () => {
    const result = parseStudentsCsv(
      "class,name\nGrade 5 - A,Fatima,Noor\n" +
        `${"x".repeat(81)},Fatima\n` +
        `Grade 5 - A,${"y".repeat(121)}\n` +
        "Grade 5 - A,\n" +
        ",Fatima\n",
    );
    expect(result.fatal).toBeNull();
    expect(result.okCount).toBe(0);
    expect(result.errorCount).toBe(5);
    for (const r of result.rows) {
      expect(!r.ok && r.error).toBeTruthy();
    }
    expect(!result.rows[0].ok && result.rows[0].error).toMatch(/found 3/i);
    expect(!result.rows[1].ok && result.rows[1].error).toMatch(/80 characters/i);
    expect(!result.rows[2].ok && result.rows[2].error).toMatch(/120 characters/i);
    expect(!result.rows[3].ok && result.rows[3].error).toMatch(/Student name is required/i);
    expect(!result.rows[4].ok && result.rows[4].error).toMatch(/Class is required/i);
  });

  it("flags the second occurrence of an exact (class, name) pair", () => {
    const result = parseStudentsCsv("class,name\nGrade 5 - A,Fatima\nGrade 5 - A,Fatima\nGrade 5 - B,Fatima\n");
    expect(result.okCount).toBe(2);
    expect(result.errorCount).toBe(1);
    expect(!result.rows[1].ok && result.rows[1].error).toMatch(/Duplicate/i);
    // Same student name in another class is NOT a duplicate.
    expect(result.rows[2]).toEqual({ row: 4, ok: true, className: "Grade 5 - B", studentName: "Fatima" });
  });

  it("skips blank lines and handles unicode names", () => {
    const result = parseStudentsCsv("class,name\n\nGrade 5 - A,علی حمزہ\n\n");
    expect(result.rows).toEqual([{ row: 3, ok: true, className: "Grade 5 - A", studentName: "علی حمزہ" }]);
  });

  it("caps the row count with a friendly fatal error", () => {
    const rows = Array.from({ length: 2001 }, () => "Grade 5 - A,Student").join("\n");
    const result = parseStudentsCsv(`class,name\n${rows}`);
    expect(result.fatal).toMatch(/2001 rows/i);
    expect(result.rows).toEqual([]);
  });

  it("keeps quoted commas and newlines intact end-to-end", () => {
    const result = parseStudentsCsv('class,name\n"Grade 5 - A","Noor, Fatima"\n"Grade 6 - B","Ali\nHamza"');
    expect(result.okCount).toBe(2);
    expect(result.rows[0]).toEqual({ row: 2, ok: true, className: "Grade 5 - A", studentName: "Noor, Fatima" });
    expect(result.rows[1]).toEqual({ row: 3, ok: true, className: "Grade 6 - B", studentName: "Ali\nHamza" });
  });
});
