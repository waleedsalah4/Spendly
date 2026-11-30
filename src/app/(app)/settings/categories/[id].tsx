import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { useArchiveCategory, useCategory, useCategoryGroups } from '@/features/categories/hooks';
import { CategoryForm } from '@/features/categories/components/category-form';
import { SettingsPage } from '@/features/settings/settings-page';

function parseCategoryId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Edit, view, and delete one category. */
export default function EditCategoryScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = parseCategoryId(params.id);
  const category = useCategory(id);
  const expense = useCategoryGroups('expense');
  const income = useCategoryGroups('income');
  const archive = useArchiveCategory();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isPending = category.isPending || expense.isPending || income.isPending;
  const isError = category.isError || expense.isError || income.isError;
  const data = category.data;
  const groups = data?.kind === 'expense' ? (expense.data ?? []) : (income.data ?? []);
  const hasChildren = data
    ? groups.some((group) => group.parent.id === data.id && group.children.length > 0)
    : false;
  const parents = [...(expense.data ?? []), ...(income.data ?? [])].map((group) => group.parent);

  const retry = () => {
    void category.refetch();
    void expense.refetch();
    void income.refetch();
  };

  const runDelete = async () => {
    if (!data) return;
    setDeleteError(null);

    const result = await archive.mutateAsync(data.id);
    if (!result.ok) {
      setDeleteError(result.errors[0]?.messageKey ?? 'categories.errors.unexpected');
      return;
    }
    router.back();
  };

  const confirmDelete = () => {
    Alert.alert(
      t('categories.deleteTitle'),
      t(hasChildren ? 'categories.deleteBodyWithChildren' : 'categories.deleteBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('categories.delete'),
          style: 'destructive',
          onPress: () => {
            void runDelete();
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t('categories.editTitle') }} />
      <SettingsPage>
        {id === null ? (
          <EmptyState
            icon="shape-outline"
            title={t('categories.notFoundTitle')}
            body={t('categories.notFoundBody')}
          />
        ) : isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : isError ? (
          <ErrorState onRetry={retry} />
        ) : !data ? (
          <EmptyState
            icon="shape-outline"
            title={t('categories.notFoundTitle')}
            body={t('categories.notFoundBody')}
          />
        ) : (
          <>
            <CategoryForm
              mode="edit"
              kind={data.kind}
              initial={data}
              parents={parents}
              hasChildren={hasChildren}
              onSaved={() => router.back()}
              onCancel={() => router.back()}
            />
            <Button
              label={t('categories.delete')}
              icon="trash-can-outline"
              variant="danger"
              disabled={archive.isPending}
              onPress={confirmDelete}
            />
            {deleteError ? (
              <Text className="text-center text-sm text-danger">{t(deleteError)}</Text>
            ) : null}
          </>
        )}
      </SettingsPage>
    </>
  );
}
