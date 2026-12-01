/**
 * Pure TypeScript Financial Engine for the Home Dashboard.
 * 
 * Strict architectural rule:
 * NO MATH in UI components. All calculations, projections, health scores,
 * status checks, and day counting are performed here using engine functions.
 */

import { BudgetEnvelope } from './budget';
import { DueReminder, UserProfile } from '../types';
import { currentMonthKey, monthKeyOf, toISODate } from '../utils/clock';
import {
  safeToSpendToday as financeSafeToSpendToday,
  variableBudgetUsedPercent as financeVariableBudgetUsedPercent,
  savingsSoFar as financeSavingsSoFar,
  projectMonthEnd as financeProjectMonthEnd,
  financialHealthScore as financeHealthScore,
  getDaysInMonth as financeGetDaysInMonth,
  parseISODate,
} from './finance';

export interface DailySafeToSpendResult {
  dailySafeToSpend: number;
  variableRemaining: number;
  variableAllocated: number;
  variableSpent: number;
  variablePercentUsed: number;
  daysRemaining: number;
  totalDaysInMonth: number;
  currentDay: number;
}

export interface ProjectedMonthEndResult {
  savedSoFar: number;
  targetSavings: number;
  projectedMonthEnd: number;
  projectedExpenses: number;
  isProjectedBelowTarget: boolean;
  savingsRatePercent: number;
  projectedShortfallOrSurplus: number;
}

export interface HealthSubBar {
  key: string;
  labelKey: string;
  score: number; // 0 to 100
  weight: number;
  status: 'good' | 'warning' | 'alert';
  displayValue: string;
  reason?: string;
  actionTip?: string;
  tooltip?: string;
}

export interface FinancialHealthScoreResult {
  score: number; // 0 to 100
  status: 'excellent' | 'fair' | 'at_risk';
  isEmpty?: boolean;
  tipKey: string;
  tipParams?: Record<string, string | number>;
  subBars: [HealthSubBar, HealthSubBar, HealthSubBar, HealthSubBar];
}

export interface CategoryCapItem {
  id: string;
  categoryKey: string;
  icon: string;
  type: BudgetEnvelope['type'];
  spent: number;
  cap: number; // allocated
  remaining: number;
  percentageSpent: number;
  status: 'fine' | 'near_limit' | 'over' | 'funded';
  statusColor: 'ink' | 'sand' | 'maroon' | 'emerald';
}

export interface UpcomingDueItem {
  id: string;
  titleKey: string;
  customTitle?: string;
  amount: number;
  dueDate: string;
  category: DueReminder['category'];
  isPaid: boolean;
  isRecurring: boolean;
  daysLeft: number;
  chipStatus: 'due_today' | 'days_left' | 'overdue' | 'paid';
  chipTextKey: string;
}

export interface HomeDashboardData {
  hero: DailySafeToSpendResult;
  savingsTracker: ProjectedMonthEndResult;
  healthScore: FinancialHealthScoreResult;
  categoryCaps: CategoryCapItem[];
  upcomingDues: UpcomingDueItem[];
}

/**
 * Returns total days in a given month (1-indexed month: 1=Jan, 12=Dec).
 */
export function getDaysInMonth(year: number, month: number): number {
  return financeGetDaysInMonth(year, month);
}

/**
 * Whole days since 1970-01-01 for a 'YYYY-MM-DD' string, computed from parsed
 * components. Never uses `new Date("YYYY-MM-DD")`, whose UTC-midnight parse
 * shifts the calendar day for users outside UTC.
 */
function isoDayOrdinal(isoDate: string): number {
  const { year, month, day } = parseISODate(isoDate);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/**
 * Calculates days remaining in the month starting from the given date (inclusive of today).
 */
export function getDaysRemainingInMonth(currentDate: Date = new Date()): {
  currentDay: number;
  totalDaysInMonth: number;
  daysRemaining: number;
} {
  const currentDay = currentDate.getDate();
  const totalDaysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth() + 1);
  const daysRemaining = Math.max(1, totalDaysInMonth - currentDay + 1);

  return { currentDay, totalDaysInMonth, daysRemaining };
}

