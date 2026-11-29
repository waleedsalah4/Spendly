import { describe, expect, it } from '@jest/globals';

import ar from '@/messages/ar.json';
import en from '@/messages/en.json';

type Resource = { [key: string]: string | Resource };

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function flatten(
  value: Resource,
  prefix = '',
  out = new Map<string, string>(),
): Map<string, string> {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') {
      out.set(path, child);
    } else {
      flatten(child, path, out);
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((match) => match[1]).sort();
}

const english = flatten(en as Resource);
const arabic = flatten(ar as Resource);

/**
 * Guards the EN/AR resources as a pair. Arabic legitimately adds dual/few/many
 * plural keys, but no English key may go missing, and non-plural sentences must
 * interpolate the same values so a translation cannot silently drop one.
 */
describe('translation resources', () => {
  it('translates every English key', () => {
    expect([...english.keys()].filter((key) => !arabic.has(key))).toEqual([]);
  });

  it('adds only Arabic plural variants on top of the English keys', () => {
    const extra = [...arabic.keys()].filter((key) => !english.has(key));
    for (const key of extra) {
      expect(key).toMatch(/_(two|few|many)$/);
      const base = key.replace(PLURAL_SUFFIX, '');
      expect(english.has(`${base}_other`)).toBe(true);
    }
  });

  it('keeps interpolation placeholders in sync', () => {
    for (const [key, text] of english) {
      if (PLURAL_SUFFIX.test(key)) continue;
      expect({ key, placeholders: placeholders(arabic.get(key) ?? '') }).toEqual({
        key,
        placeholders: placeholders(text),
      });
    }
  });
});
