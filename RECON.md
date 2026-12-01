# PennyPath Architecture & Codebase Reconnaissance Report (Phase 0)

> **Document Status:** Complete (Phase 0 Read-Only Reconnaissance)  
> **Timestamp:** 2026-12-01T01:38:00+05:30  
> **Repository Path:** `d:\PennyPath`  
> **Test Status:** 24/24 test files passing, 265/265 unit and acceptance tests passing.

---

## 1. Stack Architecture & Build Pipeline

| Category | Technology / Library | Version | Description |
| :--- | :--- | :--- | :--- |
| **Framework** | React + React DOM | `^19.0.0` | Strict Mode enabled, JSX runtime with functional components and hooks (`useState`, `useEffect`, `useMemo`, `useCallback`). |
| **Language** | TypeScript | `^5.8.2` | Configured with `strict: true`, `noFallthroughCasesInSwitch: true`, `noUnusedLocals: true`. |
| **Bundler** | Vite | `^6.2.1` | Native ES modules bundler with Rollup production builds and chunk-splitting. |
| **Package Manager** | npm | Lockfile v3 | `package-lock.json` present and managed via npm. |
| **Routing** | React Router DOM | `^7.18.4` | Single-Page Application (SPA) with `BrowserRouter`, declarative `Routes`, `Route`, and dynamic chunk lazy-loading (`React.lazy`). |
| **Styling** | Tailwind CSS + PostCSS | `^3.4.17` | Utility-first styling with custom palette: `#EFE8DF` (Paper), `#0F414A` (Ink), `#7F0303` (Maroon Accent), `#D8BA98` (Sand), `#96C0CE` (Sky). Clsx (`^2.1.1`) and tailwind-merge (`^3.0.2`). |
| **PWA / Service Worker** | `vite-plugin-pwa` (Workbox) | `^0.21.1` | Offline app shell caching (`autoUpdate`), Web Manifest generation, precaching icons, fonts, scripts. |
| **Typography** | `@fontsource/*` (Self-hosted) | `^5.3.0` | `@fontsource/fraunces`, `@fontsource/inter`, `@fontsource/noto-sans-devanagari`. Zero external Google Fonts CDN. |
| **Charts & Visuals** | Recharts & Canvas Confetti | `^2.15.1` / `^1.9.4` | Responsive SVG charts (Area, Bar, Pie, Cell) and reward animations. |
| **Icons** | Lucide React | `^1.16.0` | Tree-shakable SVG icon set. |
| **Internationalization** | i18next + react-i18next | `^24.2.2` / `^15.4.1` | Dual-language (English and Hindi), strict key parity across `en.json` and `hi.json` (>800 keys). |
| **Testing** | Vitest + Testing Library | `^3.0.8` / `^16.3.3` | `jsdom` (`^29.1.1`), `fake-indexeddb` (`^6.2.6`), and `@electric-sql/pglite` (`^0.5.10` in dev). |

### Build Mechanism
The application is **NOT** a single HTML script loaded from CDNs. It is a modern TypeScript single-page application built via Vite (`vite build`) which compiles TypeScript and TSX into optimized code-split chunks:
- `vendor-charts` (`recharts`)
- `vendor-i18n` (`i18next`, `react-i18next`)
- `vendor-supabase` (`@supabase/supabase-js`)
- `vendor-react` (`react`, `react-dom`, `react-router-dom`)
- `vendor-icons` (`lucide-react`)

Vercel deployment rewrite rule is present in `vercel.json` routing all requests (`/(.*)`) to `/index.html`.

---

## 2. State Management, Persistence & Backend Audit

