import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, View } from 'react-native';

import { DatePickerSheet, openAndroidDatePicker } from '@/components/ui/date-picker';
import { Icon } from '@/components/ui/icon';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface DateFieldProps {
  /** Canonical local `YYYY-MM-DD`. */
  value: string;
  onChange: (isoDate: string) => void;
  label?: string;
  error?: string;
}

/**
 * Date field (plan §5.2 / phase 2.7, reused by the 3.7 custom range). A pressable
 * row opens the native OS picker: the imperative dialog on Android, an inline
 * sheet on iOS. The row keeps the app's language and digit style; the picker
 * itself is localized by the OS.
 */
export function DateField({ value, onChange, label, error }: DateFieldProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();

  const [open, setOpen] = useState(false);

  const heading = label ?? t('entry.date');

  const openPicker = () => {
    if (Platform.OS === 'android') {
      openAndroidDatePicker(value, onChange);
      return;
    }

    setOpen(true);
  };

  return (
    <View className="gap-1">
      {heading ? <Text className="text-sm font-medium text-text-muted">{heading}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={heading}
        accessibilityValue={{ text: f.longDate(value) }}
        onPress={openPicker}
        className={`flex-row items-center gap-3 rounded-2xl border bg-surface px-4 py-3 ${
          error ? 'border-danger' : 'border-border'
        }`}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Icon name="calendar" size={18} color={colors.textMuted} />
        <Text className="flex-1 text-base text-text" numberOfLines={1}>
          {f.longDate(value)}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.textSubtle} />
      </Pressable>

      {error ? <Text className="text-xs text-danger">{error}</Text> : null}

      {open ? (
        <DatePickerSheet
          value={value}
          heading={heading}
          onConfirm={(isoDate) => {
            onChange(isoDate);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}
