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
  /** Defaults to the month copy; the custom range passes its own title. */
  emptyTitle?: string;
  emptyBody?: string;
  /** When present, tapping a category row opens Search filtered to it. */
  onSelectCategory?: (categoryId: number) => void;
}

/** Expense breakdown by parent category, largest first (ordering comes from SQL). */
export function BreakdownList({
  rows,
  totalMinor,
  isPending,
  isError = false,
  onRetry,
  emptyTitle,
  emptyBody,
  onSelectCategory,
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
        <EmptyState
          icon="chart-donut"
          title={emptyTitle ?? t('reports.noData')}
          body={emptyBody ?? t('reports.noDataBody')}
        />
      ) : (
        rows.map((row) => {
          const share = totalMinor > 0 ? Math.round((row.totalMinor / totalMinor) * 100) : 0;
          const categoryId = row.categoryId;

          return (
            <BreakdownRow
              key={categoryId ?? 'uncategorized'}
              row={row}
              share={share}
              onPress={
                categoryId !== null && onSelectCategory
                  ? () => onSelectCategory(categoryId)
                  : undefined
              }
            />
          );
        })
      )}
    </Card>
  );
}