### Where State Lives Today
1. **Active Repository State (`LocalSeededRepository`)**:
   - Primary state persistence lives in browser `window.localStorage` under prefixed keys (`pennypath_*`).
   - If `window.localStorage` throws an error or is unavailable (e.g. private browsing storage lock), it falls back to an internal in-memory `Map<string, string>`.
   - Key storage namespaces:
     - `pennypath_mode` ('student' | 'household' | 'earner')
     - `pennypath_demo_mode` ('true' | 'false')
     - `pennypath_demo_persona` ('arjun' | 'meena' | 'aarav')
     - `pennypath_auth_user` (JSON stringified session object)
     - `pennypath_is_guest` ('true' | 'false')
     - `pennypath_{mode}_profile`
     - `pennypath_{mode}_envelopes`
     - `pennypath_{mode}_goals`
     - `pennypath_{mode}_reminders`
     - `pennypath_{mode}_obligations`
     - `pennypath_{mode}_transactions`
     - `pennypath_{mode}_budget_plan_{month}`
     - `pennypath_lang` ('en' | 'hi')
     - `pennypath_user_rules` (custom merchant categorization rules)
     - `pennypath_connected_accounts` (simulated account aggregator links)
     - `pennypath_upi_accounts_{mode}` (simulated UPI VPA bindings)
     - `pennypath_mfapi_cache` (cached AMFI mutual fund NAVs)

2. **React Context Layer (In-Memory React State)**:
   - `AuthContext`: Manages current `user`, `isAuthenticated`, `isOnboarded`, `isDemo`, `demoPersona`.
   - `AppContext`: Manages current `mode`, active envelopes, goals, reminders, transactions, obligations, budget plan, and exposes `refreshData()`.
   - `PitchContext`: Manages pitch demonstration mode (`isPitchMode`), script timers, stage benchmarks, big-screen toggle.
   - `PWAContext`: Manages PWA install prompt event (`beforeinstallprompt`), installation status, and offline/online status.

3. **IndexedDB Status**:
   - Mentions of IndexedDB appear in user-facing privacy notices (`src/pages/PrivacyCenterPage.tsx`) and comments (`src/data/repository.ts`), and `fake-indexeddb` is installed in `devDependencies`.
   - **However, IndexedDB is NOT actively used in the application runtime code.** All actual offline persistence is performed through `localStorage` and memory maps.

4. **Backend / API Route / Database Audit**:
   - **Is there ANY running backend server or API route right now?** **NO.**
   - There is no Node.js backend, Express server, Next.js API route, or serverless function active in the codebase.
   - There is a Supabase client library configuration in `src/auth/supabase.ts` which reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Because these environment variables are absent in local defaults, `supabase` client initializes to `null` and `isSupabaseConfigured` is `false`.
   - An architectural specification repository file exists at `src/data/repository.ts` defining `SupabaseRepository` and `LocalRepository`, but it is **not wired into the app**; the app entry point `src/repository/index.ts` hardcodes `new LocalSeededRepository()`.
   - Two SQL migration files exist in `supabase/migrations/` and a seed script in `supabase/seed.sql` for PostgreSQL with Row-Level Security (tested in Vitest via dev dependency `@electric-sql/pglite`), but no live remote database connection is active by default.

---

## 3. Demo Data Audit ("Arjun", Personas, Dates, Entities)

The app ships with pre-baked demo state and seed generators located primarily in `src/repository/seedData.ts`, `src/engine/budget.ts`, `src/services/upiService.ts`, and individual screen defaults:

