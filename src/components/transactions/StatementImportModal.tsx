import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  X,
  FileText,
  Filter,
  Check,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { Transaction, TransactionSource } from '../../types';
import { syncEngine, ReconciledTransactionItem } from '../../engine/syncEngine';
import { categorizationEngine, STANDARD_CATEGORIES } from '../../engine/categorizationEngine';
import { formatINR } from '../../engine/currency';
import { Badge } from '../../ui/Badge';
import { isKeepDemoMode } from '../../utils/clock';

interface StatementImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTransactions: Transaction[];
  onImportComplete: (importedTxs: Omit<Transaction, 'id'>[]) => Promise<void>;
}

const SAMPLE_BANK_CSV = `Date,Description,Amount,Type
2026-10-18,Apollo Pharmacy Indiranagar,1250,Debit
2026-10-19,Salary Inflow Infotech Ltd,50000,Credit
2026-10-19,Swiggy Order #82718,480,Debit
2026-10-20,PG Rent & Maintenance Owner,12000,Debit
2026-10-20,BESCOM Electricity Bill,1420,Debit
2026-10-20,Uber India Systems Ride,310,Debit`;

export const StatementImportModal: React.FC<StatementImportModalProps> = ({
  isOpen,
  onClose,
  existingTransactions,
  onImportComplete,
}) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'upload' | 'reconcile' | 'success'>('upload');
  const [csvText, setCsvText] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reconciledItems, setReconciledItems] = useState<ReconciledTransactionItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [importedCount, setImportedCount] = useState(0);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvText(text);
      processCsv(text);
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read file. Please check file permissions or try another CSV.');
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setFileName('sample_bank_statement.csv');
    setCsvText(SAMPLE_BANK_CSV);
    processCsv(SAMPLE_BANK_CSV);
  };

  const processCsv = (rawText: string) => {
    try {
      const parsedRows = syncEngine.parseStatementCsv(rawText);
      if (parsedRows.length === 0) {
        setErrorMsg('No valid transaction records found in CSV. Please verify that column headers include Date and Amount.');
        return;
      }

      const reconciled = syncEngine.prepareReconciliationBatch(
        parsedRows,
        existingTransactions,
        'imported'
      );

      setReconciledItems(reconciled);
      setStep('reconcile');
    } catch (err: any) {
      setErrorMsg(`Error parsing statement: ${err.message || 'Unknown error'}`);
    }
  };

  const handleToggleSelectAll = (select: boolean) => {
    setReconciledItems((prev) =>
      prev.map((item) => ({
        ...item,
        isSelectedForImport: select,
      }))
    );
  };

  const handleToggleItem = (id: string) => {
    setReconciledItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isSelectedForImport: !item.isSelectedForImport } : item
      )
    );
  };

  const handleCategoryChange = (id: string, newCatKey: string) => {
    setReconciledItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selectedCategoryKey: newCatKey } : item
      )
    );
  };

  const handleConfirmImport = async () => {
    const selected = reconciledItems.filter((item) => item.isSelectedForImport);
    if (selected.length === 0) {
      setErrorMsg('Please select at least one transaction to import.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      // Check for user-corrected categories and learn them
      selected.forEach((item) => {
        if (item.selectedCategoryKey !== item.suggestedCategoryKey) {
          categorizationEngine.learnUserCorrection(item.description, item.selectedCategoryKey);
        }
      });

      // Prepare transactions payload
      const txPayload: Omit<Transaction, 'id'>[] = selected.map((item) => ({
        date: item.date,
        amount: item.amount,
        type: item.type,
        categoryKey: item.selectedCategoryKey,
        description: item.description,
        paymentMode: 'other',
        source: 'imported',
        note: `Imported via statement on ${new Date().toISOString().split('T')[0]}`,
      }));

      await onImportComplete(txPayload);
      setImportedCount(selected.length);
      setStep('success');
    } catch (err: any) {
      setErrorMsg(`Failed to save imported transactions: ${err.message || 'Database error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const selectedCount = reconciledItems.filter((i) => i.isSelectedForImport).length;
  const duplicateCount = reconciledItems.filter((i) => i.isDuplicate).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-paper text-ink rounded-card border border-ink/20 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-ink/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-ink text-paper flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5 text-sky" />
            </div>
            <div>
              <h3 className="font-fraunces text-lg font-bold text-ink">
                Bank Statement CSV Import & Reconciliation
              </h3>
              <p className="text-xs text-ink/70">
                Local-only parsing • Zero password storage • Smart duplicate detection
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target p-1.5 rounded-btn hover:bg-sand/30 text-ink/70 hover:text-ink transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-accent/10 border border-accent/20 text-accent text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'upload' && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-ink/20 hover:border-ink rounded-card p-8 text-center cursor-pointer transition-colors bg-sand/5 hover:bg-sand/15 flex flex-col items-center justify-center"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  aria-label="Choose a CSV bank statement file"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-sand/30 text-ink flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6 text-accent" />
                </div>
                <h4 className="font-bold text-sm text-ink">
                  Click to select a CSV bank statement
                </h4>
                <p className="text-xs text-ink/65 mt-1 max-w-sm">
                  Compatible with HDFC, SBI, ICICI, Axis, Kotak, or any standard spreadsheet with Date and Amount columns.
                </p>
              </div>

              {/* Paste or Sample Shortcuts */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                {isKeepDemoMode() ? (
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="touch-target text-xs text-accent hover:underline font-semibold flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Try with sample bank statement</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="text-[11px] text-ink/60 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Processed 100% locally in browser</span>
                </div>
              </div>
            </div>
          )}

          {step === 'reconcile' && (
            <div className="space-y-4">
              {/* Reconciliation Stats Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-sand/20 border border-sand/40 text-xs">
                <div className="flex items-center gap-3">
                  <span>
                    Selected: <strong className="text-ink">{selectedCount}</strong> / {reconciledItems.length}
                  </span>
                  {duplicateCount > 0 && (
                    <Badge variant="accent" size="sm">
                      {duplicateCount} duplicate(s) auto-skipped
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleSelectAll(true)}
                    className="text-[11px] font-bold text-ink hover:underline"
                  >
                    Select All
                  </button>
                  <span className="text-ink/30">•</span>
                  <button
                    type="button"
                    onClick={() => handleToggleSelectAll(false)}
                    className="text-[11px] font-bold text-ink hover:underline"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {/* Transaction list for review */}
              <div className="border border-ink/15 rounded-card divide-y divide-ink/10 max-h-72 overflow-y-auto">
                {reconciledItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 flex items-start sm:items-center justify-between gap-3 text-xs transition-colors ${
                      item.isSelectedForImport ? 'bg-paper' : 'bg-sand/5 opacity-75'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <input
                        type="checkbox"
                        checked={item.isSelectedForImport}
                        aria-label={`Import ${item.description}`}
                        onChange={() => handleToggleItem(item.id)}
                        className="mt-1 sm:mt-0 w-4 h-4 rounded border-ink/30 text-ink focus:ring-ink"
                      />

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink">{item.description}</span>
                          {item.isDuplicate && (
                            <span className="text-[10px] font-bold text-accent bg-accent/10 px-1.5 py-0.2 rounded">
                              Potential Duplicate
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-ink/60 flex items-center gap-2 mt-0.5">
                          <span className="font-mono">{item.date}</span>
                          <span>•</span>
                          <span className="capitalize">{item.type}</span>
                          {item.duplicateReason && (
                            <span className="text-[10px] text-accent/80 italic hidden sm:inline">
                              ({item.duplicateReason})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                      {/* Category selector */}
                      <select
                        aria-label={`Category for ${item.description}`}
                        value={item.selectedCategoryKey}
                        onChange={(e) => handleCategoryChange(item.id, e.target.value)}
                        className="p-1 rounded border border-ink/20 text-[11px] font-medium bg-sand/10 focus:bg-paper max-w-[140px]"
                      >
                        {STANDARD_CATEGORIES.map((cat) => (
                          <option key={cat.key} value={cat.key}>
                            {cat.label}
                          </option>
                        ))}
                      </select>

                      <span
                        className={`font-mono font-bold text-xs ${
                          item.type === 'income' ? 'text-emerald-700' : 'text-ink'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}{formatINR(item.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="py-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="font-fraunces text-xl font-bold text-ink">
                Statement Imported Successfully!
              </h4>
              <p className="text-xs text-ink/75 max-w-sm mx-auto">
                Added <strong>{importedCount}</strong> verified transactions to your PennyPath ledger.
                All category overrides were saved to your personalized categorization engine.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-ink/15 bg-sand/10 flex items-center justify-between">
          {step === 'upload' ? (
            <div className="text-[11px] text-ink/60">
              CSV statements are parsed entirely offline on your device.
            </div>
          ) : step === 'reconcile' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="touch-target px-3.5 py-2 rounded-btn bg-sand/30 hover:bg-sand/60 text-xs font-semibold text-ink"
              >
                Back
              </button>
              <button
                type="button"
                disabled={isProcessing || selectedCount === 0}
                onClick={handleConfirmImport}
                className="touch-target px-5 py-2.5 rounded-btn bg-ink hover:bg-ink-light disabled:opacity-50 text-paper text-xs font-bold shadow-xs flex items-center gap-2"
              >
                {isProcessing ? (
                  <span>Importing...</span>
                ) : (
                  <>
                    <span>Import {selectedCount} Transactions</span>
                    <ArrowRight className="w-4 h-4 text-sky" />
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="touch-target w-full py-2.5 rounded-btn bg-ink text-paper text-xs font-bold"
            >
              Done & Return to Transactions
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
