import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ReminderSection } from '@/features/settings/reminder-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function RemindersSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.reminders') }} />
      <SettingsPage>
        <ReminderSection />
      </SettingsPage>
    </>
  );
}
