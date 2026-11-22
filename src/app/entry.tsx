import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EntryForm } from '@/features/transactions/components/entry-form';

function parseEntryId(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;

  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** Route shell: the native header comes from the root stack, the form owns the content. */
export default function EntryScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const entryId = parseEntryId(params.id);

  return (
    <>
      <Stack.Screen
        options={{ title: entryId === undefined ? t('entry.title') : t('entry.editTitle') }}
      />
      <EntryForm entryId={entryId} />
    </>
  );
}