/**
 * Calculates "Safe to spend today" using the canonical engine function
 * `safeToSpendToday`. The progress percentage is clamped at 100 for display,
 * while the raw over-budget amount stays available via the engine result.
 */
export function calculateHeroSafeToSpend(
  envelopes: BudgetEnvelope[],
  daysRemaining: number,
  totalDaysInMonth: number,
  currentDay: number
): DailySafeToSpendResult {
  const variableEnvelopes = envelopes.filter(e => e.type !== 'goal');
  const variableAllocated = variableEnvelopes.reduce((sum, e) => sum + e.allocated, 0);
  const variableSpent = variableEnvelopes.reduce((sum, e) => sum + e.spent, 0);

  const safeDays = Math.max(1, daysRemaining);
  const safe = financeSafeToSpendToday({
    variableBudget: variableAllocated,
    spentThisMonth: variableSpent,
    daysLeftInclusiveToday: safeDays,
  });

  const variableRemaining = safe.clampedRemaining;
  const safeToday = safe.safeToSpendToday;
  const variablePercentUsed = Math.min(
    100,
    Math.round(financeVariableBudgetUsedPercent(variableAllocated, variableSpent))
  );

  return {
    dailySafeToSpend: safeToday,
    variableRemaining,
    variableAllocated,
    variableSpent,
    variablePercentUsed,
    daysRemaining: safeDays,
    totalDaysInMonth,
    currentDay,
  };
}

/**
 * Calculates current and projected month-end savings using the engine projectMonthEnd function.
 */
export function calculateProjectedMonthEnd(
  income: number,
  envelopes: BudgetEnvelope[],
  currentDay: number,
  totalDaysInMonth: number
): ProjectedMonthEndResult {
  if (income <= 0) {
    return {
      savedSoFar: 0,
      targetSavings: 0,
      projectedMonthEnd: 0,
      projectedExpenses: 0,
      isProjectedBelowTarget: true,
      savingsRatePercent: 0,
      projectedShortfallOrSurplus: 0,
    };
  }

  const goalEnvelopes = envelopes.filter(e => e.type === 'goal');
  const nonGoalEnvelopes = envelopes.filter(e => e.type !== 'goal');
  const fixedEnvelopes = envelopes.filter(e => e.type === 'need' && e.allocated >= 10000); // e.g., PG Rent
  const variableEnvelopes = nonGoalEnvelopes.filter(e => !fixedEnvelopes.includes(e));

  const targetSavings = goalEnvelopes.reduce((sum, e) => sum + e.allocated, 0);
  const fixedTotal = fixedEnvelopes.reduce((sum, e) => sum + e.allocated, 0);
  const variableSpent = variableEnvelopes.reduce((sum, e) => sum + e.spent, 0);
  const nonGoalSpentSoFar = nonGoalEnvelopes.reduce((sum, e) => sum + e.spent, 0);

  // ONE savings model everywhere:
  //   saved so far   = income - everything actually spent so far (goal/SIP
  //                    transfers are savings, so they are not subtracted)
  //   projected      = income - fixed - projected variable spend by month end
  //   gap            = projected - target (the same basis the card shows)
  const savedSoFar = financeSavingsSoFar(income, nonGoalSpentSoFar);

  // Call engine's pure projectMonthEnd function
  const projection = financeProjectMonthEnd(
    fixedTotal,
    variableSpent,
    Math.max(1, currentDay),
    totalDaysInMonth,
    income,
    targetSavings
  );

  const isProjectedBelowTarget = !projection.onTrackForSavings;
  const savingsRatePercent = Math.round((savedSoFar / income) * 100);

  return {
    savedSoFar,
    targetSavings,
    projectedMonthEnd: projection.projectedSavings,
    projectedExpenses: projection.projectedTotalExpenses,
    isProjectedBelowTarget,
    savingsRatePercent,
    projectedShortfallOrSurplus: projection.projectedSurplus,
  };
}

