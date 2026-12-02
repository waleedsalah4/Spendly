import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { getCategoryKind } from '@/db/repositories/categories';
import {
  deleteRecurringRule as deleteRecurringRuleRow,
  getRecurringRuleById,
  insertRecurringRule,
  listRecurringRules,
  setRecurringRuleActive as setRecurringRuleActiveRow,
  setRecurringRuleLastGenerated,
  updateRecurringRule as updateRecurringRuleRow,
  type RecurringRule,
} from '@/db/repositories/recurring';
import { insertGeneratedTransaction } from '@/db/repositories/transactions';
import { addDaysIso, isValidIsoDate, todayIso } from '@/domain/dates';
import { generateDue, getDueDates, type RecurrenceSpec } from '@/domain/recurrence';

/**
 * Recurring-rule use cases (plan §5.12 / phases 7.1–7.3). Rules describe an
 * entry to repeat; generation is a separate pure engine (phase 7.2) run on app
 * open (phase 7.3). Validation mirrors transactions: money is integer piastres,
 * the category must exist and match the kind, and dates are real local calendar
 * days.
 */

export type { RecurringRule };

export const RECURRING_ERROR_KEYS = {
  invalid: 'recurring.errors.invalid',
  kind: 'recurring.errors.kind',
  amount: 'recurring.errors.amount',
  amountPositive: 'recurring.errors.amountPositive',
  date: 'recurring.errors.date',
  dateFormat: 'recurring.errors.dateFormat',
  endDateOrder: 'recurring.errors.endDateOrder',
  frequency: 'recurring.errors.frequency',
  interval: 'recurring.errors.interval',
  category: 'recurring.errors.category',
  categoryNotFound: 'recurring.errors.categoryNotFound',
  categoryKindMismatch: 'recurring.errors.categoryKindMismatch',
  id: 'recurring.errors.id',
  notFound: 'recurring.errors.notFound',
  unexpected: 'recurring.errors.unexpected',
} as const;

/**
 * The single validation contract for writing a rule. The 7.4 form reuses this
 * schema with `zodResolver`, so the form and the service cannot disagree.
 */
export const recurringRuleInputSchema = z.object({
  kind: z.enum(['expense', 'income']),
  amountMinor: z.number().int().positive(),
  description: z.string().optional().default(''),
  categoryId: z.number().int().positive().nullable().optional().default(null),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  interval: z.number().int().positive().optional().default(1),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isValidIsoDate),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isValidIsoDate)
    .nullable()
    .optional()
    .default(null),
  active: z.boolean().optional().default(true),
});

export type RecurringRuleInput = z.infer<typeof recurringRuleInputSchema>;

export interface RecurringValidationError {
  field: string;
  messageKey: string;
}

export type RecurringMutationResult =
  { ok: true; data: { id: number } } | { ok: false; errors: RecurringValidationError[] };

/** How many entries an app-open generation run inserted. */
export interface RecurringGenerationSummary {
  created: number;
}

export type RecurringGenerationResult =
  | { ok: true; data: RecurringGenerationSummary }
  | { ok: false; errors: RecurringValidationError[] };

interface ValidationIssue {
  code: string;
  path: PropertyKey[];
}

/** Map a zod issue to the same stable message key the service returns. */
export function recurringMessageKeyFor(field: string, code: string): string {
  switch (field) {
    case 'kind':
      return RECURRING_ERROR_KEYS.kind;
    case 'amountMinor':
      return code === 'too_small'
        ? RECURRING_ERROR_KEYS.amountPositive
        : RECURRING_ERROR_KEYS.amount;
    case 'startDate':
    case 'endDate':
      return code === 'invalid_format'
        ? RECURRING_ERROR_KEYS.dateFormat
        : RECURRING_ERROR_KEYS.date;
    case 'frequency':
      return RECURRING_ERROR_KEYS.frequency;
    case 'interval':
      return RECURRING_ERROR_KEYS.interval;
    case 'categoryId':
      return RECURRING_ERROR_KEYS.category;
    default:
      return RECURRING_ERROR_KEYS.invalid;
  }
}

