import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useColorScheme } from "react-native";

/** School workspace tabs (F16): Dashboard · Classes · Attendance · Settings
 *  for every role — content differs by role (FR-NAV-01). The Membership
 *  guard and workspace context live in the parent layout
 *  (app/s/[schoolId]/_layout.tsx); management stack routes (AD-25) are
 *  siblings of this group. */
export default function SchoolTabsLayout() {
  const colorScheme = useColorScheme();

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
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size ?? 24} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="classes"
        options={{
          title: "Classes",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="school-outline" size={size ?? 24} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: "Attendance",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkbox-outline" size={size ?? 24} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size ?? 24} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
