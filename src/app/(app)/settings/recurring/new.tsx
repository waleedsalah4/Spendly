import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { RecurringForm } from '@/features/recurring/components/recurring-form';
import { SettingsPage } from '@/features/settings/settings-page';

/** Create a recurring rule from the management area. */
export default function NewRecurringScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('recurring.newTitle') }} />
      <SettingsPage>
        <RecurringForm mode="create" onSaved={() => router.back()} onCancel={() => router.back()} />
      </SettingsPage>
    </>
  );
}
