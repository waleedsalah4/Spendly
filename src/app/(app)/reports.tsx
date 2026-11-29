import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { getMonthPeriod, getWeekPeriod, type DatePeriod } from '@/domain/periods';
import { setRangeEnd, setRangeStart } from '@/domain/range';
import { getYearMonths, getYearPeriod, summarizeYearMonths, sumYearMonths } from '@/domain/year';
import { BreakdownList } from '@/features/reports/breakdown-list';
import { PeriodSwitcher, type PeriodView } from '@/features/reports/period-switcher';
import { RangeSection } from '@/features/reports/range-section';
import { TotalCard } from '@/features/reports/total-card';
import { WeekCard } from '@/features/reports/week-card';
import { YearList } from '@/features/reports/year-list';
import {
  useCategoryBreakdown,
  useDailyTotals,
  usePeriodTotals,
} from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

function openDay(date: string) {
  router.push({ pathname: '/day/[date]', params: { date } });
}

function openEntry(id: number) {
  router.push({ pathname: '/entry', params: { id: String(id) } });
}

/**
 * Reports hosts the period views (plan §5.6–§5.9 / phases 3.3–3.7). The switcher
 * owns which view is mounted, so only the active period's queries run.
 */
export default function ReportsScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const [view, setView] = useState<PeriodView>('month');
  const [range, setRange] = useState<DatePeriod>(() => getMonthPeriod(new Date(), monthStartDay));

  const month = getMonthPeriod(new Date(), monthStartDay);
  const week = getWeekPeriod(new Date(), weekStartDay);
  const year = new Date().getFullYear();
  const yearPeriod = getYearPeriod(year);

  let subtitle: string;
  if (view === 'week') {
    subtitle = `${f.shortDate(week.start)} – ${f.shortDate(week.end)}`;
  } else if (view === 'year') {
    subtitle = f.year(year);
  } else if (view === 'range') {
    subtitle = `${f.shortDateWithYear(range.start)} – ${f.shortDateWithYear(range.end)}`;
  } else {
    subtitle = f.monthYear(month.start);
  }

  return (
    <Screen title={t('reports.title')} subtitle={subtitle}>
      <PeriodSwitcher value={view} onChange={setView} />
      {view === 'week' ? (
        <WeekSection week={week} />
      ) : view === 'year' ? (
        <YearSection year={year} period={yearPeriod} />
      ) : view === 'range' ? (
        <RangeSection
          range={range}
          onChangeStart={(start) => setRange((current) => setRangeStart(current, start))}
          onChangeEnd={(end) => setRange((current) => setRangeEnd(current, end))}
          onSelectEntry={openEntry}
        />
      ) : (
        <MonthSection month={month} />
      )}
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

function YearSection({ year, period }: { year: number; period: DatePeriod }) {
  const { t } = useTranslation();
  const daily = useDailyTotals(period);
  const months = summarizeYearMonths(getYearMonths(year), daily.data ?? []);
  const totals = sumYearMonths(months);

  return (
    <>
      <TotalCard
        title={t('reports.thisYear')}
        period={period}
        expenseMinor={totals.expenseMinor}
        incomeMinor={totals.incomeMinor}
        count={totals.count}
        isPending={daily.isPending}
        isError={daily.isError}
        onRetry={() => void daily.refetch()}
      />
      {daily.isPending || daily.isError ? null : <YearList months={months} />}
    </>
  );
}

function MonthSection({ month }: { month: DatePeriod }) {
  const totals = usePeriodTotals(month);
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
