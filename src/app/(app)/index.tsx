import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { todayIso } from '@/domain/dates';
import { getMonthPeriod } from '@/domain/periods';
import { useDayEntries, usePeriodTotals } from '@/features/transactions/hooks';
import { EntriesCard } from '@/features/today/entries-card';
import { MonthSummaryCard } from '@/features/today/month-summary-card';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/** Today composes the feature cards; data and formatting live inside them. */
export default function TodayScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);

  const today = todayIso();
  const month = getMonthPeriod(new Date(), monthStartDay);

  const totals = usePeriodTotals(month);
  const dayEntries = useDayEntries(today);

  const expenseMinor = totals.data?.expenseMinor ?? 0;
  const incomeMinor = totals.data?.incomeMinor ?? 0;
  const entries = dayEntries.data ?? [];

  return (
    <Screen
      title={t('app.name')}
      subtitle={f.longDate(today)}
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('search.open')}
          hitSlop={8}
          onPress={() => router.push('/search')}
          className="h-11 w-11 items-center justify-center rounded-2xl bg-surface-raised"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Icon name="magnify" size={22} />
        </Pressable>
      }
    >
      <MonthSummaryCard
        monthStart={month.start}
        expenseMinor={expenseMinor}
        incomeMinor={incomeMinor}
        isPending={totals.isPending}
        isError={totals.isError}
        onRetry={() => void totals.refetch()}
      />

      <EntriesCard
        entries={entries}
        isPending={dayEntries.isPending}
        isError={dayEntries.isError}
        onRetry={() => void dayEntries.refetch()}
        onSelectEntry={(id) => router.push({ pathname: '/entry', params: { id: String(id) } })}
        actionLabel={t('home.viewDay')}
        onPressAction={() => router.push({ pathname: '/day/[date]', params: { date: today } })}
      />

      <View className="gap-3">
        <Button label={t('home.addEntry')} icon="plus" onPress={() => router.push('/entry')} />
        <Button
          label={t('home.viewReports')}
          variant="secondary"
          icon="chart-donut"
          onPress={() => router.push('/reports')}
        />
      </View>
    </Screen>
  );
}
