import { MAX_BACKUP_SIZE_BYTES, CURRENT_SCHEMA_VERSION } from './config';
import type { PennyPathBackupData, ImportPreview } from './types';

/**
 * The only top-level keys a PennyPath backup may contain. Anything else is an
 * unknown shape and is rejected outright.
 */
export const ALLOWED_BACKUP_KEYS = new Set([
  'app',
  'version',
  'schemaVersion',
  'exportedAt',
  'activeProfile',
  'userProfile',
  'profiles',
  'envelopes',
  'goals',
  'reminders',
  'obligations',
  'transactions',
  'budgetPlans',
  'planLines',
  'lessonProgress',
  'riskProfiles',
  'userRules',
  'extras',
  'meta',
]);

const EMPTY_COUNTS = {
  transactionCount: 0,
  envelopeCount: 0,
  goalCount: 0,
  reminderCount: 0,
  obligationCount: 0,
};

function invalid(error: string): ImportPreview {
  return { isValid: false, error, ...EMPTY_COUNTS };
}

/**
 * Strict schema validator for PennyPath backup files.
 * Rejects oversized files (> 2 MB), unknown top-level shapes, and any entity
 * whose types or amounts would corrupt the local ledger.
 */
export function validateBackupJson(jsonString: string): ImportPreview {
  // 1. File size check
  const byteLength = new Blob([jsonString]).size;
  if (byteLength > MAX_BACKUP_SIZE_BYTES) {
    return invalid(
      `File size (${(byteLength / (1024 * 1024)).toFixed(2)} MB) exceeds the maximum allowed 2 MB backup limit.`
    );
  }

  // 2. JSON parse check
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err) {
    return invalid(`Malformed JSON: ${(err as Error).message}`);
  }

  // 3. Root object shape check
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return invalid('Invalid backup structure: root must be a JSON object.');
  }

  const data = parsed as Record<string, unknown>;

  // 4. App signature check
  if (typeof data.app !== 'string' || !data.app.toLowerCase().includes('pennypath')) {
    return invalid('Unrecognized backup file: missing PennyPath application identifier.');
  }

  // 5. Unknown top-level keys are rejected
  for (const key of Object.keys(data)) {
    if (!ALLOWED_BACKUP_KEYS.has(key)) {
      return invalid(`Unrecognized backup field: "${key}". Unknown shapes are rejected.`);
    }
  }

  // 6. Schema version check
  const schemaVer = Number(data.schemaVersion ?? 1);
  if (Number.isNaN(schemaVer) || schemaVer < 1 || schemaVer > CURRENT_SCHEMA_VERSION) {
    return invalid(`Incompatible backup schema version: ${String(data.schemaVersion)}`);
  }

  // 7. Required array shapes check
  const arrayFields = [
    'transactions',
    'envelopes',
    'goals',
    'reminders',
    'obligations',
    'budgetPlans',
    'planLines',
    'lessonProgress',
    'riskProfiles',
    'userRules',
  ];
  for (const field of arrayFields) {
    if (data[field] !== undefined && !Array.isArray(data[field])) {
      return invalid(`Invalid format: field "${field}" must be an array.`);
    }
  }

  if (data.extras !== undefined && (typeof data.extras !== 'object' || Array.isArray(data.extras))) {
    return invalid('Invalid format: field "extras" must be an object.');
  }

  const transactions = (data.transactions as unknown[]) || [];
  const envelopes = (data.envelopes as unknown[]) || [];
  const goals = (data.goals as unknown[]) || [];
  const reminders = (data.reminders as unknown[]) || [];
  const obligations = (data.obligations as unknown[]) || [];

  // 8. Validate entity properties for safety
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i] as Record<string, unknown>;
    if (!tx || typeof tx !== 'object' || Array.isArray(tx)) {
      return invalid(`Transaction at index ${i} is invalid.`);
    }
    if (typeof tx.amount !== 'number' || !Number.isFinite(tx.amount) || tx.amount < 0) {
      return invalid(`Transaction "${String(tx.id ?? i)}" has an invalid amount.`);
    }
  }

  for (let i = 0; i < envelopes.length; i++) {
    const env = envelopes[i] as Record<string, unknown>;
    if (!env || typeof env !== 'object' || typeof env.id !== 'string') {
      return invalid(`Envelope at index ${i} is invalid.`);
    }
  }

  for (let i = 0; i < goals.length; i++) {
    const goal = goals[i] as Record<string, unknown>;
    if (!goal || typeof goal !== 'object' || typeof goal.id !== 'string') {
      return invalid(`Goal at index ${i} is invalid.`);
    }
  }

  for (let i = 0; i < reminders.length; i++) {
    const reminder = reminders[i] as Record<string, unknown>;
    if (!reminder || typeof reminder !== 'object' || typeof reminder.id !== 'string') {
      return invalid(`Reminder at index ${i} is invalid.`);
    }
  }

  const activeProfile =
    (data.activeProfile as PennyPathBackupData['activeProfile']) ??
    (data.userProfile as PennyPathBackupData['activeProfile']) ??
    null;

  if (activeProfile !== null && (typeof activeProfile !== 'object' || Array.isArray(activeProfile))) {
    return invalid('Invalid format: "activeProfile" must be an object.');
  }

  const validatedBackup: PennyPathBackupData = {
    app: 'PennyPath',
    version: typeof data.version === 'string' ? data.version : '1.0.0',
    schemaVersion: schemaVer,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
    activeProfile,
    profiles: (data.profiles as PennyPathBackupData['profiles']) ?? undefined,
    envelopes: envelopes as PennyPathBackupData['envelopes'],
    goals: goals as PennyPathBackupData['goals'],
    reminders: reminders as PennyPathBackupData['reminders'],
    obligations: obligations as PennyPathBackupData['obligations'],
    transactions: transactions as PennyPathBackupData['transactions'],
    budgetPlans: (data.budgetPlans as PennyPathBackupData['budgetPlans']) ?? undefined,
    planLines: (data.planLines as PennyPathBackupData['planLines']) ?? undefined,
    lessonProgress: (data.lessonProgress as PennyPathBackupData['lessonProgress']) ?? undefined,
    riskProfiles: (data.riskProfiles as PennyPathBackupData['riskProfiles']) ?? undefined,
    userRules: (data.userRules as PennyPathBackupData['userRules']) ?? undefined,
    extras: (data.extras as Record<string, unknown>) ?? undefined,
    meta: {
      totalTransactions: transactions.length,
      totalEnvelopes: envelopes.length,
      totalGoals: goals.length,
      totalReminders: reminders.length,
      totalObligations: obligations.length,
      appVersion: typeof data.version === 'string' ? data.version : '1.0.0',
    },
  };

  return {
    isValid: true,
    profileName: validatedBackup.activeProfile?.name,
    userMode: validatedBackup.activeProfile?.mode,
    exportedAt: validatedBackup.exportedAt,
    schemaVersion: validatedBackup.schemaVersion,
    transactionCount: transactions.length,
    envelopeCount: envelopes.length,
    goalCount: goals.length,
    reminderCount: reminders.length,
    obligationCount: obligations.length,
    data: validatedBackup,
  };
}