| Target Query Item | Presence in Codebase | Exact Files and Locations | Details & Hardcoded Values |
| :--- | :--- | :--- | :--- |
| **"Arjun" / Arjun Sharma** | **Found (Extensive)** | `src/repository/seedData.ts` (L400-460, L589-646), `src/repository/localSeededRepository.ts` (L116, L331, L805), `src/components/home/GreetingHeader.tsx` (L39, L111), `src/components/CalculatorsScreen.tsx` (L60, L163, L360), `src/services/upiService.ts` (L64), `src/App.tsx` (L75) | Default persona for "earner" mode. 24-year-old software engineer earning ₹38,000/month in Bengaluru. VPA: `arjun@okaxis`. |
| **First-Job Earner Mode** | **Found (Extensive)** | `src/engine/budget.ts` (L62-75), `src/context/AppContext.tsx` (L50), `src/components/home/HomeDashboard.tsx` (L24), `src/i18n/locales/en.json` & `hi.json` | Default fallback user mode across the entire app (`'earner'`). 50/30/20 budget split recommendation. |
| **₹30,000 Budget / Stress Test** | **Found** | `src/components/lessons/LessonTryIt.tsx` (L64), `src/__tests__/pitchMode.test.ts` (L61-94), `src/__tests__/planScreen.acceptance.test.tsx` (L26, L71-88), `src/__tests__/acceptance.test.tsx` (L22-34) | Used as the canonical budget stress-test scenario (₹30k income vs ₹18,198 fixed dues + ₹20k savings target = ₹5,000 shortfall). Also gadget price test slider in `LessonTryIt`. |
| **PG Rent** | **Found** | `src/repository/seedData.ts` (L22, L126, L418, L595, L627), `src/components/transactions/StatementImportModal.tsx` (L34), `src/engine/budget.ts` (L66) | Arjun's primary fixed obligation: ₹12,000/month ("PG Rent & Maintenance - UPI Owner", due 5th of month). Envelope `env-er-1`. |
| **Bajaj Pulsar EMI** | **Found** | `src/repository/seedData.ts` (L133, L425, L596, L628), `src/components/__tests__/RemindersScreen.test.tsx` (L46-61), `src/__tests__/acceptance.test.tsx` (L421-437) | Arjun's active two-wheeler loan: "Bike Loan EMI (Bajaj Pulsar)", ₹3,200/mo, due on 22nd of the month. Loan principal: ₹90,000 @ 11% for 36 months. |
| **October 2026 Dates** | **Found (Extensive)** | `src/repository/seedData.ts` (L364-396, L565-645), `src/components/home/HomeDashboard.tsx` (L30, L87, L104), `src/components/home/AddExpenseSheet.tsx` (L51), `src/components/insights/InsightsScreen.tsx` (L54, L57, L92, L133), `src/components/plan/PlanScreen.tsx` (L105, L287), `src/components/reports/FinancialReportsView.tsx` (L60-72), `src/components/transactions/StatementImportModal.tsx` (L31-36), `supabase/seed.sql` (L153, L192-212) | Anchor simulation timestamp throughout the app is **`2026-10-20T10:30:00+05:30`** (mid-month simulation state for October 2026). All seeded transactions span August 21 to October 20, 2026. |
| **"Maid"** | **Not Found** | Searched all tracked and untracked code, SQL, seed data, and git history. | Not present in codebase. Household persona (Meena) uses "Monthly Ration & Kirana Store" (₹14,000) and "Children School Tuition" (₹8,000) instead. |
| **"Raju"** | **Not Found** | Searched all tracked and untracked code, SQL, seed data, and git history. | Not present in codebase. Tapri chai transactions are named "Chai & bun maska - Tapri UPI" or "Morning Ginger Chai Tapri". |

---

## 4. External Network Calls & CDN Audit

### External Network Calls
There are only **two active outbound HTTP fetch endpoints** in the entire runtime codebase:

1. **AMFI Mutual Fund NAV Endpoint (Live Single Fund)**:
   - **URL:** `https://api.mfapi.in/mf/120716`
   - **Location:** `src/services/marketApi.ts` (line 16, line 81)
   - **Purpose:** Fetches daily Net Asset Value for Nippon India Nifty 50 Index Fund Direct Growth.
   - **Resilience:** Implements `AbortController` with a 2000ms timeout, offline detection (`!navigator.onLine`), and fallback to pre-baked offline snapshot constants (`BENCHMARK_MARKET_SNAPSHOTS`).

2. **AMFI Index Funds Multi-Fund Endpoint**:
   - **URL Pattern:** `https://api.mfapi.in/mf/${fundInfo.code}`
   - **Target Codes:**
     - UTI Nifty 50 Index Fund (`120716`)
     - HDFC Index Nifty 50 Fund (`119063` / configured in `TARGET_INDEX_FUNDS`)
     - ICICI Prudential Nifty 50 Index Fund (`120586` / configured in `TARGET_INDEX_FUNDS`)
   - **Location:** `src/services/mfIndexFunds.ts` (line 171)
   - **Purpose:** Fetches NAV history to compute 1-year and 3-year trailing Compound Annual Growth Rates (CAGR).
   - **Resilience:** Timeout controller (3500ms), offline check, and persistent caching in `localStorage` under `pennypath_mfapi_cache`.

