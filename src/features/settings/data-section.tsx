import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { useSettingsCounts } from '@/features/settings/hooks';
import { useFormatters } from '@/hooks/use-formatters';

/** Read-only summary of what is stored on the device. */
export function DataSection() {
  const { t } = useTranslation();
  const f = useFormatters();
  const counts = useSettingsCounts();

  const display = (value: number | undefined) => (counts.isPending ? '—' : f.integer(value ?? 0));

  return (
    <Card>
      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-base text-text">{t('settings.categoriesLabel')}</Text>
          <Text className="text-base text-text-muted">{display(counts.data?.categories)}</Text>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="text-base text-text">{t('settings.tags')}</Text>
          <Text className="text-base text-text-muted">{display(counts.data?.tags)}</Text>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="text-base text-text">{t('settings.entriesLabel')}</Text>
          <Text className="text-base text-text-muted">{display(counts.data?.entries)}</Text>
        </View>
        <Text className="text-xs text-text-muted">{t('settings.onDevice')}</Text>
      </View>
    </Card>
  );
}
