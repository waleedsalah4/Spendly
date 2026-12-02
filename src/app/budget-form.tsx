import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { BudgetForm } from '@/features/budgets/components/budget-form';
import { useBudget } from '@/features/budgets/hooks';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

function parseBudgetId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;

  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Modal shell for the overall-budget form (phase 5.3). A missing id opens the
 * create form; an id opens the existing overall budget, and a category budget or
 * unknown id is reported as not found because category editing is phase 5.4.
 */
export default function BudgetFormScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const editing = rawId !== undefined && rawId !== '';
  const id = editing ? parseBudgetId(rawId) : null;
  const budget = useBudget(id);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/budget');
  };

  const title = editing ? t('budget.editTitle') : t('budget.newTitle');
  const canEdit = editing && budget.data?.scope === 'overall';

  let centered: ReactNode = null;
  if (editing && id === null) {
    centered = (
      <EmptyState
        icon="wallet-outline"
        title={t('budget.notFoundTitle')}
        body={t('budget.notFoundBody')}
        action={<Button label={t('common.close')} variant="secondary" onPress={close} />}
      />
    );
  } else if (editing && budget.isPending) {
    centered = <Text className="text-center text-sm text-text-muted">{t('common.loading')}</Text>;
  } else if (editing && budget.isError) {
    centered = <ErrorState onRetry={() => void budget.refetch()} />;
  } else if (editing && !canEdit) {
    centered = (
      <EmptyState
        icon="wallet-outline"
        title={t('budget.notFoundTitle')}
        body={t('budget.notFoundBody')}
        action={<Button label={t('common.close')} variant="secondary" onPress={close} />}
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      {!editing || canEdit ? (
        <BudgetForm
          mode={editing ? 'edit' : 'create'}
          initial={budget.data ?? undefined}
          onSaved={close}
          onCancel={close}
        />
      ) : (
        <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
          <View className="flex-1 justify-center px-6">{centered}</View>
        </SafeAreaView>
      )}
    </>
  );
}
