import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Row, StatTile } from '@/components/ui/stat-tile';
import { getMonthPeriod } from '@/domain/periods';
import { BudgetList } from '@/features/budgets/components/budget-list';
import { useActiveBudgets } from '@/features/budgets/hooks';
import { usePeriodTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Budget tab (plan §5.11 / phases 5.1–5.3). Shows the current custom month's
 * spending context and the active budget list, with the overall-budget form as a
 * modal. Category-budget editing arrives in 5.4 and month widgets in 5.5.
 */
function openBudgetForm(id?: number) {
  router.push(
    id === undefined
      ? { pathname: '/budget-form' }
      : { pathname: '/budget-form', params: { id: String(id) } },
  );
}

export default function BudgetScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);

  const month = getMonthPeriod(new Date(), monthStartDay);
  const sameYear = month.start.slice(0, 4) === month.end.slice(0, 4);
  const monthRange = sameYear
    ? `${f.shortDate(month.start)} – ${f.shortDate(month.end)}`
    : `${f.shortDateWithYear(month.start)} – ${f.shortDateWithYear(month.end)}`;

  const totals = usePeriodTotals(month);
  const budgets = useActiveBudgets();

  return (
    <Screen
      title={t('budget.title')}
      subtitle={`${t('budget.thisMonth')} · ${monthRange}`}
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('budget.add')}
          hitSlop={8}
          onPress={() => openBudgetForm()}
          className="h-11 w-11 items-center justify-center rounded-2xl bg-surface-raised"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Icon name="plus" size={22} />
        </Pressable>
      }
    >
      <Card className="gap-2">
        {totals.isError ? (
          <ErrorState compact onRetry={() => void totals.refetch()} />
        ) : (
          <Row>
            <StatTile
              label={t('budget.spent')}
              value={totals.isPending ? '—' : f.money(totals.data?.expenseMinor ?? 0)}
              tone="danger"
            />
            <StatTile
              label={t('home.monthIncome')}
              value={totals.isPending ? '—' : f.money(totals.data?.incomeMinor ?? 0)}
              tone="success"
            />
          </Row>
        )}
      </Card>

      <BudgetList
        budgets={budgets.data ?? []}
        isPending={budgets.isPending}
        isError={budgets.isError}
        onRetry={() => void budgets.refetch()}
        onCreate={() => openBudgetForm()}
        onEditOverall={openBudgetForm}
      />
    </Screen>
  );
}
