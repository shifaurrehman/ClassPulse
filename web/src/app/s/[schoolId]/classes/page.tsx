"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  classFormSchema,
  parseClassPulseError,
  qk,
  type ClassFormInput,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClasses, useCurrentYear, useMyTeacherAssignments } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSchoolStore } from "@/lib/school-store";

function ClassDialog({
  open,
  onOpenChange,
  mode,
  initialName,
  schoolId,
  academicYearId,
  classId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mode: "create" | "rename";
  initialName?: string;
  schoolId: string;
  academicYearId: string | null;
  classId?: string;
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();
  const form = useForm<ClassFormInput>({
    resolver: standardSchemaResolver(classFormSchema),
    defaultValues: { name: initialName ?? "" },
  });

  const save = useMutation({
    mutationFn: async (values: ClassFormInput) => {
      if (mode === "create") {
        const { error } = await supabase.from("classes").insert({
          school_id: schoolId,
          academic_year_id: academicYearId!,
          name: values.name.trim(),
        });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("classes")
          .update({ name: values.name.trim() })
          .eq("id", classId!);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      toast.success(mode === "create" ? "Class created." : "Class renamed.");
      onOpenChange(false);
      form.reset();
    },
    onError: (err) => {
      const msg = parseClassPulseError(err);
      if (/duplicate key/i.test(String((err as { message?: string })?.message ?? ""))) {
        toast.error("A class with this name already exists in this academic year.");
        return;
      }
      toast.error(msg.message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Create class" : "Rename class"}</DialogTitle>
          <DialogDescription>
            Names are unique within the academic year, e.g. &quot;Grade 5 – A&quot;.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => save.mutateAsync(v))} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="class-name">Class name</Label>
            <Input id="class-name" {...form.register("name")} />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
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

export default function ClassesPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);
  const isPrincipal = active?.role === "principal";
  const classes = useClasses(schoolId, { activeOnly: !isPrincipal });
  const archived = useClasses(schoolId);
  const year = useCurrentYear(schoolId);
  const myAssignments = useMyTeacherAssignments(schoolId);
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();
  const [dialog, setDialog] = useState<
    { mode: "create" } | { mode: "rename"; id: string; name: string } | null
  >(null);

  const archive = useMutation({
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
      toast.success("Class archived. History is preserved.");
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const activeClasses = (archived.data ?? []).filter((c) => c.archived_at === null);
  const archivedClasses = (archived.data ?? []).filter((c) => c.archived_at !== null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Classes</h1>
          <p className="text-sm text-muted-foreground">
            Academic year {year.data?.label ?? "…"} · {activeClasses.length} active
          </p>
        </div>
        {isPrincipal && (
          <Button
            onClick={() => setDialog({ mode: "create" })}
            disabled={!year.data}
          >
            Create class
          </Button>
        )}
      </div>

      {isPrincipal ? (
        <Card>
          <CardContent className="pt-6">
            {classes.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : activeClasses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No classes yet. Create the first class to start enrolling students.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeClasses.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDialog({ mode: "rename", id: c.id, name: c.name })}
                        >
                          Rename
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          disabled={archive.isPending}
                          onClick={() => archive.mutate(c.id)}
                        >
                          Archive
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">My classes</CardTitle>
            <CardDescription>
              Classes you&apos;re actively assigned to. Attendance is submitted from the mobile app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(myAssignments.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No classes assigned to you yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {(myAssignments.data ?? []).map((a) => (
                  <li key={a.id} className="rounded-md border px-3 py-2">
                    {a.class?.name ?? "Class"}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {isPrincipal && archivedClasses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Archived</CardTitle>
            <CardDescription>Read-only; history remains queryable (FR-CLASS-03).</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {archivedClasses.map((c) => (
              <Badge key={c.id} variant="outline">
                {c.name}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      {dialog && (
        <ClassDialog
          open
          onOpenChange={() => setDialog(null)}
          mode={dialog.mode}
          initialName={dialog.mode === "rename" ? dialog.name : undefined}
          classId={dialog.mode === "rename" ? dialog.id : undefined}
          schoolId={schoolId}
          academicYearId={year.data?.id ?? null}
        />
      )}
    </div>
  );
}
