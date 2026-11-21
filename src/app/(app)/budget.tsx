import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Row, StatTile } from '@/components/ui/stat-tile';
import { getMonthPeriod } from '@/domain/periods';
import { useMonthTotals } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

export default function BudgetScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);

  const month = getMonthPeriod(new Date(), monthStartDay);

  const totals = useMonthTotals(month);

  const spent = totals.data?.expenseMinor ?? 0;

  return (
    <Screen title={t('budget.title')} subtitle={f.monthYear(month.start)}>
      <Card className="gap-2">
        <Row>
          <StatTile
            label={t('budget.spent')}
            value={totals.isPending ? '—' : f.money(spent)}
            tone="danger"
          />
          <StatTile
            label={t('home.monthIncome')}
            value={totals.isPending ? '—' : f.money(totals.data?.incomeMinor ?? 0)}
            tone="success"
          />
        </Row>
      </Card>

      <Card>
        <EmptyState
          icon="wallet-outline"
          title={t('budget.emptyTitle')}
          body={t('budget.emptyBody')}
          action={
            <Button
              label={t('budget.create')}
              icon="plus"
              onPress={() => Alert.alert(t('common.comingSoon'), t('common.comingSoonBody'))}
            />
          }
        />
      </Card>
    </Screen>
  );
}
