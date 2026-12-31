import { useEffect } from "react";
import { ActivityIndicator, Text, View, useColorScheme } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { mobileRoutes, parseClassPulseError } from "@classpulse/shared";

import { useMySchools } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";

import { BillingBanner } from "@/components/billing-banner";

/**
 * School workspace layout (F04/F05): verifies Membership client-side,
 * resolves the role into the workspace store, and renders the tabs group
 * plus the AD-25 management stack routes (students, teachers — reports
 * and settings land with their phases).
 */
export default function SchoolLayout() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const { session, loading: authLoading } = useAuth();
  const schools = useMySchools();
  const active = useSchoolStore((state) => state.active);
  const setActive = useSchoolStore((state) => state.setActive);
  const router = useRouter();
  const membership = schools.data?.find((item) => item.school_id === schoolId);

  useEffect(() => {
    if (session && !schools.isLoading && membership?.school) {
      setActive({
        schoolId: membership.school_id,
        schoolName: membership.school.name,
        role: membership.role,
        timezone: membership.school.timezone,
      });
    }
  }, [
    membership?.role,
    membership?.school?.name,
    membership?.school?.timezone,
    membership?.school_id,
    schools.isLoading,
    session,
    setActive,
  ]);

  useEffect(() => () => setActive(null), [setActive]);

  useEffect(() => {
    if (!authLoading && !session) router.replace(mobileRoutes.login());
    else if (!authLoading && session && !schools.isLoading && !schools.error && !membership) {
      router.replace(mobileRoutes.schools());
    }
  }, [authLoading, membership, router, schools.error, schools.isLoading, session]);

  if (authLoading || schools.isLoading || !active || active.schoolId !== schoolId) {
    // Readiness gate (#30): keep the SAME chrome geometry as the ready
    // branch — insets-padded, canvas-colored — so the loading → content
    // transition swaps only the centered view. An unpadded, differently
    // painted spinner view made the whole workspace visibly jump on entry
    // and on every school switch.
    const canvas = colorScheme === "dark" ? "#0c0a09" : "#faf9f6";
    if (schools.error) {
      return (
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ paddingTop: insets.top, backgroundColor: canvas }}
        >
          <Text className="text-center text-status-absent-text dark:text-status-absent-dark-text">
            {parseClassPulseError(schools.error).message}
          </Text>
        </View>
      );
    }
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ paddingTop: insets.top, backgroundColor: canvas }}
      >
        <ActivityIndicator color={colorScheme === "dark" ? "#10b981" : "#059669"} />
      </View>
    );
  }

  return (
    <View
      className="flex-1"
      style={{
        // The banner + workspace sit BELOW the status bar (edge-to-edge —
        // SDK 58): without this the trial text renders behind the clock and
        // battery. The canvas paint keeps every strip theme-colored.
        paddingTop: insets.top,
        backgroundColor: colorScheme === "dark" ? "#0c0a09" : "#faf9f6",
      }}
    >
      {/* AD-24 grace ladder: trial countdown → warning → blocked (all roles). */}
      <BillingBanner schoolId={schoolId} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="students"
          options={{
            headerShown: true,
            title: "Students",
            headerBackTitle: "Back",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        {/* F21 (#98): mobile fee surfaces — principal/VP only. */}
        <Stack.Screen
          name="fees"
          options={{
            headerShown: true,
            title: "Fees",
            headerBackTitle: "Dashboard",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        {/* #73: roster CSV import — principal-only stack screen. */}
        <Stack.Screen
          name="import-students"
          options={{
            headerShown: true,
            title: "Import students",
            headerBackTitle: "Students",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        <Stack.Screen
          name="teachers"
          options={{
            headerShown: true,
            title: "Teachers",
            headerBackTitle: "Back",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        <Stack.Screen
          name="reports"
          options={{
            headerShown: true,
            title: "Reports",
            headerBackTitle: "Back",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        {/* AD-26 report drill-downs (stack screens; range travels by param). */}
        <Stack.Screen
          name="report-class"
          options={{
            headerShown: true,
            title: "Class report",
            headerBackTitle: "Reports",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        <Stack.Screen
          name="report-student"
          options={{
            headerShown: true,
            title: "Student report",
            headerBackTitle: "Reports",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
        <Stack.Screen
          name="report-teacher"
          options={{
            headerShown: true,
            title: "Teacher report",
            headerBackTitle: "Reports",
            headerTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
            headerStyle: {
              backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
            },
          }}
        />
      </Stack>
    </View>
  );
}