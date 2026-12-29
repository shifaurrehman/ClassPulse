// Bulk-import parsing (issue #54 / roadmap near-term) — the students/classes
// CSV. Complements csv.ts, which BUILDS RFC-4180; this module PARSES it.
// Pure parsing + Zod validation so web and mobile share one implementation
// (NFR-MAINT-01). Writes stay on the existing RLS-scoped paths — this module
// never talks to the database.

import { z } from "zod";

import { buildCsvText } from "./csv";

/** Two columns, one row per student; distinct class names create classes. */
export const STUDENTS_CSV_TEMPLATE = buildCsvText(
  ["class", "name"],
  [
    ["Grade 5 - A", "Fatima Noor"],
    ["Grade 5 - A", "Ali Hamza"],
  ],
);

/** Friendly cap — a school larger than this imports in batches. */
export const IMPORT_MAX_ROWS = 2000;

/** Row bounds mirror classFormSchema (1–80) and studentFormSchema (1–120). */
export const importRowSchema = z.object({
  class: z
    .string()
    .trim()
    .min(1, "Class is required")
    .max(80, "Class name must be at most 80 characters"),
  name: z
    .string()
    .trim()
    .min(1, "Student name is required")
    .max(120, "Student name must be at most 120 characters"),
});
export type ImportRowInput = z.infer<typeof importRowSchema>;

/** One parsed line: either a validated (class, name) pair or a per-row error. */
export type ParsedImportRow =
  | { row: number; ok: true; className: string; studentName: string }
  | { row: number; ok: false; error: string };

export interface ImportParseResult {
  /** File-level problem (missing/unknown header, too many rows, empty file). */
  fatal: string | null;
  rows: ParsedImportRow[];
  okCount: number;
  errorCount: number;
}

/** RFC-4180 record parser: quoted cells, escaped quotes, commas and
 *  newlines inside quotes, LF / CRLF / lone CR, and a leading BOM. */
export function parseCsvRecords(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell === "") {
      // Only a quote at the START of a cell opens quoting (RFC-4180); a
      // stray quote mid-cell is data, matching Excel's lenient reading.
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      record.push(cell);
      cell = "";
      continue;
    }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      record.push(cell);
      records.push(record);
      record = [];
      cell = "";
      continue;
    }
    cell += ch;
  }
  // A file without a trailing newline still has its last record.
  if (cell !== "" || record.length > 0) {
    record.push(cell);
    records.push(record);
  }
  return records;
}

const isBlankRecord = (record: string[]) =>
  record.length === 0 || (record.length === 1 && record[0].trim() === "");

const isHeaderRecord = (record: string[]) =>
  record.length === 2 &&
  record[0].trim().toLowerCase() === "class" &&
  record[1].trim().toLowerCase() === "name";

/** Parse a students/classes CSV into per-row results. Pure: no I/O, no DB. */
export function parseStudentsCsv(text: string): ImportParseResult {
  const records = parseCsvRecords(text);
  const first = records.findIndex((r) => !isBlankRecord(r));
  if (first === -1) {
    return { fatal: "The file is empty — it should start with the header line: class,name", rows: [], okCount: 0, errorCount: 0 };
  }
  if (!isHeaderRecord(records[first])) {
    return {
      fatal: 'The first line must be the header "class,name" — download the template for the format.',
      rows: [],
      okCount: 0,
      errorCount: 0,
    };
  }

  const dataCount = records.filter((r, i) => i > first && !isBlankRecord(r)).length;
  if (dataCount > IMPORT_MAX_ROWS) {
    return {
      fatal: `That's ${dataCount} rows — imports cap at ${IMPORT_MAX_ROWS}. Split the file and import in batches.`,
      rows: [],
      okCount: 0,
      errorCount: 0,
    };
  }

  // Exact (class, name) pairs — the second occurrence of a pair is a row error.
  const seen = new Set<string>();
  const rows: ParsedImportRow[] = [];
  let okCount = 0;
  let errorCount = 0;

  records.forEach((record, i) => {
    // Row numbers are 1-based record numbers (line numbers in the common
    // case — no embedded newlines): header is record 1.
    if (i <= first || isBlankRecord(record)) return;
    const row = i + 1;
    if (record.length !== 2) {
      rows.push({ row, ok: false, error: `Expected 2 columns (class, name) — found ${record.length}.` });
      errorCount++;
      return;
    }
    const parsed = importRowSchema.safeParse({ class: record[0], name: record[1] });
    if (!parsed.success) {
      rows.push({ row, ok: false, error: parsed.error.issues[0]?.message ?? "Invalid row." });
      errorCount++;
      return;
    }
    const key = `${parsed.data.class}\u0000${parsed.data.name}`;
    if (seen.has(key)) {
      rows.push({ row, ok: false, error: `Duplicate of an earlier row in this file (${parsed.data.name} in ${parsed.data.class}).` });
      errorCount++;
      return;
    }
    seen.add(key);
    rows.push({ row, ok: true, className: parsed.data.class, studentName: parsed.data.name });
    okCount++;
  });

  return { fatal: null, rows, okCount, errorCount };
}

