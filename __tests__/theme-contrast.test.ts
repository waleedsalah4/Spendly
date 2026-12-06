import { describe, expect, it } from '@jest/globals';

import { darkColors, lightColors, type ThemeColors } from '@/lib/theme/tokens';

const AA_NORMAL_TEXT = 4.5;

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground: string, background: string): number {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function textPairs(colors: ThemeColors): { name: string; foreground: string; background: string }[] {
  return [
    { name: 'text on bg', foreground: colors.text, background: colors.bg },
    { name: 'text on surface', foreground: colors.text, background: colors.surface },
    { name: 'muted on bg', foreground: colors.textMuted, background: colors.bg },
    { name: 'muted on surface', foreground: colors.textMuted, background: colors.surface },
    { name: 'subtle on bg', foreground: colors.textSubtle, background: colors.bg },
    { name: 'subtle on surface', foreground: colors.textSubtle, background: colors.surface },
    { name: 'primary on primary-light', foreground: colors.primary, background: colors.primaryLight },
    {
      name: 'primary-foreground on primary',
      foreground: colors.primaryForeground,
      background: colors.primary,
    },
    { name: 'success on success-light', foreground: colors.success, background: colors.successLight },
    { name: 'warning on warning-light', foreground: colors.warning, background: colors.warningLight },
    { name: 'danger on danger-light', foreground: colors.danger, background: colors.dangerLight },
    {
      name: 'danger-foreground on danger',
      foreground: colors.dangerForeground,
      background: colors.danger,
    },
    { name: 'hero-text on hero', foreground: colors.heroText, background: colors.hero },
    { name: 'hero-muted on hero', foreground: colors.heroMuted, background: colors.hero },
    {
      name: 'hero-muted on hero-raised',
      foreground: colors.heroMuted,
      background: colors.heroRaised,
    },
    {
      name: 'hero-positive on hero-raised',
      foreground: colors.heroPositive,
      background: colors.heroRaised,
    },
    {
      name: 'hero-negative on hero-raised',
      foreground: colors.heroNegative,
      background: colors.heroRaised,
    },
    { name: 'accent on hero', foreground: colors.accent, background: colors.hero },
  ];
}

describe('theme contrast', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('keeps %s text pairs at WCAG AA', (_theme, colors) => {
    for (const pair of textPairs(colors)) {
      expect({
        pair: pair.name,
        passes: contrast(pair.foreground, pair.background) >= AA_NORMAL_TEXT,
      }).toEqual({ pair: pair.name, passes: true });
    }
  });
});
