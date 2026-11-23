import '@/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { Suspense, useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DATABASE_NAME, initializeDatabase } from '@/db';
import i18n, { initI18n } from '@/lib/i18n';
import { queryClient } from '@/lib/query-client';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useSettingsStore } from '@/stores/settings-store';

// i18n must be ready before the first render (language + RTL direction) and
// before the database seeds default categories in the active language.
initI18n();
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Surfaced by Expo Router when rendering (or database start-up) throws.
export { AppErrorBoundary as ErrorBoundary } from '@/components/error-boundary';

export default function RootLayout() {
  const hydratePreferences = usePreferencesStore((state) => state.hydrate);
  const preferencesReady = usePreferencesStore((state) => state.hydrated);

  useEffect(() => {
    void hydratePreferences();
  }, [hydratePreferences]);

  // The native splash stays visible until preferences *and* the database are
  // ready, so the first paint already has the right theme, language and data.
  if (!preferencesReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <I18nextProvider i18n={i18n}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <Suspense fallback={null}>
              <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase} useSuspense>
                <AppShell />
              </SQLiteProvider>
            </Suspense>
          </QueryClientProvider>
        </SafeAreaProvider>
      </I18nextProvider>
    </GestureHandlerRootView>
  );
}

function AppShell() {
  const db = useSQLiteContext();
  const hydrateSettings = useSettingsStore((state) => state.hydrate);
  const settingsReady = useSettingsStore((state) => state.hydrated);
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();

  useEffect(() => {
    void hydrateSettings(db);
  }, [db, hydrateSettings]);

  useEffect(() => {
    if (settingsReady) void SplashScreen.hideAsync().catch(() => undefined);
  }, [settingsReady]);

  if (!settingsReady) return null;

  return (
    <>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {/* The navigator paints its own scene background; without it the app
          flashes white between screens in dark mode. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(app)" />
        <Stack.Screen
          name="entry"
          options={{
            presentation: 'modal',
            headerShown: true,
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
          }}
        />
        <Stack.Screen
          name="day/[date]"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
          }}
        />
      </Stack>
    </>
  );
}
