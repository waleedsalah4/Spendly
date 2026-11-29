import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import type { DatePeriod } from '@/domain/periods';
import { EntriesCard } from '@/features/today/entries-card';
import {
  useCategoryBreakdown,
  usePeriodEntries,
  usePeriodTotals,
} from '@/features/transactions/hooks';

import { BreakdownList } from './breakdown-list';
import { TotalCard } from './total-card';

interface RangeSectionProps {
  range: DatePeriod;
  onChangeStart: (isoDate: string) => void;
  onChangeEnd: (isoDate: string) => void;
  onSelectEntry: (id: number) => void;
}

/**
 * Custom range view (plan §5.9 / phase 3.7): two date fields, the period summary,
 * the category breakdown, and the entries inside the inclusive range. Editing a
 * bound keeps the range ordered, so both ends are always usable.
 */
export function RangeSection({
  range,
  onChangeStart,
  onChangeEnd,
  onSelectEntry,
}: RangeSectionProps) {
  const { t } = useTranslation();

  const totals = usePeriodTotals(range);
  const breakdown = useCategoryBreakdown(range);
  const entries = usePeriodEntries(range);
  const totalSpent = totals.data?.expenseMinor ?? 0;

  return (
    <>
      <Card className="gap-3">
        <Text className="text-base font-semibold text-text">{t('reports.dateRange')}</Text>
        <DateField label={t('reports.rangeFrom')} value={range.start} onChange={onChangeStart} />
        <DateField label={t('reports.rangeTo')} value={range.end} onChange={onChangeEnd} />
      </Card>

      <TotalCard
        title={t('reports.customRange')}
        period={range}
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
        emptyTitle={t('reports.rangeNoExpenses')}
        emptyBody={t('reports.rangeNoExpensesBody')}
      />

      <EntriesCard
        entries={entries.data ?? []}
        isPending={entries.isPending}
        isError={entries.isError}
        onRetry={() => void entries.refetch()}
        onSelectEntry={onSelectEntry}
        title={t('reports.rangeEntries')}
        emptyTitle={t('reports.rangeEmptyTitle')}
        emptyBody={t('reports.rangeEmptyBody')}
        showDate
      />
    </>
  );
}
