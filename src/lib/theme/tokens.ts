import { Platform } from 'react-native';

export type ThemeColors = {
  primary: string;
  primaryHover: string;
  primaryLight: string;
  primaryForeground: string;

  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;

  text: string;
  textMuted: string;
  textSubtle: string;

  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  danger: string;
  dangerLight: string;
  info: string;
  infoLight: string;
};

export const lightColors: ThemeColors = {
  primary: '#2563eb',
  primaryHover: '#1d4ed8',
  primaryLight: '#eff6ff',
  primaryForeground: '#ffffff',

  bg: '#f8fafc',
  surface: '#ffffff',
  surfaceRaised: '#f1f5f9',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',

  text: '#0f172a',
  textMuted: '#64748b',
  textSubtle: '#94a3b8',

  success: '#15803d',
  successLight: '#f0fdf4',
  warning: '#b45309',
  warningLight: '#fffbeb',
  danger: '#b91c1c',
  dangerLight: '#fef2f2',
  info: '#0e7490',
  infoLight: '#ecfeff',
};

export const darkColors: ThemeColors = {
  primary: '#3b82f6',
  primaryHover: '#2563eb',
  primaryLight: '#172554',
  primaryForeground: '#ffffff',

  bg: '#0f172a',
  surface: '#1e293b',
  surfaceRaised: '#334155',
  border: '#334155',
  borderStrong: '#475569',

  text: '#f1f5f9',
  textMuted: '#94a3b8',
  textSubtle: '#64748b',

  success: '#22c55e',
  successLight: '#052e16',
  warning: '#f59e0b',
  warningLight: '#1c0a00',
  danger: '#ef4444',
  dangerLight: '#1c0606',
  info: '#22d3ee',
  infoLight: '#0c1f23',
};

/** Radii scale (px) — matches globals.css --radius-*; default is `md` (8px). */
export const radii = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 24,
  '3xl': 28,
  '4xl': 32,
} as const;

export const themes = { light: lightColors, dark: darkColors } as const;
export type ThemeName = keyof typeof themes;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
