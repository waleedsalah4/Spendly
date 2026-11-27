import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { getMonthPeriod, getWeekPeriod, type DatePeriod } from '@/domain/periods';
import { BreakdownList } from '@/features/reports/breakdown-list';
import { PeriodSwitcher, type PeriodView } from '@/features/reports/period-switcher';
import { TotalCard } from '@/features/reports/total-card';
import { WeekCard } from '@/features/reports/week-card';
import {
  useCategoryBreakdown,
  useDailyTotals,
  useMonthTotals,
} from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

function openDay(date: string) {
  router.push({ pathname: '/day/[date]', params: { date } });
}

/**
 * Reports hosts the period views (plan §5.6–§5.7 / phases 3.3–3.4). The switcher
 * owns which view is mounted, so only the active period's queries run.
 */
export default function ReportsScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const [view, setView] = useState<PeriodView>('month');

  const month = getMonthPeriod(new Date(), monthStartDay);
  const week = getWeekPeriod(new Date(), weekStartDay);

  const subtitle =
    view === 'week'
      ? `${f.shortDate(week.start)} – ${f.shortDate(week.end)}`
      : f.monthYear(month.start);

  return (
    <Screen title={t('reports.title')} subtitle={subtitle}>
      <PeriodSwitcher value={view} onChange={setView} />
      {view === 'week' ? <WeekSection week={week} /> : <MonthSection month={month} />}
    </Screen>
  );
}

function WeekSection({ week }: { week: DatePeriod }) {
  const daily = useDailyTotals(week);

  return (
    <WeekCard
      period={week}
      totals={daily.data ?? []}
      isPending={daily.isPending}
      isError={daily.isError}
      onRetry={() => void daily.refetch()}
      onSelectDay={openDay}
    />
  );
}

function MonthSection({ month }: { month: DatePeriod }) {
  const totals = useMonthTotals(month);
  const breakdown = useCategoryBreakdown(month);
  const totalSpent = totals.data?.expenseMinor ?? 0;

  return (
    <>
      <TotalCard
        period={month}
        expenseMinor={totalSpent}
        incomeMinor={totals.data?.incomeMinor ?? 0}
        count={totals.data?.count ?? 0}
        isPending={totals.isPending}
        isError={totals.isError}
        onRetry={() => void totals.refetch()}
      />
      <BreakdownList
        rows={breakdown.data ?? []}
        totalMinor={totalSpent}
        isPending={breakdown.isPending}
        isError={breakdown.isError}
        onRetry={() => void breakdown.refetch()}
      />
    </>
  );
}
