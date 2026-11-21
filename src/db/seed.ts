import type { SQLiteDatabase } from 'expo-sqlite';

import type { AppLanguage } from '@/domain/money';

/**
 * Default categories from plan §6, seeded once at first run in the active
 * language. Afterwards they are ordinary user-editable rows — these strings are
 * data, not translation keys.
 */

interface SeedLeaf {
  key: string;
  en: string;
  ar: string;
  color: string;
}

interface SeedGroup {
  key: string;
  kind: 'expense' | 'income';
  en: string;
  ar: string;
  color: string;
  children?: SeedLeaf[];
}

export const SEED_CATEGORIES: SeedGroup[] = [
  {
    key: 'food',
    kind: 'expense',
    en: 'Food and Drinks',
    ar: 'الطعام والشراب',
    color: '#f59e0b',
    children: [
      { key: 'groceries', en: 'Groceries', ar: 'البقالة', color: '#eab308' },
      { key: 'restaurants', en: 'Restaurants', ar: 'المطاعم', color: '#f97316' },
      { key: 'coffee', en: 'Coffee', ar: 'القهوة', color: '#b45309' },
      { key: 'water', en: 'Water', ar: 'المياه', color: '#0ea5e9' },
    ],
  },
  {
    key: 'personal',
    kind: 'expense',
    en: 'Personal Care',
    ar: 'العناية الشخصية',
    color: '#ec4899',
    children: [
      { key: 'perfume', en: 'Perfume', ar: 'العطور', color: '#db2777' },
      { key: 'toiletries', en: 'Toiletries', ar: 'مستلزمات النظافة', color: '#f472b6' },
    ],
  },
  { key: 'transport', kind: 'expense', en: 'Transport', ar: 'المواصلات', color: '#3b82f6' },
  {
    key: 'bills',
    kind: 'expense',
    en: 'Bills and Utilities',
    ar: 'الفواتير والخدمات',
    color: '#8b5cf6',
  },
  { key: 'health', kind: 'expense', en: 'Health', ar: 'الصحة', color: '#10b981' },
  { key: 'shopping', kind: 'expense', en: 'Shopping', ar: 'التسوق', color: '#f97316' },
  { key: 'other', kind: 'expense', en: 'Other', ar: 'أخرى', color: '#94a3b8' },
  { key: 'salary', kind: 'income', en: 'Salary', ar: 'الراتب', color: '#22c55e' },
  { key: 'other_income', kind: 'income', en: 'Other income', ar: 'دخل آخر', color: '#14b8a6' },
];

const seedNames = new Map<string, { en: string; ar: string }>();
for (const group of SEED_CATEGORIES) {
  seedNames.set(group.key, { en: group.en, ar: group.ar });
  for (const child of group.children ?? []) {
    seedNames.set(child.key, { en: child.en, ar: child.ar });
  }
}

export function getSeedCategoryName(key: string, language: AppLanguage): string {
  return seedNames.get(key)?.[language] ?? key;
}

/** Insert the default category tree if the table is still empty. */
export async function seedDefaultCategories(
  db: SQLiteDatabase,
  language: AppLanguage,
): Promise<number> {
  const existing = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM categories',
  );
  if ((existing?.count ?? 0) > 0) return 0;

  let inserted = 0;

  await db.withTransactionAsync(async () => {
    let groupOrder = 0;
    for (const group of SEED_CATEGORIES) {
      const parent = await db.runAsync(
        'INSERT INTO categories (name, parent_id, kind, color, sort_order) VALUES (?, NULL, ?, ?, ?)',
        group[language],
        group.kind,
        group.color,
        groupOrder,
      );
      inserted += 1;
      groupOrder += 1;

      let childOrder = 0;
      for (const child of group.children ?? []) {
        await db.runAsync(
          'INSERT INTO categories (name, parent_id, kind, color, sort_order) VALUES (?, ?, ?, ?, ?)',
          child[language],
          parent.lastInsertRowId,
          group.kind,
          child.color,
          childOrder,
        );
        inserted += 1;
        childOrder += 1;
      }
    }
  });

  return inserted;
}
