import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import {
  archiveCategory as archiveCategoryRow,
  countCategories,
  countCategoryChildren,
  getArchivedCategoryById,
  getCategoryById,
  getCategoryParentInfo,
  getNextCategorySortOrder,
  insertCategory as insertCategoryRow,
  listArchivedCategories,
  listCategories,
  restoreCategory as restoreCategoryRow,
  updateCategory as updateCategoryRow,
  type ArchivedCategoryRow,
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

  return rows.filter((row) => row.kind === kind).map(toCategoryNode);
}

function toCategoryNode(row: {
  id: number;
  name: string;
  parentId: number | null;
  kind: CategoryKind;
  color: string;
  icon: string | null;
  sortOrder: number;
}): CategoryNode {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parentId,
    kind: row.kind,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sortOrder,
  };
}

/** One active category for the management edit screen, or null when missing. */
export async function readCategory(db: SQLiteDatabase, id: number): Promise<CategoryNode | null> {
  const row = await getCategoryById(db, id);
  return row ? toCategoryNode(row) : null;
}

export interface ArchivedCategory extends CategoryNode {
  /** Name of the parent at archive time; null for a top-level category. */
  parentName: string | null;
}

function toArchivedCategory(row: ArchivedCategoryRow): ArchivedCategory {
  return { ...toCategoryNode(row), parentName: row.parentName };
}

export async function readArchivedCategories(db: SQLiteDatabase): Promise<ArchivedCategory[]> {
  const rows = await listArchivedCategories(db);
  return rows.map(toArchivedCategory);
}

export async function readArchivedCategory(
  db: SQLiteDatabase,
  id: number,
): Promise<ArchivedCategory | null> {
  const row = await getArchivedCategoryById(db, id);
  return row ? toArchivedCategory(row) : null;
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
  parentSelf: 'categories.errors.parentSelf',
  parentChildren: 'categories.errors.parentChildren',
  color: 'categories.errors.color',
  notFound: 'categories.errors.notFound',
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

interface ValidateOptions {
  /** Edit mode: the category being updated, so it cannot parent itself. */
  categoryId?: number;
  /** Edit mode: a parent with children must stay top-level. */
  hasChildren?: boolean;
}

/**
 * Validate the payload, then enforce the tree invariant: a parent may be
 * omitted, but when present it must exist, match the kind, and be top-level
 * (the app supports two category levels).
 */
async function validateInput(
  db: SQLiteDatabase,
  input: unknown,
  options: ValidateOptions = {},
): Promise<ValidatedCategoryInput> {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: toValidationErrors(parsed.error.issues) };
  }

  const { parentId, kind } = parsed.data;
  if (parentId !== null) {
    if (options.categoryId !== undefined && parentId === options.categoryId) {
      return {
        ok: false,
        errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentSelf }],
      };
    }
    if (options.hasChildren) {
      return {
        ok: false,
        errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentChildren }],
      };
    }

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

const categoryIdSchema = z.number().int().positive();

/**
 * Update a category's name, colour and parent. The kind is immutable because
 * entries already reference it; a parent with subcategories must stay top-level.
 */
export async function updateCategory(
  db: SQLiteDatabase,
  id: unknown,
  input: unknown,
): Promise<CategoryMutationResult> {
  try {
    const parsedId = categoryIdSchema.safeParse(id);
    if (!parsedId.success) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    const existing = await getCategoryById(db, parsedId.data);
    if (!existing) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    const hasChildren = (await countCategoryChildren(db, existing.id)) > 0;
    const validated = await validateInput(db, input, {
      categoryId: existing.id,
      hasChildren,
    });
    if (!validated.ok) return validated;

    if (validated.data.kind !== existing.kind) {
      return {
        ok: false,
        errors: [{ field: 'kind', messageKey: CATEGORY_ERROR_KEYS.kind }],
      };
    }

    const sortOrder =
      existing.parentId === validated.data.parentId
        ? null
        : await getNextCategorySortOrder(db, existing.kind, validated.data.parentId);

    const changes = await updateCategoryRow(db, existing.id, validated.data, sortOrder);
    if (changes === 0) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    return { ok: true, data: { id: existing.id } };
  } catch {
    return {
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    };
  }
}

/**
 * Soft-delete a category and its subcategories. Entries keep their category and
 * totals; the picker and counts only read active rows.
 */
export async function archiveCategory(
  db: SQLiteDatabase,
  id: unknown,
): Promise<CategoryMutationResult> {
  try {
    const parsedId = categoryIdSchema.safeParse(id);
    if (!parsedId.success) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    const existing = await getCategoryById(db, parsedId.data);
    if (!existing) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    const changes = await archiveCategoryRow(db, parsedId.data);
    if (changes === 0) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    return { ok: true, data: { id: parsedId.data } };
  } catch {
    return {
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    };
  }
}

/** Restore an archived category. A parent also restores its subcategories. */
export async function restoreCategory(
  db: SQLiteDatabase,
  id: unknown,
): Promise<CategoryMutationResult> {
  try {
    const parsedId = categoryIdSchema.safeParse(id);
    if (!parsedId.success) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    const existing = await getArchivedCategoryById(db, parsedId.data);
    if (!existing) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    const changes = await restoreCategoryRow(db, parsedId.data);
    if (changes === 0) {
      return {
        ok: false,
        errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
      };
    }

    return { ok: true, data: { id: parsedId.data } };
  } catch {
    return {
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    };
  }
}
