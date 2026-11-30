import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { Button } from './button';
import { Icon } from './icon';

interface ErrorStateProps {
  /** Already-translated heading; defaults to the generic error string. */
  title?: string;
  /** Already-translated detail; defaults to the generic read-failure hint. */
  body?: string;
  onRetry?: () => void;
  /** One line for use inside a summary card. */
  compact?: boolean;
  /** Use the light hero palette when the compact block sits on a `HeroCard`. */
  tone?: 'default' | 'onHero';
}

/**
 * Shared read-failure block (phase 2.12). Queries that fail must not render as
 * zeros or empty lists, so screens pass `isError` + `onRetry` and show this
 * instead. All copy still comes from the translation files.
 */
export function ErrorState({
  title,
  body,
  onRetry,
  compact = false,
  tone = 'default',
}: ErrorStateProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const heading = title ?? t('common.error');
  const onHero = tone === 'onHero';

  if (compact) {
    return (
      <View className="flex-row items-center justify-between gap-3">
        <Text className={`flex-1 text-sm ${onHero ? 'text-hero-text' : 'text-danger'}`}>
          {heading}
        </Text>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.retry')}
            hitSlop={8}
            onPress={onRetry}
            className="flex-row items-center gap-1"
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Icon name="refresh" size={16} color={onHero ? colors.accent : colors.primary} />
            <Text className={`text-sm font-medium ${onHero ? 'text-accent' : 'text-primary'}`}>
              {t('common.retry')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View className="items-center gap-3 py-6">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-surface-raised">
        <Icon name="alert-circle-outline" size={26} />
      </View>
      <View className="gap-1">
        <Text className="text-center text-base font-semibold text-text">{heading}</Text>
        <Text className="text-center text-sm text-text-muted">{body ?? t('common.errorBody')}</Text>
      </View>
      {onRetry ? (
        <Button label={t('common.retry')} variant="secondary" icon="refresh" onPress={onRetry} />
      ) : null}
    </View>
  );
}
