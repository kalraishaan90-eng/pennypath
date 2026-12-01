import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './auth/AuthContext';
import { PitchProvider } from './context/PitchContext';
import { PWAProvider } from './context/PWAContext';
import { ToastProvider } from './ui/Toast';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AppContent } from './App';
import './index.css';
import './i18n';

// Sync initial reduced-motion preference before React paints so every route honours it.
try {
  const storedMotion = localStorage.getItem('pennypath_reduced_motion');
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shouldReduce = storedMotion === 'on' ? true : storedMotion === 'off' ? false : prefersReduced;
  document.documentElement.classList.toggle('reduce-motion', shouldReduce);
} catch {
  // storage blocked - CSS media query still handles OS preference
}

// Recover cleanly if a lazy-loaded route chunk 404s after a new deployment.
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      const lastReload = Number(sessionStorage.getItem('pennypath_chunk_reload') || '0');
      if (Date.now() - lastReload > 30_000 && navigator.onLine) {
        sessionStorage.setItem('pennypath_chunk_reload', String(Date.now()));
        window.location.reload();
      }
    } catch {
      // sessionStorage blocked
    }
  });
}

// Defer PWA service worker registration until well after initial paint so Workbox
// precaching never contends with critical-path CPU/network. Once registered, new
// deployments activate immediately and poll on tab visibility.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const scheduleSWRegistration = () => {
    window.setTimeout(() => {
      import('virtual:pwa-register')
        .then(({ registerSW }) => {
          const updateSW = registerSW({
            immediate: true,
            onNeedRefresh() {
              void updateSW(true);
            },
            onRegisteredSW(_swUrl, registration) {
              if (!registration) return;
              const checkUpdate = () => {
                if (!navigator.onLine) return;
                registration.update().catch(() => {});
              };
              document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') checkUpdate();
              });
              window.setInterval(checkUpdate, 60 * 60 * 1000);
            },
          });
        })
        .catch(() => {});
    }, 4500);
  };
  if (document.readyState === 'complete') {
    scheduleSWRegistration();
  } else {
    window.addEventListener('load', scheduleSWRegistration, { once: true });
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppProvider>
            <PitchProvider>
              <PWAProvider>
                <ToastProvider>
                  <AppContent />
                </ToastProvider>
              </PWAProvider>
            </PitchProvider>
          </AppProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
