import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Text, TextInput, View } from "react-native";

import {
  mobileRoutes,
  parseClassPulseError,
  qk,
  studentFormSchema,
  type StudentFormInput,
} from "@classpulse/shared";

import {
  Card,
  Heading,
  InlineAction,
  LoadingState,
  Notice,
  PrimaryButton,
  Screen,
  SectionTitle,
  TextField,
} from "@/components/ui";
import { ConfirmDialog, Dialog } from "@/components/dialog";
import { PickerField } from "@/components/picker-field";
import { useClasses, useCurrentYear, useEnrollments, useStudents } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { getSupabaseClient } from "@/lib/supabase";

type StudentDialog = { mode: "create" } | { mode: "edit"; id: string; full_name: string };

/** Students (F07, AD-25 parity): the Principal manages students from the
 *  phone — create/edit/deactivate, enroll/transfer preserving history.
 *  Writes ride the same paths as web (RLS remains the floor). */
export default function StudentsScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const router = useRouter();
  // AD-18/AD-25: the screen renders for VPs read-only — principal-only
  // write actions are hidden; RLS remains the floor.
  const isPrincipal = useSchoolStore((state) => state.active?.role) === "principal";
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const classes = useClasses(schoolId);
  const year = useCurrentYear(schoolId);
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();

  const [studentDialog, setStudentDialog] = useState<StudentDialog | null>(null);
  const [enrollDialog, setEnrollDialog] = useState<{
    studentId: string;
    studentName: string;
    enrollmentId: string | null;
    className: string | null;
  } | null>(null);
  const [deactivate, setDeactivate] = useState<{ id: string; full_name: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // Filters: free-text name search + class (including "not enrolled").
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [enrollClassId, setEnrollClassId] = useState("");

  const studentForm = useForm<StudentFormInput>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: { full_name: "" },
  });

  useEffect(() => {
    if (studentDialog) {
      studentForm.reset({
        full_name: studentDialog.mode === "edit" ? studentDialog.full_name : "",
      });
      setFormError(null);
    }
  }, [studentDialog, studentForm]);

  const activeEnrollmentByStudent = useMemo(() => {
    const map = new Map<string, { enrollmentId: string; classId: string }>();
    for (const enrollment of enrollments.data ?? []) {
      if (enrollment.status === "active") {
        map.set(enrollment.student_id, {
          enrollmentId: enrollment.id,
          classId: enrollment.class_id,
        });
      }
    }
    return map;
  }, [enrollments.data]);

  const classById = useMemo(() => {
    const map = new Map<string, string>();
    for (const classItem of classes.data ?? []) map.set(classItem.id, classItem.name);
    return map;
  }, [classes.data]);

  const saveStudent = useMutation({
    mutationFn: async (values: StudentFormInput) => {
      if (!studentDialog) return;
      if (studentDialog.mode === "edit") {
        const { error } = await supabase
          .from("students")
          .update({ full_name: values.full_name.trim() })
          .eq("id", studentDialog.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("students")
          .insert({ school_id: schoolId, full_name: values.full_name.trim() });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students });
      setStudentDialog(null);
    },
    onError: (err) => setFormError(parseClassPulseError(err).message),
  });

  const enroll = useMutation({
    mutationFn: async () => {
      if (!enrollDialog || !enrollClassId) return;
      // FR-STUDENT-05 transfer: end old enrollment, insert new one. Two
      // writes — known non-atomic MVP trade-off (DATABASE_DESIGN §3).
      if (enrollDialog.enrollmentId) {
        const { error } = await supabase
          .from("class_students")
          .update({ status: "inactive", ended_at: new Date().toISOString() })
          .eq("id", enrollDialog.enrollmentId);
        if (error) throw error;
      }
      if (!year.data) throw new Error("The academic year is still loading — try again.");
      const { error } = await supabase.from("class_students").insert({
        school_id: schoolId,
        class_id: enrollClassId,
        student_id: enrollDialog.studentId,
        academic_year_id: year.data.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).roster(enrollClassId) });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      setEnrollDialog(null);
      setEnrollClassId("");
    },
    onError: (err) => {
      if (/uq_class_students_active_year/i.test(String((err as { message?: string })?.message ?? ""))) {
        setFormError("This student already has an active enrollment this academic year.");
        return;
      }
      setFormError(parseClassPulseError(err).message);
    },
  });

  const deactivateStudent = useMutation({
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
      setDeactivate(null);
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
    },
  });

  const activeStudents = (students.data ?? []).filter((s) => s.inactive_at === null);
  const inactiveStudents = (students.data ?? []).filter((s) => s.inactive_at !== null);

  const query = search.trim().toLowerCase();
  const visibleStudents = activeStudents.filter((student) => {
    if (query && !student.full_name.toLowerCase().includes(query)) return false;
    if (classFilter === "unenrolled") {
      return !activeEnrollmentByStudent.has(student.id);
    }
    if (classFilter !== "all") {
      return activeEnrollmentByStudent.get(student.id)?.classId === classFilter;
    }
    return true;
  });
  const filtersApplied = query !== "" || classFilter !== "all";
  const filterActiveClasses = (classes.data ?? []).filter(
    (classItem) => classItem.archived_at === null,
  );

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title="Students"
        description={`${activeStudents.length} active · ${inactiveStudents.length} inactive`}
      />
      {pageError ? <Notice>{pageError}</Notice> : null}
      {isPrincipal ? (
        <View className="gap-3">
          <PrimaryButton label="Add student" onPress={() => setStudentDialog({ mode: "create" })} />
          {/* #73: roster import — platform-independence parity with web. */}
          <PrimaryButton
            label="Import students from CSV"
            variant="outline"
            onPress={() => router.push(mobileRoutes.importStudents(schoolId))}
          />
        </View>
      ) : null}

      {students.isLoading || enrollments.isLoading ? <LoadingState /> : null}
      {students.error ? (
        <Notice>{parseClassPulseError(students.error).message}</Notice>
      ) : null}

      {filterActiveClasses.length > 0 ? (
        <PickerField
          label="Filter by class"
          value={classFilter}
          onValueChange={setClassFilter}
          options={[
            { value: "all", label: "All classes" },
            { value: "unenrolled", label: "Not enrolled" },
            ...filterActiveClasses.map((classItem) => ({
              value: classItem.id,
              label: classItem.name,
            })),
          ]}
        />
      ) : null}
      <View className="gap-1.5">
        <Text className="text-sm font-medium text-ink-primary dark:text-dark-ink-primary">
          Search by name
        </Text>
        <TextInput
          accessibilityLabel="Search students by name"
          autoCapitalize="none"
          autoCorrect={false}
          className="min-h-12 rounded-xl border border-hairline bg-surface px-3 text-base text-ink-primary dark:border-dark-border dark:bg-dark-elevated dark:text-dark-ink-primary"
          placeholder="Search…"
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
        />
        <Text className="text-xs tabular-nums text-ink-muted dark:text-dark-ink-muted">
          {visibleStudents.length} of {activeStudents.length} student
          {activeStudents.length === 1 ? "" : "s"}
        </Text>
      </View>

      {visibleStudents.map((student) => {
        const enrollment = activeEnrollmentByStudent.get(student.id);
        const className = enrollment ? classById.get(enrollment.classId) : undefined;
        return (
          <Card key={student.id}>
            <Text className="text-lg font-semibold text-ink-primary dark:text-dark-ink-primary">
              {student.full_name}
            </Text>
            <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
              {className ?? "Not enrolled"}
            </Text>
            {isPrincipal ? (
              <View className="flex-row flex-wrap gap-4">
                <InlineAction
                  label={enrollment ? "Transfer" : "Enroll"}
                  onPress={() =>
                    setEnrollDialog({
                      studentId: student.id,
                      studentName: student.full_name,
                      enrollmentId: enrollment?.enrollmentId ?? null,
                      className: className ?? null,
                    })
                  }
                />
                <InlineAction
                  label="Edit"
                  onPress={() =>
                    setStudentDialog({ mode: "edit", id: student.id, full_name: student.full_name })
                  }
                />
                <InlineAction
                  label="Deactivate"
                  onPress={() => setDeactivate({ id: student.id, full_name: student.full_name })}
                />
              </View>
            ) : null}
          </Card>
        );
      })}
      {!students.isLoading && !students.error && activeStudents.length === 0 ? (
        <Card>
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No students yet. Add students, then enroll them into classes.
          </Text>
        </Card>
      ) : null}
      {!students.isLoading && !students.error &&
      activeStudents.length > 0 &&
      visibleStudents.length === 0 ? (
        <Card>
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No students match the current filters.
          </Text>
          {filtersApplied ? (
            <InlineAction
              label="Clear filters"
              onPress={() => {
                setSearch("");
                setClassFilter("all");
              }}
            />
          ) : null}
        </Card>
      ) : null}

      {inactiveStudents.length > 0 ? (
        <Card>
          <SectionTitle>Inactive</SectionTitle>
          <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
            History preserved (NFR-INT-02).
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {inactiveStudents.map((student) => (
              <Text
                key={student.id}
                className="rounded-lg border border-hairline px-2.5 py-1 text-xs font-medium text-ink-secondary dark:border-dark-border dark:text-dark-ink-secondary"
              >
                {student.full_name}
              </Text>
            ))}
          </View>
        </Card>
      ) : null}

      <Dialog
        visible={!!studentDialog}
        title={studentDialog?.mode === "edit" ? "Edit student" : "Add student"}
        description="Students never have logins (D03/D04)."
        onClose={() => setStudentDialog(null)}
      >
        {formError ? <Notice>{formError}</Notice> : null}
        <Controller
          control={studentForm.control}
          name="full_name"
          render={({ field, fieldState }) => (
            <TextField
              label="Full name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              autoCapitalize="words"
              error={fieldState.error?.message}
            />
          )}
        />
        <PrimaryButton
          label={saveStudent.isPending ? "Saving…" : "Save"}
          onPress={studentForm.handleSubmit((values) => saveStudent.mutate(values))}
          loading={saveStudent.isPending}
        />
      </Dialog>

      <Dialog
        visible={!!enrollDialog}
        title={enrollDialog?.enrollmentId ? "Transfer student" : "Enroll student"}
        description={`${enrollDialog?.studentName ?? ""}${
          enrollDialog?.className
            ? ` — currently in ${enrollDialog.className}.`
            : " — not enrolled yet."
        } One active enrollment per academic year.`}
        onClose={() => setEnrollDialog(null)}
      >
        {formError ? <Notice>{formError}</Notice> : null}
        <PickerField
          label="Class"
          value={enrollClassId}
          onValueChange={setEnrollClassId}
          options={filterActiveClasses.map((classItem) => ({
            value: classItem.id,
            label: classItem.name,
          }))}
        />
        <PrimaryButton
          label={enrollDialog?.enrollmentId ? "Transfer" : "Enroll"}
          onPress={() => enroll.mutate()}
          loading={enroll.isPending}
          disabled={!enrollClassId || enroll.isPending}
        />
      </Dialog>

      <ConfirmDialog
        visible={!!deactivate}
        title={`Deactivate ${deactivate?.full_name ?? ""}?`}
        description="The student stops appearing for new attendance. All past attendance stays intact."
        confirmLabel="Deactivate"
        destructive
        busy={deactivateStudent.isPending}
        onConfirm={() => deactivate && deactivateStudent.mutate(deactivate.id)}
        onClose={() => setDeactivate(null)}
      />
    </Screen>
  );
}