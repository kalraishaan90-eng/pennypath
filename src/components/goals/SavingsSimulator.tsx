import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Calculator,
  TrendingUp,
  Sparkles,
  Calendar,
  Target,
  Coins,
  ArrowRight,
  Info,
  Layers,
  HelpCircle,
} from 'lucide-react';
import { formatINR } from '../../engine/currency';
import { simulateSavings } from '../../engine/savingsSimulator';
import { FinancialGoal } from '../../types';
import { Card, CardHeader, CardTitle, CardContent } from '../../ui/Card';
import { Badge } from '../../ui/Badge';

interface SavingsSimulatorProps {
  initialGoals?: FinancialGoal[];
}

export const SavingsSimulator: React.FC<SavingsSimulatorProps> = ({ initialGoals = [] }) => {
  const { t } = useTranslation();

  // Selected goal or custom goal amount
  const [selectedGoalId, setSelectedGoalId] = useState<string>(
    initialGoals.length > 0 ? initialGoals[0].id : 'custom'
  );

  const selectedGoal = initialGoals.find((g) => g.id === selectedGoalId);

  // Dynamic simulation inputs
  const [currentSavings, setCurrentSavings] = useState<number>(
    selectedGoal ? selectedGoal.currentAmount : 25000
  );
  const [targetAmount, setTargetAmount] = useState<number>(
    selectedGoal ? selectedGoal.targetAmount : 100000
  );
  const [monthlyContribution, setMonthlyContribution] = useState<number>(5000);
  const [annualReturnRate, setAnnualReturnRate] = useState<number>(7); // Default 7% (PPF / High-yield FD)

  // Update when goal selection changes
  const handleSelectGoal = (id: string) => {
    setSelectedGoalId(id);
    if (id !== 'custom') {
      const g = initialGoals.find((item) => item.id === id);
      if (g) {
        setCurrentSavings(g.currentAmount);
        setTargetAmount(g.targetAmount);
      }
    }
  };

  // Run pure simulation
  const simulation = useMemo(() => {
    return simulateSavings({
      currentSavings,
      monthlyContribution,
      targetGoal: targetAmount,
      annualReturnRate,
    });
  }, [currentSavings, monthlyContribution, targetAmount, annualReturnRate]);

  return (
    <Card className="shadow-xs border-ink/20">
      <CardHeader className="pb-3 border-b border-ink/10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-ink text-paper flex items-center justify-center shadow-2xs">
              <Calculator className="w-4 h-4 text-sky" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-ink">
                Smart Savings Simulator
              </CardTitle>
              <p className="text-xs text-ink/65 mt-0.5">
                Model different monthly contributions and see your projected completion timeline.
              </p>
            </div>
          </div>
          <Badge variant="sand" size="sm">
            Interactive Compound Calculator
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-6">
        {/* Goal Preset Selector */}
        {initialGoals.length > 0 && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink/70 uppercase tracking-wider block">
              Select a Goal to Simulate:
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {initialGoals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGoal(g.id)}
                  className={`touch-target px-3 py-1.5 rounded-btn text-xs font-semibold border transition-all ${
                    selectedGoalId === g.id
                      ? 'bg-ink text-paper border-ink shadow-xs'
                      : 'bg-paper text-ink/80 border-ink/20 hover:border-ink hover:bg-sand/20'
                  }`}
                >
                  {g.customTitle || g.titleKey} ({formatINR(g.targetAmount)})
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleSelectGoal('custom')}
                className={`touch-target px-3 py-1.5 rounded-btn text-xs font-semibold border transition-all ${
                  selectedGoalId === 'custom'
                    ? 'bg-ink text-paper border-ink shadow-xs'
                    : 'bg-paper text-ink/80 border-ink/20 hover:border-ink hover:bg-sand/20'
                }`}
              >
                Custom Goal
              </button>
            </div>
          </div>
        )}

        {/* Input Sliders & Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-card bg-sand/15 border border-ink/15">
          {/* 1. Monthly Contribution Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-ink">Monthly Contribution:</span>
              <span className="font-fraunces text-base font-bold text-accent">
                {formatINR(monthlyContribution)} / mo
              </span>
            </div>
            <input
              type="range"
              aria-label="Monthly Contribution"
              min={500}
              max={50000}
              step={500}
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(Number(e.target.value))}
              className="w-full accent-ink cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-ink/50 font-mono">
              <span>₹500</span>
              <span>₹25,000</span>
              <span>₹50,000</span>
            </div>
          </div>

          {/* 2. Target Goal Amount Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-ink">Target Goal Amount:</span>
              <span className="font-fraunces text-base font-bold text-ink">
                {formatINR(targetAmount)}
              </span>
            </div>
            <input
              type="range"
              aria-label="Target Goal Amount"
              min={10000}
              max={500000}
              step={5000}
              value={targetAmount}
              onChange={(e) => setTargetAmount(Number(e.target.value))}
              className="w-full accent-ink cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-ink/50 font-mono">
              <span>₹10,000</span>
              <span>₹2,50,000</span>
              <span>₹5,00,000</span>
            </div>
          </div>

          {/* 3. Current Starting Savings */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-ink">Current Starting Savings:</span>
              <span className="font-mono font-semibold text-ink">
                {formatINR(currentSavings)}
              </span>
            </div>
            <input
              type="number"
              aria-label="Current Starting Savings"
              min={0}
              max={targetAmount}
              step={1000}
              value={currentSavings}
              onChange={(e) => setCurrentSavings(Number(e.target.value))}
              className="w-full p-2 text-xs font-mono font-bold bg-paper border border-ink/20 rounded-btn text-ink"
            />
          </div>

          {/* 4. Expected Annual Return */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-ink">Expected Return (% p.a.):</span>
              <span className="font-mono font-semibold text-ink">
                {annualReturnRate}% p.a.
              </span>
            </div>
            <select
              aria-label="Expected Annual Return"
              value={annualReturnRate}
              onChange={(e) => setAnnualReturnRate(Number(e.target.value))}
              className="w-full p-2 text-xs font-semibold bg-paper border border-ink/20 rounded-btn text-ink"
            >
              <option value={0}>0% (Cash / Savings Account)</option>
              <option value={6.5}>6.5% (Bank Fixed Deposit)</option>
              <option value={7.1}>7.1% (Public Provident Fund / PPF)</option>
              <option value={10}>10% (Hybrid / Debt MF)</option>
              <option value={12}>12% (Nifty 50 Equity Index SIP)</option>
            </select>
          </div>
        </div>

        {/* Dynamic Simulation Outcome Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-card bg-paper border border-ink/15 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-ink/60 block">
              Estimated Completion
            </span>
            <div className="font-fraunces text-xl font-bold text-accent mt-0.5">
              {simulation.projectedCompletionDate}
            </div>
            <span className="text-[11px] text-ink/70">
              in ~{simulation.monthsNeeded} months
            </span>
          </div>

          <div className="p-3.5 rounded-card bg-paper border border-ink/15 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-ink/60 block">
              Your Total Deposits
            </span>
            <div className="font-fraunces text-xl font-bold text-ink mt-0.5">
              {formatINR(simulation.totalContributed)}
            </div>
            <span className="text-[11px] text-ink/70">
              Principal invested
            </span>
          </div>

          <div className="p-3.5 rounded-card bg-paper border border-ink/15 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-ink/60 block">
              Estimated Growth Gain
            </span>
            <div className="font-fraunces text-xl font-bold text-emerald-700 mt-0.5">
              +{formatINR(simulation.totalCompoundedInterest)}
            </div>
            <span className="text-[11px] text-emerald-700 font-semibold">
              Compounding returns
            </span>
          </div>

          <div className="p-3.5 rounded-card bg-paper border border-ink/15 shadow-xs">
            <span className="text-[10px] font-bold uppercase text-ink/60 block">
              Final Accumulated
            </span>
            <div className="font-fraunces text-xl font-bold text-ink mt-0.5">
              {formatINR(simulation.finalAccumulated)}
            </div>
            <span className="text-[11px] text-ink/70">
              Corpus reached
            </span>
          </div>
        </div>

        {/* Alternative Savings Scenarios Comparison Table */}
        <div className="space-y-2 min-w-0 w-full">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink/70">
            Compare Alternative Savings Scenarios:
          </h4>
          <div
            tabIndex={0}
            role="region"
            aria-label="Projected savings milestone table"
            className="w-full max-w-full overflow-x-auto border border-ink/15 rounded-card"
          >
            <table className="w-full text-left text-xs">
              <thead className="bg-sand/15 border-b border-ink/15 text-ink/70">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Scenario</th>
                  <th className="py-2.5 px-3 font-bold">Monthly Contribution</th>
                  <th className="py-2.5 px-3 font-bold">Timeline to Goal</th>
                  <th className="py-2.5 px-3 font-bold">Estimated Date</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total Accumulated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {simulation.scenarios.map((sc, idx) => (
                  <tr
                    key={sc.name}
                    className={`hover:bg-sand/10 ${idx === 0 ? 'bg-sand/5 font-semibold' : ''}`}
                  >
                    <td className="py-2.5 px-3 font-bold text-ink">{sc.name}</td>
                    <td className="py-2.5 px-3 font-mono">{formatINR(sc.monthlyContribution)}/mo</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-ink/5 border border-ink/10">
                        {sc.monthsNeeded} months
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-accent">
                      {sc.projectedCompletionDate}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-ink">
                      {formatINR(sc.finalAccumulated)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mandatory Transparency Disclaimer */}
        <div className="p-3 rounded-lg bg-sand/20 border border-sand/40 text-[11px] text-ink/70 leading-relaxed">
          <p>
            <strong>Calculation Transparency & Disclaimer:</strong> {simulation.disclaimer} All compounding figures are calculated using monthly periodic amortization. Real-market rates fluctuate and mutual funds are subject to market risks.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
