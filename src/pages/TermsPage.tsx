import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ShieldAlert, FileText, CheckCircle, ArrowLeft, Languages } from 'lucide-react';

export const TermsPage: React.FC = () => {
  const { i18n } = useTranslation();
  const [lang, setLang] = useState<'en' | 'hi'>(i18n.language?.startsWith('hi') ? 'hi' : 'en');

  // This page carries its own EN/HI switch, so keep <html lang> honest for
  // screen readers while it is open, and restore the app language on exit.
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = i18n.language?.startsWith('hi') ? 'hi' : 'en';
    };
  }, [lang]);

  const isHindi = lang === 'hi';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pt-6 pb-16 px-4 animate-in fade-in duration-150">
      {/* Top Navigation & Language Switcher */}
      <div className="flex items-center justify-between pb-4 border-b border-ink/15">
        <Link
          to="/"
          className="touch-target inline-flex items-center gap-1.5 text-xs font-semibold text-ink/75 hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isHindi ? 'होम पर वापस जाएं' : 'Back to Home'}</span>
        </Link>

        <div className="flex items-center gap-1.5 bg-sand/30 p-1 rounded-full border border-ink/10">
          <Languages className="w-3.5 h-3.5 text-ink/60 ml-1.5" />
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`min-h-[44px] px-3 rounded-full text-xs font-bold transition-all ${
              !isHindi ? 'bg-ink text-paper shadow-2xs' : 'text-ink/70 hover:text-ink'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('hi')}
            className={`min-h-[44px] px-3 rounded-full text-xs font-bold transition-all ${
              isHindi ? 'bg-ink text-paper shadow-2xs' : 'text-ink/70 hover:text-ink'
            }`}
          >
            हिंदी
          </button>
        </div>
      </div>

      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-sand border border-ink/20 text-ink">
            {isHindi ? 'कानूनी नियम' : 'Legal Terms'}
          </span>
          <span className="text-xs text-ink/60">
            {isHindi ? 'संक्षिप्त एवं स्पष्ट' : 'Short & Plain English'}
          </span>
        </div>
        <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1">
          {isHindi ? 'नियम और शर्तें' : 'Terms of Service'}
        </h1>
        <p className="text-xs sm:text-sm text-ink/70 mt-1 max-w-2xl">
          {isHindi
            ? 'पेनीपाथ (PennyPath) का उपयोग करने से पहले कृपया इन सरल शर्तों को ध्यान से पढ़ें।'
            : 'Please read these concise terms before using the PennyPath application.'}
        </p>
      </div>

      {/* Main Terms Container */}
      <div className="space-y-4">
        {/* Core Notice Card */}
        <div className="p-4 rounded-card bg-amber-50/60 border border-amber-200 text-ink/85 space-y-2">
          <div className="flex items-center gap-2 text-accent font-bold text-sm">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              {isHindi
                ? 'महत्वपूर्ण अस्वीकरण (Disclaimer)'
                : 'Key Summary at a Glance'}
            </span>
          </div>
          <p className="text-xs leading-relaxed">
            {isHindi
              ? 'PennyPath एक शैक्षिक और व्यक्तिगत बजटिंग टूल है। यह ऐप "जैसा है" (as-is) आधार पर उपलब्ध कराया गया है। ऐप में दर्शाए गए सभी अनुमान, आंकड़े और स्कोर केवल मार्गदर्शन के लिए हैं, कोई वित्तीय गारंटी नहीं। PennyPath भुगतान नहीं करता, पैसा नहीं रखता, और यह सत्यापित नहीं करता कि कोई भुगतान हुआ है।'
              : 'PennyPath is an educational personal budgeting companion. The app is provided on an "as-is" basis. All figures, projections, and health scores are estimates, not guarantees. PennyPath does not process payments, hold money, or verify that any payment happened. You are solely responsible for your financial decisions.'}
          </p>
        </div>

        {/* Term 1: Provided As-Is */}
        <section className="p-5 rounded-card bg-paper border border-ink/15 space-y-2">
          <h2 className="font-fraunces font-bold text-lg text-ink flex items-center gap-2">
            <FileText className="w-4 h-4 text-accent" />
            <span>{isHindi ? '1. ऐप "जैसा है" (As-Is) उपलब्ध है' : '1. App Provided "As-Is"'}</span>
          </h2>
          <p className="text-xs text-ink/80 leading-relaxed">
            {isHindi
              ? 'PennyPath ऐप, इसके सिमुलेशन, कैलकुलेटर और सभी सुविधाएं बिना किसी प्रकार की प्रत्यक्ष या अप्रत्यक्ष वारंटी के "जैसी है" और "जैसी उपलब्ध है" के आधार पर प्रदान की जाती हैं। हम यह गारंटी नहीं देते कि ऐप त्रुटिहीन होगा या हर डिवाइस पर बिना रुकावट चलेगा।'
              : 'PennyPath, including its envelope budgeting algorithms, simulators, offline features, and calculators, is provided strictly on an "as-is" and "as-available" basis without warranties of any kind, whether express or implied. We do not warrant that operation will be uninterrupted or error-free.'}
          </p>
        </section>

        {/* Term 2: Estimates Not Guarantees */}
        <section className="p-5 rounded-card bg-paper border border-ink/15 space-y-2">
          <h2 className="font-fraunces font-bold text-lg text-ink flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-accent" />
            <span>{isHindi ? '2. आंकड़े अनुमान हैं, गारंटी नहीं' : '2. Estimates, Not Guarantees'}</span>
          </h2>
          <p className="text-xs text-ink/80 leading-relaxed">
            {isHindi
              ? 'ऐप में दिखाए जाने वाले सभी अनुमान (जैसे कि दैनिक सुरक्षित खर्च, वित्तीय स्वास्थ्य स्कोर, माह-अंत बचत अनुमान, एसआईपी रिटर्न, और महंगाई समायोजन) केवल गणितीय मॉडल और ऐतिहासिक संदर्भ पर आधारित अनुमान हैं। ये भविष्य के किसी भी वित्तीय परिणाम, लाभ या रिटर्न की गारंटी नहीं देते।'
              : 'All numerical projections, Safe-to-Spend limits, Financial Health Scores, month-end savings forecasts, compound interest simulations, and SIP figures generated by PennyPath are strictly educational estimates and mathematical heuristics. They do not constitute guarantees, promises, or forecasts of actual financial outcomes.'}
          </p>
        </section>

        {/* Term 3: User Responsible for Decisions */}
        <section className="p-5 rounded-card bg-paper border border-ink/15 space-y-2">
          <h2 className="font-fraunces font-bold text-lg text-ink flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-accent" />
            <span>{isHindi ? '3. उपयोगकर्ता अपने निर्णयों के लिए स्वयं उत्तरदायी है' : '3. User Solely Responsible for Decisions'}</span>
          </h2>
          <p className="text-xs text-ink/80 leading-relaxed">
            {isHindi
              ? 'PennyPath सेबी (SEBI) या आरबीआई (RBI) में पंजीकृत निवेश सलाहकार, ब्रोकर, या ऋणदाता नहीं है। आप अपने सभी वित्तीय, निवेश, व्यय और भुगतान संबंधी निर्णयों के लिए पूर्णतः स्वयं उत्तरदायी हैं। किसी भी बड़े वित्तीय फैसले या निवेश से पहले कृपया एक प्रमाणित पेशेवर वित्तीय सलाहकार से परामर्श करें।'
              : 'PennyPath is not a SEBI-registered investment adviser, research analyst, broker, portfolio manager, or RBI-regulated lending entity. You retain sole responsibility for every monetary choice, payment, budget allocation, and investment decision you make. Always consult a certified financial planner or registered adviser before making material financial commitments.'}
          </p>
        </section>

        {/* Term 4: Contact & Inquiries */}
        <section className="p-5 rounded-card bg-paper border border-ink/15 space-y-2">
          <h2 className="font-fraunces font-bold text-lg text-ink">
            {isHindi ? '4. संपर्क एवं प्रश्न' : '4. Inquiries & Contact'}
          </h2>
          <p className="text-xs text-ink/80 leading-relaxed">
            {isHindi
              ? 'इन शर्तों या ऐप के बारे में किसी भी प्रश्न के लिए, कृपया संपर्क करें: '
              : 'For questions regarding these terms or the application, please reach out at: '}
            <a
              href="mailto:CONTACT_EMAIL_HERE"
              className="inline-flex min-h-[44px] items-center font-mono text-accent underline font-semibold"
            >
              CONTACT_EMAIL_HERE
            </a>
          </p>
        </section>
      </div>

      {/* Footer Navigation Back to Privacy / Home */}
      <div className="pt-4 border-t border-ink/10 flex items-center justify-between text-xs text-ink/65">
        <Link to="/privacy" className="touch-target inline-flex items-center hover:text-ink underline">
          {isHindi ? 'गोपनीयता नीति (Privacy Policy)' : 'Privacy Policy'}
        </Link>
        <span>
          {isHindi ? 'अंतिम संशोधन: 2026' : 'Last updated: 2026'}
        </span>
      </div>
    </div>
  );
};

export default TermsPage;
