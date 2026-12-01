import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import confetti from 'canvas-confetti';
import {
  GraduationCap,
  Home,
  Briefcase,
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  Sparkles,
  Coins,
  Shield,
  HelpCircle,
  Tag,
  SkipForward,
} from 'lucide-react';
import { UserMode, PERSONA_CONFIGS, BudgetEnvelope } from '../engine/budget';
import { formatINR, parseINR } from '../engine/currency';
import {
  validateMoneyInput,
  validateName,
  paiseToRupees,
  MAX_NAME_LENGTH,
  MAX_MONEY_RUPEES,
} from '../engine/finance';
import { repository } from '../repository';
import { useAuth } from '../auth/AuthContext';
import { useApp } from '../context/AppContext';
import { BudgetPlan, UserProfile } from '../types';
import { Button } from '../ui/Button';
import { usePWA } from '../context/PWAContext';
import { currentMonthKey, isKeepDemoMode } from '../utils/clock';

interface OnboardingWizardProps {
  onComplete: () => void;
  onCancel?: () => void;
}

interface EditableCategory {
  id: string;
  name: string;
  categoryKey: string;
  allocated: number;
  type: 'need' | 'want' | 'goal' | 'buffer';
  icon: string;
}

const DEFAULT_CATEGORIES: Record<UserMode, EditableCategory[]> = {
  student: [
    { id: 'cat-st-1', name: 'Tuition & Books', categoryKey: 'budget.cat.tuition_books', allocated: 3000, type: 'need', icon: 'GraduationCap' },
    { id: 'cat-st-2', name: 'Food & Mess', categoryKey: 'budget.cat.food_mess', allocated: 3000, type: 'need', icon: 'Utensils' },
    { id: 'cat-st-3', name: 'Transport & Commute', categoryKey: 'budget.cat.transport', allocated: 1500, type: 'need', icon: 'Bus' },
    { id: 'cat-st-4', name: 'Canteen & Hangouts', categoryKey: 'budget.cat.canteen_fun', allocated: 1500, type: 'want', icon: 'Coffee' },
    { id: 'cat-st-5', name: 'Study & Gadgets Goal', categoryKey: 'budget.cat.laptop_goal', allocated: 2000, type: 'goal', icon: 'Target' },
  ],
  household: [
    { id: 'cat-hh-1', name: 'Groceries & Ration', categoryKey: 'budget.cat.groceries_ration', allocated: 15000, type: 'need', icon: 'ShoppingBag' },
    { id: 'cat-hh-2', name: 'Utilities & Bills', categoryKey: 'budget.cat.utilities_bills', allocated: 6000, type: 'need', icon: 'Zap' },
    { id: 'cat-hh-3', name: 'Children & Education', categoryKey: 'budget.cat.kids_education', allocated: 8000, type: 'need', icon: 'BookOpen' },
    { id: 'cat-hh-4', name: 'Family Dining & Outing', categoryKey: 'budget.cat.family_dining', allocated: 4000, type: 'want', icon: 'UtensilsCrossed' },
    { id: 'cat-hh-5', name: 'Household Buffer', categoryKey: 'budget.cat.household_buffer', allocated: 4000, type: 'buffer', icon: 'Shield' },
    { id: 'cat-hh-6', name: 'Savings & Gold Fund', categoryKey: 'budget.cat.diwali_gold_fund', allocated: 5000, type: 'goal', icon: 'Sparkles' },
  ],
  earner: [
    { id: 'cat-er-1', name: 'Rent / PG Housing', categoryKey: 'budget.cat.pg_rent', allocated: 12000, type: 'need', icon: 'Home' },
    { id: 'cat-er-2', name: 'Food & Groceries', categoryKey: 'budget.cat.food_groceries', allocated: 7000, type: 'need', icon: 'Utensils' },
    { id: 'cat-er-3', name: 'Commute & Fuel', categoryKey: 'budget.cat.commute', allocated: 3000, type: 'need', icon: 'Navigation' },
    { id: 'cat-er-4', name: 'Weekend Hangouts', categoryKey: 'budget.cat.weekend_hangouts', allocated: 4000, type: 'want', icon: 'PartyPopper' },
    { id: 'cat-er-5', name: 'Shopping & Gadgets', categoryKey: 'budget.cat.gadgets_shopping', allocated: 3000, type: 'want', icon: 'Smartphone' },
    { id: 'cat-er-6', name: 'Emergency SIP', categoryKey: 'budget.cat.emergency_sip', allocated: 5000, type: 'goal', icon: 'Coins' },
  ],
};

