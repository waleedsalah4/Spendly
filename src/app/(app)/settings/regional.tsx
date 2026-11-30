import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RegionalSection } from '@/features/settings/regional-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function RegionalSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.regional') }} />
      <SettingsPage>
        <RegionalSection />
      </SettingsPage>
    </>
  );
}
