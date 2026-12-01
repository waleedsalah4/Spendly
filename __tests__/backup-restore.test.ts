import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_VERSION } from '@/db/migrations';
import {
  BACKUP_TABLES,
  createBackupDocument,
  serializeBackupDocument,
  type BackupRow,
  type BackupTableName,
  type BackupTables,
} from '@/domain/backup';
import { restoreBackup, type RestoreMode } from '@/services/backup';

interface TableInfoRow {
  cid: number;
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
}

interface ColumnDefinition {
  name: string;
  type: 'INTEGER' | 'TEXT';
  notNull?: boolean;
  primaryKey?: boolean;
}

/**
 * The live schema columns, mirrored for the fake `PRAGMA table_info` response.
 * `INTEGER PRIMARY KEY` reports notnull = 0 in SQLite, so those stay false.
 */
const TABLE_COLUMNS: Record<BackupTableName, ColumnDefinition[]> = {
  categories: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'name', type: 'TEXT', notNull: true },
    { name: 'parent_id', type: 'INTEGER' },
    { name: 'kind', type: 'TEXT', notNull: true },
    { name: 'color', type: 'TEXT', notNull: true },
    { name: 'icon', type: 'TEXT' },
    { name: 'sort_order', type: 'INTEGER', notNull: true },
    { name: 'archived', type: 'INTEGER', notNull: true },
  ],
  recurring_rules: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'kind', type: 'TEXT', notNull: true },
    { name: 'amount_minor', type: 'INTEGER', notNull: true },
    { name: 'description', type: 'TEXT', notNull: true },
    { name: 'category_id', type: 'INTEGER' },
    { name: 'frequency', type: 'TEXT', notNull: true },
    { name: 'interval', type: 'INTEGER', notNull: true },
    { name: 'start_date', type: 'TEXT', notNull: true },
    { name: 'end_date', type: 'TEXT' },
    { name: 'last_generated', type: 'TEXT' },
    { name: 'active', type: 'INTEGER', notNull: true },
  ],
  transactions: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'kind', type: 'TEXT', notNull: true },
    { name: 'amount_minor', type: 'INTEGER', notNull: true },
    { name: 'date', type: 'TEXT', notNull: true },
    { name: 'description', type: 'TEXT', notNull: true },
    { name: 'note', type: 'TEXT' },
    { name: 'category_id', type: 'INTEGER' },
    { name: 'group_id', type: 'TEXT' },
    { name: 'recurring_id', type: 'INTEGER' },
    { name: 'created_at', type: 'TEXT', notNull: true },
    { name: 'updated_at', type: 'TEXT', notNull: true },
  ],
  tags: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'name', type: 'TEXT', notNull: true },
  ],
  transaction_tags: [
    { name: 'transaction_id', type: 'INTEGER', primaryKey: true },
    { name: 'tag_id', type: 'INTEGER', primaryKey: true },
  ],
  budgets: [
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'scope', type: 'TEXT', notNull: true },
    { name: 'category_id', type: 'INTEGER' },
    { name: 'period', type: 'TEXT', notNull: true },
    { name: 'amount_minor', type: 'INTEGER', notNull: true },
    { name: 'effective_from', type: 'TEXT', notNull: true },
  ],
  settings: [
    { name: 'key', type: 'TEXT', primaryKey: true },
    { name: 'value', type: 'TEXT', notNull: true },
  ],
};

const TABLE_INFO = Object.fromEntries(
  BACKUP_TABLES.map((table) => [
    table,
    TABLE_COLUMNS[table].map((column, index): TableInfoRow => ({
      cid: index,
      name: column.name,
      type: column.type,
      notnull: column.notNull ? 1 : 0,
      dflt_value: null,
      pk: column.primaryKey ? 1 : 0,
    })),
  ]),
) as Record<BackupTableName, TableInfoRow[]>;

const CATEGORY: BackupRow = {
  id: 4,
  name: 'القهوة',
  parent_id: 1,
  kind: 'expense',
  color: '#b45309',
  icon: null,
  sort_order: 2,
  archived: 0,
};

