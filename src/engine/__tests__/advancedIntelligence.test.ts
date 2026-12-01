import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeMonthlyFinancialReport,
  computeHistoricalAnalytics,
  computeAutomatedFinancialInsights,
  generateReportForCustomDateRange,
} from '../reportsEngine';
import { categorizationEngine } from '../categorizationEngine';
import { syncEngine } from '../syncEngine';
import { generatePersonalizedRecommendations } from '../recommendationEngine';
import { simulateSavings } from '../savingsSimulator';
import { Transaction, DueReminder, FinancialGoal } from '../../types';
import { BudgetEnvelope } from '../budget';

const mockTransactions: Transaction[] = [
  // 2026-10 (Current month)
  { id: 'tx-1', date: '2026-10-01', amount: 50000, type: 'income', categoryKey: 'budget.cat.salary', description: 'Monthly Salary' },
  { id: 'tx-2', date: '2026-10-02', amount: 12000, type: 'expense', categoryKey: 'budget.cat.pg_rent', description: 'PG Rent' },
  { id: 'tx-3', date: '2026-10-05', amount: 8000, type: 'expense', categoryKey: 'budget.cat.food_groceries', description: 'Swiggy and Zepto' },
  { id: 'tx-4', date: '2026-10-10', amount: 4000, type: 'expense', categoryKey: 'budget.cat.commute', description: 'Uber rides and Fuel' },
  { id: 'tx-5', date: '2026-10-15', amount: 6000, type: 'expense', categoryKey: 'budget.cat.weekend_hangouts', description: 'PVR Movies & Dinners' },

  // 2026-09 (Previous month)
  { id: 'tx-6', date: '2026-09-01', amount: 50000, type: 'income', categoryKey: 'budget.cat.salary', description: 'Monthly Salary' },
  { id: 'tx-7', date: '2026-09-02', amount: 12000, type: 'expense', categoryKey: 'budget.cat.pg_rent', description: 'PG Rent' },
  { id: 'tx-8', date: '2026-09-05', amount: 7500, type: 'expense', categoryKey: 'budget.cat.food_groceries', description: 'Kirana & Groceries' },
  { id: 'tx-9', date: '2026-09-10', amount: 3500, type: 'expense', categoryKey: 'budget.cat.commute', description: 'Fuel' },
  { id: 'tx-10', date: '2026-09-15', amount: 3000, type: 'expense', categoryKey: 'budget.cat.weekend_hangouts', description: 'Hangouts' },
];

const mockEnvelopes: BudgetEnvelope[] = [
  { id: 'env-1', categoryKey: 'budget.cat.pg_rent', allocated: 12000, spent: 12000, icon: 'Home', type: 'need' },
  { id: 'env-2', categoryKey: 'budget.cat.food_groceries', allocated: 7000, spent: 8000, icon: 'Utensils', type: 'need' },
  { id: 'env-3', categoryKey: 'budget.cat.commute', allocated: 4000, spent: 4000, icon: 'Bus', type: 'need' },
  { id: 'env-4', categoryKey: 'budget.cat.weekend_hangouts', allocated: 4500, spent: 6000, icon: 'Film', type: 'want' },
];

