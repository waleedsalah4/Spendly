import { useColorScheme } from 'nativewind';

import { darkColors, lightColors, type ThemeColors } from './tokens';

/**
 * Raw token values for the active scheme. Use ONLY where a `className` can't
 * reach — RN props that take a color string (placeholderTextColor, ActivityIndicator
 * color, StatusBar, navigation theme). Everything else should stay in classes.
 */
export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return colorScheme === 'dark' ? darkColors : lightColors;
}
