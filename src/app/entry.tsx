import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { isValidIsoDate } from '@/domain/dates';
import { EntryForm } from '@/features/transactions/components/entry-form';

function parseEntryId(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;

  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** A day view or calendar can pass `?date=YYYY-MM-DD` to backfill that day. */
function parseEntryDate(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && isValidIsoDate(raw) ? raw : undefined;
}

/** Route shell: the native header comes from the root stack, the form owns the content. */
export default function EntryScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const entryId = parseEntryId(params.id);
  const entryDate = parseEntryDate(params.date);

  return (
    <>
      <Stack.Screen
        options={{ title: entryId === undefined ? t('entry.title') : t('entry.editTitle') }}
      />
      <EntryForm entryId={entryId} defaultDate={entryDate} />
    </>
  );
}
