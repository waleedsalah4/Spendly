import { Pressable, Text, View } from 'react-native';

import { Icon, type IconName } from './icon';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Two-to-four option switch used for theme, language and digit style. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View className="flex-row rounded-2xl bg-surface-raised p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`flex-1 items-center rounded-xl px-2 py-2 ${
              selected ? 'bg-surface' : 'bg-transparent'
            }`}
          >
            <Text
              numberOfLines={1}
              className={`text-center text-sm font-medium ${
                selected ? 'text-text' : 'text-text-muted'
              }`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface StepperProps {
  label: string;
  hint?: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export function Stepper({ label, hint, value, displayValue, min, max, onChange }: StepperProps) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1 gap-1">
        <Text className="text-base font-medium text-text">{label}</Text>
        {hint ? <Text className="text-xs text-text-muted">{hint}</Text> : null}
      </View>
      <View className="flex-row items-center gap-1">
        <StepperButton
          icon="minus"
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - 1))}
        />
        <Text className="w-10 text-center text-base font-semibold text-text">{displayValue}</Text>
        <StepperButton
          icon="plus"
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + 1))}
        />
      </View>
    </View>
  );
}

function StepperButton({
  icon,
  onPress,
  disabled,
}: {
  icon: IconName;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className="h-9 w-9 items-center justify-center rounded-full bg-surface-raised"
      style={({ pressed }) => ({ opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}
    >
      <Icon name={icon} size={18} />
    </Pressable>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`rounded-full px-3 py-2 ${selected ? 'bg-primary' : 'bg-surface-raised'}`}
    >
      <Text
        className={`text-xs font-medium ${
          selected ? 'text-primary-foreground' : 'text-text-muted'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
