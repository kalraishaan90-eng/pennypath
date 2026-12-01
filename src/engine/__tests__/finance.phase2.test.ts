import { describe, it, expect } from 'vitest';
import {
  safeToSpendToday,
  remainingForMonth,
  variableBudgetUsedPercent,
  projectMonthEnd,
  savingsSoFar,
  savingsGap,
  financialHealthScore,
  rupeesToPaise,
  paiseToRupees,
  formatPaiseToINR,
  normalizeMoneyRupees,
  normalizeMoneyAmount,
  validateMoneyInput,
  validateTextInput,
  validateCategory,
  validateName,
  validateNote,
  validateTransactionInput,
  isLeapYear,
  getDaysInMonthCalendar,
  parseISODate,
  formatISODate,
  getISTTodayString,
  getDaysLeftInclusive,
  getDaysElapsedInclusive,
  getNextMonthString,
  getPreviousMonthString,
  MAX_MONEY_RUPEES,
  MAX_MONEY_PAISE,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  DEFAULT_HEALTH_SCORE_WEIGHTS,
} from '../index';

describe('Phase 2 — Money Logic Correctness & Financial Engine', () => {
  // ==========================================================================
  // 1. Integer Paise & Currency Formatting (No Floating-Point Money)
  // ==========================================================================
  describe('Integer Paise Precision & Currency Formatting', () => {
    it('converts Rupee inputs to exact integer Paise avoiding IEEE-754 precision bugs', () => {
      // Classic JS floating point bug: 19.99 * 100 = 1998.9999999999998
      expect(19.99 * 100).not.toBe(1999);
      expect(rupeesToPaise(19.99)).toBe(1999);
      expect(rupeesToPaise('19.99')).toBe(1999);
      expect(rupeesToPaise('  ₹ 1,500.50  ')).toBe(150050);
      expect(rupeesToPaise('0.05')).toBe(5);
      expect(rupeesToPaise('100')).toBe(10000);
      expect(rupeesToPaise('-45.20')).toBe(-4520);
    });

    it('converts Paise back to Rupee amounts', () => {
      expect(paiseToRupees(1999)).toBe(19.99);
      expect(paiseToRupees(150050)).toBe(1500.5);
      expect(paiseToRupees(10000)).toBe(100);
      expect(paiseToRupees(0)).toBe(0);
    });

    it('quantizes any persisted amount to an exact paise multiple', () => {
      // Classic drift: 0.1 + 0.2 === 0.30000000000000004
      expect(0.1 + 0.2).not.toBe(0.3);
      expect(normalizeMoneyRupees(0.1 + 0.2)).toBe(0.3);
      expect(normalizeMoneyRupees(19.99)).toBe(19.99);
      expect(normalizeMoneyRupees(1500.5)).toBe(1500.5);
      expect(normalizeMoneyRupees(0)).toBe(0);
    });

    it('rejects NaN, Infinity, negative, zero-disallowed and over-cap stored amounts', () => {
      expect(() => normalizeMoneyAmount(NaN)).toThrow(/finite/);
      expect(() => normalizeMoneyAmount(Infinity)).toThrow(/finite/);
      expect(() => normalizeMoneyAmount(-Infinity)).toThrow(/finite/);
      expect(() => normalizeMoneyAmount(-1)).toThrow(/negative/);
      expect(() => normalizeMoneyAmount(0, { allowZero: false })).toThrow(/greater than zero/);
      expect(() => normalizeMoneyAmount(MAX_MONEY_RUPEES + 1)).toThrow(/cannot exceed/);

      // Signed deltas (refunds / reversals) are explicitly allowed.
      expect(normalizeMoneyAmount(-125.5, { allowNegative: true })).toBe(-125.5);
      expect(normalizeMoneyAmount(0, { allowZero: true })).toBe(0);
    });

    it('formats integer paise using Intl.NumberFormat in en-IN style', () => {
      // 1,50,000 paise = ₹1,500
      expect(formatPaiseToINR(150000)).toMatch(/₹\s*1,500/);
      // 10,5050 paise = ₹10,50.50
      expect(formatPaiseToINR(105050, { showPaise: true })).toMatch(/₹\s*1,050\.50/);
      // Compact notation for Lakhs and Crores
      expect(formatPaiseToINR(25000000, { compact: true })).toMatch(/₹\s*2\.5\s*L/);
      expect(formatPaiseToINR(1250000000, { compact: true })).toMatch(/₹\s*1\.25\s*Cr/);
    });
  });

  // ==========================================================================
  // 2. Safe-To-Spend Today & Month Run-Rate Calculations
  // ==========================================================================
  describe('safeToSpendToday calculation engine', () => {
    it('calculates safeToSpendToday = (variableBudget - spentThisMonth) / max(1, daysLeftInclusiveToday)', () => {
      // Variable budget: ₹12,000 (1,200,000 paise)
      // Spent so far: ₹6,000 (600,000 paise)
      // Days left inclusive of today: 12
      const res = safeToSpendToday({
        variableBudget: 1200000,
        spentThisMonth: 600000,
        daysLeftInclusiveToday: 12,
      });

      expect(res.safeToSpendToday).toBe(50000); // ₹500/day
      expect(res.remainingForMonth).toBe(600000);
      expect(res.clampedRemaining).toBe(600000);
      expect(res.isOverBudget).toBe(false);
      expect(res.overBudgetBy).toBe(0);
    });

    it('handles first day of the month (e.g. day 1 of 31-day month, daysLeft = 31)', () => {
      const res = safeToSpendToday({
        variableBudget: 310000, // ₹3,100
        spentThisMonth: 0,
        daysLeftInclusiveToday: 31,
      });

      expect(res.safeToSpendToday).toBe(10000); // exactly ₹100/day
      expect(res.daysLeftInclusiveToday).toBe(31);
      expect(res.isOverBudget).toBe(false);
    });

    it('handles last day of the month (daysLeftInclusiveToday = 1)', () => {
      const res = safeToSpendToday({
        variableBudget: 100000, // ₹1,000
        spentThisMonth: 80000, // ₹800 spent
        daysLeftInclusiveToday: 1,
      });

      expect(res.safeToSpendToday).toBe(20000); // ₹200 left for the last day
      expect(res.remainingForMonth).toBe(20000);
      expect(res.isOverBudget).toBe(false);
    });

    it('handles zero budget scenario gracefully', () => {
      const zeroBudget = safeToSpendToday({
        variableBudget: 0,
        spentThisMonth: 0,
        daysLeftInclusiveToday: 10,
      });

      expect(zeroBudget.safeToSpendToday).toBe(0);
      expect(zeroBudget.remainingForMonth).toBe(0);
      expect(zeroBudget.isOverBudget).toBe(false);
      expect(zeroBudget.overBudgetBy).toBe(0);
    });

    it('clamps safeToSpendToday to >= 0 and flags when over budget', () => {
      // Variable budget: ₹10,000 (1,000,000 paise)
      // Spent so far: ₹12,500 (1,250,000 paise) -> over by ₹2,500
      const res = safeToSpendToday({
        variableBudget: 1000000,
        spentThisMonth: 1250000,
        daysLeftInclusiveToday: 5,
      });

      expect(res.safeToSpendToday).toBe(0); // clamped at 0
      expect(res.remainingForMonth).toBe(-250000);
      expect(res.clampedRemaining).toBe(0);
      expect(res.isOverBudget).toBe(true);
      expect(res.overBudgetBy).toBe(250000);
    });

    it('handles refund > spent scenario correctly (negative net spending expands safe budget)', () => {
      // Variable budget: ₹10,000 (1,000,000 paise)
      // Net spent: -₹2,000 (-200,000 paise, e.g. received ₹5,000 flight refund after spending ₹3,000)
      const res = safeToSpendToday({
        variableBudget: 1000000,
        spentThisMonth: -200000,
        daysLeftInclusiveToday: 10,
      });

      // Remaining = 10,000 - (-2,000) = 12,000
      expect(res.remainingForMonth).toBe(1200000);
      expect(res.safeToSpendToday).toBe(120000); // ₹1,200/day
      expect(res.isOverBudget).toBe(false);
      expect(res.overBudgetBy).toBe(0);
    });

    it('treats a zero / invalid day count as the final day instead of dividing by zero', () => {
      const res = safeToSpendToday({ variableBudget: 100000, spentThisMonth: 0, daysLeftInclusiveToday: 0 });
      expect(res.daysLeftInclusiveToday).toBe(1);
      expect(res.safeToSpendToday).toBe(100000);
    });

    it('floors paise divisions so the daily allowance never overspends the remainder', () => {
      const res = safeToSpendToday({ variableBudget: 10000, spentThisMonth: 0, daysLeftInclusiveToday: 3 });
      expect(res.safeToSpendToday).toBe(3333); // 10000 / 3 = 3333.33…
    });

    it('handles huge numbers up to 100 Crore Paise (₹1 Crore) without overflow', () => {
      const huge = safeToSpendToday({
        variableBudget: MAX_MONEY_PAISE, // 1,000,000,000 paise (₹1 Crore)
        spentThisMonth: 200000000, // ₹20 Lakhs
        daysLeftInclusiveToday: 20,
      });

      expect(huge.remainingForMonth).toBe(800000000); // ₹80 Lakhs
      expect(huge.safeToSpendToday).toBe(40000000); // ₹4 Lakhs/day
      expect(huge.isOverBudget).toBe(false);
    });
  });

  // ==========================================================================
  // 3. remainingForMonth, variableBudgetUsedPercent, savingsSoFar, savingsGap
  // ==========================================================================
  describe('Budget & Savings Core Metrics', () => {
    it('computes remainingForMonth accurately', () => {
      expect(remainingForMonth(15000, 9500)).toBe(5500);
      expect(remainingForMonth(10000, 12000)).toBe(-2000);
      expect(remainingForMonth(10000, -2000)).toBe(12000);
    });

    it('computes variableBudgetUsedPercent accurately with clamping and zero-budget safety', () => {
      expect(variableBudgetUsedPercent(10000, 5000)).toBe(50);
      expect(variableBudgetUsedPercent(10000, 3333)).toBe(33.33);
      expect(variableBudgetUsedPercent(10000, 15000)).toBe(150);
      expect(variableBudgetUsedPercent(0, 500)).toBe(100);
      expect(variableBudgetUsedPercent(0, 0)).toBe(0);
    });

    it('computes savingsSoFar and savingsGap accurately', () => {
      // Income ₹38,000, total spent so far ₹22,000 -> saved so far = ₹16,000
      expect(savingsSoFar(38000, 22000)).toBe(16000);
      // Overspent: income ₹38,000, total spent ₹42,000 -> saved so far = 0
      expect(savingsSoFar(38000, 42000)).toBe(0);

      // Target ₹20,000, saved ₹16,000 -> gap = ₹4,000
      expect(savingsGap(20000, 16000)).toBe(4000);
      // Target ₹20,000, saved ₹25,000 -> gap = 0
      expect(savingsGap(20000, 25000)).toBe(0);
    });
  });

  // ==========================================================================
  // 4. projectedMonthEnd Pace Estimator (Clearly labelled as an estimate)
  // ==========================================================================
  describe('projectedMonthEnd Pace Estimator', () => {
    it('projects month-end spending based on pace so far and clearly labels as estimate', () => {
      const projection = projectMonthEnd({
        fixed: 12000,
        variableSpent: 5000,
        daysElapsed: 10,
        daysInMonth: 30,
        income: 35000,
        savingsTarget: 10000,
      });

      // Burn rate = 5000 / 10 = 500/day
      // Projected variable = 500 * 30 = 15000
      // Projected total = 12000 + 15000 = 27000
      // Projected savings = 35000 - 27000 = 8000
      // Savings gap vs 10000 target = 2000
      expect(projection.isEstimate).toBe(true);
      expect(projection.estimateLabel).toContain('Estimated based on spending pace');
      expect(projection.dailyBurnRate).toBe(500);
      expect(projection.projectedVariable).toBe(15000);
      expect(projection.projectedTotalExpenses).toBe(27000);
      expect(projection.projectedSavings).toBe(8000);
      expect(projection.projectedSurplus).toBe(-2000);
      expect(projection.savingsGap).toBe(2000);
      expect(projection.onTrackForSavings).toBe(false);
    });

    it('handles first day of the month (daysElapsed = 1) without division by zero', () => {
      const projection = projectMonthEnd({
        fixed: 10000,
        variableSpent: 300,
        daysElapsed: 1,
        daysInMonth: 31,
        income: 30000,
        savingsTarget: 5000,
      });

      expect(projection.isEstimate).toBe(true);
      expect(projection.dailyBurnRate).toBe(300);
      expect(projection.projectedVariable).toBe(300 * 31);
      expect(projection.onTrackForSavings).toBe(true);
    });
  });

  // ==========================================================================
  // 5. Financial Health Score (Documented Weights, Factor Rubric & In-App Parity)
  // ==========================================================================
  describe('financialHealthScore Composite Engine', () => {
    it('evaluates perfect score (100) across all 4 factors matching SCORE.md weights', () => {
      const result = financialHealthScore({
        savingsRate: 20, // 20% benchmark -> 100 score
        budgetDiscipline: 100, // 100% adherence -> 100 score
        emergencyMonths: 6, // 6 months benchmark -> 100 score
        debtToIncome: 20, // <= 20% DTI -> 100 score
      });

      expect(result.total).toBe(100);
      expect(result.status).toBe('excellent');

      // Verify all 4 factors are on 0-100 scale with documented weights
      expect(result.factors.savingsRate.score).toBe(100);
      expect(result.factors.savingsRate.weight).toBe(DEFAULT_HEALTH_SCORE_WEIGHTS.savingsRate); // 0.30

      expect(result.factors.budgetDiscipline.score).toBe(100);
      expect(result.factors.budgetDiscipline.weight).toBe(DEFAULT_HEALTH_SCORE_WEIGHTS.budgetDiscipline); // 0.25

      expect(result.factors.emergencyCushion.score).toBe(100);
      expect(result.factors.emergencyCushion.weight).toBe(DEFAULT_HEALTH_SCORE_WEIGHTS.emergencyCushion); // 0.25

      expect(result.factors.billsPunctuality.score).toBe(100);
      expect(result.factors.billsPunctuality.weight).toBe(DEFAULT_HEALTH_SCORE_WEIGHTS.billsPunctuality); // 0.20

      // Weights sum to 1.0 (100%)
      const totalWeight =
        result.factors.savingsRate.weight +
        result.factors.budgetDiscipline.weight +
        result.factors.emergencyCushion.weight +
        result.factors.billsPunctuality.weight;
      expect(totalWeight).toBeCloseTo(1.0, 5);

      // Weighted parts follow the documented factor weights
      expect(result.parts.savings).toBe(30);
      expect(result.parts.emergency).toBe(25);
      expect(result.parts.debt).toBe(20); // bills punctuality, 20% weight
      expect(result.parts.adherence).toBe(25); // budget discipline, 25% weight

      // Parts must sum to the composite total
      const partsSum =
        result.parts.savings + result.parts.emergency + result.parts.debt + result.parts.adherence;
      expect(partsSum).toBe(result.total);
    });

    it('evaluates half-score scenarios correctly on each factor', () => {
      const result = financialHealthScore({
        savingsRate: 10, // 10% / 20% = 50 pts
        budgetDiscipline: 50, // 50 pts
        emergencyMonths: 3, // 3 / 6 = 50 pts
        debtToIncome: 35, // midway between 20% and 50% = 50 pts
      });

      expect(result.factors.savingsRate.score).toBe(50);
      expect(result.factors.budgetDiscipline.score).toBe(50);
      expect(result.factors.emergencyCushion.score).toBe(50);
      expect(result.factors.billsPunctuality.score).toBe(50);

      // Total = 50 * 0.30 + 50 * 0.25 + 50 * 0.25 + 50 * 0.20 = 50
      expect(result.total).toBe(50);
      expect(result.status).toBe('fair');
    });

    it('correctly classifies status into excellent (>=75), fair (50-74), and at_risk (<50)', () => {
      expect(financialHealthScore({ savingsRate: 20, emergencyMonths: 6, debtToIncome: 20, budgetAdherence: 100 }).status).toBe('excellent');
      expect(financialHealthScore({ savingsRate: 12, emergencyMonths: 3, debtToIncome: 30, budgetAdherence: 80 }).status).toBe('fair');
      expect(financialHealthScore({ savingsRate: 2, emergencyMonths: 0, debtToIncome: 60, budgetAdherence: 40 }).status).toBe('at_risk');
    });
  });

  // ==========================================================================
  // 6. Input Validation (Numbers, Cap ₹1 Cr, 2 Decimals, Trim, Empty Category, Text Lengths)
  // ==========================================================================
  describe('Input Validation on Money & Text Fields', () => {
    describe('validateMoneyInput', () => {
      it('accepts valid positive numbers and formatted currency strings', () => {
        expect(validateMoneyInput(500).isValid).toBe(true);
        expect(validateMoneyInput('500').isValid).toBe(true);
        expect(validateMoneyInput('₹1,500.50').isValid).toBe(true);
        expect(validateMoneyInput('  2500.00  ').value).toBe(250000);
      });

      it('rejects values <= 0 by default', () => {
        const zero = validateMoneyInput(0);
        expect(zero.isValid).toBe(false);
        expect(zero.error).toContain('greater than zero');

        const neg = validateMoneyInput(-50);
        expect(neg.isValid).toBe(false);
        expect(neg.error).toContain('cannot be negative');
      });

      it('allows zero when explicitly configured with allowZero: true', () => {
        expect(validateMoneyInput(0, { allowZero: true }).isValid).toBe(true);
      });

      it('rejects non-numeric characters and invalid text', () => {
        expect(validateMoneyInput('abc').isValid).toBe(false);
        expect(validateMoneyInput('12a34').isValid).toBe(false);
        expect(validateMoneyInput('').isValid).toBe(false);
        expect(validateMoneyInput('   ').isValid).toBe(false);
      });

      it('rejects NaN, Infinity, and -Infinity', () => {
        expect(validateMoneyInput(NaN).isValid).toBe(false);
        expect(validateMoneyInput(Infinity).isValid).toBe(false);
        expect(validateMoneyInput(-Infinity).isValid).toBe(false);
      });

      it('rejects more than 2 decimal places', () => {
        expect(validateMoneyInput('10.5').isValid).toBe(true);
        expect(validateMoneyInput('10.55').isValid).toBe(true);
        const threeDecimals = validateMoneyInput('10.555');
        expect(threeDecimals.isValid).toBe(false);
        expect(threeDecimals.error).toContain('more than 2 decimal places');
      });

      it('enforces upper cap of ₹1,00,00,000 (1 Crore INR)', () => {
        expect(validateMoneyInput(MAX_MONEY_RUPEES).isValid).toBe(true);
        const overCap = validateMoneyInput(MAX_MONEY_RUPEES + 1);
        expect(overCap.isValid).toBe(false);
        expect(overCap.error).toContain('cannot exceed ₹1,00,00,000');
      });
    });

    describe('Text Field Validation (Name 40, Note 120, Category)', () => {
      it('validates name field length (max 40) and trims whitespace', () => {
        expect(validateName('  Arjun Sharma  ').value).toBe('Arjun Sharma');
        const longName = 'A'.repeat(41);
        const res = validateName(longName);
        expect(res.isValid).toBe(false);
        expect(res.error).toContain('cannot exceed 40 characters');
      });

      it('validates note field length (max 120) and trims whitespace', () => {
        expect(validateNote('  Weekend groceries and snacks  ').value).toBe('Weekend groceries and snacks');
        const longNote = 'N'.repeat(121);
        const res = validateNote(longNote);
        expect(res.isValid).toBe(false);
        expect(res.error).toContain('cannot exceed 120 characters');
      });

      it('rejects empty or whitespace-only category', () => {
        expect(validateCategory('').isValid).toBe(false);
        expect(validateCategory('   ').isValid).toBe(false);
        expect(validateCategory('Food & Groceries').isValid).toBe(true);
      });

      it('validates complete transaction input atomically', () => {
        const validTx = validateTransactionInput({
          amount: '450.50',
          category: 'Food & Groceries',
          name: 'Zepto Quick Delivery',
          note: 'Evening snacks for study session',
          date: '2026-10-20',
        });

        expect(validTx.isValid).toBe(true);
        expect(validTx.value?.amountPaise).toBe(45050);
        expect(validTx.value?.category).toBe('Food & Groceries');
        expect(validTx.value?.name).toBe('Zepto Quick Delivery');

        const invalidTx = validateTransactionInput({
          amount: '-500',
          category: '   ',
          name: 'X'.repeat(45),
          note: 'Y'.repeat(130),
          date: 'invalid-date',
        });

        expect(invalidTx.isValid).toBe(false);
        expect(invalidTx.errors.amount).toBeTruthy();
        expect(invalidTx.errors.category).toBeTruthy();
        expect(invalidTx.errors.name).toBeTruthy();
        expect(invalidTx.errors.note).toBeTruthy();
        expect(invalidTx.errors.date).toBeTruthy();
      });
    });
  });

  // ==========================================================================
  // 7. Date Handling: Local Date (IST), Leap Years, Month Switch, No Date Pitfalls
  // ==========================================================================
  describe('Pure Date Handling & Calendar Calculations', () => {
    it('correctly calculates leap years (2024, 2028 vs non-leap 1900, 2025, 2026)', () => {
      expect(isLeapYear(2024)).toBe(true);
      expect(isLeapYear(2028)).toBe(true);
      expect(isLeapYear(2000)).toBe(true);
      expect(isLeapYear(2025)).toBe(false);
      expect(isLeapYear(2026)).toBe(false);
      expect(isLeapYear(1900)).toBe(false); // century not div by 400
    });

    it('correctly determines days in month for 28, 29, 30, and 31 days without Date bugs', () => {
      // 28 days: Feb in non-leap year
      expect(getDaysInMonthCalendar(2025, 2)).toBe(28);
      expect(getDaysInMonthCalendar(2026, 2)).toBe(28);

      // 29 days: Feb in leap year
      expect(getDaysInMonthCalendar(2024, 2)).toBe(29);
      expect(getDaysInMonthCalendar(2028, 2)).toBe(29);

      // 30 days: Apr, Jun, Sep, Nov
      expect(getDaysInMonthCalendar(2026, 4)).toBe(30);
      expect(getDaysInMonthCalendar(2026, 6)).toBe(30);
      expect(getDaysInMonthCalendar(2026, 9)).toBe(30);
      expect(getDaysInMonthCalendar(2026, 11)).toBe(30);

      // 31 days: Jan, Mar, May, Jul, Aug, Oct, Dec
      expect(getDaysInMonthCalendar(2026, 1)).toBe(31);
      expect(getDaysInMonthCalendar(2026, 3)).toBe(31);
      expect(getDaysInMonthCalendar(2026, 5)).toBe(31);
      expect(getDaysInMonthCalendar(2026, 7)).toBe(31);
      expect(getDaysInMonthCalendar(2026, 8)).toBe(31);
      expect(getDaysInMonthCalendar(2026, 10)).toBe(31);
      expect(getDaysInMonthCalendar(2026, 12)).toBe(31);
    });

    it('parses ISO date string YYYY-MM-DD avoiding JavaScript UTC midnight shift pitfall', () => {
      const parts = parseISODate('2026-10-20');
      expect(parts.year).toBe(2026);
      expect(parts.month).toBe(10);
      expect(parts.day).toBe(20);

      // Rejects invalid date numbers (e.g. Feb 30)
      expect(() => parseISODate('2026-02-30')).toThrow(/exceeds 28 days/);
      expect(() => parseISODate('2024-02-30')).toThrow(/exceeds 29 days/);
    });

    it('formats year, month, day to canonical ISO YYYY-MM-DD string', () => {
      expect(formatISODate(2026, 10, 5)).toBe('2026-10-05');
      expect(formatISODate(2026, 1, 1)).toBe('2026-01-01');
    });

    it('calculates days left and elapsed inclusive of today accurately', () => {
      // October 2026 (31 days)
      expect(getDaysLeftInclusive('2026-10-01')).toBe(31); // 1st day of month
      expect(getDaysLeftInclusive('2026-10-20')).toBe(12); // 31 - 20 + 1 = 12
      expect(getDaysLeftInclusive('2026-10-31')).toBe(1); // last day of month

      expect(getDaysElapsedInclusive('2026-10-01')).toBe(1);
      expect(getDaysElapsedInclusive('2026-10-20')).toBe(20);
      expect(getDaysElapsedInclusive('2026-10-31')).toBe(31);

      // February in leap year (29 days)
      expect(getDaysLeftInclusive('2024-02-01')).toBe(29);
      expect(getDaysLeftInclusive('2024-02-29')).toBe(1);

      // February in non-leap year (28 days)
      expect(getDaysLeftInclusive('2026-02-01')).toBe(28);
      expect(getDaysLeftInclusive('2026-02-28')).toBe(1);

      // Leap day itself is the last day of a 29-day month
      expect(getDaysLeftInclusive('2028-02-29')).toBe(1);
      expect(getDaysElapsedInclusive('2028-02-29')).toBe(29);
    });

    it('rejects Feb 29 in a non-leap year and Feb 30 in a leap year', () => {
      expect(() => parseISODate('2026-02-29')).toThrow(/28 days/);
      expect(() => parseISODate('2028-02-30')).toThrow(/29 days/);
      expect(() => parseISODate('not-a-date')).toThrow();
    });

    it('handles month switch across year and month boundaries accurately', () => {
      expect(getNextMonthString('2026-10')).toBe('2026-11');
      expect(getNextMonthString('2026-12')).toBe('2027-01');

      expect(getPreviousMonthString('2026-10')).toBe('2026-09');
      expect(getPreviousMonthString('2026-01')).toBe('2025-12');
    });

    it('returns today string formatted in Indian Standard Time (IST)', () => {
      const istStr = getISTTodayString();
      expect(istStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});
