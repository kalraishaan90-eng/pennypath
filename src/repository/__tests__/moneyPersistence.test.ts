import { describe, it, expect, beforeEach } from 'vitest';
import { LocalSeededRepository } from '../localSeededRepository';
import { MAX_MONEY_RUPEES } from '../../engine/finance';

const envelope = (allocated: number, spent: number) => ({
  id: 'env-test-1',
  categoryKey: 'budget.cat.test',
  allocated,
  spent,
  icon: 'Tag',
  type: 'need' as const,
});

describe('Money persistence invariants', () => {
  let repo: LocalSeededRepository;

  beforeEach(async () => {
    repo = new LocalSeededRepository();
    await repo.deleteAllData();
  });

  it('quantizes every stored amount to an exact number of paise', async () => {
    await repo.saveEnvelopes('earner', [envelope(100.005, 0.1 + 0.2)]);

    const [saved] = await repo.getEnvelopes('earner');
    expect(saved.allocated).toBe(100.01);
    expect(saved.spent).toBe(0.3);
  });

  it('rejects NaN, Infinity, negative and over-cap amounts at the write boundary', async () => {
    await expect(repo.saveEnvelopes('earner', [envelope(NaN, 0)])).rejects.toThrow(/finite/);
    await expect(repo.saveEnvelopes('earner', [envelope(Infinity, 0)])).rejects.toThrow(/finite/);
    await expect(repo.saveEnvelopes('earner', [envelope(-100, 0)])).rejects.toThrow(/negative/);
    await expect(repo.saveEnvelopes('earner', [envelope(MAX_MONEY_RUPEES + 1, 0)])).rejects.toThrow(
      /cannot exceed/
    );

    await expect(repo.updateEnvelopeSpent('earner', 'missing', Infinity)).rejects.toThrow(/finite/);
    await expect(repo.updateIncome('earner', -1)).rejects.toThrow(/negative/);
    await expect(
      repo.addGoal('earner', {
        titleKey: 'Test goal',
        targetAmount: 0,
        currentAmount: 0,
        targetDate: '2027-01-01',
        category: 'safety',
        priority: 'high',
      })
    ).rejects.toThrow(/greater than zero/);
  });

  it('allows legitimate zero allocations and signed spending reversals', async () => {
    await repo.saveEnvelopes('earner', [envelope(0, 0)]);
    await repo.updateEnvelopeSpent('earner', 'env-test-1', 250.5);
    let [saved] = await repo.getEnvelopes('earner');
    expect(saved.spent).toBe(250.5);

    await repo.updateEnvelopeSpent('earner', 'env-test-1', -250.5);
    [saved] = await repo.getEnvelopes('earner');
    expect(saved.spent).toBe(0);
  });
});
