import { View } from 'react-native';

import type { ShareSegment } from '@/domain/charts';
import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface CategoryColourStripProps {
  rows: readonly CategoryBreakdownItem[];
  /** Same shares the donut/legend use, so the three visuals cannot disagree. */
  shares: readonly ShareSegment[];
  /** Localized summary sentence for the whole strip. */
  label: string;
}

/**
 * Single-row stacked category strip for the month report (plan §5.7 / phase
 * 4.5). Each segment is proportional to its share and uses the category colour.
 * `flex-row` mirrors the order in RTL; the legend below supplies the names.
 */
export function CategoryColourStrip({ rows, shares, label }: CategoryColourStripProps) {
  const colors = useThemeColors();

  const segments = rows
    .map((row, index) => ({ row, share: shares[index] }))
    .filter(
      (item): item is { row: CategoryBreakdownItem; share: ShareSegment } =>
        item.row.totalMinor > 0 && item.share !== undefined,
    );

  if (segments.length === 0) return null;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="h-2.5 flex-row overflow-hidden rounded-full bg-surface-raised"
    >
      {segments.map(({ row, share }) => (
        <View
          key={row.categoryId ?? 'uncategorized'}
          style={{
            flex: share.ratio,
            backgroundColor: row.color ?? colors.textSubtle,
          }}
        />
      ))}
    </View>
  );
}
