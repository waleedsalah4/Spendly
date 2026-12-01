import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface BreakdownRowProps {
  row: CategoryBreakdownItem;
  /** Whole-percent share of the period total. */
  share: number;
  /** When present, the row opens Search filtered to this category and period. */
  onPress?: () => void;
}

/**
 * One category in the breakdown: dot, name, amount, proportional bar, share.
 * With `onPress` the row becomes the "show only this category" entry point into
 * search (plan §5.10 / phase 6.4); a magnifier marks the affordance.
 */
export function BreakdownRow({ row, share, onPress }: BreakdownRowProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const color = row.color ?? colors.textSubtle;
  const category = row.name ?? t('common.uncategorized');
  const amount = f.money(row.totalMinor);

  const content = (
    <>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
          <Text className="text-sm font-medium text-text" numberOfLines={1}>
            {category}
          </Text>
        </View>
        <Text className="text-sm font-semibold text-text">{amount}</Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-surface-raised">
        <View
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(2, share))}%`, backgroundColor: color }}
        />
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-xs text-text-muted">
          {t('reports.shareValue', { share: f.integer(share) })}
        </Text>
        {onPress ? <Icon name="magnify" size={14} color={colors.textSubtle} /> : null}
      </View>
    </>
  );

  if (!onPress) {
    return <View className="gap-1.5">{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('reports.breakdownRowLabel', {
        category,
        amount,
        share: f.integer(share),
      })}
      accessibilityHint={t('reports.breakdownOpenHint')}
      onPress={onPress}
      className="gap-1.5"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      {content}
    </Pressable>
  );
}
