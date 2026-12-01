/**
 * Pure TypeScript Financial Reports & Historical Analytics Engine.
 * 
 * Strict architectural rule:
 * NO MATH in UI components. All monthly aggregations, MoM / QoQ comparisons,
 * 6M / 12M historical trajectories, budget utilizations, and anomaly detections
 * are calculated deterministically here.
 */

import { Transaction } from '../types';
import { BudgetEnvelope } from './budget';
import { parseISODate } from './finance';

/** Whole days since epoch from a 'YYYY-MM-DD' string (never UTC-parsed). */
function isoDayOrdinal(isoDate: string): number {
  const { year, month, day } = parseISODate(isoDate);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

// ============================================================================
// Types
// ============================================================================

export interface CategorySpendingReport {
  categoryKey: string;
  categoryLabel: string;
  totalSpent: number;
  transactionCount: number;
  percentageOfTotal: number;
  allocatedBudget: number;
  budgetUtilizationPct: number;
  isOverBudget: boolean;
  overAmount: number;
}

export interface MonthlyFinancialReport {
  month: string; // 'YYYY-MM'
  totalIncome: number;
  totalExpenditure: number;
  totalSavings: number;
  savingsPercentage: number;
  remainingBalance: number;
  incomeVsExpenditureRatio: number; // expenditure / income
  totalBudgetAllocated: number;
  overallBudgetUtilizationPct: number;
  categorySpending: CategorySpendingReport[];
  highestSpendingCategory: CategorySpendingReport | null;
  transactionCount: number;
}

export interface MoMComparison {
  currentMonth: string;
  previousMonth: string;
  incomeCurrent: number;
  incomePrevious: number;
  incomeChangePct: number;
  incomeChangeAbsolute: number;
  expenseCurrent: number;
  expensePrevious: number;
  expenseChangePct: number;
  expenseChangeAbsolute: number;
  savingsCurrent: number;
  savingsPrevious: number;
  savingsChangePct: number;
  savingsChangeAbsolute: number;
  categoriesWithIncreasedSpending: {
    categoryKey: string;
    currentAmount: number;
    previousAmount: number;
    difference: number;
    percentageIncrease: number;
  }[];
  categoriesWithDecreasedSpending: {
    categoryKey: string;
    currentAmount: number;
    previousAmount: number;
    difference: number;
    percentageDecrease: number;
  }[];
}

export interface QuarterlyPerformance {
  quarter: string; // e.g. 'Q3 2026'
  months: string[];
  totalIncome: number;
  totalExpenditure: number;
  totalSavings: number;
  savingsRate: number;
  qoqGrowthRate: number; // % change compared to previous quarter
}

export interface MonthlyHistoryPoint {
  month: string; // 'YYYY-MM'
  monthLabel: string; // e.g. 'Oct 2026'
  income: number;
  expenditure: number;
  savings: number;
  savingsRate: number;
  cumulativeSavings: number;
}

export interface HistoricalAnalytics {
  momComparison: MoMComparison;
  quarterlyPerformance: QuarterlyPerformance[];
  sixMonthHistory: MonthlyHistoryPoint[];
  twelveMonthHistory: MonthlyHistoryPoint[];
  overallSpendingTrend: 'increasing' | 'decreasing' | 'stable';
  averageMonthlyExpense: number;
  averageMonthlySavings: number;
}

export interface FinancialInsightObservation {
  id: string;
  type: 'highest_category' | 'most_expensive_month' | 'savings_improvement' | 'unusual_spike' | 'budget_overrun';
  title: string;
  description: string;
  severity: 'info' | 'positive' | 'warning' | 'alert';
  metricValue?: string;
  categoryKey?: string;
}

// ============================================================================
// Helper Utilities
// ============================================================================

export function getPreviousMonthStr(monthStr: string): string {
  const [yearStr, mStr] = monthStr.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(mStr, 10);
  if (month === 1) {
    return `${year - 1}-12`;
  }
  const prevMonth = month - 1;
  return `${year}-${prevMonth.toString().padStart(2, '0')}`;
}

export function formatMonthDisplay(monthStr: string): string {
  const [yearStr, mStr] = monthStr.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(mStr, 10) - 1;
  const date = new Date(year, month, 1);
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function getQuarterForMonth(monthStr: string): { quarterLabel: string; quarterMonths: string[] } {
  const [yearStr, mStr] = monthStr.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(mStr, 10);
  const q = Math.ceil(month / 3);
  const startM = (q - 1) * 3 + 1;
  const quarterMonths = [
    `${year}-${startM.toString().padStart(2, '0')}`,
    `${year}-${(startM + 1).toString().padStart(2, '0')}`,
    `${year}-${(startM + 2).toString().padStart(2, '0')}`,
  ];
  return {
    quarterLabel: `Q${q} ${year}`,
    quarterMonths,
  };
}

// ============================================================================
// 1. Monthly Financial Reports Calculation
// ============================================================================

export function computeMonthlyFinancialReport(
  transactions: Transaction[],
  envelopes: BudgetEnvelope[],
  profileMonthlyIncome: number,
  monthStr: string
): MonthlyFinancialReport {
  // Filter transactions for specified month
  const monthTxs = transactions.filter((t) => t.date && t.date.startsWith(monthStr));

  // Calculate actual total income in transactions, fallback to profile income
  const incomeTxTotal = monthTxs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalIncome = incomeTxTotal > 0 ? incomeTxTotal : (profileMonthlyIncome || 0);

  // Calculate total expenditure
  const expenseTxs = monthTxs.filter((t) => t.type === 'expense');
  const totalExpenditure = expenseTxs.reduce((sum, t) => sum + t.amount, 0);

  // Total savings and percentage
  const totalSavings = totalIncome - totalExpenditure;
  const savingsPercentage = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 100) : 0;
  const remainingBalance = Math.max(0, totalSavings);
  const incomeVsExpenditureRatio = totalIncome > 0 ? Math.min(100, Math.round((totalExpenditure / totalIncome) * 100)) : 0;

  // Total envelope budget allocated
  const totalBudgetAllocated = envelopes.reduce((sum, e) => sum + e.allocated, 0);
  const overallBudgetUtilizationPct = totalBudgetAllocated > 0
    ? Math.round((totalExpenditure / totalBudgetAllocated) * 100)
    : 0;

  // Category-wise spending
  const catMap = new Map<string, { total: number; count: number }>();
  expenseTxs.forEach((tx) => {
    const key = tx.categoryKey || 'budget.cat.other';
    const curr = catMap.get(key) || { total: 0, count: 0 };
    catMap.set(key, { total: curr.total + tx.amount, count: curr.count + 1 });
  });

  // Build report for each category
  const categorySpending: CategorySpendingReport[] = [];
  const knownKeys = new Set<string>([...catMap.keys(), ...envelopes.map((e) => e.categoryKey)]);

  knownKeys.forEach((key) => {
    const stats = catMap.get(key) || { total: 0, count: 0 };
    const env = envelopes.find((e) => e.categoryKey === key);
    const allocated = env ? env.allocated : 0;
    const pctOfTotal = totalExpenditure > 0 ? Math.round((stats.total / totalExpenditure) * 100) : 0;
    const utilPct = allocated > 0 ? Math.round((stats.total / allocated) * 100) : 0;
    const isOver = allocated > 0 && stats.total > allocated;
    const overAmount = isOver ? stats.total - allocated : 0;

    // Human readable category title
    const label = key.replace('budget.cat.', '').replace(/_/g, ' ');

    categorySpending.push({
      categoryKey: key,
      categoryLabel: label.charAt(0).toUpperCase() + label.slice(1),
      totalSpent: stats.total,
      transactionCount: stats.count,
      percentageOfTotal: pctOfTotal,
      allocatedBudget: allocated,
      budgetUtilizationPct: utilPct,
      isOverBudget: isOver,
      overAmount,
    });
  });

  // Sort by highest spent
  categorySpending.sort((a, b) => b.totalSpent - a.totalSpent);
  const highestSpendingCategory = categorySpending.length > 0 && categorySpending[0].totalSpent > 0
    ? categorySpending[0]
    : null;

  return {
    month: monthStr,
    totalIncome,
    totalExpenditure,
    totalSavings,
    savingsPercentage,
    remainingBalance,
    incomeVsExpenditureRatio,
    totalBudgetAllocated,
    overallBudgetUtilizationPct,
    categorySpending,
    highestSpendingCategory,
    transactionCount: monthTxs.length,
  };
}

// ============================================================================
// 2. Historical Comparisons Calculation
// ============================================================================

export function computeHistoricalAnalytics(
  transactions: Transaction[],
  profileMonthlyIncome: number,
  referenceMonth: string = new Date().toISOString().substring(0, 7)
): HistoricalAnalytics {
  const prevMonthStr = getPreviousMonthStr(referenceMonth);

  // Month-over-Month calculation
  const currTxs = transactions.filter((t) => t.date && t.date.startsWith(referenceMonth));
  const prevTxs = transactions.filter((t) => t.date && t.date.startsWith(prevMonthStr));

  const currIncTx = currTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const prevIncTx = prevTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const incomeCurrent = currIncTx > 0 ? currIncTx : profileMonthlyIncome;
  const incomePrevious = prevIncTx > 0 ? prevIncTx : profileMonthlyIncome;

  const expenseCurrent = currTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const expensePrevious = prevTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const savingsCurrent = incomeCurrent - expenseCurrent;
  const savingsPrevious = incomePrevious - expensePrevious;

  const incomeChangeAbsolute = incomeCurrent - incomePrevious;
  const incomeChangePct = incomePrevious > 0 ? Math.round((incomeChangeAbsolute / incomePrevious) * 100) : 0;

  const expenseChangeAbsolute = expenseCurrent - expensePrevious;
  const expenseChangePct = expensePrevious > 0 ? Math.round((expenseChangeAbsolute / expensePrevious) * 100) : 0;

  const savingsChangeAbsolute = savingsCurrent - savingsPrevious;
  const savingsChangePct = savingsPrevious !== 0 ? Math.round((savingsChangeAbsolute / Math.abs(savingsPrevious)) * 100) : 0;

  // Category changes
  const currCatMap = new Map<string, number>();
  const prevCatMap = new Map<string, number>();
  currTxs.filter((t) => t.type === 'expense').forEach((t) => {
    currCatMap.set(t.categoryKey, (currCatMap.get(t.categoryKey) || 0) + t.amount);
  });
  prevTxs.filter((t) => t.type === 'expense').forEach((t) => {
    prevCatMap.set(t.categoryKey, (prevCatMap.get(t.categoryKey) || 0) + t.amount);
  });

  const allCatKeys = new Set<string>([...currCatMap.keys(), ...prevCatMap.keys()]);
  const categoriesWithIncreasedSpending: MoMComparison['categoriesWithIncreasedSpending'] = [];
  const categoriesWithDecreasedSpending: MoMComparison['categoriesWithDecreasedSpending'] = [];

  allCatKeys.forEach((key) => {
    const curr = currCatMap.get(key) || 0;
    const prev = prevCatMap.get(key) || 0;
    const diff = curr - prev;
    if (diff > 0 && curr > 0) {
      const pctInc = prev > 0 ? Math.round((diff / prev) * 100) : 100;
      categoriesWithIncreasedSpending.push({
        categoryKey: key,
        currentAmount: curr,
        previousAmount: prev,
        difference: diff,
        percentageIncrease: pctInc,
      });
    } else if (diff < 0 && prev > 0) {
      const pctDec = Math.round((Math.abs(diff) / prev) * 100);
      categoriesWithDecreasedSpending.push({
        categoryKey: key,
        currentAmount: curr,
        previousAmount: prev,
        difference: Math.abs(diff),
        percentageDecrease: pctDec,
      });
    }
  });

  categoriesWithIncreasedSpending.sort((a, b) => b.difference - a.difference);
  categoriesWithDecreasedSpending.sort((a, b) => b.difference - a.difference);

  const momComparison: MoMComparison = {
    currentMonth: referenceMonth,
    previousMonth: prevMonthStr,
    incomeCurrent,
    incomePrevious,
    incomeChangePct,
    incomeChangeAbsolute,
    expenseCurrent,
    expensePrevious,
    expenseChangePct,
    expenseChangeAbsolute,
    savingsCurrent,
    savingsPrevious,
    savingsChangePct,
    savingsChangeAbsolute,
    categoriesWithIncreasedSpending,
    categoriesWithDecreasedSpending,
  };

  // Generate 12-Month and 6-Month rolling histories
  const [refY, refM] = referenceMonth.split('-').map((v) => parseInt(v, 10));
  const rollingMonths: string[] = [];
  for (let i = 11; i >= 0; i--) {
    let y = refY;
    let m = refM - i;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    rollingMonths.push(`${y}-${m.toString().padStart(2, '0')}`);
  }

  let runningCumulative = 0;
  const twelveMonthHistory: MonthlyHistoryPoint[] = rollingMonths.map((mStr) => {
    const mTxs = transactions.filter((t) => t.date && t.date.startsWith(mStr));
    const incTx = mTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const inc = incTx > 0 ? incTx : profileMonthlyIncome;
    const exp = mTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const sav = inc - exp;
    runningCumulative += sav;
    const savRate = inc > 0 ? Math.round((sav / inc) * 100) : 0;

    return {
      month: mStr,
      monthLabel: formatMonthDisplay(mStr),
      income: inc,
      expenditure: exp,
      savings: sav,
      savingsRate: savRate,
      cumulativeSavings: runningCumulative,
    };
  });

  const sixMonthHistory = twelveMonthHistory.slice(-6);

  // Average monthly calculations across months that have transactions
  const activeMonths = twelveMonthHistory.filter((p) => p.expenditure > 0);
  const totalExpSum = activeMonths.reduce((s, p) => s + p.expenditure, 0);
  const totalSavSum = activeMonths.reduce((s, p) => s + p.savings, 0);
  const divisor = Math.max(1, activeMonths.length);
  const averageMonthlyExpense = Math.round(totalExpSum / divisor);
  const averageMonthlySavings = Math.round(totalSavSum / divisor);

  // Spending trend determination
  let overallSpendingTrend: 'increasing' | 'decreasing' | 'stable' = 'stable';
  if (sixMonthHistory.length >= 2) {
    const recentExp = sixMonthHistory[sixMonthHistory.length - 1].expenditure;
    const pastExp = sixMonthHistory[0].expenditure;
    if (recentExp > pastExp * 1.08) {
      overallSpendingTrend = 'increasing';
    } else if (recentExp < pastExp * 0.92) {
      overallSpendingTrend = 'decreasing';
    }
  }

  // Quarterly performance
  const quarterMap = new Map<string, { income: number; expense: number; months: string[] }>();
  twelveMonthHistory.forEach((pt) => {
    const { quarterLabel } = getQuarterForMonth(pt.month);
    const qData = quarterMap.get(quarterLabel) || { income: 0, expense: 0, months: [] };
    qData.income += pt.income;
    qData.expense += pt.expenditure;
    qData.months.push(pt.month);
    quarterMap.set(quarterLabel, qData);
  });

  const quarterlyPerformance: QuarterlyPerformance[] = [];
  let prevQuarterSavings = 0;
  quarterMap.forEach((qData, qLabel) => {
    const sav = qData.income - qData.expense;
    const rate = qData.income > 0 ? Math.round((sav / qData.income) * 100) : 0;
    const growth = prevQuarterSavings !== 0
      ? Math.round(((sav - prevQuarterSavings) / Math.abs(prevQuarterSavings)) * 100)
      : 0;
    prevQuarterSavings = sav;

    quarterlyPerformance.push({
      quarter: qLabel,
      months: qData.months,
      totalIncome: qData.income,
      totalExpenditure: qData.expense,
      totalSavings: sav,
      savingsRate: rate,
      qoqGrowthRate: growth,
    });
  });

  return {
    momComparison,
    quarterlyPerformance,
    sixMonthHistory,
    twelveMonthHistory,
    overallSpendingTrend,
    averageMonthlyExpense,
    averageMonthlySavings,
  };
}

// ============================================================================
// 3. Automated Financial Insights Observations
// ============================================================================

export function computeAutomatedFinancialInsights(
  transactions: Transaction[],
  envelopes: BudgetEnvelope[],
  profileMonthlyIncome: number,
  referenceMonth: string = new Date().toISOString().substring(0, 7)
): FinancialInsightObservation[] {
  const insights: FinancialInsightObservation[] = [];
  const currentReport = computeMonthlyFinancialReport(transactions, envelopes, profileMonthlyIncome, referenceMonth);
  const history = computeHistoricalAnalytics(transactions, profileMonthlyIncome, referenceMonth);

  // 1. Highest Spending Category
  if (currentReport.highestSpendingCategory && currentReport.highestSpendingCategory.totalSpent > 0) {
    const topCat = currentReport.highestSpendingCategory;
    insights.push({
      id: 'ins-top-cat',
      type: 'highest_category',
      title: `Highest Spending: ${topCat.categoryLabel}`,
      description: `${topCat.categoryLabel} represents ${topCat.percentageOfTotal}% (₹${topCat.totalSpent.toLocaleString('en-IN')}) of your total expenses in ${formatMonthDisplay(referenceMonth)}.`,
      severity: topCat.percentageOfTotal > 40 ? 'warning' : 'info',
      metricValue: `₹${topCat.totalSpent.toLocaleString('en-IN')} (${topCat.percentageOfTotal}%)`,
      categoryKey: topCat.categoryKey,
    });
  }

  // 2. Most Expensive Month
  const allMonthsData = history.twelveMonthHistory.filter((p) => p.expenditure > 0);
  if (allMonthsData.length > 0) {
    const mostExpensive = [...allMonthsData].sort((a, b) => b.expenditure - a.expenditure)[0];
    if (mostExpensive) {
      insights.push({
        id: 'ins-expensive-month',
        type: 'most_expensive_month',
        title: `Peak Expense Period: ${mostExpensive.monthLabel}`,
        description: `Your highest recorded monthly expenditure was ₹${mostExpensive.expenditure.toLocaleString('en-IN')} in ${mostExpensive.monthLabel}.`,
        severity: mostExpensive.month === referenceMonth ? 'alert' : 'info',
        metricValue: `₹${mostExpensive.expenditure.toLocaleString('en-IN')}`,
      });
    }
  }

  // 3. Improvement / Decline in Savings
  const mom = history.momComparison;
  if (mom.savingsChangeAbsolute > 0) {
    insights.push({
      id: 'ins-savings-growth',
      type: 'savings_improvement',
      title: `Savings Improved by ₹${mom.savingsChangeAbsolute.toLocaleString('en-IN')}`,
      description: `Your net savings increased by ${mom.savingsChangePct}% compared to ${formatMonthDisplay(mom.previousMonth)}. Keep building your emergency buffer!`,
      severity: 'positive',
      metricValue: `+₹${mom.savingsChangeAbsolute.toLocaleString('en-IN')}`,
    });
  } else if (mom.savingsChangeAbsolute < 0) {
    insights.push({
      id: 'ins-savings-drop',
      type: 'savings_improvement',
      title: `Savings Contracted by ₹${Math.abs(mom.savingsChangeAbsolute).toLocaleString('en-IN')}`,
      description: `Your net savings decreased by ${Math.abs(mom.savingsChangePct)}% compared to ${formatMonthDisplay(mom.previousMonth)}. Review discretionary spends to recover your savings rate.`,
      severity: 'warning',
      metricValue: `-₹${Math.abs(mom.savingsChangeAbsolute).toLocaleString('en-IN')}`,
    });
  }

  // 4. Unusual Increases in Expenditure (Category Anomaly Detection)
  const spikedCategories = mom.categoriesWithIncreasedSpending.filter((c) => c.percentageIncrease >= 25 && c.difference >= 500);
  spikedCategories.slice(0, 2).forEach((c, idx) => {
    const catLabel = c.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ');
    insights.push({
      id: `ins-spike-${idx}`,
      type: 'unusual_spike',
      title: `Unusual Spike in ${catLabel.toUpperCase()}`,
      description: `Spending in ${catLabel} jumped ${c.percentageIncrease}% (+₹${c.difference.toLocaleString('en-IN')}) compared to last month.`,
      severity: 'warning',
      metricValue: `+${c.percentageIncrease}%`,
      categoryKey: c.categoryKey,
    });
  });

  // 5. Categories Consistently Exceeding Their Budgets
  currentReport.categorySpending
    .filter((c) => c.isOverBudget)
    .forEach((c, idx) => {
      insights.push({
        id: `ins-over-budget-${idx}`,
        type: 'budget_overrun',
        title: `${c.categoryLabel} Exceeded Budget`,
        description: `${c.categoryLabel} has exceeded its monthly cap of ₹${c.allocatedBudget.toLocaleString('en-IN')} by ₹${c.overAmount.toLocaleString('en-IN')} (${c.budgetUtilizationPct}% utilized).`,
        severity: 'alert',
        metricValue: `${c.budgetUtilizationPct}% utilized`,
        categoryKey: c.categoryKey,
      });
    });

  return insights;
}

// ============================================================================
// 4. Custom Date Range Report Generation
// ============================================================================

export interface CustomDateRangeReport {
  startDate: string; // 'YYYY-MM-DD'
  endDate: string; // 'YYYY-MM-DD'
  totalIncome: number;
  totalExpenditure: number;
  netSavings: number;
  savingsPercentage: number;
  transactionCount: number;
  categorySpending: CategorySpendingReport[];
  transactions: Transaction[];
  dailyAverageExpense: number;
}

export function generateReportForCustomDateRange(
  transactions: Transaction[],
  envelopes: BudgetEnvelope[],
  startDate: string,
  endDate: string
): CustomDateRangeReport {
  const filteredTxs = transactions.filter((t) => {
    if (!t.date) return false;
    return t.date >= startDate && t.date <= endDate;
  });

  const totalIncome = filteredTxs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const expenseTxs = filteredTxs.filter((t) => t.type === 'expense');
  const totalExpenditure = expenseTxs.reduce((sum, t) => sum + t.amount, 0);
  const netSavings = totalIncome - totalExpenditure;
  const savingsPercentage = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;

  // Days between, inclusive of both endpoints.
  const diffDays = Math.max(1, isoDayOrdinal(endDate) - isoDayOrdinal(startDate) + 1);
  const dailyAverageExpense = Math.round(totalExpenditure / diffDays);

  // Category breakdown
  const catMap = new Map<string, { total: number; count: number }>();
  expenseTxs.forEach((tx) => {
    const key = tx.categoryKey || 'budget.cat.other';
    const curr = catMap.get(key) || { total: 0, count: 0 };
    catMap.set(key, { total: curr.total + tx.amount, count: curr.count + 1 });
  });

  const categorySpending: CategorySpendingReport[] = [];
  catMap.forEach((stats, key) => {
    const env = envelopes.find((e) => e.categoryKey === key);
    const allocated = env ? env.allocated : 0;
    const pctOfTotal = totalExpenditure > 0 ? Math.round((stats.total / totalExpenditure) * 100) : 0;
    const utilPct = allocated > 0 ? Math.round((stats.total / allocated) * 100) : 0;
    const isOver = allocated > 0 && stats.total > allocated;
    const overAmount = isOver ? stats.total - allocated : 0;
    const label = key.replace('budget.cat.', '').replace(/_/g, ' ');

    categorySpending.push({
      categoryKey: key,
      categoryLabel: label.charAt(0).toUpperCase() + label.slice(1),
      totalSpent: stats.total,
      transactionCount: stats.count,
      percentageOfTotal: pctOfTotal,
      allocatedBudget: allocated,
      budgetUtilizationPct: utilPct,
      isOverBudget: isOver,
      overAmount,
    });
  });

  categorySpending.sort((a, b) => b.totalSpent - a.totalSpent);

  return {
    startDate,
    endDate,
    totalIncome,
    totalExpenditure,
    netSavings,
    savingsPercentage,
    transactionCount: filteredTxs.length,
    categorySpending,
    transactions: filteredTxs,
    dailyAverageExpense,
  };
}
