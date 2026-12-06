import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TimeField } from '@/components/ui/time-field';
import { toDisplayDigits } from '@/domain/money';
import { useUpdateSetting } from '@/features/settings/hooks';
import { useReminderPermissionState, useReminderToggle } from '@/features/settings/reminder-hooks';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { useSettingsStore } from '@/stores/settings-store';

const DEFAULT_REMINDER_TIME = '09:00';

/**
 * Daily reminder preference (plan §5.14 / phases 8.5b and 9.2). Enabling asks
 * for the notification permission first and keeps the switch off when it is
 * denied. The app-shell scheduler owns the actual local notification; this page
 * only persists the preference and explains the permission state.
 */
export function ReminderSection() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const enabled = useSettingsStore((state) => state.reminderEnabled);
  const reminderTime = useSettingsStore((state) => state.reminderTime);
  const digitStyle = useSettingsStore((state) => state.digitStyle);
  const setSetting = useUpdateSetting();
  const permissionState = useReminderPermissionState();
  const { busy, toggle } = useReminderToggle();
  const [toggleError, setToggleError] = useState<string | null>(null);
  const visibleToggleError = permissionState === 'granted' ? null : toggleError;
  const displayTime = toDisplayDigits(reminderTime ?? DEFAULT_REMINDER_TIME, digitStyle);

  // The daily trigger schedules for tomorrow when the chosen minute has already
  // passed, which is easy to mistake for "nothing happened" during a test.
  const [nextHour, nextMinute] = (reminderTime ?? DEFAULT_REMINDER_TIME).split(':').map(Number);
  const now = new Date();
  const nextReminder = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    nextHour,
    nextMinute,
    0,
    0,
  );
  if (nextReminder <= now) nextReminder.setDate(nextReminder.getDate() + 1);
  const nextReminderIsToday =
    nextReminder.getFullYear() === now.getFullYear() &&
    nextReminder.getMonth() === now.getMonth() &&
    nextReminder.getDate() === now.getDate();
  const nextReminderLabel = nextReminderIsToday
    ? t('settings.reminderNextToday', { time: displayTime })
    : t('settings.reminderNextTomorrow', { time: displayTime });

  const handleToggle = async (value: boolean) => {
    const result = await toggle(value);
    if (result.ok) {
      setToggleError(null);
      return;
    }

    if (__DEV__) console.warn('[reminders] toggle failed', result);

    if (result.permissionDenied) {
      setToggleError(t('settings.reminderPermissionDenied'));
      Alert.alert(t('settings.reminderPermissionTitle'), t('settings.reminderPermissionBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.openSettings'),
          onPress: () => {
            void Linking.openSettings();
          },
        },
      ]);
      return;
    }

    setToggleError(t(result.messageKey));
    Alert.alert(t('common.error'), t(result.messageKey));
  };

  return (
    <Card>
      <View className="gap-4">
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={t('settings.reminder')}
          accessibilityState={{ checked: enabled, disabled: busy }}
          onPress={() => {
            if (!busy) void handleToggle(!enabled);
          }}
          className="flex-row items-center justify-between gap-3"
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
          <View className="flex-1 gap-1">
            <Text className="text-base font-medium text-text">{t('settings.reminder')}</Text>
            <Text className="text-xs text-text-muted">{t('settings.reminderBody')}</Text>
          </View>
          <View pointerEvents="none">
            <Switch
              value={enabled}
              disabled={busy}
              accessible={false}
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor={colors.surface}
              ios_backgroundColor={colors.borderStrong}
            />
          </View>
        </Pressable>

        {visibleToggleError ? (
          <Text className="text-xs text-danger">{visibleToggleError}</Text>
        ) : null}

        {enabled ? (
          <TimeField
            label={t('settings.reminderTime')}
            value={reminderTime ?? DEFAULT_REMINDER_TIME}
            onChange={(time) => {
              void setSetting('reminderTime', time);
            }}
          />
        ) : null}

        {enabled ? (
          <View className="gap-1">
            <Text className="text-xs text-text-muted">
              {t('settings.reminderScheduled', { time: displayTime })}
            </Text>
            <Text className="text-xs text-text-muted">{nextReminderLabel}</Text>
          </View>
        ) : null}

        {enabled && permissionState === 'denied' ? (
          <View className="gap-2 rounded-2xl bg-surface-raised p-3">
            <Text className="text-xs text-danger">{t('settings.reminderPermissionDenied')}</Text>
            <Button
              label={t('settings.openSettings')}
              variant="secondary"
              icon="cog-outline"
              onPress={() => {
                void Linking.openSettings();
              }}
            />
          </View>
        ) : null}

        <Text className="text-xs text-text-muted">{t('settings.reminderLocalOnly')}</Text>
      </View>
    </Card>
  );
}
