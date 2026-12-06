import { useColorScheme } from 'nativewind';
import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface SearchFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  /** Placeholder and accessible label are translated by the caller. */
  label: string;
  placeholder: string;
  clearLabel: string;
  /** Focus on mount; a pre-filtered search turns this off. Defaults to true. */
  autoFocus?: boolean;
}

/**
 * Search input for the search screen (plan §5.10 / phase 6.2). Presentational:
 * the screen owns the text state and the debounce, so typing never waits for a
 * query. Layout is logical and mirrors in RTL; the clear control appears only
 * when there is something to clear.
 */
export function SearchField({
  value,
  onChangeText,
  label,
  placeholder,
  clearLabel,
  autoFocus = true,
}: SearchFieldProps) {
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();

  return (
    <View className="flex-row items-center gap-2 rounded-2xl border border-border bg-surface px-3">
      <Icon name="magnify" size={20} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        accessibilityLabel={label}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        className="flex-1 py-3 text-base text-text"
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={8}
          onPress={() => onChangeText('')}
          className="h-8 w-8 items-center justify-center rounded-full"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Icon name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}
