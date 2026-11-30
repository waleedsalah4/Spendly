import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AboutSection } from '@/features/settings/about-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function AboutSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.about') }} />
      <SettingsPage>
        <AboutSection />
      </SettingsPage>
    </>
  );
}
