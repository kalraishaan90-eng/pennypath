import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { repository } from '../../repository';
import { UserMode, BudgetEnvelope } from '../../engine/budget';
import { DueReminder, UserProfile, PaymentMode, Transaction } from '../../types';
import { computeHomeDashboard, HomeDashboardData } from '../../engine/homeEngine';
import { formatINR } from '../../engine/currency';
import { useApp } from '../../context/AppContext';
import { currentMonthKey, referenceDateForMonth, todayISO, isKeepDemoMode } from '../../utils/clock';
import { GreetingHeader } from './GreetingHeader';
import { HeroSafeToSpendCard } from './HeroSafeToSpendCard';
import { SavingsTrackerCard } from './SavingsTrackerCard';
import { FinancialHealthScoreCard } from './FinancialHealthScoreCard';
import { CategoryCapsCard } from './CategoryCapsCard';
import { Next7DaysDuesStrip } from './Next7DaysDuesStrip';
import { ContextualLessonCard } from './ContextualLessonCard';
import { QuickAddFAB } from './QuickAddFAB';
import { AddExpenseSheet } from './AddExpenseSheet';
import { PlanScreenModal } from './PlanScreenModal';
import { DemoTransactionSimulator } from './DemoTransactionSimulator';
import { RotateCcw, X, CheckCircle2, QrCode, Sparkles } from 'lucide-react';

const UpiPaymentModal = React.lazy(() =>
  import('../payment/UpiPaymentModal').then((m) => ({ default: m.UpiPaymentModal }))
);

