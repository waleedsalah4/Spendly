import '@/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { Suspense, useCallback, useEffect, type PropsWithChildren } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DATABASE_NAME, initializeDatabase } from '@/db';
import { WelcomeScreen } from '@/features/onboarding/welcome-screen';
import { useRecurringGeneration } from '@/features/recurring/hooks';
import { useDailyReminderScheduler } from '@/features/settings/reminder-hooks';
import { useDirection } from '@/hooks/use-direction';
import i18n, { initI18n, type Direction } from '@/lib/i18n';
import { queryClient } from '@/lib/query-client';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { configureReminderNotificationHandler } from '@/services/reminders';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useSettingsStore } from '@/stores/settings-store';

// i18n must be ready before the first render (language + RTL direction) and
// before the database seeds default categories in the active language.
initI18n();
configureReminderNotificationHandler();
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
  const hasOnboarded = usePreferencesStore((state) => state.hasOnboarded);
  const markOnboarded = usePreferencesStore((state) => state.markOnboarded);
  const direction = useDirection();
  const colors = useThemeColors();
  const { colorScheme } = useColorScheme();

  useRecurringGeneration();
  useDailyReminderScheduler();

  const completeOnboarding = useCallback(() => {
    void markOnboarded();
  }, [markOnboarded]);

  useEffect(() => {
    void hydrateSettings(db);
  }, [db, hydrateSettings]);

  useEffect(() => {
    if (settingsReady) void SplashScreen.hideAsync().catch(() => undefined);
  }, [settingsReady]);

  if (!settingsReady) return null;

  if (!hasOnboarded) {
    return (
      <DirectionRoot direction={direction}>
        <StatusBar style="light" />
        <WelcomeScreen onDone={completeOnboarding} />
      </DirectionRoot>
    );
  }

  return (
    <DirectionRoot direction={direction}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {/* The navigator paints its own scene background; without it the app
          flashes white between screens in dark mode. */}
      {/* Navigation direction follows the selected locale immediately, even
          before the native content direction is applied by a reload. */}
      <LocaleProvider direction={direction}>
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
            name="budget-form"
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
          <Stack.Screen
            name="search"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.text,
            }}
          />
        </Stack>
      </LocaleProvider>
    </DirectionRoot>
  );
}

/**
 * On the web the native `I18nManager` does not exist: react-native-web mirrors
 * the DOM from a `dir` attribute on the root view. React Native's types only
 * describe native props, so the web-only attribute is passed through a spread.
 * Native platforms already mirror themselves through `I18nManager`.
 */
function DirectionRoot({ direction, children }: PropsWithChildren<{ direction: Direction }>) {
  if (Platform.OS !== 'web') return <>{children}</>;

  return (
    <View style={{ flex: 1 }} {...({ dir: direction } as { dir: Direction })}>
      {children}
    </View>
  );
}
