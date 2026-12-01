/**
 * Smart Savings Simulator Engine.
 * 
 * Rules:
 * 1. Computes projected completion timeline to achieve financial goals based on:
 *    - Current savings base
 *    - Monthly contribution
 *    - Expected annual rate of return (e.g. 7% PPF / FD or 12% Nifty index fund)
 *    - Inflation adjustment (optional)
 * 2. Compares 3 alternative savings trajectories (Base, Moderate +₹2,000, Aggressive +₹5,000).
 * 3. Clearly labels all projections as mathematical estimates, not guaranteed returns.
 */

import { SavingsSimulationResult, SavingsSimulationScenario } from '../types';
import { parseISODate } from './finance';

export interface SavingsSimulatorInput {
  currentSavings: number;
  monthlyContribution: number;
  targetGoal: number;
  annualReturnRate?: number; // percentage, e.g. 7 for 7% p.a.
  inflationRate?: number; // optional inflation rate
  startFromDate?: string; // 'YYYY-MM-DD'
}

export function simulateSavings(input: SavingsSimulatorInput): SavingsSimulationResult {
  const {
    currentSavings = 0,
    monthlyContribution = 1000,
    targetGoal = 100000,
    annualReturnRate = 7,
    startFromDate = new Date().toISOString().substring(0, 10),
  } = input;

  const validTarget = Math.max(1, targetGoal);
  const validCurrent = Math.max(0, currentSavings);
  const validMonthly = Math.max(100, monthlyContribution);

  // Helper function to calculate months and accumulation
  const calculateScenario = (
    monthly: number,
    scenarioName: string
  ): SavingsSimulationScenario => {
    let balance = validCurrent;
    let months = 0;
    let totalContributed = validCurrent;
    const monthlyRate = (annualReturnRate / 100) / 12;

    const maxMonths = 360; // 30 years cap

    while (balance < validTarget && months < maxMonths) {
      months += 1;
      totalContributed += monthly;
      const interestEarned = balance * monthlyRate;
      balance = balance + monthly + interestEarned;
    }

    // Build the date from parsed components: `new Date('YYYY-MM-DD')` is
    // UTC midnight and can land on the previous calendar day.
    const start = parseISODate(startFromDate);
    const targetDate = new Date(start.year, start.month - 1 + months, start.day);

    const projectedCompletionDate = targetDate.toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric',
    });

    const totalCompoundedInterest = Math.max(0, Math.round(balance - totalContributed));

    return {
      name: scenarioName,
      monthlyContribution: monthly,
      monthsNeeded: months,
      projectedCompletionDate,
      totalContributed: Math.round(totalContributed),
      totalCompoundedInterest,
      finalAccumulated: Math.round(balance),
    };
  };

  const baseScenario = calculateScenario(validMonthly, 'Current Contribution');
  const moderateScenario = calculateScenario(validMonthly + 2000, '+₹2,000 / month');
  const aggressiveScenario = calculateScenario(validMonthly + 5000, '+₹5,000 / month');

  return {
    currentSavings: validCurrent,
    monthlyContribution: validMonthly,
    targetGoal: validTarget,
    annualReturnRate,
    monthsNeeded: baseScenario.monthsNeeded,
    projectedCompletionDate: baseScenario.projectedCompletionDate,
    totalContributed: baseScenario.totalContributed,
    totalCompoundedInterest: baseScenario.totalCompoundedInterest,
    finalAccumulated: baseScenario.finalAccumulated,
    scenarios: [baseScenario, moderateScenario, aggressiveScenario],
    disclaimer:
      'Projections are mathematical compounding estimates for planning purposes only. They do not constitute guaranteed returns or SEBI-regulated financial advisory.',
  };
}
