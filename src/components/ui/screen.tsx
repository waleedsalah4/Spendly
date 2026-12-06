import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface ScreenProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  /** Optional control at the end of the title row (for example a search shortcut). */
  action?: ReactNode;
  /** Set false for screens that manage their own scrolling (e.g. calendars). */
  scroll?: boolean;
}

/**
 * Standard screen frame: safe top inset, padded content, localized title.
 * Layout uses logical edges only, so it mirrors automatically in RTL.
 */
export function Screen({ title, subtitle, children, action, scroll = true }: ScreenProps) {
  const colors = useThemeColors();

  const content = (
    <View
      style={{
        flex: scroll ? undefined : 1,
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.three,
        paddingBottom: Spacing.six,
        gap: Spacing.four,
      }}
    >
      <View style={{ gap: Spacing.half }}>
        <View className="flex-row items-center justify-between gap-3">
          <Text className="flex-1 text-3xl font-bold tracking-tight text-text">{title}</Text>
          {action ?? null}
        </View>
        {subtitle ? <Text className="text-sm font-medium text-text-muted">{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}
