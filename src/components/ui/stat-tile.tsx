import { Text, View } from 'react-native';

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

/** Flat raised tile for figures inside a card; no nested border. */
export function StatTile({ label, value, tone = 'default' }: StatTileProps) {
  return (
    <View className="flex-1 gap-1 rounded-2xl bg-surface-raised p-4">
      <Text className="text-xs font-medium text-text-muted">{label}</Text>
      <Text className={`text-lg font-bold ${TONE[tone]}`} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <View className="flex-row gap-3">{children}</View>;
}
