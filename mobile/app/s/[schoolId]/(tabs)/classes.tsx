import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, View } from "react-native";

import {
  classFormSchema,
  mobileRoutes,
  parseClassPulseError,
  qk,
  type ClassFormInput,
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
import { WorkspaceHeader } from "@/components/workspace-header";
import { ConfirmDialog, Dialog } from "@/components/dialog";
import { useClasses, useCurrentYear, useMyTeacherAssignments } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { useSchoolId } from "@/lib/use-school-id";
import { getSupabaseClient } from "@/lib/supabase";

type ClassDialog = { mode: "create" } | { mode: "rename"; id: string; name: string };

/** Classes (F06, AD-25 parity): principals create/rename/archive on mobile;
 *  teachers see exactly their assigned classes (F10). */
export default function ClassesScreen() {
  const schoolId = useSchoolId();
  const role = useSchoolStore((state) => state.active?.role);
  const isPrincipal = role === "principal";
  const classes = useClasses(schoolId);
  const year = useCurrentYear(schoolId);
  const assignments = useMyTeacherAssignments(schoolId);
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();
  const [classDialog, setClassDialog] = useState<ClassDialog | null>(null);
  const [archive, setArchive] = useState<{ id: string; name: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const nameForm = useForm<ClassFormInput>({
    resolver: zodResolver(classFormSchema),
    defaultValues: { name: "" },
  });

  useEffect(() => {
    if (classDialog) {
      nameForm.reset({ name: classDialog.mode === "rename" ? classDialog.name : "" });
      setFormError(null);
    }
  }, [classDialog, nameForm]);

  const save = useMutation({
    mutationFn: async (values: ClassFormInput) => {
      if (!classDialog) return;
      if (classDialog.mode === "create") {
        if (!year.data) throw new Error("The academic year is still loading — try again.");
        const { error } = await supabase.from("classes").insert({
          school_id: schoolId,
          academic_year_id: year.data.id,
          name: values.name.trim(),
        });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("classes")
          .update({ name: values.name.trim() })
          .eq("id", classDialog.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      setClassDialog(null);
    },
    onError: (err) => {
      if (/duplicate key/i.test(String((err as { message?: string })?.message ?? ""))) {
        setFormError("A class with this name already exists in this academic year.");
        return;
      }
      setFormError(parseClassPulseError(err).message);
    },
  });

  const archiveClass = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("classes")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      setArchive(null);
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
  });

  const activeClasses = (classes.data ?? []).filter((classItem) => classItem.archived_at === null);
  const archivedClasses = (classes.data ?? []).filter(
    (classItem) => classItem.archived_at !== null,
  );

  return (
    <Screen edges={{ top: false, bottom: false }}>
      <WorkspaceHeader />
      <Heading
        title={isPrincipal ? "Classes" : "My classes"}
        description={
          isPrincipal
            ? `Academic year ${year.data?.label ?? "…"} · ${activeClasses.length} active`
            : "Only classes with your active Teacher assignment are shown."
        }
      />
      {pageError ? <Notice>{pageError}</Notice> : null}

      {isPrincipal ? (
        <>
          <PrimaryButton
            label="Create class"
            onPress={() => setClassDialog({ mode: "create" })}
            disabled={!year.data}
          />
          {classes.isLoading ? <LoadingState /> : null}
          {classes.error ? (
            <Notice>{parseClassPulseError(classes.error).message}</Notice>
          ) : null}
          {activeClasses.map((classItem) => (
            <Card key={classItem.id}>
              <Text className="text-lg font-semibold text-ink-primary dark:text-dark-ink-primary">
                {classItem.name}
              </Text>
              <View className="flex-row gap-4">
                <InlineAction
                  label="Rename"
                  onPress={() =>
                    setClassDialog({ mode: "rename", id: classItem.id, name: classItem.name })
                  }
                />
                <InlineAction
                  label="Archive"
                  onPress={() => setArchive({ id: classItem.id, name: classItem.name })}
                />
              </View>
            </Card>
          ))}
          {!classes.isLoading && !classes.error && activeClasses.length === 0 ? (
            <Card>
              <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
                No classes yet. Create the first class to start enrolling students.
              </Text>
            </Card>
          ) : null}
          {archivedClasses.length > 0 ? (
            <Card>
              <SectionTitle>Archived</SectionTitle>
              <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
                Read-only; history remains queryable (FR-CLASS-03).
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {archivedClasses.map((classItem) => (
                  <Text
                    key={classItem.id}
                    className="rounded-lg border border-hairline px-2.5 py-1 text-xs font-medium text-ink-secondary dark:border-dark-border dark:text-dark-ink-secondary"
                  >
                    {classItem.name}
                  </Text>
                ))}
              </View>
            </Card>
          ) : null}
        </>
      ) : (
        <>
          {assignments.isLoading ? <LoadingState /> : null}
          {assignments.error ? (
            <Notice>{parseClassPulseError(assignments.error).message}</Notice>
          ) : null}
          {(assignments.data ?? []).map((assignment) => (
            <Link
              key={assignment.id}
              href={`${mobileRoutes.attendance(schoolId)}?classId=${assignment.class_id}`}
              asChild
            >
              <Pressable className="rounded-2xl active:opacity-80">
                <Card>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-lg font-semibold text-ink-primary dark:text-dark-ink-primary">
                      {assignment.class?.name ?? "Class"}
                    </Text>
                    <Text className="text-sm font-semibold text-brand-700 dark:text-brand-400">
                      Attendance →
                    </Text>
                  </View>
                  <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
                    View roster, take today&apos;s attendance.
                  </Text>
                </Card>
              </Pressable>
            </Link>
          ))}
          {!assignments.isLoading && !assignments.error && !assignments.data?.length ? (
            <Card>
              <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
                No classes are assigned to you yet.
              </Text>
            </Card>
          ) : null}
        </>
      )}

      <Dialog
        visible={!!classDialog}
        title={classDialog?.mode === "rename" ? "Rename class" : "Create class"}
        description="Names are unique within the academic year, e.g. Grade 5 – A."
        onClose={() => setClassDialog(null)}
      >
        {formError ? <Notice>{formError}</Notice> : null}
        <Controller
          control={nameForm.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="Class name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              autoCapitalize="words"
              placeholder="Grade 5 – A"
              error={fieldState.error?.message}
            />
          )}
        />
        <PrimaryButton
          label={save.isPending ? "Saving…" : "Save"}
          onPress={nameForm.handleSubmit((values) => save.mutate(values))}
          loading={save.isPending}
        />
      </Dialog>

      <ConfirmDialog
        visible={!!archive}
        title={`Archive ${archive?.name ?? ""}?`}
        description="The class stops appearing for attendance. History is preserved."
        confirmLabel="Archive"
        destructive
        busy={archiveClass.isPending}
        onConfirm={() => archive && archiveClass.mutate(archive.id)}
        onClose={() => setArchive(null)}
      />
    </Screen>
  );
}