import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Forward-only schema migrations. Never edit a released migration — append a
 * new one; `SCHEMA_VERSION` is derived from this list, so there is no second
 * number to forget (plan §4.2). `PRAGMA user_version` is the single source of
 * truth for the installed schema version.
 */

interface Migration {
  version: number;
  up: (db: SQLiteDatabase) => Promise<void>;
}

const V1_SCHEMA = `
CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  color TEXT NOT NULL,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))
);

CREATE INDEX idx_categories_parent ON categories(parent_id);

CREATE TABLE recurring_rules (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  description TEXT NOT NULL DEFAULT '',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
  interval INTEGER NOT NULL DEFAULT 1 CHECK (interval > 0),
  start_date TEXT NOT NULL,
  end_date TEXT,
  last_generated TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  note TEXT,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  group_id TEXT,
  recurring_id INTEGER REFERENCES recurring_rules(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transactions_category ON transactions(category_id);
CREATE INDEX idx_transactions_kind_date ON transactions(kind, date);

CREATE TABLE tags (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE transaction_tags (
  transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (transaction_id, tag_id)
);

CREATE INDEX idx_transaction_tags_tag ON transaction_tags(tag_id);

CREATE TABLE budgets (
  id INTEGER PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('overall', 'category')),
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  period TEXT NOT NULL CHECK (period IN ('monthly', 'weekly')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  effective_from TEXT NOT NULL,
  CHECK (scope = 'overall' OR category_id IS NOT NULL)
);

CREATE INDEX idx_budgets_scope ON budgets(scope, category_id, period);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

const migrations: Migration[] = [
  {
    version: 1,
    up: async (db) => {
      await db.execAsync(V1_SCHEMA);
    },
  },
];

/** Ordered migration numbers; a test enforces that they are contiguous from 1. */
export const MIGRATION_VERSIONS = migrations.map((migration) => migration.version);

/**
 * The schema version this build expects. Deriving it from the last migration
 * means appending a migration bumps the version automatically, so the constant
 * can never disagree with the list it describes.
 */
export const SCHEMA_VERSION = MIGRATION_VERSIONS[MIGRATION_VERSIONS.length - 1] ?? 0;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion > SCHEMA_VERSION) {
    throw new Error(
      `Database schema v${currentVersion} is newer than this app build (v${SCHEMA_VERSION}). ` +
        'Install the latest app version instead of downgrading.',
    );
  }

  for (const migration of migrations) {
    if (migration.version <= currentVersion) continue;

    await db.withTransactionAsync(async () => {
      await migration.up(db);
      // Internal, numeric literal only — PRAGMA statements cannot be parameterised.
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}
