import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { useArchivedCategory, useRestoreCategory } from '@/features/categories/hooks';
import { SettingsPage } from '@/features/settings/settings-page';

function parseCategoryId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Read-only archived category with a restore action. */
export default function ArchivedCategoryScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = parseCategoryId(params.id);
  const category = useArchivedCategory(id);
  const restore = useRestoreCategory();
  const [error, setError] = useState<string | null>(null);

  const data = category.data;
  const kind = data?.kind === 'expense' ? t('entry.kindExpense') : t('entry.kindIncome');

  const runRestore = async () => {
    if (!data) return;
    setError(null);

    const result = await restore.mutateAsync(data.id);
    if (!result.ok) {
      setError(result.errors[0]?.messageKey ?? 'categories.errors.unexpected');
      return;
    }
    router.back();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('categories.archivedTitle') }} />
      <SettingsPage>
        {id === null ? (
          <EmptyState
            icon="shape-outline"
            title={t('categories.notFoundTitle')}
            body={t('categories.notFoundBody')}
          />
        ) : category.isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : category.isError ? (
          <ErrorState onRetry={() => void category.refetch()} />
        ) : !data ? (
          <EmptyState
            icon="shape-outline"
            title={t('categories.notFoundTitle')}
            body={t('categories.notFoundBody')}
          />
        ) : (
          <>
            <Card className="gap-3">
              <View className="flex-row items-center gap-3">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: data.color }} />
                <Text className="flex-1 text-lg font-semibold text-text">{data.name}</Text>
              </View>

              <View className="flex-row items-center justify-start gap-3">
                <Text className="text-sm text-text-muted">{t('categories.kind')}:</Text>
                <Text className="text-sm text-text">{kind}</Text>
              </View>
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-sm text-text-muted">{t('categories.parent')}:</Text>
                <Text className="flex-1 text-end text-sm text-text" numberOfLines={1}>
                  {data.parentName ?? t('categories.noParent')}
                </Text>
              </View>

              <Text className="text-sm text-text-muted">{t('categories.archivedHint')}</Text>
            </Card>

            <Button
              label={t('categories.restore')}
              icon="restore"
              onPress={runRestore}
              disabled={restore.isPending}
            />
            {error ? <Text className="text-center text-sm text-danger">{t(error)}</Text> : null}
            {data.parentId !== null ? (
              <Text className="text-center text-xs text-text-muted">
                {t('categories.restoreHint')}
              </Text>
            ) : null}
          </>
        )}
      </SettingsPage>
    </>
  );
}
