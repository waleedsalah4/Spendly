import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { Icon, type IconName } from './icon';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  const colors = useThemeColors();

  return (
    <View className="items-center gap-3 py-6">
      <View className="h-16 w-16 items-center justify-center rounded-3xl bg-primary-light">
        <Icon name={icon} size={28} color={colors.primary} />
      </View>
      <View className="gap-1">
        <Text className="text-center text-base font-semibold text-text">{title}</Text>
        <Text className="text-center text-sm text-text-muted">{body}</Text>
      </View>
      {action}
    </View>
  );
}
