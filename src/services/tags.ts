import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { insertTag, listTags, type Tag } from '@/db/repositories/tags';
import { normalizeForSearch } from '@/domain/text';

/**
 * Tag use cases (plan §5.10 / phase 6.5a). Tags are user vocabulary: creating one
 * that already exists under an Arabic spelling variant reuses the existing tag
 * instead of adding a near-duplicate, because matching is always normalized and
 * stored text is never rewritten (plan §4.2 / §7.1).
 */

export type { Tag };

export const TAG_ERROR_KEYS = {
  name: 'tags.errors.name',
  nameLength: 'tags.errors.nameLength',
  unexpected: 'tags.errors.unexpected',
} as const;

export interface TagValidationError {
  field: string;
  messageKey: string;
}

export type TagMutationResult =
  { ok: true; data: { id: number } } | { ok: false; errors: TagValidationError[] };

/** The single validation contract for a tag name; the inline create reuses it. */
export const tagNameSchema = z.string().trim().min(1).max(40);

export async function listAllTags(db: SQLiteDatabase): Promise<Tag[]> {
  return listTags(db);
}

/**
 * Create a tag, or return the id of an existing one whose name matches under the
 * Arabic-aware normalizer. Validation failures and unexpected database errors
 * are typed results; raw SQLite errors never escape the service (plan §4.3).
 */
export async function createTag(db: SQLiteDatabase, name: unknown): Promise<TagMutationResult> {
  try {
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

    const normalized = normalizeForSearch(parsed.data);
    const existing = await listTags(db);
    const match = existing.find((tag) => normalizeForSearch(tag.name) === normalized);
    if (match) {
      return { ok: true, data: { id: match.id } };
    }

    const id = await insertTag(db, parsed.data);
    return { ok: true, data: { id } };
  } catch {
    return { ok: false, errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.unexpected }] };
  }
}
