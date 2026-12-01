import { IPennyPathRepository } from './repository';
import { UserMode, BudgetEnvelope, PERSONA_CONFIGS, buildPlan } from '../engine/budget';
import type {
  FinancialGoal,
  DueReminder,
  MicroLesson,
  UserProfile,
  MarketRateSnapshot,
  Obligation,
  Transaction,
  BudgetPlan,
  PlanLine,
  DemoPersona,
  RiskProfile,
  RiskBand,
} from '../types';
import { fetchMarketData } from '../services/marketApi';
import {
  INITIAL_ENVELOPES,
  INITIAL_GOALS,
  INITIAL_REMINDERS,
  INITIAL_LESSONS,
  DEMO_PERSONAS,
  generate60DaysTransactions,
} from './seedData';
import {
  generateRemindersFromObligations,
  detectEnvelopeCategoryKey,
  snoozeDueDate,
} from '../engine/remindersEngine';
import { storage } from '../storage';
import { currentMonthKey, monthKeyOf, todayISO, toISODate } from '../utils/clock';
import { normalizeMoneyAmount } from '../engine/finance';

const REAL_STORAGE_PREFIX = 'pennypath_';
const DEMO_STORAGE_PREFIX = 'pp_demo_';
const STORAGE_PREFIX = REAL_STORAGE_PREFIX;

/**
 * Demo reminder templates are authored around Oct 2026. Shift them by whole
 * months so the demo always lands relative to today, preserving IDs and the
 * original day-of-month spread.
 */
function shiftDemoReminderDates(reminders: DueReminder[], refDate: Date): DueReminder[] {
  const monthDelta = (refDate.getFullYear() - 2026) * 12 + (refDate.getMonth() - 9);
  if (monthDelta === 0) return reminders;
  return reminders.map((reminder) => {
    const [year, month, day] = reminder.dueDate.split('-').map(Number);
    const shifted = new Date(year, month - 1 + monthDelta, day);
    return { ...reminder, dueDate: toISODate(shifted) };
  });
}

export class LocalSeededRepository implements IPennyPathRepository {
  public storage = storage;
  private inMemoryFallback: Map<string, string> = new Map();

  constructor() {
    // Trigger migration of legacy keys and schema check in background
    storage.whenReady().catch(() => {});
  }

  private getItemRaw(key: string): string | null {
    // 1. Check storage sync cache
    const cached = storage.getSync<any>(key);
    if (cached !== undefined && cached !== null) {
      return typeof cached === 'string' ? cached : JSON.stringify(cached);
    }
    // 2. Check local fallback
    return this.inMemoryFallback.get(key) || null;
  }

  private setItemRaw(key: string, value: string): void {
    this.inMemoryFallback.set(key, value);
    try {
      const parsed = JSON.parse(value);
      storage.setSync(key, parsed);
    } catch {
      storage.setSync(key, value);
    }
  }

  private removeItemRaw(key: string): void {
    this.inMemoryFallback.delete(key);
    storage.remove(key).catch(() => {});
  }

  isDemoMode(): boolean {
    return this.getItemRaw('pp_demo_active') === 'true' || this.getItemRaw(`${REAL_STORAGE_PREFIX}demo_mode`) === 'true';
  }

  getStoragePrefix(): string {
    return this.isDemoMode() ? DEMO_STORAGE_PREFIX : REAL_STORAGE_PREFIX;
  }

  private getItem(key: string): string | null {
    return this.getItemRaw(key);
  }

  private setItem(key: string, value: string): void {
    this.setItemRaw(key, value);
  }

  private removeItem(key: string): void {
    this.removeItemRaw(key);
  }

  private getStorageKey(key: string, mode?: UserMode): string {
    const prefix = this.getStoragePrefix();
    return mode ? `${prefix}${mode}_${key}` : `${prefix}${key}`;
  }

  /**
   * The one persistence rule for money: validate the value and quantize it
   * through integer paise, so nothing invalid or float-drifting is ever stored.
   */
  private money(
    value: number,
    fieldName: string,
    options: { allowZero?: boolean; allowNegative?: boolean } = {}
  ): number {
    return normalizeMoneyAmount(value, { fieldName, ...options });
  }

  /**
   * In demo space the persona owns the data; ignore the app's real-life mode
   * so a student viewing Arjun's demo never sees Meena/Aarav defaults.
   */
  private resolveMode(mode: UserMode): UserMode {
    if (this.isDemoMode()) {
      const persona = this.getDemoPersona();
      if (persona) return DEMO_PERSONAS[persona].mode;
    }
    return mode;
  }

