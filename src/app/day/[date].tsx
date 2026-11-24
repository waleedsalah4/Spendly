import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { isValidIsoDate, todayIso } from '@/domain/dates';
import { DayNavigator } from '@/features/day/day-navigator';
import { DaySummaryCard } from '@/features/day/day-summary-card';
import { EntriesCard } from '@/features/today/entries-card';
import { useDayEntries, useDayTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';

function parseDay(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && isValidIsoDate(raw) ? raw : null;
}

/** Day view (plan §5.4): one local day's total, entries, and backfill action. */
export default function DayScreen() {
  const params = useLocalSearchParams();
  const date = parseDay(params.date);

  if (date === null) return <InvalidDay />;

  return <DayContent date={date} />;
}

/** A malformed deep link gets a clear way back to a real day. */
function InvalidDay() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('day.title') }} />
      <Screen title={t('day.title')}>
        <EmptyState
          icon="calendar-alert"
          title={t('day.invalidTitle')}
          body={t('day.invalidBody')}
          action={
            <Button
              label={t('day.goToday')}
              icon="calendar-today"
              onPress={() =>
                router.replace({ pathname: '/day/[date]', params: { date: todayIso() } })
              }
            />
          }
        />
      </Screen>
    </>
  );
}

function DayContent({ date }: { date: string }) {
  const { t } = useTranslation();
  const f = useFormatters();

  const totals = useDayTotals(date);
  const entries = useDayEntries(date);

  const goToDate = (next: string) => {
    router.replace({ pathname: '/day/[date]', params: { date: next } });
  };

  return (
    <>
      <Stack.Screen options={{ title: f.shortDate(date) }} />
      <Screen title={f.longDate(date)}>
        <DayNavigator date={date} onChangeDate={goToDate} />

        <DaySummaryCard
          expenseMinor={totals.data?.expenseMinor ?? 0}
          incomeMinor={totals.data?.incomeMinor ?? 0}
          isPending={totals.isPending}
          isError={totals.isError}
          onRetry={() => void totals.refetch()}
        />

        <EntriesCard
          entries={entries.data ?? []}
          isPending={entries.isPending}
          isError={entries.isError}
          onRetry={() => void entries.refetch()}
          onSelectEntry={(id) => router.push({ pathname: '/entry', params: { id: String(id) } })}
          title={t('day.entries')}
          emptyTitle={t('day.emptyTitle')}
          emptyBody={t('day.emptyBody')}
        />

        <Button
          label={t('day.addEntry')}
          icon="plus"
          onPress={() => router.push({ pathname: '/entry', params: { date } })}
        />
      </Screen>
    </>
  );
}
