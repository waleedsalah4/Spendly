import { describe, expect, it } from '@jest/globals';

import {
  generateDue,
  type GeneratedRecurringEntry,
  type RecurringRuleSource,
} from '@/domain/recurrence';

function rule(overrides: Partial<RecurringRuleSource> = {}): RecurringRuleSource {
  return {
    id: 1,
    kind: 'expense',
    amountMinor: 500_000,
    description: 'Rent',
    categoryId: 3,
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-01-31',
    endDate: null,
    lastGenerated: null,
    active: true,
    ...overrides,
  };
}

/** The last generated date per rule, exactly as phase 7.3 stores it. */
function advance(
  rules: RecurringRuleSource[],
  entries: GeneratedRecurringEntry[],
): RecurringRuleSource[] {
  const lastByRule = new Map<number, string>();
  for (const entry of entries) {
    const previous = lastByRule.get(entry.ruleId);
    if (!previous || entry.date > previous) lastByRule.set(entry.ruleId, entry.date);
  }

  return rules.map((current) => ({
    ...current,
    lastGenerated: lastByRule.get(current.id) ?? current.lastGenerated,
  }));
}

describe('generateDue', () => {
  it('turns each occurrence into an entry that copies the rule fields', () => {
    const generated = generateDue([rule()], '2026-03-31');

    expect(generated).toEqual([
      {
        ruleId: 1,
        kind: 'expense',
        amountMinor: 500_000,
        description: 'Rent',
        categoryId: 3,
        date: '2026-01-31',
      },
      {
        ruleId: 1,
        kind: 'expense',
        amountMinor: 500_000,
        description: 'Rent',
        categoryId: 3,
        date: '2026-02-28',
      },
      {
        ruleId: 1,
        kind: 'expense',
        amountMinor: 500_000,
        description: 'Rent',
        categoryId: 3,
        date: '2026-03-31',
      },
    ]);
  });

  it('generates nothing for an inactive, future, or finished rule', () => {
    expect(generateDue([rule({ active: false })], '2026-12-31')).toEqual([]);
    expect(generateDue([rule({ startDate: '2027-01-01' })], '2026-12-31')).toEqual([]);
    expect(generateDue([rule({ endDate: '2026-02-15' })], '2026-12-31')).toEqual([
      expect.objectContaining({ date: '2026-01-31' }),
    ]);
  });

  it('starts after the stored last generated date, never at it', () => {
    const generated = generateDue([rule({ lastGenerated: '2026-02-28' })], '2026-04-30');

    expect(generated.map((entry) => entry.date)).toEqual(['2026-03-31', '2026-04-30']);
  });

  it('fills a multi-year gap without skipping a month', () => {
    const generated = generateDue([rule({ startDate: '2024-01-31' })], '2026-12-31');

    expect(generated).toHaveLength(36);
    expect(generated[0]?.date).toBe('2024-01-31');
    expect(generated[1]?.date).toBe('2024-02-29'); // leap February, back to the 31st next
    expect(generated[2]?.date).toBe('2024-03-31');
    expect(generated[generated.length - 1]?.date).toBe('2026-12-31');
    expect(new Set(generated.map((entry) => entry.date)).size).toBe(36);
  });

  it('respects a rule end date in a long gap', () => {
    const yearly = rule({
      frequency: 'yearly',
      startDate: '2024-02-29',
      endDate: '2027-12-31',
    });

    expect(generateDue([yearly], '2030-12-31').map((entry) => entry.date)).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
    ]);
  });

  it('orders entries by date, then by rule id, and keeps every rule', () => {
    const rules = [
      rule({ id: 2, description: 'Salary', kind: 'income', startDate: '2026-01-01' }),
      rule({ id: 1, description: 'Rent', startDate: '2026-01-01' }),
      rule({ id: 3, description: 'Internet', startDate: '2026-01-15' }),
    ];

    const generated = generateDue(rules, '2026-01-31');

    expect(generated.map((entry) => [entry.date, entry.ruleId])).toEqual([
      ['2026-01-01', 1],
      ['2026-01-01', 2],
      ['2026-01-15', 3],
    ]);
    expect(generated[1]).toMatchObject({ kind: 'income', description: 'Salary' });
  });

  it('generates every date when a rule has never generated anything', () => {
    const weekly = rule({
      frequency: 'weekly',
      interval: 2,
      startDate: '2026-12-01',
      description: 'Cleaning',
    });

    expect(generateDue([weekly], '2026-12-31').map((entry) => entry.date)).toEqual([
      '2026-12-01',
      '2026-12-15',
      '2026-12-29',
    ]);
  });

  it('returns nothing once last_generated has reached the up-to date', () => {
    expect(generateDue([rule({ lastGenerated: '2026-03-31' })], '2026-03-31')).toEqual([]);
    expect(generateDue([rule({ lastGenerated: '2026-12-31' })], '2026-03-31')).toEqual([]);
  });

  it('is idempotent once each rule last_generated is advanced by the caller', () => {
    const rules = [
      rule(),
      rule({
        id: 2,
        kind: 'income',
        description: 'Salary',
        frequency: 'weekly',
        startDate: '2026-01-05',
      }),
    ];

    const first = generateDue(rules, '2026-03-31');
    expect(first.length).toBeGreaterThan(0);

    const advanced = advance(rules, first);
    expect(generateDue(advanced, '2026-03-31')).toEqual([]);

    // Running again on the same unchanged input is deterministic as well.
    expect(generateDue(rules, '2026-03-31')).toEqual(first);
  });

  it('does not mutate the rules it receives', () => {
    const original = [rule()];
    const snapshot = JSON.parse(JSON.stringify(original)) as RecurringRuleSource[];

    generateDue(original, '2026-03-31');

    expect(original).toEqual(snapshot);
  });
});
