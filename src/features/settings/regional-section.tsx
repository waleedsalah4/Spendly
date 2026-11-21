import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SectionCard } from '@/components/ui/card';
import { Chip, Segmented, Stepper, type SegmentOption } from '@/components/ui/controls';
import type { DigitStyle } from '@/domain/money';
import { useUpdateSetting } from '@/features/settings/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useSettingsStore } from '@/stores/settings-store';

/** Regional preferences backed by the SQLite `settings` table. */
export function RegionalSection() {
  const { t } = useTranslation();
  const f = useFormatters();
  const setSetting = useUpdateSetting();

  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const digitStyle = useSettingsStore((state) => state.digitStyle);

  const digitOptions: SegmentOption<DigitStyle>[] = [
    { value: 'western', label: t('settings.digitsWestern') },
    { value: 'arabic_indic', label: t('settings.digitsArabic') },
  ];

  return (
    <SectionCard title={t('settings.regional')}>
      <View className="gap-4">
        <Stepper
          label={t('settings.monthStartDay')}
          hint={t('settings.monthStartDayHint')}
          value={monthStartDay}
          displayValue={f.integer(monthStartDay)}
          min={1}
          max={31}
          onChange={(value) => {
            void setSetting('monthStartDay', value);
          }}
        />

        <View className="h-px bg-border" />

        <View className="gap-2">
          <Text className="text-base font-medium text-text">{t('settings.weekStartDay')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {f.weekdayLabels.map((label, index) => (
              <Chip
                key={label}
                label={label}
                selected={weekStartDay === index}
                onPress={() => {
                  void setSetting('weekStartDay', index);
                }}
              />
            ))}
          </View>
        </View>

        <View className="h-px bg-border" />

        <View className="gap-2">
          <Text className="text-base font-medium text-text">{t('settings.digitStyle')}</Text>
          <Segmented
            options={digitOptions}
            value={digitStyle}
            onChange={(value) => {
              void setSetting('digitStyle', value);
            }}
          />
        </View>
      </View>
    </SectionCard>
  );
}
