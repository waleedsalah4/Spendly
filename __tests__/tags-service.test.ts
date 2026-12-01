import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { createTag, listAllTags, TAG_ERROR_KEYS } from '@/services/tags';

class FakeTagsDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];
  readonly tags: { id: number; name: string }[];
  failInsert = false;
  private nextId: number;

  constructor(tags: { id: number; name: string }[] = []) {
    this.tags = tags;
    this.nextId = Math.max(0, ...tags.map((tag) => tag.id)) + 1;
  }

  async getAllAsync(sql: string, ...params: unknown[]): Promise<unknown[]> {
    const bound = params.length === 1 && Array.isArray(params[0]) ? (params[0] as unknown[]) : params;
    this.calls.push({ sql, params: bound });

    if (/FROM tags ORDER BY name/.test(sql)) return this.tags;

    if (/FROM tags WHERE id IN/.test(sql)) {
      const ids = bound as number[];
      return this.tags.filter((tag) => ids.includes(tag.id)).map((tag) => ({ id: tag.id }));
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async runAsync(sql: string, ...params: unknown[]): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });

    if (this.failInsert) throw new Error('disk I/O error');

    if (/^INSERT INTO tags/.test(sql)) {
      const id = this.nextId++;
      this.tags.push({ id, name: String(params[0] ?? '') });
      return { changes: 1, lastInsertRowId: id };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  get inserts() {
    return this.calls.filter((call) => /^INSERT INTO tags/.test(call.sql));
  }
}

function setup(tags: { id: number; name: string }[] = []) {
  const fake = new FakeTagsDatabase(tags);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

describe('listAllTags', () => {
  it('returns the tag rows in picker order', async () => {
    const { fake, db } = setup([
      { id: 1, name: 'Coffee' },
      { id: 2, name: 'Work' },
    ]);

    await expect(listAllTags(db)).resolves.toEqual([
      { id: 1, name: 'Coffee' },
      { id: 2, name: 'Work' },
    ]);
    expect(fake.calls[0]?.sql).toContain('ORDER BY name COLLATE NOCASE');
  });
});

describe('createTag', () => {
  it('trims the name, inserts it, and returns the new id', async () => {
    const { fake, db } = setup();

    await expect(createTag(db, '  Trip  ')).resolves.toEqual({ ok: true, data: { id: 1 } });
    expect(fake.inserts[0]?.params).toEqual(['Trip']);
  });

  it('reuses an existing tag under an Arabic spelling variant', async () => {
    const { fake, db } = setup([{ id: 3, name: 'قهوة' }]);

    await expect(createTag(db, 'قهوه')).resolves.toEqual({ ok: true, data: { id: 3 } });
    expect(fake.inserts).toHaveLength(0);
  });

  it('reuses an existing tag when only Latin case differs', async () => {
    const { fake, db } = setup([{ id: 4, name: 'Coffee' }]);

    await expect(createTag(db, 'coffee')).resolves.toEqual({ ok: true, data: { id: 4 } });
    expect(fake.inserts).toHaveLength(0);
  });

  it('creates a different name even when a variant of another tag exists', async () => {
    const { db } = setup([{ id: 4, name: 'Coffee' }]);

    await expect(createTag(db, 'Tea')).resolves.toEqual({ ok: true, data: { id: 5 } });
  });

  it('rejects an empty, whitespace-only, non-string, or too-long name', async () => {
    for (const name of ['', '   ', 42, null, 'x'.repeat(41)]) {
      const { fake, db } = setup();
      const result = await createTag(db, name);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]?.field).toBe('name');
        expect(result.errors[0]?.messageKey).toBe(
          typeof name === 'string' && name.length > 40
            ? TAG_ERROR_KEYS.nameLength
            : TAG_ERROR_KEYS.name,
        );
      }
      expect(fake.inserts).toHaveLength(0);
    }
  });

  it('maps an insert failure to one typed unexpected error', async () => {
    const { db, fake } = setup();
    fake.failInsert = true;

    await expect(createTag(db, 'Trip')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.unexpected }],
    });
  });
});
