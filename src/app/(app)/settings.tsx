import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { AboutSection } from '@/features/settings/about-section';
import { AppearanceSection } from '@/features/settings/appearance-section';
import { DataSection } from '@/features/settings/data-section';
import { DeveloperSection } from '@/features/settings/developer-section';
import { LanguageSection } from '@/features/settings/language-section';
import { RegionalSection } from '@/features/settings/regional-section';

/**
 * Settings is pure composition. Each section owns its own reads and actions
 * through `features/settings/hooks.ts`, so the route never receives `db`.
 */
export default function SettingsScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('settings.title')}>
      <AppearanceSection />
      <LanguageSection />
      <RegionalSection />
      <DataSection />
      <DeveloperSection />
      <AboutSection />
    </Screen>
  );
}
