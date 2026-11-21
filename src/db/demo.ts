import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays } from 'date-fns';

import { toIsoDate } from '@/domain/dates';
import type { AppLanguage } from '@/domain/money';
import { getSeedCategoryName } from '@/db/seed';

/**
 * TEMPORARY developer data. Not part of the product: it exists so the starter
 * screens and queries have something to render before milestone 2 adds the real
 * entry form. Removed once real screens land.
 */

interface DemoEntry {
  category: string;
  description: { en: string; ar: string };
  amounts: number[];
  kind: 'expense' | 'income';
}

const DEMO_ENTRIES: DemoEntry[] = [
  {
    category: 'coffee',
    description: { en: 'Coffee', ar: 'قهوة' },
    amounts: [3500, 4500],
    kind: 'expense',
  },
  {
    category: 'groceries',
    description: { en: 'Groceries', ar: 'بقالة' },
    amounts: [12500, 24000],
    kind: 'expense',
  },
  {
    category: 'restaurants',
    description: { en: 'Lunch', ar: 'غداء' },
    amounts: [9000, 12000],
    kind: 'expense',
  },
  {
    category: 'transport',
    description: { en: 'Transport', ar: 'مواصلات' },
    amounts: [2000, 3000],
    kind: 'expense',
  },
  {
    category: 'health',
    description: { en: 'Pharmacy', ar: 'صيدلية' },
    amounts: [7500],
    kind: 'expense',
  },
  {
    category: 'shopping',
    description: { en: 'Household items', ar: 'مستلزمات المنزل' },
    amounts: [15000, 22000],
    kind: 'expense',
  },
  {
    category: 'bills',
    description: { en: 'Internet bill', ar: 'فاتورة الإنترنت' },
    amounts: [30000],
    kind: 'expense',
  },
  { category: 'water', description: { en: 'Water', ar: 'مياه' }, amounts: [5000], kind: 'expense' },
  {
    category: 'perfume',
    description: { en: 'Perfume', ar: 'عطر' },
    amounts: [45000],
    kind: 'expense',
  },
];

const SALARY_MINOR = 1_500_000;

export async function insertDemoData(db: SQLiteDatabase, language: AppLanguage): Promise<number> {
  const categoryRows = await db.getAllAsync<{ id: number; name: string }>(
    'SELECT id, name FROM categories WHERE archived = 0',
  );
  const categoryIds = new Map(categoryRows.map((row) => [row.name, row.id]));

  // Categories are seeded in the language active at first run, so fall back to
  // the other language when the demo is loaded after a language switch.
  const idFor = (key: string): number | null =>
    categoryIds.get(getSeedCategoryName(key, language)) ??
    categoryIds.get(getSeedCategoryName(key, language === 'ar' ? 'en' : 'ar')) ??
    null;

  const now = new Date();
  const nowIso = now.toISOString();
  let inserted = 0;

  await db.withTransactionAsync(async () => {
    for (let index = 0; index < 36; index += 1) {
      if (index % 3 === 2) continue; // leave gaps so empty days are visible

      const entry = DEMO_ENTRIES[index % DEMO_ENTRIES.length];
      const categoryId = idFor(entry.category);
      const amount = entry.amounts[index % entry.amounts.length];
      const date = toIsoDate(addDays(now, -index));

      await db.runAsync(
        'INSERT INTO transactions (kind, amount_minor, date, description, category_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        entry.kind,
        amount,
        date,
        entry.description[language],
        categoryId,
        nowIso,
        nowIso,
      );
      inserted += 1;
    }

    // Salary on the first day of this month and the previous one.
    const salaryCategoryId = idFor('salary');
    for (let monthsBack = 0; monthsBack < 2; monthsBack += 1) {
      const salaryDate = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
      await db.runAsync(
        'INSERT INTO transactions (kind, amount_minor, date, description, category_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        'income',
        SALARY_MINOR,
        toIsoDate(salaryDate),
        language === 'ar' ? 'الراتب' : 'Salary',
        salaryCategoryId,
        nowIso,
        nowIso,
      );
      inserted += 1;
    }
  });

  return inserted;
}
