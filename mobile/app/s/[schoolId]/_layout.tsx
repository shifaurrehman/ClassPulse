import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useColorScheme } from "react-native";
import { Tabs, useLocalSearchParams, useRouter } from "expo-router";

import { mobileRoutes, parseClassPulseError } from "@classpulse/shared";

import { useMySchools } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";

export default function SchoolLayout() {
  const colorScheme = useColorScheme();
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
    if (schools.error) {
      return (
        <View className="flex-1 items-center justify-center bg-slate-50 px-6 dark:bg-[#0C0A09]">
          <Text className="text-center text-status-absent-text dark:text-status-absent-dark-text">
            {parseClassPulseError(schools.error).message}
          </Text>
        </View>
      );
    }
    return (
      <View className="flex-1 items-center justify-center bg-slate-50 dark:bg-[#0C0A09]">
        <ActivityIndicator color={colorScheme === "dark" ? "#10b981" : "#059669"} />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colorScheme === "dark" ? "#34d399" : "#047857",
        tabBarInactiveTintColor: colorScheme === "dark" ? "#94a3b8" : "#64748b",
        tabBarStyle: {
          backgroundColor: colorScheme === "dark" ? "#1c1917" : "#ffffff",
          borderTopColor: colorScheme === "dark" ? "#292524" : "#e7e5e4",
        },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="classes" options={{ title: "Classes" }} />
      <Tabs.Screen name="attendance" options={{ title: "Attendance" }} />
    </Tabs>
  );
}
