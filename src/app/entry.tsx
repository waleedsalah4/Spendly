import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EntryForm } from '@/features/transactions/components/entry-form';

/** Route shell: the native header comes from the root stack, the form owns the content. */
export default function EntryScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('entry.title') }} />
      <EntryForm />
    </>
  );
}
