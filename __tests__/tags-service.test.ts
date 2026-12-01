import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  countAllTags,
  createTag,
  deleteTag,
  listAllTags,
  readTagDetail,
  readTagsWithUsage,
  TAG_ERROR_KEYS,
  updateTag,
} from '@/services/tags';

interface FakeTag {
  id: number;
  name: string;
  entryCount?: number;
}

class FakeTagsDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];
  readonly tags: FakeTag[];
  failWrites = false;
  private nextId: number;

  constructor(tags: FakeTag[] = []) {
    this.tags = tags;
    this.nextId = Math.max(0, ...tags.map((tag) => tag.id)) + 1;
  }

  async getAllAsync(sql: string, ...params: unknown[]): Promise<unknown[]> {
    const bound = params.length === 1 && Array.isArray(params[0]) ? (params[0] as unknown[]) : params;
    this.calls.push({ sql, params: bound });

    if (/FROM tags ORDER BY name/.test(sql)) {
      return this.tags.map((tag) => ({ id: tag.id, name: tag.name }));
    }

    if (/FROM tags t/.test(sql) && !/WHERE t\.id = \?/.test(sql)) {
      return this.tags.map((tag) => ({
        id: tag.id,
        name: tag.name,
        entry_count: tag.entryCount ?? 0,
      }));
    }

    if (/FROM tags WHERE id IN/.test(sql)) {
      const ids = bound as number[];
      return this.tags.filter((tag) => ids.includes(tag.id)).map((tag) => ({ id: tag.id }));
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async getFirstAsync(sql: string, ...params: unknown[]): Promise<unknown> {
    this.calls.push({ sql, params });

    if (/COUNT\(\*\) AS count FROM tags/.test(sql)) {
      return { count: this.tags.length };
    }

    if (/FROM tags t/.test(sql) && /WHERE t\.id = \?/.test(sql)) {
      const tag = this.tags.find((row) => row.id === params[0]);
      return tag ? { id: tag.id, name: tag.name, entry_count: tag.entryCount ?? 0 } : null;
    }

    if (/FROM tags WHERE id = \?/.test(sql)) {
      const tag = this.tags.find((row) => row.id === params[0]);
      return tag ? { id: tag.id, name: tag.name } : null;
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async runAsync(sql: string, ...params: unknown[]): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });

    if (this.failWrites) throw new Error('disk I/O error');

    if (/^INSERT INTO tags/.test(sql)) {
      const id = this.nextId++;
      this.tags.push({ id, name: String(params[0] ?? '') });
      return { changes: 1, lastInsertRowId: id };
    }

    if (/^UPDATE tags SET name/.test(sql)) {
      const [name, id] = params as [string, number];
      const tag = this.tags.find((row) => row.id === id);
      if (!tag) return { changes: 0, lastInsertRowId: 0 };
      tag.name = name;
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (/^DELETE FROM tags WHERE id/.test(sql)) {
      const index = this.tags.findIndex((row) => row.id === params[0]);
      if (index === -1) return { changes: 0, lastInsertRowId: 0 };
      this.tags.splice(index, 1);
      return { changes: 1, lastInsertRowId: 0 };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  get inserts() {
    return this.calls.filter((call) => /^INSERT INTO tags/.test(call.sql));
  }
}

function setup(tags: FakeTag[] = []) {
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

    await expect(createTag(db, '  Trip  ')).resolves.toEqual({
      ok: true,
      data: { id: 1, created: true },
    });
    expect(fake.inserts[0]?.params).toEqual(['Trip']);
  });

  it('reuses an existing tag under an Arabic spelling variant', async () => {
    const { fake, db } = setup([{ id: 3, name: 'قهوة' }]);

    await expect(createTag(db, 'قهوه')).resolves.toEqual({
      ok: true,
      data: { id: 3, created: false },
    });
    expect(fake.inserts).toHaveLength(0);
  });

  it('reuses an existing tag when only Latin case differs', async () => {
    const { fake, db } = setup([{ id: 4, name: 'Coffee' }]);

    await expect(createTag(db, 'coffee')).resolves.toEqual({
      ok: true,
      data: { id: 4, created: false },
    });
    expect(fake.inserts).toHaveLength(0);
  });

  it('creates a different name even when a variant of another tag exists', async () => {
    const { db } = setup([{ id: 4, name: 'Coffee' }]);

    await expect(createTag(db, 'Tea')).resolves.toEqual({
      ok: true,
      data: { id: 5, created: true },
    });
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
    fake.failWrites = true;

    await expect(createTag(db, 'Trip')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.unexpected }],
    });
  });
});

