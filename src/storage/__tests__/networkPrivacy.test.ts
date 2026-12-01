import { describe, it, expect, vi } from 'vitest';
import { storage } from '../storage';
import { BACKEND_MODE, UI_PREFERENCE_KEYS } from '../config';

describe('Network Privacy & Zero Financial Telemetry Audit', () => {
  it('enforces BACKEND_MODE is local-first by default', () => {
    expect(BACKEND_MODE).toBe('local-first');
  });

  it('guarantees save, load, and wipe execute 100% locally with zero fetch calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    // 1. Save sensitive financial ledger entry
    await storage.save('pennypath_test_financial_ledger', {
      accountNumber: 'XXXX1234',
      bankName: 'HDFC Bank',
      balance: 145000,
      monthlySalary: 85000,
      transactions: [
        { id: 'tx-1', amount: 12000, description: 'PG Rent' },
        { id: 'tx-2', amount: 3200, description: 'Bike Loan EMI' },
      ],
    });

    // 2. Load it back
    const loaded = await storage.load<any>('pennypath_test_financial_ledger');
    expect(loaded.balance).toBe(145000);

    // 3. Auto-snapshot & wipe
    await storage.wipe(true);

    // 4. Verify ZERO fetch or network calls were initiated
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  it('keeps UPI, connected-account and category-rule data out of localStorage', async () => {
    const { saveConnectedUpiAccounts, DEFAULT_UPI_ACCOUNTS } = await import('../../services/upiService');
    const { categorizationEngine } = await import('../../engine/categorizationEngine');
    const { syncEngine } = await import('../../engine/syncEngine');

    saveConnectedUpiAccounts([DEFAULT_UPI_ACCOUNTS.earner], 'earner');
    categorizationEngine.clearAllLearnedRules();
    syncEngine.disconnectAccount('acc-hdfc-savings');

    const unexpectedLocalKeys = Object.keys(localStorage).filter(
      (key) => !UI_PREFERENCE_KEYS.has(key)
    );
    expect(unexpectedLocalKeys).toEqual([]);
  });

  it('only allows UI preferences in window.localStorage, never financial data', async () => {
    // UI Preference
    await storage.save('pennypath_lang', 'hi');
    expect(localStorage.getItem('pennypath_lang')).toBe('hi');

    // Financial Data
    await storage.save('pennypath_earner_transactions', [{ id: 'tx-secret', amount: 9999 }]);
    // Must NOT be stored in localStorage
    expect(localStorage.getItem('pennypath_earner_transactions')).toBeNull();

    // Must still load properly from storage module (IndexedDB)
    const txs = await storage.load<any[]>('pennypath_earner_transactions');
    expect(txs).toEqual([{ id: 'tx-secret', amount: 9999 }]);
  });
});
