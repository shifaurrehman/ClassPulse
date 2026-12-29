import { describe, expect, it } from "vitest";

import { buildImportPlan, parseStudentsCsv } from "./import";

const parsed = (csv: string) => parseStudentsCsv(csv);

const live = {
  classes: [
    { id: "c-existing", name: "Grade 5 - A", archived_at: null },
    { id: "c-archived", name: "Grade 6 - Z", archived_at: "2026-11-01" },
  ],
  students: [
    { id: "s-active", full_name: "Existing Student", inactive_at: null },
    { id: "s-idle", full_name: "Idle Student", inactive_at: null },
    { id: "s-inactive", full_name: "Gone Student", inactive_at: "2026-11-01" },
    { id: "s-elsewhere", full_name: "Elsewhere Student", inactive_at: null },
  ],
  enrollments: [
    { student_id: "s-active", class_id: "c-existing", status: "active" },
    { student_id: "s-elsewhere", class_id: "c-existing", status: "active" },
    { student_id: "s-idle", class_id: "c-existing", status: "ended" },
  ],
};

describe("buildImportPlan (#73 dry-run)", () => {
  it("creates a new class and student for unknown names", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 7 - B,New Kid\n"), live);
    expect(plan.rows).toHaveLength(1);
    expect(plan.rows[0]).toMatchObject({ status: "import", newClass: true, newStudent: true });
    expect(plan.importCount).toBe(1);
    expect(plan.newClassNames).toEqual(["Grade 7 - B"]);
    expect(plan.newStudentNames).toEqual(["New Kid"]);
  });

  it("enrolls a known student (no active enrollment) without duplicating the student", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 7 - B,Idle Student\n"), live);
    expect(plan.rows[0]).toMatchObject({ status: "import", newStudent: false, newClass: true });
    expect(plan.newStudentNames).toEqual([]);
  });

  it("skips a row that matches the current active enrollment (idempotency)", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 5 - A,Existing Student\n"), live);
    expect(plan.rows[0].status).toBe("skip");
    expect(plan.skipCount).toBe(1);
    expect(plan.importCount).toBe(0);
  });

  it("errors when the student is actively enrolled in a different class", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 7 - B,Elsewhere Student\n"), live);
    expect(plan.rows[0].status).toBe("error");
    expect(plan.rows[0].error).toContain("Already active in Grade 5 - A");
  });

  it("errors when the named class is archived", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 6 - Z,New Kid\n"), live);
    expect(plan.rows[0].status).toBe("error");
    expect(plan.rows[0].error).toContain("archived");
  });

  it("treats an inactive student's name as new (active students are never duplicated)", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 5 - A,Gone Student\n"), live);
    expect(plan.rows[0]).toMatchObject({ status: "import", newStudent: true });
  });

  it("passes parse errors through and counts them", () => {
    const plan = buildImportPlan(parsed("class,name\nGrade 5 - A,\nGrade 5 - A,Ok Kid\n"), live);
    expect(plan.errorCount).toBe(1);
    expect(plan.rows[0].status).toBe("error");
    expect(plan.rows[1].status).toBe("import");
  });

  it("dedupes new class names across many rows", () => {
    const csv = ["class,name", "Grade 9 - A,A", "Grade 9 - A,B", "Grade 9 - A,C"].join("\n");
    const plan = buildImportPlan(parsed(csv), live);
    expect(plan.importCount).toBe(3);
    expect(plan.newClassNames).toEqual(["Grade 9 - A"]);
    expect(plan.newStudentNames).toHaveLength(3);
  });
});
