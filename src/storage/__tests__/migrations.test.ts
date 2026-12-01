import { describe, it, expect } from 'vitest';
import { applyMigrations, SCHEMA_MIGRATIONS, type SchemaMigration } from '../migrations';
import { CURRENT_SCHEMA_VERSION } from '../config';

describe('Storage schema migrations', () => {
  it('applies each pending migration in ascending version order', () => {
    const registry: SchemaMigration[] = [
      {
        to: 2,
        description: 'rename balance to openingBalance',
        migrate: (s) => {
          const next = { ...s };
          if ('balance' in next) {
            next.openingBalance = next.balance;
            delete next.balance;
          }
          return next;
        },
      },
      {
        to: 1,
        description: 'identity',
        migrate: (s) => s,
      },
    ];

    const input = { balance: 5000, 'pennypath_goals': [] };
    const result = applyMigrations(input, 0, 2, registry);

    expect(result.version).toBe(2);
    expect(result.applied).toEqual([1, 2]);
    expect(result.snapshot).toEqual({ openingBalance: 5000, 'pennypath_goals': [] });

    // The input snapshot must never be mutated.
    expect(input).toEqual({ balance: 5000, 'pennypath_goals': [] });
  });

  it('skips migrations that are already applied or beyond the target version', () => {
    const registry: SchemaMigration[] = [
      { to: 1, description: 'v1', migrate: (s) => s },
      { to: 2, description: 'v2', migrate: (s) => ({ ...s, v2: true }) },
      { to: 3, description: 'v3', migrate: (s) => ({ ...s, v3: true }) },
    ];

    const result = applyMigrations({ seed: 1 }, 1, 2, registry);

    expect(result.version).toBe(2);
    expect(result.applied).toEqual([2]);
    expect(result.snapshot).toEqual({ seed: 1, v2: true });
  });

  it('propagates a failing migration so the stored version is not advanced', () => {
    const registry: SchemaMigration[] = [
      {
        to: 1,
        description: 'broken',
        migrate: () => {
          throw new Error('corrupt data');
        },
      },
    ];

    expect(() => applyMigrations({}, 0, 1, registry)).toThrow(/corrupt data/);
  });

  it('rejects a migration that returns a non-object snapshot', () => {
    const registry: SchemaMigration[] = [
      { to: 1, description: 'bad', migrate: () => [] as unknown as Record<string, unknown> },
    ];

    expect(() => applyMigrations({}, 0, 1, registry)).toThrow(/invalid snapshot/);
  });

  it('registers a migration for the current schema version', () => {
    const versions = SCHEMA_MIGRATIONS.map((m) => m.to);
    expect(versions).toContain(CURRENT_SCHEMA_VERSION);
  });
});
