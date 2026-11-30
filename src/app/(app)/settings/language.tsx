import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { LanguageSection } from '@/features/settings/language-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function LanguageSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.language') }} />
      <SettingsPage>
        <LanguageSection />
      </SettingsPage>
    </>
  );
}
