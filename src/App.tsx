import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { useApp } from './context/AppContext';
import { usePitch } from './context/PitchContext';
import { LandingPage } from './components/LandingPage';
import { ScreenLoadingSkeleton } from './components/common/ScreenLoadingSkeleton';
import { PWAInstallBanner } from './components/common/PWAInstallBanner';
import { ensureFullEnLocale } from './i18n';
import { isKeepDemoMode } from './utils/clock';

const lazyWithEn = <T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) => React.lazy(() => Promise.all([loader(), ensureFullEnLocale()]).then(([m]) => m));

// Lazy-load shell, authenticated screens, secondary routes, and modals
const AppShell = lazyWithEn(() =>
  import('./layouts/AppShell').then((m) => ({ default: m.AppShell }))
);
const HomePage = lazyWithEn(() =>
  import('./pages/Home').then((m) => ({ default: m.HomePage }))
);
const DemoChip = lazyWithEn(() =>
  import('./components/DemoChip').then((m) => ({ default: m.DemoChip }))
);
const AboutPage = lazyWithEn(() =>
  import('./pages/About').then((m) => ({ default: m.AboutPage }))
);
const HealthPage = lazyWithEn(() =>
  import('./pages/HealthPage').then((m) => ({ default: m.HealthPage }))
);
const AuthModal = lazyWithEn(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const DemoPickerModal = lazyWithEn(() =>
  import('./components/DemoPickerModal').then((m) => ({ default: m.DemoPickerModal }))
);
const OnboardingWizard = lazyWithEn(() =>
  import('./components/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard }))
);
const AddPage = lazyWithEn(() =>
  import('./pages/Stubs').then((m) => ({ default: m.AddPage }))
);
const DemoGuidePanel = lazyWithEn(() =>
  import('./components/pitch/DemoGuidePanel').then((m) => ({ default: m.DemoGuidePanel }))
);
const BudgetScreen = lazyWithEn(() =>
  import('./components/BudgetScreen').then((m) => ({ default: m.BudgetScreen }))
);
const GoalsScreen = lazyWithEn(() =>
  import('./components/GoalsScreen').then((m) => ({ default: m.GoalsScreen }))
);
const CalculatorsScreen = lazyWithEn(() =>
  import('./components/CalculatorsScreen').then((m) => ({ default: m.CalculatorsScreen }))
);
const InvestLabScreen = lazyWithEn(() =>
  import('./components/InvestLabScreen').then((m) => ({ default: m.InvestLabScreen }))
);
const MicroLessonsScreen = lazyWithEn(() =>
  import('./components/MicroLessonsScreen').then((m) => ({ default: m.MicroLessonsScreen }))
);
const RemindersScreen = lazyWithEn(() =>
  import('./components/RemindersScreen').then((m) => ({ default: m.RemindersScreen }))
);
const InsightsScreen = lazyWithEn(() =>
  import('./components/insights/InsightsScreen').then((m) => ({ default: m.InsightsScreen }))
);
const UpiPaymentPage = lazyWithEn(() =>
  import('./pages/UpiPaymentPage').then((m) => ({ default: m.UpiPaymentPage }))
);
const ConnectedAccountsPage = lazyWithEn(() =>
  import('./pages/ConnectedAccountsPage').then((m) => ({ default: m.ConnectedAccountsPage }))
);
const PrivacyCenterPage = lazyWithEn(() =>
  import('./pages/PrivacyCenterPage').then((m) => ({ default: m.PrivacyCenterPage }))
);
const TermsPage = lazyWithEn(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
export const AppContent: React.FC = () => {
  const location = useLocation();
  const { isAuthenticated, isOnboarded, isDemo, startDemo, isHydrated } = useAuth();
  const { refreshData } = useApp();
  const { isPitchMode, setIsPitchMode } = usePitch();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showDemoPicker, setShowDemoPicker] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // If visiting /pitch directly in demo-enabled builds, ensure pitch mode and demo are activated
  useEffect(() => {
    if (location.pathname === '/pitch' && isKeepDemoMode()) {
      setIsPitchMode(true);
      if (!isDemo) {
        startDemo('arjun').then(() => refreshData());
      }
    }
  }, [location.pathname, isDemo, setIsPitchMode, startDemo, refreshData]);

  // Route /health is accessible regardless of authentication or demo status
  if (location.pathname === '/health') {
    return (
      <React.Suspense fallback={<ScreenLoadingSkeleton />}>
        <HealthPage />
      </React.Suspense>
    );
  }

  // Route /about is always accessible
  if (location.pathname === '/about') {
    return (
      <React.Suspense fallback={<ScreenLoadingSkeleton />}>
        <AboutPage />
      </React.Suspense>
    );
  }

  // Route /privacy is always accessible
  if (location.pathname === '/privacy') {
    return (
      <React.Suspense fallback={<ScreenLoadingSkeleton />}>
        <div className="min-h-screen bg-paper text-ink p-4 sm:p-6 max-w-6xl mx-auto">
          <PrivacyCenterPage />
        </div>
      </React.Suspense>
    );
  }

  // Route /terms is always accessible
  if (location.pathname === '/terms') {
    return (
      <React.Suspense fallback={<ScreenLoadingSkeleton />}>
        <div className="min-h-screen bg-paper text-ink p-4 sm:p-6 max-w-6xl mx-auto">
          <TermsPage />
        </div>
      </React.Suspense>
    );
  }

  // Wait for the on-device session to hydrate before choosing a screen, so a
  // signed-in user never sees the landing page flash on reload.
  if (!isHydrated) {
    return <ScreenLoadingSkeleton />;
  }

  // If in onboarding wizard flow (and not in pitch mode)
  if (
    !isPitchMode &&
    location.pathname !== '/pitch' &&
    location.pathname !== '/about' &&
    location.pathname !== '/privacy' &&
    location.pathname !== '/terms' &&
    (showOnboarding || (isAuthenticated && !isOnboarded && !isDemo))
  ) {
    return (
      <div className="min-h-screen bg-paper text-ink p-4 sm:p-6 flex flex-col justify-center">
        <React.Suspense fallback={<ScreenLoadingSkeleton />}>
          <OnboardingWizard
            onComplete={async () => {
              setShowOnboarding(false);
              await refreshData();
            }}
            onCancel={() => {
              setShowOnboarding(false);
            }}
          />
        </React.Suspense>
        <PWAInstallBanner />
      </div>
    );
  }

  // If user is not yet logged in / authenticated and not in demo (and not in pitch mode)
  if (
    !isAuthenticated &&
    !isDemo &&
    !isOnboarded &&
    !isPitchMode &&
    location.pathname !== '/pitch' &&
    location.pathname !== '/about' &&
    location.pathname !== '/privacy'
  ) {
    return (
      <>
        <LandingPage
          onGetStarted={() => setShowAuthModal(true)}
          onTryDemo={() => setShowDemoPicker(true)}
        />

        {(showAuthModal || showDemoPicker) && (
          <React.Suspense fallback={null}>
            {showAuthModal && (
              <AuthModal
                isOpen={showAuthModal}
                onClose={() => setShowAuthModal(false)}
                onAuthSuccess={() => {
                  setShowAuthModal(false);
                  setShowOnboarding(true);
                }}
                onOpenDemo={() => {
                  setShowAuthModal(false);
                  setShowDemoPicker(true);
                }}
              />
            )}

            {showDemoPicker && (
              <DemoPickerModal
                isOpen={showDemoPicker}
                onClose={() => setShowDemoPicker(false)}
                onSelectSuccess={async () => {
                  setShowDemoPicker(false);
                  await refreshData();
                }}
              />
            )}
          </React.Suspense>
        )}

        <PWAInstallBanner />
      </>
    );
  }

  // Authenticated, Demo Active, or Pitch Mode Active: Render Main Application Shell
  return (
    <div className="relative min-h-screen bg-paper text-ink">
      <React.Suspense fallback={<ScreenLoadingSkeleton />}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route
              index
              element={
                <HomePage
                  onStartOnboarding={() => setShowOnboarding(true)}
                  onOpenDemo={() => setShowDemoPicker(true)}
                />
              }
            />
            <Route
              path="pitch"
              element={
                <HomePage
                  onStartOnboarding={() => setShowOnboarding(true)}
                  onOpenDemo={() => setShowDemoPicker(true)}
                />
              }
            />
            <Route path="plan" element={<BudgetScreen />} />
            <Route path="reminders" element={<RemindersScreen />} />
            <Route path="insights" element={<InsightsScreen />} />
            <Route path="insights/health" element={<InsightsScreen defaultTab="health" />} />
            <Route path="reports" element={<InsightsScreen defaultTab="reports" />} />
            <Route path="add" element={<AddPage />} />
            <Route path="invest" element={<InvestLabScreen />} />
            <Route path="pay" element={<UpiPaymentPage />} />
            <Route path="connected-accounts" element={<ConnectedAccountsPage />} />
            <Route path="accounts" element={<ConnectedAccountsPage />} />
            <Route path="privacy" element={<PrivacyCenterPage />} />
            <Route path="terms" element={<TermsPage />} />
            <Route path="more" element={<GoalsScreen />} />
            <Route path="calculators" element={<CalculatorsScreen />} />
            <Route path="lessons" element={<MicroLessonsScreen />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="design" element={<Navigate to="/" replace />} />
            <Route path="*"
              element={<Navigate to="/" replace />}
            />
          </Route>
        </Routes>
      </React.Suspense>

      {/* Floating Demo Guide Panel for 5-Minute Pitch Mode & Demo Chip */}
      <React.Suspense fallback={null}>
        <DemoGuidePanel />
        <DemoChip />
      </React.Suspense>

      {/* PWA Install Banner (only appears after first successful user action) */}
      <PWAInstallBanner />

      {/* Modals accessible from inside the app if needed */}
      <React.Suspense fallback={null}>
        <DemoPickerModal
          isOpen={showDemoPicker}
          onClose={() => setShowDemoPicker(false)}
          onSelectSuccess={async () => {
            setShowDemoPicker(false);
            await refreshData();
          }}
        />
      </React.Suspense>
    </div>
  );
};
