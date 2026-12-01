import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Wallet,
  Globe,
  Coins,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { usePitch } from '../context/PitchContext';
import { StorageInMemoryBanner } from './common/StorageInMemoryBanner';
import { isKeepDemoMode } from '../utils/clock';

interface LandingPageProps {
  onGetStarted: () => void;
  onTryDemo: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  onTryDemo,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language.startsWith('hi') ? 'hi' : 'en';
  const { handleLogoTap } = usePitch();

  const toggleLanguage = () => {
    const next = currentLang === 'en' ? 'hi' : 'en';
    i18n.changeLanguage(next);
    try {
      localStorage.setItem('pennypath_lang', next);
    } catch {
      // storage blocked - choice remains active for this session
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col selection:bg-sand selection:text-ink">
      {/* Top Signature Awning Stripe Banner */}
      <div className="awning-stripe-banner sticky top-0 z-50 shadow-xs" />

      {/* Storage Fallback In-Memory Banner (Shown when IndexedDB blocked/restricted) */}
      <StorageInMemoryBanner />

      {/* Navigation Header */}
      <header className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-3.5 sm:py-6 flex items-center justify-between gap-2 border-b border-ink/10 min-w-0">
        <button
          type="button"
          onClick={handleLogoTap}
          className="touch-target flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer min-w-0 shrink"
          title="Pennypath (5 taps toggles Pitch Mode)"
        >
          <div aria-hidden="true" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-ink text-paper font-fraunces text-xl sm:text-2xl font-bold flex items-center justify-center shadow-md shrink-0">
            ₹
          </div>
          <div className="min-w-0">
            <span className="font-fraunces text-xl sm:text-3xl font-bold text-ink tracking-tight block leading-none truncate">
              Pennypath
            </span>
            <span className="text-[10px] tracking-widest uppercase font-semibold text-accent block mt-0.5">
              Bharat Edition
            </span>
          </div>
        </button>

        {/* Language Toggle & Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="touch-target px-2.5 sm:px-3 py-1.5 rounded-btn border border-ink/30 hover:border-ink bg-paper text-xs font-bold text-ink flex items-center gap-1.5 transition-colors shadow-xs whitespace-nowrap"
            aria-label="Toggle language"
          >
            <Globe className="w-3.5 h-3.5 text-ink/70 shrink-0" />
            <span>{currentLang === 'en' ? 'हिन्दी (HI)' : 'English (EN)'}</span>
          </button>

          {isKeepDemoMode() && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onTryDemo}
              leftIcon={<Sparkles className="w-4 h-4 text-accent" />}
              className="hidden sm:inline-flex"
            >
              {t('landing.try_demo')}
            </Button>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col items-center text-center">
        {/* Awning Badge */}
        <div className="mb-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-sand-dark bg-sand/20 text-ink text-xs font-bold shadow-xs">
          <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
          <span>Personal Finance for Indian Realities</span>
        </div>

        {/* Logo & Headline */}
        <h1 className="font-fraunces text-4xl sm:text-6xl lg:text-7xl font-bold text-ink tracking-tight leading-[1.08] max-w-3xl">
          Pennypath
        </h1>

        {/* Tagline */}
        <p className="font-fraunces text-2xl sm:text-4xl font-semibold text-accent mt-3 italic tracking-tight">
          "{t('landing.tagline')}"
        </p>

        {/* Subtitle */}
        <p className="text-sm sm:text-lg text-ink/75 max-w-2xl mt-4 sm:mt-6 leading-relaxed">
          {t('landing.subheading')}
        </p>

        {/* Primary CTA Buttons */}
        <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={onGetStarted}
            rightIcon={<ArrowRight className="w-5 h-5" />}
            className="w-full sm:w-auto px-8 py-4 text-base font-bold shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            {t('landing.get_started')}
          </Button>

          {isKeepDemoMode() && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onTryDemo}
              leftIcon={<Sparkles className="w-5 h-5 text-accent" />}
              className="w-full sm:w-auto px-6 py-4 text-base font-bold border-2 hover:bg-sand/20 transition-all"
            >
              {t('landing.try_demo')}
            </Button>
          )}
        </div>

        {/* Feature Cards Grid */}
        <div className="mt-16 sm:mt-20 grid grid-cols-1 sm:grid-cols-3 gap-6 w-full text-left">
          <div className="p-5 rounded-card border-2 border-ink/15 bg-paper/80 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-ink text-paper flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="font-fraunces text-base font-bold text-ink">
              {t('landing.features.offline')}
            </h2>
            <p className="text-xs sm:text-sm text-ink/70 leading-relaxed">
              {t('landing.features.offline_desc')}
            </p>
          </div>

          <div className="p-5 rounded-card border-2 border-ink/15 bg-paper/80 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-accent text-paper flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <h2 className="font-fraunces text-base font-bold text-ink">
              {t('landing.features.envelopes')}
            </h2>
            <p className="text-xs sm:text-sm text-ink/70 leading-relaxed">
              {t('landing.features.envelopes_desc')}
            </p>
          </div>

          <div className="p-5 rounded-card border-2 border-ink/15 bg-paper/80 shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-sand-dark text-ink-dark flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <h2 className="font-fraunces text-base font-bold text-ink">
              {t('landing.features.privacy')}
            </h2>
            <p className="text-xs sm:text-sm text-ink/70 leading-relaxed">
              {t('landing.features.privacy_desc')}
            </p>
          </div>
        </div>

        {/* 3 Personas Banner Preview (Demo builds only) */}
        {isKeepDemoMode() && (
          <div className="mt-12 w-full p-4 sm:p-6 rounded-card border border-ink/15 bg-sand/15 text-left flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-fraunces text-base font-bold text-ink">
                Tailored for 3 distinct personas:
              </h3>
              <p className="text-xs sm:text-sm text-ink/75 mt-0.5">
                Arjun (First-job Earner, ₹38k) • Meena (Homemaker, ₹55k) • Aarav (Student, ₹12k)
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onTryDemo}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Try demo with sample data
            </Button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-ink/10 py-6 text-center text-xs text-ink/60 space-y-2">
        <p>Pennypath • Bharat Personal Finance PWA • Fully Offline</p>
        <div className="flex items-center justify-center gap-4 text-[11px] text-ink/75 flex-wrap">
          <Link to="/privacy" className="hover:text-ink underline">
            Privacy Policy
          </Link>
          <span>•</span>
          <Link to="/terms" className="hover:text-ink underline">
            Terms of Service
          </Link>
          <span>•</span>
          <a href="mailto:CONTACT_EMAIL_HERE" className="hover:text-ink font-mono text-accent underline">
            CONTACT_EMAIL_HERE
          </a>
        </div>
      </footer>
    </div>
  );
};
