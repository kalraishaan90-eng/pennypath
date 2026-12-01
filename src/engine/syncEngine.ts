/**
 * Transaction Synchronization, CSV Import & Reconciliation Engine.
 * 
 * Complies with:
 * 1. RBI Account Aggregator (AA) framework architecture (NBFC-AA, consent-based, read-only).
 * 2. Strict privacy: ZERO storage of bank passwords, UPI PINs, or net-banking credentials.
 * 3. Client-side CSV statement parser with automatic header mapping (HDFC, SBI, ICICI, Axis, generic).
 * 4. Duplicate transaction detection and reconciliation workflow.
 * 5. Explicit data source tagging: 'manual' | 'imported' | 'synced'.
 */

import { Transaction, ConnectedAccount, ConnectionStatus, TransactionSource } from '../types';
import { categorizationEngine } from './categorizationEngine';
import { parseISODate } from './finance';

/** Whole days since epoch from a 'YYYY-MM-DD' string (never UTC-parsed). */
function isoDayOrdinal(isoDate: string): number {
  const { year, month, day } = parseISODate(isoDate);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export interface ParsedCsvRow {
  date: string;
  description: string;
  amount: number;
  type: 'expense' | 'income';
  rawCategory?: string;
  refNumber?: string;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  matchedWith?: Transaction;
  confidence: number;
  reason?: string;
}

export interface ReconciledTransactionItem {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'expense' | 'income';
  suggestedCategoryKey: string;
  selectedCategoryKey: string;
  confidence: number;
  source: TransactionSource;
  isDuplicate: boolean;
  duplicateReason?: string;
  isSelectedForImport: boolean;
}

export const INITIAL_CONNECTED_ACCOUNTS: ConnectedAccount[] = [
  {
    id: 'acc-hdfc-01',
    institutionName: 'HDFC Bank',
    accountType: 'savings',
    accountMasked: '•••• 4821',
    connectionStatus: 'connected',
    lastSyncedAt: '2026-10-20T10:15:00+05:30',
    permissions: [
      'Read-only bank account balance',
      'Read-only historical transaction statements (last 90 days)',
      'Categorization telemetry',
    ],
    provider: 'RBI Account Aggregator (Setu AA / Sahamati)',
    isDemo: true,
  },
  {
    id: 'acc-sbi-02',
    institutionName: 'State Bank of India',
    accountType: 'savings',
    accountMasked: '•••• 9104',
    connectionStatus: 'sync_required',
    lastSyncedAt: '2026-10-14T08:30:00+05:30',
    permissions: [
      'Read-only bank account balance',
      'Read-only historical transaction statements (last 30 days)',
    ],
    provider: 'RBI Account Aggregator (Anumati AA)',
    isDemo: true,
    syncErrorMessage: 'Consent expired after 30 days. Re-authorization required.',
  },
  {
    id: 'acc-icici-03',
    institutionName: 'ICICI Bank',
    accountType: 'current',
    accountMasked: '•••• 3025',
    connectionStatus: 'disconnected',
    lastSyncedAt: '2026-09-30T14:20:00+05:30',
    permissions: [
      'Read-only transaction statements',
    ],
    provider: 'RBI Account Aggregator (Finvu AA)',
    isDemo: true,
  },
];

import { storage } from '../storage';

const STORAGE_CONNECTED_ACCOUNTS_KEY = 'pennypath_connected_accounts_v1';

export class SyncEngine {
  private static instance: SyncEngine;
  private accounts: ConnectedAccount[] = [];

  private constructor() {
    this.loadAccounts();
  }

  public static getInstance(): SyncEngine {
    if (!SyncEngine.instance) {
      SyncEngine.instance = new SyncEngine();
    }
    return SyncEngine.instance;
  }

  private loadAccounts(): void {
    try {
      if (typeof window !== 'undefined') {
        const raw = storage.getSync<ConnectedAccount[] | null>(STORAGE_CONNECTED_ACCOUNTS_KEY, null);
        if (raw) {
          this.accounts = raw;
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load connected accounts from storage', e);
    }
    this.accounts = [...INITIAL_CONNECTED_ACCOUNTS];
  }

  private saveAccounts(): void {
    try {
      if (typeof window !== 'undefined') {
        storage.setSync(STORAGE_CONNECTED_ACCOUNTS_KEY, this.accounts);
      }
    } catch (e) {
      console.warn('Failed to save connected accounts', e);
    }
  }

  public getAccounts(): ConnectedAccount[] {
    return [...this.accounts];
  }

  public disconnectAccount(accountId: string): void {
    this.accounts = this.accounts.map((acc) =>
      acc.id === accountId ? { ...acc, connectionStatus: 'disconnected' } : acc
    );
    this.saveAccounts();
  }

  public reconnectAccount(accountId: string): void {
    this.accounts = this.accounts.map((acc) =>
      acc.id === accountId
        ? {
            ...acc,
            connectionStatus: 'connected',
            lastSyncedAt: new Date().toISOString(),
            syncErrorMessage: undefined,
          }
        : acc
    );
    this.saveAccounts();
  }

  public addAccount(account: Omit<ConnectedAccount, 'id'>): ConnectedAccount {
    const newAcc: ConnectedAccount = {
      ...account,
      id: `acc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    this.accounts.push(newAcc);
    this.saveAccounts();
    return newAcc;
  }

  public deleteAccount(accountId: string): void {
    this.accounts = this.accounts.filter((a) => a.id !== accountId);
    this.saveAccounts();
  }

  // ==========================================================================
  // CSV & Statement Parsing
  // ==========================================================================

  /**
   * Parses CSV string into structured transaction rows.
   * Handles comma separation, quote escapes, and auto-detects column headers.
   */
  public parseStatementCsv(csvText: string): ParsedCsvRow[] {
    if (!csvText || !csvText.trim()) return [];

    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) return [];

    // Simple robust CSV split respecting double quotes
    const splitCsvLine = (line: string): string[] => {
      const result: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(cur.trim().replace(/^["']|["']$/g, ''));
          cur = '';
        } else {
          cur += char;
        }
      }
      result.push(cur.trim().replace(/^["']|["']$/g, ''));
      return result;
    };

    // Find header line (some bank CSVs have 2-4 lines of header metadata)
    let headerIndex = -1;
    let headers: string[] = [];

    for (let i = 0; i < Math.min(10, lines.length); i++) {
      const cols = splitCsvLine(lines[i]).map((c) => c.toLowerCase());
      const hasDate = cols.some((c) => c.includes('date') || c.includes('txn date') || c.includes('value date'));
      const hasAmountOrDebit = cols.some(
        (c) => c.includes('amount') || c.includes('debit') || c.includes('withdrawal') || c.includes('credit')
      );
      if (hasDate && hasAmountOrDebit) {
        headerIndex = i;
        headers = cols;
        break;
      }
    }

    if (headerIndex === -1) {
      // Default fallback assuming: Date, Description, Amount, Type
      headers = ['date', 'description', 'amount', 'type'];
      headerIndex = 0;
    }

    // Locate column indices
    const dateIdx = headers.findIndex((h) => h.includes('date'));
    const descIdx = headers.findIndex(
      (h) => h.includes('narration') || h.includes('description') || h.includes('particulars') || h.includes('remark')
    );
    const debitIdx = headers.findIndex((h) => h.includes('debit') || h.includes('withdrawal'));
    const creditIdx = headers.findIndex((h) => h.includes('credit') || h.includes('deposit'));
    const amountIdx = headers.findIndex((h) => h.includes('amount'));
    const typeIdx = headers.findIndex((h) => h.includes('type') || h.includes('cr/dr'));
    const refIdx = headers.findIndex((h) => h.includes('ref') || h.includes('chq') || h.includes('utr'));

    const parsedRows: ParsedCsvRow[] = [];

    for (let i = headerIndex + 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      if (cols.length < 2) continue;

      const rawDate = dateIdx >= 0 && cols[dateIdx] ? cols[dateIdx] : '';
      const rawDesc = descIdx >= 0 && cols[descIdx] ? cols[descIdx] : cols[1] || 'Bank Transaction';
      const refNumber = refIdx >= 0 && cols[refIdx] ? cols[refIdx] : undefined;

      // Normalize date to YYYY-MM-DD
      const date = this.normalizeDate(rawDate);
      if (!date) continue; // Skip rows without valid date

      let amount = 0;
      let type: 'expense' | 'income' = 'expense';

      if (debitIdx >= 0 && creditIdx >= 0) {
        const debitVal = this.parseCleanNumber(cols[debitIdx]);
        const creditVal = this.parseCleanNumber(cols[creditIdx]);
        if (debitVal > 0) {
          amount = debitVal;
          type = 'expense';
        } else if (creditVal > 0) {
          amount = creditVal;
          type = 'income';
        } else {
          continue; // Zero amount transaction
        }
      } else if (amountIdx >= 0) {
        const val = this.parseCleanNumber(cols[amountIdx]);
        if (val <= 0) continue;
        amount = val;

        if (typeIdx >= 0 && cols[typeIdx]) {
          const typeStr = cols[typeIdx].toLowerCase();
          if (typeStr.includes('cr') || typeStr.includes('credit') || typeStr.includes('income')) {
            type = 'income';
          } else {
            type = 'expense';
          }
        } else {
          // If description contains salary, refund, cash deposit
          if (/salary|refund|deposit|received|credit/i.test(rawDesc)) {
            type = 'income';
          } else {
            type = 'expense';
          }
        }
      } else {
        // Try finding any numeric column
        for (const col of cols) {
          const val = this.parseCleanNumber(col);
          if (val > 0) {
            amount = val;
            break;
          }
        }
        if (amount <= 0) continue;
      }

      parsedRows.push({
        date,
        description: rawDesc,
        amount,
        type,
        refNumber,
      });
    }

    return parsedRows;
  }

  private parseCleanNumber(val: string): number {
    if (!val) return 0;
    const clean = val.replace(/[₹,\s$]/g, '').trim();
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : Math.abs(num);
  }

  /**
   * Normalizes DD/MM/YYYY, DD-MM-YYYY, YYYY/MM/DD to standard ISO 'YYYY-MM-DD'
   */
  public normalizeDate(dateStr: string): string {
    if (!dateStr) return '';
    const clean = dateStr.trim();

    // Already YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      return clean;
    }

    // DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }

    // DD/MM/YY
    const dmyShortMatch = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$/);
    if (dmyShortMatch) {
      const day = dmyShortMatch[1].padStart(2, '0');
      const month = dmyShortMatch[2].padStart(2, '0');
      const year = `20${dmyShortMatch[3]}`;
      return `${year}-${month}-${day}`;
    }

    // Try standard Date parse
    try {
      const d = new Date(clean);
      if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
      }
    } catch {
      // fallback
    }

    return '';
  }

  // ==========================================================================
  // Duplicate Detection
  // ==========================================================================

  /**
   * Checks if an incoming candidate transaction already exists in the user's database.
   * Matches by:
   * 1. Exact amount match
   * 2. Date within ± 1 day (accommodating clearing latency)
   * 3. Substantial description similarity (or identical merchant)
   */
  public checkDuplicate(
    candidate: { date: string; amount: number; description: string; type: string },
    existingList: Transaction[]
  ): DuplicateCheckResult {
    const candDate = isoDayOrdinal(candidate.date);
    const candNormDesc = candidate.description.toLowerCase().replace(/[^a-z0-9]/g, '');

    for (const existing of existingList) {
      if (existing.amount === candidate.amount && existing.type === candidate.type) {
        let existDate: number;
        try {
          existDate = isoDayOrdinal(existing.date);
        } catch {
          continue;
        }
        const diffDays = Math.abs(candDate - existDate);

        if (diffDays <= 1.5) {
          const existNormDesc = existing.description.toLowerCase().replace(/[^a-z0-9]/g, '');

          // Check if descriptions overlap or are identical
          if (
            candNormDesc === existNormDesc ||
            candNormDesc.includes(existNormDesc) ||
            existNormDesc.includes(candNormDesc)
          ) {
            return {
              isDuplicate: true,
              matchedWith: existing,
              confidence: 0.98,
              reason: `Matched existing transaction of ₹${existing.amount} on ${existing.date} ("${existing.description}")`,
            };
          }

          // Same amount on exact same date
          if (diffDays === 0) {
            return {
              isDuplicate: true,
              matchedWith: existing,
              confidence: 0.85,
              reason: `Identical amount ₹${existing.amount} recorded on the exact same date (${existing.date})`,
            };
          }
        }
      }
    }

    return { isDuplicate: false, confidence: 0 };
  }

  // ==========================================================================
  // Reconciliation Preparation
  // ==========================================================================

  public prepareReconciliationBatch(
    parsedRows: ParsedCsvRow[],
    existingTransactions: Transaction[],
    source: TransactionSource = 'imported'
  ): ReconciledTransactionItem[] {
    return parsedRows.map((row, idx) => {
      const dupCheck = this.checkDuplicate(
        { date: row.date, amount: row.amount, description: row.description, type: row.type },
        existingTransactions
      );

      const catSuggestion = categorizationEngine.suggestCategory(row.description);

      return {
        id: `recon-${Date.now()}-${idx}`,
        date: row.date,
        description: row.description,
        amount: row.amount,
        type: row.type,
        suggestedCategoryKey: catSuggestion.categoryKey,
        selectedCategoryKey: catSuggestion.categoryKey,
        confidence: catSuggestion.confidence,
        source,
        isDuplicate: dupCheck.isDuplicate,
        duplicateReason: dupCheck.reason,
        isSelectedForImport: !dupCheck.isDuplicate, // Default uncheck duplicates
      };
    });
  }
}

export const syncEngine = SyncEngine.getInstance();
