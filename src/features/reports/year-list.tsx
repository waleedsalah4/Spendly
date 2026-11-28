import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { todayIso } from '@/domain/dates';
import type { YearMonthSummary } from '@/domain/year';
import { useFormatters } from '@/hooks/use-formatters';

interface YearListProps {
  months: readonly YearMonthSummary[];
}

/**
 * Twelve calendar-month rows for the year view (plan §5.8). Rows are static in
 * 3.6; opening a month waits for month navigation. Months without entries still
 * render with a muted `0.00`, and the current month is highlighted like today
 * in the week card.
 */
export function YearList({ months }: YearListProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const currentMonth = todayIso().slice(0, 7);

  return (
    <Card className="gap-2">
      <Text className="text-base font-semibold text-text">{t('reports.byMonth')}</Text>

      <View className="gap-0.5 border-t border-border pt-2">
        {months.map((month) => {
          const name = f.monthName(month.date);
          const isCurrent = month.date.slice(0, 7) === currentMonth;
          const hasEntries = month.count > 0;
          const netMinor = month.incomeMinor - month.expenseMinor;
          const label = hasEntries
            ? t('reports.yearMonthLabel', {
                month: name,
                expense: f.money(month.expenseMinor),
                income: f.money(month.incomeMinor),
                net: f.signedMoney(netMinor),
              })
            : t('reports.yearMonthLabelEmpty', { month: name });

          return (
            <View
              key={month.date}
              accessible
              accessibilityLabel={label}
              className={`gap-0.5 rounded-lg px-1 py-1.5 ${isCurrent ? 'bg-primary-light' : ''}`}
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text className={`text-sm font-medium ${isCurrent ? 'text-primary' : 'text-text'}`}>
                  {name}
                </Text>
                <Text
                  className={`text-sm ${
                    hasEntries ? (isCurrent ? 'text-primary' : 'text-text') : 'text-text-subtle'
                  }`}
                >
                  {f.money(month.expenseMinor)}
                </Text>
              </View>
              {hasEntries ? (
                <View className="flex-row gap-3">
                  <Text className="text-xs text-text-muted">
                    {t('reports.income')} {f.money(month.incomeMinor)}
                  </Text>
                  <Text className="text-xs text-text-muted">
                    {t('reports.net')} {f.signedMoney(netMinor)}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
