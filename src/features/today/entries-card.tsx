import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import type { TransactionListItem } from '@/features/transactions/hooks';
import { useDirection } from '@/hooks/use-direction';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { EntryRow } from './entry-row';

interface EntriesCardProps {
  entries: TransactionListItem[];
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onSelectEntry: (id: number) => void;
  /** Defaults to Today's copy; the day view passes its own heading and empty state. */
  title?: string;
  emptyTitle?: string;
  emptyBody?: string;
  /** Optional footer link, e.g. Today → the full day view. */
  actionLabel?: string;
  onPressAction?: () => void;
  /** Show each entry's date, for lists that span several days (custom range). */
  showDate?: boolean;
}

/** A day's entries: count header, loading/empty states, entry rows, optional link. */
export function EntriesCard({
  entries,
  isPending,
  isError = false,
  onRetry,
  onSelectEntry,
  title,
  emptyTitle,
  emptyBody,
  actionLabel,
  onPressAction,
  showDate,
}: EntriesCardProps) {
  const { t } = useTranslation();
  const direction = useDirection();
  const colors = useThemeColors();
  const hasAction = Boolean(actionLabel && onPressAction);

  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-text">{title ?? t('home.recent')}</Text>
        <Text className="text-xs text-text-muted">
          {t('common.entries', { count: entries.length })}
        </Text>
      </View>

      {isPending ? (
        <Text className="py-4 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      ) : isError ? (
        <ErrorState onRetry={onRetry} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon="receipt-text-outline"
          title={emptyTitle ?? t('home.emptyTitle')}
          body={emptyBody ?? t('home.emptyBody')}
        />
      ) : (
        entries.map((entry) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            showDate={showDate}
            onPress={() => onSelectEntry(entry.id)}
          />
        ))
      )}

      {hasAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onPressAction}
          className="mt-1 flex-row items-center justify-end gap-1 border-t border-border pt-3"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text className="text-sm font-medium text-primary">{actionLabel}</Text>
          <Icon
            name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
            size={16}
            color={colors.primary}
          />
        </Pressable>
      ) : null}
    </Card>
  );
}
