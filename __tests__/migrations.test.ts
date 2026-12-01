import { describe, expect, it } from '@jest/globals';

import { MIGRATION_VERSIONS, SCHEMA_VERSION } from '@/db/migrations';

describe('migrations', () => {
  it('numbers migrations contiguously from 1', () => {
    expect(MIGRATION_VERSIONS.length).toBeGreaterThan(0);
    expect(MIGRATION_VERSIONS).toEqual(MIGRATION_VERSIONS.map((_, index) => index + 1));
  });

  it('derives the schema version from the last migration', () => {
    expect(SCHEMA_VERSION).toBe(MIGRATION_VERSIONS[MIGRATION_VERSIONS.length - 1]);
    expect(Number.isInteger(SCHEMA_VERSION)).toBe(true);
    expect(SCHEMA_VERSION).toBeGreaterThan(0);
  });
});
