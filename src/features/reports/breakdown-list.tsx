import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import type { CategoryBreakdownItem } from '@/features/transactions/hooks';

import { BreakdownRow } from './breakdown-row';

interface BreakdownListProps {
  rows: CategoryBreakdownItem[];
  /** Period total used to compute each row's share. */
  totalMinor: number;
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

/** Expense breakdown by parent category, largest first (ordering comes from SQL). */
export function BreakdownList({
  rows,
  totalMinor,
  isPending,
  isError = false,
  onRetry,
}: BreakdownListProps) {
  const { t } = useTranslation();

  return (
    <Card className="gap-4">
      <Text className="text-base font-semibold text-text">{t('reports.byCategory')}</Text>

      {isPending ? (
        <Text className="py-4 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : isError ? (
        <ErrorState onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <EmptyState icon="chart-donut" title={t('reports.noData')} body={t('reports.noDataBody')} />
      ) : (
        rows.map((row) => {
          const share = totalMinor > 0 ? Math.round((row.totalMinor / totalMinor) * 100) : 0;
          return <BreakdownRow key={row.categoryId ?? 'uncategorized'} row={row} share={share} />;
        })
      )}
    </Card>
  );
}