function toValidationErrors(issues: readonly ValidationIssue[]): RecurringValidationError[] {
  return issues.map((issue) => {
    const field = issue.path.length > 0 ? String(issue.path[0]) : 'form';
    return { field, messageKey: recurringMessageKeyFor(field, issue.code) };
  });
}

type ValidatedInput =
  { ok: true; data: RecurringRuleInput } | { ok: false; errors: RecurringValidationError[] };

/**
 * Validate the payload, then enforce the cross-field invariants: an end date
 * may be omitted, but when present it cannot be before the start date, and a
 * category must exist and match the rule's kind.
 */
async function validateInput(db: SQLiteDatabase, input: unknown): Promise<ValidatedInput> {
  const parsed = recurringRuleInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: toValidationErrors(parsed.error.issues) };
  }

  const { categoryId, endDate, kind, startDate } = parsed.data;
  if (endDate !== null && endDate < startDate) {
    return {
      ok: false,
      errors: [{ field: 'endDate', messageKey: RECURRING_ERROR_KEYS.endDateOrder }],
    };
  }

  if (categoryId !== null) {
    const categoryKind = await getCategoryKind(db, categoryId);
    if (categoryKind === null) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: RECURRING_ERROR_KEYS.categoryNotFound }],
      };
    }
    if (categoryKind !== kind) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: RECURRING_ERROR_KEYS.categoryKindMismatch }],
      };
    }
  }

  return { ok: true, data: parsed.data };
}

const recurringIdSchema = z.number().int().positive();

function invalidIdResult(): RecurringMutationResult {
  return { ok: false, errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.id }] };
}

function notFoundResult(): RecurringMutationResult {
  return { ok: false, errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.notFound }] };
}

function unexpectedResult(): RecurringMutationResult {
  return { ok: false, errors: [{ field: 'form', messageKey: RECURRING_ERROR_KEYS.unexpected }] };
}

async function guardWrite(
  operation: () => Promise<RecurringMutationResult>,
): Promise<RecurringMutationResult> {
  try {
    return await operation();
  } catch {
    return unexpectedResult();
  }
}

/**
 * The date a resumed rule should treat as already generated (decision 68).
 * Every occurrence before today is considered consumed, so pausing a rule for
 * three months and re-enabling it does not insert three months of history.
 * Today's occurrence is deliberately left due: if the rule fires today, the
 * immediate generation run still creates it.
 */
function resumeCursor(
  spec: RecurrenceSpec,
  lastGenerated: string | null,
  today: string,
): string | null {
  const yesterday = addDaysIso(today, -1);
  if (yesterday < spec.startDate) return null;

  const dates = getDueDates(spec, null, yesterday);
  const candidate = dates.length > 0 ? dates[dates.length - 1] : undefined;
  if (!candidate) return null;

  return lastGenerated === null || candidate > lastGenerated ? candidate : null;
}

/** Every rule, active first, for the 7.4 management list. */
export async function readRecurringRules(db: SQLiteDatabase): Promise<RecurringRule[]> {
  return listRecurringRules(db);
}

/** One rule, or null when the id is unknown or malformed. */
export async function readRecurringRule(
  db: SQLiteDatabase,
  id: number,
): Promise<RecurringRule | null> {
  if (!recurringIdSchema.safeParse(id).success) return null;
  return getRecurringRuleById(db, id);
}

/**
 * The app-open generation run (plan §5.12 / phase 7.3). Reads every rule inside
 * one transaction, asks the pure engine which entries are due up to `upToDate`,
 * inserts them, and advances each rule's `last_generated` to its latest inserted
 * date. The rules are read inside the transaction so two runs cannot both see an
 * old cursor; entries and cursors commit or roll back together.
 *
 * The date defaults to today and can be passed explicitly by tests. An
 * inactive rule contributes nothing (decision 68).
 */
