import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BudgetSection } from '@/features/settings/budget-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function BudgetSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.budgets') }} />
      <SettingsPage>
        <BudgetSection />
      </SettingsPage>
    </>
  );
}
