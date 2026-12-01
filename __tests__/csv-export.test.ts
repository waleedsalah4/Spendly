import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  addUtf8Bom,
  buildCsv,
  escapeCsvValue,
  formatCategoryPath,
  formatCsvAmount,
  UTF8_BOM,
} from '@/domain/csv';
import { exportTransactionsCsv } from '@/services/csv-export';

class FakeDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];

  constructor(private readonly rows: unknown[] = []) {}

  async getAllAsync(sql: string, params?: unknown): Promise<unknown[]> {
    this.calls.push({ sql, params: Array.isArray(params) ? params : [] });
    return this.rows;
  }
}

function setup(rows: unknown[] = []) {
  const fake = new FakeDatabase(rows);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

const PERIOD = { start: '2026-12-01', end: '2026-12-31' };

const EXPORT_ROW = {
  id: 19,
  kind: 'expense',
  amount_minor: 3500,
  date: '2026-12-01',
  description: 'Coffee, "large"',
  note: 'line1\nline2',
  category_name: 'Coffee',
  parent_name: 'Food and Drinks',
  tags: 'morning; work',
};

describe('csv domain helpers', () => {
  it('quotes only fields that need it and doubles embedded quotes', () => {
    expect(escapeCsvValue('plain')).toBe('plain');
    expect(escapeCsvValue('a,b')).toBe('"a,b"');
    expect(escapeCsvValue('a"b')).toBe('"a""b"');
    expect(escapeCsvValue('a\nb')).toBe('"a\nb"');
    expect(escapeCsvValue('قهوة')).toBe('قهوة');
  });

  it('builds CRLF rows with a trailing newline', () => {
    expect(
      buildCsv(
        ['a', 'b'],
        [
          ['1', 'x,y'],
          ['2', 'line1\nline2'],
        ],
      ),
    ).toBe('a,b\r\n1,"x,y"\r\n2,"line1\nline2"\r\n');
  });

  it('adds the UTF-8 BOM as the first character', () => {
    const result = addUtf8Bom('a');

    expect(result).toBe(`${UTF8_BOM}a`);
    expect(result.charCodeAt(0)).toBe(0xfeff);
  });

  it('formats piastres as Western two-decimal amounts without grouping', () => {
    expect(formatCsvAmount(3500)).toBe('35.00');
    expect(formatCsvAmount(5)).toBe('0.05');
    expect(formatCsvAmount(123456)).toBe('1234.56');
    expect(formatCsvAmount(0)).toBe('0.00');
  });

  it('formats a category path from parent and child names', () => {
    expect(formatCategoryPath('Food and Drinks', 'Coffee')).toBe('Food and Drinks > Coffee');
    expect(formatCategoryPath(null, 'Food and Drinks')).toBe('Food and Drinks');
    expect(formatCategoryPath(null, null)).toBe('');
  });
});

describe('exportTransactionsCsv', () => {
  it('builds a BOM-prefixed CSV with each row field and escaped text', async () => {
    const { fake, db } = setup([EXPORT_ROW]);

    const result = await exportTransactionsCsv(db, { period: PERIOD });

    expect(result.rowCount).toBe(1);
    expect(result.csv).toBe(
      `${UTF8_BOM}date,kind,amount,description,category,tags,note\r\n` +
        '2026-12-01,expense,35.00,"Coffee, ""large""",Food and Drinks > Coffee,morning; work,"line1\nline2"\r\n',
    );
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.params).toEqual(['2026-12-01', '2026-12-31']);
    expect(fake.calls[0]?.sql).toContain('ORDER BY t.date ASC, t.id ASC');
  });

  it('uses localized headers when the caller provides them', async () => {
    const { db } = setup([EXPORT_ROW]);
    const headers = {
      date: 'التاريخ',
      kind: 'النوع',
      amount: 'المبلغ',
      description: 'الوصف',
      category: 'الفئة',
      tags: 'الوسوم',
      note: 'ملاحظة',
    };

    const result = await exportTransactionsCsv(db, { period: PERIOD, headers });

    expect(result.csv.split('\r\n')[0]).toBe(
      `${UTF8_BOM}التاريخ,النوع,المبلغ,الوصف,الفئة,الوسوم,ملاحظة`,
    );
  });

  it('passes range and optional filters to SQL in a stable order', async () => {
    const { fake, db } = setup([]);

    await exportTransactionsCsv(db, {
      period: PERIOD,
      kind: 'income',
      categoryId: 4,
      minAmountMinor: 100,
      maxAmountMinor: 5000,
    });

    const call = fake.calls[0];
    expect(call?.sql).toContain('t.kind = ?');
    expect(call?.sql).toContain('(t.category_id = ? OR c.parent_id = ?)');
    expect(call?.sql).toContain('t.amount_minor >= ?');
    expect(call?.sql).toContain('t.amount_minor <= ?');
    expect(call?.params).toEqual(['2026-12-01', '2026-12-31', 'income', 4, 4, 100, 5000]);
  });

  it('returns the header row only for an empty range', async () => {
    const { db } = setup([]);

    const result = await exportTransactionsCsv(db, { period: PERIOD });

    expect(result.rowCount).toBe(0);
    expect(result.csv).toBe(`${UTF8_BOM}date,kind,amount,description,category,tags,note\r\n`);
  });

  it('leaves missing category, tags, note, and description empty', async () => {
    const { db } = setup([
      {
        ...EXPORT_ROW,
        description: '',
        note: null,
        category_name: null,
        parent_name: null,
        tags: null,
      },
    ]);

    const result = await exportTransactionsCsv(db, { period: PERIOD });

    expect(result.csv).toContain('2026-12-01,expense,35.00,,,,\r\n');
  });
});