3. **Supabase Auth SDK Calls (Conditional)**:
   - **Location:** `src/auth/AuthContext.tsx`
   - **Methods:** `supabase.auth.onAuthStateChange`, `signInWithOtp`, `signInWithOAuth`, `signOut`.
   - **Condition:** Only called if `isSupabaseConfigured` evaluates to `true` (i.e. `VITE_SUPABASE_URL` is set in environment). Default is dormant/null.

### CDN `<script>`, Font, and Image Audit
- **CDN Scripts:** **ZERO**. There are no external `<script src="...">` tags in `index.html` or loaded via code.
- **CDN Fonts:** **ZERO**. Fonts are fully self-hosted via npm packages (`@fontsource/fraunces@^5.3.0`, `@fontsource/inter@^5.3.0`, `@fontsource/noto-sans-devanagari@^5.3.0`) and bundled by Vite into the app build.
- **CDN Images:** **ZERO**. All logos and icons are either inline SVGs (`lucide-react`) or static files located in `public/` (`favicon.svg`, `pwa-*.png`, `apple-touch-icon.png`).
- **External Links (Anchor `<a>` tags only):**
  - `https://groww.in/mutual-funds` (`src/components/InvestLabScreen.tsx` L1350)
  - `https://www.sbimf.com` (`src/components/InvestLabScreen.tsx` L1355)
  - `https://coin.zerodha.com` (`src/components/InvestLabScreen.tsx` L1360)
  - `https://www.utimf.com` (`src/components/InvestLabScreen.tsx` L1365)

---

## 5. Security Sensitive APIs Audit

### 1. `innerHTML` & `dangerouslySetInnerHTML`
- **Count: 0.**
- Neither `innerHTML` nor React's `dangerouslySetInnerHTML` is used anywhere in the codebase. All UI components render safe JSX text nodes or DOM elements.

### 2. `eval()`
- **Count: 0.**
- Neither `eval()` nor `new Function()` is used in any application code.

### 3. `localStorage`
- **Count: 47 direct call sites** across 15 source files.
- Used for:
  - Repository entity caching (profiles, envelopes, goals, reminders, transactions, obligations, budget plans).
  - Auth user session and guest flags (`pennypath_auth_user`, `pennypath_is_guest`).
  - User mode (`pennypath_mode`) and language toggle (`pennypath_lang`).
  - Pitch mode settings (`pennypath_pitch_mode`, `pennypath_big_screen`).
  - Recent expense category chips (`pennypath_recent_categories`).
  - User custom categorization rules (`pennypath_user_rules`).
  - Connected financial accounts (`pennypath_connected_accounts`).
  - Saved UPI VPAs (`pennypath_upi_accounts_{mode}`).
  - Cached NAV snapshots (`pennypath_mfapi_cache`).
  - All storage operations in `LocalSeededRepository` are wrapped in try/catch blocks with in-memory `Map` fallbacks.

### 4. `console.log` / `console.error` / `console.warn`
- **`console.log` (2 occurrences):**
  - `src/main.tsx:19`: Service worker update notification (`Pennypath update available`).
  - `src/main.tsx:22`: Service worker offline ready log (`Pennypath ready to work offline in airplane/offline mode`).
- **`console.error` & `console.warn` (19 occurrences):**
  - Logging non-fatal storage read/write warnings and caught UI boundary errors in `ErrorBoundary.tsx`, `AppContext.tsx`, `InvestLabScreen.tsx`, `PlanScreen.tsx`, `TransactionsPage.tsx`, `PrivacyCenterPage.tsx`, `categorizationEngine.ts`, `syncEngine.ts`, and `upiService.ts`.

