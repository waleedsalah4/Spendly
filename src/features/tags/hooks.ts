import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { queryKeys } from '@/lib/query-keys';
import { createTag, listAllTags } from '@/services/tags';

export type { Tag, TagMutationResult, TagValidationError } from '@/services/tags';

export { TAG_ERROR_KEYS, tagNameSchema } from '@/services/tags';

/**
 * Tag reads and writes (plan §5.10 / phase 6.5a). The entry form's picker calls
 * these; a successful create refreshes the tag list so the new tag appears in
 * every picker. Entry writes link tags through the transaction service, so this
 * hook only owns the tag vocabulary itself.
 */

export function useTags() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.tags.list,
    queryFn: () => listAllTags(db),
  });
}

export function useCreateTag() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => createTag(db, name),
    onSuccess: async (result) => {
      if (!result.ok) return;

      await queryClient.invalidateQueries({ queryKey: queryKeys.tags.all });
    },
  });
}
