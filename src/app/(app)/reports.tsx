import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { getMonthPeriod } from '@/domain/periods';
import { BreakdownList } from '@/features/reports/breakdown-list';
import { TotalCard } from '@/features/reports/total-card';
import { useCategoryBreakdown, useMonthTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/** Reports composes the total and breakdown cards for the custom month. */
export default function ReportsScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);

  const month = getMonthPeriod(new Date(), monthStartDay);

  const totals = useMonthTotals(month);
  const breakdown = useCategoryBreakdown(month);

  const totalSpent = totals.data?.expenseMinor ?? 0;
  const rows = breakdown.data ?? [];

  return (
    <Screen title={t('reports.title')} subtitle={f.monthYear(month.start)}>
      <TotalCard
        period={month}
        totalMinor={totalSpent}
        count={totals.data?.count ?? 0}
        isPending={totals.isPending}
      />
      <BreakdownList rows={rows} totalMinor={totalSpent} isPending={breakdown.isPending} />
    </Screen>
  );
}
