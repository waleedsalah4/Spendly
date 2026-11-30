import type { PropsWithChildren } from 'react';
import { ScrollView } from 'react-native';

import { useThemeColors } from '@/lib/theme/use-theme-colors';

/** Scrollable body for a single settings page. The native header carries the title. */
export function SettingsPage({ children }: PropsWithChildren) {
  const colors = useThemeColors();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 24, paddingBottom: 64, gap: 16 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
