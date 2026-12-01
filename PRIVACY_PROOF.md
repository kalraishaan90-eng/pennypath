# PennyPath Privacy Proof — Local-First Mode (Phase 3A)

> **Document status:** Verified against the shipped code
> **Backend architecture:** `BACKEND_MODE = 'local-first'` (default)
> **Verification commands:** `npx vitest run src/storage` and `npm run build`
> **Scope:** PennyPath is not deployed with a server database. "Backend" here means the on-device data layer.

---

## 1. Executive summary

PennyPath stores personal finances on the device that enters them. There is no
account server, no sync endpoint and no analytics pipeline that receives
transactions, balances, income, goals, debts or bank/UPI identifiers.

What is actually implemented:

| Requirement | Implementation |
| :--- | :--- |
| IndexedDB persistence | `src/storage/storage.ts` on database `pennypath_db`, object store `keyval` (+ `snapshots`) |
| localStorage limited to UI prefs | Enforced in `save()` / `load()` via the `UI_PREFERENCE_KEYS` allow-list in `src/storage/config.ts` |
| Single storage module | `load()`, `save()`, `migrate()`, `exportAll()`, `importAll()`, `wipe()` — plus `createSnapshot()`, `restoreSnapshot()`, `clearSnapshots()`, `whenReady()` |
| Schema versioning | `schema_version` key + versioned registry in `src/storage/migrations.ts` |
| try/catch on every read/write | Every IndexedDB and localStorage path is guarded; failures downgrade to an in-memory session |
| App still opens if storage fails | In-memory fallback + `StorageInMemoryBanner` |
| Export / import | JSON download; strict validation, 2 MB cap, unknown shapes rejected, preview-before-apply |
| Auto-snapshot before destructive actions | `importAll()` and `wipe()` snapshot first; one-click Undo |
| Zero financial network requests | No financial data is ever placed in a request body, query string or header |

---

## 2. Where data lives

```
Browser
├── IndexedDB  "pennypath_db"
│   ├── keyval   (financial + account data)
│   │   ├── pennypath_<mode>_profile / pennypath_active_profile
│   │   ├── pennypath_<mode>_transactions
│   │   ├── pennypath_<mode>_envelopes
│   │   ├── pennypath_<mode>_goals
│   │   ├── pennypath_<mode>_obligations
│   │   ├── pennypath_<mode>_reminders
│   │   ├── pennypath_<mode>_budget_plan_<month>
│   │   ├── pennypath_lesson_progress / pennypath_risk_profiles
│   │   ├── pennypath_connected_upi_<mode>        (UPI VPAs, masked accounts)
│   │   ├── pennypath_connected_accounts_v1       (linked bank accounts)
│   │   ├── pennypath_user_categorization_rules   (learned merchant rules)
│   │   ├── pennypath_mfapi_cache                 (public NAV cache, no user data)
│   │   ├── pennypath_auth_user / pennypath_is_guest  (local session; excluded from exports)
│   │   └── schema_version
│   └── snapshots (single undo snapshot)
└── localStorage (ONLY these keys)
    ├── pennypath_lang / i18nextLng
    ├── pennypath_theme
    ├── pennypath_reduced_motion
    ├── pennypath_mode / pennypath_pitch_mode / pennypath_big_screen
    ├── pennypath_recent_categories   (envelope ids for UI ordering only)
    └── pp_demo_active / pp_demo_persona / pennypath_demo_mode / pennypath_demo_persona
```

No amount, balance, salary, transaction description, bank account number or VPA
is written to `localStorage`. This is enforced by code, not by convention:
`storage.save()` routes anything outside the allow-list to IndexedDB, and
`storage.getSync()` only consults `localStorage` for allow-listed keys.

### 2.1 Reload safety (hydration)

Writing to IndexedDB is only half of persistence. On boot,
`storage.whenReady()`:

1. opens `pennypath_db`,
2. migrates legacy `localStorage` financial keys (`pennypath_*`, `pp_demo_*`) into IndexedDB and deletes them from `localStorage`,
3. applies pending schema migrations,
4. hydrates every IndexedDB record into the synchronous cache used by the repository.

`AppContext.loadAllData()` and `AuthProvider` both await `whenReady()` before
reading, so a reload restores the saved ledger instead of silently re-seeding.
This is covered by `src/storage/__tests__/persistence.test.ts`, which simulates a
reload with a fresh module graph against the same IndexedDB.

### 2.2 Schema migrations

`schema_version` is stored alongside the data. `applyMigrations()` in
`src/storage/migrations.ts` applies each registered step exactly once, in
ascending version order, never mutating the input snapshot. The new version is
written only after every step succeeds, so an interrupted upgrade cannot leave
half-migrated data. If the stored version is *newer* than the running build
(e.g. a user opened an older deploy), the data is left untouched rather than
downgraded.

Coin-path for the future: bump `CURRENT_SCHEMA_VERSION`, append a migration,
add a case to `migrations.test.ts`.

---

## 3. Failure handling — never a white screen

| Failure | Behaviour |
| :--- | :--- |
| IndexedDB missing / `SecurityError` / private browsing | `initDb()` catches, switches to an in-memory store, app renders normally |
| Quota exceeded on write | Error caught per write; session continues in memory; banner explains the risk |
| Corrupt record / read error | Read returns the in-memory or default value; error logged, no crash |
| Connection terminated | Bundled `idb` `terminated` handler sets in-memory mode |
| Storage blocked before first render | `whenReady()` never rejects; routing proceeds |

