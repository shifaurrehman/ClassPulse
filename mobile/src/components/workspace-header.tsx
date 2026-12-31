import { router } from "expo-router";
import { Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { mobileRoutes, qk, roleLabel } from "@classpulse/shared";

import { InlineAction } from "@/components/ui";
import { useSchoolStore } from "@/lib/school-store";

export function WorkspaceHeader() {
  const active = useSchoolStore((state) => state.active);
  const clear = useSchoolStore((state) => state.clear);
  const queryClient = useQueryClient();

  const switchSchool = () => {
    queryClient.removeQueries({ queryKey: qk.schoolTree });
    clear();
    router.replace(mobileRoutes.schools());
  };

  return (
    <View className="flex-row items-center justify-between border-b border-hairline pb-3 dark:border-dark-border">
      <View className="flex-1 pr-3">
        <Text className="font-semibold text-ink-primary dark:text-dark-ink-primary">{active?.schoolName}</Text>
        <Text className="text-xs capitalize text-ink-muted dark:text-dark-ink-muted">
          {roleLabel(active?.role ?? "teacher")} · {active?.timezone}
        </Text>
      </View>
      <InlineAction label="Switch" onPress={switchSchool} />
    </View>
  );
}
