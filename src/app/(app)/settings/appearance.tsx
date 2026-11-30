import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppearanceSection } from '@/features/settings/appearance-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function AppearanceSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.appearance') }} />
      <SettingsPage>
        <AppearanceSection />
      </SettingsPage>
    </>
  );
}
