import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { mobileRoutes } from "@classpulse/shared";

import { useBillingStatus } from "@/lib/api";

/**
 * AD-24 grace ladder on mobile (AD-25 parity) — the same states and copy as
 * the web shell banner: trial countdown → amber warning with block countdown
 * → red blocked bar. Reads/management are never blocked — this is about
 * attendance submissions.
 */
export function BillingBanner({ schoolId }: { schoolId: string }) {
  const status = useBillingStatus(schoolId);
  const router = useRouter();
  const s = status.data ?? undefined;

  // Height reservation (#30): the billing RPC resolves AFTER the workspace
  // content mounts, so a null-while-loading banner visibly pushed the whole
  // dashboard down when it arrived. Reserve the strip's exact metrics while
  // loading (invisible text mirrors the real line height) — trialing/grace/
  // blocked states then swap in-place with no jump. An active school's strip
  // disappears once when the query resolves — accepted over shifting every
  // entry, and cached results make this first-entry-per-school only.
  if (status.isLoading && !s) {
    return (
      <View className="border-b border-hairline bg-subtle px-4 py-2 dark:border-dark-border dark:bg-dark-surface">
        <Text className="text-xs leading-4 opacity-0">.</Text>
      </View>
    );
  }

  if (!s || s.state === "active" || s.state === "none" || s.state === "canceled") return null;

  const days = s.days_remaining ?? 0;
  const dayText = `${days} day${days === 1 ? "" : "s"}`;
  const openSettings = () => router.push(mobileRoutes.settings(schoolId));

  if (s.state === "trialing") {
    return (
      <View className="flex-row items-center gap-2 border-b border-hairline bg-subtle px-4 py-2 dark:border-dark-border dark:bg-dark-surface">
        <Text className="flex-1 text-xs leading-4 text-ink-secondary dark:text-dark-ink-secondary">
          <Text className="tabular-nums">Trial — {dayText} left.</Text> Choose a plan in
          Settings to keep attendance running after the trial.
        </Text>
        <Pressable accessibilityRole="button" onPress={openSettings}>
          <Text className="text-xs font-semibold text-brand-700 dark:text-brand-400">Settings</Text>
        </Pressable>
      </View>
    );
  }

  if (s.state === "trial_grace" || s.state === "past_due") {
    const label =
      s.state === "trial_grace"
        ? `Trial ended — attendance submission will be blocked in ${dayText}.`
        : `Payment overdue — attendance submission will be blocked in ${dayText}.`;
    return (
      <View className="flex-row items-center gap-2 border-b border-status-pending-bg bg-status-pending-bg px-4 py-2 dark:border-status-pending-dark-bg dark:bg-status-pending-dark-bg">
        <Text className="flex-1 text-xs font-medium leading-4 text-status-pending-text dark:text-status-pending-dark-text">
          <Text className="tabular-nums">{label}</Text> Select a plan in Settings.
        </Text>
        <Pressable accessibilityRole="button" onPress={openSettings}>
          <Text className="text-xs font-semibold text-status-pending-text dark:text-status-pending-dark-text">
            Settings
          </Text>
        </Pressable>
      </View>
    );
  }

  // blocked
  return (
    <View className="flex-row items-center gap-2 border-b border-status-absent-bg bg-status-absent-bg px-4 py-2 dark:border-status-absent-dark-bg dark:bg-status-absent-dark-bg">
      <Text className="flex-1 text-xs font-semibold leading-4 text-status-absent-text dark:text-status-absent-dark-text">
        Attendance submission is blocked while payment is pending. The Principal can review
        Settings; everything already recorded stays available.
      </Text>
      <Pressable accessibilityRole="button" onPress={openSettings}>
        <Text className="text-xs font-bold text-status-absent-text dark:text-status-absent-dark-text">
          Settings
        </Text>
      </Pressable>
    </View>
  );
}