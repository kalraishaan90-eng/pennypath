import { describe, it, expect } from 'vitest';
import { validateBackupJson } from '../validator';

const base = {
  app: 'PennyPath',
  version: '1.0.0',
  schemaVersion: 1,
  exportedAt: '2026-12-01T00:00:00.000Z',
  transactions: [],
  envelopes: [],
  goals: [],
  reminders: [],
  obligations: [],
};

describe('Strict backup validation', () => {
  it('accepts a well-formed backup and its extras map', () => {
    const preview = validateBackupJson(
      JSON.stringify({
        ...base,
        extras: { 'pennypath_connected_accounts_v1': [{ id: 'acc-1', source: 'hdfc' }] },
      })
    );

    expect(preview.isValid).toBe(true);
    expect(preview.data?.extras).toEqual({
      'pennypath_connected_accounts_v1': [{ id: 'acc-1', source: 'hdfc' }],
    });
  });

  it('rejects unknown top-level fields', () => {
    const preview = validateBackupJson(JSON.stringify({ ...base, evil: 'payload' }));

    expect(preview.isValid).toBe(false);
    expect(preview.error).toMatch(/Unrecognized backup field: "evil"/);
  });

  it('rejects a schema version newer than this build', () => {
    const preview = validateBackupJson(JSON.stringify({ ...base, schemaVersion: 99 }));

    expect(preview.isValid).toBe(false);
    expect(preview.error).toMatch(/Incompatible backup schema version/);
  });

  it('rejects non-object extras', () => {
    const preview = validateBackupJson(JSON.stringify({ ...base, extras: [1, 2, 3] }));

    expect(preview.isValid).toBe(false);
    expect(preview.error).toMatch(/field "extras" must be an object/);
  });

  it('rejects a transaction with a non-finite amount', () => {
    const preview = validateBackupJson(
      JSON.stringify({
        ...base,
        transactions: [{ id: 'tx-1', amount: null }],
      })
    );

    expect(preview.isValid).toBe(false);
    expect(preview.error).toMatch(/invalid amount/);
  });

  it('rejects an oversized file', () => {
    const preview = validateBackupJson(JSON.stringify({ ...base, notes: 'x'.repeat(3 * 1024 * 1024) }));
    expect(preview.isValid).toBe(false);
  });
});
