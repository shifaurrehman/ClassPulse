import { Picker } from "@react-native-picker/picker";
import { Text, View } from "react-native";

/** Labeled dropdown (web Select parity) over @react-native-picker/picker,
 *  styled with the mobile TextField treatment. */
export function PickerField<T extends string>({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onValueChange: (value: T) => void;
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-ink-primary dark:text-dark-ink-primary">{label}</Text>
      <View className="rounded-xl border border-hairline bg-surface px-1 dark:border-dark-border dark:bg-dark-elevated">
        <Picker
          selectedValue={value}
          onValueChange={(itemValue) => onValueChange(itemValue as T)}
        >
          {options.map((option) => (
            <Picker.Item key={option.value} label={option.label} value={option.value} />
          ))}
        </Picker>
      </View>
    </View>
  );
}