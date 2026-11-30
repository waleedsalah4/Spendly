import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { SettingsMenu } from '@/features/settings/settings-menu';

/** Settings root: grouped rows that each open their own page. */
export default function SettingsScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('settings.title')}>
      <SettingsMenu />
    </Screen>
  );
}
