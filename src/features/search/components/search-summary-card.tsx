import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Row, StatTile } from '@/components/ui/stat-tile';
import { useFormatters } from '@/hooks/use-formatters';

interface SearchSummaryCardProps {
  /** Totals over every match, from the search service. */
  expenseMinor: number;
  incomeMinor: number;
  count: number;
  /** First load for the current query: there is nothing to show yet. */
  isPending: boolean;
  /** A later query is running while the previous results stay visible. */
  isFetching: boolean;
}

/**
 * Result summary for the search screen (plan §5.10): the total spent over the
 * matches, the match count, and income. While a newer query runs, the previous
 * count is replaced by a short "Searching…" hint so stale numbers are not
 * mistaken for the current results (decision 25).
 */
export function SearchSummaryCard({
  expenseMinor,
  incomeMinor,
  count,
  isPending,
  isFetching,
}: SearchSummaryCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();

  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-xs text-text-muted">{t('search.totalSpent')}</Text>
        <Text className="text-xs text-text-muted">
          {isFetching && !isPending ? t('search.searching') : t('common.entries', { count })}
        </Text>
      </View>

      <Text className="text-4xl font-bold text-text">
        {isPending ? t('common.loading') : f.money(expenseMinor)}
      </Text>

      <Row>
        <StatTile
          label={t('search.income')}
          value={isPending ? '—' : f.money(incomeMinor)}
          tone="success"
        />
      </Row>
    </Card>
  );
}
