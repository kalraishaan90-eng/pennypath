# PennyPath v1.0.0 — Deploy Checklist

> **Rule:** Tick `[x]` **only with recorded evidence** (command output, HTTP headers, screenshot/note, or deployment ID). Do **not** promote to production until **all 12 smoke test items** pass on a **Vercel Preview URL on a real phone**.

---

## 0. Pre-Deploy Local Verification (Before Pushing / Deploying)

- [x] **Production TypeScript & Vite build passes (`npm run build`)**
  - Evidence (2026-12-01): `tsc && vite build` exited `0`; `vite v6.4.6` built `dist/` in `29.34s` (`2735 modules transformed`); `PWA v0.21.2` generated `dist/sw.js` and `dist/workbox-1b66a1dc.js` (`72 entries`, `2367.74 KiB` precached). `dist/index.html` contains external module `<script src>` tags only (no inline scripts).
- [x] **No `"Rohan"` left in shipped application source or locales**
  - Evidence (2026-12-01): `git grep -i "rohan" -- ":!REVIEW.md" ":!RECON.md" ":!PENNYPATH_DESCRIPTION.*"` exited `1` (0 matches).
- [x] **`vercel.json` is valid JSON with security headers & SPA rewrite**
  - Evidence (2026-12-01): Fixed duplicate `"headers"` blocks accidentally nested inside `"rewrites"` in `vercel.json`; verified `node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8'))"` exited `0`.
- [x] **Local `vite preview` serves all required security headers**
  - Evidence (2026-12-01): `curl.exe -I http://localhost:4173` returned `HTTP/1.1 200 OK` with:
    - `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' fonts.googleapis.com; font-src 'self' fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self' https://api.mfapi.in; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none';`
    - `Strict-Transport-Security: max-age=63072000; includeSubDomains`
    - `X-Content-Type-Options: nosniff`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), display-capture=(), browsing-topics=()`
    - `X-Frame-Options: DENY`
- [ ] **Full unit/component test suite passes cleanly (`npm test -- --run`)**
  - Current status (2026-12-01): `30/34` test files passed (`347/352` tests passed). `5` tests failed due to async `AppProvider` hydration / `React.lazy` Suspense timing in JSDOM:
    - `src/__tests__/fastExpenseAndList.acceptance.test.tsx` (1)
    - `src/components/__tests__/RemindersScreen.test.tsx` (1)
    - `src/components/home/__tests__/HomeDashboard.test.tsx` (2)
    - `src/components/insights/__tests__/InsightsScreen.test.tsx` (1)
  - Action before deploy: Fix or re-verify those 5 tests and record a clean `34/34` run.
- [ ] **Optional placeholder check: replace `CONTACT_EMAIL_HERE`**
  - Observed in `src/components/Footer.tsx`, `src/components/LandingPage.tsx`, `src/pages/PrivacyCenterPage.tsx`, `src/pages/TermsPage.tsx`. Confirm real contact email or leave intentionally if out of scope.
- [ ] **Working tree committed & pushed cleanly to `origin/main` (or release branch)**
  - Evidence: _Paste `git status` clean output and commit SHA here._

---

## 1. Deploy to Vercel Preview (NOT Production)

1. Ensure Vercel CLI is installed & authenticated (or open a GitHub PR to trigger Vercel Preview):
   ```bash
   npx vercel --version
   npx vercel whoami
   npx vercel            # Preview deploy (do NOT pass --prod)
   ```
2. Record deployment metadata before testing:
   - **Previous Production Deployment ID (for rollback):** `_fill before promoting_`
   - **Preview URL:** `_https://pennypath-....vercel.app_`
   - **Preview Deployment ID:** `_dpl_..._`
   - **Git Commit SHA:** `_..._`

- [ ] **Preview deployment built and live on Vercel (non-production URL)**
  - Evidence: _Paste Preview URL, Deployment ID, and Vercel build status._

---

## 2. Full Smoke Test on Real Phone (Preview URL)

> Run all 12 checks **in order** on a real phone using the Preview URL above. Record concrete evidence (screenshot / observed values / `curl -I` output) for each item before ticking.

1. [ ] **Fresh browser / incognito → empty onboarding appears, no Rohan anywhere**
   - Action: Open Preview URL in a fresh incognito/private mobile browser tab.
   - Expected: Landing / onboarding starts clean with zero prefilled "Rohan" persona or stale ledger.
   - Evidence: _Device/browser + observation._

2. [ ] **Complete onboarding → Home shows correct safe-to-spend**
   - Action: Tap Get Started, complete onboarding with known income, savings target, and category caps.
   - Expected: Home dashboard calculates and displays exact daily safe-to-spend matching `(variableRemaining / daysLeft)` and your entered profile name.
   - Evidence: _Entered numbers + observed daily safe-to-spend._

3. [ ] **Add expense → numbers update, refresh page → still there**
   - Action: Add an expense via quick add (`+` / Add Expense sheet), verify daily safe-to-spend and envelope remaining update immediately, then hard-refresh the browser tab.
   - Expected: Transaction and updated balances persist across reload (hydrated from IndexedDB `pennypath_db`).
   - Evidence: _Expense amount, before/after safe-to-spend, reload confirmed._

