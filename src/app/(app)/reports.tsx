import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { getMonthPeriod, getWeekPeriod } from '@/domain/periods';
import { BreakdownList } from '@/features/reports/breakdown-list';
import { TotalCard } from '@/features/reports/total-card';
import { WeekCard } from '@/features/reports/week-card';
import {
  useCategoryBreakdown,
  useDailyTotals,
  useMonthTotals,
} from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/** Reports composes the week section and the custom month's total and breakdown. */
export default function ReportsScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);

  const month = getMonthPeriod(new Date(), monthStartDay);
  const week = getWeekPeriod(new Date(), weekStartDay);

  const totals = useMonthTotals(month);
  const breakdown = useCategoryBreakdown(month);
  const daily = useDailyTotals(week);

  const totalSpent = totals.data?.expenseMinor ?? 0;
  const rows = breakdown.data ?? [];

  const openDay = (date: string) => {
    router.push({ pathname: '/day/[date]', params: { date } });
  };

  return (
    <Screen title={t('reports.title')} subtitle={f.monthYear(month.start)}>
      <WeekCard
        period={week}
        totals={daily.data ?? []}
        isPending={daily.isPending}
        isError={daily.isError}
        onRetry={() => void daily.refetch()}
        onSelectDay={openDay}
      />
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
