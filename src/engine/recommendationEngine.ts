/**
 * Intelligent Financial Recommendation Engine.
 * 
 * Rules:
 * 1. Analyzes actual user financial activity:
 *    - Monthly income & average monthly expenditure
 *    - Savings rate & history
 *    - Category trends & spikes
 *    - Upcoming bills / reminders within 7-14 days
 *    - Envelope budget utilization & limits
 *    - Financial goals & timeline feasibility
 * 2. Scored Prioritization:
 *    - High (Urgent budget risks, impending overdue payments, severe overspending)
 *    - Medium (Optimization opportunities, goal acceleration, recurring subscription review)
 *    - Low (Positive reinforcement, minor habit adjustments)
 * 3. Every recommendation contains:
 *    - Observation
 *    - Why it matters
 *    - Suggested action
 *    - Expected effect on budget
 *    - Supporting data
 *    - Disclaimers (Not SEBI investment advice; estimates only)
 */

import { Transaction, DueReminder, FinancialGoal, SavingsRecommendation } from '../types';
import { BudgetEnvelope } from './budget';
import { computeHistoricalAnalytics } from './reportsEngine';
import { currentMonthKey, todayISO } from '../utils/clock';
import { parseISODate } from './finance';

/** Whole days since epoch from a 'YYYY-MM-DD' string (never UTC-parsed). */
function isoDayOrdinal(isoDate: string): number {
  const { year, month, day } = parseISODate(isoDate);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function generatePersonalizedRecommendations(
  transactions: Transaction[],
  envelopes: BudgetEnvelope[],
  reminders: DueReminder[],
  goals: FinancialGoal[],
  monthlyIncome: number,
  referenceMonth: string = currentMonthKey()
): SavingsRecommendation[] {
  const recommendations: SavingsRecommendation[] = [];

  // 1. Current Month & Historical Metrics
  const history = computeHistoricalAnalytics(transactions, monthlyIncome, referenceMonth);
  const mom = history.momComparison;

  const currentMonthTxs = transactions.filter((t) => t.date && t.date.startsWith(referenceMonth));
  const currentExpense = currentMonthTxs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const currentSavings = monthlyIncome - currentExpense;
  const currentSavingsRate = monthlyIncome > 0 ? (currentSavings / monthlyIncome) * 100 : 0;

  // --------------------------------------------------------------------------
  // Rule A: Category Overspending & Sudden Spikes
  // --------------------------------------------------------------------------
  for (const item of mom.categoriesWithIncreasedSpending) {
    if (item.percentageIncrease >= 15 && item.difference >= 400) {
      const catLabel = item.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ');
      const env = envelopes.find((e) => e.categoryKey === item.categoryKey);
      const isOverBudget = env && item.currentAmount > env.allocated;

      recommendations.push({
        id: `rec-spike-${item.categoryKey}`,
        priority: isOverBudget ? 'high' : 'medium',
        score: isOverBudget ? 92 : 75,
        title: `Spending in ${catLabel.toUpperCase()} rose ${item.percentageIncrease}% MoM`,
        observation: `You spent ${item.percentageIncrease}% more on ${catLabel} this month (₹${item.currentAmount.toLocaleString('en-IN')}) compared with last month (₹${item.previousAmount.toLocaleString('en-IN')}).`,
        whyItMatters: isOverBudget
          ? `This category exceeded your monthly cap of ₹${env?.allocated.toLocaleString('en-IN')}, reducing your net monthly savings buffer.`
          : `Discretionary spikes in this category reduce the funds available for your priority financial goals.`,
        suggestedAction: `Consider setting a weekly cap of ₹${Math.round(item.previousAmount / 4).toLocaleString('en-IN')} for ${catLabel} to rebalance your cash flow.`,
        expectedSaving: Math.round(item.difference * 0.7),
        categoryKey: item.categoryKey,
        supportingData: `Current: ₹${item.currentAmount.toLocaleString('en-IN')} vs Previous: ₹${item.previousAmount.toLocaleString('en-IN')} (+₹${item.difference.toLocaleString('en-IN')})`,
        disclaimer: 'Calculated from recorded transactions. Projections are non-guaranteed estimates.',
      });
    }
  }

  // --------------------------------------------------------------------------
  // Rule B: Envelopes Consistently Under Budget (Positive Consistency)
  // --------------------------------------------------------------------------
  const wellManagedEnvelopes = envelopes.filter(
    (e) => e.allocated > 0 && e.spent > 0 && e.spent <= e.allocated * 0.9
  );
  if (wellManagedEnvelopes.length > 0) {
    const topWell = wellManagedEnvelopes[0];
    const catLabel = topWell.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ');
    const surplus = topWell.allocated - topWell.spent;

    recommendations.push({
      id: `rec-good-budget-${topWell.categoryKey}`,
      priority: 'low',
      score: 45,
      title: `${catLabel.toUpperCase()} remains safely within budget`,
      observation: `Your ${catLabel} expenditure has remained comfortably within your allocated budget of ₹${topWell.allocated.toLocaleString('en-IN')}.`,
      whyItMatters: `Maintaining discipline in core everyday expenses preserves liquidity for unexpected obligations.`,
      suggestedAction: `You have an unspent surplus of ₹${surplus.toLocaleString('en-IN')} in this envelope. Consider routing this surplus toward your emergency fund goal.`,
      expectedSaving: surplus,
      categoryKey: topWell.categoryKey,
      supportingData: `Allocated: ₹${topWell.allocated.toLocaleString('en-IN')} | Spent: ₹${topWell.spent.toLocaleString('en-IN')} (Surplus: ₹${surplus.toLocaleString('en-IN')})`,
      disclaimer: 'Discretionary surplus based on active envelope balances.',
    });
  }

  // --------------------------------------------------------------------------
  // Rule C: Upcoming Dues & Reminders in the Next 7-14 Days
  // --------------------------------------------------------------------------
  const todayStr = todayISO();
  const todayOrdinal = isoDayOrdinal(todayStr);
  const upcomingReminders = reminders.filter((r) => {
    if (r.isPaid) return false;
    try {
      const diffDays = isoDayOrdinal(r.dueDate) - todayOrdinal;
      return diffDays >= 0 && diffDays <= 14;
    } catch {
      return false;
    }
  });

  if (upcomingReminders.length > 0) {
    const totalDueUpcoming = upcomingReminders.reduce((s, r) => s + r.amount, 0);
    const reminderTitles = upcomingReminders.map((r) => r.customTitle || r.titleKey).join(', ');

    recommendations.push({
      id: 'rec-upcoming-dues',
      priority: totalDueUpcoming > currentSavings ? 'high' : 'medium',
      score: 88,
      title: `Upcoming dues: ₹${totalDueUpcoming.toLocaleString('en-IN')} due within 14 days`,
      observation: `You have ${upcomingReminders.length} upcoming payment(s) (${reminderTitles}) totaling ₹${totalDueUpcoming.toLocaleString('en-IN')} due in the next 14 days.`,
      whyItMatters: `Allocating your discretionary budget before reserving funds for scheduled bills risks cash-flow shortages or late payment penalties.`,
      suggestedAction: `Reserve ₹${totalDueUpcoming.toLocaleString('en-IN')} in your bank account today before spending any remaining flexible envelope allowances.`,
      expectedSaving: 0,
      supportingData: `${upcomingReminders.length} unpaid obligations due before ${upcomingReminders[upcomingReminders.length - 1].dueDate}`,
      disclaimer: 'Based on active obligation schedules and due reminders.',
    });
  }

  // --------------------------------------------------------------------------
  // Rule D: Savings Below 20% Target
  // --------------------------------------------------------------------------
  const targetSavingsRate = 20; // 20% benchmark (50-30-20 rule)
  if (currentSavingsRate < targetSavingsRate && monthlyIncome > 0) {
    const targetSavingsAmount = Math.round(monthlyIncome * (targetSavingsRate / 100));
    const shortfall = Math.max(0, targetSavingsAmount - currentSavings);

    recommendations.push({
      id: 'rec-savings-target-shortfall',
      priority: 'high',
      score: 95,
      title: 'Current savings are below the 20% benchmark target',
      observation: `Your estimated monthly savings rate is currently ${Math.round(currentSavingsRate)}% (₹${Math.max(0, currentSavings).toLocaleString('en-IN')}), which is below your target of 20% (₹${targetSavingsAmount.toLocaleString('en-IN')}).`,
      whyItMatters: `A healthy 20% savings buffer is essential in India for building emergency readiness and meeting personal goals without relying on high-interest loans.`,
      suggestedAction: `Identify non-essential want envelopes (shopping, weekend hangouts) to trim by ₹${shortfall.toLocaleString('en-IN')} before the end of the month.`,
      expectedSaving: shortfall,
      supportingData: `Income: ₹${monthlyIncome.toLocaleString('en-IN')} | Actual Savings: ₹${Math.max(0, currentSavings).toLocaleString('en-IN')} | Target (20%): ₹${targetSavingsAmount.toLocaleString('en-IN')}`,
      disclaimer: 'Benchmark based on standard 50-30-20 financial planning guidelines.',
    });
  }

  // --------------------------------------------------------------------------
  // Rule E: Goal Timeline Feasibility Check
  // --------------------------------------------------------------------------
  for (const goal of goals) {
    const remainingGoalAmount = Math.max(0, goal.targetAmount - goal.currentAmount);
    if (remainingGoalAmount > 0) {
      const todayDate = parseISODate(todayStr);
      const targetDate = parseISODate(goal.targetDate);
      const monthsLeft = Math.max(
        1,
        (targetDate.year - todayDate.year) * 12 + (targetDate.month - todayDate.month)
      );
      const requiredMonthly = Math.ceil(remainingGoalAmount / monthsLeft);

      if (requiredMonthly > currentSavings && currentSavings > 0) {
        recommendations.push({
          id: `rec-goal-${goal.id}`,
          priority: goal.priority === 'high' ? 'high' : 'medium',
          score: goal.priority === 'high' ? 84 : 68,
          title: `Goal pace adjustment: ${goal.customTitle || goal.titleKey}`,
          observation: `Reaching your ${goal.customTitle || goal.titleKey} target by ${goal.targetDate} requires ₹${requiredMonthly.toLocaleString('en-IN')}/month, which exceeds your current monthly savings of ₹${currentSavings.toLocaleString('en-IN')}.`,
          whyItMatters: `Without adjusting either your monthly allocation or extending the target date, this goal may fall short by ~₹${(remainingGoalAmount - currentSavings * monthsLeft).toLocaleString('en-IN')}.`,
          suggestedAction: `Extend your target date by ${Math.ceil(remainingGoalAmount / currentSavings) - monthsLeft} month(s) or boost monthly contribution by ₹${(requiredMonthly - currentSavings).toLocaleString('en-IN')}.`,
          expectedSaving: requiredMonthly,
          supportingData: `Remaining: ₹${remainingGoalAmount.toLocaleString('en-IN')} across ${monthsLeft} months (Requires: ₹${requiredMonthly.toLocaleString('en-IN')}/mo)`,
          disclaimer: 'Calculated using simple monthly amortization. Does not account for variable returns.',
        });
      }
    }
  }

  // Sort recommendations by score descending (highest priority first)
  recommendations.sort((a, b) => b.score - a.score);

  return recommendations;
}
