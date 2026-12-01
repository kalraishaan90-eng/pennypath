# Security Decisions (Phase 4)

Every deviation from the default lock-down, and every security-relevant product
choice, is recorded here. If you change one of these, change this file too.

## Content-Security-Policy

Shipped header (identical in `vercel.json` and in `vite.config.ts` for
`vite preview`):

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline' fonts.googleapis.com;
font-src 'self' fonts.gstatic.com data:;
img-src 'self' data:;
connect-src 'self' https://api.mfapi.in;
frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none';
```

- **`script-src 'self'` — no `'unsafe-inline'`.** Verified against the production
  build: `dist/index.html` contains only external module `<script src>` tags, no
  inline scripts, and there are zero CDN scripts. The dev server
  (`vite dev`) uses a separate, looser CSP because Vite's HMR client injects
  inline scripts; that header never reaches Vercel.
- **`style-src 'unsafe-inline'` stays.** React writes inline `style` attributes
  and Recharts injects inline styles, which count as inline styles under CSP.
  TODO: move to nonces/hashes if we ever emit inline `<style>` blocks.
- **`font-src` / `style-src` allow `fonts.googleapis.com` / `fonts.gstatic.com`
  for compatibility, but nothing is loaded from them.** All fonts are
  self-hosted via `@fontsource/*` and bundled, so no request leaves the origin.
- **`connect-src https://api.mfapi.in` is intentional and minimal.** The
  Investment Lab fetches live mutual-fund NAVs from that single public endpoint
  (`src/services/marketApi.ts`, `src/services/mfIndexFunds.ts`), with a 2–3.5 s
  abort timeout and a fully offline fallback snapshot. Removing the host from
  CSP would silently break the "live NAV" indicator; it is the only third-party
  origin the app can reach. No other external host is allowed.
- **Supabase hosts are NOT in the shipped CSP.** The app defaults to
  `BACKEND_MODE = 'local-first'` and never constructs a Supabase client in that
  mode, so a local-first deployment must not be able to reach it.
  **If you deploy a supabase-mode build, add this to `connect-src` in
  `vercel.json`:** ` https://*.supabase.co wss://*.supabase.co` (and confirm
  `VITE_BACKEND_MODE=supabase`). Auth will fail without it — that is the
  intended trade-off, not a bug.
- `frame-ancestors 'none'` plus `X-Frame-Options: DENY` block clickjacking (the
  latter for older browsers that ignore CSP).
- `form-action 'self'` and `base-uri 'self'` block form hijacking and `<base>`
  injection; `object-src 'none'` blocks plugin content.

## Permissions

`Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(),
usb=(), accelerometer=(), gyroscope=(), magnetometer=(), display-capture=(),
browsing-topics=()`.

Camera is allowed for our own origin only because Scan asks for it — see below.
Everything else is explicitly off.

## Scan & Pay (UPI): no payment processing, ever

PennyPath does **not** move money, does not simulate a payment, does not collect
a UPI PIN, and does not claim a payment succeeded. The old flow (PIN keypad →
"Processing… Communicating with NPCI UPI Switch" → "Payment Successful" with a
fabricated `UPI/...` reference) was removed in Phase 4 as misleading.

What remains:

1. A UPI QR / `upi://pay?...` string is read (camera or uploaded QR image decoded locally via the browser's `BarcodeDetector` with bundled `jsQR` fallback — no upload, or pasted by the user).
2. `parseUpiString` validates it: must start with `upi://pay`, ≤ 2048 chars, no control characters, ≤ 32 params, sane `pa` VPA, `cu` must be INR, `am` must match `^\d{1,6}(\.\d{1,2})?$` and be ₹1–₹1,00,000. It only ever *pre-fills* a form; nothing is executed or opened automatically.
3. The user pays in their own UPI app (an explicit tap opens the `upi://` intent link; no auto-navigation).
4. The user logs the amount + item as a **self-reported** expense, which is what updates the budget. The entry reference is local (`PP-…`), never presented as a bank/NPCI reference.

Copy in the UI states plainly: "PennyPath does not move money. Payment happens in your UPI app." Camera permission is requested only after the user taps "Open Camera Scanner", streams are stopped on close/tab switch, and denial is handled with image-upload and paste-instead fallbacks. Browsers without `BarcodeDetector` (such as iOS Safari and Firefox) decode QR frames locally via the bundled `jsQR` fallback.

## XSS

- `innerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `eval` and
  `new Function` are unused in application code (grep-verified). All user text
  is rendered as React text nodes.
- Scanned/pasted UPI content is validated and then used only as typed values
  (strings/numbers) in JSX and in a generated `upi://` URL — never as markup.
- No except clauses: zero risky sinks.

## External links

All outbound anchors (`InvestLabScreen`, payment deep link) use
`target="_blank"` with `rel="noopener noreferrer"`; `window.open` for the UPI
intent passes `'noopener,noreferrer'`. No redirect targets are taken from the
URL, so there is no open-redirect surface.

## Errors

`ErrorBoundary` catches render errors and installs `window.onerror` /
`window.onunhandledrejection` handlers. It shows a friendly screen with Reload
and "Export my data" (local backup JSON) and never renders stack traces in
production (they are logged only in DEV builds).

## Build & dependencies

- `vite build` is minified (esbuild), `sourcemap: false`, and drops all
  `console`/`debugger` calls in production (`esbuild.drop`).
- `npm audit` (2026-11-30): 0 critical, 0 high, 6 moderate (transitive, dev/build
  tooling). Lockfile is committed.
- `date-fns` was removed as unused. `fake-indexeddb` is used only by tests but
  remains in `dependencies` (runtime-inert).