`StorageInMemoryBanner` is mounted in `AppShell` and `LandingPage`, so the
message is visible both inside the app and on the first screen:
*"Device storage is restricted or unavailable… Your data will not persist once
this tab is closed."* It offers a one-click **Export Backup**.

---

## 4. Export, import, validation and undo

**Export** (`exportAll()`) produces a `schemaVersion`-tagged JSON package of the
active profile, envelopes, goals, obligations, reminders, transactions, budget
plans, lesson progress, risk profiles, learned rules, plus an `extras` map for
other on-device records (linked accounts, UPI links). Local session identity and
storage bookkeeping are excluded.

**Import** (`previewImport()` / `importAll()`) is strict:

1. **Size cap:** files over 2 MB are rejected before parsing.
2. **Parse + root shape:** must be a JSON object.
3. **App signature:** must identify as PennyPath.
4. **Schema version:** must be between 1 and the current version.
5. **Unknown top-level fields are rejected** (allow-list in `validator.ts`), so a
   foreign or tampered shape can never be written into the ledger.
6. **Entity validation:** transactions require finite non-negative amounts;
   envelopes, goals and reminders require ids.
7. **Preview before overwrite:** `BackupRestoreModal` shows profile, date,
   schema version and record counts, then requires explicit confirmation.

**Undo:** `importAll()` and `wipe()` call `createSnapshot()` first. The snapshot
lives in IndexedDB, survives a reload (hydrated on boot), and is consumed after
one `restoreSnapshot()`, so undo is available exactly once. "Delete everything"
uses `wipe(false)` + `clearSnapshots()`, which is genuinely permanent.

---

## 5. Network audit

### 5.1 Code-level audit

`grep -rn "fetch(\|XMLHttpRequest\|navigator.sendBeacon" src` finds only:

| Endpoint | Method | Request content | User financial data? |
| :--- | :--- | :--- | :--- |
| `https://api.mfapi.in/mf/{schemeCode}` | `GET` | Path = public scheme code; no cookies, no auth, no body | **No** — public NAV data for index funds |
| PWA service-worker precache | `GET` | Local app assets | **No** |

There is no analytics SDK, no telemetry endpoint, no cookie, and no external
script or font host in `index.html` (fonts are bundled via `@fontsource`).

The Supabase client is **not created** unless `BACKEND_MODE === 'supabase'`
(`src/auth/supabase.ts`). A local-first build with stray `VITE_SUPABASE_*` env
vars still makes zero auth or data requests.

### 5.2 Runtime proof

1. Open DevTools → **Network**, enable *Preserve log*, filter **Fetch/XHR**.
2. Use the app: add an expense, mark a bill paid, edit a goal, run the health
   score, export a backup.
3. Observe: no request whose URL, headers or body contains an amount, account
   number, VPA, transaction description or goal name. The only optional call is
   `api.mfapi.in/mf/{code}` (public NAV), and its payload is a bare scheme code.
4. Reload: the ledger comes back from IndexedDB with no network request.

### 5.3 Automated check

`src/storage/__tests__/networkPrivacy.test.ts` asserts that:

- `BACKEND_MODE` is `local-first` by default,
- `save`, `load` and `wipe` of a financial record trigger **zero** `fetch` calls,
- UPI accounts, connected accounts and learned rules produce **no**
  non-allow-listed `localStorage` keys.

Run: `npx vitest run src/storage/__tests__/networkPrivacy.test.ts`

---

## 6. Copy integrity

Every user-facing privacy statement was checked against the code above.

| Statement | Location | Status | Basis |
| :--- | :--- | :--- | :--- |
| "Your data is stored on this device" | Privacy Center, Landing, About | **True** | Financial records persist in local IndexedDB; no server database exists |
| "100% locally on your device … financial data lives in the browser IndexedDB; localStorage holds only display preferences" | Privacy Center | **True** | Matches `save()` routing and the `UI_PREFERENCE_KEYS` allow-list |
| "Zero data collection / no analytics" | Privacy Center, Footer | **True** | No analytics or telemetry code paths |
| "In-Memory Session Active — data will not persist" | `StorageInMemoryBanner` | **True** | Shown only when IndexedDB is unavailable, instead of pretending it saved |
| "Only `.json` backups up to 2 MB, validated before restore" | `BackupRestoreModal` | **True** | Size cap and strict validator in `validator.ts` |
| "You can undo the last import or deletion once" | Backup modal | **True** | Auto-snapshot + one-shot `restoreSnapshot()` |

---

## 7. Supabase mode (Phase 3B) — not active

`VITE_BACKEND_MODE=supabase` is the only way to enable a remote backend. It is
not enabled in this build, no Supabase client is instantiated by default, and
the "100% offline" claim above applies only to the local-first default. Choosing
Supabase mode requires its own privacy review, RLS tests, and updated copy — see
the Phase 3B requirements, which are intentionally out of scope here.

---

## 8. Known limits (stated honestly)

- **Device-level access:** anyone with access to this browser profile can read
  the IndexedDB data. PennyPath does not encrypt at rest beyond what the browser
  provides; the README's threat model applies.
- **Clearing site data** (browser settings, "clear cookies and site data")
  deletes the ledger permanently. Export a backup first.
- **No cross-device sync** by design. Moving devices requires export → import.
- **Public NAV requests** still reveal that this device viewed a public mutual
  fund scheme code; they carry no personal or financial data.
