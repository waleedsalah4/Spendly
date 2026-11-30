import type { PropsWithChildren } from 'react';
import { Text, View } from 'react-native';

import { softShadow } from '@/lib/theme/shadows';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

/**
 * Premium headline surface: deep pine with two soft glows (gold and jade).
 * The glows are plain absolutely positioned circles, so there is no gradient
 * dependency. Text inside must use the `hero-*` classes for contrast.
 */
export function HeroCard({ children, className = '' }: PropsWithChildren<{ className?: string }>) {
  const colors = useThemeColors();

  return (
    <View
      className={`bg-hero overflow-hidden rounded-3xl p-6 ${className}`}
      style={softShadow(colors.shadow, 2)}
    >
      <View
        style={{
          position: 'absolute',
          width: 200,
          height: 200,
          borderRadius: 100,
          end: -70,
          top: -90,
          backgroundColor: colors.accent,
          opacity: 0.12,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: 180,
          height: 180,
          borderRadius: 90,
          start: -80,
          bottom: -100,
          backgroundColor: colors.heroGlow,
          opacity: 0.16,
        }}
      />
      {children}
    </View>
  );
}

const TONE = {
  default: 'text-hero-text',
  positive: 'text-hero-positive',
  negative: 'text-hero-negative',
} as const;

interface HeroStatProps {
  label: string;
  value: string;
  tone?: keyof typeof TONE;
}

/** Translucent tile inside a `HeroCard` for income, net and similar figures. */
export function HeroStat({ label, value, tone = 'default' }: HeroStatProps) {
  return (
    <View className="bg-hero-raised flex-1 gap-1 rounded-2xl p-4">
      <Text className="text-hero-muted text-xs font-medium">{label}</Text>
      <Text className={`text-lg font-bold ${TONE[tone]}`} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}
