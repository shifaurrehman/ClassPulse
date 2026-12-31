"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { ArrowLeftIcon, ArrowRightIcon, EyeIcon, EyeOffIcon, LockIcon, MailIcon, UserIcon } from "lucide-react";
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

import { LoginShowcase } from "@/components/auth/login-showcase";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import { SegmentedThemeToggle } from "@/components/auth/segmented-theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "reset" | "update";

const MODE_COPY: Record<Mode, { title: string; subtitle: string }> = {
  signin: { title: "Welcome back", subtitle: "Sign in to your school workspace" },
  signup: { title: "Create your account", subtitle: "Start managing school attendance with ClassPulse" },
  reset: { title: "Reset your password", subtitle: "We'll email you a secure reset link" },
  update: { title: "Choose a new password", subtitle: "Secure your account with a fresh password" },
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/schools";
  const { session, loading } = useAuth();
  // ?mode=signup opens the signup flow directly (landing-page CTA, #42).
  const [mode, setMode] = useState<Mode>(() => {
    if (params.get("update") === "1") return "update";
    if (params.get("mode") === "signup") return "signup";
    return params.get("reset") === "1" ? "reset" : "signin";
  });
  const [showPassword, setShowPassword] = useState(false);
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
  // Meter subscription (useWatch — render-safe per the React compiler lint).
  const signUpPassword = useWatch({ control: signUp.control, name: "password" });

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
    toast.success("Account created. You can sign in now.");
    setMode("signin");
  });

  const onReset = reset.handleSubmit(async (values) => {
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/login?update=1`,
    });
    if (error) {
      toast.error("Couldn't send the reset email. Please try again.");
      return;
    }
    toast.success("Reset link sent. Check your email.");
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

  const fieldError = (message: string | undefined) =>
    message ? <p className="text-xs text-destructive">{message}</p> : null;

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.1fr_0.9fr]">
      <LoginShowcase variant={mode === "signup" ? "signup" : "signin"} />

      {/* Auth panel */}
      <section className="relative flex flex-col justify-between px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-bold tracking-tight text-ink-primary lg:invisible">
            <span className="size-[7px] rounded-full bg-brand shadow-[0_0_10px_var(--brand-primary)]" />
            ClassPulse
          </div>
          <div className="ml-auto">
            <SegmentedThemeToggle />
          </div>
        </div>

        <div className="mx-auto my-0 w-full max-w-[400px] py-10">
          <div className="mb-6">
            <h2 className="font-display text-[26px] font-bold tracking-tight text-ink-primary">
              {MODE_COPY[mode].title}
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">{MODE_COPY[mode].subtitle}</p>
          </div>

          {mode === "signin" && (
            <form onSubmit={onSignIn} className="flex flex-col gap-4.5" noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="si-email">Email address</Label>
                <div className="relative">
                  <MailIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                  />
                  <Input
                    id="si-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@school.edu"
                    className="h-11 bg-canvas pl-10"
                    {...signIn.register("email")}
                  />
                </div>
                {fieldError(signIn.formState.errors.email?.message)}
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="si-password">Password</Label>
                  <button
                    type="button"
                    className="text-[12.5px] font-medium text-brand-text hover:underline"
                    onClick={() => setMode("reset")}
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <LockIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                  />
                  <Input
                    id="si-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-11 bg-canvas pr-10 pl-10"
                    {...signIn.register("password")}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-ink-muted hover:text-ink-primary"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? (
                      <EyeOffIcon aria-hidden="true" className="size-4" />
                    ) : (
                      <EyeIcon aria-hidden="true" className="size-4" />
                    )}
                  </button>
                </div>
                {fieldError(signIn.formState.errors.password?.message)}
              </div>
              <Button
                type="submit"
                className="w-full gap-2 transition-transform hover:-translate-y-0.5 active:translate-y-0"
                disabled={signIn.formState.isSubmitting}
              >
                Sign in to workspace
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Button>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={onSignUp} className="flex flex-col gap-4.5" noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="su-name">Display name</Label>
                <div className="relative">
                  <UserIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                  />
                  <Input
                    id="su-name"
                    autoComplete="name"
                    placeholder="e.g., Shifa Ur Rehman"
                    className="h-11 bg-canvas pl-10"
                    {...signUp.register("display_name")}
                  />
                </div>
                {fieldError(signUp.formState.errors.display_name?.message)}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="su-email">Email</Label>
                <div className="relative">
                  <MailIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                  />
                  <Input
                    id="su-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@school.edu"
                    className="h-11 bg-canvas pl-10"
                    {...signUp.register("email")}
                  />
                </div>
                {fieldError(signUp.formState.errors.email?.message)}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="su-password">Password</Label>
                <div className="relative">
                  <LockIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                  />
                  <Input
                    id="su-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Create a strong password"
                    className="h-11 bg-canvas pr-10 pl-10"
                    {...signUp.register("password")}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-ink-muted hover:text-ink-primary"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? (
                      <EyeOffIcon aria-hidden="true" className="size-4" />
                    ) : (
                      <EyeIcon aria-hidden="true" className="size-4" />
                    )}
                  </button>
                </div>
                <PasswordStrengthMeter value={signUpPassword} />
                {fieldError(signUp.formState.errors.password?.message)}
              </div>
              <Button
                type="submit"
                className="w-full gap-2 transition-transform hover:-translate-y-0.5 active:translate-y-0"
                disabled={signUp.formState.isSubmitting}
              >
                Create account
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={onReset} className="flex flex-col gap-4.5" noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="rs-email">Email</Label>
                <Input id="rs-email" type="email" autoComplete="email" className="h-11 bg-canvas" {...reset.register("email")} />
                {fieldError(reset.formState.errors.email?.message)}
              </div>
              <Button
                type="submit"
                variant="outline"
                className="w-full gap-2 transition-transform hover:-translate-y-0.5 active:translate-y-0"
                disabled={reset.formState.isSubmitting}
              >
                Send reset link
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Button>
            </form>
          )}

          {mode === "update" && (
            <form onSubmit={onUpdatePassword} className="flex flex-col gap-4.5" noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="up-password">New password</Label>
                <Input
                  id="up-password"
                  type="password"
                  autoComplete="new-password"
                  className="h-11 bg-canvas"
                  {...updatePassword.register("password")}
                />
                {fieldError(updatePassword.formState.errors.password?.message)}
              </div>
              <Button
                type="submit"
                className="w-full gap-2 transition-transform hover:-translate-y-0.5 active:translate-y-0"
                disabled={updatePassword.formState.isSubmitting}
              >
                Update password
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Button>
            </form>
          )}

          {mode !== "signin" ? (
            <div className="mt-5 text-center">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13.5px] font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary"
                onClick={() => setMode("signin")}
              >
                <ArrowLeftIcon aria-hidden="true" className="size-[15px]" />
                Back to sign in
              </button>
            </div>
          ) : (
            <div className="mt-7">
              <div className="my-5 flex items-center gap-3 text-xs text-ink-muted">
                <span className="h-px flex-1 bg-line" />
                New to ClassPulse?
                <span className="h-px flex-1 bg-line" />
              </div>
              <p className="text-center text-[13.5px] text-ink-secondary">
                Setting up a new school?
                <button
                  type="button"
                  className="ml-1 font-semibold text-ink-primary hover:text-brand-text hover:underline"
                  onClick={() => setMode("signup")}
                >
                  Create an account
                </button>
              </p>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-ink-muted">
          {mode === "signup"
            ? "Your school data stays isolated with row-level tenant security"
            : "Protected by encrypted session tokens & school-scoped access controls"}
        </p>
      </section>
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
