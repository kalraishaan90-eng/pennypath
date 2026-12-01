import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enBoot from 'virtual:en-boot';

const isTestEnv = import.meta.env.MODE === 'test';
const initialLang = (() => {
  try {
    const stored = localStorage.getItem('pennypath_lang');
    if (stored === 'hi') return 'hi';
  } catch {
    // storage blocked - fall back to English
  }
  return 'en';
})();

// Keep Hindi locale & Devanagari fonts dynamically chunked in production so English visitors
// don't parse 100 KB of Hindi strings on critical-path boot. Load synchronously in tests.
const ensureDevanagariFonts = () => {
  if (!isTestEnv) {
    void import('../styles/devanagari.css');
  }
};

if (initialLang === 'hi') {
  ensureDevanagariFonts();
}

let fullEnPromise: Promise<void> | null = null;
export function ensureFullEnLocale(): Promise<void> {
  if (isTestEnv) return Promise.resolve();
  if (!fullEnPromise) {
    fullEnPromise = import('./locales/en.json')
      .then((mod) => {
        i18n.addResourceBundle('en', 'translation', mod.default, true, true);
      })
      .catch(() => {
        fullEnPromise = null;
      });
  }
  return fullEnPromise;
}

const lazyLocaleBackend = {
  type: 'backend' as const,
  init() {},
  read(language: string, _namespace: string, callback: (err: unknown, data: unknown) => void) {
    if (language === 'en') {
      import('./locales/en.json')
        .then((mod) => callback(null, mod.default))
        .catch(() => callback(null, enBoot));
      return;
    }
    if (language === 'hi') {
      ensureDevanagariFonts();
      import('./locales/hi.json')
        .then((mod) => callback(null, mod.default))
        .catch((err) => callback(err, null));
      return;
    }
    callback(null, enBoot);
  },
};

if (isTestEnv) {
  // In unit tests, load both locales synchronously so assertions never race.
  const eagerLocales = import.meta.glob('./locales/*.json', { eager: true }) as Record<
    string,
    { default: Record<string, unknown> }
  >;
  const en = eagerLocales['./locales/en.json']?.default || enBoot;
  const hi = eagerLocales['./locales/hi.json']?.default || {};
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
    },
    lng: initialLang,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
} else {
  i18n
    .use(lazyLocaleBackend)
    .use(initReactI18next)
    .init({
      partialBundledLanguages: true,
      resources: {
        en: { translation: enBoot },
      },
      lng: initialLang,
      fallbackLng: 'en',
      react: { useSuspense: false },
      interpolation: {
        escapeValue: false, // React already escapes values
      },
    });
}

/**
 * Keep the document language attribute in sync with the UI language. This is
 * what switches the Devanagari font stack in index.css and what screen readers
 * use to pick a pronunciation.
 */
function syncDocumentLang(lng: string | undefined) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lng && lng.startsWith('hi') ? 'hi' : 'en';
}

syncDocumentLang(i18n.language);
i18n.on('languageChanged', syncDocumentLang);

export default i18n;
