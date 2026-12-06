import { useTranslation } from 'react-i18next';
import { FlatList, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { EntryRow } from '@/features/today/entry-row';
import type { TransactionListItem } from '@/features/transactions/hooks';
import { Spacing } from '@/lib/theme/tokens';

interface SearchResultsListProps {
  entries: TransactionListItem[];
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onSelectEntry: (id: number) => void;
  emptyTitle: string;
  emptyBody: string;
}

/**
 * Virtualized search results (phase 9.5d). The summary above this card still
 * reports totals over every match; this list only mounts the rows near the
 * viewport, so a 10,000-entry history can return hundreds of matches without
 * mounting hundreds of rows.
 */
export function SearchResultsList({
  entries,
  isPending,
  isError = false,
  onRetry,
  onSelectEntry,
  emptyTitle,
  emptyBody,
}: SearchResultsListProps) {
  const { t } = useTranslation();

  return (
    <Card className="flex-1 gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-text">{t('search.results')}</Text>
        <Text className="text-xs text-text-muted">
          {t('common.entries', { count: entries.length })}
        </Text>
      </View>

      {isPending ? (
        <Text className="py-4 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : isError ? (
        <ErrorState onRetry={onRetry} />
      ) : entries.length === 0 ? (
        <EmptyState icon="receipt-text-outline" title={emptyTitle} body={emptyBody} />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(entry) => String(entry.id)}
          renderItem={({ item }) => (
            <EntryRow entry={item} showDate onPress={() => onSelectEntry(item.id)} />
          )}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: Spacing.two }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          initialNumToRender={16}
          maxToRenderPerBatch={24}
          updateCellsBatchingPeriod={30}
          windowSize={11}
          removeClippedSubviews={false}
        />
      )}
    </Card>
  );
}
