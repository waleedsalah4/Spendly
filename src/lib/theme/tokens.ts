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
  dangerForeground: string;
  info: string;
  infoLight: string;

  /** Hero summary card (deep pine), its raised tiles, and its text. */
  hero: string;
  heroRaised: string;
  heroText: string;
  heroMuted: string;
  heroPositive: string;
  heroNegative: string;
  /** Warm gold coin accent for badges and highlights. */
  accent: string;
  /** Soft decorative glow inside the hero card. */
  heroGlow: string;
  /** Tint for soft shadows; matches the surface so shadows never look grey. */
  shadow: string;
};

export const lightColors: ThemeColors = {
  primary: '#0E7A63',
  primaryHover: '#0B6652',
  primaryLight: '#E2F3EE',
  primaryForeground: '#FFFFFF',

  bg: '#F4F9F8',
  surface: '#FFFFFF',
  surfaceRaised: '#EBF4F2',
  border: '#DDEAE6',
  borderStrong: '#C5D8D2',

  text: '#09362E',
  textMuted: '#4E6D66',
  textSubtle: '#55766F',

  success: '#0E7A63',
  successLight: '#E2F3EE',
  warning: '#8A5700',
  warningLight: '#FFF4D6',
  danger: '#B83E35',
  dangerLight: '#FBE9E7',
  dangerForeground: '#FFFFFF',
  info: '#0F4C41',
  infoLight: '#E4EEEC',

  hero: '#09362E',
  heroRaised: '#134C41',
  heroText: '#F4F9F8',
  heroMuted: '#A3BAB5',
  heroPositive: '#5EE0BE',
  heroNegative: '#FCA5A5',
  accent: '#F5A623',
  heroGlow: '#1FB594',
  shadow: '#09362E',
};

export const darkColors: ThemeColors = {
  primary: '#1FB594',
  primaryHover: '#3CD0AB',
  primaryLight: '#0B2520',
  primaryForeground: '#000000',

  bg: '#000000',
  surface: '#0A0F0E',
  surfaceRaised: '#111816',
  border: '#1A2421',
  borderStrong: '#26332F',

  text: '#F4F9F8',
  textMuted: '#8FA8A2',
  textSubtle: '#6E8A84',

  success: '#1FB594',
  successLight: '#0B2520',
  warning: '#FFC837',
  warningLight: '#211A08',
  danger: '#F87171',
  dangerLight: '#220F0F',
  dangerForeground: '#2A0B0B',
  info: '#8FA8A2',
  infoLight: '#111816',

  hero: '#0A0F0E',
  heroRaised: '#111D1A',
  heroText: '#F4F9F8',
  heroMuted: '#8FA8A2',
  heroPositive: '#5EE0BE',
  heroNegative: '#FCA5A5',
  accent: '#FFC837',
  heroGlow: '#1FB594',
  shadow: '#000000',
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
