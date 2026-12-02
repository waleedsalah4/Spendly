import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import type { ActiveBudget } from '@/features/budgets/hooks';

import { BudgetCard } from './budget-card';

interface BudgetListProps {
  budgets: ActiveBudget[];
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Opens the create form; present once the 5.3 form exists. */
  onCreate?: () => void;
  /** Opens the edit form for the overall budget only (category editing is 5.4). */
  onEditOverall?: (id: number) => void;
}

/**
 * The current period's active budgets (plan §5.11 / phases 5.2–5.3).
 * Presentational: the screen owns the query. Loading, failure, and the no-budget
 * state each get an explicit card so an empty list is never mistaken for zero
 * spending. The overall card opens the edit form; category editing is 5.4.
 */
export function BudgetList({
  budgets,
  isPending,
  isError = false,
  onRetry,
  onCreate,
  onEditOverall,
}: BudgetListProps) {
  const { t } = useTranslation();

  if (isPending) {
    return (
      <View className="gap-3">
        <Text className="text-base font-semibold text-text">{t('budget.yourBudgets')}</Text>
        <Card>
          <Text className="py-4 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        </Card>
      </View>
    );
  }

  if (isError) {
    return (
      <View className="gap-3">
        <Text className="text-base font-semibold text-text">{t('budget.yourBudgets')}</Text>
        <Card>
          <ErrorState onRetry={onRetry} />
        </Card>
      </View>
    );
  }

  if (budgets.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="wallet-outline"
          title={t('budget.emptyTitle')}
          body={t('budget.emptyBody')}
          action={
            onCreate ? (
              <Button label={t('budget.create')} icon="plus" onPress={onCreate} />
            ) : undefined
          }
        />
      </Card>
    );
  }

  return (
    <View className="gap-3">
      <Text className="text-base font-semibold text-text">{t('budget.yourBudgets')}</Text>
      {budgets.map((budget) => (
        <BudgetCard
          key={budget.id}
          budget={budget}
          onPress={
            budget.scope === 'overall' && onEditOverall ? () => onEditOverall(budget.id) : undefined
          }
        />
      ))}
    </View>
  );
}
