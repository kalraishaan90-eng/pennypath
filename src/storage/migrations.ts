/**
 * Schema migrations for on-device data.
 *
 * Each migration transforms the whole persisted snapshot (key -> value) from the
 * previous version to `to`. Migrations must be pure and must never delete a key
 * unless they explicitly move its data somewhere safer.
 *
 * Adding a schema change:
 *   1. Bump CURRENT_SCHEMA_VERSION in ./config.ts
 *   2. Append an entry here with the new `to` version
 *   3. Add a test in ./__tests__/migrations.test.ts
 */

export type KeyValueSnapshot = Record<string, unknown>;

export interface SchemaMigration {
  /** Schema version this migration produces. */
  to: number;
  description: string;
  migrate: (snapshot: KeyValueSnapshot) => KeyValueSnapshot;
}

/**
 * Version 1 is the initial local-first schema. It is intentionally an identity
 * migration: it documents the baseline and exercises the runner.
 */
export const SCHEMA_MIGRATIONS: SchemaMigration[] = [
  {
    to: 1,
    description: 'Initial local-first schema (IndexedDB keyval store)',
    migrate: (snapshot) => snapshot,
  },
];

export interface MigrationResult {
  snapshot: KeyValueSnapshot;
  version: number;
  applied: number[];
}

/**
 * Applies every migration with `fromVersion < to <= toVersion`, in ascending
 * order. Never mutates the input snapshot. Throws if a step fails, so the caller
 * can leave the stored version untouched (data is never half-migrated).
 */
export function applyMigrations(
  snapshot: KeyValueSnapshot,
  fromVersion: number,
  toVersion: number,
  migrations: SchemaMigration[] = SCHEMA_MIGRATIONS
): MigrationResult {
  let current: KeyValueSnapshot = { ...snapshot };
  let version = fromVersion;
  const applied: number[] = [];

  const ordered = [...migrations].sort((a, b) => a.to - b.to);

  for (const migration of ordered) {
    if (migration.to <= version || migration.to > toVersion) continue;
    const next = migration.migrate(current);
    if (!next || typeof next !== 'object' || Array.isArray(next)) {
      throw new Error(`Migration to v${migration.to} returned an invalid snapshot.`);
    }
    current = next;
    version = migration.to;
    applied.push(migration.to);
  }

  return { snapshot: current, version, applied };
}