const TRANSACTION: BackupRow = {
  id: 19,
  kind: 'expense',
  amount_minor: 3500,
  date: '2026-12-01',
  description: 'قهوة الصباح',
  note: null,
  category_id: 4,
  group_id: null,
  recurring_id: null,
  created_at: '2026-12-01T08:15:00.000Z',
  updated_at: '2026-12-01T08:15:00.000Z',
};

const SETTING: BackupRow = { key: 'weekStartDay', value: '6' };

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function initialTables(): Record<BackupTableName, BackupRow[]> {
  return {
    categories: [{ ...CATEGORY, id: 99, name: 'Old category' }],
    recurring_rules: [],
    transactions: [{ ...TRANSACTION, id: 99, description: 'Old entry' }],
    tags: [],
    transaction_tags: [],
    budgets: [],
    settings: [{ key: 'weekStartDay', value: '0' }],
  };
}

class FakeDatabase {
  readonly calls: string[] = [];
  tables: Record<BackupTableName, BackupRow[]>;

  constructor(
    initial: Partial<Record<BackupTableName, BackupRow[]>> = {},
    private readonly failOnTable: BackupTableName | null = null,
  ) {
    this.tables = Object.fromEntries(
      BACKUP_TABLES.map((table) => [table, clone(initial[table] ?? [])]),
    ) as Record<BackupTableName, BackupRow[]>;
  }

  async getAllAsync(sql: string): Promise<unknown[]> {
    this.calls.push(sql);
    const table = /^PRAGMA table_info\((\w+)\)$/.exec(sql)?.[1] as BackupTableName | undefined;
    if (table) return TABLE_INFO[table];
    if (sql === 'SELECT id, name FROM tags') {
      return this.tables.tags.map((row) => ({ id: row.id, name: row.name }));
    }
    throw new Error(`Unexpected read: ${sql}`);
  }

  async execAsync(sql: string): Promise<void> {
    this.calls.push(sql);
  }

  async runAsync(sql: string, params?: unknown): Promise<{ changes: number }> {
    this.calls.push(sql);

    const deleted = /^DELETE FROM (\w+)$/.exec(sql);
    if (deleted) {
      this.tables[deleted[1] as BackupTableName] = [];
      return { changes: 1 };
    }

    const inserted =
      /^INSERT INTO (\w+) \(([^)]+)\) VALUES \(([^)]+)\)( ON CONFLICT DO NOTHING)?$/.exec(sql);
    if (!inserted) throw new Error(`Unexpected write: ${sql}`);

    const table = inserted[1] as BackupTableName;
    if (table === this.failOnTable) throw new Error('Forced insert failure');

    const columns = inserted[2].split(', ');
    const values = Array.isArray(params) ? params : [];
    const row = Object.fromEntries(
      columns.map((column, index) => [column, values[index]]),
    ) as BackupRow;

    if (inserted[4]) {
      const primaryKeys = TABLE_COLUMNS[table]
        .filter((column) => column.primaryKey)
        .map((column) => column.name);
      const exists = this.tables[table].some((existing) =>
        primaryKeys.every((column) => existing[column] === row[column]),
      );
      if (exists) return { changes: 0 };
    }

    this.tables[table].push(row);
    return { changes: 1 };
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    const snapshot = clone(this.tables);
    try {
      await task();
    } catch (error) {
      this.tables = snapshot;
      throw error;
    }
  }
}

function asDatabase(fake: FakeDatabase): SQLiteDatabase {
  return fake as unknown as SQLiteDatabase;
}

function documentWith(
  tables: Partial<Record<BackupTableName, BackupRow[]>>,
  schemaVersion: number = SCHEMA_VERSION,
): string {
  const complete = Object.fromEntries(
    BACKUP_TABLES.map((table) => [table, tables[table] ?? []]),
  ) as BackupTables;

  return serializeBackupDocument(
    createBackupDocument({
      schemaVersion,
      exportedAt: '2026-12-01T12:00:00.000Z',
      tables: complete,
    }),
  );
}

