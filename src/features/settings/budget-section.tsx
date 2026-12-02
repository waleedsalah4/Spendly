import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Stepper } from '@/components/ui/controls';
import { useUpdateSetting } from '@/features/settings/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Budget preferences (plan §5.14 / phase 5.6). The near-limit threshold is
 * inclusive: budgets are `near` from this percentage through 100% of the
 * amount, and `over` only past it. The settings service already constrains the
 * value to 1–100, and the budget read is keyed on the stored value, so changing
 * it here refreshes both the Budget tab and the month widget.
 */
export function BudgetSection() {
  const { t } = useTranslation();
  const f = useFormatters();
  const setSetting = useUpdateSetting();
  const threshold = useSettingsStore((state) => state.budgetNearLimitPercent);

  return (
    <Card>
      <View className="gap-4">
        <Stepper
          label={t('settings.budgetNearLimit')}
          hint={t('settings.budgetNearLimitHint')}
          value={threshold}
          displayValue={t('settings.budgetNearLimitValue', { percent: f.integer(threshold) })}
          min={1}
          max={100}
          onChange={(value) => {
            void setSetting('budgetNearLimitPercent', value);
          }}
        />

        <View className="h-px bg-border" />

        <Text className="text-xs text-text-muted">
          {t('settings.budgetNearLimitPreview', { percent: f.integer(threshold) })}
        </Text>
      </View>
    </Card>
  );
}
