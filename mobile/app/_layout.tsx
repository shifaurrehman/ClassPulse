import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useColorScheme, View } from "react-native";

import { AuthProvider } from "@/lib/auth-context";
import "../global.css";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  // The themed root View paints the whole window — under edge-to-edge
  // (SDK 58 default) any sliver a screen doesn't cover (system-bar strips,
  // cutout sides) shows this canvas instead of the OS default background.
  const canvas = colorScheme === "dark" ? "#0c0a09" : "#faf9f6";

  return (
    <View className="flex-1" style={{ backgroundColor: canvas }}>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <AuthProvider>
            <StatusBar style="auto" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: canvas },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="login" />
              <Stack.Screen name="schools" />
              <Stack.Screen name="invite" />
              <Stack.Screen name="s/[schoolId]" />
            </Stack>
          </AuthProvider>
        </SafeAreaProvider>
      </QueryClientProvider>
    </View>
  );
}
