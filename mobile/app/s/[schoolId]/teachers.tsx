import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Text, View } from "react-native";

import {
  inviteTeacherSchema,
  parseClassPulseError,
  qk,
  roleLabel,
  type CreateSchoolInvitationResult,
  type InviteTeacherInput,
  type Role,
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
import { useAssignments, useClasses, useInvitations, useMembers } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { getSupabaseClient } from "@/lib/supabase";

const roleBadgeClasses: Record<Role, string> = {
  principal:
    "bg-brand-50 border border-brand-100 text-brand-700 dark:bg-brand-900/40 dark:border-brand-900 dark:text-brand-400",
  vice_principal:
    "bg-status-pending-bg border border-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:border-status-pending-dark-bg dark:text-status-pending-dark-text",
  teacher:
    "border border-hairline text-ink-secondary dark:border-dark-border dark:text-dark-ink-secondary",
};

/** Teachers (F08/F09, AD-25 parity): members, staff invitations (single-use
 *  link, in-dialog email retry — AD-06) and class assignments. Principal
 *  writes via the existing RPC/RLS paths; the server is the floor. */
export default function TeachersScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  // AD-18/AD-25: the screen renders for VPs read-only — principal-only
  // write actions are hidden; RLS remains the floor.
  const isPrincipal = useSchoolStore((state) => state.active?.role) === "principal";
  const members = useMembers(schoolId);
  const invitations = useInvitations(schoolId);
  const assignments = useAssignments(schoolId);
  const classes = useClasses(schoolId);
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [revoke, setRevoke] = useState<{ id: string; email: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  // Raw token lives only in this dialog's memory (AD-06) — kept solely so
  // the email send can be retried if it failed; after that, revoke + re-invite.
  const [created, setCreated] = useState<CreateSchoolInvitationResult | null>(null);
  const [assignMembershipId, setAssignMembershipId] = useState("");
  const [assignClassId, setAssignClassId] = useState("");

  const inviteForm = useForm<InviteTeacherInput>({
    resolver: zodResolver(inviteTeacherSchema),
    defaultValues: { email: "", role: "teacher" },
  });

  useEffect(() => {
    if (inviteOpen) {
      inviteForm.reset({ email: "", role: "teacher" });
      setFormError(null);
      setCreated(null);
    }
  }, [inviteOpen, inviteForm]);

  useEffect(() => {
    if (assignOpen) {
      setAssignMembershipId("");
      setAssignClassId("");
      setFormError(null);
    }
  }, [assignOpen]);

  const teachers = useMemo(
    () => (members.data ?? []).filter((m) => m.role === "teacher"),
    [members.data],
  );
  const activeAssignments = (assignments.data ?? []).filter((a) => a.ended_at === null);

  const pending = (invitations.data ?? []).filter(
    (inv) => inv.status === "pending" && new Date(inv.expires_at) > new Date(),
  );
  const finished = (invitations.data ?? []).filter(
    (inv) => inv.status !== "pending" || new Date(inv.expires_at) <= new Date(),
  );

  const sendEmail = async (row: CreateSchoolInvitationResult) => {
    const { error: fnError } = await supabase.functions.invoke("send-school-invitation", {
      body: { invitationId: row.invitation_id, token: row.token },
    });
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
      //    the token exists only in this dialog's memory, never stored.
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
      setInviteOpen(false);
    },
    onError: (err) => {
      const parsed = parseClassPulseError(err);
      const msg =
        parsed.code !== "unknown"
          ? parsed.message
          : err instanceof Error
            ? err.message
            : "Something went wrong.";
      setFormError(created ? `Invitation created, but the email failed: ${msg}` : msg);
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
      setInviteOpen(false);
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : "Retry failed."),
  });

  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("assign_teacher_to_class", {
        p_class_id: assignClassId,
        p_teacher_membership_id: assignMembershipId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).assignments });
      setAssignOpen(false);
    },
    onError: (err) => setFormError(parseClassPulseError(err).message),
  });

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
      setRevoke(null);
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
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
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
  });

  const memberById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members.data ?? []) {
      map.set(m.id, m.profile?.display_name ?? m.profile?.email ?? "Teacher");
    }
    return map;
  }, [members.data]);

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title="Teachers"
        description="Members, invitations and class assignments."
      />
      {pageError ? <Notice>{pageError}</Notice> : null}

      {isPrincipal ? (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <PrimaryButton
              variant="outline"
              label="Assign to class"
              onPress={() => setAssignOpen(true)}
            />
          </View>
          <View className="flex-1">
            <PrimaryButton label="Invite staff" onPress={() => setInviteOpen(true)} />
          </View>
        </View>
      ) : null}

      <Card>
        <SectionTitle>Members</SectionTitle>
        <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
          Everyone holding a Membership in this School.
        </Text>
        {members.isLoading ? <LoadingState /> : null}
        {members.error ? (
          <Notice>{parseClassPulseError(members.error).message}</Notice>
        ) : null}
        {(members.data ?? []).map((member) => (
          <View
            key={member.id}
            className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
          >
            <View className="flex-1">
              <Text className="font-semibold text-ink-primary dark:text-dark-ink-primary">
                {member.profile?.display_name ?? "—"}
              </Text>
              <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
                {member.profile?.email ?? "—"}
              </Text>
            </View>
            <Text className={`rounded-md px-2 py-1 text-xs font-semibold ${roleBadgeClasses[member.role]}`}>
              {roleLabel(member.role)}
            </Text>
          </View>
        ))}
      </Card>

      <Card>
        <SectionTitle>Pending invitations</SectionTitle>
        <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
          Pending invitations grant zero access until accepted (FR-TEACHER-02).
        </Text>
        {invitations.isLoading ? <LoadingState /> : null}
        {invitations.error ? (
          <Notice>{parseClassPulseError(invitations.error).message}</Notice>
        ) : null}
        {!invitations.isLoading && !invitations.error && pending.length === 0 ? (
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No pending invitations.
          </Text>
        ) : null}
        {pending.map((invitation) => (
          <View
            key={invitation.id}
            className="gap-1 border-t border-hairline py-2.5 dark:border-dark-border"
          >
            <View className="flex-row items-center justify-between gap-3">
              <Text className="flex-1 font-semibold text-ink-primary dark:text-dark-ink-primary">
                {invitation.email}
              </Text>
              <Text
                className={`rounded-md px-2 py-1 text-xs font-semibold ${roleBadgeClasses[invitation.role]}`}
              >
                {roleLabel(invitation.role)}
              </Text>
            </View>
            <Text className="text-xs tabular-nums text-ink-muted dark:text-dark-ink-muted">
              {invitation.email_sent_at
                ? `Sent ${new Date(invitation.email_sent_at).toLocaleDateString()} · `
                : "Not sent · "}
              expires {new Date(invitation.expires_at).toLocaleDateString()}
            </Text>
            {isPrincipal ? (
              <InlineAction
                label="Revoke"
                onPress={() => setRevoke({ id: invitation.id, email: invitation.email })}
              />
            ) : null}
          </View>
        ))}
        {finished.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {finished.map((invitation) => (
              <Text
                key={invitation.id}
                className="rounded-lg border border-hairline px-2.5 py-1 text-xs font-medium text-ink-secondary dark:border-dark-border dark:text-dark-ink-secondary"
              >
                {invitation.email} ·{" "}
                {new Date(invitation.expires_at) <= new Date() && invitation.status === "pending"
                  ? "expired"
                  : invitation.status}
              </Text>
            ))}
          </View>
        ) : null}
      </Card>

      <Card>
        <SectionTitle>Class assignments</SectionTitle>
        <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
          Active assignments only; ended ones are kept in history.
        </Text>
        {assignments.isLoading ? <LoadingState /> : null}
        {assignments.error ? (
          <Notice>{parseClassPulseError(assignments.error).message}</Notice>
        ) : null}
        {!assignments.isLoading && !assignments.error && activeAssignments.length === 0 ? (
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No active assignments.
          </Text>
        ) : null}
        {activeAssignments.map((assignment) => (
          <View
            key={assignment.id}
            className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
          >
            <Text className="flex-1 text-sm text-ink-primary dark:text-dark-ink-primary">
              {memberById.get(assignment.membership_id) ?? "Teacher"} →{" "}
              {assignment.class?.name ?? "Class"}
            </Text>
            {isPrincipal ? (
              <InlineAction
                label="End"
                onPress={() => endAssignment.mutate(assignment.id)}
                disabled={endAssignment.isPending}
              />
            ) : null}
          </View>
        ))}
      </Card>

      <Dialog
        visible={inviteOpen}
        title="Invite staff"
        description="They receive a single-use link, valid 7 days, joining as a Teacher or Vice Principal (AD-18). Vice Principals can take teacher attendance; management stays with you."
        onClose={() => setInviteOpen(false)}
      >
        {created ? (
          <View className="gap-3">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
              The invitation for {inviteForm.getValues("email")} exists, but the email
              didn&apos;t go out. You can retry while this sheet is open — after that,
              revoke and re-invite.
            </Text>
            <View className="flex-row gap-2">
              <View className="flex-1">
                <PrimaryButton variant="outline" label="Close" onPress={() => setInviteOpen(false)} />
              </View>
              <View className="flex-1">
                <PrimaryButton
                  label={retryEmail.isPending ? "Sending…" : "Retry email"}
                  onPress={() => retryEmail.mutate()}
                  loading={retryEmail.isPending}
                />
              </View>
            </View>
          </View>
        ) : (
          <View className="gap-3">
            {formError ? <Notice>{formError}</Notice> : null}
            <Controller
              control={inviteForm.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextField
                  label="Email"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="email-address"
                  placeholder="teacher@school.edu"
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={inviteForm.control}
              name="role"
              render={({ field }) => (
                <PickerField
                  label="Role"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={[
                    { value: "teacher", label: "Teacher — submits class attendance" },
                    { value: "vice_principal", label: "Vice Principal — takes teacher attendance" },
                  ]}
                />
              )}
            />
            <PrimaryButton
              label={invite.isPending ? "Inviting…" : "Send invitation"}
              onPress={inviteForm.handleSubmit((values) => invite.mutate(values))}
              loading={invite.isPending}
            />
          </View>
        )}
      </Dialog>

      <Dialog
        visible={assignOpen}
        title="Assign teacher to class"
        description="The Teacher can then submit attendance for that class (AR-07)."
        onClose={() => setAssignOpen(false)}
      >
        {formError ? <Notice>{formError}</Notice> : null}
        <PickerField
          label="Teacher"
          value={assignMembershipId}
          onValueChange={setAssignMembershipId}
          options={teachers.map((teacher) => ({
            value: teacher.id,
            label: teacher.profile?.display_name ?? teacher.profile?.email ?? "Teacher",
          }))}
        />
        <PickerField
          label="Class"
          value={assignClassId}
          onValueChange={setAssignClassId}
          options={(classes.data ?? []).map((classItem) => ({
            value: classItem.id,
            label: classItem.name,
          }))}
        />
        <PrimaryButton
          label={assign.isPending ? "Assigning…" : "Assign"}
          onPress={() => assign.mutate()}
          loading={assign.isPending}
          disabled={!assignClassId || !assignMembershipId || assign.isPending}
        />
      </Dialog>

      <ConfirmDialog
        visible={!!revoke}
        title={`Revoke invitation for ${revoke?.email ?? ""}?`}
        description="The link becomes unusable immediately. You can invite them again afterwards."
        confirmLabel="Revoke"
        destructive
        busy={doRevoke.isPending}
        onConfirm={() => revoke && doRevoke.mutate(revoke.id)}
        onClose={() => setRevoke(null)}
      />
    </Screen>
  );
}