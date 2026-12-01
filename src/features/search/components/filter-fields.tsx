import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Segmented } from '@/components/ui/controls';
import { DateField } from '@/components/ui/date-field';
import type { DatePeriod } from '@/domain/periods';
import { setRangeEnd, setRangeStart } from '@/domain/range';
import type { AmountRangeFilter } from '@/domain/search';
import { AmountInput } from '@/features/transactions/components/amount-input';

/**
 * Optional date and amount filters for the search sheet (phase 6.3). Each
 * section keeps an explicit enabled flag so "range is on but no amount typed
 * yet" survives a render; the date range always has a seeded period, and both
 * bounds stay ordered through the shared range helpers.
 */

interface FilterDateSectionProps {
  enabled: boolean;
  period: DatePeriod;
  onToggle: (enabled: boolean) => void;
  onChange: (period: DatePeriod) => void;
}

export function FilterDateSection({ enabled, period, onToggle, onChange }: FilterDateSectionProps) {
  const { t } = useTranslation();

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-text-muted">{t('search.filters.date')}</Text>

      <Segmented
        options={[
          { value: 'any', label: t('search.filters.anyDate') },
          { value: 'range', label: t('search.filters.dateRange') },
        ]}
        value={enabled ? 'range' : 'any'}
        onChange={(value) => onToggle(value === 'range')}
      />

      {enabled ? (
        <View className="gap-2">
          <DateField
            label={t('search.filters.from')}
            value={period.start}
            onChange={(start) => onChange(setRangeStart(period, start))}
          />
          <DateField
            label={t('search.filters.to')}
            value={period.end}
            onChange={(end) => onChange(setRangeEnd(period, end))}
          />
        </View>
      ) : null}
    </View>
  );
}

interface FilterAmountSectionProps {
  enabled: boolean;
  range: AmountRangeFilter;
  onToggle: (enabled: boolean) => void;
  onChange: (range: AmountRangeFilter) => void;
}

export function FilterAmountSection({
  enabled,
  range,
  onToggle,
  onChange,
}: FilterAmountSectionProps) {
  const { t } = useTranslation();

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-text-muted">{t('search.filters.amount')}</Text>

      <Segmented
        options={[
          { value: 'any', label: t('search.filters.anyAmount') },
          { value: 'range', label: t('search.filters.amountRange') },
        ]}
        value={enabled ? 'range' : 'any'}
        onChange={(value) => onToggle(value === 'range')}
      />

      {enabled ? (
        <View className="gap-2">
          <AmountInput
            label={t('search.filters.from')}
            value={range.minAmountMinor ?? null}
            onChange={(amountMinor) =>
              onChange({ ...range, minAmountMinor: amountMinor ?? undefined })
            }
          />
          <AmountInput
            label={t('search.filters.to')}
            value={range.maxAmountMinor ?? null}
            onChange={(amountMinor) =>
              onChange({ ...range, maxAmountMinor: amountMinor ?? undefined })
            }
          />
        </View>
      ) : null}
    </View>
  );
}