  getDemoPersona(): 'arjun' | 'meena' | 'aarav' | null {
    const raw = this.getItemRaw('pp_demo_persona') || this.getItemRaw(`${REAL_STORAGE_PREFIX}demo_persona`);
    if (raw === 'arjun' || raw === 'meena' || raw === 'aarav') {
      return raw;
    }
    return null;
  }

  getDemoPersonas(): DemoPersona[] {
    return Object.values(DEMO_PERSONAS);
  }

  async getProfile(mode?: UserMode): Promise<UserProfile | null> {
    const activeProfileRaw = this.getItem(this.getStorageKey('active_profile'));
    if (activeProfileRaw) {
      try {
        return JSON.parse(activeProfileRaw);
      } catch {
        // continue
      }
    }

    if (mode) {
      const modeProfileRaw = this.getItem(this.getStorageKey('profile', mode));
      if (modeProfileRaw) {
        try {
          return JSON.parse(modeProfileRaw);
        } catch {
          // continue
        }
      }
    }

    // In demo mode only, fallback to demo persona if available
    if (this.isDemoMode()) {
      const targetMode = mode || 'earner';
      const defaultProfile: UserProfile = {
        id: `usr-demo-${targetMode}`,
        mode: targetMode,
        name: targetMode === 'earner' ? 'Arjun Sharma' : PERSONA_CONFIGS[targetMode].name,
        monthlyIncome: PERSONA_CONFIGS[targetMode].monthlyIncome,
        language: 'en',
      };
      this.setItem(this.getStorageKey('profile', targetMode), JSON.stringify(defaultProfile));
      return defaultProfile;
    }

    // Brand-new empty user: Return null so onboarding / clean state can take place
    return null;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    const safeProfile: UserProfile = {
      ...profile,
      monthlyIncome: this.money(profile.monthlyIncome, 'Monthly income'),
    };
    this.setItem(this.getStorageKey('active_profile'), JSON.stringify(safeProfile));
    this.setItem(this.getStorageKey('profile', safeProfile.mode), JSON.stringify(safeProfile));
  }

  async updateIncome(mode: UserMode, income: number): Promise<void> {
    income = this.money(income, 'Monthly income');
    const profile = (await this.getProfile(mode)) || {
      id: `usr-${Date.now()}`,
      mode,
      name: '',
      monthlyIncome: income,
      language: 'en',
    };
    profile.monthlyIncome = income;
    await this.saveProfile(profile);
  }

  async updateLanguage(mode: UserMode, language: 'en' | 'hi'): Promise<void> {
    const profile = await this.getProfile(mode);
    if (profile) {
      profile.language = language;
      await this.saveProfile(profile);
    }
  }

