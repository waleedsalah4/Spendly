import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Row, StatTile } from '@/components/ui/stat-tile';
import { useFormatters } from '@/hooks/use-formatters';

interface DaySummaryCardProps {
  expenseMinor: number;
  incomeMinor: number;
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

/**
 * Day headline (plan §5.4): the day's spending, with income and net for the
 * same local calendar day. Values arrive as integer piastres.
 */
export function DaySummaryCard({
  expenseMinor,
  incomeMinor,
  isPending,
  isError = false,
  onRetry,
}: DaySummaryCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const netMinor = incomeMinor - expenseMinor;

  return (
    <Card className="gap-2">
      <Text className="text-xs text-text-muted">{t('day.totalSpent')}</Text>

      {isError ? (
        <ErrorState compact onRetry={onRetry} />
      ) : (
        <>
          <Text className="text-4xl font-bold text-text">
            {isPending ? t('common.loading') : f.money(expenseMinor)}
          </Text>

          <Row>
            <StatTile
              label={t('day.income')}
              value={isPending ? '—' : f.money(incomeMinor)}
              tone="success"
            />
            <StatTile
              label={t('home.net')}
              value={isPending ? '—' : f.signedMoney(netMinor)}
              tone={netMinor >= 0 ? 'success' : 'danger'}
            />
          </Row>
        </>
      )}
    </Card>
  );
}