/**
 * Evaluates Financial Health Score using the engine financialHealthScore function.
 */
export function calculateFinancialHealth(
  income: number,
  envelopes: BudgetEnvelope[],
  reminders: DueReminder[],
  referenceDate: Date = new Date()
): FinancialHealthScoreResult {
  const totalAllocated = envelopes.reduce((s, e) => s + e.allocated, 0);
  const totalSpent = envelopes.reduce((s, e) => s + e.spent, 0);

  if (income <= 0 || envelopes.length === 0 || (totalSpent === 0 && totalAllocated === 0)) {
    return {
      score: 0,
      status: 'at_risk',
      isEmpty: true,
      tipKey: 'health.tips.no_income',
      subBars: [
        { key: 'savings', labelKey: 'health.subbar.savings_rate', score: 0, weight: 0.3, status: 'alert', displayValue: '0%' },
        { key: 'discipline', labelKey: 'health.subbar.budget_discipline', score: 0, weight: 0.25, status: 'alert', displayValue: '0/100' },
        { key: 'goals', labelKey: 'health.subbar.emergency_cushion', score: 0, weight: 0.25, status: 'alert', displayValue: '0.0 months of expenses', tooltip: 'Emergency cushion: 0.0 months of expenses' },
        { key: 'dues', labelKey: 'health.subbar.bills_dues', score: 0, weight: 0.2, status: 'alert', displayValue: '0/100' },
      ],
    };
  }

  const nonGoalSpent = envelopes.filter(e => e.type !== 'goal').reduce((sum, e) => sum + e.spent, 0);
  const currentSavings = Math.max(0, income - nonGoalSpent);
  const currentSavingsRate = (currentSavings / income) * 100;

  // Emergency cushion months (cushion = months of living expenses covered by savings)
  const monthlyExpenses = nonGoalSpent > 0 ? nonGoalSpent : income * 0.7;
  const emergencyMonths = currentSavings > 0 ? currentSavings / monthlyExpenses : 0;

  // Debt/Dues & Punctuality
  // Local calendar date, not the UTC date (toISOString would shift the day
  // for IST evenings and mark today's dues as overdue).
  const refDateStr = toISODate(referenceDate);
  const overdueReminders = reminders.filter(r => !r.isPaid && r.dueDate < refDateStr);
  const overdueCount = overdueReminders.length;
  const overdueTotal = overdueReminders.reduce((s, r) => s + r.amount, 0);

  const totalDues = reminders.filter(r => !r.isPaid).reduce((s, r) => s + r.amount, 0);
  const debtToIncome = (totalDues / income) * 100;

  // Calculate punctuality score (0-100). Overdue bills cost 25 points each but
  // a fully overdue month should not silently read as an unexplained zero.
  let punctualityScore = 100;
  if (overdueCount > 0) {
    punctualityScore = Math.max(20, 100 - overdueCount * 25);
  } else if (debtToIncome > 50) {
    punctualityScore = 0;
  } else if (debtToIncome > 20) {
    punctualityScore = Math.round(100 * (1 - (debtToIncome - 20) / 30));
  }

  // Budget adherence (ratio of total spent vs total allocated across envelopes)
  const adherence = totalAllocated > 0 ? Math.max(0, 1 - (totalSpent - totalAllocated) / totalAllocated) * 100 : 100;

  // Pure engine evaluation
  const engineResult = financeHealthScore({
    savingsRate: currentSavingsRate,
    emergencyMonths,
    debtToIncome,
    billsPunctuality: punctualityScore,
    budgetAdherence: adherence,
  });

  const savingsPartScore = Math.round((engineResult.parts.savings / 30) * 100);
  const emergencyPartScore = Math.round((engineResult.parts.emergency / 25) * 100);
  const debtPartScore = punctualityScore;
  const adherencePartScore = Math.round((engineResult.parts.adherence / 25) * 100);

  const getStatus = (score: number): 'good' | 'warning' | 'alert' => {
    if (score >= 75) return 'good';
    if (score >= 50) return 'warning';
    return 'alert';
  };

  const subBars: [HealthSubBar, HealthSubBar, HealthSubBar, HealthSubBar] = [
    {
      key: 'savings',
      labelKey: 'health.subbar.savings_rate',
      score: savingsPartScore,
      weight: 0.30,
      status: getStatus(savingsPartScore),
      displayValue: `${Math.round(currentSavingsRate)}%`,
    },
    {
      key: 'discipline',
      labelKey: 'health.subbar.budget_discipline',
      score: adherencePartScore,
      weight: 0.25,
      status: getStatus(adherencePartScore),
      displayValue: `${adherencePartScore}/100`,
    },
    {
      key: 'goals',
      labelKey: 'health.subbar.emergency_cushion',
      score: emergencyPartScore,
      weight: 0.25,
      status: getStatus(emergencyPartScore),
      displayValue: `${emergencyMonths.toFixed(1)} months of expenses`,
      tooltip: `Emergency cushion: ${emergencyMonths.toFixed(1)} months of expenses covered by savings`,
    },
    {
      key: 'dues',
      labelKey: 'health.subbar.bills_dues',
      score: debtPartScore,
      weight: 0.20,
      status: getStatus(debtPartScore),
      displayValue: `${debtPartScore}/100`,
      reason: overdueCount > 0
        ? `${overdueCount} bill${overdueCount === 1 ? '' : 's'} overdue (${Math.round(overdueTotal)})`
        : undefined,
      actionTip: overdueCount > 0 ? 'Mark them paid or set a new due date in Reminders' : undefined,
    },
  ];

  let status: 'excellent' | 'fair' | 'at_risk' = 'fair';
  if (engineResult.total >= 75) status = 'excellent';
  else if (engineResult.total < 50) status = 'at_risk';

  let tipKey = 'health.tips.excellent_trajectory';
  const minScore = Math.min(savingsPartScore, adherencePartScore, emergencyPartScore, debtPartScore);
  if (minScore === adherencePartScore && adherencePartScore < 75) {
    tipKey = 'health.tips.reing_in_overspending';
  } else if (minScore === savingsPartScore && currentSavingsRate < 20) {
    tipKey = 'health.tips.boost_savings_rate';
  } else if (minScore === debtPartScore && debtPartScore < 75) {
    tipKey = 'health.tips.clear_upcoming_dues';
  } else if (minScore === emergencyPartScore && emergencyPartScore < 75) {
    tipKey = 'health.tips.fund_emergency_goal';
  }

  return {
    score: engineResult.total,
    status,
    tipKey,
    subBars,
  };
}