export async function generateRecurringEntries(
  db: SQLiteDatabase,
  upToDate: string = todayIso(),
): Promise<RecurringGenerationResult> {
  try {
    if (!isValidIsoDate(upToDate)) {
      return {
        ok: false,
        errors: [{ field: 'upToDate', messageKey: RECURRING_ERROR_KEYS.date }],
      };
    }

    const now = new Date().toISOString();
    let created = 0;

    await db.withTransactionAsync(async () => {
      const rules = await listRecurringRules(db);
      const entries = generateDue(rules, upToDate);
      if (entries.length === 0) return;

      const lastByRule = new Map<number, string>();
      for (const entry of entries) {
        const previous = lastByRule.get(entry.ruleId);
        if (!previous || entry.date > previous) lastByRule.set(entry.ruleId, entry.date);
      }

      for (const entry of entries) {
        await insertGeneratedTransaction(
          db,
          {
            kind: entry.kind,
            amountMinor: entry.amountMinor,
            date: entry.date,
            description: entry.description,
            note: null,
            categoryId: entry.categoryId,
            recurringId: entry.ruleId,
          },
          now,
        );
      }

      for (const [ruleId, lastDate] of lastByRule) {
        await setRecurringRuleLastGenerated(db, ruleId, lastDate);
      }

      created = entries.length;
    });

    return { ok: true, data: { created } };
  } catch {
    return {
      ok: false,
      errors: [{ field: 'form', messageKey: RECURRING_ERROR_KEYS.unexpected }],
    };
  }
}

/** Validate and insert one rule. */
export async function createRecurringRule(
  db: SQLiteDatabase,
  input: unknown,
): Promise<RecurringMutationResult> {
  return guardWrite(async () => {
    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const id = await insertRecurringRule(db, validated.data);
    return { ok: true, data: { id } };
  });
}

/**
 * Replace a rule's editable fields. `last_generated` is normally untouched so
 * already generated entries are never repeated after an edit. The one exception
 * is re-enabling a paused rule: the cursor advances past the paused period so
 * the next generation does not replay it (decision 68). Today's occurrence, if
 * any, stays due.
 */
export async function updateRecurringRule(
  db: SQLiteDatabase,
  id: unknown,
  input: unknown,
  today: string = todayIso(),
): Promise<RecurringMutationResult> {
  return guardWrite(async () => {
    const parsedId = recurringIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const existing = await getRecurringRuleById(db, parsedId.data);
    if (!existing) return notFoundResult();

    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const advanceTo =
      !existing.active && validated.data.active
        ? resumeCursor(validated.data, existing.lastGenerated, today)
        : null;

    let changes = 0;
    await db.withTransactionAsync(async () => {
      changes = await updateRecurringRuleRow(db, parsedId.data, validated.data);
      if (changes > 0 && advanceTo) {
        await setRecurringRuleLastGenerated(db, parsedId.data, advanceTo);
      }
    });
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}

/** Enable or disable one rule without rewriting its schedule. */
export async function setRecurringRuleActive(
  db: SQLiteDatabase,
  id: unknown,
  active: unknown,
  today: string = todayIso(),
): Promise<RecurringMutationResult> {
  return guardWrite(async () => {
    const parsedId = recurringIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();
    if (typeof active !== 'boolean') {
      return {
        ok: false,
        errors: [{ field: 'active', messageKey: RECURRING_ERROR_KEYS.invalid }],
      };
    }

    const existing = await getRecurringRuleById(db, parsedId.data);
    if (!existing) return notFoundResult();

    const advanceTo =
      active && !existing.active ? resumeCursor(existing, existing.lastGenerated, today) : null;

    let changes = 0;
    await db.withTransactionAsync(async () => {
      changes = await setRecurringRuleActiveRow(db, parsedId.data, active);
      if (changes > 0 && advanceTo) {
        await setRecurringRuleLastGenerated(db, parsedId.data, advanceTo);
      }
    });
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}

/**
 * Delete one rule. Entries it already generated remain and lose their link
 * (`ON DELETE SET NULL`), so deleting a rule never deletes history.
 */
export async function deleteRecurringRule(
  db: SQLiteDatabase,
  id: unknown,
): Promise<RecurringMutationResult> {
  return guardWrite(async () => {
    const parsedId = recurringIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const changes = await deleteRecurringRuleRow(db, parsedId.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}
