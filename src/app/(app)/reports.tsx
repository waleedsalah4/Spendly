import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/ui/screen';
import { addDaysIso, parseIsoDate, todayIso } from '@/domain/dates';
import { getMonthBudgetReference } from '@/domain/budgets';
import { getMonthPeriod, getPeriodDays, getWeekPeriod, type DatePeriod } from '@/domain/periods';
import { setRangeEnd, setRangeStart } from '@/domain/range';
import { getYearMonths, getYearPeriod, summarizeYearMonths, sumYearMonths } from '@/domain/year';
import { BudgetMonthCard } from '@/features/budgets/components/budget-month-card';
import { useActiveBudgets } from '@/features/budgets/hooks';
import { BreakdownList } from '@/features/reports/breakdown-list';
import { CategoryPieCard } from '@/features/reports/category-pie-card';
import { DailyBarChartCard } from '@/features/reports/daily-bar-chart-card';
import { PeriodSwitcher, type PeriodView } from '@/features/reports/period-switcher';
import { RangeSection } from '@/features/reports/range-section';
import { findSelectedParent } from '@/features/reports/selected-parent';
import { TotalCard } from '@/features/reports/total-card';
import { WeekCard } from '@/features/reports/week-card';
import { YearList } from '@/features/reports/year-list';
import {
  useCategoryBreakdown,
  useDailyTotals,
  usePeriodTotals,
  useSubcategoryBreakdown,
} from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

function openDay(date: string) {
  router.push({ pathname: '/day/[date]', params: { date } });
}

function openEntry(id: number) {
  router.push({ pathname: '/entry', params: { id: String(id) } });
}

/** Open Search pre-filtered to a period and, optionally, one category (6.4). */
function openFilteredSearch(period: DatePeriod, categoryId?: number) {
  const params: Record<string, string> = { start: period.start, end: period.end };
  if (categoryId !== undefined) params.categoryId = String(categoryId);

  router.push({ pathname: '/search', params });
}

/**
 * Reports hosts the period views (plan §5.6–§5.9 / phases 3.3–3.8a). The switcher
 * owns which view is mounted, so only the active period's queries run. Week and
 * month keep an anchor date instead of a fixed period, so changing
 * `weekStartDay` or `monthStartDay` re-aligns the browsed period.
 */
export default function ReportsScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const [view, setView] = useState<PeriodView>('month');
  const [range, setRange] = useState<DatePeriod>(() => getMonthPeriod(new Date(), monthStartDay));
  const [weekAnchor, setWeekAnchor] = useState(() => todayIso());
  const [monthAnchor, setMonthAnchor] = useState(() => todayIso());

  const month = getMonthPeriod(parseIsoDate(monthAnchor), monthStartDay);
  const week = getWeekPeriod(parseIsoDate(weekAnchor), weekStartDay);
  const year = new Date().getFullYear();
  const yearPeriod = getYearPeriod(year);

  let subtitle: string | undefined;
  if (view === 'week') {
    // The card label carries the range; the subtitle keeps the browsed year visible.
    subtitle = f.year(Number(week.start.slice(0, 4)));
  } else if (view === 'year') {
    subtitle = f.year(year);
  } else if (view === 'range') {
    subtitle = `${f.shortDateWithYear(range.start)} – ${f.shortDateWithYear(range.end)}`;
  }

  return (
    <Screen title={t('reports.title')} subtitle={subtitle}>
      <PeriodSwitcher value={view} onChange={setView} />
      {view === 'week' ? (
        <WeekSection
          week={week}
          onPrevious={() => setWeekAnchor(addDaysIso(week.start, -1))}
          onNext={() => setWeekAnchor(addDaysIso(week.end, 1))}
        />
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
        <MonthSection
          key={month.start}
          month={month}
          onPrevious={() => setMonthAnchor(addDaysIso(month.start, -1))}
          onNext={() => setMonthAnchor(addDaysIso(month.end, 1))}
        />
      )}
    </Screen>
  );
}

