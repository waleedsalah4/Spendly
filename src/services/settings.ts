import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { listSettingRows, upsertSettingRow } from '@/db/repositories/settings';

/**
 * App settings service (plan §4.3).
 *
 * Owns the shape, defaults, and validation of everything in the SQLite
 * `settings` table. Stores and hooks call this; they never write settings
 * directly, and the repository stays SQL-only.
 */

export const appSettingsSchema = z.object({
  currency: z.literal('EGP'),
  monthStartDay: z.number().int().min(1).max(31),
  weekStartDay: z.number().int().min(0).max(6),
  digitStyle: z.enum(['western', 'arabic_indic']),
  budgetNearLimitPercent: z.number().int().min(1).max(100),
  reminderEnabled: z.boolean(),
  reminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM')
    .nullable(),
  lastBackupAt: z.string().min(1).nullable(),
});

export type AppSettings = z.infer<typeof appSettingsSchema>;
export type SettingsKey = keyof AppSettings;

/** Defaults documented in DECISIONS/DECISIONS.md (plan §4.1 / §10). */
export const DEFAULT_SETTINGS: AppSettings = {
  currency: 'EGP',
  monthStartDay: 1,
  weekStartDay: 6, // Saturday — the common week start in Egypt
  digitStyle: 'western',
  budgetNearLimitPercent: 80,
  reminderEnabled: false,
  reminderTime: null,
  lastBackupAt: null,
};

export type UpdateSettingResult =
  | { ok: true; key: SettingsKey; value: AppSettings[SettingsKey] }
  | { ok: false; reason: 'invalid_value'; key: SettingsKey };

function parseStoredValue(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    // A row written by hand or by an older build; the schema below decides.
    return raw;
  }
}

/**
 * Read every setting, validating each key independently. One corrupt value
 * falls back to its default instead of failing the whole read, so a bad row can
 * never block app start.
 */
export async function readAppSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const rows = await listSettingRows(db);
  const stored = new Map(rows.map((row) => [row.key, parseStoredValue(row.value)]));

  const pick = <K extends SettingsKey>(key: K): AppSettings[K] => {
    const parsed = appSettingsSchema.shape[key].safeParse(stored.get(key));
    return parsed.success ? (parsed.data as AppSettings[K]) : DEFAULT_SETTINGS[key];
  };

  return {
    currency: pick('currency'),
    monthStartDay: pick('monthStartDay'),
    weekStartDay: pick('weekStartDay'),
    digitStyle: pick('digitStyle'),
    budgetNearLimitPercent: pick('budgetNearLimitPercent'),
    reminderEnabled: pick('reminderEnabled'),
    reminderTime: pick('reminderTime'),
    lastBackupAt: pick('lastBackupAt'),
  };
}

/** Validate then persist a single setting. Invalid values are never written. */
export async function updateSetting<K extends SettingsKey>(
  db: SQLiteDatabase,
  key: K,
  value: unknown,
): Promise<UpdateSettingResult> {
  const parsed = appSettingsSchema.shape[key].safeParse(value);
  if (!parsed.success) {
    return { ok: false, reason: 'invalid_value', key };
  }

  await upsertSettingRow(db, key, JSON.stringify(parsed.data));
  return { ok: true, key, value: parsed.data as AppSettings[K] };
}