---

## 6. Financial Math Engine & Floating-Point Analysis

### Architecture Rule vs. Reality
- In `src/engine/finance.ts`, comments state:  
  `"All monetary values are represented as integer paise (1 Rupee = 100 paise). Conversions to Rupees should only occur at the presentation/UI boundary."`
- In `src/data/types.ts` and `src/data/repository.ts`:  
  Enforces `assertIntegerPaise()` and models currency as bigint / paise.
- **CRITICAL MISMATCH:** In the active runtime repository (`src/repository/seedData.ts` and `src/repository/localSeededRepository.ts`), **values are stored directly in integer RUPEES**, not paise (e.g. `monthlyIncome: 38000`, `amount: 12000` for rent).

### Calculation Points & Floating-Point Evaluation

1. **Daily Safe-To-Spend (`dailySafeToSpend`)**:
   - **Location:** `src/engine/finance.ts` (L923-956), called via `src/engine/homeEngine.ts` (L139-166).
   - **Formula:**
     ```ts
     const remaining = variableBudget - variableSpent;
     return Math.floor(remaining / daysLeft);
     ```
   - **Float Handling:** Division `remaining / daysLeft` produces an IEEE-754 floating-point number, which is truncated using `Math.floor()`. Conservative for spending (rounds down to prevent accidental overspending).

2. **Projected Month-End & Savings (`projectMonthEnd`)**:
   - **Location:** `src/engine/finance.ts` (L971-1024), called via `src/engine/homeEngine.ts` (L171-218).
   - **Formula:**
     ```ts
     const dailyBurn = daysElapsed > 0 ? variableSpent / daysElapsed : 0;
     const projectedVariable = Math.round(dailyBurn * daysInMonth);
     const projectedTotalExpenses = fixed + projectedVariable;
     const projectedSavings = income - projectedTotalExpenses;
     const projectedSurplus = projectedSavings - savingsTarget;
     ```
   - **Float Handling:** `dailyBurn` is a float; `dailyBurn * daysInMonth` is explicitly rounded with `Math.round()`.

3. **Financial Health Score (`financialHealthScore`)**:
   - **Location:** `src/engine/finance.ts` (L1048-1140), called via `src/engine/homeEngine.ts` (L223-289).
   - **Formula:** 100-point composite rubric:
     - Savings Rate (max 30 pts): `min(30, max(0, round((normSavings / 0.20) * 30)))`
     - Emergency Fund (max 25 pts): `min(25, max(0, round((emergencyMonths / 6) * 25)))`
     - Debt-to-Income (max 25 pts): `round(25 * (1 - (normDTI - 0.20) / 0.30))`
     - Budget Adherence (max 20 pts): `min(20, max(0, round(normAdh * 20)))`
   - **Float Handling:** Uses floating-point ratios normalized with `normalizeRate()`, with each component rounded via `Math.round()`. Total score is an integer between 0 and 100.

4. **Loan EMI & Amortization (`emi`, `amortization`)**:
   - **Location:** `src/engine/finance.ts` (L250-318).
   - **Formula:** Standard reducing-balance formula:
     ```ts
     const r = normalizeRate(annualRate) / 12;
     const factor = Math.pow(1 + r, n);
     const rawEmi = (principal * r * factor) / (factor - 1);
     return { emi: Math.round(rawEmi), ... };
     ```
   - **Float Handling:** Floating-point exponentiation (`Math.pow`) is used. Results are rounded to integer units at each installment step.

5. **Two Divergent `formatINR` Implementations**:
   - `src/engine/currency.ts` line 15: Expects amount in Rupees, uses `Intl.NumberFormat('en-IN')`, parses with `parseFloat`.
   - `src/ui/Money.tsx` line 26: Has an `inPaise` boolean option; divides by 100 if true, otherwise formats directly.

---

## 7. Service Worker & PWA Manifest Status

