import type { PropsWithChildren } from 'react';
import { Text, View } from 'react-native';

interface CardProps extends PropsWithChildren {
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <View className={`rounded-3xl border border-border bg-surface p-4 ${className}`}>
      {children}
    </View>
  );
}

interface SectionCardProps extends CardProps {
  title: string;
}

/** Card with a small heading — the standard container for settings sections. */
export function SectionCard({ title, children, className = '' }: SectionCardProps) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-xs font-semibold uppercase tracking-wide text-text-muted">
        {title}
      </Text>
      <Card className={className}>{children}</Card>
    </View>
  );
}
