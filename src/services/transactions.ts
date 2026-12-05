import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { getCategoryKind } from '@/db/repositories/categories';
import {
  getExistingTagIds,
  getTransactionTagIds,
  replaceTransactionTags,
} from '@/db/repositories/tags';
import {
  countTransactions,
  deleteTransaction as deleteTransactionRow,
  getCategoryBreakdown,
  getDailyTotals,
  getPeriodTotals,
  getPeriodTransactions,
  getRecentDescriptionRows,
  getTransactionById,
  insertTransaction as insertTransactionRow,
  updateTransaction as updateTransactionRow,
  type CategoryBreakdownItem,
  type DailyTotals,
  type PeriodTotals,
  type TransactionDetail as TransactionDetailRow,
  type TransactionListItem,
} from '@/db/repositories/transactions';
import { isValidIsoDate } from '@/domain/dates';
import {
  groupRecentDescriptions,
  RECENT_DESCRIPTION_LIMIT,
  type RecentDescription,
} from '@/domain/descriptions';
import type { DatePeriod } from '@/domain/periods';

/**
 * Use cases for transactions (plan §4.3). Feature hooks call this instead of
 * repositories, so `/db` stays behind the service boundary and any future
 * read-side or maintenance rule has one place to live.
 */

export type {
  CategoryBreakdownItem,
  DailyTotals,
  PeriodTotals,
  RecentDescription,
  TransactionListItem,
};

/** One entry with its editable fields and linked tag ids, for the edit form. */
export interface TransactionDetail extends TransactionDetailRow {
  tagIds: number[];
}

export async function readPeriodTotals(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<PeriodTotals> {
  return getPeriodTotals(db, period);
}

/** Per-day aggregates for a period (calendar grid, week card, year view). */
export async function readDailyTotals(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<DailyTotals[]> {
  return getDailyTotals(db, period);
}

export async function readDayEntries(
  db: SQLiteDatabase,
  isoDate: string,
): Promise<TransactionListItem[]> {
  return getPeriodTransactions(db, { start: isoDate, end: isoDate });
}

/** Entries for any inclusive range, newest day first (plan §5.9). */
export async function readPeriodEntries(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<TransactionListItem[]> {
  return getPeriodTransactions(db, period);
}

/**
 * One entry with every editable field, or null when the id is unknown or
 * malformed. The edit form treats null as "this entry no longer exists" instead
 * of receiving a raw SQLite result.
 */
export async function readTransaction(
  db: SQLiteDatabase,
  id: number,
): Promise<TransactionDetail | null> {
  const parsedId = transactionIdSchema.safeParse(id);
  if (!parsedId.success) return null;

  const detail = await getTransactionById(db, parsedId.data);
  if (!detail) return null;

  return { ...detail, tagIds: await getTransactionTagIds(db, parsedId.data) };
}

/**
 * Recent-description suggestions for the entry form (phase 9.1a). Candidate
 * rows are limited so a long history cannot dominate a keystroke; grouping
 * keeps the newest raw text and category for each normalised description. An
 * archived category is dropped from the suggestion so selecting one cannot
 * prefill a category that is no longer pickable.
 */
export const RECENT_DESCRIPTION_CANDIDATE_LIMIT = 200;

export async function readRecentDescriptions(
  db: SQLiteDatabase,
  limit = RECENT_DESCRIPTION_LIMIT,
): Promise<RecentDescription[]> {
  const rows = await getRecentDescriptionRows(db, RECENT_DESCRIPTION_CANDIDATE_LIMIT);

  return groupRecentDescriptions(
    rows.map((row) => {
      const hasActiveCategory = row.category_id !== null && row.category_archived === 0;
      return {
        description: row.description,
        kind: row.kind,
        categoryId: hasActiveCategory ? row.category_id : null,
        categoryName: hasActiveCategory ? row.category_name : null,
        categoryColor: hasActiveCategory ? row.category_color : null,
      };
    }),
    limit,
  );
}

export async function readCategoryBreakdown(
  db: SQLiteDatabase,
  period: DatePeriod,
  parentId?: number,
): Promise<CategoryBreakdownItem[]> {
  return getCategoryBreakdown(db, period, parentId);
}

export async function countAllTransactions(db: SQLiteDatabase): Promise<number> {
  return countTransactions(db);
}

/**
 * Message keys returned by the write use cases. The service never returns a
 * translated sentence; the UI resolves these keys through i18n (plan §4.3).
 */
export const TRANSACTION_ERROR_KEYS = {
  invalid: 'transactions.errors.invalid',
  kind: 'transactions.errors.kind',
  amount: 'transactions.errors.amount',
  amountPositive: 'transactions.errors.amountPositive',
  date: 'transactions.errors.date',
  dateFormat: 'transactions.errors.dateFormat',
  category: 'transactions.errors.category',
  categoryNotFound: 'transactions.errors.categoryNotFound',
  categoryKindMismatch: 'transactions.errors.categoryKindMismatch',
  tags: 'transactions.errors.tags',
  tagNotFound: 'transactions.errors.tagNotFound',
  id: 'transactions.errors.id',
  notFound: 'transactions.errors.notFound',
  unexpected: 'transactions.errors.unexpected',
} as const;

/**
 * The single validation contract for writing a transaction. The entry form
 * reuses this schema with `zodResolver`, so the form and the service cannot
 * disagree (plan §4.3). Money is integer piastres; `date` is a local calendar
 * day, never a timestamp.
 */
export const transactionInputSchema = z.object({
  kind: z.enum(['expense', 'income']),
  amountMinor: z.number().int().positive(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isValidIsoDate),
  description: z.string().optional().default(''),
  note: z.string().nullable().optional().default(null),
  categoryId: z.number().int().positive().nullable().optional().default(null),
  tagIds: z.array(z.number().int().positive()).optional().default([]),
});

export type TransactionInput = z.infer<typeof transactionInputSchema>;

export interface TransactionValidationError {
  field: string;
  messageKey: string;
}

export type TransactionMutationResult =
  { ok: true; data: { id: number } } | { ok: false; errors: TransactionValidationError[] };

interface ValidationIssue {
  code: string;
  path: PropertyKey[];
}

/** Map a zod issue to the same stable message key the service returns. */
export function transactionMessageKeyFor(field: string, code: string): string {
  switch (field) {
    case 'kind':
      return TRANSACTION_ERROR_KEYS.kind;
    case 'amountMinor':
      return code === 'too_small'
        ? TRANSACTION_ERROR_KEYS.amountPositive
        : TRANSACTION_ERROR_KEYS.amount;
    case 'date':
      return code === 'invalid_format'
        ? TRANSACTION_ERROR_KEYS.dateFormat
        : TRANSACTION_ERROR_KEYS.date;
    case 'categoryId':
      return TRANSACTION_ERROR_KEYS.category;
    case 'tagIds':
      return TRANSACTION_ERROR_KEYS.tags;
    default:
      return TRANSACTION_ERROR_KEYS.invalid;
  }
}

/** Map zod issues to stable message keys, never to English sentences. */
function toValidationErrors(issues: readonly ValidationIssue[]): TransactionValidationError[] {
  return issues.map((issue) => {
    const field = issue.path.length > 0 ? String(issue.path[0]) : 'form';
    return { field, messageKey: transactionMessageKeyFor(field, issue.code) };
  });
}

type ValidatedInput =
  { ok: true; data: TransactionInput } | { ok: false; errors: TransactionValidationError[] };

/**
 * Validate the payload, then enforce the cross-field invariant: a category may
 * be omitted, but when present it must exist and its kind must match the
 * transaction (plan §4.1 / §5.2).
 */
async function validateInput(db: SQLiteDatabase, input: unknown): Promise<ValidatedInput> {
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: toValidationErrors(parsed.error.issues) };
  }

  const { categoryId, kind, tagIds } = parsed.data;
  if (categoryId !== null) {
    const categoryKind = await getCategoryKind(db, categoryId);
    if (categoryKind === null) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: TRANSACTION_ERROR_KEYS.categoryNotFound }],
      };
    }
    if (categoryKind !== kind) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: TRANSACTION_ERROR_KEYS.categoryKindMismatch }],
      };
    }
  }

  const uniqueTagIds = [...new Set(tagIds)];
  if (uniqueTagIds.length > 0) {
    const existing = await getExistingTagIds(db, uniqueTagIds);
    if (existing.length !== uniqueTagIds.length) {
      return {
        ok: false,
        errors: [{ field: 'tagIds', messageKey: TRANSACTION_ERROR_KEYS.tagNotFound }],
      };
    }
  }

  return { ok: true, data: { ...parsed.data, tagIds: uniqueTagIds } };
}

