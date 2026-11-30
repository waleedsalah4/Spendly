import type { PropsWithChildren } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface ScreenProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  /** Set false for screens that manage their own scrolling (e.g. calendars). */
  scroll?: boolean;
}

/**
 * Standard screen frame: safe top inset, padded content, localized title.
 * Layout uses logical edges only, so it mirrors automatically in RTL.
 */
export function Screen({ title, subtitle, children, scroll = true }: ScreenProps) {
  const colors = useThemeColors();

  const content = (
    <View
      style={{
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.three,
        paddingBottom: Spacing.six,
        gap: Spacing.four,
      }}
    >
      <View style={{ gap: Spacing.half }}>
        <Text className="text-3xl font-bold tracking-tight text-text">{title}</Text>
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
