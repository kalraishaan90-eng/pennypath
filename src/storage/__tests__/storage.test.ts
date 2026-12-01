import { describe, it, expect, beforeEach, vi } from 'vitest';
import { storage } from '../storage';
import { validateBackupJson } from '../validator';
import { MAX_BACKUP_SIZE_BYTES } from '../config';

describe('PennyPath Storage Module (Phase 3A)', () => {
  beforeEach(async () => {
    await storage.wipe(false);
    localStorage.clear();
  });

  it('persists and loads financial domain entities via storage safely', async () => {
    const testProfile = {
      id: 'usr-earner',
      mode: 'earner' as const,
      name: 'Arjun Sharma',
      monthlyIncome: 38000,
      language: 'en' as const,
    };

    await storage.save('pennypath_test_profile', testProfile);
    const loaded = await storage.load<typeof testProfile>('pennypath_test_profile');

    expect(loaded).toBeDefined();
    expect(loaded?.name).toBe('Arjun Sharma');
    expect(loaded?.monthlyIncome).toBe(38000);
  });

  it('stores UI preferences in localStorage and financial data in IndexedDB', async () => {
    // 1. UI Preference
    await storage.save('pennypath_lang', 'hi');
    expect(localStorage.getItem('pennypath_lang')).toBe('hi');

    // 2. Financial Entity
    const testEnvelopes = [{ id: 'env-1', categoryKey: 'budget.cat.rent', allocated: 12000, spent: 4000 }];
    await storage.save('pennypath_earner_envelopes', testEnvelopes);

    // Financial data should NOT be saved in localStorage
    expect(localStorage.getItem('pennypath_earner_envelopes')).toBeNull();

    // But it should be retrieved accurately via storage
    const loaded = await storage.load<typeof testEnvelopes>('pennypath_earner_envelopes');
    expect(loaded).toEqual(testEnvelopes);
  });

  it('auto-snapshots before destructive wipe and allows undo once', async () => {
    await storage.save('pennypath_balance', 50000);
    expect(await storage.load<number>('pennypath_balance')).toBe(50000);

    // Wipe creates an auto-snapshot
    await storage.wipe(true);
    expect(await storage.load<number | undefined>('pennypath_balance')).toBeUndefined();
    expect(storage.canUndo()).toBe(true);

    // Restore undo
    const restored = await storage.restoreSnapshot();
    expect(restored).toBe(true);
    expect(await storage.load<number>('pennypath_balance')).toBe(50000);

    // Undo is one-time
    expect(storage.canUndo()).toBe(false);
  });

  it('rejects backup files exceeding 2 MB limit', () => {
    const hugeString = 'x'.repeat(MAX_BACKUP_SIZE_BYTES + 100);
    const preview = validateBackupJson(hugeString);

    expect(preview.isValid).toBe(false);
    expect(preview.error).toMatch(/exceeds the maximum allowed 2 MB backup limit/);
  });

  it('rejects malformed or unknown shape backups', () => {
    // Malformed JSON
    expect(validateBackupJson('{ invalid json').isValid).toBe(false);

    // Not an object
    expect(validateBackupJson('["array", "instead", "of", "object"]').isValid).toBe(false);

    // Missing PennyPath app identifier
    const nonPennyPath = JSON.stringify({ app: 'RandomApp', transactions: [] });
    const preview = validateBackupJson(nonPennyPath);
    expect(preview.isValid).toBe(false);
    expect(preview.error).toMatch(/missing PennyPath application identifier/);

    // Invalid transaction amount type
    const corruptTx = JSON.stringify({
      app: 'PennyPath',
      schemaVersion: 1,
      transactions: [{ id: 'tx-1', amount: 'not-a-number' }],
    });
    const corruptPreview = validateBackupJson(corruptTx);
    expect(corruptPreview.isValid).toBe(false);
    expect(corruptPreview.error).toMatch(/invalid amount/);
  });

  it('validates and previews valid backup, then imports and supports undo', async () => {
    const validBackup = {
      app: 'PennyPath',
      version: '1.0.0',
      schemaVersion: 1,
      exportedAt: '2026-10-20T10:00:00.000Z',
      activeProfile: {
        id: 'usr-1',
        mode: 'earner',
        name: 'Aarav Sharma',
        monthlyIncome: 45000,
        language: 'en',
      },
      transactions: [
        { id: 'tx-1', amount: 1500, categoryKey: 'budget.cat.groceries', type: 'expense', date: '2026-10-15' },
        { id: 'tx-2', amount: 300, categoryKey: 'budget.cat.eating_out', type: 'expense', date: '2026-10-16' },
      ],
      envelopes: [
        { id: 'env-1', categoryKey: 'budget.cat.groceries', allocated: 8000, spent: 1500 },
      ],
      goals: [],
      reminders: [],
      obligations: [],
    };

    const preview = storage.previewImport(JSON.stringify(validBackup));
    expect(preview.isValid).toBe(true);
    expect(preview.transactionCount).toBe(2);
    expect(preview.envelopeCount).toBe(1);
    expect(preview.profileName).toBe('Aarav Sharma');

    // Import into storage
    const result = await storage.importAll(JSON.stringify(validBackup));
    expect(result.success).toBe(true);

    const loadedTx = await storage.load<any[]>('pennypath_earner_transactions');
    expect(loadedTx?.length).toBe(2);
    expect(loadedTx?.[0].amount).toBe(1500);

    // Can undo the import
    expect(storage.canUndo()).toBe(true);
    await storage.restoreSnapshot();
    expect(storage.canUndo()).toBe(false);
  });

  it('migrates legacy financial keys from localStorage into IndexedDB and purges localStorage', async () => {
    localStorage.setItem('pennypath_legacy_tx', JSON.stringify([{ id: 'tx-old', amount: 500 }]));
    localStorage.setItem('pennypath_lang', 'en'); // UI pref

    await storage.migrate();

    // Financial key migrated to storage
    const loaded = await storage.load<any[]>('pennypath_legacy_tx');
    expect(loaded).toEqual([{ id: 'tx-old', amount: 500 }]);

    // Purged from localStorage
    expect(localStorage.getItem('pennypath_legacy_tx')).toBeNull();

    // UI preference preserved in localStorage
    expect(localStorage.getItem('pennypath_lang')).toBe('en');
  });
});
