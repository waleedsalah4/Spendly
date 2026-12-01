import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { todayIso } from '@/domain/dates';
import { getMonthPeriodForIso } from '@/domain/periods';
import { setRangeEnd, setRangeStart } from '@/domain/range';
import { useSettingsStore } from '@/stores/settings-store';

import { useExportCsv, type CsvHeaderLabels } from './hooks';

/**
 * CSV export card (plan §5.13 / phase 8.5a). The inclusive range defaults to the
 * current custom month and stays ordered while edited. Localized column labels
 * come from the resources; the service keeps the data itself language-neutral.
 */
export function ExportSection() {
  const { t } = useTranslation();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const [range, setRange] = useState(() => getMonthPeriodForIso(todayIso(), monthStartDay));
  const exportCsv = useExportCsv();

  const headers: CsvHeaderLabels = {
    date: t('backup.csvHeaders.date'),
    kind: t('backup.csvHeaders.kind'),
    amount: t('backup.csvHeaders.amount'),
    description: t('backup.csvHeaders.description'),
    category: t('backup.csvHeaders.category'),
    tags: t('backup.csvHeaders.tags'),
    note: t('backup.csvHeaders.note'),
  };

  const handleExport = async () => {
    const result = await exportCsv.mutateAsync({
      period: range,
      headers,
      dialogTitle: t('backup.exportDialogTitle'),
    });

    if (!result.ok) {
      Alert.alert(t('common.error'), t(result.messageKey));
      return;
    }

    Alert.alert(
      t('backup.exportSuccessTitle'),
      t('backup.exportSuccess', { count: result.rowCount }),
    );
  };

  return (
    <Card>
      <View className="gap-3">
        <Text className="text-lg font-semibold text-text">{t('backup.exportTitle')}</Text>
        <Text className="text-sm text-text-muted">{t('backup.exportBody')}</Text>

        <DateField
          label={t('reports.rangeFrom')}
          value={range.start}
          onChange={(isoDate) => setRange((current) => setRangeStart(current, isoDate))}
        />
        <DateField
          label={t('reports.rangeTo')}
          value={range.end}
          onChange={(isoDate) => setRange((current) => setRangeEnd(current, isoDate))}
        />

        <Button
          label={exportCsv.isPending ? t('backup.exporting') : t('backup.export')}
          icon="file-delimited-outline"
          disabled={exportCsv.isPending}
          onPress={() => {
            void handleExport();
          }}
        />
        <Text className="text-xs text-text-muted">{t('backup.exportHint')}</Text>
      </View>
    </Card>
  );
}