  async getEnvelopes(mode: UserMode): Promise<BudgetEnvelope[]> {
    mode = this.resolveMode(mode);
    const key = this.getStorageKey('envelopes', mode);
    const cached = this.getItem(key);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // fallback
      }
    }

    if (this.isDemoMode()) {
      const initial = INITIAL_ENVELOPES[mode] || [];
      this.setItem(key, JSON.stringify(initial));
      return initial;
    }

    return [];
  }

  async saveEnvelopes(mode: UserMode, envelopes: BudgetEnvelope[]): Promise<void> {
    mode = this.resolveMode(mode);
    const safeEnvelopes = envelopes.map((env) => ({
      ...env,
      allocated: this.money(env.allocated, 'Envelope limit'),
      spent: this.money(env.spent, 'Envelope spending'),
    }));
    this.setItem(this.getStorageKey('envelopes', mode), JSON.stringify(safeEnvelopes));
  }

  async updateEnvelopeSpent(mode: UserMode, envelopeId: string, deltaSpent: number): Promise<BudgetEnvelope> {
    deltaSpent = this.money(deltaSpent, 'Spending change', { allowNegative: true });
    const envelopes = await this.getEnvelopes(mode);
    const target = envelopes.find(e => e.id === envelopeId);
    if (!target) {
      throw new Error(`Envelope ${envelopeId} not found`);
    }
    target.spent = Math.max(0, target.spent + deltaSpent);
    await this.saveEnvelopes(mode, envelopes);
    return target;
  }

  async updateEnvelopeAllocation(mode: UserMode, envelopeId: string, newAllocated: number): Promise<BudgetEnvelope> {
    newAllocated = this.money(newAllocated, 'Envelope limit');
    const envelopes = await this.getEnvelopes(mode);
    const target = envelopes.find(e => e.id === envelopeId);
    if (!target) {
      throw new Error(`Envelope ${envelopeId} not found`);
    }
    target.allocated = Math.max(0, newAllocated);
    await this.saveEnvelopes(mode, envelopes);
    return target;
  }

  async addEnvelope(mode: UserMode, envelope: Omit<BudgetEnvelope, 'id'>): Promise<BudgetEnvelope> {
    const envelopes = await this.getEnvelopes(mode);
    const newEnv: BudgetEnvelope = {
      ...envelope,
      allocated: this.money(envelope.allocated, 'Envelope limit'),
      spent: this.money(envelope.spent, 'Envelope spending'),
      id: `env-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    envelopes.push(newEnv);
    await this.saveEnvelopes(mode, envelopes);
    return newEnv;
  }

  async getGoals(mode: UserMode): Promise<FinancialGoal[]> {
    mode = this.resolveMode(mode);
    const key = this.getStorageKey('goals', mode);
    const cached = this.getItem(key);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // fallback
      }
    }

    if (this.isDemoMode()) {
      const initial = INITIAL_GOALS[mode] || [];
      this.setItem(key, JSON.stringify(initial));
      return initial;
    }

    return [];
  }

  async addGoal(mode: UserMode, goal: Omit<FinancialGoal, 'id'>): Promise<FinancialGoal> {
    const goals = await this.getGoals(mode);
    const newGoal: FinancialGoal = {
      ...goal,
      targetAmount: this.money(goal.targetAmount, 'Goal target', { allowZero: false }),
      currentAmount: this.money(goal.currentAmount, 'Goal saved amount'),
      id: `goal-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    goals.push(newGoal);
    this.setItem(this.getStorageKey('goals', mode), JSON.stringify(goals));
    return newGoal;
  }

  async contributeToGoal(mode: UserMode, goalId: string, amount: number): Promise<FinancialGoal> {
    amount = this.money(amount, 'Contribution', { allowZero: false });
    const goals = await this.getGoals(mode);
    const target = goals.find(g => g.id === goalId);
    if (!target) {
      throw new Error(`Goal ${goalId} not found`);
    }
    target.currentAmount = Math.min(target.targetAmount, target.currentAmount + amount);
    this.setItem(this.getStorageKey('goals', mode), JSON.stringify(goals));
    return target;
  }

  async getObligations(mode?: UserMode): Promise<Obligation[]> {
    if (mode) {
      const modeKey = this.getStorageKey('obligations', mode);
      const modeCached = this.getItem(modeKey);
      if (modeCached) {
        try {
          return JSON.parse(modeCached);
        } catch {
          // fallback
        }
      }
    }
    const key = this.getStorageKey('obligations');
    const cached = this.getItem(key);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // fallback
      }
    }
    return [];
  }

  async addObligation(obligation: Omit<Obligation, 'id'>): Promise<Obligation> {
    const current = await this.getObligations();
    const newObligation: Obligation = {
      ...this.normalizeObligation(obligation),
      id: `ob-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    current.push(newObligation);
    await this.saveObligations(current);
    return newObligation;
  }

  async updateObligation(obligation: Obligation): Promise<Obligation> {
    obligation = this.normalizeObligation(obligation);
    const current = await this.getObligations();
    const idx = current.findIndex(o => o.id === obligation.id);
    if (idx >= 0) {
      current[idx] = obligation;
    } else {
      current.push(obligation);
    }
    await this.saveObligations(current);
    return obligation;
  }

  async deleteObligation(obligationId: string): Promise<void> {
    const current = await this.getObligations();
    const filtered = current.filter(o => o.id !== obligationId);
    await this.saveObligations(filtered);
  }

  async toggleObligationPaid(obligationId: string): Promise<Obligation> {
    const current = await this.getObligations();
    const target = current.find(o => o.id === obligationId);
    if (!target) {
      throw new Error(`Obligation ${obligationId} not found`);
    }
    target.isPaid = !target.isPaid;
    await this.saveObligations(current);
    return target;
  }

  async saveObligations(obligations: Obligation[], mode?: UserMode): Promise<void> {
    const safeObligations = obligations.map((ob) => this.normalizeObligation(ob));
    this.setItem(this.getStorageKey('obligations'), JSON.stringify(safeObligations));
    if (mode) {
      this.setItem(this.getStorageKey('obligations', mode), JSON.stringify(safeObligations));
    }
  }

  private normalizeObligation(obligation: Omit<Obligation, 'id'> | Obligation): Obligation {
    const emi = obligation.emiDetails;
    return {
      ...(obligation as Obligation),
      amount: this.money(obligation.amount, 'Obligation amount', { allowZero: false }),
      emiDetails: emi
        ? {
            ...emi,
            principal: this.money(emi.principal, 'Loan principal'),
            remainingPrincipal: this.money(emi.remainingPrincipal, 'Remaining principal'),
          }
        : undefined,
    };
  }

  async getTransactions(mode?: UserMode): Promise<Transaction[]> {
    if (mode) mode = this.resolveMode(mode);
    const modeKey = this.getStorageKey('transactions', mode);
    let cached = this.getItem(modeKey);
    if (!cached && mode) {
      cached = this.getItem(this.getStorageKey('transactions'));
    }
    if (!cached && !mode) {
      const persona = this.getDemoPersona();
      if (persona) {
        cached = this.getItem(this.getStorageKey('transactions', DEMO_PERSONAS[persona]?.mode));
      }
    }
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // fallback
      }
    }

    if (this.isDemoMode()) {
      const persona = this.getDemoPersona() || (mode === 'student' ? 'aarav' : mode === 'household' ? 'meena' : 'arjun');
      const seeded = generate60DaysTransactions(persona);
      const saveKey = mode ? this.getStorageKey('transactions', mode) : this.getStorageKey('transactions');
      this.setItem(saveKey, JSON.stringify(seeded));
      return seeded;
    }

    return [];
  }

  async addTransaction(transaction: Omit<Transaction, 'id'>, mode?: UserMode): Promise<Transaction> {
    const current = await this.getTransactions(mode);
    const newTx: Transaction = {
      paymentMode: 'upi',
      ...transaction,
      amount: this.money(transaction.amount, 'Transaction amount', { allowZero: false }),
      id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    current.unshift(newTx); // most recent first
    this.setItem(this.getStorageKey('transactions'), JSON.stringify(current));
    if (mode) {
      this.setItem(this.getStorageKey('transactions', mode), JSON.stringify(current));
    }

    // Sync with envelope spent if it's an expense
    if (newTx.type === 'expense') {
      const activeMode = mode || (await this.getProfile())?.mode || 'earner';
      try {
        const envelopes = await this.getEnvelopes(activeMode);
        const match = envelopes.find(
          e => (newTx.envelopeId && e.id === newTx.envelopeId) || (newTx.categoryKey && e.categoryKey === newTx.categoryKey)
        );
        if (match) {
          await this.updateEnvelopeSpent(activeMode, match.id, newTx.amount);
        }
      } catch {
        // envelope sync error ignored
      }
    }

    return newTx;
  }

  async deleteTransaction(transactionId: string, mode?: UserMode): Promise<void> {
    const current = await this.getTransactions(mode);
    const targetIdx = current.findIndex(t => t.id === transactionId);
    if (targetIdx === -1) return;

    const target = current[targetIdx];
    current.splice(targetIdx, 1);

    this.setItem(this.getStorageKey('transactions'), JSON.stringify(current));
    if (mode) {
      this.setItem(this.getStorageKey('transactions', mode), JSON.stringify(current));
    }

    if (target.type === 'expense') {
      const activeMode = mode || (await this.getProfile())?.mode || 'earner';
      try {
        const envelopes = await this.getEnvelopes(activeMode);
        const match = envelopes.find(
          e => (target.envelopeId && e.id === target.envelopeId) || (target.categoryKey && e.categoryKey === target.categoryKey)
        );
        if (match) {
          await this.updateEnvelopeSpent(activeMode, match.id, -target.amount);
        }
      } catch {
        // envelope sync error ignored
      }
    }
  }

  async updateTransaction(transaction: Transaction, mode?: UserMode): Promise<Transaction> {
    transaction = {
      ...transaction,
      amount: this.money(transaction.amount, 'Transaction amount', { allowZero: false }),
    };
    const current = await this.getTransactions(mode);
    const targetIdx = current.findIndex(t => t.id === transaction.id);
    if (targetIdx === -1) {
      return this.addTransaction(transaction, mode);
    }

    const oldTx = current[targetIdx];
    current[targetIdx] = { ...oldTx, ...transaction };

    this.setItem(this.getStorageKey('transactions'), JSON.stringify(current));
    if (mode) {
      this.setItem(this.getStorageKey('transactions', mode), JSON.stringify(current));
    }

    const activeMode = mode || (await this.getProfile())?.mode || 'earner';
    if (oldTx.type === 'expense' && transaction.type === 'expense') {
      const diff = transaction.amount - oldTx.amount;
      if (diff !== 0) {
        try {
          const envelopes = await this.getEnvelopes(activeMode);
          const match = envelopes.find(
            e => (transaction.envelopeId && e.id === transaction.envelopeId) || (transaction.categoryKey && e.categoryKey === transaction.categoryKey)
          );
          if (match) {
            await this.updateEnvelopeSpent(activeMode, match.id, diff);
          }
        } catch {
          // envelope sync error ignored
        }
      }
    }

    return current[targetIdx];
  }

  async getBudgetPlan(month?: string): Promise<BudgetPlan | null> {
    const currentMonth = month || monthKeyOf();
    const cached = this.getItem(this.getStorageKey(`budget_plan_${currentMonth}`));
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // fallback
      }
    }
    return null;
  }

  async saveBudgetPlan(plan: BudgetPlan, lines?: PlanLine[]): Promise<void> {
    const finalLinesRaw = lines || plan.lines;
    const safeLines: PlanLine[] | undefined = finalLinesRaw?.map((line) => ({
      ...line,
      cap: this.money(line.cap, 'Category cap'),
    }));

    const planToSave: BudgetPlan = {
      ...plan,
      income: this.money(plan.income, 'Monthly income'),
      fixedTotal: this.money(plan.fixedTotal, 'Fixed obligations'),
      savingsTarget: this.money(plan.savingsTarget, 'Savings target'),
      discretionaryTotal: this.money(plan.discretionaryTotal, 'Discretionary total', { allowNegative: true }),
      dailyDiscretionary: this.money(plan.dailyDiscretionary, 'Daily discretionary', { allowNegative: true }),
      shortfall: this.money(plan.shortfall, 'Shortfall'),
      lines: safeLines,
    };
    this.setItem(this.getStorageKey(`budget_plan_${plan.month}`), JSON.stringify(planToSave));
    this.setItem(this.getStorageKey('active_budget_plan'), JSON.stringify(planToSave));

    const finalLines = safeLines;
    if (finalLines && finalLines.length > 0) {
      this.setItem(this.getStorageKey(`plan_lines_${plan.id}`), JSON.stringify(finalLines));
      this.setItem(this.getStorageKey(`plan_lines_${plan.month}`), JSON.stringify(finalLines));
      this.setItem(this.getStorageKey('active_plan_lines'), JSON.stringify(finalLines));

      // Synchronize category caps to envelopes so Home and other views update immediately
      try {
        const profile = await this.getProfile();
        const mode = profile?.mode || 'earner';
        const existingEnvelopes = await this.getEnvelopes(mode);

        const updatedEnvelopes: BudgetEnvelope[] = finalLines.map((line, idx) => {
          const cleanName = line.category.toLowerCase().replace(/[^a-z0-9]/g, '');
          const existing = existingEnvelopes.find((e) => {
            const envKey = e.categoryKey.toLowerCase().replace(/[^a-z0-9]/g, '');
            return envKey.includes(cleanName) || cleanName.includes(envKey);
          });

          if (existing) {
            return {
              ...existing,
              allocated: line.cap,
            };
          }

          return {
            id: `env-${mode}-${idx + 1}`,
            categoryKey: line.category,
            allocated: line.cap,
            spent: 0,
            icon: 'Tag',
            type: line.type || 'need',
          };
        });

        await this.saveEnvelopes(mode, updatedEnvelopes);
      } catch (err) {
        console.warn('Could not sync envelopes with plan lines:', err);
      }
    }
  }

  async getPlanLines(planId?: string): Promise<PlanLine[]> {
    if (planId) {
      const cached = this.getItem(this.getStorageKey(`plan_lines_${planId}`));
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {
          // ignore
        }
      }
    }
    const active = this.getItem(this.getStorageKey('active_plan_lines'));
    if (active) {
      try {
        return JSON.parse(active);
      } catch {
        // ignore
      }
    }
    return [];
  }

  async getReminders(mode: UserMode): Promise<DueReminder[]> {
    mode = this.resolveMode(mode);
    const key = this.getStorageKey('reminders', mode);
    const cached = this.getItem(key);
    let reminders: DueReminder[] = [];
    if (cached) {
      try {
        reminders = JSON.parse(cached);
      } catch {
        reminders = [];
      }
    } else if (this.isDemoMode()) {
      reminders = shiftDemoReminderDates([...(INITIAL_REMINDERS[mode] || [])], new Date());
    }

    // Auto-generate / sync from obligations
    try {
      const obligations = await this.getObligations(mode);
      if (obligations && obligations.length > 0) {
        reminders = generateRemindersFromObligations(
          obligations,
          reminders,
          new Date()
        );
      }
    } catch {
      // obligations sync error ignored
    }

    this.setItem(key, JSON.stringify(reminders));
    return reminders;
  }

  async toggleReminderPaid(
    mode: UserMode,
    reminderId: string,
    options?: { logTransaction?: boolean; categoryKey?: string }
  ): Promise<DueReminder> {
    const res = await this.markReminderPaid(mode, reminderId, options);
    return res.reminder;
  }

  async markReminderPaid(
    mode: UserMode,
    reminderId: string,
    options: { logTransaction?: boolean; categoryKey?: string } = { logTransaction: true }
  ): Promise<{ reminder: DueReminder; transaction?: Transaction }> {
    const reminders = await this.getReminders(mode);
    const target = reminders.find((r) => r.id === reminderId);
    if (!target) {
      throw new Error(`Reminder ${reminderId} not found`);
    }

    let createdTx: Transaction | undefined;

    if (!target.isPaid) {
      target.isPaid = true;

      // Also mark obligation as paid if linked
      if (target.obligationId) {
        const obligations = await this.getObligations(mode);
        const ob = obligations.find((o) => o.id === target.obligationId);
        if (ob) {
          ob.isPaid = true;
          await this.saveObligations(obligations, mode);
        }
      }

      // Log expense transaction if requested and no existing transaction linked
      if (options?.logTransaction !== false && !target.transactionId) {
        const envelopes = await this.getEnvelopes(mode);
        const categoryKey = options?.categoryKey || detectEnvelopeCategoryKey(target, envelopes);

        // Check if matching transaction already exists to avoid any duplicates
        const currentTxs = await this.getTransactions(mode);
        const alreadyExists = currentTxs.some(
          (tx) =>
            tx.isObligation &&
            ((target.obligationId && tx.obligationId === target.obligationId) ||
              tx.description === (target.customTitle || target.titleKey)) &&
            tx.date.startsWith(currentMonthKey()) &&
            tx.amount === target.amount
        );

        if (!alreadyExists) {
          createdTx = await this.addTransaction(
            {
              date: todayISO(),
              amount: target.amount,
              type: 'expense',
              categoryKey,
              description: target.customTitle || target.titleKey,
              isObligation: true,
              obligationId: target.obligationId,
            },
            mode
          );
          target.transactionId = createdTx.id;
        }
      }
    } else {
      // Toggle back to unpaid if already paid
      target.isPaid = false;
      if (target.obligationId) {
        const obligations = await this.getObligations(mode);
        const ob = obligations.find((o) => o.id === target.obligationId);
        if (ob) {
          ob.isPaid = false;
          await this.saveObligations(obligations, mode);
        }
      }
    }

    this.setItem(this.getStorageKey('reminders', mode), JSON.stringify(reminders));
    return { reminder: target, transaction: createdTx };
  }

  async snoozeReminder(mode: UserMode, reminderId: string, days: 1 | 3): Promise<DueReminder> {
    const reminders = await this.getReminders(mode);
    const target = reminders.find((r) => r.id === reminderId);
    if (!target) {
      throw new Error(`Reminder ${reminderId} not found`);
    }

    target.dueDate = snoozeDueDate(target.dueDate, days);
    target.snoozedUntil = target.dueDate;
    this.setItem(this.getStorageKey('reminders', mode), JSON.stringify(reminders));
    return target;
  }

  async addReminder(mode: UserMode, reminder: Omit<DueReminder, 'id'>): Promise<DueReminder> {
    const reminders = await this.getReminders(mode);
    const newRem: DueReminder = {
      ...reminder,
      amount: this.money(reminder.amount, 'Reminder amount', { allowZero: false }),
      id: `rem-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    reminders.push(newRem);
    this.setItem(this.getStorageKey('reminders', mode), JSON.stringify(reminders));
    return newRem;
  }

  async getLessonProgress(userId: string = 'current_user'): Promise<import('../types').LessonProgressRecord[]> {
    const key = this.getStorageKey('lesson_progress');
    const cached = this.getItem(key);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        return [];
      }
    }
    const legacyKey = this.getStorageKey('lessons_completed');
    const legacyCached = this.getItem(legacyKey);
    if (legacyCached) {
      try {
        const ids: string[] = JSON.parse(legacyCached);
        return ids.map((id) => ({
          id: `lp-${id}`,
          userId,
          lessonKey: id,
          completedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        }));
      } catch {
        return [];
      }
    }
    return [];
  }

  async getLessons(mode: UserMode): Promise<MicroLesson[]> {
    const progress = await this.getLessonProgress();
    const completedSet = new Set<string>(progress.map((p) => p.lessonKey));

    const legacyKey = this.getStorageKey('lessons_completed');
    const cached = this.getItem(legacyKey);
    if (cached) {
      try {
        const parsed: string[] = JSON.parse(cached);
        parsed.forEach((id) => completedSet.add(id));
      } catch {
        // ignore
      }
    }

    const filtered = INITIAL_LESSONS.filter((l) => l.mode === 'all' || l.mode === mode);
    return filtered.map((lesson) => ({
      ...lesson,
      isCompleted: completedSet.has(lesson.id),
    }));
  }

  async markLessonComplete(lessonId: string, userId: string = 'current_user'): Promise<void> {
    const key = this.getStorageKey('lessons_completed');
    let completed: string[] = [];
    const cached = this.getItem(key);
    if (cached) {
      try {
        completed = JSON.parse(cached);
      } catch {
        completed = [];
      }
    }
    if (!completed.includes(lessonId)) {
      completed.push(lessonId);
      this.setItem(key, JSON.stringify(completed));
    }

    const progressKey = this.getStorageKey('lesson_progress');
    let progressList: import('../types').LessonProgressRecord[] = [];
    const progCached = this.getItem(progressKey);
    if (progCached) {
      try {
        progressList = JSON.parse(progCached);
      } catch {
        progressList = [];
      }
    }
    if (!progressList.some((p) => p.lessonKey === lessonId)) {
      progressList.push({
        id: `lp-${Date.now()}-${lessonId}`,
        userId,
        lessonKey: lessonId,
        completedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
      this.setItem(progressKey, JSON.stringify(progressList));
    }
  }

  async getMarketSnapshots(): Promise<MarketRateSnapshot[]> {
    const result = await fetchMarketData();
    return result.snapshots;
  }

  async getRiskProfile(userId: string = 'current_user'): Promise<RiskProfile | null> {
    const raw = this.getItem(`${STORAGE_PREFIX}risk_profiles`);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const found = parsed.find((p: RiskProfile) => p.user_id === userId);
        return found || parsed[0] || null;
      }
      return parsed as RiskProfile;
    } catch {
      return null;
    }
  }

  async saveRiskProfile(
    profile: Partial<RiskProfile> & { band: RiskBand; score: number; answers: Record<string, any> }
  ): Promise<RiskProfile> {
    const userId = profile.user_id || 'current_user';
    const raw = this.getItem(`${STORAGE_PREFIX}risk_profiles`);
    let list: RiskProfile[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        list = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        list = [];
      }
    }

    const existingIndex = list.findIndex((p: RiskProfile) => p.user_id === userId);
    const saved: RiskProfile = {
      id: profile.id || `rp-${Date.now()}`,
      user_id: userId,
      score: profile.score,
      band: profile.band,
      answers: profile.answers,
      created_at: profile.created_at || new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      list[existingIndex] = saved;
    } else {
      list.push(saved);
    }

    this.setItem(this.getStorageKey('risk_profiles'), JSON.stringify(list));
    return saved;
  }

  async seedPersona(personaId: 'arjun' | 'meena' | 'aarav', refDate: Date = new Date()): Promise<UserProfile> {
    const resolvedId = personaId;
    const persona = DEMO_PERSONAS[resolvedId];
    if (!persona) {
      throw new Error(`Unknown persona ${personaId}`);
    }

    // Mark Demo Mode active in BOTH namespaces
    this.setItemRaw('pp_demo_active', 'true');
    this.setItemRaw('pennypath_demo_mode', 'true');
    this.setItemRaw('pp_demo_persona', resolvedId);
    this.setItemRaw('pennypath_demo_persona', resolvedId);

    const currMonthStr = monthKeyOf(refDate);

    // 1. Profile
    const profile: UserProfile = {
      id: `demo-${persona.id}`,
      name: persona.name,
      mode: persona.mode,
      monthlyIncome: persona.monthlyIncome,
      language: 'en',
    };
    await this.saveProfile(profile);

    // 2. Obligations with IDs
    const obligations: Obligation[] = persona.obligations.map((ob, idx) => ({
      ...ob,
      id: `ob-demo-${resolvedId}-${idx + 1}`,
    }));
    await this.saveObligations(obligations, persona.mode);

    // 3. Goal
    const targetYear = refDate.getFullYear() + (refDate.getMonth() >= 9 ? 1 : 0);
    const targetMonth = String(((refDate.getMonth() + 3) % 12) + 1).padStart(2, '0');
    const dynamicTargetDate = `${targetYear}-${targetMonth}-28`;

    const goal: FinancialGoal = {
      id: `goal-demo-${resolvedId}-1`,
      titleKey: persona.savingsGoal.titleKey,
      customTitle: persona.savingsGoal.titleKey,
      targetAmount: persona.savingsGoal.targetAmount,
      currentAmount: persona.savingsGoal.currentAmount,
      targetDate: dynamicTargetDate,
      category: persona.savingsGoal.category,
      priority: 'high',
    };
    this.setItem(this.getStorageKey('goals', persona.mode), JSON.stringify([goal]));

    // 4. ~60 Days of Realistic Transactions relative to refDate
    const txList = generate60DaysTransactions(resolvedId, refDate);
    this.setItem(this.getStorageKey('transactions'), JSON.stringify(txList));
    this.setItem(this.getStorageKey('transactions', persona.mode), JSON.stringify(txList));

    // 5. Build first plan & mid-month Envelopes
    const fixedTotal = obligations.reduce((sum, o) => sum + o.amount, 0);
    const planResult = buildPlan({
      income: persona.monthlyIncome,
      fixedTotal,
      savingsTarget: persona.savingsGoal.monthlyTarget,
      mode: persona.mode,
    });

    const budgetPlan: BudgetPlan = {
      id: `bp-demo-${resolvedId}-1`,
      month: currMonthStr,
      income: persona.monthlyIncome,
      fixedTotal,
      savingsTarget: persona.savingsGoal.monthlyTarget,
      discretionaryTotal: planResult.discretionaryTotal,
      dailyDiscretionary: planResult.dailyDiscretionary,
      shortfall: planResult.shortfall,
      hasShortfall: planResult.hasShortfall,
      createdAt: refDate.toISOString(),
      status: 'active',
    };
    await this.saveBudgetPlan(budgetPlan);

    // 6. Mid-month spent calculation for envelopes
    const currentMonthTx = txList.filter(t => t.date.startsWith(currMonthStr) && t.type === 'expense');
    const spentByCategory = new Map<string, number>();
    currentMonthTx.forEach(t => {
      spentByCategory.set(t.categoryKey, (spentByCategory.get(t.categoryKey) || 0) + t.amount);
    });

    // Keep demo envelopes coherent with the seeded transactions: use real spend
    // and leave visible headroom on spending categories instead of showing ₹0
    // safe-to-spend from day one. Goal envelopes are funded, never "near limit".
    const configuredEnvelopes = planResult.envelopes.map((env) => {
      const actual = spentByCategory.get(env.categoryKey) || 0;
      const allocated = env.type === 'goal'
        ? Math.max(env.allocated, actual)
        : Math.max(env.allocated, actual > 0 ? Math.ceil((actual * 1.25) / 100) * 100 : env.allocated);
      return { ...env, allocated, spent: actual };
    });
    await this.saveEnvelopes(persona.mode, configuredEnvelopes);

    return profile;
  }

  async exitDemo(): Promise<void> {
    this.removeItemRaw('pp_demo_active');
    this.removeItemRaw('pennypath_demo_mode');
    this.removeItemRaw('pp_demo_persona');
    this.removeItemRaw('pennypath_demo_persona');

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && (k.startsWith(DEMO_STORAGE_PREFIX) || k.startsWith('pp_demo_'))) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach(k => window.localStorage.removeItem(k));
      }
    } catch {
      // ignore
    }

    for (const k of Array.from(this.inMemoryFallback.keys())) {
      if (k.startsWith(DEMO_STORAGE_PREFIX) || k.startsWith('pp_demo_')) {
        this.inMemoryFallback.delete(k);
      }
    }
  }

  async resetSeedData(mode?: UserMode): Promise<void> {
    if (mode) {
      this.removeItem(this.getStorageKey('profile', mode));
      this.removeItem(this.getStorageKey('envelopes', mode));
      this.removeItem(this.getStorageKey('goals', mode));
      this.removeItem(this.getStorageKey('reminders', mode));
      this.removeItem(this.getStorageKey('obligations', mode));
      this.removeItem(this.getStorageKey('transactions', mode));
      this.removeItem(this.getStorageKey('transactions'));
      this.removeItem(this.getStorageKey('lesson_progress'));
      this.removeItem(this.getStorageKey('lessons_completed'));
    } else {
      await this.deleteAllData();
    }
  }

  async deleteAllData(): Promise<void> {
    // Permanent delete: no snapshot is kept, otherwise user data would survive.
    await storage.wipe(false);
    await storage.clearSnapshots();
    this.inMemoryFallback.clear();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (
            k &&
            (k.startsWith(REAL_STORAGE_PREFIX) ||
              k.startsWith(DEMO_STORAGE_PREFIX) ||
              k.startsWith('pennypath_') ||
              k.startsWith('pp_demo_') ||
              k.startsWith('sb-') ||
              k.includes('pennypath'))
          ) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      }
    } catch {
      // ignore
    }
  }
}
