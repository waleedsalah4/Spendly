/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readFileSync, readdirSync } from 'fs';
import { join, relative, sep } from 'path';

const SRC = join(__dirname, '..', 'src');

/**
 * `I18nManager` is allowed only where the direction is applied or where a
 * physical previous/next position is deliberately fixed in both languages.
 */
const ALLOWED_I18N_MANAGER = new Set([
  'lib/i18n/index.ts',
  'hooks/use-direction.ts',
  'app/_layout.tsx',
  'components/ui/period-navigator.tsx',
  'features/day/day-navigator.tsx',
]);

const PHYSICAL_DIRECTION = [
  { name: 'marginLeft', pattern: /\bmarginLeft\b/ },
  { name: 'marginRight', pattern: /\bmarginRight\b/ },
  { name: 'paddingLeft', pattern: /\bpaddingLeft\b/ },
  { name: 'paddingRight', pattern: /\bpaddingRight\b/ },
  { name: 'borderLeftWidth', pattern: /\bborderLeftWidth\b/ },
  { name: 'borderRightWidth', pattern: /\bborderRightWidth\b/ },
  { name: 'textAlign left/right', pattern: /textAlign:\s*['"](left|right)['"]/ },
  { name: 'row-reverse', pattern: /flexDirection:\s*['"]row-reverse['"]/ },
  { name: 'physical left/right style', pattern: /(?:^|[\s,{])(left|right):\s/m },
];

function listSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) return listSources(fullPath);
    return /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

const sources = listSources(SRC).map((file) => ({
  path: relative(SRC, file).split(sep).join('/'),
  content: readFileSync(file, 'utf8'),
}));

describe('RTL source guard', () => {
  it('uses logical layout instead of physical left/right props', () => {
    const offenders: string[] = [];

    for (const source of sources) {
      for (const rule of PHYSICAL_DIRECTION) {
        if (rule.pattern.test(source.content)) {
          offenders.push(`${source.path}: ${rule.name}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('reads I18nManager only in the direction infrastructure and fixed navigators', () => {
    const offenders = sources
      .filter(
        (source) =>
          source.content.includes('I18nManager') && !ALLOWED_I18N_MANAGER.has(source.path),
      )
      .map((source) => source.path);

    expect(offenders).toEqual([]);
  });
});
