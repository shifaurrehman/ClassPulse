import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { Pressable, Text, View } from "react-native";

import {
  mobileRoutes,
  parseClassPulseError,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
  type ResetPasswordInput,
  type SignInInput,
  type SignUpInput,
  type UpdatePasswordInput,
} from "@classpulse/shared";

import {
  Heading,
  Notice,
  PrimaryButton,
  Screen,
  TextField,
} from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseClient } from "@/lib/supabase";

type Mode = "signin" | "signup" | "reset" | "update";

export default function LoginScreen() {
  const params = useLocalSearchParams<{ next?: string; update?: string }>();
  const { session } = useAuth();
  const supabase = getSupabaseClient();
  const [mode, setMode] = useState<Mode>("signin");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const signUp = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { display_name: "", email: "", password: "" },
  });
  const reset = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: "" },
  });
  const updatePassword = useForm<UpdatePasswordInput>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: "" },
  });

  const nextRoute = useMemo(() => {
    const next = Array.isArray(params.next) ? params.next[0] : params.next;
    return next?.startsWith("/invite?token=")
      ? (next as `/${string}`)
      : mobileRoutes.schools();
  }, [params.next]);

  useEffect(() => {
    if (params.update === "1" && session) setMode("update");
  }, [params.update, session]);

  const submitSignIn = signIn.handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword(values);
      if (authError) {
        // FR-AUTH-05: generic, non-enumerating message for credential
        // failures — but a network failure is not a credential problem.
        const networkDown =
          authError.name === "AuthRetryableFetchError" ||
          /network|fetch/i.test(authError.message);
        setError(
          networkDown
            ? "Can't reach the server — check your connection and that the Supabase stack is running."
            : "Invalid email or password.",
        );
        return;
      }
      router.replace(nextRoute);
    } catch (authError) {
      setError(parseClassPulseError(authError).message);
    } finally {
      setBusy(false);
    }
  });

  const submitSignUp = signUp.handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: { data: { display_name: values.display_name } },
      });
      if (authError) {
        setError("Couldn't create the account. Try a different email or password.");
        return;
      }
      if (!data.session) {
        setNotice("Account created. Sign in to continue.");
        setMode("signin");
        signIn.setValue("email", values.email);
        return;
      }
      router.replace(nextRoute);
    } catch (authError) {
      setError(parseClassPulseError(authError).message);
    } finally {
      setBusy(false);
    }
  });

  const submitReset = reset.handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        values.email,
        { redirectTo: Linking.createURL("/login?update=1") },
      );
      if (resetError) {
        setError(parseClassPulseError(resetError).message);
        return;
      }
      setNotice("If that email exists, a password reset link is on its way.");
      setMode("signin");
    } catch (resetError) {
      setError(parseClassPulseError(resetError).message);
    } finally {
      setBusy(false);
    }
  });

  const submitUpdatePassword = updatePassword.handleSubmit(async (values) => {
    setBusy(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: values.password,
      });
      if (updateError) {
        setError(parseClassPulseError(updateError).message);
        return;
      }
      setNotice("Password updated. You can now sign in.");
      setMode("signin");
      updatePassword.reset();
    } catch (updateError) {
      setError(parseClassPulseError(updateError).message);
    } finally {
      setBusy(false);
    }
  });

  const backToSignIn = () => {
    setMode("signin");
    setError(null);
    setNotice(null);
  };

  return (
    <Screen>
      <View className="gap-5 pt-10">
        <View className="gap-2">
          <Text className="text-xs font-bold uppercase tracking-[3px] text-brand-700 dark:text-brand-400">
            ClassPulse
          </Text>
          <Heading
            title={
              mode === "signup"
                ? "Create your account"
                : mode === "reset"
                  ? "Reset your password"
                  : mode === "update"
                    ? "Choose a new password"
                    : "Welcome back"
            }
            description={
              mode === "signin"
                ? "Sign in to your School workspace."
                : mode === "signup"
                  ? "One account can belong to multiple Schools."
                  : mode === "update"
                    ? "Use at least 8 characters."
                    : undefined
            }
          />
        </View>

        {error ? <Notice>{error}</Notice> : null}
        {notice ? <Notice variant="success">{notice}</Notice> : null}

        {mode === "signin" ? (
          <View className="gap-4">
            <Controller
              control={signIn.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextField
                  label="Email"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="email-address"
                  placeholder="you@example.com"
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={signIn.control}
              name="password"
              render={({ field, fieldState }) => (
                <TextField
                  label="Password"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  secureTextEntry
                  error={fieldState.error?.message}
                />
              )}
            />
            <PrimaryButton label="Sign in" onPress={submitSignIn} loading={busy} />
            <View className="flex-row flex-wrap justify-between">
              <Pressable onPress={() => setMode("signup")}>
                <Text className="text-sm font-medium text-brand-700 dark:text-brand-400">Create an account</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  reset.setValue("email", signIn.getValues("email"));
                  setMode("reset");
                }}
              >
                <Text className="text-sm font-medium text-brand-700 dark:text-brand-400">Forgot password?</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {mode === "signup" ? (
          <View className="gap-4">
            <Controller
              control={signUp.control}
              name="display_name"
              render={({ field, fieldState }) => (
                <TextField
                  label="Display name"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  autoCapitalize="words"
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={signUp.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextField
                  label="Email"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="email-address"
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={signUp.control}
              name="password"
              render={({ field, fieldState }) => (
                <TextField
                  label="Password"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  secureTextEntry
                  error={fieldState.error?.message}
                />
              )}
            />
            <PrimaryButton label="Create account" onPress={submitSignUp} loading={busy} />
            <Pressable onPress={backToSignIn}>
              <Text className="text-center text-sm font-medium text-brand-700 dark:text-brand-400">
                Back to sign in
              </Text>
            </Pressable>
          </View>
        ) : null}

        {mode === "reset" ? (
          <View className="gap-4">
            <Controller
              control={reset.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextField
                  label="Email"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="email-address"
                  error={fieldState.error?.message}
                />
              )}
            />
            <PrimaryButton label="Send reset link" onPress={submitReset} loading={busy} />
            <Pressable onPress={backToSignIn}>
              <Text className="text-center text-sm font-medium text-brand-700 dark:text-brand-400">
                Back to sign in
              </Text>
            </Pressable>
          </View>
        ) : null}

        {mode === "update" ? (
          <View className="gap-4">
            <Controller
              control={updatePassword.control}
              name="password"
              render={({ field, fieldState }) => (
                <TextField
                  label="New password"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  secureTextEntry
                  error={fieldState.error?.message}
                />
              )}
            />
            <PrimaryButton
              label="Update password"
              onPress={submitUpdatePassword}
              loading={busy}
            />
            <Link href={mobileRoutes.schools()} asChild>
              <Pressable>
                <Text className="text-center text-sm font-medium text-brand-700 dark:text-brand-400">
                  Cancel
                </Text>
              </Pressable>
            </Link>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
