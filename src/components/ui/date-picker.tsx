import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { parseIsoDate, toIsoDate } from '@/domain/dates';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { Button } from './button';

/**
 * The OS date dialog on Android (plan §5.2 / phase 2.8). It owns its own
 * lifecycle and reports the picked day as a canonical local date. iOS uses
 * `DatePickerSheet` instead.
 */
export function openAndroidDatePicker(value: string, onSelect: (isoDate: string) => void): void {
  DateTimePickerAndroid.open({
    value: parseIsoDate(value),
    mode: 'date',
    display: 'default',
    onValueChange: (_event, date) => onSelect(toIsoDate(date)),
  });
}

interface DatePickerSheetProps {
  /** Canonical local `YYYY-MM-DD` the sheet opens on. */
  value: string;
  heading: string;
  onConfirm: (isoDate: string) => void;
  onClose: () => void;
}

/**
 * Inline iOS date sheet with Cancel/Done and a Today shortcut. Mount it to open
 * the sheet and unmount it to close, so the draft always starts from `value`.
 * It is a no-op on Android, where the imperative dialog above is used instead.
 */
export function DatePickerSheet({ value, heading, onConfirm, onClose }: DatePickerSheetProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();
  const insets = useSafeAreaInsets();

  const [draft, setDraft] = useState(() => parseIsoDate(value));

  if (Platform.OS !== 'ios') return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
        />

        <View
          className="gap-3 rounded-t-3xl bg-surface px-4 pt-4"
          style={{ paddingBottom: Math.max(insets.bottom, Spacing.four) }}
        >
          <View className="flex-row items-center justify-between">
            <Pressable accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <Text className="text-base text-primary">{t('common.cancel')}</Text>
            </Pressable>
            <Text className="text-base font-semibold text-text">{heading}</Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => onConfirm(toIsoDate(draft))}
            >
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
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
});
