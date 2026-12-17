"use client";

import { useMemo, useRef, useState } from "react";
import { UploadIcon } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  parseClassPulseError,
  parseStudentsCsv,
  qk,
  STUDENTS_CSV_TEMPLATE,
} from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useClasses, useCurrentYear, useEnrollments, useStudents } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Students → Import CSV (issue #54). Parse client-side (shared module),
 *  dry-run the preview against live data, then commit through the exact
 *  write paths the students/classes pages already use — PostgREST inserts
 *  under principal RLS; no new privileged path. Re-running is idempotent:
 *  previously created rows preview as skips. */

type Step = "upload" | "preview" | "result";

interface PlanRow {
  row: number;
  className: string;
  studentName: string;
  newClass: boolean;
  newStudent: boolean;
  status: "import" | "skip" | "error";
  error?: string;
}

interface ImportSummary {
  classesCreated: number;
  studentsCreated: number;
  enrolled: number;
  skipped: number;
}

const ACTION_BADGE: Record<string, string> = {
  import: "bg-status-present-bg text-status-present-text",
  skip: "border-line bg-subtle text-ink-secondary",
  error: "bg-status-absent-bg text-status-absent-text",
};

export function ImportStudentsDialog({
  open,
  onOpenChange,
  schoolId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  schoolId: string;
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();
  const classes = useClasses(schoolId, { activeOnly: false });
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const year = useCurrentYear(schoolId);
  const fileInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("upload");
  const [fatal, setFatal] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [commitError, setCommitError] = useState<string | null>(null);
  // Parsed rows drive the preview; the plan joins them against live data.
  const [parsed, setParsed] = useState<ReturnType<typeof parseStudentsCsv> | null>(null);

  const activeClassByName = useMemo(() => {
    const map = new Map<string, { id: string; archived: boolean }>();
    for (const c of classes.data ?? []) {
      const existing = map.get(c.name);
      // Prefer an active class when the name is reused.
      if (!existing || (existing.archived && c.archived_at === null)) {
        map.set(c.name, { id: c.id, archived: c.archived_at !== null });
      }
    }
    return map;
  }, [classes.data]);

  const activeStudentByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students.data ?? []) {
      if (s.inactive_at === null) map.set(s.full_name, s.id);
    }
    return map;
  }, [students.data]);

  const activeEnrollmentByStudent = useMemo(() => {
    const map = new Map<string, string>(); // student_id → class_id
    for (const e of enrollments.data ?? []) {
      if (e.status === "active") map.set(e.student_id, e.class_id);
    }
    return map;
  }, [enrollments.data]);

  const classById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classes.data ?? []) map.set(c.id, c.name);
    return map;
  }, [classes.data]);

  /** Dry-run plan: join parsed rows against live classes/students/enrollments. */
  const plan: PlanRow[] = useMemo(() => {
    if (!parsed || parsed.fatal) return [];
    const rows: PlanRow[] = [];

    for (const r of parsed.rows) {
      if (!r.ok) {
        rows.push({ row: r.row, className: "", studentName: "", newClass: false, newStudent: false, status: "error", error: r.error });
        continue;
      }
      const cls = activeClassByName.get(r.className);
      if (cls?.archived) {
        rows.push({ ...r, newClass: false, newStudent: false, status: "error", error: `Class "${r.className}" is archived — unarchive it first.` });
        continue;
      }
      const studentId = activeStudentByName.get(r.studentName);
      if (studentId) {
        const enrolledIn = activeEnrollmentByStudent.get(studentId);
        if (enrolledIn === cls?.id) {
          rows.push({ ...r, newClass: false, newStudent: false, status: "skip" });
          continue;
        }
        if (enrolledIn) {
          rows.push({ ...r, newClass: false, newStudent: false, status: "error", error: `Already active in ${classById.get(enrolledIn) ?? "another class"} — use Transfer on the Students page.` });
          continue;
        }
        // Known student, no active enrollment → enroll only.
        rows.push({ ...r, newClass: false, newStudent: false, status: "import" });
        continue;
      }
      // New student; the class may also be new. Both counts dedupe over the
      // import rows (multiple students share one created class).
      rows.push({ ...r, newClass: !cls, newStudent: true, status: "import" });
    }
    return rows;
  }, [parsed, activeClassByName, activeStudentByName, activeEnrollmentByStudent, classById]);

  const importRows = plan.filter((r) => r.status === "import");
  const skipCount = plan.filter((r) => r.status === "skip").length;
  const errorCount = plan.filter((r) => r.status === "error").length;
  const newClassCount = new Set(importRows.filter((r) => r.newClass).map((r) => r.className)).size;
  const newStudentCount = new Set(importRows.filter((r) => r.newStudent).map((r) => r.studentName)).size;

  const commit = useMutation({
    mutationFn: async () => {
      const yearId = year.data?.id;
      if (!yearId) throw new Error("No current academic year for this school — imports need one.");
      setCommitError(null);

      const classIdByName = new Map(activeClassByName.entries());
      // Phase 1 — create missing classes (same insert as the Classes page).
      if (newClassCount > 0) {
        const names = [...new Set(importRows.filter((r) => r.newClass).map((r) => r.className))];
        const { data, error } = await supabase
          .from("classes")
          .insert(names.map((name) => ({ school_id: schoolId, academic_year_id: yearId, name })))
          .select("id, name");
        if (error) throw new Error(`No classes were created: ${parseClassPulseError(error).message}`);
        for (const c of data ?? []) classIdByName.set(c.name, { id: c.id, archived: false });
      }

      const studentIdByName = new Map(activeStudentByName.entries());
      // Phase 2 — create new students (same insert as the Students page).
      if (newStudentCount > 0) {
        const names = [...new Set(importRows.filter((r) => r.newStudent).map((r) => r.studentName))];
        const { data, error } = await supabase
          .from("students")
          .insert(names.map((full_name) => ({ school_id: schoolId, full_name })))
          .select("id, full_name");
        if (error) {
          throw new Error(
            `Student creation failed: ${parseClassPulseError(error).message} Classes were created — re-run the import; created rows are skipped.`,
          );
        }
        for (const s of data ?? []) studentIdByName.set(s.full_name, s.id);
      }

      // Phase 3 — enrollments (same insert as Enroll; one active per year).
      const enrollmentPayloads = importRows.map((r) => {
        const cls = classIdByName.get(r.className);
        const studentId = studentIdByName.get(r.studentName);
        if (!cls || !studentId) throw new Error(`Missing class or student for row ${r.row} — re-run the import.`);
        return { school_id: schoolId, class_id: cls.id, student_id: studentId, academic_year_id: yearId };
      });
      if (enrollmentPayloads.length > 0) {
        const { error } = await supabase.from("class_students").insert(enrollmentPayloads);
        if (error) {
          if (/uq_class_students_active_year/i.test(error.message)) {
            throw new Error(
              "Some students were enrolled elsewhere while the import ran. Re-run the import — already-enrolled rows are skipped.",
            );
          }
          throw new Error(`Enrollment failed: ${parseClassPulseError(error).message} Re-run the import to continue.`);
        }
      }

      return {
        classesCreated: newClassCount,
        studentsCreated: newStudentCount,
        enrolled: importRows.length,
        skipped: skipCount,
      } satisfies ImportSummary;
    },
    onSuccess: (result) => {
      setSummary(result);
      setStep("result");
      toast.success(`Imported ${result.enrolled} row${result.enrolled === 1 ? "" : "s"}.`);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance }),
      ]);
    },
    onError: (err) => {
      setCommitError(err instanceof Error ? err.message : parseClassPulseError(err).message);
      setStep("result");
    },
    onSettled: async () => {
      // Refetch even on failure so a retry previews the true current state.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments }),
      ]);
    },
  });

  const reset = () => {
    setStep("upload");
    setFatal(null);
    setParsed(null);
    setSummary(null);
    setCommitError(null);
    commit.reset();
    if (fileInput.current) fileInput.current.value = "";
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const result = parseStudentsCsv(text);
    if (result.fatal) {
      setFatal(result.fatal);
      setParsed(null);
      return;
    }
    setFatal(null);
    setParsed(result);
    setStep("preview");
  };

  const downloadTemplate = () => {
    const blob = new Blob([STUDENTS_CSV_TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "classpulse-students-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const close = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Import students</DialogTitle>
          <DialogDescription>
            One row per student — distinct class names create classes; existing
            students are enrolled, never duplicated.
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium transition-colors hover:bg-muted">
                <input
                  ref={fileInput}
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => void onFile(e.target.files?.[0])}
                />
                <UploadIcon aria-hidden="true" className="size-4" />
                Choose CSV file…
              </label>
              <Button variant="outline" onClick={downloadTemplate}>
                Download template
              </Button>
            </div>
            {fatal && (
              <p className="rounded-lg bg-status-absent-bg px-3 py-2 text-[13px] font-medium text-status-absent-text">
                {fatal}
              </p>
            )}
          </div>
        )}

        {step === "preview" && parsed && (
          <div className="space-y-4">
            <p className="tabular text-sm text-ink-secondary">
              <span className="font-semibold text-ink-primary">{importRows.length}</span> to import ·{" "}
              {newClassCount} new class{newClassCount === 1 ? "" : "es"} ·{" "}
              {newStudentCount} new student{newStudentCount === 1 ? "" : "s"} · {skipCount} skipped ·{" "}
              {errorCount} error{errorCount === 1 ? "" : "s"}
            </p>
            <div className="max-h-[50vh] overflow-y-auto rounded-lg border border-line">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-subtle/60 text-left text-[11px] tracking-wider text-ink-muted uppercase">
                  <tr className="border-b border-line">
                    <th scope="col" className="px-3 py-2 font-medium">Row</th>
                    <th scope="col" className="px-3 py-2 font-medium">Class</th>
                    <th scope="col" className="px-3 py-2 font-medium">Student</th>
                    <th scope="col" className="px-3 py-2 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {plan.map((r) => (
                    <tr key={r.row} className={r.status === "error" ? "bg-status-absent-bg/40" : undefined}>
                      <td className="tabular px-3 py-2 text-ink-muted">{r.row}</td>
                      <td className="px-3 py-2 font-medium text-ink-primary">{r.className || "—"}</td>
                      <td className="px-3 py-2 text-ink-secondary">{r.studentName || "—"}</td>
                      <td className="px-3 py-2">
                        {r.status === "error" ? (
                          <span className="text-[12px] leading-snug text-status-absent-text">{r.error}</span>
                        ) : (
                          <Badge className={ACTION_BADGE[r.status]}>
                            {r.status === "skip"
                              ? "Already enrolled"
                              : r.newClass && r.newStudent
                                ? "Create class + student"
                                : r.newStudent
                                  ? "Create student"
                                  : "Enroll"}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={reset} disabled={commit.isPending}>
                Back
              </Button>
              <Button
                disabled={commit.isPending || importRows.length === 0}
                onClick={() => commit.mutate()}
              >
                {commit.isPending ? "Importing…" : `Import ${importRows.length} row${importRows.length === 1 ? "" : "s"}`}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "result" && (
          <div className="space-y-4">
            {commitError ? (
              <p className="rounded-lg bg-status-absent-bg px-3 py-2 text-[13px] font-medium text-status-absent-text">
                {commitError}
              </p>
            ) : (
              summary && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: "Classes created", value: summary.classesCreated },
                    { label: "Students created", value: summary.studentsCreated },
                    { label: "Enrollments", value: summary.enrolled },
                    { label: "Skipped", value: summary.skipped },
                  ].map((tile) => (
                    <div key={tile.label} className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
                      <div className="text-[11px] text-ink-muted">{tile.label}</div>
                      <div className="tabular mt-px text-[15px] font-bold text-ink-primary">{tile.value}</div>
                    </div>
                  ))}
                </div>
              )
            )}
            <DialogFooter>
              <Button variant="outline" onClick={reset}>
                Import another file
              </Button>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
