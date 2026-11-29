import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { PeriodNavigator } from '@/components/ui/period-navigator';
import { todayIso } from '@/domain/dates';
import { getWeekDays, type DatePeriod, type WeekDay } from '@/domain/periods';
import type { DailyTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';

interface WeekCardProps {
  period: DatePeriod;
  /** Rows returned by the daily-totals read; days without entries are absent. */
  totals: readonly DailyTotals[];
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Opens the day view for a row's local `YYYY-MM-DD`. */
  onSelectDay: (date: string) => void;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * One week's total and one row per day (plan §5.6 / phases 3.3, 3.8a). The card
 * owns no fetching: it fills the seven-day grid from the daily totals it
 * receives, so days with no entries still get a row and read as empty. The
 * period navigator moves one week at a time; the label carries the years when
 * the week crosses a new year.
 */
export function WeekCard({
  period,
  totals,
  isPending,
  isError = false,
  onRetry,
  onSelectDay,
  onPrevious,
  onNext,
}: WeekCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const today = todayIso();

  const byDate = new Map(totals.map((row) => [row.date, row] as const));
  const days = getWeekDays(period).map((day) => ({
    ...day,
    summary: byDate.get(day.date),
  }));
  const totalMinor = days.reduce((sum, day) => sum + (day.summary?.expenseMinor ?? 0), 0);
  const count = days.reduce((sum, day) => sum + (day.summary?.count ?? 0), 0);
  const weekLabel =
    period.start.slice(0, 4) === period.end.slice(0, 4)
      ? `${f.shortDate(period.start)} – ${f.shortDate(period.end)}`
      : `${f.shortDateWithYear(period.start)} – ${f.shortDateWithYear(period.end)}`;

  return (
    <Card className="gap-3">
      <PeriodNavigator
        label={weekLabel}
        previousLabel={t('reports.previousWeek')}
        nextLabel={t('reports.nextWeek')}
        onPrevious={onPrevious}
        onNext={onNext}
      />

      {isPending ? (
        <Text className="py-4 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : isError ? (
        <ErrorState compact onRetry={onRetry} />
      ) : (
        <>
          <View className="gap-0.5">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-xs text-text-muted">{t('reports.totalSpent')}</Text>
              <Text className="text-xs text-text-muted">{t('common.entries', { count })}</Text>
            </View>
            <Text className="text-3xl font-bold text-text">{f.money(totalMinor)}</Text>
          </View>

          <View className="gap-0.5 border-t border-border pt-2">
            {days.map((day) => (
              <WeekDayRow
                key={day.date}
                day={day}
                summary={day.summary}
                isToday={day.date === today}
                onPress={() => onSelectDay(day.date)}
              />
            ))}
          </View>
        </>
      )}
    </Card>
  );
}

interface WeekDayRowProps {
  day: WeekDay;
  summary: DailyTotals | undefined;
  isToday: boolean;
  onPress: () => void;
}

function WeekDayRow({ day, summary, isToday, onPress }: WeekDayRowProps) {
  const { t } = useTranslation();
  const f = useFormatters();

  const hasEntries = (summary?.count ?? 0) > 0;
  const expenseMinor = summary?.expenseMinor ?? 0;
  const label = hasEntries
    ? t('reports.weekDayLabel', { date: f.longDate(day.date), amount: f.money(expenseMinor) })
    : t('reports.weekDayLabelEmpty', { date: f.longDate(day.date) });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`flex-row items-center justify-between gap-2 rounded-lg px-1 py-1.5 ${
        isToday ? 'bg-primary-light' : ''
      }`}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View className="flex-row items-center gap-2">
        <Text className={`w-12 text-xs ${isToday ? 'text-primary' : 'text-text-muted'}`}>
          {f.weekdayLabels[day.weekdayIndex]}
        </Text>
        <Text className={`text-sm ${isToday ? 'font-semibold text-primary' : 'text-text'}`}>
          {f.shortDate(day.date)}
        </Text>
      </View>
      <Text className={`text-sm ${hasEntries ? 'text-text' : 'text-text-subtle'}`}>
        {f.amount(expenseMinor)}
      </Text>
    </Pressable>
  );
}
