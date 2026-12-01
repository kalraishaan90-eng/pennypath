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

  it('v2 migration purges seeded demo records (bike loan, Arjun data) while keeping real user data', () => {
    const v1Snapshot: Record<string, unknown> = {
      pp_demo_active: 'true',
      pennypath_demo_mode: 'true',
      pennypath_demo_persona: 'arjun',
      pennypath_auth_user: { id: 'mock-user-123', email: 'me@example.com', name: 'me' },
      pennypath_active_profile: {
        id: 'usr-123',
        mode: 'earner',
        name: 'Ishan',
        monthlyIncome: 50000,
        language: 'en',
        onboarded: true,
      },
      pennypath_earner_transactions: [
        { id: 'tx-arjun-3', date: '2026-10-10', amount: 3200, type: 'expense', description: 'Bajaj Auto Finance Bike EMI (Auto-debit)' },
        { id: 'tx-1790000000000-ab12', date: '2026-12-01', amount: 150, type: 'expense', description: 'My Real Coffee' },
      ],
      pennypath_earner_obligations: [
        { id: 'ob-demo-arjun-2', title: 'Bike Loan EMI (Bajaj Pulsar)', type: 'emi', amount: 3200, dueDay: 22, isPaid: false },
        { id: 'ob-1790000000000-cd34', title: 'My Real Internet Bill', type: 'utilities', amount: 799, dueDay: 5, isPaid: false },
      ],
      pennypath_earner_reminders: [
        { id: 'rem-er-bike-emi', titleKey: 'reminders.items.bike_loan_emi', customTitle: 'Bike Loan EMI (Bajaj Pulsar)', amount: 3200, dueDate: '2026-10-22', category: 'loan', isPaid: false, isRecurring: true },
        { id: 'rem-1790000000000-ef56', titleKey: 'My Gym', customTitle: 'My Gym', amount: 1000, dueDate: '2026-12-10', category: 'subscription', isPaid: false, isRecurring: true },
      ],
      pennypath_earner_goals: [
        { id: 'goal-er-2', titleKey: 'goals.items.first_bike', targetAmount: 90000, currentAmount: 40000, targetDate: '2027-02-28', category: 'lifestyle', priority: 'medium' },
        { id: 'goal-1790000000000-gh78', titleKey: 'My Emergency Fund', customTitle: 'My Emergency Fund', targetAmount: 100000, currentAmount: 20000, targetDate: '2027-06-01', category: 'safety', priority: 'high' },
      ],
      pennypath_earner_envelopes: [
        { id: 'env-er-1', categoryKey: 'budget.cat.pg_rent', allocated: 12000, spent: 12000, icon: 'Home', type: 'need' },
        { id: 'env-earner-1', categoryKey: 'budget.cat.food_groceries', allocated: 6000, spent: 150, icon: 'Utensils', type: 'need' },
      ],
      pennypath_connected_accounts_v1: [
        { id: 'acc-hdfc-01', institutionName: 'HDFC Bank', isDemo: true },
      ],
      pennypath_connected_upi_earner: [
        { id: 'upi-earner-1', vpa: 'arjun@okaxis', holderName: 'Arjun Sharma' },
      ],
    };

    const result = applyMigrations(v1Snapshot, 1, 2);

    expect(result.version).toBe(2);
    expect(result.snapshot.pp_demo_active).toBeUndefined();
    expect(result.snapshot.pennypath_demo_mode).toBeUndefined();
    expect(result.snapshot.pennypath_auth_user).toEqual({ id: 'mock-user-123', email: 'me@example.com', name: 'me' });
    expect((result.snapshot.pennypath_active_profile as any).name).toBe('Ishan');
    expect(result.snapshot.pennypath_earner_transactions).toEqual([
      { id: 'tx-1790000000000-ab12', date: '2026-12-01', amount: 150, type: 'expense', description: 'My Real Coffee' },
    ]);
    expect(result.snapshot.pennypath_earner_obligations).toEqual([
      { id: 'ob-1790000000000-cd34', title: 'My Real Internet Bill', type: 'utilities', amount: 799, dueDay: 5, isPaid: false },
    ]);
    expect(result.snapshot.pennypath_earner_reminders).toEqual([
      { id: 'rem-1790000000000-ef56', titleKey: 'My Gym', customTitle: 'My Gym', amount: 1000, dueDate: '2026-12-10', category: 'subscription', isPaid: false, isRecurring: true },
    ]);
    expect(result.snapshot.pennypath_earner_goals).toEqual([
      { id: 'goal-1790000000000-gh78', titleKey: 'My Emergency Fund', customTitle: 'My Emergency Fund', targetAmount: 100000, currentAmount: 20000, targetDate: '2027-06-01', category: 'safety', priority: 'high' },
    ]);
    expect(result.snapshot.pennypath_earner_envelopes).toEqual([
      { id: 'env-earner-1', categoryKey: 'budget.cat.food_groceries', allocated: 6000, spent: 150, icon: 'Utensils', type: 'need' },
    ]);
    expect(result.snapshot.pennypath_connected_accounts_v1).toBeUndefined();
    expect(result.snapshot.pennypath_connected_upi_earner).toBeUndefined();
  });
});
