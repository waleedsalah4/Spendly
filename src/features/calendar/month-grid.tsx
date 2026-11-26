import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View, type DimensionValue } from 'react-native';

import { buildMonthGrid, orderWeekdayLabels, type CalendarMonth } from '@/domain/calendar';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

/** The slice of a day's aggregates the grid needs. */
export interface CalendarDaySummary {
  expenseMinor: number;
  count: number;
}

interface MonthGridProps {
  month: CalendarMonth;
  /** 0 = Sunday … 6 = Saturday, from the settings store. */
  weekStartDay: number;
  /** Local `YYYY-MM-DD`; that cell gets the primary outline. */
  today: string;
  totals: ReadonlyMap<string, CalendarDaySummary>;
}

const COLUMN_WIDTH: DimensionValue = '14.28%';

/**
 * Presentational month grid (plan §5.5). It receives the month, week start,
 * today, and per-day totals; it does no fetching. Cells are not tappable yet —
 * navigation to the day view is phase 3.2.
 */
export function MonthGrid({ month, weekStartDay, today, totals }: MonthGridProps) {
  const f = useFormatters();
  const labels = useMemo(
    () => orderWeekdayLabels(f.weekdayLabels, weekStartDay),
    [f.weekdayLabels, weekStartDay],
  );
  const cells = useMemo(() => buildMonthGrid(month, weekStartDay), [month, weekStartDay]);

  return (
    <View className="gap-1">
      <View className="flex-row">
        {labels.map((label, index) => (
          <View key={`${label}-${index}`} className="items-center" style={{ width: COLUMN_WIDTH }}>
            <Text className="text-xs font-medium text-text-muted" numberOfLines={1}>
              {label}
            </Text>
          </View>
        ))}
      </View>

      <View className="flex-row flex-wrap">
        {cells.map((cell, index) =>
          cell.date ? (
            <View key={cell.date} style={{ width: COLUMN_WIDTH }}>
              <DayCell
                day={cell.day ?? 0}
                summary={totals.get(cell.date)}
                isToday={cell.date === today}
              />
            </View>
          ) : (
            <View key={`blank-${index}`} className="h-16" style={{ width: COLUMN_WIDTH }} />
          ),
        )}
      </View>
    </View>
  );
}

interface DayCellProps {
  day: number;
  summary: CalendarDaySummary | undefined;
  isToday: boolean;
}

function DayCell({ day, summary, isToday }: DayCellProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();

  const count = summary?.count ?? 0;
  const hasEntries = count > 0;
  const expenseMinor = summary?.expenseMinor ?? 0;

  const label = hasEntries
    ? t('calendar.dayLabel', { day: f.integer(day), amount: f.money(expenseMinor) })
    : t('calendar.dayLabelEmpty', { day: f.integer(day) });

  return (
    <View
      accessible
      accessibilityLabel={label}
      className={`h-16 items-center justify-center gap-0.5 rounded-lg ${
        isToday ? 'border border-primary' : ''
      }`}
    >
      <Text
        className={`text-xs font-semibold ${
          isToday ? 'text-primary' : hasEntries ? 'text-text' : 'text-text-subtle'
        }`}
      >
        {f.integer(day)}
      </Text>

      {hasEntries ? (
        <Text
          className="text-text-muted"
          style={{ fontSize: 9, lineHeight: 11 }}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          maxFontSizeMultiplier={1}
        >
          {f.amount(expenseMinor)}
        </Text>
      ) : null}

      <View
        className="h-1 w-1 rounded-full"
        style={{ backgroundColor: hasEntries ? colors.primary : 'transparent' }}
      />
    </View>
  );
}