describe('tag management reads', () => {
  it('counts tags', async () => {
    const { db } = setup([{ id: 1, name: 'A' }, { id: 2, name: 'B' }]);
    await expect(countAllTags(db)).resolves.toBe(2);
  });

  it('lists tags with their entry counts', async () => {
    const { db } = setup([
      { id: 1, name: 'Coffee', entryCount: 4 },
      { id: 2, name: 'Work', entryCount: 0 },
    ]);

    await expect(readTagsWithUsage(db)).resolves.toEqual([
      { id: 1, name: 'Coffee', entryCount: 4 },
      { id: 2, name: 'Work', entryCount: 0 },
    ]);
  });

  it('reads one tag with its entry count and rejects a malformed id', async () => {
    const { fake, db } = setup([{ id: 7, name: 'Coffee', entryCount: 3 }]);

    await expect(readTagDetail(db, 7)).resolves.toEqual({
      id: 7,
      name: 'Coffee',
      entryCount: 3,
    });
    await expect(readTagDetail(db, 0)).resolves.toBeNull();

    expect(fake.calls).toHaveLength(1);
  });

  it('returns null for a missing tag', async () => {
    const { db } = setup();
    await expect(readTagDetail(db, 99)).resolves.toBeNull();
  });
});

describe('updateTag', () => {
  it('trims and renames an existing tag', async () => {
    const { fake, db } = setup([{ id: 2, name: 'Work' }]);

    await expect(updateTag(db, 2, '  Office  ')).resolves.toEqual({
      ok: true,
      data: { id: 2 },
    });
    expect(fake.tags[0]?.name).toBe('Office');
  });

  it('allows keeping the same name', async () => {
    const { db } = setup([{ id: 2, name: 'Work' }]);
    await expect(updateTag(db, 2, 'work')).resolves.toEqual({ ok: true, data: { id: 2 } });
  });

  it('rejects a normalized duplicate of another tag', async () => {
    const { fake, db } = setup([
      { id: 2, name: 'قهوة' },
      { id: 8, name: 'قهوه' },
    ]);

    await expect(updateTag(db, 2, 'قهوه')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'name', messageKey: TAG_ERROR_KEYS.duplicate }],
    });
    expect(fake.tags[0]?.name).toBe('قهوة');
  });

  it('rejects a missing tag, an invalid id, and an invalid name', async () => {
    const { db } = setup([{ id: 2, name: 'Work' }]);

    await expect(updateTag(db, 99, 'Office')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.notFound }],
    });
    await expect(updateTag(db, 0, 'Office')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.notFound }],
    });
    await expect(updateTag(db, 2, '   ')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'name', messageKey: TAG_ERROR_KEYS.name }],
    });
  });

  it('maps an update failure to one typed unexpected error', async () => {
    const { db, fake } = setup([{ id: 2, name: 'Work' }]);
    fake.failWrites = true;

    await expect(updateTag(db, 2, 'Office')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.unexpected }],
    });
  });
});

describe('deleteTag', () => {
  it('deletes an existing tag', async () => {
    const { db, fake } = setup([{ id: 2, name: 'Work' }]);

    await expect(deleteTag(db, 2)).resolves.toEqual({ ok: true, data: { id: 2 } });
    expect(fake.tags).toHaveLength(0);
  });

  it('rejects a missing tag or an invalid id', async () => {
    const { db } = setup();

    await expect(deleteTag(db, 99)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.notFound }],
    });
    await expect(deleteTag(db, -1)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.notFound }],
    });
  });

  it('maps a delete failure to one typed unexpected error', async () => {
    const { db, fake } = setup([{ id: 2, name: 'Work' }]);
    fake.failWrites = true;

    await expect(deleteTag(db, 2)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TAG_ERROR_KEYS.unexpected }],
    });
  });
});
