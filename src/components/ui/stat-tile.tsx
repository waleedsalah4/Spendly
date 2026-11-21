import { Text, View } from 'react-native';

import { Card } from './card';

interface StatTileProps {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'danger';
}

const TONE: Record<NonNullable<StatTileProps['tone']>, string> = {
  default: 'text-text',
  success: 'text-success',
  danger: 'text-danger',
};

export function StatTile({ label, value, tone = 'default' }: StatTileProps) {
  return (
    <Card className="flex-1 gap-1 p-3">
      <Text className="text-xs text-text-muted">{label}</Text>
      <Text className={`text-lg font-semibold ${TONE[tone]}`} numberOfLines={1}>
        {value}
      </Text>
    </Card>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <View className="flex-row gap-3">{children}</View>;
}
