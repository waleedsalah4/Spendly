import { describe, expect, it } from '@jest/globals';

import { matchesSearchText, summarizeSearchResults } from '@/domain/search';

describe('matchesSearchText', () => {
  it('matches description text across Arabic spelling variants', () => {
    expect(matchesSearchText(['قهوة عربية'], 'قهوه')).toBe(true);
    expect(matchesSearchText(['فاتورة المياه'], 'مياه')).toBe(true);
  });

  it('matches the note when the description does not', () => {
    expect(matchesSearchText(['Taxi', 'قهوة مع صديق'], 'قهوه')).toBe(true);
  });

  it('matches a tag name and ignores Latin case', () => {
    expect(matchesSearchText(['Taxi', null, 'Work'], 'work')).toBe(true);
  });

  it('treats an empty, whitespace-only, or missing query as a match', () => {
    expect(matchesSearchText(['Taxi'], '')).toBe(true);
    expect(matchesSearchText(['Taxi'], '   ')).toBe(true);
    expect(matchesSearchText([null], undefined)).toBe(true);
  });

  it('returns false when no field contains the query', () => {
    expect(matchesSearchText(['Taxi', null], 'قهوه')).toBe(false);
    expect(matchesSearchText([null, undefined, ''], 'anything')).toBe(false);
  });
});

describe('summarizeSearchResults', () => {
  it('splits expense and income and counts every match', () => {
    const totals = summarizeSearchResults([
      { kind: 'expense', amountMinor: 1000 },
      { kind: 'expense', amountMinor: 500 },
      { kind: 'income', amountMinor: 3000 },
    ]);

    expect(totals).toEqual({ expenseMinor: 1500, incomeMinor: 3000, count: 3 });
  });

  it('returns zeros for an empty result', () => {
    expect(summarizeSearchResults([])).toEqual({ expenseMinor: 0, incomeMinor: 0, count: 0 });
  });
});
