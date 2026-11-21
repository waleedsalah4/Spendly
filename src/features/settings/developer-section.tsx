import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/ui/card';
import { useDeveloperData } from '@/features/settings/hooks';
import { useFormatters } from '@/hooks/use-formatters';

/**
 * Temporary tools for the starter screens. Dev-only, and removed with the demo
 * data once milestone 2 adds real entry screens.
 */
export function DeveloperSection() {
  const { t } = useTranslation();
  const f = useFormatters();
  const { loadDemo, clearData } = useDeveloperData();

  if (!__DEV__) return null;

  const confirmLoadDemo = () => {
    Alert.alert(t('settings.demoTitle'), t('settings.demoBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.loadDemo'),
        onPress: () => {
          void loadDemo(f.language);
        },
      },
    ]);
  };

  const confirmClearData = () => {
    Alert.alert(t('settings.clearTitle'), t('settings.clearBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.delete'),
        style: 'destructive',
        onPress: () => {
          void clearData();
        },
      },
    ]);
  };

  return (
    <SectionCard title={t('settings.developer')}>
      <View className="gap-3">
        <Button
          label={t('settings.loadDemo')}
          variant="secondary"
          icon="database-plus"
          onPress={confirmLoadDemo}
        />
        <Button
          label={t('settings.clearData')}
          variant="danger"
          icon="trash-can-outline"
          onPress={confirmClearData}
        />
      </View>
    </SectionCard>
  );
}
