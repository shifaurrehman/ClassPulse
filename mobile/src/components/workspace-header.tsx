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
    <View className="flex-row items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
      <View className="flex-1 pr-3">
        <Text className="font-semibold text-slate-950 dark:text-slate-50">{active?.schoolName}</Text>
        <Text className="text-xs capitalize text-slate-500 dark:text-slate-400">
          {roleLabel(active?.role ?? "teacher")} · {active?.timezone}
        </Text>
      </View>
      <InlineAction label="Switch" onPress={switchSchool} />
    </View>
  );
}
