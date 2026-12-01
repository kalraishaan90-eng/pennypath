/**
 * PennyPath Storage Configuration
 *
 * Privacy-First Default: BACKEND_MODE = 'local-first'.
 * In local-first mode, all user financial data remains exclusively on this device.
 *
 * Storage rule enforced by `storage.save` / `storage.load`:
 *   - Financial & account data -> IndexedDB ("pennypath_db")
 *   - Non-financial UI preferences -> window.localStorage (this list only)
 */

export type BackendMode = 'local-first' | 'supabase';

const meta = import.meta as unknown as { env?: Record<string, string | undefined> };

export const BACKEND_MODE: BackendMode =
  meta.env?.VITE_BACKEND_MODE === 'supabase' ? 'supabase' : 'local-first';

export const DB_NAME = 'pennypath_db';
export const DB_VERSION = 1;

/**
 * Version of the persisted data *shape*. Bump this and register a migration in
 * `migrations.ts` whenever the shape of stored keys changes.
 */
export const CURRENT_SCHEMA_VERSION = 1;

export const STORE_NAME = 'keyval';
export const SNAPSHOT_STORE = 'snapshots';

// Maximum allowed backup file size: 2 Megabytes (2 MB)
export const MAX_BACKUP_SIZE_BYTES = 2 * 1024 * 1024;

/**
 * The ONLY keys permitted in window.localStorage.
 *
 * These carry display preferences, navigation state and demo-mode flags. None of
 * them contains money amounts, transactions, balances, bank/UPI identifiers,
 * goals, obligations or profile financial data.
 */
export const UI_PREFERENCE_KEYS = new Set([
  // Language / appearance
  'pennypath_lang',
  'pennypath_theme',
  'pennypath_reduced_motion',
  'i18nextLng',
  // Experience mode & presentation
  'pennypath_mode',
  'pennypath_pitch_mode',
  'pennypath_big_screen',
  // Local UI ordering only (envelope ids, never amounts)
  'pennypath_recent_categories',
  // Demo-mode flags (booleans, no financial content)
  'pp_demo_active',
  'pp_demo_persona',
  'pennypath_demo_mode',
  'pennypath_demo_persona',
]);

export function isUiPreference(key: string): boolean {
  return UI_PREFERENCE_KEYS.has(key);
}

/** Legacy localStorage keys that may hold financial data and must be migrated. */
export const LEGACY_FINANCIAL_PREFIXES = ['pennypath_', 'pp_demo_'];

/**
 * Keys that must never be included in an export/backup file: local session
 * identity and storage bookkeeping.
 */
export const NON_EXPORTABLE_KEYS = new Set([
  'schema_version',
  'pennypath_auth_user',
  'pennypath_is_guest',
]);