describe('restoreBackup', () => {
  it('replaces every table, preserves values, and returns counts', async () => {
    const fake = new FakeDatabase(initialTables());

    const result = await restoreBackup(
      asDatabase(fake),
      documentWith({
        categories: [CATEGORY],
        transactions: [TRANSACTION],
        settings: [SETTING],
      }),
      'replace',
    );

    expect(result).toEqual({
      ok: true,
      data: {
        mode: 'replace',
        counts: {
          categories: 1,
          recurring_rules: 0,
          transactions: 1,
          tags: 0,
          transaction_tags: 0,
          budgets: 0,
          settings: 1,
        },
      },
    });
    expect(fake.tables.categories).toEqual([CATEGORY]);
    expect(fake.tables.transactions).toEqual([TRANSACTION]);
    expect(fake.tables.settings).toEqual([SETTING]);
    expect(fake.tables.budgets).toEqual([]);
    expect(fake.calls).toContain('PRAGMA defer_foreign_keys = ON');
    expect(fake.calls.filter((sql) => sql.startsWith('DELETE FROM'))).toEqual([
      'DELETE FROM transaction_tags',
      'DELETE FROM transactions',
      'DELETE FROM budgets',
      'DELETE FROM recurring_rules',
      'DELETE FROM tags',
      'DELETE FROM categories',
      'DELETE FROM settings',
    ]);
  });

  it.each([0, SCHEMA_VERSION + 1])(
    'rejects schema version %i before touching the database',
    async (version) => {
      const fake = new FakeDatabase(initialTables());

      const result = await restoreBackup(asDatabase(fake), documentWith({}, version), 'replace');

      expect(result).toEqual({
        ok: false,
        errors: [{ field: 'file', messageKey: 'backup.errors.schemaMismatch' }],
      });
      expect(fake.calls).toEqual([]);
    },
  );

  it('rejects malformed files and invalid rows without deleting data', async () => {
    const fake = new FakeDatabase(initialTables());
    const db = asDatabase(fake);

    await expect(restoreBackup(db, 'not json', 'replace')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidFile' }],
    });
    expect(fake.calls).toEqual([]);

    await expect(
      restoreBackup(
        db,
        documentWith({ transactions: [{ ...TRANSACTION, amount_minor: '3500' }] }),
        'replace',
      ),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidData' }],
    });

    await expect(
      restoreBackup(db, documentWith({ transactions: [{ ...TRANSACTION, extra: 1 }] }), 'replace'),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidData' }],
    });

    const missingColumn: BackupRow = { ...TRANSACTION };
    delete missingColumn.note;
    await expect(
      restoreBackup(db, documentWith({ transactions: [missingColumn] }), 'replace'),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidData' }],
    });

    await expect(
      restoreBackup(db, documentWith({ categories: [{ ...CATEGORY, name: null }] }), 'replace'),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidData' }],
    });

    expect(fake.calls.some((sql) => sql.startsWith('DELETE FROM'))).toBe(false);
    expect(fake.tables).toEqual(initialTables());
  });

  it('rolls back and leaves current data untouched when an insert fails', async () => {
    const initial = initialTables();
    const fake = new FakeDatabase(initial, 'transactions');

    const result = await restoreBackup(
      asDatabase(fake),
      documentWith({ categories: [CATEGORY], transactions: [TRANSACTION] }),
      'replace',
    );

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.unexpected' }],
    });
    expect(fake.tables).toEqual(initial);
  });

  it('merges missing rows, keeps current rows, and reports added/skipped counts', async () => {
    const fake = new FakeDatabase(initialTables());

    const result = await restoreBackup(
      asDatabase(fake),
      documentWith({
        categories: [CATEGORY, { ...CATEGORY, id: 99, name: 'Backup category' }],
        transactions: [TRANSACTION, { ...TRANSACTION, id: 99, description: 'Backup version' }],
        settings: [SETTING, { key: 'monthStartDay', value: '25' }],
      }),
      'merge',
    );

    expect(result).toEqual({
      ok: true,
      data: {
        mode: 'merge',
        counts: {
          added: {
            categories: 1,
            recurring_rules: 0,
            transactions: 1,
            tags: 0,
            transaction_tags: 0,
            budgets: 0,
            settings: 1,
          },
          skipped: {
            categories: 1,
            recurring_rules: 0,
            transactions: 1,
            tags: 0,
            transaction_tags: 0,
            budgets: 0,
            settings: 1,
          },
        },
      },
    });

    expect(fake.tables.categories).toHaveLength(2);
    expect(fake.tables.categories.find((row) => row.id === 99)?.name).toBe('Old category');
    expect(fake.tables.categories.find((row) => row.id === 4)).toEqual(CATEGORY);
    expect(fake.tables.transactions).toHaveLength(2);
    expect(fake.tables.transactions.find((row) => row.id === 99)?.description).toBe('Old entry');
    expect(fake.tables.transactions.find((row) => row.id === 19)).toEqual(TRANSACTION);
    expect(fake.tables.settings.find((row) => row.key === 'weekStartDay')?.value).toBe('0');
    expect(fake.tables.settings.find((row) => row.key === 'monthStartDay')?.value).toBe('25');
    expect(fake.calls.some((sql) => sql.startsWith('DELETE FROM'))).toBe(false);
    expect(fake.calls.some((sql) => sql.includes('ON CONFLICT DO NOTHING'))).toBe(true);
  });

  it('remaps tag ids by name and avoids id collisions during merge', async () => {
    const initial = initialTables();
    initial.tags = [
      { id: 5, name: 'work' },
      { id: 8, name: 'personal' },
    ];
    initial.transaction_tags = [{ transaction_id: 99, tag_id: 5 }];
    const fake = new FakeDatabase(initial);

    const result = await restoreBackup(
      asDatabase(fake),
      documentWith({
        transactions: [TRANSACTION],
        tags: [
          { id: 3, name: 'work' },
          { id: 8, name: 'travel' },
          { id: 7, name: 'new' },
        ],
        transaction_tags: [
          { transaction_id: 19, tag_id: 3 },
          { transaction_id: 19, tag_id: 8 },
          { transaction_id: 19, tag_id: 7 },
        ],
      }),
      'merge',
    );

    expect(result).toEqual({
      ok: true,
      data: {
        mode: 'merge',
        counts: {
          added: {
            categories: 0,
            recurring_rules: 0,
            transactions: 1,
            tags: 2,
            transaction_tags: 3,
            budgets: 0,
            settings: 0,
          },
          skipped: {
            categories: 0,
            recurring_rules: 0,
            transactions: 0,
            tags: 1,
            transaction_tags: 0,
            budgets: 0,
            settings: 0,
          },
        },
      },
    });

    expect(fake.tables.tags).toEqual([
      { id: 5, name: 'work' },
      { id: 8, name: 'personal' },
      { id: 9, name: 'travel' },
      { id: 7, name: 'new' },
    ]);
    expect(fake.tables.transaction_tags).toEqual([
      { transaction_id: 99, tag_id: 5 },
      { transaction_id: 19, tag_id: 5 },
      { transaction_id: 19, tag_id: 9 },
      { transaction_id: 19, tag_id: 7 },
    ]);
    expect(fake.calls.some((sql) => sql.startsWith('DELETE FROM'))).toBe(false);
  });

  it('rejects a tag link that points outside the backup', async () => {
    const fake = new FakeDatabase(initialTables());

    const result = await restoreBackup(
      asDatabase(fake),
      documentWith({
        transactions: [TRANSACTION],
        transaction_tags: [{ transaction_id: 19, tag_id: 999 }],
      }),
      'merge',
    );

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidData' }],
    });
    expect(fake.tables).toEqual(initialTables());
    expect(fake.calls.some((sql) => sql.startsWith('INSERT'))).toBe(false);
  });

  it('rolls back a merge and leaves current data untouched when an insert fails', async () => {
    const initial = initialTables();
    const fake = new FakeDatabase(initial, 'transactions');

    const result = await restoreBackup(
      asDatabase(fake),
      documentWith({ categories: [CATEGORY], transactions: [TRANSACTION] }),
      'merge',
    );

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.unexpected' }],
    });
    expect(fake.tables).toEqual(initial);
  });

  it('rejects an unknown mode before touching the database', async () => {
    const fake = new FakeDatabase(initialTables());
    const mode = 'archive' as unknown as RestoreMode;

    const result = await restoreBackup(asDatabase(fake), documentWith({}), mode);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'file', messageKey: 'backup.errors.invalidMode' }],
    });
    expect(fake.calls).toEqual([]);
  });
});
