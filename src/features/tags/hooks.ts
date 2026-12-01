import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';

import { queryKeys } from '@/lib/query-keys';
import {
  createTag,
  deleteTag,
  listAllTags,
  readTagDetail,
  readTagsWithUsage,
  updateTag,
} from '@/services/tags';

export type {
  Tag,
  TagDetail,
  TagFormInput,
  TagMutationResult,
  TagUsage,
  TagValidationError,
} from '@/services/tags';

export { TAG_ERROR_KEYS, tagFormSchema, tagMessageKeyFor, tagNameSchema } from '@/services/tags';

/**
 * Tag reads and writes (plan §5.10 / phases 6.5a–6.6). The entry form, search
 * filter sheet, and Settings management pages all call these. A successful
 * vocabulary write refreshes every tag list; a rename or delete also changes
 * what search results and entry details show, so those invalidate entries too.
 */

export function useTags() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.tags.list,
    queryFn: () => listAllTags(db),
  });
}

/** Tags with entry counts, for the Settings management list. */
export function useTagsWithUsage() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.tags.usage,
    queryFn: () => readTagsWithUsage(db),
  });
}

/** One tag with its usage count. `null` disables the query. */
export function useTag(id: number | null) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.tags.detail(id ?? 0),
    queryFn: () => readTagDetail(db, id ?? 0),
    enabled: id !== null,
  });
}

interface InvalidateOptions {
  /** A create or delete changes the Settings tag count. */
  countChanged?: boolean;
  /** A rename or delete changes entry detail and search results. */
  entriesChanged?: boolean;
}

function useInvalidateTagVocabulary() {
  const queryClient = useQueryClient();

  return useCallback(
    async ({ countChanged = false, entriesChanged = false }: InvalidateOptions) => {
      const tasks = [queryClient.invalidateQueries({ queryKey: queryKeys.tags.all })];
      if (countChanged) {
        tasks.push(queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }));
      }
      if (entriesChanged) {
        tasks.push(queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }));
      }

      await Promise.all(tasks);
    },
    [queryClient],
  );
}

export function useCreateTag() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateTagVocabulary();

  return useMutation({
    mutationFn: (name: string) => createTag(db, name),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await invalidate({ countChanged: true });
    },
  });
}

export interface UpdateTagVariables {
  id: number;
  name: string;
}

export function useUpdateTag() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateTagVocabulary();

  return useMutation({
    mutationFn: ({ id, name }: UpdateTagVariables) => updateTag(db, id, name),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await invalidate({ entriesChanged: true });
    },
  });
}

export function useDeleteTag() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateTagVocabulary();

  return useMutation({
    mutationFn: (id: number) => deleteTag(db, id),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await invalidate({ countChanged: true, entriesChanged: true });
    },
  });
}
