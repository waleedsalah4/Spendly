import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_VERSION } from '@/db/migrations';
import { BACKUP_TABLES, parseBackupDocument, type BackupRow } from '@/domain/backup';
import { createBackup } from '@/services/backup';

type RowsByTable = Partial<Record<string, BackupRow[]>>;

/**
 * Returns one canned row set per table and records the SQL. The repository is
 * thin, so this covers the contract the service and the future restore depend
 * on without a native SQLite build in Jest.
 */
class FakeDatabase {
  readonly calls: string[] = [];

  constructor(private readonly rowsByTable: RowsByTable) {}

  async getAllAsync(sql: string): Promise<BackupRow[]> {
    this.calls.push(sql);
    const table = /^SELECT \* FROM (\w+) ORDER BY /.exec(sql)?.[1];
    return table ? (this.rowsByTable[table] ?? []) : [];
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}

function setup(rowsByTable: RowsByTable = {}) {
  const fake = new FakeDatabase(rowsByTable);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

const CATEGORY_ROW: BackupRow = {
  id: 4,
  name: 'القهوة',
  parent_id: 1,
  kind: 'expense',
  color: '#b45309',
  icon: null,
  sort_order: 2,
  archived: 0,
};

const TRANSACTION_ROW: BackupRow = {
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

const SETTING_ROW: BackupRow = { key: 'weekStartDay', value: '6' };

describe('createBackup', () => {
  it('builds the backup envelope with the schema version and injected timestamp', async () => {
    const { db } = setup();
    const exportedAt = new Date('2026-12-01T12:00:00.000Z');

    const { document } = await createBackup(db, exportedAt);

    expect(document.format).toBe('spendly-backup');
    expect(document.formatVersion).toBe(1);
    expect(document.schemaVersion).toBe(SCHEMA_VERSION);
    expect(document.exportedAt).toBe('2026-12-01T12:00:00.000Z');
    expect(Object.keys(document.tables).sort()).toEqual([...BACKUP_TABLES].sort());
  });

  it('reads every table once in a deterministic order inside one transaction', async () => {
    const { fake, db } = setup();

    await createBackup(db, new Date('2026-12-01T12:00:00.000Z'));

    expect(fake.calls).toHaveLength(BACKUP_TABLES.length);
    for (const table of BACKUP_TABLES) {
      expect(fake.calls.some((sql) => sql.startsWith(`SELECT * FROM ${table} ORDER BY `))).toBe(
        true,
      );
    }
    expect(fake.calls.find((sql) => sql.includes('FROM transaction_tags'))).toContain(
      'ORDER BY transaction_id, tag_id',
    );
    expect(fake.calls.find((sql) => sql.includes('FROM settings'))).toContain('ORDER BY key');
  });

  it('exports empty arrays for tables with no rows', async () => {
    const { db } = setup();

    const { document } = await createBackup(db, new Date('2026-12-01T12:00:00.000Z'));

    for (const table of BACKUP_TABLES) {
      expect(document.tables[table]).toEqual([]);
    }
  });

  it('preserves every row value through the JSON round trip', async () => {
    const { db } = setup({
      categories: [CATEGORY_ROW],
      transactions: [TRANSACTION_ROW],
      settings: [SETTING_ROW],
    });

    const { document, json } = await createBackup(db, new Date('2026-12-01T12:00:00.000Z'));

    expect(document.tables.categories).toEqual([CATEGORY_ROW]);
    expect(document.tables.transactions).toEqual([TRANSACTION_ROW]);
    expect(json).toContain('قهوة الصباح');

    const parsed = parseBackupDocument(json);
    expect(parsed).toEqual(document);
    expect(parsed?.tables.transactions[0]?.note).toBeNull();
  });
});

describe('parseBackupDocument', () => {
  const valid = JSON.stringify({
    format: 'spendly-backup',
    formatVersion: 1,
    schemaVersion: 1,
    exportedAt: '2026-12-01T12:00:00.000Z',
    tables: Object.fromEntries(BACKUP_TABLES.map((table) => [table, []])),
  });

  it('accepts a complete document', () => {
    expect(parseBackupDocument(valid)).not.toBeNull();
  });

  it('rejects malformed JSON and foreign files', () => {
    expect(parseBackupDocument('not json')).toBeNull();
    expect(parseBackupDocument(JSON.stringify({ hello: 'world' }))).toBeNull();
  });

  it('rejects a different format version', () => {
    expect(parseBackupDocument(valid.replace('"formatVersion":1', '"formatVersion":2'))).toBeNull();
  });

  it('rejects a document with a missing table', () => {
    const missingTable = JSON.parse(valid) as { tables: Record<string, unknown> };
    delete missingTable.tables.budgets;

    expect(parseBackupDocument(JSON.stringify(missingTable))).toBeNull();
  });

  it('rejects a non-integer schema version', () => {
    expect(
      parseBackupDocument(
        valid.replace('"schemaVersion":1', '"schemaVersion":"1"'),
      ),
    ).toBeNull();
  });
});