4. [ ] **Add bill → shows in Reminders → mark paid**
   - Action: Go to Reminders, add a bill/due date, verify it appears in Upcoming/Next 7 Days, then mark it paid.
   - Expected: Status updates to paid (and logs expense if selected) without duplicate entries on refresh.
   - Evidence: _Bill title/amount + post-mark-paid state._

5. [ ] **Switch EN/HI, Reduced Motion on/off**
   - Action: Toggle language between English and हिन्दी (`HI`), and toggle `Reduced Motion` ON and OFF in the Home header.
   - Expected: UI labels switch cleanly with no missing translation keys (`nav.*`) or layout clipping; `Reduced Motion` toggles `.reduce-motion` and disables card animations.
   - Evidence: _Observed EN/HI + Reduced Motion behaviour._

6. [ ] **Change month → all figures coherent**
   - Action: Use the month selector in the Home greeting header to switch months and back.
   - Expected: Daily safe-to-spend, days left, dues status, and category/summary views remain mathematically coherent for each selected month.
   - Evidence: _Months tested + observed figures._

7. [ ] **Export backup → Delete all → Import backup → everything restored**
   - Action: Open `/privacy` (Privacy & Security) → **Download JSON Backup** → run **Delete all my data** (type `DELETE`) → confirm app resets to clean state → open `/privacy` → **Open Restore Wizard** → import the JSON backup.
   - Expected: Preview modal validates schema/counts; after applying, profile, transactions, envelopes, goals, and reminders are restored accurately.
   - Evidence: _Backup filename + restored item counts._

8. [ ] **Try Demo → DEMO badge → exit → real data untouched**
   - Action: Open **Try Demo** (select Arjun, Meena, or Aarav), verify the **Demo mode** badge/chip is visible, browse/interact, then tap **Exit demo**.
   - Expected: Exiting demo returns cleanly to your real ledger/onboarding state with zero demo transactions leaking into real data.
   - Evidence: _Persona tested + verified real data intact after exit._

9. [ ] **Scan & Pay with camera denied → graceful**
   - Action: Open **Scan & Pay (UPI)** → tap camera scan and deny camera permission on the phone.
   - Expected: No crash or stuck spinner; clear message explains camera access was denied and allows pasting a `upi://pay?...` string or choosing a preset merchant; disclosure states PennyPath does not move money.
   - Evidence: _Observed fallback UI + error message._

10. [ ] **Offline mode → app opens, banner honest**
    - Action: With the Preview URL already loaded once (so the PWA service worker precaches `dist/sw.js`), enable Airplane Mode on the phone, reload/reopen the app, and navigate screens.
    - Expected: App opens cleanly from SW cache; `NetworkOfflineBanner` displays honest offline notice (`Offline Mode: Demo Mode & local storage are 100% functional.`); local reads/writes work; Invest Lab falls back to offline NAV snapshot if network is down.
    - Evidence: _Reloaded in Airplane Mode + banner screenshot/note._

11. [ ] **`curl -I` shows all security headers (on Vercel Preview URL)**
    - Action: Run `curl -I https://<your-preview-url>.vercel.app` from terminal.
    - Expected: Response includes `content-security-policy`, `strict-transport-security`, `x-content-type-options: nosniff`, `referrer-policy`, `permissions-policy`, and `x-frame-options: DENY`.
    - Evidence: _Paste `curl -I` output here._

12. [ ] **No console errors, no failed network requests**
    - Action: Inspect browser DevTools Console & Network tabs (desktop or remote-debugged Android Chrome via `chrome://inspect`) across Landing, Home, Plan, Reminders, Insights, Invest, Scan & Pay, and Privacy.
    - Expected: Zero uncaught console errors, zero CSP violations, zero unexpected 4xx/5xx network requests. (Note: `api.mfapi.in` is the only external endpoint allowed by CSP.)
    - Evidence: _DevTools console/network check summary._

---

## 3. Promote to Production & Tag `v1.0.0`

> **Gate:** Proceed **only after all 12 items in Section 2 are `[x]` with evidence**.

1. [ ] **Record previous production deployment ID before promoting**
   - Previous Production Deployment ID / URL: `_fill here before promoting_`
2. [ ] **Promote Preview deployment to Production in Vercel**
   - Via Vercel Dashboard (**Deployments → Preview deployment → `...` → Promote to Production**) or CLI (`npx vercel promote <preview-url-or-id>`).
   - Production URL: `_https://pennypath.vercel.app_`
   - New Production Deployment ID: `_dpl_..._`
   - Evidence: _Paste `curl -I https://pennypath.vercel.app` output._
3. [ ] **Tag release `v1.0.0` and push tag**
   ```bash
   git tag -a v1.0.0 -m "Release v1.0.0"
   git push origin v1.0.0
   ```
   - Evidence: _Paste `git show v1.0.0 --stat` or tag confirmation._

---

## 4. Rollback Plan

If anything breaks in Production after promotion:

1. Open **Vercel Dashboard → PennyPath Project → Deployments**.
2. Locate the **Previous Production Deployment ID** recorded in Section 3 (`_fill here_`).
3. Click **`...` → Promote to Production** (one-click instant rollback; no rebuild required), or run:
   ```bash
   npx vercel promote <previous-production-deployment-id-or-url>
   ```
4. Re-verify `curl -I <production-url>` and load the app on a phone to confirm recovery.
5. If a client has a cached service worker, hard-reload once (SW `index.html` and `sw.js` are served with `Cache-Control: no-cache, no-store, must-revalidate` via `vercel.json`).
