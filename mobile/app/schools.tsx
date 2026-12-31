import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Picker } from "@react-native-picker/picker";
import { Redirect, router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, useColorScheme, View } from "react-native";

import {
  createSchoolSchema,
  mobileRoutes,
  parseClassPulseError,
  qk,
  roleLabel,
  TIMEZONES,
  type CreateSchoolInput,
  type MembershipWithSchool,
} from "@classpulse/shared";

import {
  Card,
  Heading,
  LoadingState,
  Notice,
  PrimaryButton,
  Screen,
  TextField,
} from "@/components/ui";
import { useMySchools } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";
import { getSupabaseClient } from "@/lib/supabase";

function deviceTimezone() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return TIMEZONES.includes(timezone) ? timezone : "UTC";
}

export default function SchoolsScreen() {
  const { session, loading: authLoading, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const schools = useMySchools();
  const queryClient = useQueryClient();
  const setActive = useSchoolStore((state) => state.setActive);
  const clearActive = useSchoolStore((state) => state.clear);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const supabase = getSupabaseClient();
  const form = useForm<CreateSchoolInput>({
    resolver: zodResolver(createSchoolSchema),
    defaultValues: { name: "", timezone: deviceTimezone() },
  });

  const createSchool = useMutation({
    mutationFn: async (values: CreateSchoolInput) => {
      const { data, error } = await supabase.rpc("create_school", {
        p_name: values.name,
        p_timezone: values.timezone,
      });
      if (error) throw error;
      const school = Array.isArray(data) ? data[0] : data;
      if (
        typeof school !== "object" ||
        school === null ||
        !("id" in school) ||
        !("name" in school) ||
        !("timezone" in school)
      ) {
        throw new Error("School creation returned an invalid response.");
      }
      return {
        id: String(school.id),
        name: String(school.name),
        timezone: String(school.timezone),
      };
    },
    onSuccess: async (school) => {
      await queryClient.invalidateQueries({ queryKey: qk.schools });
      queryClient.removeQueries({ queryKey: qk.schoolTree });
      setActive({
        schoolId: school.id,
        schoolName: school.name,
        role: "principal",
        timezone: school.timezone,
      });
      router.replace(mobileRoutes.dashboard(school.id));
    },
  });

  if (!authLoading && !session) return <Redirect href={mobileRoutes.login()} />;

  const memberships = (schools.data ?? []) as MembershipWithSchool[];
  const openSchool = (membership: MembershipWithSchool) => {
    queryClient.removeQueries({ queryKey: qk.schoolTree });
    setActive({
      schoolId: membership.school_id,
      schoolName: membership.school.name,
      role: membership.role,
      timezone: membership.school.timezone,
    });
    router.push(mobileRoutes.dashboard(membership.school_id));
  };

  const handleSignOut = async () => {
    setLogoutError(null);
    try {
      await signOut();
      queryClient.clear();
      clearActive();
      router.replace(mobileRoutes.login());
    } catch (error) {
      setLogoutError(parseClassPulseError(error).message);
    }
  };

  return (
    <Screen>
      <View className="flex-row items-start justify-between gap-4">
        <Heading title="My Schools" description="Choose a workspace or create a School." />
        <Pressable onPress={() => void handleSignOut()} className="py-2">
          <Text className="font-semibold text-brand-700 dark:text-brand-400">Sign out</Text>
        </Pressable>
      </View>

      {schools.isLoading || authLoading ? <LoadingState /> : null}
      {schools.error ? (
        <Notice>{parseClassPulseError(schools.error).message}</Notice>
      ) : null}
      {logoutError ? <Notice>{logoutError}</Notice> : null}

      {memberships.map((membership) => (
        <Pressable
          key={membership.id}
          accessibilityRole="button"
          className="rounded-2xl active:opacity-80"
          onPress={() => openSchool(membership)}
        >
          <Card>
            <Text className="text-lg font-semibold text-ink-primary dark:text-dark-ink-primary">
              {membership.school.name}
            </Text>
            <Text className="text-sm capitalize text-ink-secondary dark:text-dark-ink-secondary">
              {roleLabel(membership.role)} · {membership.school.timezone}
            </Text>
            <Text className="text-sm font-semibold text-brand-700 dark:text-brand-400">Open workspace →</Text>
          </Card>
        </Pressable>
      ))}

      <Card>
        <Heading title="Create a School" description="You will become its Principal." />
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="School name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              autoCapitalize="words"
              placeholder="Green Valley School"
              error={fieldState.error?.message}
            />
          )}
        />
        <View className="gap-1">
          <Text className="text-sm font-medium text-ink-primary dark:text-dark-ink-primary">School timezone</Text>
          <View className="overflow-hidden rounded-xl border border-hairline bg-surface dark:border-dark-border dark:bg-dark-elevated">
            <Controller
              control={form.control}
              name="timezone"
              render={({ field }) => (
                <Picker
                  selectedValue={field.value}
                  onValueChange={(value) => field.onChange(String(value))}
                  accessibilityLabel="School timezone"
                  style={{ color: colorScheme === "dark" ? "#fafaf9" : "#1c1917" }}
                >
                  {TIMEZONES.map((timezone) => (
                    <Picker.Item key={timezone} label={timezone} value={timezone} />
                  ))}
                </Picker>
              )}
            />
          </View>
          {form.formState.errors.timezone ? (
            <Text className="text-sm text-status-absent-text dark:text-status-absent-dark-text">
              {form.formState.errors.timezone.message}
            </Text>
          ) : null}
          <Text className="text-xs leading-5 text-ink-muted dark:text-dark-ink-muted">
            Attendance uses this School&apos;s local date.
          </Text>
        </View>
        {createSchool.error ? (
          <Notice>{parseClassPulseError(createSchool.error).message}</Notice>
        ) : null}
        <PrimaryButton
          label="Create School"
          onPress={form.handleSubmit((values) => createSchool.mutate(values))}
          loading={createSchool.isPending}
        />
      </Card>
    </Screen>
  );
}
