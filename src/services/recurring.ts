import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { getCategoryKind } from '@/db/repositories/categories';
import {
  deleteRecurringRule as deleteRecurringRuleRow,
  getRecurringRuleById,
  insertRecurringRule,
  listRecurringRules,
  setRecurringRuleActive as setRecurringRuleActiveRow,
  updateRecurringRule as updateRecurringRuleRow,
  type RecurringRule,
} from '@/db/repositories/recurring';
import { isValidIsoDate } from '@/domain/dates';

/**
 * Recurring-rule use cases (plan §5.12 / phase 7.1). Rules describe an entry to
 * repeat; generation is a separate pure engine (phase 7.2) run on app open
 * (phase 7.3). Validation mirrors transactions: money is integer piastres, the
 * category must exist and match the kind, and dates are real local calendar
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
 * Replace a rule's editable fields. `last_generated` is untouched so already
 * generated entries are never repeated after an edit.
 */
export async function updateRecurringRule(
  db: SQLiteDatabase,
  id: unknown,
  input: unknown,
): Promise<RecurringMutationResult> {
  return guardWrite(async () => {
    const parsedId = recurringIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const changes = await updateRecurringRuleRow(db, parsedId.data, validated.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}

/** Enable or disable one rule without rewriting its schedule. */
export async function setRecurringRuleActive(
  db: SQLiteDatabase,
  id: unknown,
  active: unknown,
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

    const changes = await setRecurringRuleActiveRow(db, parsedId.data, active);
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
