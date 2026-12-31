import type { PropsWithChildren, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** App-wide screen scaffold. SDK 58 enforces edge-to-edge on Android, where
 *  the legacy SafeAreaView proved unreliable (content under the status bar;
 *  the window's default dark background bleeding through the unpainted
 *  system-bar strips). Insets are applied explicitly and the canvas color
 *  paints edge-to-edge behind them.
 *
 *  `edges` disables padding for insets a CONTAINER already consumes — a
 *  screen's parent chrome (school-layout banner at top, tab bar at bottom,
 *  native stack headers at top) owns that edge; padding it again here doubles
 *  the safe area into a dead black band. */
export function Screen({
  children,
  edges = { top: true, bottom: true },
}: PropsWithChildren<{ edges?: { top?: boolean; bottom?: boolean } }>) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 bg-canvas dark:bg-dark-canvas"
      style={{
        paddingTop: edges.top ? insets.top : undefined,
        paddingBottom: edges.bottom ? insets.bottom : undefined,
        paddingLeft: insets.left || undefined,
        paddingRight: insets.right || undefined,
      }}
    >
      <ScrollView
        className="flex-1 bg-canvas dark:bg-dark-canvas"
        contentContainerClassName="mx-auto w-full max-w-2xl gap-5 px-5 py-5"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Heading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <View className="gap-1">
      <Text className="text-2xl font-bold tracking-tight text-ink-primary dark:text-dark-ink-primary">{title}</Text>
      {description ? (
        <Text className="text-sm leading-5 text-ink-secondary dark:text-dark-ink-secondary">{description}</Text>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  className = "",
}: PropsWithChildren<{ className?: string }>) {
  return (
    <View className={`gap-3 rounded-2xl border border-hairline bg-surface p-4 dark:border-dark-border dark:bg-dark-surface ${className}`}>
      {children}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "outline" | "danger";
}) {
  const colors = {
    primary: "bg-brand-600 dark:bg-brand-500",
    outline: "border border-hairline bg-surface dark:border-dark-border dark:bg-dark-elevated",
    danger: "bg-red-600 dark:bg-red-500",
  }[variant];
  const textColor = variant === "outline"
    ? "text-ink-primary dark:text-dark-ink-primary"
    : "text-white";
  const outlineSpinnerColor = useColorScheme() === "dark" ? "#f8fafc" : "#0f172a";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      className={`min-h-12 flex-row items-center justify-center rounded-xl px-4 py-3 ${colors} ${
        disabled || loading ? "opacity-50" : "active:opacity-80"
      }`}
      disabled={disabled || loading}
      onPress={onPress}
    >
      {loading ? (
        <ActivityIndicator color={variant === "outline" ? outlineSpinnerColor : "#ffffff"} />
      ) : (
        <Text className={`font-semibold ${textColor}`}>{label}</Text>
      )}
    </Pressable>
  );
}

export function TextField({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  error,
  secureTextEntry = false,
  keyboardType = "default",
  autoCapitalize = "none",
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
  autoCapitalize?: "none" | "words" | "sentences";
}) {
  const colorScheme = useColorScheme();
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-ink-primary dark:text-dark-ink-primary">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        className="min-h-12 rounded-xl border border-hairline bg-surface px-3 text-base text-ink-primary dark:border-dark-border dark:bg-dark-elevated dark:text-dark-ink-primary"
        keyboardType={keyboardType}
        onBlur={onBlur}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colorScheme === "dark" ? "#64748b" : "#94a3b8"}
        secureTextEntry={secureTextEntry}
        value={value}
      />
      {error ? <Text className="text-sm text-status-absent-text dark:text-status-absent-dark-text">{error}</Text> : null}
    </View>
  );
}

export function Notice({
  children,
  variant = "error",
}: PropsWithChildren<{ variant?: "error" | "info" | "success" }>) {
  const styles = {
    error: {
      container: "border-status-absent-bg bg-status-absent-bg dark:border-status-absent-dark-bg dark:bg-status-absent-dark-bg",
      text: "text-status-absent-text dark:text-status-absent-dark-text",
    },
    info: {
      container: "border-brand-100 bg-brand-50 dark:border-dark-border dark:bg-dark-elevated",
      text: "text-ink-primary dark:text-dark-ink-primary",
    },
    success: {
      container: "border-status-present-bg bg-status-present-bg dark:border-status-present-dark-bg dark:bg-status-present-dark-bg",
      text: "text-status-present-text dark:text-status-present-dark-text",
    },
  }[variant];
  return (
    <View className={`rounded-xl border px-3 py-2.5 ${styles.container}`}>
      <Text className={`text-sm leading-5 ${styles.text}`}>
        {children}
      </Text>
    </View>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <View className="flex-row items-center gap-3 py-4">
      <ActivityIndicator color={useColorScheme() === "dark" ? "#10b981" : "#059669"} />
      <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">{label}</Text>
    </View>
  );
}

export function InlineAction({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="py-2"
      disabled={disabled}
      onPress={onPress}
    >
      <Text className={`font-semibold ${disabled ? "text-ink-muted dark:text-dark-ink-muted" : "text-brand-700 dark:text-brand-400"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text className="text-base font-semibold text-ink-primary dark:text-dark-ink-primary">{children}</Text>;
}

/** Pill-style toggle segment (reports hub categories, dashboard gauge). */
export function Segment({
  label,
  active,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`rounded-lg border px-3 py-1.5 ${
        active ? "border-brand bg-brand-soft" : "border-hairline dark:border-dark-border"
      }`}
    >
      <Text
        className={`text-xs font-medium ${
          active ? "text-brand-700 dark:text-brand-400" : "text-ink-secondary dark:text-dark-ink-secondary"
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
