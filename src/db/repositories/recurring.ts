import type { SQLiteDatabase } from 'expo-sqlite';

import type { RecurrenceFrequency } from '@/domain/recurrence';

import type { TransactionKind } from './transactions';

/**
 * Recurring rule reads and writes (plan §5.12 / phases 7.1–7.3). The table
 * already exists in schema v1, so these functions add no migration. Generation
 * is the pure engine in `domain/recurrence.ts` plus the app-open service.
 */

export interface RecurringRule {
  id: number;
  kind: TransactionKind;
  amountMinor: number;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  frequency: RecurrenceFrequency;
  interval: number;
  /** Local `YYYY-MM-DD`. */
  startDate: string;
  /** Local `YYYY-MM-DD`, or null for an open-ended rule. */
  endDate: string | null;
  /** Last date already generated, or null when nothing has been generated. */
  lastGenerated: string | null;
  active: boolean;
}

/** A validated rule about to be written. The service owns validation. */
export interface RecurringRuleWriteInput {
  kind: TransactionKind;
  amountMinor: number;
  description: string;
  categoryId: number | null;
  frequency: RecurrenceFrequency;
  interval: number;
  startDate: string;
  endDate: string | null;
  active: boolean;
}

interface RecurringRuleDbRow {
  id: number;
  kind: TransactionKind;
  amount_minor: number;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  frequency: RecurrenceFrequency;
  interval: number;
  start_date: string;
  end_date: string | null;
  last_generated: string | null;
  active: number;
}

const RULE_COLUMNS = `r.id,
       r.kind,
       r.amount_minor,
       r.description,
       r.category_id,
       c.name AS category_name,
       c.color AS category_color,
       r.frequency,
       r.interval,
       r.start_date,
       r.end_date,
       r.last_generated,
       r.active`;

function mapRule(row: RecurringRuleDbRow): RecurringRule {
  return {
    id: row.id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    frequency: row.frequency,
    interval: row.interval,
    startDate: row.start_date,
    endDate: row.end_date,
    lastGenerated: row.last_generated,
    active: row.active === 1,
  };
}

/** Every rule, active ones first, then by start date. */
export async function listRecurringRules(db: SQLiteDatabase): Promise<RecurringRule[]> {
  const rows = await db.getAllAsync<RecurringRuleDbRow>(
    `SELECT ${RULE_COLUMNS}
     FROM recurring_rules r
     LEFT JOIN categories c ON c.id = r.category_id
     ORDER BY r.active DESC, r.start_date ASC, r.id ASC`,
  );

  return rows.map(mapRule);
}

/** One rule, or null when the id is unknown. */
export async function getRecurringRuleById(
  db: SQLiteDatabase,
  id: number,
): Promise<RecurringRule | null> {
  const row = await db.getFirstAsync<RecurringRuleDbRow>(
    `SELECT ${RULE_COLUMNS}
     FROM recurring_rules r
     LEFT JOIN categories c ON c.id = r.category_id
     WHERE r.id = ?`,
    id,
  );

  return row ? mapRule(row) : null;
}

/** Insert one rule and return its generated id. */
export async function insertRecurringRule(
  db: SQLiteDatabase,
  input: RecurringRuleWriteInput,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO recurring_rules
       (kind, amount_minor, description, category_id, frequency, interval, start_date, end_date, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.kind,
    input.amountMinor,
    input.description,
    input.categoryId,
    input.frequency,
    input.interval,
    input.startDate,
    input.endDate,
    input.active ? 1 : 0,
  );

  return result.lastInsertRowId;
}

/**
 * Replace a rule's editable fields. `last_generated` is deliberately untouched:
 * only the generator advances it (phase 7.3), so an edit cannot make the app
 * forget which dates were already created.
 */
export async function updateRecurringRule(
  db: SQLiteDatabase,
  id: number,
  input: RecurringRuleWriteInput,
): Promise<number> {
  const result = await db.runAsync(
    `UPDATE recurring_rules
     SET kind = ?, amount_minor = ?, description = ?, category_id = ?,
         frequency = ?, interval = ?, start_date = ?, end_date = ?, active = ?
     WHERE id = ?`,
    input.kind,
    input.amountMinor,
    input.description,
    input.categoryId,
    input.frequency,
    input.interval,
    input.startDate,
    input.endDate,
    input.active ? 1 : 0,
    id,
  );

  return result.changes;
}

/** Enable or disable a rule without touching its other fields. */
export async function setRecurringRuleActive(
  db: SQLiteDatabase,
  id: number,
  active: boolean,
): Promise<number> {
  const result = await db.runAsync(
    'UPDATE recurring_rules SET active = ? WHERE id = ?',
    active ? 1 : 0,
    id,
  );
  return result.changes;
}

/**
 * Record the last date the generator turned into an entry (phase 7.3). Call
 * inside the generation transaction so entries and their cursor commit
 * together; a crash cannot leave entries generated but still due.
 */
export async function setRecurringRuleLastGenerated(
  db: SQLiteDatabase,
  id: number,
  date: string,
): Promise<number> {
  const result = await db.runAsync(
    'UPDATE recurring_rules SET last_generated = ? WHERE id = ?',
    date,
    id,
  );
  return result.changes;
}

/**
 * Delete one rule. Entries it already generated keep their history: the
 * `transactions.recurring_id` link clears through `ON DELETE SET NULL`.
 */
export async function deleteRecurringRule(db: SQLiteDatabase, id: number): Promise<number> {
  const result = await db.runAsync('DELETE FROM recurring_rules WHERE id = ?', id);
  return result.changes;
}
