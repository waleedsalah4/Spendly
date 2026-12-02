import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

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
}

/**
 * The current period's active budgets (plan §5.11 / phase 5.2). Presentational:
 * the screen owns the query. Loading, failure, and the no-budget state each get
 * an explicit card so an empty list is never mistaken for zero spending.
 */
export function BudgetList({ budgets, isPending, isError = false, onRetry }: BudgetListProps) {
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
        />
      </Card>
    );
  }

  return (
    <View className="gap-3">
      <Text className="text-base font-semibold text-text">{t('budget.yourBudgets')}</Text>
      {budgets.map((budget) => (
        <BudgetCard key={budget.id} budget={budget} />
      ))}
    </View>
  );
}
