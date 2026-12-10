import type { PropsWithChildren, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function Screen({ children }: PropsWithChildren) {
  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <ScrollView
        className="flex-1"
        contentContainerClassName="mx-auto w-full max-w-xl gap-5 px-5 py-5"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </SafeAreaView>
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
      <Text className="text-2xl font-bold text-slate-950">{title}</Text>
      {description ? (
        <Text className="text-sm leading-5 text-slate-600">{description}</Text>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  className = "",
}: PropsWithChildren<{ className?: string }>) {
  return (
    <View className={`gap-3 rounded-2xl border border-slate-200 bg-white p-4 ${className}`}>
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
    primary: "bg-pulse-600",
    outline: "border border-slate-300 bg-white",
    danger: "bg-red-600",
  }[variant];
  const textColor = variant === "outline" ? "text-slate-900" : "text-white";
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
        <ActivityIndicator color={variant === "outline" ? "#0f172a" : "#ffffff"} />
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
  keyboardType?: "default" | "email-address";
  autoCapitalize?: "none" | "words" | "sentences";
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-slate-800">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950"
        keyboardType={keyboardType}
        onBlur={onBlur}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        secureTextEntry={secureTextEntry}
        value={value}
      />
      {error ? <Text className="text-sm text-red-700">{error}</Text> : null}
    </View>
  );
}

export function Notice({
  children,
  variant = "error",
}: PropsWithChildren<{ variant?: "error" | "info" | "success" }>) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-blue-200 bg-blue-50 text-blue-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  }[variant];
  return (
    <View className={`rounded-xl border px-3 py-2.5 ${styles.split(" ").slice(0, 2).join(" ")}`}>
      <Text className={`text-sm leading-5 ${styles.split(" ").slice(2).join(" ")}`}>
        {children}
      </Text>
    </View>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <View className="flex-row items-center gap-3 py-4">
      <ActivityIndicator color="#2563eb" />
      <Text className="text-sm text-slate-600">{label}</Text>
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
      <Text className={`font-semibold ${disabled ? "text-slate-400" : "text-pulse-700"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text className="text-base font-semibold text-slate-900">{children}</Text>;
}
