import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Screen } from '@/components/ui/screen';
import { SearchField } from '@/features/search/components/search-field';
import { SearchSummaryCard } from '@/features/search/components/search-summary-card';
import { useSearchTransactions } from '@/features/search/hooks';
import { EntriesCard } from '@/features/today/entries-card';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

/** Decision 25: debounce the value that reaches SQLite, not the input. */
const SEARCH_DEBOUNCE_MS = 250;

/**
 * Search screen (plan §5.10 / phase 6.2): a query field, the total over the
 * matches, and the matching entries. Filters are 6.3 and tags are 6.5, so this
 * phase searches text only. The screen never queries an empty field: opening it
 * must not scan all history (decision 58).
 */
export default function SearchScreen() {
  const { t } = useTranslation();
  const [text, setText] = useState('');

  const query = text.trim();
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const results = useSearchTransactions({ text: debouncedQuery }, debouncedQuery.length > 0);

  const items = results.data?.items ?? [];
  const totals = results.data?.totals ?? { expenseMinor: 0, incomeMinor: 0, count: 0 };

  return (
    <>
      <Stack.Screen options={{ title: t('search.title') }} />
      <Screen title={t('search.heading')}>
        <SearchField
          value={text}
          onChangeText={setText}
          label={t('search.fieldLabel')}
          placeholder={t('search.placeholder')}
          clearLabel={t('search.clear')}
        />

        {query.length === 0 ? (
          <EmptyState icon="magnify" title={t('search.idleTitle')} body={t('search.idleBody')} />
        ) : results.isError ? (
          <ErrorState onRetry={() => void results.refetch()} />
        ) : (
          <>
            <SearchSummaryCard
              expenseMinor={totals.expenseMinor}
              incomeMinor={totals.incomeMinor}
              count={totals.count}
              isPending={results.isPending}
              isFetching={results.isFetching}
            />

            <EntriesCard
              entries={items}
              isPending={results.isPending}
              onSelectEntry={(id) =>
                router.push({ pathname: '/entry', params: { id: String(id) } })
              }
              title={t('search.results')}
              emptyTitle={t('search.emptyTitle')}
              emptyBody={t('search.emptyBody')}
              showDate
            />
          </>
        )}
      </Screen>
    </>
  );
}
