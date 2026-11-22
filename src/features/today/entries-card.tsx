import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { TransactionListItem } from '@/features/transactions/hooks';

import { EntryRow } from './entry-row';

interface EntriesCardProps {
  entries: TransactionListItem[];
  isPending: boolean;
  onSelectEntry: (id: number) => void;
}

/** Today's entries: count header, loading/empty states, and the entry rows. */
export function EntriesCard({ entries, isPending, onSelectEntry }: EntriesCardProps) {
  const { t } = useTranslation();

  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-text">{t('home.recent')}</Text>
        <Text className="text-xs text-text-muted">
          {t('common.entries', { count: entries.length })}
        </Text>
      </View>

      {isPending ? (
        <Text className="py-4 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : entries.length === 0 ? (
        <EmptyState
          icon="receipt-text-outline"
          title={t('home.emptyTitle')}
          body={t('home.emptyBody')}
        />
      ) : (
        entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} onPress={() => onSelectEntry(entry.id)} />
        ))
      )}
    </Card>
  );
}
