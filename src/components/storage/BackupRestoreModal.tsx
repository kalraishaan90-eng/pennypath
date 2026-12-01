import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  Undo2,
  FileText,
  ShieldCheck,
  X,
  FileCheck,
  Layers,
} from 'lucide-react';
import { storage } from '../../storage';
import type { ImportPreview } from '../../storage';
import { useApp } from '../../context/AppContext';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({ isOpen, onClose }) => {
  const { t, i18n } = useTranslation();
  const isHindi = i18n.language.startsWith('hi');
  const { refreshData } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileText, setSelectedFileText] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [canUndo, setCanUndo] = useState(() => storage.canUndo());

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPreview(null);

    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setErrorMsg(isHindi ? 'कृपया केवल .json बैकअप फ़ाइल चुनें।' : 'Please select a valid .json backup file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setSelectedFileText(content);
      const validation = storage.previewImport(content);
      if (!validation.isValid) {
        setErrorMsg(validation.error || 'Invalid backup structure.');
      } else {
        setPreview(validation);
      }
    };
    reader.onerror = () => {
      setErrorMsg(isHindi ? 'फ़ाइल पढ़ने में त्रुटि हुई।' : 'Failed to read backup file.');
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = async () => {
    if (!selectedFileText || !preview?.isValid) return;

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const result = await storage.importAll(selectedFileText);
      if (result.success) {
        await refreshData();
        setSuccessMsg(
          isHindi
            ? 'बैकअप सफलतापूर्वक रीस्टोर हो गया! आपकी पिछली स्थिति का स्नैपशॉट सहेजा गया है।'
            : 'Backup restored successfully! A safety snapshot was created, so you can Undo if needed.'
        );
        setPreview(null);
        setSelectedFileText(null);
        setCanUndo(true);
      } else {
        setErrorMsg(result.preview.error || 'Failed to import backup.');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUndo = async () => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const restored = await storage.restoreSnapshot();
      if (restored) {
        await refreshData();
        setSuccessMsg(
          isHindi
            ? 'पिछला बदलाव सफलतापूर्वक पूर्ववत (Undo) कर दिया गया।'
            : 'Successfully reverted to previous state via snapshot undo.'
        );
        setCanUndo(false);
      } else {
        setErrorMsg(isHindi ? 'कोई पूर्ववत स्नैपशॉट नहीं मिला।' : 'No snapshot found to undo.');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExport = async () => {
    setIsProcessing(true);
    try {
      await storage.downloadBackupFile();
      setSuccessMsg(isHindi ? 'बैकअप फ़ाइल डाउनलोड हो गई।' : 'Backup downloaded successfully.');
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
    >
      <div className="bg-paper border border-ink/20 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-fade-in text-ink">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-ink/10 bg-sand/15">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-ink text-paper">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 id="backup-modal-title" className="font-fraunces text-lg font-bold text-ink">
                {isHindi ? 'डेटा बैकअप एवं रीस्टोर' : 'Data Backup & Restore'}
              </h2>
              <p className="text-xs text-ink/70">
                {isHindi
                  ? 'स्थानीय डेटा आयात/निर्यात • सख्त सत्यापन • 1-क्लिक अनडू (Undo)'
                  : 'Local export & import • Strict schema validation • 1-click Undo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target p-1.5 rounded-lg text-ink/60 hover:text-ink hover:bg-ink/5 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs">
          {/* Notifications */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/20 text-accent flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed font-medium">{errorMsg}</div>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <div className="leading-relaxed font-medium">{successMsg}</div>
            </div>
          )}

          {/* Undo Banner if snapshot available */}
          {canUndo && (
            <div className="p-3.5 rounded-xl bg-sky/20 border border-sky text-ink flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Undo2 className="w-4 h-4 text-ink-80" />
                <span>
                  {isHindi
                    ? 'एक सुरक्षा स्नैपशॉट उपलब्ध है। क्या आप पिछली स्थिति पर लौटना चाहते हैं?'
                    : 'A safety snapshot is available from your last action.'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleUndo}
                disabled={isProcessing}
                className="touch-target px-3 py-1.5 rounded-lg bg-ink text-paper font-semibold hover:bg-ink/90 transition-colors shrink-0"
              >
                {isHindi ? 'पूर्ववत करें (Undo)' : 'Undo Action'}
              </button>
            </div>
          )}

          {/* Export Section */}
          <div className="p-4 rounded-xl border border-ink/15 bg-paper/60 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-ink flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-ink" />
                  <span>{isHindi ? '1. वर्तमान डेटा का बैकअप लें' : '1. Export Financial Backup'}</span>
                </h3>
                <p className="text-ink/70 text-[11px] mt-0.5">
                  {isHindi
                    ? 'सभी लेन-देन, लिफाफे और लक्ष्यों की एक पूर्ण .json फ़ाइल डाउनलोड करें (अधिकतम 2 MB सुरक्षित)।'
                    : 'Download a clean, structured JSON file of your local ledger for safekeeping or moving to another device.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExport}
                disabled={isProcessing}
                className="touch-target px-3.5 py-2 rounded-xl bg-ink text-paper font-bold hover:bg-ink/90 transition-colors shadow-xs flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isHindi ? 'डाउनलोड करें' : 'Download Backup'}</span>
              </button>
            </div>
          </div>

          {/* Import Section */}
          <div className="p-4 rounded-xl border border-ink/15 bg-paper/60 space-y-3">
            <div>
              <h3 className="font-bold text-sm text-ink flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-ink" />
                <span>{isHindi ? '2. बैकअप फ़ाइल से रीस्टोर करें' : '2. Restore From Backup'}</span>
              </h3>
              <p className="text-ink/70 text-[11px] mt-0.5">
                {isHindi
                  ? 'सख्त सत्यापन: अज्ञात या भ्रष्ट डेटा को खारिज किया जाता है। रीस्टोर करने से पहले सुरक्षा स्नैपशॉट लिया जाएगा।'
                  : 'Select a PennyPath .json backup (max 2 MB). We validate the schema and show a preview before applying.'}
              </p>
            </div>

            <input
              type="file"
              aria-label={isHindi ? 'JSON बैकअप फ़ाइल चुनें' : 'Choose JSON backup file'}
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".json"
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-ink/25 hover:border-ink/50 bg-sand/10 hover:bg-sand/20 transition-colors text-center font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-ink/70" />
              <span>{isHindi ? 'JSON बैकअप फ़ाइल चुनें (अधिकतम 2 MB)' : 'Choose .json Backup File (Max 2 MB)'}</span>
            </button>

            {/* Preview Card */}
            {preview && preview.isValid && (
              <div className="mt-3 p-4 rounded-xl bg-sand/25 border border-sand space-y-3 animate-fade-in">
                <div className="flex items-center justify-between border-b border-ink/10 pb-2">
                  <span className="font-bold text-ink flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-emerald-700" />
                    <span>{isHindi ? 'बैकअप पूर्वावलोकन' : 'Backup Summary Preview'}</span>
                  </span>
                  <span className="text-[10px] uppercase font-semibold tracking-wider text-ink/60">
                    Schema v{preview.schemaVersion || 1}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                  <div className="p-2 rounded bg-paper/80 border border-ink/10">
                    <span className="text-ink/60 block">{isHindi ? 'प्रोफ़ाइल' : 'Profile'}:</span>
                    <span className="font-bold text-ink">{preview.profileName || 'User'}</span>
                  </div>
                  <div className="p-2 rounded bg-paper/80 border border-ink/10">
                    <span className="text-ink/60 block">{isHindi ? 'लेन-देन' : 'Transactions'}:</span>
                    <span className="font-bold text-ink">{preview.transactionCount}</span>
                  </div>
                  <div className="p-2 rounded bg-paper/80 border border-ink/10">
                    <span className="text-ink/60 block">{isHindi ? 'बजट लिफाफे' : 'Envelopes'}:</span>
                    <span className="font-bold text-ink">{preview.envelopeCount}</span>
                  </div>
                  <div className="p-2 rounded bg-paper/80 border border-ink/10">
                    <span className="text-ink/60 block">{isHindi ? 'बचत लक्ष्य' : 'Goals'}:</span>
                    <span className="font-bold text-ink">{preview.goalCount}</span>
                  </div>
                  <div className="p-2 rounded bg-paper/80 border border-ink/10">
                    <span className="text-ink/60 block">{isHindi ? 'आगामी देय' : 'Reminders'}:</span>
                    <span className="font-bold text-ink">{preview.reminderCount}</span>
                  </div>
                  <div className="p-2 rounded bg-paper/80 border border-ink/10">
                    <span className="text-ink/60 block">{isHindi ? 'तारीख' : 'Exported'}:</span>
                    <span className="font-bold text-ink">
                      {preview.exportedAt ? preview.exportedAt.slice(0, 10) : 'Recent'}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-sand/40 text-[11px] text-ink/80 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
                  <span>
                    {isHindi
                      ? 'सुरक्षा नोट: रीस्टोर करने से पहले आपके मौजूदा डेटा का एक ऑटो-स्नैपशॉट लिया जाएगा।'
                      : 'Safety Note: Your current state will be preserved in a safety snapshot, enabling 1-click Undo.'}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      setSelectedFileText(null);
                    }}
                    className="touch-target px-3 py-1.5 rounded-lg border border-ink/20 text-ink hover:bg-ink/5 font-medium"
                  >
                    {isHindi ? 'रद्द करें' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmRestore}
                    disabled={isProcessing}
                    className="touch-target px-4 py-1.5 rounded-lg bg-accent text-paper font-bold hover:bg-accent/90 transition-colors shadow-xs"
                  >
                    {isProcessing
                      ? isHindi ? 'रीस्टोर हो रहा है...' : 'Restoring...'
                      : isHindi ? 'बैकअप रीस्टोर करें' : 'Confirm & Restore'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 bg-sand/15 border-t border-ink/10 flex items-center justify-between text-[11px] text-ink/70">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>{isHindi ? '100% ऑन-डिवाइस सुरक्षित' : '100% On-Device Privacy Guaranteed'}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="touch-target px-3 py-1.5 rounded-md bg-ink/10 hover:bg-ink/15 text-ink font-medium"
          >
            {isHindi ? 'बंद करें' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
