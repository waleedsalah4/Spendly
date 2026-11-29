import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface BreakdownRowProps {
  row: CategoryBreakdownItem;
  /** Whole-percent share of the period total. */
  share: number;
}

/** One category in the breakdown: dot, name, amount, proportional bar, share. */
export function BreakdownRow({ row, share }: BreakdownRowProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const color = row.color ?? colors.textSubtle;

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
          <Text className="text-sm font-medium text-text" numberOfLines={1}>
            {row.name ?? t('common.uncategorized')}
          </Text>
        </View>
        <Text className="text-sm font-semibold text-text">{f.money(row.totalMinor)}</Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-surface-raised">
        <View
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(2, share))}%`, backgroundColor: color }}
        />
      </View>
      <Text className="text-xs text-text-muted">
        {t('reports.shareValue', { share: f.integer(share) })}
      </Text>
    </View>
  );
}
