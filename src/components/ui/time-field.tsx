import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toDisplayDigits } from '@/domain/money';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { useSettingsStore } from '@/stores/settings-store';

import { Icon } from './icon';

/**
 * Native time field (plan §5.14 / phase 8.5b). The stored value is always a
 * canonical `HH:MM` string, matching the settings schema; the row displays it
 * with the active digit style, while the OS picker is localized by the device.
 */

function parseTimeOfDay(value: string): Date {
  const [hoursText, minutesText] = value.split(':');
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  const date = new Date();
  date.setHours(Number.isFinite(hours) ? hours : 9, Number.isFinite(minutes) ? minutes : 0, 0, 0);
  return date;
}

function toTimeOfDay(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function openAndroidTimePicker(value: string, onSelect: (time: string) => void): void {
  DateTimePickerAndroid.open({
    value: parseTimeOfDay(value),
    mode: 'time',
    is24Hour: true,
    onValueChange: (_event, date) => onSelect(toTimeOfDay(date)),
  });
}

interface TimePickerSheetProps {
  value: string;
  heading: string;
  onConfirm: (time: string) => void;
  onClose: () => void;
}

/** Inline iOS time sheet; Android uses the imperative dialog above. */
function TimePickerSheet({ value, heading, onConfirm, onClose }: TimePickerSheetProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();
  const insets = useSafeAreaInsets();

  const [draft, setDraft] = useState(() => parseTimeOfDay(value));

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
              onPress={() => onConfirm(toTimeOfDay(draft))}
            >
              <Text className="text-base font-semibold text-primary">{t('common.done')}</Text>
            </Pressable>
          </View>

          <DateTimePicker
            value={draft}
            mode="time"
            display="spinner"
            onValueChange={(_event, date) => setDraft(date)}
            themeVariant={colorScheme === 'dark' ? 'dark' : 'light'}
            accentColor={colors.primary}
          />
        </View>
      </View>
    </Modal>
  );
}

interface TimeFieldProps {
  /** Canonical local `HH:MM`. */
  value: string;
  onChange: (time: string) => void;
  label: string;
}

export function TimeField({ value, onChange, label }: TimeFieldProps) {
  const colors = useThemeColors();
  const digitStyle = useSettingsStore((state) => state.digitStyle);
  const [open, setOpen] = useState(false);

  const display = toDisplayDigits(value, digitStyle);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      openAndroidTimePicker(value, onChange);
      return;
    }

    setOpen(true);
  };

  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-text-muted">{label}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: display }}
        onPress={openPicker}
        className="flex-row items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Icon name="clock-outline" size={18} color={colors.textMuted} />
        <Text className="flex-1 text-base text-text" numberOfLines={1}>
          {display}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.textSubtle} />
      </Pressable>

      {open ? (
        <TimePickerSheet
          value={value}
          heading={label}
          onConfirm={(time) => {
            onChange(time);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
});
