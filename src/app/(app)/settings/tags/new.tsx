import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SettingsPage } from '@/features/settings/settings-page';
import { TagForm } from '@/features/tags/components/tag-form';

/** Create a tag from the management area. */
export default function NewTagScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('tags.newTitle') }} />
      <SettingsPage>
        <TagForm mode="create" onSaved={() => router.back()} onCancel={() => router.back()} />
      </SettingsPage>
    </>
  );
}
