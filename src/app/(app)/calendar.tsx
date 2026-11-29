import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { PeriodNavigator } from '@/components/ui/period-navigator';
import { Screen } from '@/components/ui/screen';
import {
  currentCalendarMonth,
  getCalendarMonthPeriod,
  shiftCalendarMonth,
} from '@/domain/calendar';
import { todayIso } from '@/domain/dates';
import { MonthGrid } from '@/features/calendar/month-grid';
import { useDailyTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Calendar tab (plan §5.5 / phase 3.1b): a Gregorian month grid with each
 * day's spending. The route owns the visible month and reads its daily totals;
 * the grid and navigator stay presentational.
 */
export default function CalendarScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const [month, setMonth] = useState(currentCalendarMonth);

  const period = useMemo(() => getCalendarMonthPeriod(month), [month]);
  const daily = useDailyTotals(period);

  const totals = useMemo(
    () => new Map((daily.data ?? []).map((row) => [row.date, row] as const)),
    [daily.data],
  );

  const openDay = (date: string) => {
    router.push({ pathname: '/day/[date]', params: { date } });
  };

  return (
    <Screen title={t('calendar.title')}>
      <Card className="gap-3">
        <PeriodNavigator
          label={f.monthYear(period.start)}
          previousLabel={t('calendar.previous')}
          nextLabel={t('calendar.next')}
          onPrevious={() => setMonth((value) => shiftCalendarMonth(value, -1))}
          onNext={() => setMonth((value) => shiftCalendarMonth(value, 1))}
        />

        {daily.isPending ? (
          <Text className="py-10 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : daily.isError ? (
          <ErrorState onRetry={() => void daily.refetch()} />
        ) : (
          <MonthGrid
            month={month}
            weekStartDay={weekStartDay}
            today={todayIso()}
            totals={totals}
            onSelectDay={openDay}
          />
        )}
      </Card>
    </Screen>
  );
}
