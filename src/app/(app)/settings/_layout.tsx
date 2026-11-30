import { Stack } from 'expo-router';

import { useThemeColors } from '@/lib/theme/use-theme-colors';

/** Settings is a small stack: the root is the grouped list, each row opens its own page. */
export default function SettingsLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
