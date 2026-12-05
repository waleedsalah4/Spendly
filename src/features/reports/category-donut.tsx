import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { createDonutSlicePath, type DonutSegment } from '@/domain/charts';
import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

const CHART_SIZE = 200;
const OUTER_RADIUS = 92;
const INNER_RADIUS = 62;

interface CategoryDonutProps {
  rows: readonly CategoryBreakdownItem[];
  segments: readonly DonutSegment[];
  totalMinor: number;
  /** Localized accessibility sentence for the whole chart. */
  label: string;
  /** Called when an actionable slice is pressed. */
  onSelectRow?: (row: CategoryBreakdownItem) => void;
  /** Whether a slice should respond to presses (drill or entries). */
  isRowActionable?: (row: CategoryBreakdownItem) => boolean;
}

/**
 * The SVG donut and its centre total (phase 4.2b.2). Geometry comes from 4.2a;
 * this component only maps each segment back to its category row for colour and
 * the optional action.
 */
export function CategoryDonut({
  rows,
  segments,
  totalMinor,
  label,
  onSelectRow,
  isRowActionable,
}: CategoryDonutProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();

  return (
    <View className="items-center">
      <View style={{ width: CHART_SIZE, height: CHART_SIZE }}>
        <Svg
          width={CHART_SIZE}
          height={CHART_SIZE}
          viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`}
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
        >
          {segments.map((segment) => {
            const row = rows[segment.index];
            if (!row) return null;

            const canOpen = isRowActionable?.(row) ?? false;

            return (
              <Path
                key={row.categoryId ?? 'uncategorized'}
                d={createDonutSlicePath(segment, {
                  centerX: CHART_SIZE / 2,
                  centerY: CHART_SIZE / 2,
                  outerRadius: OUTER_RADIUS,
                  innerRadius: INNER_RADIUS,
                })}
                fill={row.color ?? colors.textSubtle}
                stroke={colors.surface}
                strokeWidth={2}
                onPress={canOpen && onSelectRow ? () => onSelectRow(row) : undefined}
              />
            );
          })}
        </Svg>

        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          className="items-center justify-center"
        >
          <Text className="text-xs text-text-muted">{t('common.total')}</Text>
          <Text
            className="text-lg font-bold text-text"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={{ maxWidth: CHART_SIZE - INNER_RADIUS * 2 + 8 }}
          >
            {f.amount(totalMinor)}
          </Text>
        </View>
      </View>
    </View>
  );
}