// ---------------------------------------------------------------------------
// Dry-run plan (issue #73): join parsed rows against the school's live
// classes/students/enrollments so web and mobile preview identically. Pure —
// the caller supplies the rows its existing queries already return.

/** Minimal live-row shapes; both apps' hooks already select these fields. */
export interface ImportLiveClass {
  id: string;
  name: string;
  archived_at: string | null;
}
export interface ImportLiveStudent {
  id: string;
  full_name: string;
  inactive_at: string | null;
}
export interface ImportLiveEnrollment {
  student_id: string;
  class_id: string;
  status: string;
}

export interface ImportPlanRow {
  row: number;
  className: string;
  studentName: string;
  newClass: boolean;
  newStudent: boolean;
  status: "import" | "skip" | "error";
  error?: string;
}

export interface ImportPlan {
  rows: ImportPlanRow[];
  /** Rows that will write (enrollments, and possibly new class/student rows). */
  importCount: number;
  skipCount: number;
  errorCount: number;
  /** Distinct class names the commit will create (deduped over rows). */
  newClassNames: string[];
  /** Distinct student names the commit will create (deduped over rows). */
  newStudentNames: string[];
}

export function buildImportPlan(
  parsed: ImportParseResult,
  live: {
    classes: ImportLiveClass[];
    students: ImportLiveStudent[];
    enrollments: ImportLiveEnrollment[];
  },
): ImportPlan {
  const rows: ImportPlanRow[] = [];

  const activeClassByName = new Map<string, { id: string; archived: boolean }>();
  for (const c of live.classes) {
    const existing = activeClassByName.get(c.name);
    // Prefer an active class when the name is reused.
    if (!existing || (existing.archived && c.archived_at === null)) {
      activeClassByName.set(c.name, { id: c.id, archived: c.archived_at !== null });
    }
  }

  const activeStudentByName = new Map<string, string>();
  for (const s of live.students) {
    if (s.inactive_at === null) activeStudentByName.set(s.full_name, s.id);
  }

  const activeEnrollmentByStudent = new Map<string, string>(); // student_id → class_id
  for (const e of live.enrollments) {
    if (e.status === "active") activeEnrollmentByStudent.set(e.student_id, e.class_id);
  }

  const classById = new Map<string, string>();
  for (const c of live.classes) classById.set(c.id, c.name);

  let importCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (const r of parsed.rows) {
    if (!r.ok) {
      rows.push({ row: r.row, className: "", studentName: "", newClass: false, newStudent: false, status: "error", error: r.error });
      errorCount++;
      continue;
    }
    const cls = activeClassByName.get(r.className);
    if (cls?.archived) {
      rows.push({ ...r, newClass: false, newStudent: false, status: "error", error: `Class "${r.className}" is archived — unarchive it first.` });
      errorCount++;
      continue;
    }
    const studentId = activeStudentByName.get(r.studentName);
    if (studentId) {
      const enrolledIn = activeEnrollmentByStudent.get(studentId);
      // Skip only when the row names the class the student is actively
      // enrolled in. (Guarding on cls also stops a student with no active
      // enrollment matched against a NEW class from hitting
      // undefined === undefined and being wrongly skipped.)
      if (cls && enrolledIn === cls.id) {
        rows.push({ ...r, newClass: false, newStudent: false, status: "skip" });
        skipCount++;
        continue;
      }
      if (enrolledIn) {
        rows.push({ ...r, newClass: false, newStudent: false, status: "error", error: `Already active in ${classById.get(enrolledIn) ?? "another class"} — use Transfer on the Students page.` });
        errorCount++;
        continue;
      }
      // Known student, no active enrollment → enroll only. The class may
      // still be new (the commit creates it in Phase 1).
      rows.push({ ...r, newClass: !cls, newStudent: false, status: "import" });
      importCount++;
      continue;
    }
    // New student; the class may also be new.
    rows.push({ ...r, newClass: !cls, newStudent: true, status: "import" });
    importCount++;
  }

  const importRows = rows.filter((r) => r.status === "import");
  return {
    rows,
    importCount,
    skipCount,
    errorCount,
    newClassNames: [...new Set(importRows.filter((r) => r.newClass).map((r) => r.className))],
    newStudentNames: [...new Set(importRows.filter((r) => r.newStudent).map((r) => r.studentName))],
  };
}
