import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Icon, type IconName } from './icon';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <View className="items-center gap-3 py-6">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-surface-raised">
        <Icon name={icon} size={26} />
      </View>
      <View className="gap-1">
        <Text className="text-center text-base font-semibold text-text">{title}</Text>
        <Text className="text-center text-sm text-text-muted">{body}</Text>
      </View>
      {action}
    </View>
  );
}
