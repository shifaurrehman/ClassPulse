"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { toast } from "sonner";

import {
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
  type ResetPasswordInput,
  type SignInInput,
  type SignUpInput,
  type UpdatePasswordInput,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "reset" | "update";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/schools";
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<Mode>(() => {
    if (params.get("update") === "1") return "update";
    return params.get("reset") === "1" ? "reset" : "signin";
  });
  const supabase = getSupabaseBrowserClient();

  const signIn = useForm<SignInInput>({
    resolver: standardSchemaResolver(signInSchema),
    defaultValues: {
      email: params.get("email") ?? "",
      password: "",
    },
  });
  const signUp = useForm<SignUpInput>({
    resolver: standardSchemaResolver(signUpSchema),
    defaultValues: { display_name: "", email: "", password: "" },
  });
  const reset = useForm<ResetPasswordInput>({
    resolver: standardSchemaResolver(resetPasswordSchema),
    defaultValues: { email: params.get("email") ?? "" },
  });
  const updatePassword = useForm<UpdatePasswordInput>({
    resolver: standardSchemaResolver(updatePasswordSchema),
    defaultValues: { password: "" },
  });

  // Redirect an already-authenticated user away from /login. Must run in an
  // effect — calling router.replace during render tries to update the Router
  // mid-paint ("Cannot update a component while rendering a different
  // component").
  useEffect(() => {
    if (!loading && session && params.get("update") !== "1") {
      router.replace(next);
    }
  }, [loading, session, params, next, router]);

  const onSignIn = signIn.handleSubmit(async (values) => {
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      // FR-AUTH-05: generic, non-enumerating message
      toast.error("Invalid email or password.");
      return;
    }
    router.replace(next);
    router.refresh();
  });

  const onSignUp = signUp.handleSubmit(async (values) => {
    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { display_name: values.display_name } },
    });
    if (error) {
      toast.error("Couldn't create the account. Try a different email or password.");
      return;
    }
    toast.success("Account created.");
    router.replace(next);
    router.refresh();
  });

  const onReset = reset.handleSubmit(async (values) => {
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/login?update=1`,
    });
    if (error) {
      toast.error("Couldn't send the reset email. Please try again.");
      return;
    }
    toast.success("If that email exists, a reset link is on its way.");
    setMode("signin");
  });

  const onUpdatePassword = updatePassword.handleSubmit(async (values) => {
    const { error } = await supabase.auth.updateUser({ password: values.password });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated.");
    router.replace("/schools");
    router.refresh();
  });

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">ClassPulse</CardTitle>
          <CardDescription>
            {mode === "signin" && "Sign in to your Schools"}
            {mode === "signup" && "Create your account"}
            {mode === "reset" && "Reset your password"}
            {mode === "update" && "Choose a new password"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {mode === "signin" && (
            <form onSubmit={onSignIn} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="si-email">Email</Label>
                <Input id="si-email" type="email" autoComplete="email" {...signIn.register("email")} />
                {signIn.formState.errors.email && (
                  <p className="text-xs text-destructive">{signIn.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="si-password">Password</Label>
                <Input id="si-password" type="password" autoComplete="current-password" {...signIn.register("password")} />
                {signIn.formState.errors.password && (
                  <p className="text-xs text-destructive">{signIn.formState.errors.password.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={signIn.formState.isSubmitting}>
                Sign in
              </Button>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={onSignUp} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="su-name">Display name</Label>
                <Input id="su-name" autoComplete="name" {...signUp.register("display_name")} />
                {signUp.formState.errors.display_name && (
                  <p className="text-xs text-destructive">{signUp.formState.errors.display_name.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="su-email">Email</Label>
                <Input id="su-email" type="email" autoComplete="email" {...signUp.register("email")} />
                {signUp.formState.errors.email && (
                  <p className="text-xs text-destructive">{signUp.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="su-password">Password</Label>
                <Input id="su-password" type="password" autoComplete="new-password" {...signUp.register("password")} />
                <p className="text-[11px] text-muted-foreground">At least 8 characters.</p>
                {signUp.formState.errors.password && (
                  <p className="text-xs text-destructive">{signUp.formState.errors.password.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={signUp.formState.isSubmitting}>
                Create account
              </Button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={onReset} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="rs-email">Email</Label>
                <Input id="rs-email" type="email" autoComplete="email" {...reset.register("email")} />
                {reset.formState.errors.email && (
                  <p className="text-xs text-destructive">{reset.formState.errors.email.message}</p>
                )}
              </div>
              <Button type="submit" variant="outline" className="w-full" disabled={reset.formState.isSubmitting}>
                Send reset link
              </Button>
            </form>
          )}

          {mode === "update" && (
            <form onSubmit={onUpdatePassword} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="up-password">New password</Label>
                <Input
                  id="up-password"
                  type="password"
                  autoComplete="new-password"
                  {...updatePassword.register("password")}
                />
                {updatePassword.formState.errors.password && (
                  <p className="text-xs text-destructive">
                    {updatePassword.formState.errors.password.message}
                  </p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={updatePassword.formState.isSubmitting}
              >
                Update password
              </Button>
            </form>
          )}

          <div className="flex flex-col gap-1 text-sm">
            {mode !== "signin" && (
              <button type="button" className="text-muted-foreground hover:underline" onClick={() => setMode("signin")}>
                ← Back to sign in
              </button>
            )}
            {mode === "signin" && (
              <>
                <button type="button" className="hover:underline" onClick={() => setMode("signup")}>
                  New here? Create an account
                </button>
                <button
                  type="button"
                  className="text-muted-foreground hover:underline"
                  onClick={() => setMode("reset")}
                >
                  Forgot your password?
                </button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
