import { Pressable, StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

import { ThemedText } from "./themed-text";

export function ActionButton({
  label,
  onPress,
  primary,
  disabled,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        primary
          ? {
              backgroundColor: "#FF5722",
            }
          : {
              backgroundColor: theme.backgroundElement,
              borderWidth: 1,
              borderColor: theme.backgroundSelected,
            },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <ThemedText
        type="smallBold"
        style={primary ? { color: "white" } : { color: theme.text }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function OptionRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { label: string; value: T }[];
  value: T;
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();

  return (
    <View style={styles.optionBlock}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View style={styles.optionRow}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={String(opt.value)}
              disabled={disabled}
              onPress={() => onChange(opt.value)}
              style={[
                styles.optionItem,
                {
                  borderColor: active ? theme.text : theme.backgroundSelected,
                  backgroundColor: active
                    ? theme.backgroundSelected
                    : "transparent",
                },
                disabled && styles.disabled,
              ]}
            >
              <ThemedText type={active ? "smallBold" : "small"}>
                {opt.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function StepperRow({
  label,
  value,
  min,
  max,
  step = 10,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();

  return (
    <View style={styles.stepperRow}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.stepperLabel}
      >
        {label}
      </ThemedText>
      <View style={styles.stepperControls}>
        <Pressable
          disabled={disabled || value <= min}
          onPress={() => onChange(Math.max(min, value - step))}
          style={[
            styles.stepperBtn,
            { borderColor: theme.backgroundSelected },
            (disabled || value <= min) && styles.disabled,
          ]}
        >
          <ThemedText type="smallBold">−</ThemedText>
        </Pressable>
        <ThemedText type="smallBold" style={styles.stepperValue}>
          {value > 0 ? `+${value}` : `${value}`}
        </ThemedText>
        <Pressable
          disabled={disabled || value >= max}
          onPress={() => onChange(Math.min(max, value + step))}
          style={[
            styles.stepperBtn,
            { borderColor: theme.backgroundSelected },
            (disabled || value >= max) && styles.disabled,
          ]}
        >
          <ThemedText type="smallBold">+</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.two,
    alignItems: "center",
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  optionBlock: { gap: Spacing.one },
  optionRow: { flexDirection: "row", gap: Spacing.two, flexWrap: "wrap" },
  optionItem: {
    flexGrow: 1,
    alignItems: "center",
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: 1,
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  stepperLabel: { flex: 1 },
  stepperControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  stepperBtn: {
    width: 36,
    height: 32,
    borderRadius: Spacing.two,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: { minWidth: 40, textAlign: "center" },
});
