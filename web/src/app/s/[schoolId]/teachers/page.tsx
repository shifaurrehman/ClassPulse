"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  inviteTeacherSchema,
  parseClassPulseError,
  qk,
  roleLabel,
  type CreateSchoolInvitationResult,
  type InviteTeacherInput,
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  useAssignments,
  useClasses,
  useInvitations,
  useMembers,
} from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSchoolStore } from "@/lib/school-store";

function InviteDialog({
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
  const form = useForm<InviteTeacherInput>({
    resolver: standardSchemaResolver(inviteTeacherSchema),
    defaultValues: { email: "", role: "teacher" },
  });
  // Raw token lives only in this dialog's memory (AD-06) — kept solely so the
  // email send can be retried if it failed.
  const [created, setCreated] = useState<CreateSchoolInvitationResult | null>(null);

  const sendEmail = async (row: CreateSchoolInvitationResult) => {
    const { error: fnError } = await supabase.functions.invoke(
      "send-school-invitation",
      { body: { invitationId: row.invitation_id, token: row.token } },
    );
    if (fnError) {
      const ctx = (fnError as { context?: unknown }).context;
      const parsed = parseClassPulseError(ctx ?? fnError);
      throw new Error(
        parsed.code !== "unknown" ? parsed.message : `email_failed: ${fnError.message}`,
      );
    }
  };

  const invite = useMutation({
    mutationFn: async (values: InviteTeacherInput) => {
      // 1. canonical RPC creates the invitation and returns the raw token —
      //    the token exists only in this client's memory, never stored.
      const { data, error } = await supabase.rpc("create_school_invitation", {
        p_school_id: schoolId,
        p_email: values.email,
        p_role: values.role,
      });
      if (error) throw error;
      const row = (Array.isArray(data) ? data[0] : data) as CreateSchoolInvitationResult;
      setCreated(row);

      // 2. Edge Function sends the email (service-role side effects only).
      await sendEmail(row);
      return row;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).invitations });
      toast.success("Invitation sent.");
      onOpenChange(false);
      form.reset();
      setCreated(null);
    },
    onError: (err) => {
      const parsed = parseClassPulseError(err);
      const msg =
        parsed.code !== "unknown"
          ? parsed.message
          : err instanceof Error
            ? err.message
            : "Something went wrong.";
      toast.error(created ? `Invitation created, but the email failed: ${msg}` : msg);
      // Even on email failure the invitation exists — refresh the list.
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).invitations });
    },
  });

  const retryEmail = useMutation({
    mutationFn: async () => {
      if (!created) throw new Error("No invitation in this session to re-send.");
      await sendEmail(created);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).invitations });
      toast.success("Invitation email sent.");
      onOpenChange(false);
      form.reset();
      setCreated(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Retry failed."),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite staff</DialogTitle>
          <DialogDescription>
            They receive a single-use link, valid 7 days, joining as a Teacher or Vice Principal
            (AD-18). Vice Principals can take teacher attendance; management stays with you.
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              The invitation for <span className="font-medium text-foreground">{form.getValues("email")}</span> exists,
              but the email didn&apos;t go out. You can retry while this dialog is open — after that, revoke and re-invite.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button onClick={() => retryEmail.mutate()} disabled={retryEmail.isPending}>
                {retryEmail.isPending ? "Sending…" : "Retry email"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit((v) => invite.mutateAsync(v))} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" placeholder="teacher@school.edu" {...form.register("email")} />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="invite-role">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="teacher">Teacher — submits class attendance</SelectItem>
                      <SelectItem value="vice_principal">Vice Principal — takes teacher attendance</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={invite.isPending}>
                {invite.isPending ? "Inviting…" : "Send invitation"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AssignDialog({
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
  const classes = useClasses(schoolId, { activeOnly: true });
  const members = useMembers(schoolId);
  const [classId, setClassId] = useState("");
  const [membershipId, setMembershipId] = useState("");

  const teachers = (members.data ?? []).filter((m) => m.role === "teacher");

  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("assign_teacher_to_class", {
        p_class_id: classId,
        p_teacher_membership_id: membershipId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).assignments });
      toast.success("Teacher assigned.");
      onOpenChange(false);
      setClassId("");
      setMembershipId("");
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign teacher to class</DialogTitle>
          <DialogDescription>
            The Teacher can then submit attendance for that class (AR-07).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Teacher</Label>
            <Select value={membershipId} onValueChange={setMembershipId}>
              <SelectTrigger>
                <SelectValue placeholder="Select teacher" />
              </SelectTrigger>
              <SelectContent>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.profile?.display_name ?? t.profile?.email ?? "Teacher"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
            <Button disabled={!classId || !membershipId || assign.isPending} onClick={() => assign.mutate()}>
              {assign.isPending ? "Assigning…" : "Assign"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function TeachersPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  // AD-18/AD-25: management screens render read-only for Vice Principals —
  // principal-only write actions are hidden here; RLS remains the floor.
  const isPrincipal = useSchoolStore((s) => s.active?.role === "principal");
  const members = useMembers(schoolId);
  const invitations = useInvitations(schoolId);
  const assignments = useAssignments(schoolId);
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [revoke, setRevoke] = useState<{ id: string; email: string } | null>(null);

  const pending = (invitations.data ?? []).filter(
    (i) => i.status === "pending" && new Date(i.expires_at) > new Date(),
  );
  const finished = (invitations.data ?? []).filter(
    (i) => i.status !== "pending" || new Date(i.expires_at) <= new Date(),
  );

  const doRevoke = useMutation({
    mutationFn: async (id: string) => {
      // Column-grant scoped, trigger-guarded (pending → revoked only).
      const { error } = await supabase
        .from("school_invitations")
        .update({ status: "revoked" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).invitations });
      toast.success("Invitation revoked.");
      setRevoke(null);
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const endAssignment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("teacher_assignments")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).assignments });
      toast.success("Assignment ended. Past attendance stays attributed.");
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Teachers</h1>
          <p className="text-sm text-muted-foreground">
            Members, invitations and class assignments.
          </p>
        </div>
        <div className="flex gap-2">
          {isPrincipal && (
            <>
              <Button variant="outline" onClick={() => setAssignOpen(true)}>
                Assign to class
              </Button>
              <Button onClick={() => setInviteOpen(true)}>Invite staff</Button>
            </>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Members</CardTitle>
          <CardDescription>Everyone holding a Membership in this School.</CardDescription>
        </CardHeader>
        <CardContent>
          {members.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(members.data ?? []).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.profile?.display_name ?? "—"}</TableCell>
                    <TableCell>{m.profile?.email ?? "—"}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.role === "principal" ? "default" : m.role === "vice_principal" ? "outline" : "secondary"
                        }
                      >
                        {roleLabel(m.role)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pending invitations</CardTitle>
          <CardDescription>
            Pending invitations grant zero access until accepted (FR-TEACHER-02).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitations.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pending invitations.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pending.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.email}</TableCell>
                    <TableCell>
                      {inv.email_sent_at ? (
                        new Date(inv.email_sent_at).toLocaleDateString()
                      ) : (
                        <span className="text-muted-foreground">not sent</span>
                      )}
                    </TableCell>
                    <TableCell>{new Date(inv.expires_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      {isPrincipal && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() => setRevoke({ id: inv.id, email: inv.email })}
                        >
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {finished.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {finished.map((inv) => (
                <Badge key={inv.id} variant="outline">
                  {inv.email} ·{" "}
                  {new Date(inv.expires_at) <= new Date() && inv.status === "pending"
                    ? "expired"
                    : inv.status}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Class assignments</CardTitle>
          <CardDescription>Active assignments only; ended ones are kept in history.</CardDescription>
        </CardHeader>
        <CardContent>
          {assignments.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {(assignments.data ?? [])
                .filter((a) => a.ended_at === null)
                .map((a) => {
                  const member = (members.data ?? []).find((m) => m.id === a.membership_id);
                  return (
                    <li
                      key={a.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <span>
                        {member?.profile?.display_name ?? member?.profile?.email ?? "Teacher"} →{" "}
                        {a.class?.name ?? "Class"}
                      </span>
                      {isPrincipal && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() => endAssignment.mutate(a.id)}
                        >
                          End
                        </Button>
                      )}
                    </li>
                  );
                })}
              {(assignments.data ?? []).filter((a) => a.ended_at === null).length === 0 && (
                <p className="text-sm text-muted-foreground">No active assignments.</p>
              )}
            </ul>
          )}
        </CardContent>
      </Card>

      {inviteOpen && (
        <InviteDialog open onOpenChange={setInviteOpen} schoolId={schoolId} />
      )}
      {assignOpen && (
        <AssignDialog open onOpenChange={setAssignOpen} schoolId={schoolId} />
      )}

      <AlertDialog open={!!revoke} onOpenChange={(v) => !v && setRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke invitation for {revoke?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              The link becomes unusable immediately. You can invite them again afterwards.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => revoke && doRevoke.mutate(revoke.id)}
            >
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
