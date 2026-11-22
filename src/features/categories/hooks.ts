import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { buildCategoryGroups, type CategoryKind } from '@/domain/categories';
import { queryKeys } from '@/lib/query-keys';
import { readCategories } from '@/services/categories';

export type { CategoryGroup, CategoryKind, CategoryNode } from '@/domain/categories';

/**
 * Category reads (plan §4.3). The entry form calls these hooks and passes the
 * resulting groups to the read-only picker; the picker itself never touches
 * SQLite or React Query.
 */

export function useCategories(kind: CategoryKind) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.categories.list(kind),
    queryFn: () => readCategories(db, kind),
  });
}

/** Same read as `useCategories`, shaped as parent → children groups. */
export function useCategoryGroups(kind: CategoryKind) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.categories.list(kind),
    queryFn: () => readCategories(db, kind),
    select: buildCategoryGroups,
  });
}