function WeekSection({
  week,
  onPrevious,
  onNext,
}: {
  week: DatePeriod;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const daily = useDailyTotals(week);

  return (
    <WeekCard
      period={week}
      totals={daily.data ?? []}
      isPending={daily.isPending}
      isError={daily.isError}
      onRetry={() => void daily.refetch()}
      onSelectDay={openDay}
      onPrevious={onPrevious}
      onNext={onNext}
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

function MonthSection({
  month,
  onPrevious,
  onNext,
}: {
  month: DatePeriod;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const f = useFormatters();
  const totals = usePeriodTotals(month);
  const breakdown = useCategoryBreakdown(month);
  const daily = useDailyTotals(month);
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null);

  const parentRows = breakdown.data ?? [];
  const selectedParent = findSelectedParent(parentRows, selectedParentId);
  const drilldown = useSubcategoryBreakdown(month, selectedParent?.categoryId ?? null);
  const childRows = drilldown.data ?? [];
  const hasSubcategoryRows =
    selectedParent !== null &&
    childRows.some((row) => row.categoryId !== selectedParent.categoryId);
  const chartRows = selectedParent ? (hasSubcategoryRows ? childRows : []) : parentRows;
  const parentTotal = parentRows.reduce((sum, row) => sum + row.totalMinor, 0);
  const chartTotal = selectedParent ? selectedParent.totalMinor : parentTotal;
  const showChart = selectedParent !== null || parentRows.length > 0;
  const monthDays = getPeriodDays(month);
  const hasDailyExpenses = (daily.data ?? []).some((row) => row.expenseMinor > 0);
  const showDaily = daily.isPending || daily.isError || hasDailyExpenses;

  const today = todayIso();
  const { referenceDate, isFuture } = getMonthBudgetReference(month, today);
  const budgets = useActiveBudgets(referenceDate, { enabled: !isFuture });

  return (
    <>
      <TotalCard
        title={f.monthYear(month.start)}
        navigation={{
          previousLabel: t('reports.previousMonth'),
          nextLabel: t('reports.nextMonth'),
          onPrevious,
          onNext,
        }}
        period={month}
        expenseMinor={totals.data?.expenseMinor ?? 0}
        incomeMinor={totals.data?.incomeMinor ?? 0}
        count={totals.data?.count ?? 0}
        isPending={totals.isPending}
        isError={totals.isError}
        onRetry={() => void totals.refetch()}
        actionLabel={t('reports.filterFromHere')}
        onPressAction={() => openFilteredSearch(month)}
      />
      {isFuture ? null : (
        <BudgetMonthCard
          budgets={budgets.data ?? []}
          isPending={budgets.isPending}
          isError={budgets.isError}
          onRetry={() => void budgets.refetch()}
        />
      )}
      {showDaily ? (
        <DailyBarChartCard
          period={month}
          days={monthDays}
          totals={daily.data ?? []}
          isPending={daily.isPending}
          isError={daily.isError}
          onRetry={() => void daily.refetch()}
        />
      ) : null}
      {showChart ? (
        <CategoryPieCard
          rows={chartRows}
          totalMinor={chartTotal}
          parentName={selectedParent ? (selectedParent.name ?? t('common.uncategorized')) : null}
          parentCategoryId={selectedParent?.categoryId ?? null}
          isPending={selectedParent ? drilldown.isPending : breakdown.isPending}
          isError={selectedParent ? drilldown.isError : breakdown.isError}
          onRetry={selectedParent ? () => void drilldown.refetch() : () => void breakdown.refetch()}
          onSelectParent={
            selectedParent
              ? undefined
              : (row) => {
                  if (row.categoryId !== null) setSelectedParentId(row.categoryId);
                }
          }
          onSelectCategory={(row) => {
            if (row.categoryId !== null) openFilteredSearch(month, row.categoryId);
          }}
          onBack={selectedParent ? () => setSelectedParentId(null) : undefined}
        />
      ) : null}
      {selectedParent ? null : (
        <BreakdownList
          rows={parentRows}
          totalMinor={parentTotal}
          isPending={breakdown.isPending}
          isError={breakdown.isError}
          onRetry={() => void breakdown.refetch()}
          onSelectCategory={(categoryId) => openFilteredSearch(month, categoryId)}
        />
      )}
    </>
  );
}
