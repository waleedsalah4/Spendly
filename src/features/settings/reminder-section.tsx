import { useTranslation } from 'react-i18next';
import { Switch, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { TimeField } from '@/components/ui/time-field';
import { useUpdateSetting } from '@/features/settings/hooks';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { useSettingsStore } from '@/stores/settings-store';

const DEFAULT_REMINDER_TIME = '09:00';

/**
 * Daily reminder preference (plan §5.14 / phase 8.5b). Only the toggle and time
 * are persisted here; notification scheduling, channels and permission handling
 * are phase 9.2. The hint says so instead of pretending notifications are live.
 */
export function ReminderSection() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const setSetting = useUpdateSetting();
  const enabled = useSettingsStore((state) => state.reminderEnabled);
  const reminderTime = useSettingsStore((state) => state.reminderTime);

  const toggleReminder = async (value: boolean) => {
    const saved = await setSetting('reminderEnabled', value);
    if (!saved) return;

    if (value && reminderTime === null) {
      await setSetting('reminderTime', DEFAULT_REMINDER_TIME);
    }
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
            onValueChange={(value) => {
              void toggleReminder(value);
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

        <Text className="text-xs text-text-muted">{t('settings.reminderPending')}</Text>
      </View>
    </Card>
  );
}
