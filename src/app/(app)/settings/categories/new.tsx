import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { useCategoryGroups } from '@/features/categories/hooks';
import { CategoryForm } from '@/features/categories/components/category-form';
import { SettingsPage } from '@/features/settings/settings-page';

/** Create a category from the management area; the kind is selectable here. */
export default function NewCategoryScreen() {
  const { t } = useTranslation();
  const expense = useCategoryGroups('expense');
  const income = useCategoryGroups('income');

  const isPending = expense.isPending || income.isPending;
  const isError = expense.isError || income.isError;
  const parents = [...(expense.data ?? []), ...(income.data ?? [])].map((group) => group.parent);

  const retry = () => {
    void expense.refetch();
    void income.refetch();
  };

  return (
    <>
      <Stack.Screen options={{ title: t('categories.newTitle') }} />
      <SettingsPage>
        {isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : isError ? (
          <ErrorState onRetry={retry} />
        ) : (
          <CategoryForm
            mode="create"
            kind="expense"
            allowKindChange
            parents={parents}
            onSaved={() => router.back()}
            onCancel={() => router.back()}
          />
        )}
      </SettingsPage>
    </>
  );
}
