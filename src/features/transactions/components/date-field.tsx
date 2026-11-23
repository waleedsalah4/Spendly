import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { parseIsoDate, toIsoDate } from '@/domain/dates';
import { useFormatters } from '@/hooks/use-formatters';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface DateFieldProps {
  /** Canonical local `YYYY-MM-DD`. */
  value: string;
  onChange: (isoDate: string) => void;
  label?: string;
  error?: string;
}

/**
 * Date field (plan §5.2 / phase 2.7). A pressable row opens the native OS
 * picker: the imperative dialog on Android, an inline sheet on iOS. The row
 * keeps the app's language and digit style; the picker itself is localized by
 * the OS.
 */
export function DateField({ value, onChange, label, error }: DateFieldProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();
  const insets = useSafeAreaInsets();

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => parseIsoDate(value));

  const heading = label ?? t('entry.date');

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: parseIsoDate(value),
        mode: 'date',
        display: 'default',
        onValueChange: (_event, date) => {
          onChange(toIsoDate(date));
        },
      });
      return;
    }

    setDraft(parseIsoDate(value));
    setOpen(true);
  };

  const confirm = () => {
    onChange(toIsoDate(draft));
    setOpen(false);
  };

  const cancel = () => setOpen(false);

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

      {Platform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="fade" onRequestClose={cancel}>
          <View className="flex-1 justify-end" style={styles.backdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={cancel} />

            <View
              className="gap-3 rounded-t-3xl bg-surface px-4 pt-4"
              style={{ paddingBottom: Math.max(insets.bottom, Spacing.four) }}
            >
              <View className="flex-row items-center justify-between">
                <Pressable accessibilityRole="button" hitSlop={8} onPress={cancel}>
                  <Text className="text-base text-primary">{t('common.cancel')}</Text>
                </Pressable>
                <Text className="text-base font-semibold text-text">{heading}</Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={confirm}>
                  <Text className="text-base font-semibold text-primary">{t('common.done')}</Text>
                </Pressable>
              </View>

              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                onValueChange={(_event, date) => setDraft(date)}
                themeVariant={colorScheme === 'dark' ? 'dark' : 'light'}
                accentColor={colors.primary}
              />

              <Button
                label={t('common.today')}
                variant="secondary"
                icon="calendar-today"
                onPress={() => setDraft(new Date())}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
});