- **Status:** **Fully Configured and Operational.**
- **Plugin:** `vite-plugin-pwa` v0.21.1 configured in `vite.config.ts`.
- **Registration:** `registerSW({ immediate: true })` called in `src/main.tsx`.
- **Strategy:** `registerType: 'autoUpdate'`.
- **Precache Glob:** `**/*.{js,css,html,ico,png,svg,json,woff,woff2}` (bundles all scripts, stylesheets, fonts, and local assets for complete offline execution).
- **Runtime Caching:** `StaleWhileRevalidate` handler for documents, scripts, styles, fonts, and images under cache name `pennypath-runtime-cache`.
- **Manifest Properties:**
  - Name: `Pennypath`
  - Short Name: `Pennypath`
  - Description: `Goal-first personal finance app for Indian students, homemakers, and first-job earners.`
  - Display: `standalone`
  - Orientation: `portrait`
  - Theme Color: `#0F414A`
  - Background Color: `#EFE8DF`
  - Icons: Pre-generated PNGs present in `public/` (192x192, 512x512, maskable 192x192, maskable 512x512).
- **PWA Context & UI:** `src/context/PWAContext.tsx` handles browser `beforeinstallprompt` and `appinstalled` events, connected to `src/components/common/PWAInstallBanner.tsx`.

---

## 8. Hard-Coded Credentials, Tokens, Emails & Phone Numbers

- **API Keys / Secrets:**
  - **No production secrets or tokens are hard-coded in the repository.**
  - `src/auth/supabase.ts` reads from environment variables (`import.meta.env.VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`), with fallback to empty strings.
  - `.env.example` contains only placeholder references (`https://your-project-ref.supabase.co`, `your-anon-key-here`).
- **Email Addresses:**
  - `user@google.com`: Used in `src/auth/AuthContext.tsx` (L131) as mock Google OAuth callback user payload in demo mode.
  - `grievance@pennypath.in`: Grievance officer contact in `src/pages/PrivacyCenterPage.tsx` (L564).
  - `you@example.com` & `pennypath@example.com`: Translation placeholder strings in `src/i18n/locales/en.json` and `hi.json`.
- **Phone Numbers / VPAs:**
  - `+91 98765 43210`: Mock support phone string in `src/i18n/locales/en.json` and `hi.json` (L1053).
  - `arjun@okaxis`: Hardcoded demo UPI VPA in `src/services/upiService.ts` (L63) and `src/components/payment/UpiPaymentModal.tsx` (L501).
  - `9876543210@paytm`: Regex comment example in `src/services/upiService.ts` (L270).

---

## 9. Top 10 Risks Ranked by Severity

