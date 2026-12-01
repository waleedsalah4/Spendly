import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';

import { queryKeys } from '@/lib/query-keys';
import { countActiveCategories } from '@/services/categories';
import { updateSetting, type AppSettings, type SettingsKey } from '@/services/settings';
import { countAllTags } from '@/services/tags';
import { countAllTransactions } from '@/services/transactions';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Settings data hooks (plan §4.3). The route and its section components never
 * receive `db`: reads come from `useSettingsCounts` and validated writes from
 * `useUpdateSetting`.
 */

export function useSettingsCounts() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.settings.counts,
    queryFn: async () => ({
      categories: await countActiveCategories(db),
      entries: await countAllTransactions(db),
      tags: await countAllTags(db),
    }),
  });
}

/**
 * Validate and persist one setting through the service, then mirror the
 * accepted value into the store. Returns false when validation rejected it.
 */
export function useUpdateSetting() {
  const db = useSQLiteContext();
  const applySetting = useSettingsStore((state) => state.applySetting);

  return useCallback(
    async <K extends SettingsKey>(key: K, value: AppSettings[K]): Promise<boolean> => {
      const result = await updateSetting(db, key, value);
      if (!result.ok) return false;

      applySetting(key, result.value as AppSettings[K]);
      return true;
    },
    [applySetting, db],
  );
}
