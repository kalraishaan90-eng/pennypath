import type {
  UserProfile,
  FinancialGoal,
  DueReminder,
  Obligation,
  Transaction,
  BudgetPlan,
  PlanLine,
  RiskProfile,
  LessonProgressRecord,
} from '../types';
import type { BudgetEnvelope } from '../engine/budget';

export interface StorageStatus {
  isInMemory: boolean;
  reason: string | null;
  dbAvailable: boolean;
  schemaVersion: number;
  lastSnapshotTimestamp: string | null;
}

export interface BackupMetadata {
  totalTransactions: number;
  totalEnvelopes: number;
  totalGoals: number;
  totalReminders: number;
  totalObligations: number;
  appVersion: string;
}

export interface PennyPathBackupData {
  app: 'PennyPath' | string;
  version: string;
  schemaVersion: number;
  exportedAt: string;
  activeProfile: UserProfile | null;
  profiles?: Record<string, UserProfile>;
  envelopes: BudgetEnvelope[];
  goals: FinancialGoal[];
  reminders: DueReminder[];
  obligations: Obligation[];
  transactions: Transaction[];
  budgetPlans?: BudgetPlan[];
  planLines?: PlanLine[];
  lessonProgress?: LessonProgressRecord[];
  riskProfiles?: RiskProfile[];
  userRules?: any[];
  /** Other on-device domain records (connected accounts, UPI links, learned rules). */
  extras?: Record<string, unknown>;
  meta: BackupMetadata;
}

export interface ImportPreview {
  isValid: boolean;
  error?: string;
  profileName?: string;
  userMode?: string;
  exportedAt?: string;
  schemaVersion?: number;
  transactionCount: number;
  envelopeCount: number;
  goalCount: number;
  reminderCount: number;
  obligationCount: number;
  data?: PennyPathBackupData;
}
