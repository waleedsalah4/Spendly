import type { ErrorBoundaryProps } from 'expo-router';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import i18n from '@/lib/i18n';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

/**
 * Expo Router's error screen. The root layout normally supplies the i18n
 * provider, but the boundary is reached exactly when that tree failed — most
 * likely a database error on startup — so it re-provides the shared instance.
 */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <BoundaryContent error={error} retry={retry} />
    </I18nextProvider>
  );
}

function BoundaryContent({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          gap: Spacing.three,
          padding: Spacing.four,
        }}
      >
        <Text className="text-2xl font-bold text-text">{t('common.error')}</Text>
        <Text className="text-sm text-text-muted">{t('errors.startup')}</Text>
        {__DEV__ ? (
          <Text className="text-xs text-text-subtle" selectable>
            {error.message}
          </Text>
        ) : null}
        <Button
          label={t('common.retry')}
          icon="refresh"
          onPress={() => {
            void retry();
          }}
        />
      </ScrollView>
    </View>
  );
}
