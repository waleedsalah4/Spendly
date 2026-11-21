import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { Row, StatTile } from '@/components/ui/stat-tile';
import { useFormatters } from '@/hooks/use-formatters';

interface MonthSummaryCardProps {
  /** First day of the custom month, `YYYY-MM-DD`. */
  monthStart: string;
  expenseMinor: number;
  incomeMinor: number;
  isPending: boolean;
}

/**
 * Month headline on Today: spent amount plus income and net. Values arrive as
 * integer piastres; formatting stays at the UI edge.
 */
export function MonthSummaryCard({
  monthStart,
  expenseMinor,
  incomeMinor,
  isPending,
}: MonthSummaryCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const netMinor = incomeMinor - expenseMinor;

  return (
    <Card className="gap-2">
      <Text className="text-xs text-text-muted">
        {t('home.monthSpend')} · {f.monthYear(monthStart)}
      </Text>
      <Text className="text-4xl font-bold text-text">
        {isPending ? t('common.loading') : f.money(expenseMinor)}
      </Text>

      <Row>
        <StatTile
          label={t('home.monthIncome')}
          value={isPending ? '—' : f.money(incomeMinor)}
          tone="success"
        />
        <StatTile
          label={t('home.net')}
          value={isPending ? '—' : f.signedMoney(netMinor)}
          tone={netMinor >= 0 ? 'success' : 'danger'}
        />
      </Row>
    </Card>
  );
}