export const HomeDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { mode, refreshData } = useApp();
  const isDemo = repository.isDemoMode();
  const demoPersona = repository.getDemoPersona();
  const currentMode: UserMode = mode;

  // Component states
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [envelopes, setEnvelopes] = useState<BudgetEnvelope[]>([]);
  const [reminders, setReminders] = useState<DueReminder[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => currentMonthKey());
  // Default to the OS preference; an explicit in-app toggle wins and persists.
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('pennypath_reduced_motion');
      if (stored === 'on') return true;
      if (stored === 'off') return false;
    } catch {
      // storage blocked - fall through to the OS preference
    }
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
  }, [reducedMotion]);

  const toggleReducedMotion = () => {
    setReducedMotion((previous) => {
      const next = !previous;
      try {
        localStorage.setItem('pennypath_reduced_motion', next ? 'on' : 'off');
      } catch {
        // storage blocked - the choice still applies for this session
      }
      return next;
    });
  };
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Undo Toast state
  const [undoTx, setUndoTx] = useState<{
    id: string;
    envelopeId?: string;
    amount: number;
    title: string;
    type: 'expense' | 'income';
  } | null>(null);

  // Auto-dismiss undo after 6 seconds
  useEffect(() => {
    if (!undoTx) return;
    const timer = setTimeout(() => {
      setUndoTx(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [undoTx]);

  // Modals
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState<boolean>(false);
  const [isPlanOpen, setIsPlanOpen] = useState<boolean>(false);
  const [isUpiPaymentOpen, setIsUpiPaymentOpen] = useState<boolean>(false);

  // Load initial data
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prof, envs, rems] = await Promise.all([
        repository.getProfile(currentMode),
        repository.getEnvelopes(currentMode),
        repository.getReminders(currentMode),
      ]);
      setProfile(prof);
      setEnvelopes(envs);
      setReminders(rems);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load dashboard data';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentMode]);

  // Compute all dashboard metrics strictly in engine with NO MATH in UI
  const dashboardData: HomeDashboardData | null = useMemo(() => {
    if (!profile || envelopes.length === 0) return null;
    // The reference date follows the selected month; for the current month it
    // is simply today, so "days left", dues and overdue status stay coherent.
    const refDate = referenceDateForMonth(selectedMonth);
    return computeHomeDashboard(profile, envelopes, reminders, refDate, selectedMonth);
  }, [profile, envelopes, reminders, selectedMonth]);

  // Handlers
  const handleAddExpense = async (
    envelopeId: string,
    amount: number,
    note?: string,
    paymentMode?: PaymentMode,
    date?: string
  ) => {
    const targetEnv = envelopes.find((e) => e.id === envelopeId);
    const catName = targetEnv ? t(targetEnv.categoryKey) : 'Expense';
    
    // 1. Add transaction to repository (this also automatically updates envelope spent)
    const newTx = await repository.addTransaction({
      date: date || todayISO(),
      categoryKey: targetEnv ? targetEnv.categoryKey : 'budget.cat.food_groceries',
      description: note || catName,
      amount,
      type: 'expense',
      envelopeId,
      paymentMode: paymentMode || 'upi',
    }, currentMode);

    // 2. Refresh envelopes in state
    const updatedEnvelopes = await repository.getEnvelopes(currentMode);
    setEnvelopes(updatedEnvelopes);

    // 3. Set Undo toast
    setUndoTx({
      id: newTx.id,
      envelopeId,
      amount,
      title: catName,
      type: 'expense',
    });
  };

  const handleQuickAddIncome = async (
    amount: number,
    description: string,
    paymentMode?: PaymentMode,
    date?: string
  ) => {
    const newTx = await repository.addTransaction({
      date: date || todayISO(),
      categoryKey: 'budget.cat.income',
      description: description || 'Bonus / Gift',
      amount,
      type: 'income',
      paymentMode: paymentMode || 'upi',
    }, currentMode);

    setUndoTx({
      id: newTx.id,
      amount,
      title: description || 'Income',
      type: 'income',
    });
  };

  const handleUndo = async () => {
    if (!undoTx) return;
    try {
      await repository.deleteTransaction(undoTx.id, currentMode);
      const updatedEnvelopes = await repository.getEnvelopes(currentMode);
      setEnvelopes(updatedEnvelopes);
    } catch {
      // ignore
    } finally {
      setUndoTx(null);
    }
  };

  const handleSimulateChange = async (envelopeId: string, delta: number) => {
    const updated = await repository.updateEnvelopeSpent(currentMode, envelopeId, delta);
    setEnvelopes((prev) =>
      prev.map((e) => (e.id === envelopeId ? updated : e))
    );
  };

  const handleToggleDuePaid = async (reminderId: string) => {
    const res = await repository.markReminderPaid(currentMode, reminderId, { logTransaction: true });
    setReminders((prev) =>
      prev.map((r) => (r.id === reminderId ? res.reminder : r))
    );
    const updatedEnvelopes = await repository.getEnvelopes(currentMode);
    setEnvelopes(updatedEnvelopes);
  };

  const handleResetDemo = async () => {
    if (isDemo && demoPersona) {
      await repository.seedPersona(demoPersona);
      await refreshData();
    } else {
      await repository.resetSeedData(currentMode);
    }
    await loadData();
  };

  return (
    <div className="bg-paper text-ink pb-4 selection:bg-sand selection:text-ink">
      {/* Container with strict 360px minimum width safety and fluid padding */}
      <div className="w-full max-w-6xl mx-auto px-1 sm:px-4 py-2">
        {/* 1. Greeting + Month Selector */}
        <GreetingHeader
          profile={profile}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={toggleReducedMotion}
          onResetDemo={handleResetDemo}
        />

        {/* Instant UPI Scan & Pay Banner */}
        <section className="mt-3 bg-sand/20 border-2 border-sand-dark/40 rounded-card p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ink text-paper flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
              <QrCode className="w-5 h-5 text-sky" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-ink">
                  {t('home.upi_banner_title', 'UPI Payments & Auto-Expense')}
                </h3>
                <span className="text-[10px] font-bold text-accent bg-accent/15 px-2 py-0.2 rounded-full">
                  {t('home.upi_banner_badge', 'Auto-Tracking')}
                </span>
              </div>
              <p className="text-xs text-ink/75 mt-0.5">
                {t('home.upi_banner_desc', 'Scan QR or enter bank details. PennyPath automatically asks what item you bought and calculates your envelope expenses.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsUpiPaymentOpen(true)}
            className="touch-target px-4 py-2 bg-ink hover:bg-ink-light active:bg-ink-dark text-paper font-bold text-xs sm:text-sm rounded-btn shadow-sm flex items-center justify-center gap-2 transition-all shrink-0 self-start sm:self-auto"
          >
            <QrCode className="w-4 h-4 text-sky" />
            <span>{t('home.upi_banner_cta', 'Scan & Pay (UPI)')}</span>
          </button>
        </section>

        {/* First-run empty state: no plan yet */}
        {!loading && (!profile || envelopes.length === 0) && (
          <section className="mt-4 p-4 sm:p-5 rounded-card bg-sand/20 border border-sand-dark/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-fraunces text-lg font-bold text-ink">
                {t('home.empty_title', 'Your money story starts here')}
              </h2>
              <p className="text-xs text-ink/75 mt-1 max-w-md">
                {t('home.empty_desc', 'Set your income, savings target and category caps to see your daily safe-to-spend and health score.')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPlanOpen(true)}
                className="touch-target px-4 py-2 rounded-btn bg-ink text-paper text-xs font-semibold"
              >
                {t('health.empty_cta', 'Set Up Budget Plan')}
              </button>
              {isKeepDemoMode() && !isDemo && (
                <button
                  type="button"
                  onClick={async () => { await repository.seedPersona('arjun'); await refreshData(); await loadData(); }}
                  className="touch-target px-3 py-2 rounded-btn bg-sand/40 border border-ink/15 text-[11px] font-semibold text-ink"
                  title="Load sample data in an isolated demo space"
                >
                  {t('demo.try_button', 'Try demo with sample data')}
                </button>
              )}
            </div>
          </section>
        )}

        {/* Demo verification strip, demo space only */}
        {isDemo && envelopes.length > 0 && (
          <React.Suspense fallback={null}>
            <DemoTransactionSimulator
              envelopes={envelopes}
              onSimulateChange={handleSimulateChange}
            />
          </React.Suspense>
        )}

        {/* Dashboard Cards Grid (Mobile first single-col, Desktop 2-col) */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Col 1 on Desktop */}
          <div className="flex flex-col gap-4 sm:gap-6">
            {/* 2. HERO CARD: Safe to spend today */}
            <HeroSafeToSpendCard
              data={dashboardData?.hero || null}
              loading={loading}
              error={error}
              onRetry={loadData}
            />

            {/* 5. Category Caps: Top 5 Categories */}
            <CategoryCapsCard
              categories={dashboardData?.categoryCaps || null}
              loading={loading}
              error={error}
              onRetry={loadData}
            />
          </div>

          {/* Col 2 on Desktop */}
          <div className="flex flex-col gap-4 sm:gap-6">
            {/* 3. Savings Tracker Card */}
            <SavingsTrackerCard
              data={dashboardData?.savingsTracker || null}
              onNavigateToPlan={() => setIsPlanOpen(true)}
              loading={loading}
              error={error}
              onRetry={loadData}
            />

            {/* 4. Financial Health Score Card */}
            <FinancialHealthScoreCard
              data={dashboardData?.healthScore || null}
              reducedMotion={reducedMotion}
              loading={loading}
              error={error}
              onRetry={loadData}
            />
          </div>

          {/* Contextual Smart Micro-Lesson Card */}
          <div className="lg:col-span-2">
            <ContextualLessonCard />
          </div>

          {/* 6. Next 7 Days Dues Strip: Span full width on desktop */}
          <div className="lg:col-span-2">
            <Next7DaysDuesStrip
              dues={dashboardData?.upcomingDues || null}
              onTogglePaid={handleToggleDuePaid}
              loading={loading}
              error={error}
              onRetry={loadData}
            />
          </div>
        </div>
      </div>

      {/* 7. Quick-Add Floating Action Button (Desktop only; mobile uses bottom nav + CTA) */}
      <QuickAddFAB onClick={() => setIsAddExpenseOpen(true)} />

      {/* Add Expense Bottom Sheet / Modal */}
      {isAddExpenseOpen && (
        <React.Suspense fallback={null}>
          <AddExpenseSheet
            isOpen={isAddExpenseOpen}
            onClose={() => setIsAddExpenseOpen(false)}
            envelopes={envelopes}
            onAddExpense={handleAddExpense}
            onAddIncome={handleQuickAddIncome}
          />
        </React.Suspense>
      )}

      {/* UPI Payment Modal */}
      {isUpiPaymentOpen && (
        <React.Suspense fallback={null}>
          <UpiPaymentModal
            isOpen={isUpiPaymentOpen}
            onClose={() => {
              setIsUpiPaymentOpen(false);
              loadData();
            }}
            onPaymentSuccess={() => {
              loadData();
            }}
          />
        </React.Suspense>
      )}

      {/* Undo Toast Notification */}
      {undoTx && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between gap-3 px-4 py-3 bg-ink text-paper rounded-card shadow-modal border border-ink/40 max-w-sm sm:max-w-md w-[92vw] animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-sky shrink-0" />
            <div className="text-xs sm:text-sm font-semibold truncate">
              {undoTx.type === 'expense'
                ? t('tx.expense_added_toast', {
                    amount: formatINR(undoTx.amount),
                    category: undoTx.title,
                    defaultValue: `Added ₹${undoTx.amount} to ${undoTx.title}`,
                  })
                : t('tx.income_added_toast', {
                    amount: formatINR(undoTx.amount),
                    description: undoTx.title,
                    defaultValue: `Added income ₹${undoTx.amount} (${undoTx.title})`,
                  })}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleUndo}
              className="touch-target px-2.5 py-1 text-xs font-bold bg-accent hover:bg-accent-dark text-paper rounded-btn shadow-xs flex items-center gap-1 transition-all"
              aria-label={t('common.undo', { defaultValue: 'Undo' })}
            >
              <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{t('common.undo', { defaultValue: 'Undo' })}</span>
            </button>
            <button
              onClick={() => setUndoTx(null)}
              className="touch-target p-1 text-paper/85 hover:text-paper rounded-full transition-colors"
              aria-label={t('common.close', { defaultValue: 'Close' })}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* One-Tap Plan Screen Destination */}
      {isPlanOpen && (
        <React.Suspense fallback={null}>
          <PlanScreenModal
            isOpen={isPlanOpen}
            onClose={() => setIsPlanOpen(false)}
            envelopes={envelopes}
            monthlyIncome={profile?.monthlyIncome || 0}
          />
        </React.Suspense>
      )}
    </div>
  );
};
