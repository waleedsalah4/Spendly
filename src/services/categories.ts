import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import {
  countCategories,
  getCategoryParentInfo,
  insertCategory as insertCategoryRow,
  listCategories,
} from '@/db/repositories/categories';
import type { CategoryKind, CategoryNode } from '@/domain/categories';

/**
 * Use cases for categories (plan §4.3 / §5.2). The category picker in milestone
 * 2 and the Settings counts both come through here.
 */

export async function countActiveCategories(db: SQLiteDatabase): Promise<number> {
  return countCategories(db);
}

/** Active categories of one kind, mapped to the UI-facing tree node. */
export async function readCategories(
  db: SQLiteDatabase,
  kind: CategoryKind,
): Promise<CategoryNode[]> {
  const rows = await listCategories(db);

  return rows
    .filter((row) => row.kind === kind)
    .map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parentId,
      kind: row.kind,
      color: row.color,
      icon: row.icon,
      sortOrder: row.sortOrder,
    }));
}

/**
 * Message keys returned by the category write use case. The service never
 * returns a translated sentence; the UI resolves these keys through i18n.
 */
export const CATEGORY_ERROR_KEYS = {
  invalid: 'categories.errors.invalid',
  name: 'categories.errors.name',
  nameLength: 'categories.errors.nameLength',
  kind: 'categories.errors.kind',
  parent: 'categories.errors.parent',
  parentNotFound: 'categories.errors.parentNotFound',
  parentKind: 'categories.errors.parentKind',
  parentDepth: 'categories.errors.parentDepth',
  color: 'categories.errors.color',
  unexpected: 'categories.errors.unexpected',
} as const;

/**
 * The single validation contract for creating a category. Names are trimmed and
 * capped at 60 characters; colours are six-digit hex values; parents are
 * optional, but when present they must be top-level and of the same kind.
 */
export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(['expense', 'income']),
  parentId: z.number().int().positive().nullable().optional().default(null),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .transform((value) => value.toLowerCase()),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;

export interface CategoryValidationError {
  field: string;
  messageKey: string;
}

export type CategoryMutationResult =
  { ok: true; data: { id: number } } | { ok: false; errors: CategoryValidationError[] };

interface ValidationIssue {
  code: string;
  path: PropertyKey[];
}

/** Map a zod issue to the same stable message key the service returns. */
export function categoryMessageKeyFor(field: string, code: string): string {
  switch (field) {
    case 'name':
      return code === 'too_big' ? CATEGORY_ERROR_KEYS.nameLength : CATEGORY_ERROR_KEYS.name;
    case 'kind':
      return CATEGORY_ERROR_KEYS.kind;
    case 'parentId':
      return CATEGORY_ERROR_KEYS.parent;
    case 'color':
      return CATEGORY_ERROR_KEYS.color;
    default:
      return CATEGORY_ERROR_KEYS.invalid;
  }
}

/** Map zod issues to stable message keys, never to English sentences. */
function toValidationErrors(issues: readonly ValidationIssue[]): CategoryValidationError[] {
  return issues.map((issue) => {
    const field = issue.path.length > 0 ? String(issue.path[0]) : 'form';
    return { field, messageKey: categoryMessageKeyFor(field, issue.code) };
  });
}

type ValidatedCategoryInput =
  { ok: true; data: CategoryInput } | { ok: false; errors: CategoryValidationError[] };

/**
 * Validate the payload, then enforce the tree invariant: a parent may be
 * omitted, but when present it must exist, match the kind, and be top-level
 * (the app supports two category levels).
 */
async function validateInput(db: SQLiteDatabase, input: unknown): Promise<ValidatedCategoryInput> {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: toValidationErrors(parsed.error.issues) };
  }

  const { parentId, kind } = parsed.data;
  if (parentId !== null) {
    const parent = await getCategoryParentInfo(db, parentId);
    if (!parent) {
      return {
        ok: false,
        errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentNotFound }],
      };
    }
    if (parent.kind !== kind) {
      return {
        ok: false,
        errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentKind }],
      };
    }
    if (parent.parentId !== null) {
      return {
        ok: false,
        errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentDepth }],
      };
    }
  }

  return { ok: true, data: parsed.data };
}

/**
 * Validate and insert one category. The repository computes the next
 * `sort_order` among siblings, so the service only owns the rules.
 */
export async function createCategory(
  db: SQLiteDatabase,
  input: unknown,
): Promise<CategoryMutationResult> {
  try {
    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const id = await insertCategoryRow(db, validated.data);
    return { ok: true, data: { id } };
  } catch {
    return {
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    };
  }
}
