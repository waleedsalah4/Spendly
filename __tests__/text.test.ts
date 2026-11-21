import { describe, expect, it } from '@jest/globals';

import { matchesSearch, normalizeForSearch } from '@/domain/text';

describe('normalizeForSearch', () => {
  it('strips tashkeel and tatweel', () => {
    expect(normalizeForSearch('قَهْــوَة')).toBe('قهوه');
  });

  it('unifies alef variants, ya, and ta marbuta', () => {
    expect(normalizeForSearch('أحمد إبراهيم آمال')).toBe('احمد ابراهيم امال');
    expect(normalizeForSearch('مصطفى')).toBe('مصطفي');
    expect(normalizeForSearch('قهوة')).toBe('قهوه');
  });

  it('lowercases and collapses whitespace without touching stored text', () => {
    expect(normalizeForSearch('  Coffee   SHOP ')).toBe('coffee shop');
  });
});

describe('matchesSearch', () => {
  it('matches across Arabic spelling variants', () => {
    expect(matchesSearch('فاتورة المياه', 'مياه')).toBe(true);
    expect(matchesSearch('فاتورة المياه', 'شاي')).toBe(false);
    expect(matchesSearch('قهوة', 'قهوه')).toBe(true);
  });

  it('treats an empty needle as a match', () => {
    expect(matchesSearch('anything', '')).toBe(true);
  });
});
