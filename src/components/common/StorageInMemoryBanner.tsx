import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, Download, X, HardDrive } from 'lucide-react';
import { storage } from '../../storage';
import type { StorageStatus } from '../../storage';

export const StorageInMemoryBanner: React.FC = () => {
  const { t } = useTranslation();
  const [status, setStatus] = useState<StorageStatus>(() => storage.getStorageStatus());
  const [dismissed, setDismissed] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const unsubscribe = storage.subscribeStorageStatus((newStatus) => {
      setStatus(newStatus);
    });
    return unsubscribe;
  }, []);

  if (!status.isInMemory || dismissed) {
    return null;
  }

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await storage.downloadBackupFile();
    } catch (e) {
      console.error('Export from in-memory session failed:', e);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      role="alert"
      aria-live="polite"
      className="bg-sand/30 border-b border-sand text-ink px-4 py-2.5 sm:px-6 transition-all duration-200"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5">
          <div className="p-1 rounded bg-sand/50 text-ink-70 shrink-0">
            <HardDrive className="w-4 h-4 text-ink-70" />
          </div>
          <div>
            <span className="font-semibold text-ink">
              {t('storage.in_memory_title', 'In-Memory Session Active')} —{' '}
            </span>
            <span className="text-ink-70">
              {t(
                'storage.in_memory_desc',
                'Device storage is restricted or unavailable (e.g. private browsing or security policy). PennyPath is running safely in an in-memory session. Your data will not persist once this tab is closed.'
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-ink text-paper hover:bg-ink/90 transition-colors shadow-xs"
            title="Download backup file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? t('common.exporting', 'Exporting...') : t('storage.export_backup', 'Export Backup')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="touch-target p-1.5 text-ink/75 hover:text-ink rounded transition-colors"
            title={t('common.dismiss', 'Dismiss')}
            aria-label={t('common.dismiss', 'Dismiss')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
