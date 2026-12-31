"use client";

import {
  displayNameSchema,
  newPasswordSchema,
  parseClassPulseError,
  roleLabel,
  type DisplayNameInput,
  type NewPasswordInput,
  type Role,
} from "@classpulse/shared";
import { EyeIcon, EyeOffIcon, UserRoundIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Settings → Account & Security (F19), mockup card anatomy. */
export function AccountSection({ initialName, role }: { initialName: string; role: Role }) {
  const supabase = getSupabaseBrowserClient();
  const { session } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  // The auth session hydrates one render after mount on a hard reload —
  // `values` syncs the prefill once it arrives, preserving user edits.
  const initialNameValues = useMemo(() => ({ display_name: initialName }), [initialName]);
  const nameForm = useForm<DisplayNameInput>({
    resolver: standardSchemaResolver(displayNameSchema),
    defaultValues: initialNameValues,
    values: initialNameValues,
    resetOptions: { keepDirtyValues: true },
  });
  const passwordForm = useForm<NewPasswordInput>({
    resolver: standardSchemaResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const saveName = useMutation({
    mutationFn: async (values: DisplayNameInput) => {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: values.display_name.trim() })
        .eq("id", session!.user.id);
      if (error) throw error;
    },
    onSuccess: () => toast.success("Display name updated."),
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const changePassword = useMutation({
    mutationFn: async (values: NewPasswordInput) => {
      const { error } = await supabase.auth.updateUser({ password: values.password });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Password changed.");
      passwordForm.reset();
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const roleValue = role === "principal" ? `${roleLabel(role)} (Administrator)` : roleLabel(role);

  return (
    <Card className="[--card-spacing:0px]">
      {/* Header strip (mockup .card-header) */}
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <UserRoundIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">
            Account &amp; Security
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            Your display identity and sign-in credentials
          </p>
        </div>
      </div>

      {/* Body */}
      <div className="px-5.5 pt-5">
        {/* Profile row (mockup .form-grid-2) */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="display-name">Display name</Label>
            <Input id="display-name" {...nameForm.register("display_name")} />
            {nameForm.formState.errors.display_name && (
              <p className="text-xs text-destructive">
                {nameForm.formState.errors.display_name.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="workspace-role">Workspace role</Label>
            <Input id="workspace-role" value={roleValue} disabled />
          </div>
        </div>

        <div className="mt-3.5 flex justify-end">
          <Button
            type="button"
            className="h-9 rounded-lg px-3.5 text-[13px] font-semibold"
            disabled={saveName.isPending || !nameForm.formState.isDirty}
            onClick={nameForm.handleSubmit((v) => saveName.mutateAsync(v))}
          >
            {saveName.isPending ? "Saving…" : "Save name"}
          </Button>
        </div>

        <div className="my-5 border-t border-line" />
        <p className="mb-3.5 text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
          Update password
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <div className="relative">
              <Input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                {...passwordForm.register("password")}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-ink-muted hover:text-ink-primary"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
              </button>
            </div>
            {passwordForm.formState.errors.password && (
              <p className="text-xs text-destructive">
                {passwordForm.formState.errors.password.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              {...passwordForm.register("confirm")}
            />
            {passwordForm.formState.errors.confirm && (
              <p className="text-xs text-destructive">
                {passwordForm.formState.errors.confirm.message}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer bar (mockup .card-footer) */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-5.5 py-3">
        <span className="text-xs text-ink-muted">
          Use at least 8 characters with letters and numbers
        </span>
        <Button
          size="sm"
          variant="outline"
          className="h-9 rounded-lg px-3.5 text-[13px]"
          disabled={changePassword.isPending}
          onClick={passwordForm.handleSubmit((v) => changePassword.mutateAsync(v))}
        >
          {changePassword.isPending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </Card>
  );
}