/**
 * Calculates top 5 category caps with color thresholds:
 * - Maroon when over (> 100%)
 * - Tan near limit (>= 80% and <= 100%)
 * - Ink when fine (< 80%)
 */
export function calculateCategoryCaps(envelopes: BudgetEnvelope[]): CategoryCapItem[] {
  const sorted = [...envelopes].sort((a, b) => {
    const aIsGoal = a.type === 'goal';
    const bIsGoal = b.type === 'goal';
    const aOver = !aIsGoal && a.spent > a.allocated;
    const bOver = !bIsGoal && b.spent > b.allocated;
    if (aOver !== bOver) return aOver ? -1 : 1;
    return b.spent - a.spent;
  });

  const top5 = sorted.slice(0, 5);

  return top5.map(env => {
    const allocated = env.allocated;
    const spent = env.spent;
    const remaining = allocated - spent;
    const percentageSpent = allocated > 0 ? Math.round((spent / allocated) * 100) : (spent > 0 ? 100 : 0);
    const isGoal = env.type === 'goal';

    let status: 'fine' | 'near_limit' | 'over' | 'funded' = 'fine';
    let statusColor: 'ink' | 'sand' | 'maroon' | 'emerald' = 'ink';

    if (isGoal) {
      if (spent >= allocated && allocated > 0) {
        status = 'funded';
        statusColor = 'emerald';
      } else {
        status = 'fine';
        statusColor = 'ink';
      }
    } else {
      if (spent > allocated) {
        status = 'over';
        statusColor = 'maroon';
      } else if (percentageSpent >= 80) {
        status = 'near_limit';
        statusColor = 'sand';
      } else {
        status = 'fine';
        statusColor = 'ink';
      }
    }

    return {
      id: env.id,
      categoryKey: env.categoryKey,
      icon: env.icon,
      type: env.type,
      spent,
      cap: allocated,
      remaining,
      percentageSpent,
      status,
      statusColor,
    };
  });
}

