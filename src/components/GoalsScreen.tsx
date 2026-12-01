import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatINR } from '../engine/currency';
import {
  validateMoneyInput,
  validateName,
  parseISODate,
  paiseToRupees,
  MAX_NAME_LENGTH,
} from '../engine/finance';
import { FinancialGoal } from '../types';
import confetti from 'canvas-confetti';
import {
  Target,
  Plus,
  Calendar,
  Sparkles,
  Trophy,
  CheckCircle,
  X,
  BookOpen,
  Calculator,
  BellRing,
  ArrowRight,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { SavingsSimulator } from './goals/SavingsSimulator';
import { PersonalizedRecommendationsCard } from './recommendations/PersonalizedRecommendationsCard';
import { DeleteAllDataSection } from './storage/DeleteAllDataSection';
import { ScreenLoadingSkeleton } from './common/ScreenLoadingSkeleton';
import { CardErrorState } from './common/CardStates';

export const GoalsScreen: React.FC = () => {
  const { t, i18n } = useTranslation();
  const dateLocale = (i18n.language ?? 'en').startsWith('hi') ? 'hi-IN' : 'en-IN';
  const { goals, contributeToGoal, addGoal, isLoading, error, refreshData } = useApp();

  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [selectedGoalForContribution, setSelectedGoalForContribution] = useState<FinancialGoal | null>(null);
  const [contributionInput, setContributionInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Form states for new goal
  const [newTitle, setNewTitle] = useState('');
  const [newTargetAmount, setNewTargetAmount] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newCategory, setNewCategory] = useState<'safety' | 'asset' | 'education' | 'lifestyle'>('safety');
  const [newPriority, setNewPriority] = useState<'high' | 'medium' | 'low'>('high');

  const handleQuickContribute = async (goal: FinancialGoal, amount: number) => {
    const updatedAmount = goal.currentAmount + amount;
    if (updatedAmount >= goal.targetAmount && goal.currentAmount < goal.targetAmount) {
      // Fire celebratory confetti unless reduced motion is enabled!
      try {
        const reduceMotion =
          document.documentElement.classList.contains('reduce-motion') ||
          (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        if (!reduceMotion) {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#0F414A', '#7F0303', '#D8BA98', '#96C0CE'],
            disableForReducedMotion: true,
          });
        }
      } catch {
        // ignore if canvas not supported
      }
    }
    await contributeToGoal(goal.id, amount);
  };

  const handleCustomContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoalForContribution) return;

    const money = validateMoneyInput(contributionInput, { fieldName: 'Contribution' });
    if (!money.isValid) {
      setFormError(money.error || 'Enter a valid contribution amount');
      return;
    }

    setFormError(null);
    await handleQuickContribute(selectedGoalForContribution, paiseToRupees(money.value!));
    setSelectedGoalForContribution(null);
    setContributionInput('');
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();

    const title = validateName(newTitle, true);
    if (!title.isValid) {
      setFormError(title.error || 'Goal name is required');
      return;
    }

    const money = validateMoneyInput(newTargetAmount, { fieldName: 'Target amount' });
    if (!money.isValid) {
      setFormError(money.error || 'Enter a valid target amount');
      return;
    }

    try {
      parseISODate(newTargetDate);
    } catch {
      setFormError('Choose a valid target date.');
      return;
    }

    setFormError(null);
    await addGoal({
      titleKey: title.value!,
      customTitle: title.value!,
      targetAmount: paiseToRupees(money.value!),
      currentAmount: 0,
      targetDate: newTargetDate,
      category: newCategory,
      priority: newPriority,
    });
    setIsAddingGoal(false);
    setNewTitle('');
    setNewTargetAmount('');
    setNewTargetDate('');
  };

  // Helper to compute months remaining and required monthly save
  const computeGoalMetrics = (goal: FinancialGoal) => {
    const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);
    // Parse ISO dates by component; `new Date('YYYY-MM-DD')` is UTC midnight.
    const today = new Date();
    const target = parseISODate(goal.targetDate);
    const monthsRemaining = Math.max(
      1,
      (target.year - today.getFullYear()) * 12 + (target.month - 1 - today.getMonth())
    );
    const requiredMonthly = Math.ceil(remainingAmount / monthsRemaining);
    const progressPercent = Math.min(100, Math.round((goal.currentAmount / (goal.targetAmount || 1)) * 100));

    return {
      remainingAmount,
      monthsRemaining,
      requiredMonthly,
      progressPercent,
    };
  };

  if (isLoading && goals.length === 0) {
    return <ScreenLoadingSkeleton />;
  }

  if (error) {
    return <CardErrorState message={t(error)} onRetry={refreshData} />;
  }

  return (
    <div className="space-y-6">
      {/* Title & Top Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-fraunces font-bold text-ink">
            {t('goals.title')}
          </h2>
          <p className="text-sm text-ink/75">
            {t('goals.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setIsAddingGoal(true);
          }}
          className="touch-target px-3.5 py-2 rounded-btn bg-ink hover:bg-ink-light text-paper text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{t('goals.create_goal')}</span>
        </button>
      </div>

      {/* Quick Tool Navigation Cards */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <Link
          to="/connected-accounts"
          className="p-2.5 sm:p-3.5 rounded-card bg-paper border border-ink/15 hover:border-ink hover:bg-sand/20 transition-all flex items-center justify-between gap-2 shadow-2xs group min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-sand/30 flex items-center justify-center text-accent shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-ink block group-hover:text-accent transition-colors truncate">
                Connected Accounts
              </span>
              <span className="text-[11px] text-ink/60 block truncate">RBI AA Consent</span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink/40 group-hover:text-accent transition-colors shrink-0" />
        </Link>

        <Link
          to="/privacy"
          className="p-2.5 sm:p-3.5 rounded-card bg-paper border border-ink/15 hover:border-ink hover:bg-sand/20 transition-all flex items-center justify-between gap-2 shadow-2xs group min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-sand/30 flex items-center justify-center text-ink shrink-0">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-ink block group-hover:text-accent transition-colors truncate">
                Privacy Centre
              </span>
              <span className="text-[11px] text-ink/60 block truncate">DPDP Act & Exports</span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink/40 group-hover:text-accent transition-colors shrink-0" />
        </Link>

        <Link
          to="/lessons"
          className="p-2.5 sm:p-3.5 rounded-card bg-paper border border-ink/15 hover:border-ink hover:bg-sand/20 transition-all flex items-center justify-between gap-2 shadow-2xs group min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-sand/30 flex items-center justify-center text-accent shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-ink block group-hover:text-accent transition-colors truncate">
                {t('nav.lessons', 'Learn')}
              </span>
              <span className="text-[11px] text-ink/60 block truncate">10 Micro-lessons</span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink/40 group-hover:text-accent transition-colors shrink-0" />
        </Link>

        <Link
          to="/calculators"
          className="p-2.5 sm:p-3.5 rounded-card bg-paper border border-ink/15 hover:border-ink hover:bg-sand/20 transition-all flex items-center justify-between gap-2 shadow-2xs group min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-sand/30 flex items-center justify-center text-ink shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-xs text-ink block group-hover:text-accent transition-colors truncate">
                {t('nav.calculators', 'Calculators')}
              </span>
              <span className="text-[11px] text-ink/60 block truncate">SIP, EMI & Compounding</span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink/40 group-hover:text-accent transition-colors shrink-0" />
        </Link>
      </div>

      {/* Data & privacy controls (reachable on mobile via More) */}
      <div className="p-3.5 rounded-card bg-paper border border-ink/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-bold text-xs text-ink block">Data & privacy</span>
          <span className="text-[11px] text-ink/60">Your data stays on this device. Remove it permanently at any time.</span>
        </div>
        <DeleteAllDataSection />
      </div>

      {/* First-run savings empty state */}
      {goals.length === 0 && (
        <div className="p-6 rounded-card bg-sand/20 border border-sand-dark/40 text-center">
          <Trophy className="w-8 h-8 text-ink/30 mx-auto mb-2" />
          <h3 className="font-fraunces text-lg font-bold text-ink">
            {t('goals.empty_title', 'No savings goals yet')}
          </h3>
          <p className="text-xs text-ink/70 mt-1 max-w-sm mx-auto">
            {t('goals.empty_desc', 'Create your first goal — an emergency fund, a course, or a gadget — and watch your progress build month by month.')}
          </p>
          <button
            type="button"
            onClick={() => {
            setFormError(null);
            setIsAddingGoal(true);
          }}
            className="touch-target mt-3 px-4 py-2 rounded-btn bg-ink text-paper text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {t('goals.create_goal')}
          </button>
        </div>
      )}

      {/* Goals Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {goals.map((goal) => {
          const metrics = computeGoalMetrics(goal);
          const isDone = goal.currentAmount >= goal.targetAmount;

          return (
            <div
              key={goal.id}
              className={`p-5 rounded-card bg-paper border flex flex-col justify-between transition-all duration-200 ${
                isDone
                  ? 'border-sky-dark/40 shadow-xs'
                  : goal.priority === 'high'
                  ? 'border-ink/25 shadow-xs'
                  : 'border-ink/15'
              }`}
            >
              <div>
                {/* Header: Title + Priority Tag */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-9 h-9 rounded-btn flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-sky text-ink'
                          : goal.priority === 'high'
                          ? 'bg-accent/15 text-accent'
                          : 'bg-sand/40 text-ink'
                      }`}
                    >
                      {isDone ? <Trophy className="w-4 h-4" /> : <Target className="w-4 h-4" />}
                    </div>
                    <div>
                      <h3 className="font-inter font-bold text-ink text-sm sm:text-base leading-snug">
                        {goal.customTitle || t(goal.titleKey, { defaultValue: goal.titleKey })}
                      </h3>
                      <span className="text-[11px] text-ink/70 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        Target:{' '}
                        {(() => {
                          const parsedTarget = parseISODate(goal.targetDate);
                          return new Intl.DateTimeFormat(dateLocale, { month: 'short', year: 'numeric' }).format(
                            new Date(Date.UTC(parsedTarget.year, parsedTarget.month - 1, 1))
                          );
                        })()}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      goal.priority === 'high'
                        ? 'bg-accent/10 text-accent border border-accent/20'
                        : 'bg-sand/30 text-ink/75 border border-sand'
                    }`}
                  >
                    {t(`goals.priority_${goal.priority}`)}
                  </span>
                </div>

                {/* Progress bar and numbers */}
                <div className="mt-5 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-xl sm:text-2xl font-fraunces font-bold text-ink">
                        {formatINR(goal.currentAmount)}
                      </span>
                      <span className="text-xs text-ink/60 font-medium ml-1">
                        / {formatINR(goal.targetAmount)}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-ink">
                      {metrics.progressPercent}%
                    </span>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="w-full h-2.5 rounded-full bg-sand/30 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isDone ? 'bg-sky-dark' : 'bg-ink'
                      }`}
                      style={{ width: `${metrics.progressPercent}%` }}
                    />
                  </div>

                  {/* Engine calculated monthly needed & remaining amount */}
                  {!isDone && (
                    <div className="pt-2 space-y-1 text-xs text-ink/70">
                      <div className="flex items-center justify-between">
                        <span>Remaining Amount:</span>
                        <span className="font-semibold text-accent font-mono">
                          {formatINR(metrics.remainingAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{t('goals.monthly_target_needed')}:</span>
                        <span className="font-semibold text-ink font-mono">
                          {formatINR(metrics.requiredMonthly)} / mo
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="mt-5 pt-4 border-t border-ink/10 flex items-center gap-2">
                {isDone ? (
                  <div className="w-full p-2 rounded-btn bg-sky/30 text-ink font-semibold text-xs flex items-center justify-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-ink" />
                    <span>{t('goals.goal_completed')}</span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleQuickContribute(goal, 500)}
                      className="touch-target flex-1 py-2 px-2 rounded-btn bg-sand/30 hover:bg-sand/60 text-ink text-xs font-semibold transition-colors"
                    >
                      +₹500
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickContribute(goal, 1000)}
                      className="touch-target flex-1 py-2 px-2 rounded-btn bg-sand/30 hover:bg-sand/60 text-ink text-xs font-semibold transition-colors"
                    >
                      +₹1,000
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGoalForContribution(goal);
                        setContributionInput('');
                        setFormError(null);
                      }}
                      className="touch-target py-2 px-3 rounded-btn bg-ink hover:bg-ink-light text-paper text-xs font-semibold transition-colors flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-accent" />
                      <span>{t('goals.contribute')}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Personalized Savings Recommendations */}
      <PersonalizedRecommendationsCard />

      {/* Smart Savings Simulator */}
      <SavingsSimulator initialGoals={goals} />

      {/* Modal: Custom Contribution */}
      {selectedGoalForContribution && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-sm bg-paper border border-ink/20 rounded-card shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-ink/10">
              <h3 className="font-fraunces font-bold text-lg text-ink">
                {t('goals.contribute')}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedGoalForContribution(null)}
                className="touch-target text-ink/60 hover:text-ink p-1.5 rounded-btn"
                aria-label={t('common.close', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-ink/75">
              Adding savings to{' '}
              <strong>
                {selectedGoalForContribution.customTitle ||
                  t(selectedGoalForContribution.titleKey, { defaultValue: selectedGoalForContribution.titleKey })}
              </strong>
            </p>

            <form onSubmit={handleCustomContribution} className="space-y-3">
              {formError && (
                <p role="alert" className="text-xs font-semibold text-accent bg-accent/10 border border-accent/30 rounded-btn p-2">
                  {formError}
                </p>
              )}
              <div>
                <label className="text-xs font-semibold text-ink/80 block mb-1">
                  Amount in ₹
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2,500"
                  aria-label="Contribution amount in rupees"
                  value={contributionInput}
                  onChange={(e) => setContributionInput(e.target.value)}
                  className="w-full p-2.5 rounded-btn border border-ink/20 text-sm font-semibold bg-sand/10 focus:bg-paper focus:outline-hidden focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedGoalForContribution(null)}
                  className="touch-target px-4 py-2 rounded-btn bg-sand/30 hover:bg-sand/60 text-ink text-sm font-medium"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="touch-target px-4 py-2 rounded-btn bg-ink hover:bg-ink-light text-paper text-sm font-semibold"
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create New Goal */}
      {isAddingGoal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md bg-paper border border-ink/20 rounded-card shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-ink/10">
              <h3 className="font-fraunces font-bold text-lg text-ink">
                {t('goals.create_goal')}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddingGoal(false)}
                className="touch-target text-ink/60 hover:text-ink p-1.5 rounded-btn"
                aria-label={t('common.close', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGoal} className="space-y-3 text-xs">
              {formError && (
                <p role="alert" className="text-xs font-semibold text-accent bg-accent/10 border border-accent/30 rounded-btn p-2">
                  {formError}
                </p>
              )}
              <div>
                <label className="font-semibold text-ink/80 block mb-1">
                  Goal Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={MAX_NAME_LENGTH}
                  placeholder="e.g. Diwali 24K Gold Coin, Laptop, Emergency"
                  aria-label="Goal name"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-2.5 rounded-btn border border-ink/20 font-medium bg-sand/10 focus:bg-paper focus:outline-hidden focus:ring-1 focus:ring-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-ink/80 block mb-1">
                    {t('goals.target_amount')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 50,000"
                    aria-label="Target amount in rupees"
                    value={newTargetAmount}
                    onChange={(e) => setNewTargetAmount(e.target.value)}
                    className="w-full min-w-0 p-2.5 rounded-btn border border-ink/20 font-medium bg-sand/10 focus:bg-paper focus:outline-hidden focus:ring-1 focus:ring-ink"
                  />
                </div>
                <div>
                  <label className="font-semibold text-ink/80 block mb-1">
                    {t('goals.target_date')}
                  </label>
                  <input
                    type="date"
                    required
                    aria-label="Goal target date"
                    value={newTargetDate}
                    onChange={(e) => setNewTargetDate(e.target.value)}
                    className="w-full min-w-0 p-2.5 rounded-btn border border-ink/20 font-medium bg-sand/10 focus:bg-paper focus:outline-hidden focus:ring-1 focus:ring-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-ink/80 block mb-1">
                    {t('goals.category')}
                  </label>
                  <select
                    aria-label="Goal category"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full p-2.5 rounded-btn border border-ink/20 font-medium bg-sand/10 focus:bg-paper focus:outline-hidden focus:ring-1 focus:ring-ink"
                  >
                    <option value="safety">Safety (Emergency)</option>
                    <option value="asset">Asset (Gold/FD)</option>
                    <option value="education">Education / Tech</option>
                    <option value="lifestyle">Lifestyle / Festival</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-ink/80 block mb-1">
                    {t('goals.priority')}
                  </label>
                  <select
                    aria-label="Goal priority"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full p-2.5 rounded-btn border border-ink/20 font-medium bg-sand/10 focus:bg-paper focus:outline-hidden focus:ring-1 focus:ring-ink"
                  >
                    <option value="high">{t('goals.priority_high')}</option>
                    <option value="medium">{t('goals.priority_medium')}</option>
                    <option value="low">{t('goals.priority_low')}</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-ink/10">
                <button
                  type="button"
                  onClick={() => setIsAddingGoal(false)}
                  className="touch-target px-4 py-2 rounded-btn bg-sand/30 hover:bg-sand/60 text-ink text-sm font-medium"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="touch-target px-4 py-2 rounded-btn bg-ink hover:bg-ink-light text-paper text-sm font-semibold shadow-xs"
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
