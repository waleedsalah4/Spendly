import { Image } from 'expo-image';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { useDirection } from '@/hooks/use-direction';
import { lightColors } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

const AUTO_DISMISS_MS = 2500;

interface WelcomeScreenProps {
  onDone: () => void;
}

/**
 * One-time first-launch welcome (phase 9.4b). The native splash stays visible
 * until settings hydrate, then this screen takes over for a short brand moment.
 * It auto-dismisses after 2.5 seconds, but the button makes the exit explicit
 * and accessible. The owner can replay it from About in development only.
 */
export function WelcomeScreen({ onDone }: WelcomeScreenProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const direction = useDirection();

  useEffect(() => {
    const timer = setTimeout(onDone, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={{ flex: 1, backgroundColor: lightColors.hero }}
      accessibilityViewIsModal
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 280,
          height: 280,
          borderRadius: 140,
          end: -90,
          top: -80,
          backgroundColor: lightColors.accent,
          opacity: 0.14,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 240,
          height: 240,
          borderRadius: 120,
          start: -90,
          bottom: -70,
          backgroundColor: lightColors.heroGlow,
          opacity: 0.16,
        }}
      />

      <View className="flex-1 items-center justify-center px-8">
        <Image
          source={require('@/assets/images/splash-icon.png')}
          style={{ width: 196, height: 196 }}
          contentFit="contain"
          accessible={false}
        />

        <Text className="mt-5 text-4xl font-bold text-hero-text">{t('app.name')}</Text>
        <Text className="mt-2 text-center text-base text-hero-muted">{t('app.tagline')}</Text>

        <View
          className="mt-8 flex-row items-center gap-2 rounded-full px-4 py-2"
          style={{ backgroundColor: lightColors.heroRaised }}
        >
          <Icon name="shield-lock-outline" size={16} color={colors.heroPositive} />
          <Text className="text-xs font-semibold text-hero-text">{t('welcome.localTitle')}</Text>
        </View>
        <Text className="mt-2 max-w-xs text-center text-xs text-hero-muted">
          {t('welcome.localBody')}
        </Text>
      </View>

      <View className="px-8 pb-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('welcome.start')}
          onPress={onDone}
          className="flex-row items-center justify-center gap-2 rounded-2xl bg-hero-text px-6 py-4"
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
          <Text className="text-base font-semibold text-hero">{t('welcome.start')}</Text>
          <Icon
            name={direction === 'rtl' ? 'arrow-left' : 'arrow-right'}
            size={18}
            color={colors.hero}
          />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
