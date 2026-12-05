import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { getBarGeometry } from '@/domain/charts';
import { todayIso } from '@/domain/dates';
import type { DatePeriod, PeriodDay } from '@/domain/periods';
import type { DailyTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';

const BAR_HEIGHT = 96;

interface DailyBarChartCardProps {
  period: DatePeriod;
  /** Every day of the custom month, in reading order. */
  days: readonly PeriodDay[];
  /** Rows returned by the daily-totals read; missing days are zero. */
  totals: readonly DailyTotals[];
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

/**
 * Compact spending-per-day chart for the month view (plan §5.7 / phase 4.4).
 * Plain RN views keep it RTL-safe: `flex-row` mirrors the day order, and every
 * label goes through the formatter. The card owns no fetching.
 */
export function DailyBarChartCard({
  period,
  days,
  totals,
  isPending,
  isError = false,
  onRetry,
}: DailyBarChartCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const today = todayIso();

  const byDate = new Map(totals.map((row) => [row.date, row] as const));
  const values = days.map((day) => byDate.get(day.date)?.expenseMinor ?? 0);
  const geometry = getBarGeometry(values, { height: BAR_HEIGHT, minHeight: 2 });
  const totalMinor = values.reduce((sum, value) => sum + value, 0);
  const peakIndex = values.indexOf(geometry.maxValue);
  const peakDay = peakIndex >= 0 ? days[peakIndex] : undefined;
  const peakDate = peakDay ? f.shortDate(peakDay.date) : '';
  const peakAmount = f.money(geometry.maxValue);

  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-base font-semibold text-text">{t('reports.dailySpending')}</Text>
        <Text className="text-sm font-semibold text-text">{f.money(totalMinor)}</Text>
      </View>

      {isPending ? (
        <Text className="py-6 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : isError ? (
        <ErrorState compact onRetry={onRetry} />
      ) : totalMinor <= 0 ? (
        <EmptyState icon="chart-bar" title={t('reports.noData')} body={t('reports.noDataBody')} />
      ) : (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('reports.dailyChartLabel', {
            start: f.shortDate(period.start),
            end: f.shortDate(period.end),
            total: f.money(totalMinor),
            peakDate,
            peakAmount,
          })}
          className="gap-1"
        >
          <View className="flex-row items-end gap-0.5 border-b border-border pb-1">
            {geometry.bars.map((bar, index) => {
              const day = days[index];
              if (!day) return null;

              return (
                <View
                  key={day.date}
                  className="flex-1 items-center justify-end"
                  style={{ height: BAR_HEIGHT }}
                >
                  <View className="w-full rounded-t bg-primary" style={{ height: bar.height }} />
                </View>
              );
            })}
          </View>

          <View className="flex-row gap-0.5">
            {days.map((day, index) => {
              const isToday = day.date === today;
              // Keep the last label clear of the previous one on 28–30 day months.
              const showLabel =
                index === 0 ||
                index === days.length - 1 ||
                (index % 5 === 0 && days.length - 1 - index >= 5);

              return (
                <View key={day.date} className="flex-1 items-center">
                  {showLabel ? (
                    <Text
                      className={`w-7 text-center text-[10px] ${
                        isToday ? 'font-semibold text-primary' : 'text-text-muted'
                      }`}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1}
                    >
                      {f.integer(day.day)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      )}
    </Card>
  );
}
