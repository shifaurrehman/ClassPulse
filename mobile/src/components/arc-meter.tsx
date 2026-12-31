import { Text, View, useColorScheme } from "react-native";
import Svg, { Path } from "react-native-svg";

/**
 * Half-circle arc meter — mobile port of the web dashboard's ArcMeter
 * (web/src/components/dashboard/arc-meter.tsx): track + brand-emerald
 * progress arc via stroke-dashoffset, centered tabular readout, "—" when
 * null (no data yet).
 */
const RADIUS = 88;
const ARC_LENGTH = Math.PI * RADIUS; // semicircle ≈ 276.5
const ARC_PATH = "M 22 106 A 88 88 0 0 1 198 106";

export function ArcMeter({ value, label }: { value: number | null; label: string }) {
  const colorScheme = useColorScheme();
  const dark = colorScheme === "dark";
  const clamped = value === null ? 0 : Math.min(100, Math.max(0, value));
  const offset = ARC_LENGTH * (1 - clamped / 100);

  return (
    <View className="items-center" accessibilityLabel={`${label}: ${value === null ? "no data" : `${Math.round(value)} percent`}`}>
      <Svg viewBox="0 0 220 124" height={116} width={208}>
        {/* Track */}
        <Path
          d={ARC_PATH}
          fill="none"
          stroke={dark ? "#292524" : "#E7E5E4"}
          strokeWidth={12}
          strokeLinecap="round"
        />
        {/* Progress */}
        <Path
          d={ARC_PATH}
          fill="none"
          stroke={dark ? "#34D399" : "#059669"}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={ARC_LENGTH}
          strokeDashoffset={offset}
        />
      </Svg>
      {/* Center readout, overlaying the arc's base */}
      <View className="absolute bottom-0 items-center">
        <Text className="text-2xl font-semibold tabular-nums tracking-tight text-ink-primary dark:text-dark-ink-primary">
          {value === null ? "—" : `${Math.round(value)}%`}
        </Text>
        <Text className="mt-0.5 text-[11px] font-medium text-brand-700 dark:text-brand-400">
          {label}
        </Text>
      </View>
    </View>
  );
}
