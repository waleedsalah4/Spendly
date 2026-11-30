import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

import { softShadow } from '@/lib/theme/shadows';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface CardProps extends PropsWithChildren {
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  const colors = useThemeColors();

  return (
    <View
      className={`rounded-3xl border border-border bg-surface p-5 ${className}`}
      style={softShadow(colors.shadow)}
    >
      {children}
    </View>
  );
}
