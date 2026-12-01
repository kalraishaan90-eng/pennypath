import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthContext';
import { Sparkles, LogOut } from 'lucide-react';

export const DemoChip: React.FC = () => {
  const { t } = useTranslation();
  const { isDemo, demoPersona, exitDemo } = useAuth();

  if (!isDemo || !demoPersona) {
    return null;
  }

  const personaName = t(`demo.${demoPersona}.name`);
  const personaRole = t(`demo.${demoPersona}.role`);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[4.75rem] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-40 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 sm:py-2.5 rounded-full bg-ink text-paper shadow-xl border-2 border-sand/40 max-w-[calc(100vw-1.5rem)] sm:max-w-md animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="flex h-2 w-2 sm:h-2.5 sm:w-2.5 relative shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 sm:h-2.5 sm:w-2.5 bg-sky"></span>
        </span>
        <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sand shrink-0" />
        <span className="text-[11px] sm:text-xs font-semibold tracking-wide truncate">
          {t('demo.chip_label')}:{' '}
          <strong className="text-sand-light">{personaName}</strong>{' '}
          <span className="hidden sm:inline">({personaRole})</span>
        </span>
      </div>

      <button
        type="button"
        onClick={exitDemo}
        className="touch-target inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-accent hover:bg-accent-light active:bg-accent-dark text-paper text-[11px] sm:text-xs font-bold transition-all shadow-xs shrink-0 whitespace-nowrap"
        aria-label={t('demo.exit_demo')}
      >
        <LogOut className="w-3.5 h-3.5 shrink-0" />
        <span>{t('demo.exit_demo')}</span>
      </button>
    </div>
  );
};
