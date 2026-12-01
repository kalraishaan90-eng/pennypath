import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { repository } from '../../repository';

/**
 * User-facing "Delete all my data" control.
 * Requires typing DELETE, then wipes every storage key the app uses
 * (real + demo namespaces, auth/guest flags, cached app data).
 */
export const DeleteAllDataSection: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setConfirmation('');
    setError(null);
  };

  const handleDelete = async () => {
    if (confirmation !== 'DELETE') return;
    setBusy(true);
    setError(null);
    try {
      await repository.deleteAllData?.();
      // Belt and braces: remove every key this app is known to write.
      try {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (
            key &&
            (key.startsWith('pennypath_') ||
              key.startsWith('pp_') ||
              key.startsWith('sb-') ||
              key.includes('pennypath'))
          ) {
            keys.push(key);
          }
        }
        keys.forEach((key) => localStorage.removeItem(key));
        sessionStorage.clear();
      } catch {
        // Storage may be disabled; the repository wipe is authoritative.
      }
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete data. Please try again.');
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="touch-target min-h-[44px] px-2.5 rounded-btn bg-paper border border-accent/30 text-accent hover:bg-accent/10 transition-colors font-semibold text-[11px] inline-flex items-center gap-1.5"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Delete all my data
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-data-title"
            className="bg-paper rounded-card border border-ink/20 shadow-xl p-6 max-w-md w-full space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <div>
                  <h3 id="delete-data-title" className="text-lg font-fraunces font-bold text-ink">
                    Delete all my data
                  </h3>
                  <p className="text-xs text-ink/70 mt-1">
                    This permanently removes your profile, expenses, budget plan, reminders, goals,
                    lesson progress and any demo sample data from this device. It cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={close}
                className="touch-target p-1.5 text-ink/60 hover:text-ink rounded-btn"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="delete-confirm-input" className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">
                Type DELETE to confirm
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                autoComplete="off"
                className="w-full px-3 py-2 rounded-btn border border-ink/25 bg-paper text-sm font-mono text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="DELETE"
              />
            </div>

            {error && <p className="text-xs text-accent font-semibold">{error}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="touch-target px-3.5 py-2 rounded-btn bg-sand/30 hover:bg-sand/60 text-ink text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={confirmation !== 'DELETE' || busy}
                className="touch-target px-4 py-2 rounded-btn bg-accent hover:bg-accent-dark text-paper text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {busy ? 'Deleting…' : 'Delete everything'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
