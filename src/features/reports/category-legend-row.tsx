import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { useDirection } from '@/hooks/use-direction';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface CategoryLegendRowProps {
  row: CategoryBreakdownItem;
  /** Whole-percent share of the chart total. */
  share: number;
  /** Only top-level categories with children can drill down. */
  canDrill: boolean;
  onPress?: () => void;
}

/**
 * One category in the pie legend: colour, name, share, and amount. A drillable
 * row is an accessible button; a leaf or child row is static until 4.3 adds the
 * entry drill-down.
 */
export function CategoryLegendRow({ row, share, canDrill, onPress }: CategoryLegendRowProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const direction = useDirection();
  const colors = useThemeColors();

  const category = row.name ?? t('common.uncategorized');
  const color = row.color ?? colors.textSubtle;
  const amount = f.money(row.totalMinor);
  const shareText = t('reports.percentValue', { share: f.integer(share) });

  const content = (
    <>
      <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-medium text-text" numberOfLines={1}>
          {category}
        </Text>
        <Text className="text-xs text-text-muted">{shareText}</Text>
      </View>
      <Text className="text-sm font-semibold text-text">{amount}</Text>
      {canDrill ? (
        <Icon
          name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
          size={16}
          color={colors.textSubtle}
        />
      ) : null}
    </>
  );

  if (!canDrill) {
    return <View className="flex-row items-center gap-2 py-1.5">{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('reports.breakdownRowLabel', {
        category,
        amount,
        share: f.integer(share),
      })}
      accessibilityHint={t('reports.pieDrillHint')}
      onPress={onPress}
      className="flex-row items-center gap-2 rounded-lg py-1.5"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      {content}
    </Pressable>
  );
}
