import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import {
  countTags,
  deleteTag as deleteTagRow,
  getTagById,
  getTagUsage,
  insertTag,
  listTags,
  listTagsWithUsage,
  updateTagName,
  type Tag,
  type TagUsage,
} from '@/db/repositories/tags';
import { normalizeForSearch } from '@/domain/text';

/**
 * Tag use cases (plan §5.10 / phases 6.5a–6.6). Tags are user vocabulary:
 * creating one that already exists under an Arabic spelling variant reuses the
 * existing tag instead of adding a near-duplicate, because matching is always
 * normalized and stored text is never rewritten (plan §4.2 / §7.1). Renaming
 * rejects a duplicate instead of merging, and deletion cascades the entry links.
 */

export type { Tag, TagUsage };

/** A tag plus its entry count, used by the management edit screen. */
export type TagDetail = TagUsage;

export const TAG_ERROR_KEYS = {
  invalid: 'tags.errors.invalid',
  name: 'tags.errors.name',
  nameLength: 'tags.errors.nameLength',
  duplicate: 'tags.errors.duplicate',
  notFound: 'tags.errors.notFound',
  unexpected: 'tags.errors.unexpected',
} as const;

export interface TagValidationError {
  field: string;
  messageKey: string;
}

export type TagMutationResult =
  | { ok: true; data: { id: number; created?: boolean } }
  | { ok: false; errors: TagValidationError[] };

/** The single validation contract for a tag name; the picker and form reuse it. */
export const tagNameSchema = z.string().trim().min(1).max(40);

/** Form schema for the management create/edit pages (zodResolver shape). */
export const tagFormSchema = z.object({ name: tagNameSchema });

export type TagFormInput = z.infer<typeof tagFormSchema>;

const tagIdSchema = z.number().int().positive();

function notFoundResult(): TagMutationResult {
  return { ok: false, errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.notFound }] };
}

function unexpectedResult(): TagMutationResult {
  return { ok: false, errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.unexpected }] };
}

type ValidatedName = { ok: true; data: string } | { ok: false; errors: TagValidationError[] };

function validateName(name: unknown): ValidatedName {
  const parsed = tagNameSchema.safeParse(name);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.code === 'too_big');
    return {
      ok: false,
      errors: [
        {
          field: 'name',
          messageKey: tooLong ? TAG_ERROR_KEYS.nameLength : TAG_ERROR_KEYS.name,
        },
      ],
    };
  }

  return { ok: true, data: parsed.data };
}

/** Map a zod issue to the same stable message key the service returns. */
export function tagMessageKeyFor(field: string, code: string): string {
  if (field !== 'name') return TAG_ERROR_KEYS.invalid;
  return code === 'too_big' ? TAG_ERROR_KEYS.nameLength : TAG_ERROR_KEYS.name;
}

export async function listAllTags(db: SQLiteDatabase): Promise<Tag[]> {
  return listTags(db);
}

/** Tags with entry counts, for the Settings management list. */
export async function readTagsWithUsage(db: SQLiteDatabase): Promise<TagUsage[]> {
  return listTagsWithUsage(db);
}

export async function countAllTags(db: SQLiteDatabase): Promise<number> {
  return countTags(db);
}

/** One tag with its usage count, or null when the id is unknown or malformed. */
export async function readTagDetail(db: SQLiteDatabase, id: number): Promise<TagDetail | null> {
  if (!tagIdSchema.safeParse(id).success) return null;
  return getTagUsage(db, id);
}

/**
 * Create a tag, or return the id of an existing one whose name matches under the
 * Arabic-aware normalizer (`created: false` lets the management form tell the
 * user the tag already exists). Validation failures and unexpected database
 * errors are typed results; raw SQLite errors never escape the service.
 */
export async function createTag(db: SQLiteDatabase, name: unknown): Promise<TagMutationResult> {
  try {
    const validated = validateName(name);
    if (!validated.ok) return validated;

    const normalized = normalizeForSearch(validated.data);
    const existing = await listTags(db);
    const match = existing.find((tag) => normalizeForSearch(tag.name) === normalized);
    if (match) {
      return { ok: true, data: { id: match.id, created: false } };
    }

    const id = await insertTag(db, validated.data);
    return { ok: true, data: { id, created: true } };
  } catch {
    return unexpectedResult();
  }
}

/**
 * Rename one tag. A name that normalizes to another existing tag is rejected
 * rather than merged, so no entry links are silently rerouted.
 */
export async function updateTag(
  db: SQLiteDatabase,
  id: unknown,
  name: unknown,
): Promise<TagMutationResult> {
  try {
    const parsedId = tagIdSchema.safeParse(id);
    if (!parsedId.success) return notFoundResult();

    const existing = await getTagById(db, parsedId.data);
    if (!existing) return notFoundResult();

    const validated = validateName(name);
    if (!validated.ok) return validated;

    const normalized = normalizeForSearch(validated.data);
    const tags = await listTags(db);
    const duplicate = tags.find(
      (tag) => tag.id !== parsedId.data && normalizeForSearch(tag.name) === normalized,
    );
    if (duplicate) {
      return {
        ok: false,
        errors: [{ field: 'name', messageKey: TAG_ERROR_KEYS.duplicate }],
      };
    }

    const changes = await updateTagName(db, parsedId.data, validated.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  } catch {
    return unexpectedResult();
  }
}

/**
 * Delete one tag. The `transaction_tags` rows cascade away; the entries keep all
 * of their other data. The UI confirms this with the usage count first.
 */
export async function deleteTag(db: SQLiteDatabase, id: unknown): Promise<TagMutationResult> {
  try {
    const parsedId = tagIdSchema.safeParse(id);
    if (!parsedId.success) return notFoundResult();

    const existing = await getTagById(db, parsedId.data);
    if (!existing) return notFoundResult();

    const changes = await deleteTagRow(db, parsedId.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  } catch {
    return unexpectedResult();
  }
}
