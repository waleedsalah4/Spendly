import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { buildCategoryGroups, filterCategoryGroups, type CategoryNode } from '@/domain/categories';
import { readCategories } from '@/services/categories';

function node(overrides: Partial<CategoryNode> & Pick<CategoryNode, 'id' | 'name'>): CategoryNode {
  return {
    parentId: null,
    kind: 'expense',
    color: '#000000',
    icon: null,
    sortOrder: 0,
    ...overrides,
  };
}

describe('buildCategoryGroups', () => {
  it('nests children under their parent and sorts both levels', () => {
    const nodes = [
      node({ id: 1, name: 'Food', sortOrder: 1 }),
      node({ id: 2, name: 'Coffee', parentId: 1, sortOrder: 2 }),
      node({ id: 3, name: 'Groceries', parentId: 1, sortOrder: 1 }),
      node({ id: 4, name: 'Transport', sortOrder: 0 }),
    ];

    const groups = buildCategoryGroups(nodes);

    expect(groups.map((group) => group.parent.name)).toEqual(['Transport', 'Food']);
    expect(groups[1]?.children.map((child) => child.name)).toEqual(['Groceries', 'Coffee']);
    expect(groups[0]?.children).toEqual([]);
  });

  it('breaks equal sort orders by name', () => {
    const groups = buildCategoryGroups([
      node({ id: 2, name: 'Beta', sortOrder: 0 }),
      node({ id: 1, name: 'Alpha', sortOrder: 0 }),
    ]);

    expect(groups.map((group) => group.parent.name)).toEqual(['Alpha', 'Beta']);
  });

  it('promotes an orphan child so it stays selectable', () => {
    const orphan = node({ id: 9, name: 'Orphan', parentId: 404 });

    expect(buildCategoryGroups([orphan])).toEqual([{ parent: orphan, children: [] }]);
  });

  it('promotes a grandchild because only two levels are supported', () => {
    const groups = buildCategoryGroups([
      node({ id: 1, name: 'Parent' }),
      node({ id: 2, name: 'Child', parentId: 1 }),
      node({ id: 3, name: 'Grandchild', parentId: 2 }),
    ]);

    expect(groups.map((group) => group.parent.name).sort()).toEqual(['Grandchild', 'Parent']);
    expect(
      groups.find((group) => group.parent.id === 1)?.children.map((child) => child.name),
    ).toEqual(['Child']);
  });

  it('returns an empty array for no nodes', () => {
    expect(buildCategoryGroups([])).toEqual([]);
  });
});

describe('filterCategoryGroups', () => {
  const groups = buildCategoryGroups([
    node({ id: 1, name: 'Food and Drinks' }),
    node({ id: 2, name: 'Coffee', parentId: 1 }),
    node({ id: 3, name: 'Groceries', parentId: 1 }),
    node({ id: 4, name: 'Transport' }),
  ]);

  it('returns every group for a blank query', () => {
    expect(filterCategoryGroups(groups, '')).toEqual(groups);
    expect(filterCategoryGroups(groups, '   ')).toEqual(groups);
  });

  it('keeps all children when the parent matches', () => {
    const result = filterCategoryGroups(groups, 'food');

    expect(result).toHaveLength(1);
    expect(result[0]?.children.map((child) => child.name)).toEqual(['Coffee', 'Groceries']);
  });

  it('keeps only matching children when a child matches', () => {
    const result = filterCategoryGroups(groups, 'coffee');

    expect(result).toHaveLength(1);
    expect(result[0]?.parent.name).toBe('Food and Drinks');
    expect(result[0]?.children.map((child) => child.name)).toEqual(['Coffee']);
  });

  it('matches case-insensitively and ignores surrounding spaces', () => {
    const result = filterCategoryGroups(groups, '  COFFEE  ');

    expect(result[0]?.children).toHaveLength(1);
  });

  it('drops groups with no match', () => {
    expect(filterCategoryGroups(groups, 'zzz')).toEqual([]);
  });

  it('normalizes Arabic spelling variants', () => {
    const arabic = buildCategoryGroups([
      node({ id: 1, name: 'الطعام والشراب' }),
      node({ id: 2, name: 'القهوة', parentId: 1 }),
      node({ id: 3, name: 'أسواق', parentId: 1 }),
    ]);

    expect(filterCategoryGroups(arabic, 'القهوه')[0]?.children.map((child) => child.name)).toEqual([
      'القهوة',
    ]);
    expect(filterCategoryGroups(arabic, 'اسواق')[0]?.children.map((child) => child.name)).toEqual([
      'أسواق',
    ]);
  });

  it('does not mutate the input groups', () => {
    const before = groups.map((group) => ({ parent: group.parent, children: [...group.children] }));

    filterCategoryGroups(groups, 'coffee');

    expect(groups).toEqual(before);
  });
});

class FakeDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];

  constructor(private readonly rows: unknown[]) {}

  async getAllAsync(sql: string, ...params: unknown[]): Promise<unknown[]> {
    this.calls.push({ sql, params });
    return this.rows;
  }
}

describe('readCategories', () => {
  it('maps active rows and keeps only the requested kind', async () => {
    const fake = new FakeDatabase([
      {
        id: 1,
        name: 'Food',
        parent_id: null,
        kind: 'expense',
        color: '#f59e0b',
        icon: null,
        sort_order: 0,
        archived: 0,
      },
      {
        id: 2,
        name: 'Salary',
        parent_id: null,
        kind: 'income',
        color: '#22c55e',
        icon: null,
        sort_order: 1,
        archived: 0,
      },
      {
        id: 3,
        name: 'Coffee',
        parent_id: 1,
        kind: 'expense',
        color: '#b45309',
        icon: 'coffee',
        sort_order: 0,
        archived: 0,
      },
    ]);
    const db = fake as unknown as SQLiteDatabase;

    await expect(readCategories(db, 'expense')).resolves.toEqual([
      {
        id: 1,
        name: 'Food',
        parentId: null,
        kind: 'expense',
        color: '#f59e0b',
        icon: null,
        sortOrder: 0,
      },
      {
        id: 3,
        name: 'Coffee',
        parentId: 1,
        kind: 'expense',
        color: '#b45309',
        icon: 'coffee',
        sortOrder: 0,
      },
    ]);
    expect(fake.calls[0]?.sql).toContain('archived = 0');
  });

  it('returns an empty list when the table has no rows', async () => {
    const db = new FakeDatabase([]) as unknown as SQLiteDatabase;

    await expect(readCategories(db, 'income')).resolves.toEqual([]);
  });
});
