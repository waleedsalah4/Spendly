import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_SETTINGS, readAppSettings, updateSetting } from '@/services/settings';

/**
 * Minimal in-memory stand-in for the two repository statements the service
 * uses. The repository itself is exercised through the service, so the test
 * asserts behaviour, not SQL text.
 */
class FakeDatabase {
  readonly rows = new Map<string, string>();

  async getAllAsync<T>(sql: string): Promise<T[]> {
    if (!/FROM settings/.test(sql)) throw new Error(`Unexpected query: ${sql}`);
    return [...this.rows].map(([key, value]) => ({ key, value })) as T[];
  }

  async runAsync(sql: string, ...params: unknown[]): Promise<{ changes: number }> {
    if (!/INSERT INTO settings/.test(sql)) throw new Error(`Unexpected statement: ${sql}`);
    const [key, value] = params as [string, string];
    this.rows.set(key, value);
    return { changes: 1 };
  }
}

function setup() {
  const fake = new FakeDatabase();
  return { fake, db: fake as unknown as SQLiteDatabase };
}

describe('readAppSettings', () => {
  it('returns the documented defaults when nothing is stored', async () => {
    const { db } = setup();
    await expect(readAppSettings(db)).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it('reads valid stored values', async () => {
    const { fake, db } = setup();
    fake.rows.set('monthStartDay', '25');
    fake.rows.set('weekStartDay', '0');
    fake.rows.set('digitStyle', '"arabic_indic"');
    fake.rows.set('budgetNearLimitPercent', '90');
    fake.rows.set('reminderEnabled', 'true');
    fake.rows.set('reminderTime', '"07:30"');
    fake.rows.set('lastBackupAt', '"2026-11-01T10:00:00.000Z"');

    await expect(readAppSettings(db)).resolves.toEqual({
      currency: 'EGP',
      monthStartDay: 25,
      weekStartDay: 0,
      digitStyle: 'arabic_indic',
      budgetNearLimitPercent: 90,
      reminderEnabled: true,
      reminderTime: '07:30',
      lastBackupAt: '2026-11-01T10:00:00.000Z',
    });
  });

  it('falls back per key instead of failing the whole read', async () => {
    const { fake, db } = setup();
    fake.rows.set('monthStartDay', '99'); // out of range
    fake.rows.set('weekStartDay', 'not-a-number');
    fake.rows.set('digitStyle', '"roman"');
    fake.rows.set('reminderTime', '"25:00"');
    fake.rows.set('budgetNearLimitPercent', '50'); // valid, must survive

    const settings = await readAppSettings(db);

    expect(settings.monthStartDay).toBe(DEFAULT_SETTINGS.monthStartDay);
    expect(settings.weekStartDay).toBe(DEFAULT_SETTINGS.weekStartDay);
    expect(settings.digitStyle).toBe(DEFAULT_SETTINGS.digitStyle);
    expect(settings.reminderTime).toBeNull();
    expect(settings.budgetNearLimitPercent).toBe(50);
  });

  it('treats a non-JSON row as invalid', async () => {
    const { fake, db } = setup();
    fake.rows.set('monthStartDay', '25,5'); // not valid JSON

    await expect(readAppSettings(db)).resolves.toEqual(DEFAULT_SETTINGS);
  });
});

describe('updateSetting', () => {
  it('validates, persists JSON, and reports success', async () => {
    const { fake, db } = setup();

    const result = await updateSetting(db, 'monthStartDay', 15);

    expect(result).toEqual({ ok: true, key: 'monthStartDay', value: 15 });
    expect(fake.rows.get('monthStartDay')).toBe('15');
    await expect(readAppSettings(db)).resolves.toMatchObject({ monthStartDay: 15 });
  });

  it('accepts a valid time and rejects an invalid one', async () => {
    const { fake, db } = setup();

    await expect(updateSetting(db, 'reminderTime', '07:05')).resolves.toMatchObject({ ok: true });
    expect(fake.rows.get('reminderTime')).toBe('"07:05"');

    await expect(updateSetting(db, 'reminderTime', '25:00')).resolves.toEqual({
      ok: false,
      reason: 'invalid_value',
      key: 'reminderTime',
    });
    expect(fake.rows.get('reminderTime')).toBe('"07:05"');
  });

  it('rejects every out-of-range or mistyped value without writing', async () => {
    const { fake, db } = setup();

    const invalid: [keyof typeof DEFAULT_SETTINGS, unknown][] = [
      ['monthStartDay', 0],
      ['monthStartDay', 32],
      ['monthStartDay', 2.5],
      ['weekStartDay', -1],
      ['weekStartDay', 7],
      ['digitStyle', 'roman'],
      ['budgetNearLimitPercent', 0],
      ['budgetNearLimitPercent', 101],
      ['reminderEnabled', 'yes'],
      ['lastBackupAt', ''],
    ];

    for (const [key, value] of invalid) {
      const result = await updateSetting(db, key, value);
      expect(result.ok).toBe(false);
    }

    expect(fake.rows.size).toBe(0);
  });

  it('accepts null for the nullable fields', async () => {
    const { db } = setup();

    await expect(updateSetting(db, 'reminderTime', null)).resolves.toMatchObject({ ok: true });
    await expect(updateSetting(db, 'lastBackupAt', null)).resolves.toMatchObject({ ok: true });
  });
});
