import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { Row, StatTile } from '@/components/ui/stat-tile';
import type { DatePeriod } from '@/domain/periods';
import { useFormatters } from '@/hooks/use-formatters';

interface TotalCardProps {
  period: DatePeriod;
  totalMinor: number;
  count: number;
  isPending: boolean;
}

/** Month total with the covered range and entry count. */
export function TotalCard({ period, totalMinor, count, isPending }: TotalCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();

  return (
    <Card className="gap-2">
      <Text className="text-xs text-text-muted">{t('reports.totalSpent')}</Text>
      <Text className="text-4xl font-bold text-text">
        {isPending ? t('common.loading') : f.money(totalMinor)}
      </Text>
      <Row>
        <StatTile
          label={t('reports.period')}
          value={`${f.shortDate(period.start)} – ${f.shortDate(period.end)}`}
        />
        <StatTile label={t('settings.entriesLabel')} value={f.integer(count)} />
      </Row>
    </Card>
  );
}