describe('Advanced Financial Intelligence Engine Suite', () => {
  describe('Module 1: Reports & Historical Analytics Engine', () => {
    it('accurately computes monthly report metrics with actual transaction sums', () => {
      const report = computeMonthlyFinancialReport(mockTransactions, mockEnvelopes, 50000, '2026-10');

      expect(report.totalIncome).toBe(50000);
      expect(report.totalExpenditure).toBe(30000); // 12000 + 8000 + 4000 + 6000
      expect(report.totalSavings).toBe(20000);
      expect(report.savingsPercentage).toBe(40);
      expect(report.highestSpendingCategory?.categoryKey).toBe('budget.cat.pg_rent');
      expect(report.highestSpendingCategory?.totalSpent).toBe(12000);

      // Verify budget overrun checks
      const foodCat = report.categorySpending.find((c) => c.categoryKey === 'budget.cat.food_groceries');
      expect(foodCat?.isOverBudget).toBe(true);
      expect(foodCat?.overAmount).toBe(1000); // 8000 - 7000
    });

    it('accurately computes MoM and historical comparisons', () => {
      const history = computeHistoricalAnalytics(mockTransactions, 50000, '2026-10');

      expect(history.momComparison.currentMonth).toBe('2026-10');
      expect(history.momComparison.previousMonth).toBe('2026-09');
      expect(history.momComparison.expenseCurrent).toBe(30000);
      expect(history.momComparison.expensePrevious).toBe(26000);
      expect(history.momComparison.expenseChangeAbsolute).toBe(4000);

      // Weekend hangouts jumped from 3000 to 6000 (+100%)
      const weekendInc = history.momComparison.categoriesWithIncreasedSpending.find(
        (c) => c.categoryKey === 'budget.cat.weekend_hangouts'
      );
      expect(weekendInc).toBeDefined();
      expect(weekendInc?.percentageIncrease).toBe(100);
      expect(weekendInc?.difference).toBe(3000);

      // 6-Month and 12-Month histories are populated
      expect(history.sixMonthHistory.length).toBe(6);
      expect(history.twelveMonthHistory.length).toBe(12);
    });

    it('generates automated data-driven insights without hardcoded numbers', () => {
      const insights = computeAutomatedFinancialInsights(mockTransactions, mockEnvelopes, 50000, '2026-10');

      expect(insights.length).toBeGreaterThan(0);
      const topCatInsight = insights.find((i) => i.type === 'highest_category');
      expect(topCatInsight).toBeDefined();
      expect(topCatInsight?.categoryKey).toBe('budget.cat.pg_rent');

      const spikeInsight = insights.find((i) => i.type === 'unusual_spike');
      expect(spikeInsight).toBeDefined();
      expect(spikeInsight?.categoryKey).toBe('budget.cat.weekend_hangouts');
    });

    it('generates custom date range reports accurately', () => {
      const customReport = generateReportForCustomDateRange(
        mockTransactions,
        mockEnvelopes,
        '2026-10-01',
        '2026-10-10'
      );

      // Only transactions tx-1, tx-2, tx-3, tx-4 fall into Oct 1-10
      expect(customReport.totalIncome).toBe(50000);
      expect(customReport.totalExpenditure).toBe(24000); // 12000 + 8000 + 4000
      expect(customReport.netSavings).toBe(26000);
    });
  });

  describe('Module 2: Smart Categorization & Sync Engine', () => {
    beforeEach(() => {
      categorizationEngine.clearAllLearnedRules();
    });

    it('correctly auto-categorizes Indian merchants and bills using dictionary', () => {
      const swiggy = categorizationEngine.suggestCategory('Swiggy Lunch Order');
      expect(swiggy.categoryKey).toBe('budget.cat.food_groceries');

      const uber = categorizationEngine.suggestCategory('Uber ride to office');
      expect(uber.categoryKey).toBe('budget.cat.commute');

      const electricity = categorizationEngine.suggestCategory('BESCOM electricity bill payment');
      expect(electricity.categoryKey).toBe('budget.cat.utilities_bills');

      const netflix = categorizationEngine.suggestCategory('Netflix monthly subscription');
      expect(netflix.categoryKey).toBe('budget.cat.subscriptions_digital');
    });

    it('learns from user corrections and prioritizes learned rules', () => {
      // First check default
      const unknownShop = categorizationEngine.suggestCategory('Sharma Stationary & Sports');
      expect(unknownShop.source).not.toBe('learned_rule');

      // User corrects category to education
      categorizationEngine.learnUserCorrection('Sharma Stationary', 'budget.cat.tuition_books');

      // Next transaction from same shop uses learned rule
      const learnedMatch = categorizationEngine.suggestCategory('Purchase at Sharma Stationary store');
      expect(learnedMatch.categoryKey).toBe('budget.cat.tuition_books');
      expect(learnedMatch.source).toBe('learned_rule');
    });

    it('parses CSV bank statements and detects duplicates correctly', () => {
      const csvData = `Date,Description,Amount,Type
2026-10-02,PG Rent,12000,Debit
2026-10-18,Apollo Pharmacy,850,Debit
2026-10-19,Freelance Project,15000,Credit`;

      const rows = syncEngine.parseStatementCsv(csvData);
      expect(rows.length).toBe(3);
      expect(rows[0].amount).toBe(12000);
      expect(rows[0].type).toBe('expense');
      expect(rows[2].type).toBe('income');
      expect(rows[2].amount).toBe(15000);

      // Check duplicate detection against existing mockTransactions
      const dupCheck = syncEngine.checkDuplicate(rows[0], mockTransactions);
      expect(dupCheck.isDuplicate).toBe(true);

      const uniqueCheck = syncEngine.checkDuplicate(rows[1], mockTransactions);
      expect(uniqueCheck.isDuplicate).toBe(false);
    });
  });

  describe('Module 4: Recommendation Engine & Savings Simulator', () => {
    const mockReminders: DueReminder[] = [
      {
        id: 'rem-1',
        titleKey: 'reminders.items.broadband',
        customTitle: 'Airtel Broadband',
        amount: 1199,
        dueDate: '2026-10-25',
        category: 'bill',
        isPaid: false,
        isRecurring: true,
      },
    ];

    const mockGoals: FinancialGoal[] = [
      {
        id: 'goal-1',
        titleKey: 'goals.items.emergency_fund',
        customTitle: 'Emergency Fund',
        targetAmount: 100000,
        currentAmount: 20000,
        targetDate: '2026-12-31',
        category: 'safety',
        priority: 'high',
      },
    ];

    it('generates prioritized, data-backed recommendations', () => {
      const recs = generatePersonalizedRecommendations(
        mockTransactions,
        mockEnvelopes,
        mockReminders,
        mockGoals,
        50000,
        '2026-10'
      );

      expect(recs.length).toBeGreaterThan(0);
      // Contains observation, why it matters, suggested action, and supporting data
      recs.forEach((r) => {
        expect(r.observation).toBeTruthy();
        expect(r.whyItMatters).toBeTruthy();
        expect(r.suggestedAction).toBeTruthy();
        expect(r.supportingData).toBeTruthy();
        expect(r.disclaimer).toBeTruthy();
      });

      // Upcoming bill recommendation detected
      const billRec = recs.find((r) => r.id === 'rec-upcoming-dues');
      expect(billRec).toBeDefined();
    });

    it('simulates compound savings scenarios dynamically', () => {
      const sim = simulateSavings({
        currentSavings: 20000,
        monthlyContribution: 5000,
        targetGoal: 100000,
        annualReturnRate: 7,
      });

      expect(sim.monthsNeeded).toBeGreaterThan(0);
      expect(sim.monthsNeeded).toBeLessThan(20);
      expect(sim.finalAccumulated).toBeGreaterThanOrEqual(100000);
      expect(sim.scenarios.length).toBe(3);
      expect(sim.scenarios[1].monthlyContribution).toBe(7000);
      expect(sim.scenarios[2].monthlyContribution).toBe(10000);
      expect(sim.scenarios[2].monthsNeeded).toBeLessThan(sim.scenarios[0].monthsNeeded);
    });
  });
});