const SUGGESTED_NUMBERS: Record<UserMode, { income: string; savings: string; variable: string }> = {
  student: { income: '12000', savings: '2500', variable: '9500' },
  household: { income: '50000', savings: '10000', variable: '40000' },
  earner: { income: '35000', savings: '7000', variable: '28000' },
};

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onComplete,
  onCancel,
}) => {
  const { t, i18n } = useTranslation();
  const { completeOnboarding, startDemo } = useAuth();
  const { setMode: setAppMode } = useApp();
  const { triggerFirstActionSuccess } = usePWA();

  // Wizard Step: 1 = Name & Mode, 2 = Income & Savings, 3 = Categories, 4 = Review
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Name (Optional) & Mode
  const [name, setName] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<UserMode>('earner');

  // Step 2: Monthly Income, Savings Target & Variable Budget.
  // Starts empty — suggestions appear as placeholders so a skipped setup never
  // silently creates fake finances for a brand-new user.
  const [incomeStr, setIncomeStr] = useState<string>('');
  const [savingsStr, setSavingsStr] = useState<string>('');
  const [variableBudgetStr, setVariableBudgetStr] = useState<string>('');
  const [isManualVariable, setIsManualVariable] = useState<boolean>(false);

  // Step 3: Editable Categories
  const [categories, setCategories] = useState<EditableCategory[]>(() => [
    ...DEFAULT_CATEGORIES['earner'],
  ]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatCap, setNewCatCap] = useState('');
  const [newCatType, setNewCatType] = useState<'need' | 'want' | 'goal' | 'buffer'>('need');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  // When mode changes, refresh the editable default categories. Numbers stay
  // empty; the mode's suggestion is shown only as a placeholder.
  const handleModeChange = (mode: UserMode) => {
    setSelectedMode(mode);
    setCategories([...DEFAULT_CATEGORIES[mode]]);
  };

  const suggestions = SUGGESTED_NUMBERS[selectedMode];

  const income = parseINR(incomeStr);
  const savings = parseINR(savingsStr);
  const variableBudget = isManualVariable
    ? parseINR(variableBudgetStr)
    : Math.max(0, income - savings);

  const totalAllocated = useMemo(() => {
    return categories.reduce((sum, c) => sum + (c.allocated || 0), 0);
  }, [categories]);

  // Handlers for Categories
  const handleUpdateCategoryCap = (id: string, cap: number) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, allocated: Math.max(0, cap) } : c))
    );
  };

  const handleDeleteCategory = (id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddCategory = () => {
    const nameCheck = validateName(newCatName, true);
    if (!nameCheck.isValid) {
      setSetupError(nameCheck.error || 'Category name is required');
      return;
    }
    const capCheck = validateMoneyInput(newCatCap, { fieldName: 'Monthly cap', allowZero: true });
    if (!capCheck.isValid) {
      setSetupError(capCheck.error || 'Enter a valid monthly cap');
      return;
    }
    setSetupError(null);
    const newCat: EditableCategory = {
      id: `cat-${Date.now()}`,
      name: nameCheck.value!,
      categoryKey: `budget.cat.custom_${Date.now()}`,
      allocated: capCheck.value! > 0 ? capCheck.value! / 100 : 1000,
      type: newCatType,
      icon: 'Tag',
    };
    setCategories((prev) => [...prev, newCat]);
    setNewCatName('');
    setNewCatCap('');
    setIsAddingCategory(false);
  };

  // Skip Setup: a genuinely empty account (no income, no plan, no envelopes).
  // The user can add everything later from Plan.
  const handleSkipSetup = async () => {
    setAppMode(selectedMode);
    const cleanProfile: UserProfile = {
      id: `usr-${Date.now()}`,
      name: name.trim() || '',
      mode: selectedMode,
      monthlyIncome: 0,
      language: (i18n.language.startsWith('hi') ? 'hi' : 'en') as 'en' | 'hi',
      onboarded: true,
    };

    await completeOnboarding(cleanProfile);
    triggerFirstActionSuccess?.();
    onComplete();
  };

  // Clearly separate opt-in demo with sample data (uses pp_demo_* storage only)
  const handleTryDemo = async () => {
    await startDemo('arjun');
    onComplete();
  };

  // Save & Complete Onboarding
  const handleFinishSetup = async () => {
    const incomeCheck = validateMoneyInput(incomeStr, { fieldName: 'Monthly income', allowZero: true });
    if (!incomeCheck.isValid) {
      setSetupError(incomeCheck.error || 'Enter a valid monthly income');
      setStep(2);
      return;
    }
    const savingsCheck = validateMoneyInput(savingsStr, { fieldName: 'Savings target', allowZero: true });
    if (!savingsCheck.isValid) {
      setSetupError(savingsCheck.error || 'Enter a valid savings target');
      setStep(2);
      return;
    }
    let safeVariable = Math.max(0, paiseToRupees(incomeCheck.value!) - paiseToRupees(savingsCheck.value!));
    if (isManualVariable) {
      const variableCheck = validateMoneyInput(variableBudgetStr, { fieldName: 'Variable budget', allowZero: true });
      if (!variableCheck.isValid) {
        setSetupError(variableCheck.error || 'Enter a valid variable budget');
        setStep(2);
        return;
      }
      safeVariable = paiseToRupees(variableCheck.value!);
    }
    const badCap = categories.find(
      (c) => !validateMoneyInput(c.allocated, { fieldName: `Cap for ${c.name}`, allowZero: true }).isValid
    );
    if (badCap) {
      setSetupError(`Enter a valid monthly cap for ${badCap.name}`);
      setStep(3);
      return;
    }

    setSetupError(null);
    setAppMode(selectedMode);

    const userProfile: UserProfile = {
      id: `usr-${Date.now()}`,
      name: name.trim() || '',
      mode: selectedMode,
      monthlyIncome: paiseToRupees(incomeCheck.value!),
      language: (i18n.language.startsWith('hi') ? 'hi' : 'en') as 'en' | 'hi',
      onboarded: true,
    };

    await completeOnboarding(userProfile);

    // Save customized envelopes with zero spent
    const configuredEnvelopes: BudgetEnvelope[] = categories.map((c, idx) => ({
      id: `env-${selectedMode}-${idx + 1}`,
      categoryKey: c.categoryKey,
      allocated: c.allocated,
      spent: 0,
      icon: c.icon,
      type: c.type,
    }));
    await repository.saveEnvelopes(selectedMode, configuredEnvelopes);

    // Save active budget plan
    const budgetPlan: BudgetPlan = {
      id: `bp-${Date.now()}`,
      month: currentMonthKey(),
      income: paiseToRupees(incomeCheck.value!),
      fixedTotal: 0,
      savingsTarget: paiseToRupees(savingsCheck.value!),
      discretionaryTotal: safeVariable,
      dailyDiscretionary: Math.floor(safeVariable / 30),
      shortfall: 0,
      hasShortfall: false,
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    await repository.saveBudgetPlan(budgetPlan);

    try {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#0F414A', '#7F0303', '#D8BA98', '#96C0CE'],
      });
    } catch {
      // ignore
    }

    triggerFirstActionSuccess?.();
    onComplete();
  };

  return (
    <div className="max-w-2xl mx-auto w-full bg-paper border border-ink/15 rounded-card shadow-lg p-5 sm:p-8 animate-in fade-in duration-200">
      {/* Top Header: Progress Indicator & Skip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-ink/10 mb-6">
        <div className="min-w-0">
          <span className="text-xs font-bold tracking-wider uppercase text-accent">
            Step {step} of 4
          </span>
          <h2 className="font-fraunces text-xl sm:text-2xl font-bold text-ink break-words">
            {step === 1 && 'Welcome to PennyPath'}
            {step === 2 && 'Income & Savings Target'}
            {step === 3 && 'Customize Your Budget Envelopes'}
            {step === 4 && 'Ready to Take Control'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isKeepDemoMode() && (
            <button
              type="button"
              onClick={handleTryDemo}
              className="touch-target text-xs font-semibold text-ink bg-sand/40 hover:bg-sand/70 px-3 py-1.5 rounded-full transition-colors border border-ink/15 flex items-center gap-1"
              title="Explore with sample data in an isolated demo space"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span>Try demo with sample data</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSkipSetup}
            className="touch-target text-xs font-semibold text-ink/60 hover:text-ink flex items-center gap-1 px-3 py-1.5 rounded-full hover:bg-sand/30 transition-colors border border-transparent hover:border-ink/20"
            title="Skip setup and start empty"
          >
            <span>Skip setup</span>
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {setupError && (
        <p role="alert" className="mb-4 text-xs font-semibold text-accent bg-accent/10 border border-accent/30 rounded-btn p-2.5">
          {setupError}
        </p>
      )}

      {/* STEP 1: Name (Optional) & Mode */}
      {step === 1 && (
        <div className="space-y-6">
          <div>
            <label htmlFor="user-name-input" className="block text-xs font-bold uppercase tracking-wider text-ink/75 mb-1.5">
              What should we call you? <span className="text-ink/40 font-normal">(Optional)</span>
            </label>
            <input
              id="user-name-input"
              type="text"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahul, Priya, or leave empty"
              className="w-full px-4 py-2.5 rounded-btn border border-ink/20 bg-paper focus:outline-none focus:ring-2 focus:ring-ink text-sm font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink/75 mb-2">
              Select Your Living Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => handleModeChange('student')}
                className={`p-4 rounded-card border-2 text-left transition-all flex flex-col justify-between ${
                  selectedMode === 'student'
                    ? 'border-accent bg-accent/10 shadow-xs ring-1 ring-accent/30'
                    : 'border-ink/15 hover:border-ink/40 bg-paper'
                }`}
              >
                <div>
                  <GraduationCap className={`w-6 h-6 mb-2 ${selectedMode === 'student' ? 'text-accent' : 'text-ink/70'}`} />
                  <div className="font-bold text-sm text-ink">Student</div>
                  <p className="text-[11px] text-ink/65 mt-1">Pocket money, mess fees, campus hangouts</p>
                </div>
                {selectedMode === 'student' && <Check className="w-4 h-4 text-accent mt-3 self-end" />}
              </button>

              <button
                type="button"
                onClick={() => handleModeChange('household')}
                className={`p-4 rounded-card border-2 text-left transition-all flex flex-col justify-between ${
                  selectedMode === 'household'
                    ? 'border-accent bg-accent/10 shadow-xs ring-1 ring-accent/30'
                    : 'border-ink/15 hover:border-ink/40 bg-paper'
                }`}
              >
                <div>
                  <Home className={`w-6 h-6 mb-2 ${selectedMode === 'household' ? 'text-accent' : 'text-ink/70'}`} />
                  <div className="font-bold text-sm text-ink">Homemaker</div>
                  <p className="text-[11px] text-ink/65 mt-1">Kirana, bills, school fees, family security</p>
                </div>
                {selectedMode === 'household' && <Check className="w-4 h-4 text-accent mt-3 self-end" />}
              </button>

              <button
                type="button"
                onClick={() => handleModeChange('earner')}
                className={`p-4 rounded-card border-2 text-left transition-all flex flex-col justify-between ${
                  selectedMode === 'earner'
                    ? 'border-accent bg-accent/10 shadow-xs ring-1 ring-accent/30'
                    : 'border-ink/15 hover:border-ink/40 bg-paper'
                }`}
              >
                <div>
                  <Briefcase className={`w-6 h-6 mb-2 ${selectedMode === 'earner' ? 'text-accent' : 'text-ink/70'}`} />
                  <div className="font-bold text-sm text-ink">First-Job Earner</div>
                  <p className="text-[11px] text-ink/65 mt-1">Salary, PG rent, EMI, savings discipline</p>
                </div>
                {selectedMode === 'earner' && <Check className="w-4 h-4 text-accent mt-3 self-end" />}
              </button>
            </div>
          </div>

          <p className="text-xs text-ink/60 italic">
            You can edit your name, mode, and preferences anytime in Settings.
          </p>

          <div className="flex justify-end pt-4 border-t border-ink/10">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setStep(2)}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Continue to Income
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: Income, Savings Target & Variable Budget */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="income-input" className="block text-xs font-bold uppercase tracking-wider text-ink/75 mb-1.5">
                Monthly Income (₹)
              </label>
              <input
                id="income-input"
                type="number"
                min={0}
                max={MAX_MONEY_RUPEES}
                step="0.01"
                inputMode="decimal"
                value={incomeStr}
                placeholder={`e.g. ${suggestions.income}`}
                onChange={(e) => {
                  setIncomeStr(e.target.value);
                  if (!isManualVariable) {
                    const inc = parseINR(e.target.value);
                    const sav = parseINR(savingsStr);
                    setVariableBudgetStr(String(Math.max(0, inc - sav)));
                  }
                }}
                className="w-full px-4 py-2.5 rounded-btn border border-ink/20 bg-paper font-fraunces text-lg font-bold text-ink focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>

            <div>
              <label htmlFor="savings-target-input" className="block text-xs font-bold uppercase tracking-wider text-ink/75 mb-1.5">
                Monthly Savings Target (₹)
              </label>
              <input
                id="savings-target-input"
                type="number"
                min={0}
                max={MAX_MONEY_RUPEES}
                step="0.01"
                inputMode="decimal"
                value={savingsStr}
                placeholder={`e.g. ${suggestions.savings}`}
                onChange={(e) => {
                  setSavingsStr(e.target.value);
                  if (!isManualVariable) {
                    const inc = parseINR(incomeStr);
                    const sav = parseINR(e.target.value);
                    setVariableBudgetStr(String(Math.max(0, inc - sav)));
                  }
                }}
                className="w-full px-4 py-2.5 rounded-btn border border-ink/20 bg-paper font-fraunces text-lg font-bold text-ink focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="variable-budget-input" className="block text-xs font-bold uppercase tracking-wider text-ink/75">
                Calculated Variable Budget (₹)
              </label>
              <button
                type="button"
                onClick={() => setIsManualVariable(!isManualVariable)}
                className="text-[11px] font-semibold text-accent hover:underline"
              >
                {isManualVariable ? 'Auto-calculate from Income - Savings' : 'Adjust Manually'}
              </button>
            </div>
            <input
              id="variable-budget-input"
              type="number"
              min={0}
              max={MAX_MONEY_RUPEES}
              step="0.01"
              inputMode="decimal"
              value={variableBudgetStr}
              placeholder={`e.g. ${suggestions.variable}`}
              readOnly={!isManualVariable}
              onChange={(e) => {
                setVariableBudgetStr(e.target.value);
                setIsManualVariable(true);
              }}
              className={`w-full px-4 py-2.5 rounded-btn border font-fraunces text-lg font-bold text-ink focus:outline-none focus:ring-2 focus:ring-ink ${
                isManualVariable ? 'bg-paper border-accent/40' : 'bg-sand/15 border-ink/20 cursor-default'
              }`}
            />
            <p className="text-[11px] text-ink/65 mt-1">
              Variable Budget = Income ({formatINR(income)}) - Savings Target ({formatINR(savings)}) = {formatINR(variableBudget)}.
            </p>
          </div>

          <div className="p-4 rounded-card bg-sand/20 border border-sand-dark/30 text-xs text-ink/80 flex items-center justify-between">
            <span>Daily Safe-To-Spend starting benchmark:</span>
            <span className="font-fraunces text-base font-bold text-ink font-mono">
              ~{formatINR(Math.floor(variableBudget / 30))} / day
            </span>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-ink/10">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setStep(1)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setStep(3)}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Review Envelopes
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: Categories (Editable Defaults) */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-ink/75">
                Every rupee is given a purpose. Adjust caps to match your monthly routine:
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sand/40 border border-ink/20">
              Total: {formatINR(totalAllocated)} / {formatINR(variableBudget)}
            </span>
          </div>

          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 p-3 rounded-btn border border-ink/15 bg-paper hover:border-ink/30 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 rounded-full bg-sand/30 flex items-center justify-center shrink-0">
                    <Tag className="w-3.5 h-3.5 text-ink" />
                  </div>
                  <div className="truncate">
                    <span className="font-semibold text-xs text-ink block truncate">{cat.name}</span>
                    <span className="text-[10px] text-ink/60 uppercase">{cat.type}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-ink/60 font-mono">₹</span>
                  <input
                    type="number"
                    aria-label={`${cat.name} monthly cap in rupees`}
                    min={0}
                    max={MAX_MONEY_RUPEES}
                    value={cat.allocated}
                    onChange={(e) =>
                      handleUpdateCategoryCap(cat.id, Math.min(MAX_MONEY_RUPEES, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-24 min-h-[44px] px-2 py-1 text-xs font-bold font-fraunces text-ink border border-ink/20 rounded-btn text-right bg-paper focus:outline-none focus:ring-1 focus:ring-ink"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="touch-target p-1.5 text-ink/60 hover:text-accent transition-colors"
                    title="Remove envelope"
                    aria-label={`Remove ${cat.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add custom category toggle */}
          {isAddingCategory ? (
            <div className="p-3.5 rounded-card border-2 border-dashed border-ink/30 bg-sand/10 space-y-3">
              <div className="text-xs font-bold text-ink">Add Custom Envelope</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  aria-label="Custom envelope category name"
                  placeholder="Category Name"
                  value={newCatName}
                  maxLength={MAX_NAME_LENGTH}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="min-h-[44px] px-3 py-1.5 text-xs rounded-btn border border-ink/20 bg-paper"
                />
                <input
                  type="number"
                  aria-label="Custom envelope monthly cap in rupees"
                  min={0}
                  max={MAX_MONEY_RUPEES}
                  step="0.01"
                  placeholder="Monthly Cap (₹)"
                  value={newCatCap}
                  onChange={(e) => setNewCatCap(e.target.value)}
                  className="min-h-[44px] px-3 py-1.5 text-xs rounded-btn border border-ink/20 bg-paper"
                />
                <select
                  aria-label="Custom envelope type"
                  value={newCatType}
                  onChange={(e) => setNewCatType(e.target.value as any)}
                  className="min-h-[44px] px-3 py-1.5 text-xs rounded-btn border border-ink/20 bg-paper"
                >
                  <option value="need">Need (Essential)</option>
                  <option value="want">Want (Lifestyle)</option>
                  <option value="goal">Goal (Savings/SIP)</option>
                  <option value="buffer">Buffer (Safety)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setIsAddingCategory(false)}>
                  Cancel
                </Button>
                <Button size="sm" variant="primary" onClick={handleAddCategory}>
                  Add Envelope
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddingCategory(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              className="w-full"
            >
              Add Another Envelope
            </Button>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-ink/10">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setStep(2)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setStep(4)}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Review Plan
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: Summary & Confirm */}
      {step === 4 && (
        <div className="space-y-6">
          <div className="p-4 rounded-card bg-sand/20 border border-sand-dark/40 space-y-3">
            <div className="flex items-center justify-between border-b border-ink/10 pb-2">
              <span className="text-xs text-ink/75 font-medium">Profile</span>
              <span className="text-xs font-bold text-ink">
                {name.trim() || 'Friend'} ({PERSONA_CONFIGS[selectedMode].name})
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-ink/10 pb-2">
              <span className="text-xs text-ink/75 font-medium">Monthly Income</span>
              <span className="text-xs font-bold text-ink font-mono">{formatINR(income)}</span>
            </div>
            <div className="flex items-center justify-between border-b border-ink/10 pb-2">
              <span className="text-xs text-ink/75 font-medium">Savings Target</span>
              <span className="text-xs font-bold text-accent font-mono">{formatINR(savings)}</span>
            </div>
            <div className="flex items-center justify-between border-b border-ink/10 pb-2">
              <span className="text-xs text-ink/75 font-medium">Variable Spending Budget</span>
              <span className="text-xs font-bold text-ink font-mono">{formatINR(variableBudget)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink/75 font-medium">Active Envelopes</span>
              <span className="text-xs font-bold text-ink">{categories.length} categories</span>
            </div>
          </div>

          <div className="p-3.5 rounded-btn bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <Shield className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Everything you configured can be edited or changed anytime in Plan or Settings.</span>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-ink/10">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setStep(3)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={handleFinishSetup}
              rightIcon={<Check className="w-4 h-4" />}
            >
              Launch My Budget
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
