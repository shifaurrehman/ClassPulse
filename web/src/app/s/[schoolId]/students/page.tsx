"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  parseClassPulseError,
  qk,
  studentFormSchema,
  type StudentFormInput,
} from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClasses, useCurrentYear, useEnrollments, useStudents } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSchoolStore } from "@/lib/school-store";

import { ImportStudentsDialog } from "@/components/students/import-students-dialog";

function StudentDialog({
  open,
  onOpenChange,
  schoolId,
  student,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  schoolId: string;
  student?: { id: string; full_name: string };
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();
  const form = useForm<StudentFormInput>({
    resolver: standardSchemaResolver(studentFormSchema),
    defaultValues: { full_name: student?.full_name ?? "" },
  });

  const save = useMutation({
    mutationFn: async (values: StudentFormInput) => {
      if (student) {
        const { error } = await supabase
          .from("students")
          .update({ full_name: values.full_name.trim() })
          .eq("id", student.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("students").insert({
          school_id: schoolId,
          full_name: values.full_name.trim(),
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students });
      toast.success(student ? "Student updated." : "Student added.");
      onOpenChange(false);
      form.reset();
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{student ? "Edit student" : "Add student"}</DialogTitle>
          <DialogDescription>Students never have logins (D03/D04).</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => save.mutateAsync(v))} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="student-name">Full name</Label>
            <Input id="student-name" {...form.register("full_name")} />
            {form.formState.errors.full_name && (
              <p className="text-xs text-destructive">{form.formState.errors.full_name.message}</p>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EnrollDialog({
  open,
  onOpenChange,
  schoolId,
  studentId,
  studentName,
  currentEnrollmentId,
  currentClassName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  schoolId: string;
  studentId: string;
  studentName: string;
  currentEnrollmentId: string | null;
  currentClassName: string | null;
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();
  const classes = useClasses(schoolId, { activeOnly: true });
  const year = useCurrentYear(schoolId);
  const [classId, setClassId] = useState("");

  const enroll = useMutation({
    mutationFn: async () => {
      // FR-STUDENT-05 transfer: end old enrollment, insert new one. Two writes —
      // known non-atomic MVP trade-off (DATABASE_DESIGN §3).
      if (currentEnrollmentId) {
        const { error } = await supabase
          .from("class_students")
          .update({ status: "inactive", ended_at: new Date().toISOString() })
          .eq("id", currentEnrollmentId);
        if (error) throw error;
      }
      const { error } = await supabase.from("class_students").insert({
        school_id: schoolId,
        class_id: classId,
        student_id: studentId,
        academic_year_id: year.data!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).roster(classId) });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      toast.success(currentEnrollmentId ? "Student transferred." : "Student enrolled.");
      onOpenChange(false);
      setClassId("");
    },
    onError: (err) => {
      if (/uq_class_students_active_year/i.test(String((err as { message?: string })?.message ?? ""))) {
        toast.error("This student already has an active enrollment this academic year.");
        return;
      }
      toast.error(parseClassPulseError(err).message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{currentEnrollmentId ? "Transfer student" : "Enroll student"}</DialogTitle>
          <DialogDescription>
            {studentName}
            {currentClassName ? ` — currently in ${currentClassName}.` : " — not enrolled yet."} One
            active enrollment per academic year.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Class</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {(classes.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button disabled={!classId || enroll.isPending} onClick={() => enroll.mutate()}>
              {enroll.isPending ? "Saving…" : currentEnrollmentId ? "Transfer" : "Enroll"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function StudentsPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  // AD-18/AD-25: management screens render read-only for Vice Principals —
  // principal-only write actions are hidden here; RLS remains the floor.
  const isPrincipal = useSchoolStore((s) => s.active?.role === "principal");
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const allClasses = useClasses(schoolId, { activeOnly: false });
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();
  const [studentDialog, setStudentDialog] = useState<
    { mode: "create" } | { mode: "edit"; id: string; full_name: string } | null
  >(null);
  const [enrollDialog, setEnrollDialog] = useState<{
    studentId: string;
    studentName: string;
    enrollmentId: string | null;
    className: string | null;
  } | null>(null);
  const [deactivate, setDeactivate] = useState<{ id: string; full_name: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // Filters: free-text name search + class (including "not enrolled").
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");

  // active enrollment per student + class-name lookup
  const activeEnrollmentByStudent = useMemo(() => {
    const map = new Map<string, { enrollmentId: string; classId: string }>();
    for (const e of enrollments.data ?? []) {
      if (e.status === "active") map.set(e.student_id, { enrollmentId: e.id, classId: e.class_id });
    }
    return map;
  }, [enrollments.data]);
  const classById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allClasses.data ?? []) map.set(c.id, c.name);
    return map;
  }, [allClasses.data]);

  const doDeactivate = useMutation({
    mutationFn: async (id: string) => {
      const now = new Date().toISOString();
      const { error: enrollmentError } = await supabase
        .from("class_students")
        .update({ status: "inactive", ended_at: now })
        .eq("school_id", schoolId)
        .eq("student_id", id)
        .eq("status", "active");
      if (enrollmentError) throw enrollmentError;

      const { error } = await supabase
        .from("students")
        .update({ inactive_at: now })
        .eq("school_id", schoolId)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Student deactivated. Attendance history is preserved.");
      setDeactivate(null);
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance }),
      ]);
    },
  });

  const active = (students.data ?? []).filter((s) => s.inactive_at === null);
  const inactive = (students.data ?? []).filter((s) => s.inactive_at !== null);

  const query = search.trim().toLowerCase();
  const visible = active.filter((s) => {
    if (query && !s.full_name.toLowerCase().includes(query)) return false;
    if (classFilter === "unenrolled") {
      return !activeEnrollmentByStudent.has(s.id);
    }
    if (classFilter !== "all") {
      return activeEnrollmentByStudent.get(s.id)?.classId === classFilter;
    }
    return true;
  });
  const filterActiveClasses = (allClasses.data ?? []).filter((c) => c.archived_at === null);
  const filtersApplied = query !== "" || classFilter !== "all";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Students</h1>
          <p className="text-sm text-muted-foreground">
            {active.length} active · {inactive.length} inactive
          </p>
        </div>
        {isPrincipal && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              Import CSV
            </Button>
            <Button onClick={() => setStudentDialog({ mode: "create" })}>Add student</Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="pt-6">
          {/* Filter toolbar: name search + class filter + live count */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
              />
              <Input
                aria-label="Search students by name"
                className="pl-9"
                placeholder="Search by name…"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes</SelectItem>
                <SelectItem value="unenrolled">Not enrolled</SelectItem>
                {filterActiveClasses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="ml-auto text-xs tabular text-ink-muted">
              {visible.length} of {active.length} student{active.length === 1 ? "" : "s"}
            </span>
          </div>
          {students.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : active.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No students yet. Add students, then enroll them into classes.
            </p>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-muted-foreground">No students match the current filters.</p>
              {filtersApplied && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setClassFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((s) => {
                  const enr = activeEnrollmentByStudent.get(s.id);
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.full_name}</TableCell>
                      <TableCell>
                        {enr ? classById.get(enr.classId) ?? "—" : <span className="text-muted-foreground">Not enrolled</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        {isPrincipal && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setEnrollDialog({
                                  studentId: s.id,
                                  studentName: s.full_name,
                                  enrollmentId: enr?.enrollmentId ?? null,
                                  className: enr ? classById.get(enr.classId) ?? null : null,
                                })
                              }
                            >
                              {enr ? "Transfer" : "Enroll"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setStudentDialog({ mode: "edit", id: s.id, full_name: s.full_name })}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() => setDeactivate({ id: s.id, full_name: s.full_name })}
                            >
                              Deactivate
                            </Button>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {inactive.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Inactive</CardTitle>
            <CardDescription>History preserved (NFR-INT-02).</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {inactive.map((s) => (
              <Badge key={s.id} variant="outline">
                {s.full_name}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {studentDialog && (
        <StudentDialog
          open
          onOpenChange={() => setStudentDialog(null)}
          schoolId={schoolId}
          student={studentDialog.mode === "edit" ? { id: studentDialog.id, full_name: studentDialog.full_name } : undefined}
        />
      )}

      <ImportStudentsDialog open={importOpen} onOpenChange={setImportOpen} schoolId={schoolId} />

      {enrollDialog && (
        <EnrollDialog
          open
          onOpenChange={() => setEnrollDialog(null)}
          schoolId={schoolId}
          studentId={enrollDialog.studentId}
          studentName={enrollDialog.studentName}
          currentEnrollmentId={enrollDialog.enrollmentId}
          currentClassName={enrollDialog.className}
        />
      )}

      <AlertDialog open={!!deactivate} onOpenChange={(v) => !v && setDeactivate(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {deactivate?.full_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The student stops appearing for new attendance. All past attendance stays intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deactivate && doDeactivate.mutate(deactivate.id)}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
