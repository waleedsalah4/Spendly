import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Row, StatTile } from '@/components/ui/stat-tile';
import type { DatePeriod } from '@/domain/periods';
import { useFormatters } from '@/hooks/use-formatters';

interface TotalCardProps {
  period: DatePeriod;
  /** Defaults to "This month"; the year view passes "This year". */
  title?: string;
  expenseMinor: number;
  incomeMinor: number;
  count: number;
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

/**
 * Period summary (plan §5.7–§5.8): spent, income, and net for a custom month
 * or the year, plus the covered range and entry count. Values arrive as integer
 * piastres and are formatted at this edge; a failed read shows a retry line
 * instead of zeros.
 */
export function TotalCard({
  period,
  title,
  expenseMinor,
  incomeMinor,
  count,
  isPending,
  isError = false,
  onRetry,
}: TotalCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const netMinor = incomeMinor - expenseMinor;
  const heading = title ?? t('reports.thisMonth');

  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-base font-semibold text-text">{heading}</Text>
        <Text className="text-xs text-text-muted">
          {`${f.shortDate(period.start)} – ${f.shortDate(period.end)}`}
        </Text>
      </View>

      {isError ? (
        <ErrorState compact onRetry={onRetry} />
      ) : (
        <>
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-xs text-text-muted">{t('reports.totalSpent')}</Text>
            <Text className="text-xs text-text-muted">
              {isPending ? '—' : t('common.entries', { count })}
            </Text>
          </View>

          <Text className="text-4xl font-bold text-text">
            {isPending ? t('common.loading') : f.money(expenseMinor)}
          </Text>

          <Row>
            <StatTile
              label={t('reports.income')}
              value={isPending ? '—' : f.money(incomeMinor)}
              tone="success"
            />
            <StatTile
              label={t('reports.net')}
              value={isPending ? '—' : f.signedMoney(netMinor)}
              tone={netMinor >= 0 ? 'success' : 'danger'}
            />
          </Row>
        </>
      )}
    </Card>
  );
}
