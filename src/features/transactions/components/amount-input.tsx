import { useColorScheme } from 'nativewind';
import { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import {
  amountInputToMinor,
  amountMinorToInput,
  formatAmountInputText,
  sanitizeAmountInput,
} from '@/domain/amount-input';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface AmountInputProps {
  /** Controlled value in integer piastres; `null` means empty. */
  value: number | null;
  onChange: (amountMinor: number | null) => void;
  label?: string;
  error?: string;
  autoFocus?: boolean;
  className?: string;
}

/**
 * Amount field (plan §5.2 / §7.1): OS decimal keypad, canonical piastres out,
 * display digits and decimal separator follow the active language and setting.
 * The canonical string is kept locally so partial input like `12.` survives.
 */
export function AmountInput({
  value,
  onChange,
  label,
  error,
  autoFocus = false,
  className = '',
}: AmountInputProps) {
  const f = useFormatters();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const [text, setText] = useState(() => (value === null ? '' : amountMinorToInput(value)));
  const lastEmitted = useRef(value);

  useEffect(() => {
    if (value === lastEmitted.current) return;

    lastEmitted.current = value;
    setText(value === null ? '' : amountMinorToInput(value));
  }, [value]);

  const handleChange = (raw: string) => {
    const next = sanitizeAmountInput(raw);
    const minor = amountInputToMinor(next);

    setText(next);
    lastEmitted.current = minor;
    onChange(minor);
  };

  return (
    <View className={`gap-1 ${className}`}>
      {label ? <Text className="text-sm font-medium text-text-muted">{label}</Text> : null}
      <TextInput
        value={formatAmountInputText(text, f.language, f.digitStyle)}
        onChangeText={handleChange}
        placeholder={formatAmountInputText('0.00', f.language, f.digitStyle)}
        placeholderTextColor={colors.textSubtle}
        keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        keyboardType="decimal-pad"
        autoFocus={autoFocus}
        accessibilityLabel={label}
        className={`rounded-2xl border bg-surface px-4 py-4 text-3xl font-bold text-text ${
          error ? 'border-danger' : 'border-border'
        }`}
      />
      {error ? <Text className="text-xs text-danger">{error}</Text> : null}
    </View>
  );
}
