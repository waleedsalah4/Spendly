import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { getDonutSegments, getShareSegments } from '@/domain/charts';
import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { useDirection } from '@/hooks/use-direction';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { CategoryDonut } from './category-donut';
import { CategoryColourStrip } from './category-colour-strip';
import { CategoryLegendRow } from './category-legend-row';
import { getCategoryRowAction, type CategoryRowAction } from './category-row-action';

interface CategoryPieCardProps {
  /** The rows to chart: top-level parents, or the selected parent's children. */
  rows: readonly CategoryBreakdownItem[];
  /** Total for the current group, shown in the header and the donut centre. */
  totalMinor: number;
  /** Parent name when drilled down; null for the all-categories view. */
  parentName: string | null;
  /** The selected parent id in the drilled-down view. */
  parentCategoryId?: number | null;
  isPending?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Top-level only: opens a parent that has children. */
  onSelectParent?: (row: CategoryBreakdownItem) => void;
  /** Leaf or subcategory rows: opens the pre-filtered entries view. */
  onSelectCategory?: (row: CategoryBreakdownItem) => void;
  /** Present in the drilled-down view. */
  onBack?: () => void;
}

/**
 * Category donut, legend, and subcategory drill-down for the month report
 * (plan §5.7 / phase 4.2b.2). Geometry comes from 4.2a and the scoped rows from
 * 4.2b.1; this component is presentational and does not fetch. Slice order is
 * data order and stays geometric; the legend and its chevrons follow
 * `useDirection()`.
 */
export function CategoryPieCard({
  rows,
  totalMinor,
  parentName,
  parentCategoryId = null,
  isPending = false,
  isError = false,
  onRetry,
  onSelectParent,
  onSelectCategory,
  onBack,
}: CategoryPieCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const direction = useDirection();
  const colors = useThemeColors();

  const heading = parentName ?? t('reports.categoryChart');
  const isDrilldown = parentName !== null;
  const rowAction = (row: CategoryBreakdownItem): CategoryRowAction | null =>
    getCategoryRowAction(row, {
      isDrilldown,
      parentCategoryId,
      canDrill: onSelectParent !== undefined,
      canOpenEntries: onSelectCategory !== undefined,
    });
  const handleRowPress = (row: CategoryBreakdownItem) => {
    const action = rowAction(row);
    if (action === 'drill') onSelectParent?.(row);
    else if (action === 'entries') onSelectCategory?.(row);
  };
  const hasActionableRows = rows.some((row) => rowAction(row) !== null);
  const hasPositiveValues = rows.some((row) => row.totalMinor > 0);
  const values = rows.map((row) => row.totalMinor);
  const segments = getDonutSegments(values);
  const shares = getShareSegments(values);
  const emptyTitle = parentName ? t('reports.noSubcategorySpending') : t('reports.noData');
  const emptyBody = parentName ? t('reports.noSubcategorySpendingBody') : t('reports.noDataBody');

  return (
    <Card className="gap-3">
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reports.allCategories')}
          hitSlop={8}
          onPress={onBack}
          className="flex-row items-center gap-1 self-start"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Icon
            name={direction === 'rtl' ? 'chevron-right' : 'chevron-left'}
            size={16}
            color={colors.primary}
          />
          <Text className="text-sm font-medium text-primary">{t('reports.allCategories')}</Text>
        </Pressable>
      ) : null}

      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-text">{heading}</Text>
          {parentName ? (
            <Text className="text-xs text-text-muted">{t('reports.subcategories')}</Text>
          ) : null}
        </View>
        <Text className="text-sm font-semibold text-text">{f.money(totalMinor)}</Text>
      </View>

      {isPending ? (
        <Text className="py-6 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : isError ? (
        <ErrorState compact onRetry={onRetry} />
      ) : rows.length === 0 || !hasPositiveValues ? (
        <EmptyState icon="chart-donut" title={emptyTitle} body={emptyBody} />
      ) : (
        <>
          <CategoryDonut
            rows={rows}
            segments={segments}
            totalMinor={totalMinor}
            label={t('reports.pieChartLabel', {
              title: heading,
              total: f.money(totalMinor),
            })}
            onSelectRow={handleRowPress}
            isRowActionable={(row) => rowAction(row) !== null}
          />

          <CategoryColourStrip
            rows={rows}
            shares={shares}
            label={t('reports.colourStripLabel', { total: f.money(totalMinor) })}
          />

          <View className="gap-1">
            {rows.map((row, index) => (
              <CategoryLegendRow
                key={row.categoryId ?? `uncategorized-${index}`}
                row={row}
                share={Math.round(shares[index]?.percentage ?? 0)}
                action={rowAction(row) ?? undefined}
                onPress={() => handleRowPress(row)}
                last={index === rows.length - 1 ? 'last' : 'default'}
              />
            ))}
          </View>

          {!isDrilldown && hasActionableRows ? (
            <Text className="text-xs text-text-muted">{t('reports.pieHint')}</Text>
          ) : null}
        </>
      )}
    </Card>
  );
}
