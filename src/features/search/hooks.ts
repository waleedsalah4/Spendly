import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import type { SearchCriteria } from '@/domain/search';
import { queryKeys } from '@/lib/query-keys';
import { searchTransactions } from '@/services/search';

export type {
  SearchCriteria,
  SearchEntryKind,
  SearchResult,
  SearchResultItem,
  SearchTotals,
} from '@/services/search';

/**
 * Search reads (plan §5.10 / phases 6.1–6.2). Keys are nested under
 * `transactions.all`, so the existing entry-write invalidation refreshes search
 * results too. Debouncing belongs to the 6.2 screen: this hook runs when the
 * caller decides a criteria object is worth a query. `keepPreviousData` keeps
 * the last results on screen while the debounced query runs (decision 25).
 */
export function useSearchTransactions(criteria: SearchCriteria, enabled = true) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.transactions.search(criteria),
    queryFn: () => searchTransactions(db, criteria),
    placeholderData: keepPreviousData,
    enabled,
  });
}
