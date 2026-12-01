# PennyPath (Bharat Edition)

**PennyPath** is a local-first, privacy-focused personal finance and envelope-budgeting Progressive Web App (PWA) designed for Indian students, households, and first-job earners.

## What It Is

- **Daily Safe-to-Spend & Envelope Budgeting:** Calculates how much you can safely spend today after fixed obligations and savings targets, with Indian expense categories (rent/PG, kirana/mess, commute, EMIs, chit funds) and `₹` Lakhs/Crores formatting.
- **Bills & Reminders:** Track upcoming bills, fees, SIPs, and EMIs with snooze, mark-paid logging, and `.ics` calendar export.
- **Financial Health Score & Insights:** Deterministic 4-pillar health score (`src/engine/finance.ts`), spending pace vs. ideal pace, category breakdown, and month-over-month comparisons.
- **Calculators, Invest Lab & Micro-Lessons:** EMI, Goal SIP, and Compound Growth calculators; an educational asset-allocation simulator (fetching public AMFI NAVs from `https://api.mfapi.in` with an offline fallback); and <= 90s bilingual micro-lessons.
- **UPI QR Prefill (No Money Movement):** Scans (`BarcodeDetector`) or parses `upi://pay?...` strings locally to prefill self-reported expenses and open your own UPI app. PennyPath never moves money or asks for a UPI PIN.
- **Bilingual & Accessible:** English and Hindi (`EN` / `हिन्दी`) toggle, `Reduced Motion` toggle, and offline PWA support.
- **Isolated Demo Mode:** Try pre-seeded Indian personas (**Arjun Sharma**, **Meena Patel**, **Aarav Verma**) without touching your personal ledger.

---

## How to Run

### Prerequisites

- Node.js 20+ and npm

### Commands

```bash
# Install dependencies
npm install

# Start local dev server (with HMR)
npm run dev

# Run unit & component tests
npm test -- --run

# Build production bundle (TypeScript check + Vite + PWA service worker)
npm run build

# Preview production build locally (includes production security headers)
npm run preview
```

### Environment Variables

PennyPath runs in `local-first` mode by default and requires **no** environment variables or backend setup to run. Optional client flags are documented in [`.env.example`](.env.example):

- `VITE_KEEP_DEMO_MODE=yes` — shows the isolated "Try Demo" entry points (set to `no` to hide demo mode).
- `VITE_BACKEND_MODE=local-first` — default on-device storage mode (`supabase` mode is opt-in and requires updating `connect-src` in `vercel.json`; see [`DECISIONS.md`](DECISIONS.md)).

---

## How to Deploy (Vercel)

Deployment follows a **Preview-first** workflow tracked in [`DEPLOY_CHECKLIST.md`](DEPLOY_CHECKLIST.md):

1. **Pre-flight locally:** Run `npm run build` and `npm test -- --run`, and commit/push your changes.
2. **Deploy to Preview (not production):**
   ```bash
   npx vercel
   ```
   (Or open a PR in GitHub connected to Vercel to generate a Preview URL.)
3. **Run the full smoke test on a real phone** against the Preview URL (all 12 checks in [`DEPLOY_CHECKLIST.md`](DEPLOY_CHECKLIST.md), including security headers via `curl -I` and offline PWA behavior).
4. **Promote to Production & tag `v1.0.0`:**
   - Record the previous production deployment ID for rollback.
   - Promote the verified Preview deployment to Production in the Vercel Dashboard (or `npx vercel promote <preview-url>`).
   - Tag the release:
     ```bash
     git tag -a v1.0.0 -m "Release v1.0.0"
     git push origin v1.0.0
     ```
5. **Rollback:** In Vercel Dashboard → **Deployments**, click **`...` → Promote to Production** on the previous production deployment ID.

`vercel.json` configures SPA rewrites (`/(.*) -> /index.html`), immutable caching for `/assets/*`, `no-cache` for `sw.js` / `index.html`, and strict security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`).

---

## How Data Is Stored

PennyPath uses a **local-first** architecture (`src/storage/storage.ts`, `src/storage/config.ts`):

- **IndexedDB (`pennypath_db`):** Stores all financial and domain data (`keyval` object store for profile, transactions, envelopes, goals, obligations, reminders, budget plans, lesson progress, connected UPI/account links, and `schema_version`; `snapshots` object store for automatic undo snapshots).
- **`localStorage` (strict allow-list only):** Restricted by code (`UI_PREFERENCE_KEYS`) to non-financial UI preferences and flags (`pennypath_lang`, `pennypath_theme`, `pennypath_reduced_motion`, `pennypath_mode`, `pennypath_pitch_mode`, `pennypath_big_screen`, `pennypath_recent_categories`, and `pp_demo_*` / `pennypath_demo_*`). No balances, amounts, transactions, or UPI IDs are stored in `localStorage`.
- **Resilience:** If IndexedDB is blocked or unavailable (e.g., strict private browsing), `storage` automatically degrades to an in-memory session and displays `StorageInMemoryBanner` with a one-click **Export Backup** button.
- **Backup, Restore & Wipe:** In `/privacy` (**Privacy & Security**), you can export a schema-versioned JSON backup (`<= 2 MB`), preview and import backups (creating an automatic undo snapshot first), or permanently wipe all on-device data via **Delete all my data**.
- **Network Privacy:** Zero financial data is sent over the network. In `local-first` mode, the only external endpoint allowed by CSP is `https://api.mfapi.in` for public mutual-fund NAVs in Invest Lab. See [`PRIVACY_PROOF.md`](PRIVACY_PROOF.md) and [`DECISIONS.md`](DECISIONS.md) for full details.
