import { useTranslation } from 'react-i18next';
import { Alert, Linking, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TimeField } from '@/components/ui/time-field';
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
  const setSetting = useUpdateSetting();
  const permissionState = useReminderPermissionState(enabled);
  const { busy, toggle } = useReminderToggle();

  const handleToggle = async (value: boolean) => {
    const result = await toggle(value);
    if (result.ok) return;

    if (result.permissionDenied) {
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

    Alert.alert(t('common.error'), t(result.messageKey));
  };

  return (
    <Card>
      <View className="gap-4">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text className="text-base font-medium text-text">{t('settings.reminder')}</Text>
            <Text className="text-xs text-text-muted">{t('settings.reminderBody')}</Text>
          </View>
          <Switch
            accessibilityLabel={t('settings.reminder')}
            value={enabled}
            disabled={busy}
            onValueChange={(value) => {
              void handleToggle(value);
            }}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.borderStrong}
          />
        </View>

        {enabled ? (
          <TimeField
            label={t('settings.reminderTime')}
            value={reminderTime ?? DEFAULT_REMINDER_TIME}
            onChange={(time) => {
              void setSetting('reminderTime', time);
            }}
          />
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
