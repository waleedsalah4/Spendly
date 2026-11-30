import { Platform, type ViewStyle } from 'react-native';

/**
 * Soft, tinted shadow for raised surfaces. `strength` scales blur, offset and
 * elevation together (1 = cards, 2 = hero/primary actions). The colour should
 * come from `ThemeColors.shadow` so shadows match the palette, not pure grey.
 */
export function softShadow(color: string, strength = 1): ViewStyle {
  if (Platform.OS === 'web') {
    return {
      boxShadow: `0px ${4 * strength}px ${16 * strength}px ${color}26`,
    } as ViewStyle;
  }

  return {
    shadowColor: color,
    shadowOpacity: 0.1,
    shadowRadius: 16 * strength,
    shadowOffset: { width: 0, height: 6 * strength },
    elevation: 3 * strength,
  };
}
