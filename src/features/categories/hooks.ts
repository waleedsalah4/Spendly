import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';

import { buildCategoryGroups, type CategoryKind } from '@/domain/categories';
import { queryKeys } from '@/lib/query-keys';
import {
  archiveCategory,
  createCategory,
  readArchivedCategories,
  readArchivedCategory,
  readCategories,
  readCategory,
  restoreCategory,
  updateCategory,
  type CategoryInput,
  type CategoryMutationResult,
} from '@/services/categories';

export type { CategoryGroup, CategoryKind, CategoryNode } from '@/domain/categories';

export { categoryInputSchema, categoryMessageKeyFor } from '@/services/categories';

export type {
  ArchivedCategory,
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

/** One active category for the management edit screen. `null` disables it. */
export function useCategory(id: number | null) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.categories.detail(id ?? 0),
    queryFn: () => readCategory(db, id ?? 0),
    enabled: id !== null,
  });
}

/** Archived categories for the management Archived card. */
export function useArchivedCategories() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.categories.archived,
    queryFn: () => readArchivedCategories(db),
  });
}

/** One archived category for the restore screen. `null` disables it. */
export function useArchivedCategory(id: number | null) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.categories.archivedDetail(id ?? 0),
    queryFn: () => readArchivedCategory(db, id ?? 0),
    enabled: id !== null,
  });
}

function useInvalidateCategories() {
  const queryClient = useQueryClient();

  return useCallback(
    async (result: CategoryMutationResult) => {
      if (!result.ok) return;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.categories.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }),
      ]);
    },
    [queryClient],
  );
}

/**
 * Create one category. A successful write invalidates every category read,
 * active budgets (their cards show category names and colours), and the Settings
 * counts; a rejected write changes no data, so it does not refetch.
 */
export function useCreateCategory() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateCategories();

  return useMutation({
    mutationFn: (input: CategoryInput) => createCategory(db, input),
    onSuccess: invalidateAfterWrite,
  });
}

export interface UpdateCategoryVariables {
  id: number;
  input: CategoryInput;
}

export function useUpdateCategory() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateCategories();

  return useMutation({
    mutationFn: ({ id, input }: UpdateCategoryVariables) => updateCategory(db, id, input),
    onSuccess: invalidateAfterWrite,
  });
}

export function useArchiveCategory() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateCategories();

  return useMutation({
    mutationFn: (id: number) => archiveCategory(db, id),
    onSuccess: invalidateAfterWrite,
  });
}

export function useRestoreCategory() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateCategories();

  return useMutation({
    mutationFn: (id: number) => restoreCategory(db, id),
    onSuccess: invalidateAfterWrite,
  });
}