| Rank | Severity | Risk Category | Risk Summary & Impact | Remediation Recommendation |
| :---: | :---: | :--- | :--- | :--- |
| **1** | **CRITICAL** | **Data Architecture** | **Rupee vs. Paise Unit Inconsistency:** `src/data/repository.ts` and database schemas enforce integer **paise** (`bigint`, `* 100`), whereas `src/repository/seedData.ts` and the active `LocalSeededRepository` store values in **rupees** (e.g. `38000` for Arjun's salary). If Supabase sync or `src/data/repository.ts` is connected without transformation, monetary amounts will be corrupted by a factor of 100x (₹38,000 would become ₹380). | Establish a strict, single repository contract and standardize whether persistence stores integer paise or rupees before writing the sync adapter. |
| **2** | **HIGH** | **Data Persistence** | **Two Parallel Disconnected Repository Architectures:** The codebase contains two complete repositories: `src/repository/` (active in UI, uses `localStorage`, returns Rupee models) and `src/data/` (dormant, tested in contract tests, uses Supabase/IndexedDB with Paise models). Features added to one are not reflected in the other. | Deprecate or unify `src/data/repository.ts` and `src/repository/localSeededRepository.ts` into a unified interface. |
| **3** | **HIGH** | **Storage Reliability** | **Silent Data Eviction in `localStorage`:** All transactions, plans, reminders, and customizations rely on `localStorage`. Mobile browsers (especially Safari iOS after 7 days of inactivity or low storage) can evict `localStorage` without notice. The in-memory fallback loses all user data upon page reload. | Implement persistent IndexedDB (e.g., via Dexie or `idb`) with explicit storage persistence permissions (`navigator.storage.persist()`). |
| **4** | **HIGH** | **Financial Calculation** | **IEEE-754 Floating-Point Intermediate Math:** Although output values are rounded to integers via `Math.round()` / `Math.floor()`, calculations in `finance.ts` and `currency.ts` perform floating-point divisions (`variableSpent / daysElapsed`, `remaining / daysLeft`, `parseFloat(sanitized)`). While negligible for small amounts, compound interest over 30 years can drift due to floating-point representation limits. | Use integer paise arithmetic for all additions/subtractions and guard compounding operations with high-precision decmath / integer cent algorithms. |
| **5** | **MEDIUM** | **Temporal Lock** | **Hardcoded October 2026 Simulation Date:** Multiple components and test suites assume a static anchor date of `2026-10-20T10:30:00+05:30` (e.g. `HomeDashboard.tsx`, `InsightsScreen.tsx`, `AddExpenseSheet.tsx`). If deployed in real production without dynamic date adaptation, "days left in month", "next 7 days dues", and transaction date pickers will reflect October 2026. | Decouple simulation clock from real clock: inject a configurable `Clock` interface that uses `2026-10-20` in demo mode, but `new Date()` in real user mode. |
| **6** | **MEDIUM** | **Authentication** | **Mock Auth Token Bypass & Unverified State:** `AuthContext.tsx` sets `localStorage.setItem(AUTH_USER_KEY, JSON.stringify(mockUser))` without validating tokens against a live cryptographic identity provider when Supabase is disconnected. Any user can manipulate their session in DevTools. | When connecting Supabase or OAuth, ensure strict session token verification and avoid trusting unverified client `localStorage` flags. |
| **7** | **MEDIUM** | **Security / Parsing** | **Unsanitized SMS & Statement Import Formats:** `src/utils/smsParser.ts` and `src/components/transactions/StatementImportModal.tsx` parse raw user text/CSV into transactions. While regex handles common formats, unexpected input could parse negative values, `NaN`, or spoofed transaction dates. | Add schema validation (e.g. Zod or strict runtime guards) on imported CSV/SMS inputs before inserting into the transaction repository. |
| **8** | **LOW-MEDIUM** | **External Dependency** | **Unauthenticated Public API Reliance (`api.mfapi.in`):** `src/services/marketApi.ts` and `src/services/mfIndexFunds.ts` call `api.mfapi.in` directly from the client browser. If `api.mfapi.in` experiences downtime, rate-limiting, CORS issues, or API format changes, live NAV will fail. | Ensure the existing fallback mechanism (`BENCHMARK_MARKET_SNAPSHOTS` + `localStorage` cache) is continuously tested and consider proxying through an edge cache worker. |
| **9** | **LOW** | **Code Hygiene** | **Two Competing `formatINR` Implementations:** `src/engine/currency.ts` exports `formatINR` (using `Intl.NumberFormat`), while `src/ui/Money.tsx` exports its own custom `formatINR` with different signature and rounding options. This leads to subtle formatting discrepancies across screens. | Consolidate INR formatting into `src/engine/currency.ts` and have `Money.tsx` delegate directly to it. |
| **10** | **LOW** | **Testing Artifacts** | **Unwrapped React `act(...)` State Warnings in Tests:** Vitest output shows multiple warnings: `"An update to AuthProvider/AppProvider inside a test was not wrapped in act(...)"`. While all 265 tests pass, unwrapped asynchronous state updates in acceptance tests indicate race conditions in test harness rendering. | Wrap asynchronous repository seeds and persona switches in `await act(async () => ...)` to eliminate flaky test warnings. |

---

## 10. Conclusion & Next Steps

The Phase 0 reconnaissance is complete. The application is a well-engineered, performant, offline-first React 19 PWA with zero CDN dependencies, strong test coverage (265 passing tests), and no active external backend. 

**Awaiting user approval before proceeding to Phase 1.**
