import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { buildCategoryGroups, type CategoryKind } from '@/domain/categories';
import { queryKeys } from '@/lib/query-keys';
import { createCategory, readCategories, type CategoryInput } from '@/services/categories';

export type { CategoryGroup, CategoryKind, CategoryNode } from '@/domain/categories';

export { categoryInputSchema, categoryMessageKeyFor } from '@/services/categories';

export type {
  CategoryInput,
  CategoryMutationResult,
  CategoryValidationError,
} from '@/services/categories';

/**
 * Category reads and writes (plan §4.3). The entry form calls these hooks and
 * passes the resulting groups to the picker; the picker never touches SQLite or
 * React Query directly.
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

/**
 * Create one category. A successful write invalidates every category read and
 * the Settings counts; a rejected write changes no data, so it does not refetch.
 */
export function useCreateCategory() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CategoryInput) => createCategory(db, input),
    onSuccess: async (result) => {
      if (!result.ok) return;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.categories.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }),
      ]);
    },
  });
}
