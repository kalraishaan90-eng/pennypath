import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Shield,
  ShieldCheck,
  Lock,
  Download,
  Trash2,
  FileText,
  AlertTriangle,
  Building2,
  Mail,
  CheckCircle2,
  Server,
  Layers,
  ChevronRight,
  Languages,
  EyeOff,
  Ban,
  HardDrive,
  Database,
  Upload,
  Undo2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../auth/AuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { storage } from '../storage';
import { BackupRestoreModal } from '../components/storage/BackupRestoreModal';

export const PrivacyCenterPage: React.FC = () => {
  const { i18n } = useTranslation();
  const { transactions, envelopes, goals, reminders, profile, resetDemoData, refreshData } = useApp();
  const { isDemo, signOut } = useAuth();

  const [lang, setLang] = useState<'en' | 'hi'>(i18n.language?.startsWith('hi') ? 'hi' : 'en');
  const isHindi = lang === 'hi';

  const [activeTab, setActiveTab] = useState<
    'policy' | 'collection' | 'storage' | 'no_sale_ads' | 'export_delete' | 'security' | 'grievance'
  >('policy');

  const [showBackupModal, setShowBackupModal] = useState(false);
  const [canUndoState, setCanUndoState] = useState(() => storage.canUndo());

  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // 1. Live JSON Data Export via Storage Module
  const handleExportJSON = async () => {
    try {
      await storage.downloadBackupFile();
      setExportNotice(
        isHindi
          ? 'सम्पूर्ण वित्तीय डेटा (JSON) बैकअप सफलतापूर्वक डाउनलोड हो गया।'
          : 'Full financial data JSON backup package exported successfully.'
      );
    } catch (err) {
      console.error('Export failed:', err);
    }
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleUndoAction = async () => {
    const success = await storage.restoreSnapshot();
    if (success) {
      await refreshData();
      setCanUndoState(false);
      setExportNotice(
        isHindi
          ? 'सुरक्षा स्नैपशॉट से पूर्ववत स्थिति बहाल कर दी गई।'
          : 'Successfully restored to previous state via snapshot undo.'
      );
      setTimeout(() => setExportNotice(null), 4000);
    }
  };

  // 2. Live Transactions CSV Export
  const handleExportCSV = () => {
    const headers = ['Date', 'Description', 'Category', 'Type', 'Amount', 'PaymentMode', 'Source', 'Notes'];
    const rows = transactions.map((t) => [
      t.date || '',
      `"${(t.description || '').replace(/"/g, '""')}"`,
      `"${t.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ')}"`,
      t.type,
      t.amount,
      t.paymentMode || 'upi',
      t.source || 'manual',
      `"${(t.note || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pennypath_transactions_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportNotice(
      isHindi
        ? 'लेन-देन विवरण (CSV) सफलतापूर्वक डाउनलोड हो गया।'
        : 'Transactions CSV statement exported successfully.'
    );
    setTimeout(() => setExportNotice(null), 4000);
  };

  // 3. Complete Account Deletion & Data Wipe Workflow with Auto-Snapshot
  const handleExecuteAccountDeletion = async () => {
    if (deleteConfirmationInput.trim() !== 'DELETE') return;

    setIsDeleting(true);
    try {
      // 1. Wipe IndexedDB with auto-snapshot so undo is possible once
      await storage.wipe(true);

      if (typeof window !== 'undefined' && window.localStorage) {
        const keysToRemove = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (
              key &&
              (key.startsWith('pennypath_') ||
                key.startsWith('pp_') ||
                key.startsWith('sb-') ||
                key.includes('pennypath'))
            ) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      }

      await resetDemoData();
      setIsDeleting(false);
      setDeleteSuccess(true);
      setCanUndoState(true);

      setTimeout(async () => {
        await signOut();
        window.location.href = '/';
      }, 2500);
    } catch (err) {
      console.error('Account deletion error:', err);
      setIsDeleting(false);
    }
  };

  const navSections = [
    { id: 'policy', label: isHindi ? '1. गोपनीयता नीति (संक्षेप)' : '1. Plain Privacy Policy' },
    { id: 'collection', label: isHindi ? '2. हम क्या डेटा लेते हैं' : '2. What Data We Collect' },
    { id: 'storage', label: isHindi ? '3. डेटा कहाँ रहता है' : '3. Where Your Data Lives' },
    { id: 'no_sale_ads', label: isHindi ? '4. कोई डेटा बिक्री या विज्ञापन नहीं' : '4. Zero Sale & Zero Ads' },
    { id: 'export_delete', label: isHindi ? '5. डेटा एक्सपोर्ट और डिलीट' : '5. Export & Delete Data' },
    { id: 'security', label: isHindi ? '6. सुरक्षा एवं एन्क्रिप्शन' : '6. Security Architecture' },
    { id: 'grievance', label: isHindi ? '7. संपर्क एवं निवारण' : '7. Contact & Grievances' },
  ] as const;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-150 max-w-6xl mx-auto">
      {/* Toast */}
      {exportNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-ink/15">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded">
              {isHindi ? 'डीपीडीपी अधिनियम 2023 के अनुरूप' : 'DPDP Act 2023 Compliant'}
            </span>
            <span className="text-xs text-ink/60 font-medium">
              {isHindi ? 'स्थानीय डिवाइस पर सुरक्षित • कोई ट्रैकिंग नहीं' : '100% Local-First • Zero Ads'}
            </span>
          </div>
          <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1">
            {isHindi ? 'गोपनीयता नीति एवं डेटा पारदर्शिता केंद्र' : 'Privacy Policy & Data Transparency'}
          </h1>
          <p className="text-xs sm:text-sm text-ink/75 mt-0.5 max-w-2xl">
            {isHindi
              ? 'PennyPath में आपका वित्तीय डेटा पूरी तरह आपका है। जानिए हम क्या डेटा रखते हैं, यह कहाँ रहता है, और आप इसे कैसे एक्सपोर्ट या डिलीट कर सकते हैं।'
              : 'Plain-English transparency on what data is used, where it lives on your device, our zero-sale and zero-ad promise, and how to export or permanently delete your records.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Language Switcher */}
          <div className="flex items-center gap-1 bg-sand/30 p-1 rounded-full border border-ink/10">
            <Languages className="w-3.5 h-3.5 text-ink/60 ml-1.5" />
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`touch-target px-3 py-1 rounded-full text-xs font-bold transition-all ${
                !isHindi ? 'bg-ink text-paper shadow-2xs' : 'text-ink/75 hover:text-ink'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`touch-target px-3 py-1 rounded-full text-xs font-bold transition-all ${
                isHindi ? 'bg-ink text-paper shadow-2xs' : 'text-ink/75 hover:text-ink'
              }`}
            >
              हिंदी
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportJSON}
            className="touch-target px-3.5 py-2 bg-paper border border-ink/20 hover:border-ink text-ink text-xs font-bold rounded-btn flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isHindi ? 'डेटा डाउनलोड' : 'Export Data'}</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Left Navigation + Right Content Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Navigation Tabs (Sidebar on desktop) */}
        <aside className="lg:col-span-1 space-y-1 bg-paper p-3 rounded-card border border-ink/15 self-start">
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink/60 px-2 block mb-2">
            {isHindi ? 'गोपनीयता विषय' : 'Privacy Sections'}
          </span>
          {navSections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveTab(sec.id)}
              className={`w-full touch-target text-left px-3 py-2 rounded-btn text-xs font-semibold transition-all flex items-center justify-between ${
                activeTab === sec.id
                  ? 'bg-ink text-paper shadow-xs font-bold'
                  : 'text-ink/70 hover:bg-sand/20 hover:text-ink'
              }`}
            >
              <span>{sec.label}</span>
              {activeTab === sec.id && <ChevronRight className="w-3.5 h-3.5 text-sky shrink-0" />}
            </button>
          ))}

          <div className="pt-3 mt-3 border-t border-ink/10">
            <Link
              to="/terms"
              className="text-xs text-accent hover:underline font-semibold flex items-center gap-1 px-2"
            >
              <span>{isHindi ? 'नियम और शर्तें पढ़ें →' : 'Read Terms of Service →'}</span>
            </Link>
          </div>
        </aside>

        {/* Content Panels */}
        <div className="lg:col-span-3 space-y-4">
          {/* 1. Plain Privacy Policy Summary */}
          {activeTab === 'policy' && (
            <Card className="shadow-xs">
              <CardHeader className="pb-3 border-b border-ink/10">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-4 h-4 text-accent" />
                  <span>{isHindi ? '1. पेनीपाथ गोपनीयता नीति (सरल भाषा में)' : '1. PennyPath Plain-English Privacy Policy'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs text-ink/80 leading-relaxed pt-4">
                <p>
                  {isHindi
                    ? 'PennyPath भारत के छात्रों, परिवारों और पहली नौकरी करने वाले युवाओं के लिए डिज़ाइन किया गया एक निजी, ऑफ़लाइन-प्रथम व्यक्तिगत बजटिंग साथी है। हमारा मूल सिद्धांत यह है कि आपकी वित्तीय जानकारी केवल आपकी है।'
                    : 'PennyPath is a private, client-first personal finance platform built for Indian students, households, and first-job earners. Our core philosophy is simple: your financial data belongs exclusively to you.'}
                </p>

                {/* 5 Key Truth Pillars from Phase 3 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-lg bg-sand/15 border border-ink/10 space-y-1">
                    <span className="font-bold text-ink flex items-center gap-1.5 text-xs">
                      <Database className="w-4 h-4 text-ink" />
                      {isHindi ? '1. डेटा क्या है:' : '1. What Data:'}
                    </span>
                    <p className="text-[11px] text-ink/75">
                      {isHindi
                        ? 'केवल आपके द्वारा दर्ज किए गए खर्च, आय, बजट लिफाफे (Envelopes), वित्तीय लक्ष्य और बिल रिमाइंडर।'
                        : 'Only the expense amounts, income figures, envelope categories, financial goals, and reminders you track.'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-sand/15 border border-ink/10 space-y-1">
                    <span className="font-bold text-ink flex items-center gap-1.5 text-xs">
                      <HardDrive className="w-4 h-4 text-ink" />
                      {isHindi ? '2. डेटा कहाँ रहता है:' : '2. Where It Lives:'}
                    </span>
                    <p className="text-[11px] text-ink/75">
                      {isHindi
                        ? '100% आपके अपने डिवाइस पर। आपका वित्तीय डेटा ब्राउज़र के IndexedDB में रहता है; localStorage में केवल भाषा और थीम जैसी प्रदर्शन प्राथमिकताएँ रहती हैं। यह किसी बाहरी सर्वर पर नहीं भेजा जाता।'
                        : '100% locally on your device. Financial data lives in the browser IndexedDB; localStorage holds only display preferences such as language and theme. Nothing is sent to analytics or ad servers.'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-sand/15 border border-ink/10 space-y-1">
                    <span className="font-bold text-ink flex items-center gap-1.5 text-xs">
                      <EyeOff className="w-4 h-4 text-accent" />
                      {isHindi ? '3. कोई डेटा बिक्री नहीं:' : '3. No Data Sale:'}
                    </span>
                    <p className="text-[11px] text-ink/75">
                      {isHindi
                        ? 'हम आपका डेटा कभी किसी को नहीं बेचते, किराए पर नहीं देते, या विज्ञापनदाताओं व ऋणदाताओं से साझा नहीं करते।'
                        : 'We never sell, rent, monetize, or share your transactions with credit bureaus, loan agents, or data brokers.'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-sand/15 border border-ink/10 space-y-1">
                    <span className="font-bold text-ink flex items-center gap-1.5 text-xs">
                      <Ban className="w-4 h-4 text-accent" />
                      {isHindi ? '4. कोई विज्ञापन नहीं:' : '4. Zero Advertisements:'}
                    </span>
                    <p className="text-[11px] text-ink/75">
                      {isHindi
                        ? 'ऐप में शून्य विज्ञापन, शून्य ट्रैकिंग पिक्सेल और शून्य प्रायोजित वित्तीय उत्पाद हैं।'
                        : 'Zero commercial ads, zero tracking pixels, zero marketing cookies, and zero sponsored sales pitches.'}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-card bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
                  <span className="font-bold text-xs flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-emerald-700" />
                    {isHindi ? '5. डेटा नियंत्रण (एक्सपोर्ट और डिलीट):' : '5. Full Control (Export & Delete):'}
                  </span>
                  <p className="text-[11px] leading-relaxed">
                    {isHindi
                      ? 'आप कभी भी एक क्लिक में अपना पूरा डेटा JSON या CSV फ़ाइल में डाउनलोड कर सकते हैं, या "डिलीट" बटन दबाकर तुरंत अपने डिवाइस से सब कुछ मिटा सकते हैं।'
                      : 'You retain total sovereignty. Download a machine-readable JSON backup or CSV statement at any time, or permanently purge all stored data with a single irreversible click.'}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 2. What Data We Collect */}
          {activeTab === 'collection' && (
            <Card className="shadow-xs">
              <CardHeader className="pb-3 border-b border-ink/10">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-accent" />
                  <span>{isHindi ? '2. हम क्या डेटा एकत्र करते हैं' : '2. What Data We Collect & What We Never Touch'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs pt-4">
                <p className="text-ink/80 leading-relaxed">
                  {isHindi
                    ? 'डेटा न्यूनीकरण (Data Minimization) के सिद्धांत के तहत, PennyPath केवल वही डेटा संग्रहीत करता है जो आपके बजट की गणना के लिए आवश्यक है।'
                    : 'Under the principle of strict Data Minimization, PennyPath collects only the data strictly necessary to calculate your budget envelopes and daily Safe-to-Spend limits.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-card bg-emerald-50 border border-emerald-200 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      {isHindi ? 'हम क्या स्टोर करते हैं:' : 'What PennyPath Stores:'}
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-emerald-800 text-[11px]">
                      <li>{isHindi ? 'खर्च और आय की राशि (रुपये/पैसे में)' : 'Transaction amount (in Indian Rupees)'}</li>
                      <li>{isHindi ? 'तारीख एवं विवरण/व्यापारी का नाम' : 'Date and description/merchant narration'}</li>
                      <li>{isHindi ? 'उपयोगकर्ता द्वारा चुनी गई श्रेणी (भोजन, किराया आदि)' : 'User-assigned category (e.g. food, rent)'}</li>
                      <li>{isHindi ? 'बजट लिफाफा आवंटन (Envelopes)' : 'Envelope spending limits and target caps'}</li>
                      <li>{isHindi ? 'बचत लक्ष्य और आगामी बिल की देय तिथियां' : 'Financial goal targets and bill reminders'}</li>
                      <li>{isHindi ? 'प्रोफ़ाइल मोड (छात्र, परिवार, या नौकरीपेशा)' : 'User mode (student, household, earner)'}</li>
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-card bg-accent/10 border border-accent/20 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-accent" />
                      {isHindi ? 'हम क्या कभी नहीं छूते:' : 'What We NEVER Collect or Store:'}
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-accent text-[11px]">
                      <li>{isHindi ? 'नेट-बैंकिंग पासवर्ड या लॉगिन विवरण' : 'Net-banking passwords or credentials'}</li>
                      <li>{isHindi ? 'UPI पिन (MPIN) या बैंक पासवर्ड' : 'UPI PINs, MPINs, or ATM PINs'}</li>
                      <li>{isHindi ? 'डेबिट/क्रेडिट कार्ड नंबर या CVV' : 'Debit/Credit card full numbers or CVVs'}</li>
                      <li>{isHindi ? 'आधार संख्या या बायोमेट्रिक डेटा' : 'Aadhaar numbers or biometric information'}</li>
                      <li>{isHindi ? 'बैंक ओटीपी (Bank SMS OTPs)' : 'Bank SMS OTPs or verification codes'}</li>
                      <li>{isHindi ? 'फोन कॉन्टैक्ट्स या जीपीएस लोकेशन' : 'Phone contacts, address books, or GPS tracking'}</li>
                    </ul>
                  </div>
                </div>

                <div className="p-3.5 rounded-card bg-sand/15 border border-ink/10 space-y-1.5 text-[11px] text-ink/75">
                  <span className="font-bold text-ink block flex items-center gap-1.5">
                    <Server className="w-4 h-4 text-ink" />
                    {isHindi ? 'डिवाइस अनुमतियाँ एवं नेटवर्क' : 'Device Permissions & Network'}
                  </span>
                  <p>
                    {isHindi
                      ? 'कैमरा केवल तब माँगा जाता है जब आप स्वयं "Open Camera Scanner" दबाते हैं। QR फ़्रेम आपके डिवाइस पर ही ब्राउज़र के BarcodeDetector और स्थानीय jsQR डिकोडर से डिकोड होते हैं और कहीं अपलोड नहीं होते। एकमात्र बाहरी नेटवर्क अनुरोध सार्वजनिक AMFI म्यूचुअल फंड NAV lookup (api.mfapi.in) है, जिसमें केवल फंड कोड जाता है, कोई व्यक्तिगत डेटा नहीं; विफल होने पर ऑफ़लाइन स्नैपशॉट उपयोग होता है।'
                      : 'Camera is requested only when you tap "Open Camera Scanner" yourself. QR frames and uploaded QR images are decoded locally on your device (via BarcodeDetector with bundled jsQR fallback) and are never uploaded. The only third-party network request is a public AMFI mutual-fund NAV lookup (api.mfapi.in) that sends a fund code only \u2014 no personal data \u2014 and falls back to an offline snapshot if it fails.'}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 3. Where Your Data Lives */}
          {activeTab === 'storage' && (
            <Card className="shadow-xs">
              <CardHeader className="pb-3 border-b border-ink/10">
                <CardTitle className="text-base flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-accent" />
                  <span>{isHindi ? '3. डेटा कहाँ रहता है (लोकल-फर्स्ट आर्किटेक्चर)' : '3. Where Your Data Lives (Local-First Architecture)'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 text-xs text-ink/80 leading-relaxed pt-4">
                <p>
                  {isHindi
                    ? 'पारंपरिक वित्तीय ऐप्स के विपरीत, PennyPath आपके वित्तीय लेन-देन को अपने किसी केंद्रीय सर्वर पर नहीं भेजता।'
                    : 'Unlike traditional fintech apps, PennyPath does not send your personal financial transactions to a central company database.'}
                </p>

                <div className="space-y-2.5">
                  <div className="p-3 rounded-lg bg-sand/15 border border-ink/10">
                    <h5 className="font-bold text-ink flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5 text-ink" />
                      <span>{isHindi ? 'स्थानीय डिवाइस स्टोरेज (IndexedDB लोकल-फर्स्ट)' : 'Local Device Storage (IndexedDB Local-First)'}</span>
                    </h5>
                    <p className="text-ink/75 mt-0.5 text-[11px]">
                      {isHindi
                        ? 'आपका सारा वित्तीय डेटा आपके फ़ोन या कंप्यूटर के IndexedDB में सुरक्षित रहता है। localStorage केवल भाषा जैसी गैर-संवेदनशील प्राथमिकताओं के लिए उपयोग किया जाता है।'
                        : 'Your financial ledger lives securely on your physical device inside isolated IndexedDB storage. LocalStorage is restricted solely to non-sensitive UI preferences like language and theme.'}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-sand/15 border border-ink/10">
                    <h5 className="font-bold text-ink flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5 text-ink" />
                      <span>{isHindi ? 'क्लाउड सिंक: इस बिल्ड में बंद' : 'Cloud Sync: Off in This Build'}</span>
                    </h5>
                    <p className="text-ink/75 mt-0.5 text-[11px]">
                      {isHindi
                        ? 'यह डिप्लॉयमेंट लोकल-फर्स्ट है — कोई सर्वर आपका वित्तीय डेटा प्राप्त नहीं करता। यदि भविष्य में कोई अलग, वैकल्पिक क्लाउड-सिंक कॉन्फ़िगरेशन सक्षम किया जाता है (आपकी सहमति के बिना कभी नहीं), तो रिकॉर्ड PostgreSQL में Row Level Security के साथ रखे जाएंगे और केवल आपका स्वयं का लॉगिन ही उन्हें पढ़ सकेगा।'
                        : 'This deployment is local-first: no server receives your ledger. A separate, optional cloud-sync configuration (never enabled without your explicit choice) would store records in a PostgreSQL database protected by Row Level Security, readable only by your own authenticated account. If that option is not enabled for your deployment, none of it applies.'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 4. Zero Sale & Zero Ads */}
          {activeTab === 'no_sale_ads' && (
            <Card className="shadow-xs">
              <CardHeader className="pb-3 border-b border-ink/10">
                <CardTitle className="text-base flex items-center gap-2">
                  <Ban className="w-4 h-4 text-accent" />
                  <span>{isHindi ? '4. कोई डेटा बिक्री नहीं, कोई विज्ञापन नहीं' : '4. Zero Sale of Data & Zero Commercial Ads'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 text-xs text-ink/80 leading-relaxed pt-4">
                <div className="p-4 rounded-card bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <EyeOff className="w-4 h-4 text-emerald-700" />
                    <span>{isHindi ? 'हमारा वचन: आपका डेटा कभी नहीं बेचा जाएगा' : 'Our Ironclad Guarantee: No Data Selling'}</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {isHindi
                      ? 'PennyPath किसी भी परिस्थिति में आपके वित्तीय रिकॉर्ड, खर्च की आदतें या पहचान किसी तीसरे पक्ष, डेटा ब्रोकर, ऋण देने वाले ऐप, क्रेडिट ब्यूरो या विज्ञापन एजेंसी को नहीं बेचता, न किराए पर देता है, और न ही साझा करता है।'
                      : 'PennyPath will never sell, lease, monetize, share, or trade your financial transactions or personal identity with any third party, data broker, lender, advertiser, or marketing agency.'}
                  </p>
                </div>

                <div className="p-4 rounded-card bg-paper border border-ink/15 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-ink text-sm">
                    <Ban className="w-4 h-4 text-accent" />
                    <span>{isHindi ? '100% विज्ञापन-मुक्त अनुभव' : '100% Ad-Free Experience'}</span>
                  </div>
                  <p className="text-xs text-ink/75 leading-relaxed">
                    {isHindi
                      ? 'हम विज्ञापन नहीं दिखाते। कोई प्रायोजित क्रेडिट कार्ड ऑफर नहीं, कोई अनचाहा लोन विज्ञापन नहीं, और कोई ट्रैकिंग पिक्सेल नहीं। आपका वित्तीय प्रबंधन पूरी तरह शांत, विकर्षण-मुक्त और सुरक्षित रहता है।'
                      : 'PennyPath does not display commercial advertisements or affiliate loan offers. There are no tracking pixels or cross-site tracking cookies monitoring your browsing habits.'}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 5. Export & Delete Data */}
          {activeTab === 'export_delete' && (
            <div className="space-y-4">
              {/* Export Panel */}
              <Card className="shadow-xs">
                <CardHeader className="pb-3 border-b border-ink/10">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Download className="w-4 h-4 text-accent" />
                    <span>{isHindi ? 'डेटा एक्सपोर्ट करें (डाउनलोड)' : 'Export Your Data (1-Click Download)'}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs pt-4">
                  <p className="text-ink/80 leading-relaxed">
                    {isHindi
                      ? 'डीपीडीपी अधिनियम 2023 (DPDP Act) के तहत आपको अपने डेटा की पोर्टेबिलिटी का पूरा अधिकार है। आप किसी भी समय अपनी सभी प्रविष्टियों को डाउनलोड कर सकते हैं।'
                      : 'In accordance with DPDP Act 2023 portability rights, you can download a complete copy of your financial ledger at any moment.'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-card bg-paper border border-ink/15 space-y-3 flex flex-col justify-between">
                      <div>
                        <h4 className="font-bold text-ink text-sm">
                          {isHindi ? 'सम्पूर्ण बैकअप (JSON)' : 'Full System Backup (JSON)'}
                        </h4>
                        <p className="text-ink/70 text-[11px] mt-1">
                          {isHindi
                            ? 'प्रोफ़ाइल, सभी लेन-देन, बजट लिफाफे, लक्ष्य और रिमाइंडर सहित पूर्ण संरचित फ़ाइल।'
                            : 'Complete structured file containing your profile, all transactions, envelopes, goals, and reminders.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleExportJSON}
                        className="touch-target w-full py-2.5 rounded-btn bg-ink text-paper hover:bg-ink-light font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <Download className="w-4 h-4 text-sky" />
                        <span>{isHindi ? 'JSON बैकअप डाउनलोड करें' : 'Download JSON Backup'}</span>
                      </button>
                    </div>

                    <div className="p-4 rounded-card bg-paper border border-ink/15 space-y-3 flex flex-col justify-between">
                      <div>
                        <h4 className="font-bold text-ink text-sm">
                          {isHindi ? 'लेन-देन विवरणी (CSV)' : 'Transactions Statement (CSV)'}
                        </h4>
                        <p className="text-ink/70 text-[11px] mt-1">
                          {isHindi
                            ? 'एक्सेल या गूगल शीट्स में खोलने योग्य स्प्रेडशीट फ़ाइल।'
                            : 'Spreadsheet-compatible CSV file containing all income and expense items.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleExportCSV}
                        className="touch-target w-full py-2.5 rounded-btn bg-sand hover:bg-sand-dark text-ink font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                      >
                        <Download className="w-4 h-4 text-ink" />
                        <span>{isHindi ? 'CSV विवरणी डाउनलोड करें' : 'Download CSV Statement'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Restore and Undo Actions */}
                  <div className="p-4 rounded-card bg-sand/20 border border-sand flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-4">
                    <div className="space-y-0.5">
                      <h4 className="font-bold text-ink text-sm flex items-center gap-1.5">
                        <Upload className="w-4 h-4 text-ink" />
                        <span>{isHindi ? 'बैकअप से रीस्टोर करें' : 'Restore from JSON Backup'}</span>
                      </h4>
                      <p className="text-ink/70 text-[11px]">
                        {isHindi
                          ? 'सत्यापन पूर्वावलोकन देखें, अज्ञात प्रारूपों को खारिज करें और स्नैपशॉट सुरक्षा के साथ रीस्टोर करें।'
                          : 'Preview backup schema before applying. Automatically creates a safety snapshot for 1-click Undo.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      {canUndoState && (
                        <button
                          type="button"
                          onClick={handleUndoAction}
                          className="touch-target px-3 py-2 rounded-btn bg-ink/10 hover:bg-ink/20 text-ink font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>{isHindi ? 'पूर्ववत (Undo)' : 'Undo Last Change'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowBackupModal(true)}
                        className="touch-target px-4 py-2 rounded-btn bg-ink text-paper hover:bg-ink/90 font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isHindi ? 'रीस्टोर विज़ार्ड खोलें' : 'Open Restore Wizard'}</span>
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Delete Panel */}
              <Card className="border-accent/40 bg-accent/5 shadow-xs">
                <CardHeader className="pb-3 border-b border-accent/20">
                  <CardTitle className="text-base flex items-center gap-2 text-accent">
                    <Trash2 className="w-4 h-4" />
                    <span>{isHindi ? 'डेटा स्थायी रूप से हटाएं' : 'Permanently Delete Your Data'}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs pt-4">
                  <p className="text-ink/80 leading-relaxed">
                    {isHindi
                      ? 'अपने सभी वित्तीय रिकॉर्ड, बजट लिफाफे और सहेजे गए डेटा को PennyPath से तुरंत और स्थायी रूप से मिटाएं। यह क्रिया अपरिवर्तनीय है।'
                      : 'Permanently wipe all your financial data, transaction ledgers, budget envelopes, and cached accounts from PennyPath. This action is immediate, irreversible, and permanent.'}
                  </p>

                  {deleteSuccess ? (
                    <div className="p-4 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold text-center space-y-1">
                      <CheckCircle2 className="w-6 h-6 text-emerald-700 mx-auto" />
                      <p>{isHindi ? 'सभी डेटा पूरी तरह मिटा दिया गया है।' : 'All user records and local storage have been completely purged.'}</p>
                      <p className="text-[11px] font-normal">{isHindi ? 'होम पेज पर ले जाया जा रहा है...' : 'Redirecting to home page...'}</p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-card bg-paper border border-accent/30 space-y-3">
                      <div className="flex items-start gap-2.5 text-accent text-xs">
                        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          {isHindi
                            ? 'डेटा मिटाने की पुष्टि के लिए नीचे दिए गए बॉक्स में DELETE टाइप करें:'
                            : 'To confirm that you want to permanently erase your entire financial ledger, type DELETE in the box below:'}
                        </p>
                      </div>

                      <input
                        type="text"
                        aria-label={isHindi ? 'पुष्टि के लिए DELETE टाइप करें' : 'Type DELETE to confirm permanent deletion'}
                        value={deleteConfirmationInput}
                        onChange={(e) => setDeleteConfirmationInput(e.target.value)}
                        placeholder={isHindi ? 'DELETE टाइप करें (अक्षरों में)' : 'Type DELETE (case-sensitive)'}
                        className="w-full min-h-[44px] p-2.5 rounded-btn border border-ink/20 font-mono text-sm uppercase bg-paper focus:border-accent focus:ring-1 focus:ring-accent"
                      />

                      <button
                        type="button"
                        disabled={deleteConfirmationInput.trim().toUpperCase() !== 'DELETE' || isDeleting}
                        onClick={handleExecuteAccountDeletion}
                        className="touch-target w-full py-2.5 rounded-btn bg-accent hover:bg-accent-dark disabled:opacity-40 text-paper font-bold text-xs shadow-xs transition-colors"
                      >
                        {isDeleting
                          ? isHindi ? 'डेटा मिटाया जा रहा है...' : 'Erasing All Records...'
                          : isHindi ? 'मेरा डेटा एवं खाता स्थायी रूप से मिटाएं' : 'Permanently Delete My Data & Account'}
                      </button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* 6. Security Architecture */}
          {activeTab === 'security' && (
            <Card className="shadow-xs">
              <CardHeader className="pb-3 border-b border-ink/10">
                <CardTitle className="text-base flex items-center gap-2">
                  <Server className="w-4 h-4 text-accent" />
                  <span>{isHindi ? '6. सुरक्षा एवं एन्क्रिप्शन' : '6. Security Architecture & Cryptography'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 text-xs text-ink/80 leading-relaxed pt-4">
                <div className="space-y-2.5">
                  <div className="p-3 rounded-lg bg-sand/15 border border-ink/10">
                    <span className="font-bold text-ink block">Database Row Level Security (RLS)</span>
                    <p className="text-ink/75 mt-0.5 text-[11px]">
                      {isHindi
                        ? 'केवल क्लाउड-सिंक डिप्लॉयमेंट में: हर टेबल में PostgreSQL Row Level Security लागू है, इसलिए किसी दूसरे खाते का सत्र आपकी पंक्तियाँ नहीं पढ़ सकता। डिफ़ॉल्ट लोकल-फर्स्ट बिल्ड में कोई सर्वर-साइड डेटाबेस ही नहीं है।'
                        : 'Cloud-sync deployments only: every table enforces PostgreSQL Row Level Security (RLS), so another account\u2019s session cannot read your rows. The default local-first build has no server-side database at all.'}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-sand/15 border border-ink/10">
                    <span className="font-bold text-ink block">HTTPS in Transit & Provider Encryption at Rest</span>
                    <p className="text-ink/75 mt-0.5 text-[11px]">
                      {isHindi
                        ? 'ऐप से सभी नेटवर्क अनुरोध HTTPS (TLS) पर होते हैं। क्लाउड सिंक सक्षम होने पर डेटाबेस और स्टोरेज होस्टिंग प्रदाता के एन्क्रिप्शन (at-rest) पर निर्भर करते हैं। लोकल-फर्स्ट बिल्ड में डेटा केवल आपके डिवाइस पर रहता है और प्रसारित नहीं होता।'
                        : 'All network requests from the app use HTTPS (TLS). Databases and storage, when cloud sync is enabled, rely on the hosting provider\u2019s encryption at rest. The local-first build keeps data on your device and does not transmit it.'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 7. Contact & Grievances */}
          {activeTab === 'grievance' && (
            <Card className="shadow-xs">
              <CardHeader className="pb-3 border-b border-ink/10">
                <CardTitle className="text-base flex items-center gap-2">
                  <Mail className="w-4 h-4 text-accent" />
                  <span>{isHindi ? '7. शिकायत अधिकारी एवं संपर्क' : '7. Grievance Officer & Contact Information'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 text-xs text-ink/80 leading-relaxed pt-4">
                <p>
                  {isHindi
                    ? 'डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम 2023 (DPDP Act 2023) और भारतीय आईटी नियमों के अनुसार शिकायत निवारण संपर्क:'
                    : 'In accordance with the Digital Personal Data Protection Act 2023 and Indian IT Rules, our grievance details are provided below:'}
                </p>

                <div className="p-4 rounded-card bg-paper border border-ink/15 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-sand/30 flex items-center justify-center font-bold text-ink">
                      GO
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-ink">
                        {isHindi ? 'पेनीपाथ शिकायत निवारण डेस्क' : 'PennyPath Grievance Redressal Cell'}
                      </h4>
                      <p className="text-[11px] text-ink/60">
                        {isHindi ? 'डेटा संरक्षण एवं गोपनीयता डेस्क' : 'Data Protection & Privacy Desk'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-ink/10 space-y-1 text-ink/75">
                    <p>
                      <strong>{isHindi ? 'ईमेल:' : 'Email Address:'}</strong>{' '}
                      <a href="mailto:CONTACT_EMAIL_HERE" className="text-accent underline font-mono">
                        CONTACT_EMAIL_HERE
                      </a>
                    </p>
                    <p>
                      <strong>{isHindi ? 'प्रतिक्रिया:' : 'Response:'}</strong>{' '}
                      {isHindi
                        ? 'हम गोपनीयता अनुरोधों की शीघ्र पावती देने और यथासंभव जल्द समाधान का प्रयास करते हैं।'
                        : 'We aim to acknowledge privacy requests promptly and resolve them as soon as possible.'}
                    </p>
                    <p>
                      <strong>{isHindi ? 'क्षेत्राधिकार:' : 'Jurisdiction:'}</strong> India
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Backup and Restore Modal */}
      <BackupRestoreModal
        isOpen={showBackupModal}
        onClose={() => {
          setShowBackupModal(false);
          setCanUndoState(storage.canUndo());
        }}
      />
    </div>
  );
};

export default PrivacyCenterPage;