/**
 * Calculates reminders due in the next 7 days (or unpaid overdue).
 */
export function calculateUpcomingDues(
  reminders: DueReminder[],
  referenceDateStr: string = toISODate(),
  windowDays: number = 7,
  selectedMonth?: string
): UpcomingDueItem[] {
  const refOrdinal = isoDayOrdinal(referenceDateStr);

  const items: UpcomingDueItem[] = [];
  const monthScoped = selectedMonth && selectedMonth !== currentMonthKey();

  for (const reminder of reminders) {
    if (monthScoped && !reminder.dueDate.startsWith(selectedMonth)) {
      continue;
    }
    let dueOrdinal: number;
    try {
      dueOrdinal = isoDayOrdinal(reminder.dueDate);
    } catch {
      // Skip malformed stored dates rather than crashing the dashboard.
      continue;
    }
    const daysLeft = dueOrdinal - refOrdinal;

    const isWithinWindow = (daysLeft >= 0 && daysLeft <= windowDays);
    const isOverdueUnpaid = (daysLeft < 0 && !reminder.isPaid);

    if (isWithinWindow || isOverdueUnpaid) {
      let chipStatus: 'due_today' | 'days_left' | 'overdue' | 'paid' = 'days_left';
      let chipTextKey = 'dues.chip.days_left';

      if (reminder.isPaid) {
        chipStatus = 'paid';
        chipTextKey = 'dues.chip.paid';
      } else if (daysLeft < 0) {
        chipStatus = 'overdue';
        chipTextKey = 'dues.chip.overdue';
      } else if (daysLeft === 0) {
        chipStatus = 'due_today';
        chipTextKey = 'dues.chip.due_today';
      }

      items.push({
        id: reminder.id,
        titleKey: reminder.titleKey,
        customTitle: reminder.customTitle,
        amount: reminder.amount,
        dueDate: reminder.dueDate,
        category: reminder.category,
        isPaid: reminder.isPaid,
        isRecurring: reminder.isRecurring,
        daysLeft,
        chipStatus,
        chipTextKey,
      });
    }
  }

  items.sort((a, b) => {
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    return a.daysLeft - b.daysLeft;
  });

  return items;
}

/**
 * High-level engine function that computes all Home Dashboard data at once.
 * Zero math occurs in the UI.
 */
export function computeHomeDashboard(
  profile: UserProfile,
  envelopes: BudgetEnvelope[],
  reminders: DueReminder[],
  currentDate: Date = new Date(),
  selectedMonth?: string
): HomeDashboardData {
  const { currentDay, totalDaysInMonth, daysRemaining } = getDaysRemainingInMonth(currentDate);

  const hero = calculateHeroSafeToSpend(envelopes, daysRemaining, totalDaysInMonth, currentDay);
  const savingsTracker = calculateProjectedMonthEnd(profile.monthlyIncome, envelopes, currentDay, totalDaysInMonth);
  const healthScore = calculateFinancialHealth(profile.monthlyIncome, envelopes, reminders, currentDate);
  const categoryCaps = calculateCategoryCaps(envelopes);
  const dateStr = toISODate(currentDate);
  const upcomingDues = calculateUpcomingDues(reminders, dateStr, 7, selectedMonth || monthKeyOf(currentDate));

  return {
    hero,
    savingsTracker,
    healthScore,
    categoryCaps,
    upcomingDues,
  };
}