const transactionIdSchema = z.number().int().positive();

function invalidIdResult(): TransactionMutationResult {
  return { ok: false, errors: [{ field: 'id', messageKey: TRANSACTION_ERROR_KEYS.id }] };
}

function notFoundResult(): TransactionMutationResult {
  return { ok: false, errors: [{ field: 'id', messageKey: TRANSACTION_ERROR_KEYS.notFound }] };
}

function unexpectedResult(): TransactionMutationResult {
  return {
    ok: false,
    errors: [{ field: 'form', messageKey: TRANSACTION_ERROR_KEYS.unexpected }],
  };
}

/**
 * Keep raw SQLite failures behind the service boundary (plan §4.3 rule 4).
 * Expected validation failures keep their specific field keys; anything thrown
 * becomes one generic message key the form can display.
 */
async function guardWrite(
  operation: () => Promise<TransactionMutationResult>,
): Promise<TransactionMutationResult> {
  try {
    return await operation();
  } catch {
    return unexpectedResult();
  }
}

/** Validate and insert one entry. Amount, date, category, and tags are enforced. */
export async function createTransaction(
  db: SQLiteDatabase,
  input: unknown,
): Promise<TransactionMutationResult> {
  return guardWrite(async () => {
    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const now = new Date().toISOString();
    let id = 0;
    await db.withTransactionAsync(async () => {
      id = await insertTransactionRow(db, validated.data, now);
      if (validated.data.tagIds.length > 0) {
        await replaceTransactionTags(db, id, validated.data.tagIds);
      }
    });

    return { ok: true, data: { id } };
  });
}

/**
 * Replace the editable fields of an existing entry. The full payload is
 * re-validated; `group_id` and `recurring_id` are left untouched.
 */
export async function updateTransaction(
  db: SQLiteDatabase,
  id: unknown,
  input: unknown,
): Promise<TransactionMutationResult> {
  return guardWrite(async () => {
    const parsedId = transactionIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const now = new Date().toISOString();
    let changes = 0;
    await db.withTransactionAsync(async () => {
      changes = await updateTransactionRow(db, parsedId.data, validated.data, now);
      if (changes === 0) return;
      await replaceTransactionTags(db, parsedId.data, validated.data.tagIds);
    });
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}

/** Delete one entry. A missing id is reported as a typed error, not thrown. */
export async function deleteTransaction(
  db: SQLiteDatabase,
  id: unknown,
): Promise<TransactionMutationResult> {
  return guardWrite(async () => {
    const parsedId = transactionIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const changes = await deleteTransactionRow(db, parsedId.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}
