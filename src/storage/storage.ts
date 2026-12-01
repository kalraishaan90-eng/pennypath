import { openDB, IDBPDatabase } from 'idb';
import {
  DB_NAME,
  DB_VERSION,
  STORE_NAME,
  SNAPSHOT_STORE,
  CURRENT_SCHEMA_VERSION,
  UI_PREFERENCE_KEYS,
  LEGACY_FINANCIAL_PREFIXES,
  NON_EXPORTABLE_KEYS,
  isUiPreference,
} from './config';
import { applyMigrations } from './migrations';
import type { StorageStatus, PennyPathBackupData, ImportPreview } from './types';
import { validateBackupJson } from './validator';

type StatusListener = (status: StorageStatus) => void;
type KeyValueSnapshot = Record<string, unknown>;

const SNAPSHOT_KEY = 'last_undo_snapshot';

class PennyPathStorage {
  private dbPromise: Promise<IDBPDatabase | null> | null = null;
  private readyPromise: Promise<void> | null = null;
  private inMemoryStore: Map<string, unknown> = new Map();
  private snapshotInMemory: string | null = null;
  private isInMemory = false;
  private failureReason: string | null = null;
  private listeners: Set<StatusListener> = new Set();

  constructor() {
    // Probe storage early so the banner can report a blocked device, but never
    // let a rejection escape: the app must always boot.
    void this.whenReady();
  }

  /**
   * Resolves once legacy data has been migrated, the schema is current, and
   * IndexedDB has been hydrated into the synchronous cache. Never rejects.
   */
  public whenReady(): Promise<void> {
    if (!this.readyPromise) {
      this.readyPromise = this.bootstrap();
    }
    return this.readyPromise;
  }

  private async bootstrap(): Promise<void> {
    try {
      const db = await this.initDb();
      if (!db || this.isInMemory) return;
      await this.migrate();
      await this.hydrate();
    } catch (err) {
      const message = (err as Error)?.message || 'Unknown storage error';
      console.warn('[PennyPath Storage] Boot failed, continuing in memory:', message);
      this.setInMemory(true, `Storage unavailable (${message}). Session data will not persist.`);
    }
  }

  /**
   * Initializes IndexedDB with error handling for private browsing / blocked storage.
   */
  private async initDb(): Promise<IDBPDatabase | null> {
    if (this.dbPromise) {
      return this.dbPromise;
    }

    this.dbPromise = (async () => {
      try {
        if (typeof window === 'undefined' || !window.indexedDB) {
          this.setInMemory(true, 'IndexedDB is not available in this environment.');
          return null;
        }

        const db = await openDB(DB_NAME, DB_VERSION, {
          upgrade(db) {
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME);
            }
            if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
              db.createObjectStore(SNAPSHOT_STORE);
            }
          },
          blocked() {
            console.warn('[PennyPath Storage] IndexedDB access blocked by another tab or session.');
          },
          blocking() {
            console.warn('[PennyPath Storage] IndexedDB closing to allow version upgrade in another tab.');
          },
          terminated: () => {
            console.warn('[PennyPath Storage] IndexedDB connection terminated unexpectedly.');
            this.setInMemory(true, 'IndexedDB connection was terminated unexpectedly.');
          },
        });

        this.isInMemory = false;
        this.failureReason = null;
        this.notifyListeners();
        return db;
      } catch (err) {
        const errorMsg = (err as Error)?.message || 'IndexedDB initialization failed';
        console.warn('[PennyPath Storage] Falling back to safe in-memory session:', errorMsg);
        this.setInMemory(true, `IndexedDB restricted (${errorMsg}). Session data will not persist.`);
        return null;
      }
    })();

    return this.dbPromise;
  }

  /**
   * Copies every persisted record into the synchronous cache so `getSync()`
   * returns real data on the first render after a reload. Keys already written
   * during this session win over persisted values.
   */
  private async hydrate(): Promise<void> {
    try {
      const db = await this.initDb();
      if (!db || this.isInMemory) return;

      const keys = await db.getAllKeys(STORE_NAME);
      for (const key of keys) {
        const name = String(key);
        if (this.inMemoryStore.has(name)) continue;
        const value = await db.get(STORE_NAME, key);
        if (value !== undefined) {
          this.inMemoryStore.set(name, value);
        }
      }

      // Restore the pending undo snapshot pointer so Undo survives a reload.
      const snapshot = await db.get(SNAPSHOT_STORE, SNAPSHOT_KEY);
      if (typeof snapshot === 'string' && snapshot.length > 0) {
        this.snapshotInMemory = snapshot;
      }
      this.notifyListeners();
    } catch (err) {
      console.warn('[PennyPath Storage] Hydration failed, continuing with in-memory data:', err);
    }
  }

  private setInMemory(inMemory: boolean, reason: string | null) {
    this.isInMemory = inMemory;
    this.failureReason = reason;
    this.notifyListeners();
  }

  public getStorageStatus(): StorageStatus {
    return {
      isInMemory: this.isInMemory,
      reason: this.failureReason,
      dbAvailable: !this.isInMemory,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastSnapshotTimestamp: this.canUndo() ? new Date().toISOString() : null,
    };
  }

  /**
   * Synchronous read for values already hydrated into the cache.
   * Only UI preferences may be read from window.localStorage.
   */
  public getSync<T>(key: string, defaultValue?: T): T {
    if (isUiPreference(key)) {
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          const raw = window.localStorage.getItem(key);
          if (raw !== null) {
            try {
              return JSON.parse(raw);
            } catch {
              return raw as unknown as T;
            }
          }
        } catch {
          // fall through to memory
        }
      }
    }

    if (this.inMemoryStore.has(key)) {
      return this.inMemoryStore.get(key) as T;
    }
    return defaultValue as T;
  }

  /**
   * Synchronous cache set + async persistence trigger
   */
  public setSync<T>(key: string, value: T): void {
    this.inMemoryStore.set(key, value);
    this.save(key, value).catch((err) => {
      console.warn(`[PennyPath Storage] Background persist failed for "${key}":`, err);
    });
  }

  public subscribeStorageStatus(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getStorageStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    const status = this.getStorageStatus();
    for (const listener of this.listeners) {
      try {
        listener(status);
      } catch (e) {
        console.error('Error in storage status listener:', e);
      }
    }
  }

  /**
   * Safe read: load a key from IndexedDB, falling back to the memory cache.
   */
  public async load<T>(key: string, defaultValue?: T): Promise<T> {
    // 1. UI Preferences: stored only in window.localStorage
    if (isUiPreference(key)) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem(key);
          if (raw !== null) {
            try {
              return JSON.parse(raw);
            } catch {
              return raw as unknown as T;
            }
          }
        }
      } catch {
        // Fall back to memory
      }
      return (this.inMemoryStore.has(key)
        ? (this.inMemoryStore.get(key) as T)
        : (defaultValue as T));
    }

    // 2. Financial & domain data: IndexedDB only
    try {
      const db = await this.initDb();
      if (db && !this.isInMemory) {
        const val = await db.get(STORE_NAME, key);
        if (val !== undefined && val !== null) {
          return val as T;
        }
      }
    } catch (err) {
      console.warn(`[PennyPath Storage] Error loading key "${key}":`, err);
      this.setInMemory(true, 'Storage read error. Session running in memory.');
    }

    if (this.inMemoryStore.has(key)) {
      return this.inMemoryStore.get(key) as T;
    }

    return defaultValue as T;
  }

  /**
   * Safe write: save financial data to IndexedDB, UI preferences to localStorage.
   */
  public async save<T>(key: string, value: T): Promise<void> {
    this.inMemoryStore.set(key, value);

    if (isUiPreference(key)) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const stringVal = typeof value === 'string' ? value : JSON.stringify(value);
          window.localStorage.setItem(key, stringVal);
        }
      } catch {
        // Memory cache already holds the value for this session.
      }
      return;
    }

    try {
      const db = await this.initDb();
      if (db && !this.isInMemory) {
        await db.put(STORE_NAME, value, key);
      }
    } catch (err) {
      console.warn(`[PennyPath Storage] Error saving key "${key}":`, err);
      this.setInMemory(true, 'Storage write quota exceeded or restricted. Data stored in-memory.');
    }
  }

  /**
   * Safe delete
   */
  public async remove(key: string): Promise<void> {
    this.inMemoryStore.delete(key);

    if (isUiPreference(key)) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // ignore
      }
      return;
    }

    try {
      const db = await this.initDb();
      if (db && !this.isInMemory) {
        await db.delete(STORE_NAME, key);
      }
    } catch (err) {
      console.warn(`[PennyPath Storage] Error removing key "${key}":`, err);
    }
  }

  /**
   * Migrate:
   * 1. Move any legacy financial localStorage keys into IndexedDB and purge them.
   * 2. Apply registered schema migrations, then record the new version.
   */
  public async migrate(): Promise<void> {
    try {
      await this.migrateLegacyLocalStorage();

      const storedVersion = Number(await this.load<unknown>('schema_version', 0)) || 0;

      if (storedVersion > CURRENT_SCHEMA_VERSION) {
        // Data written by a newer app version: never rewrite it.
        console.warn(
          `[PennyPath Storage] Saved schema v${storedVersion} is newer than this build (v${CURRENT_SCHEMA_VERSION}). Leaving data untouched.`
        );
        return;
      }

      if (storedVersion >= CURRENT_SCHEMA_VERSION) return;

      const snapshot = await this.getAllData();
      delete snapshot.schema_version;

      const { snapshot: migrated, version } = applyMigrations(
        snapshot,
        storedVersion,
        CURRENT_SCHEMA_VERSION
      );

      for (const key of Object.keys(snapshot)) {
        if (!(key in migrated)) {
          await this.remove(key);
        }
      }

      for (const [key, value] of Object.entries(migrated)) {
        if (JSON.stringify(snapshot[key]) !== JSON.stringify(value)) {
          await this.save(key, value);
        }
      }

      // Clear any residual demo flags in localStorage so an existing phone install
      // never stays stuck in demo mode after migrating to v2.
      if (version >= 2 && typeof window !== 'undefined' && window.localStorage) {
        try {
          for (const k of [
            'pp_demo_active',
            'pp_demo_persona',
            'pennypath_demo_mode',
            'pennypath_demo_persona',
            'pennypath_pitch_mode',
          ]) {
            window.localStorage.removeItem(k);
          }
        } catch {
          // ignore
        }
      }

      // Only record the new version after every step succeeded.
      await this.save('schema_version', version);
      if (version !== storedVersion) {
        console.info(`[PennyPath Storage] Schema migrated v${storedVersion} → v${version}.`);
      }
    } catch (err) {
      console.warn('[PennyPath Storage] Migration encountered non-fatal notice:', err);
    }
  }

  private async migrateLegacyLocalStorage(): Promise<void> {
    if (typeof window === 'undefined' || !window.localStorage) return;

    const legacyKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        !UI_PREFERENCE_KEYS.has(key) &&
        LEGACY_FINANCIAL_PREFIXES.some((prefix) => key.startsWith(prefix))
      ) {
        legacyKeys.push(key);
      }
    }

    if (legacyKeys.length === 0) return;

    console.info(
      `[PennyPath Storage] Moving ${legacyKeys.length} legacy localStorage key(s) into IndexedDB...`
    );

    for (const key of legacyKeys) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw === null) continue;

        let parsed: unknown = raw;
        try {
          parsed = JSON.parse(raw);
        } catch {
          // Keep raw string as-is
        }

        await this.save(key, parsed);
        window.localStorage.removeItem(key);
      } catch (err) {
        console.warn(`[PennyPath Storage] Could not migrate legacy key "${key}":`, err);
      }
    }
  }

  /**
   * Auto-snapshot before destructive action (import, delete all) so undo is possible once.
   */
  public async createSnapshot(): Promise<string> {
    try {
      const allData = await this.getAllData();
      const serialized = JSON.stringify(allData);
      this.snapshotInMemory = serialized;

      const db = await this.initDb();
      if (db && !this.isInMemory) {
        await db.put(SNAPSHOT_STORE, serialized, SNAPSHOT_KEY);
      }
      this.notifyListeners();
      return serialized;
    } catch (err) {
      console.warn('[PennyPath Storage] Snapshot creation failed:', err);
      return '';
    }
  }

  public canUndo(): boolean {
    return Boolean(this.snapshotInMemory);
  }

  /**
   * Permanently discard undo history (used by "delete everything").
   */
  public async clearSnapshots(): Promise<void> {
    this.snapshotInMemory = null;
    try {
      const db = await this.initDb();
      if (db && !this.isInMemory) {
        await db.delete(SNAPSHOT_STORE, SNAPSHOT_KEY);
      }
    } catch (err) {
      console.warn('[PennyPath Storage] Could not clear snapshots:', err);
    }
    this.notifyListeners();
  }

  /**
   * Restore previous auto-snapshot (undo once)
   */
  public async restoreSnapshot(): Promise<boolean> {
    try {
      let serialized = this.snapshotInMemory;
      if (!serialized) {
        const db = await this.initDb();
        if (db && !this.isInMemory) {
          serialized = (await db.get(SNAPSHOT_STORE, SNAPSHOT_KEY)) ?? null;
        }
      }

      if (!serialized) {
        console.warn('[PennyPath Storage] No snapshot available to restore.');
        return false;
      }

      const parsed = JSON.parse(serialized) as Record<string, unknown>;
      await this.wipe(false); // Wipe without creating another snapshot

      for (const [key, value] of Object.entries(parsed)) {
        await this.save(key, value);
      }

      // Consume snapshot so undo is one-time
      await this.clearSnapshots();
      return true;
    } catch (err) {
      console.error('[PennyPath Storage] Failed to restore snapshot:', err);
      return false;
    }
  }

  /**
   * Gather every persisted domain record (for backup / snapshot).
   */
  private async getAllData(): Promise<KeyValueSnapshot> {
    const data: KeyValueSnapshot = {};

    try {
      const db = await this.initDb();
      if (db && !this.isInMemory) {
        const keys = await db.getAllKeys(STORE_NAME);
        for (const key of keys) {
          data[String(key)] = await db.get(STORE_NAME, key);
        }
        return data;
      }
    } catch {
      // Fall back to in-memory
    }

    for (const [k, v] of this.inMemoryStore.entries()) {
      data[k] = v;
    }
    return data;
  }

  /**
   * Export complete financial backup package
   */
  public async exportAll(): Promise<PennyPathBackupData> {
    const rawData = await this.getAllData();

    const activeProfile =
      (rawData['pennypath_active_profile'] as any) ?? (rawData['pennypath_earner_profile'] as any) ?? null;
    const mode = activeProfile?.mode || 'earner';

    const pick = <T>(key: string, fallback: T): T => {
      const scoped = rawData[`pennypath_${mode}_${key}`];
      const legacy = rawData[`pennypath_${key}`];
      return ((scoped ?? legacy ?? fallback) as T);
    };

    const envelopes = pick<any[]>('envelopes', []);
    const goals = pick<any[]>('goals', []);
    const obligations = pick<any[]>('obligations', []);
    const reminders = pick<any[]>('reminders', []);
    const transactions = pick<any[]>('transactions', []);
    const lessonProgress = (rawData['pennypath_lesson_progress'] as any[]) || [];
    const riskProfiles = (rawData['pennypath_risk_profiles'] as any[]) || [];
    const userRules = (rawData['pennypath_user_rules'] as any[]) || [];

    const budgetPlans: any[] = [];
    for (const [key, value] of Object.entries(rawData)) {
      if (key.startsWith(`pennypath_${mode}_budget_plan_`) && value) {
        budgetPlans.push(value);
      }
    }

    // Everything else that is real user data (connected accounts, UPI links,
    // learned categorisation rules) so a restore is a true restore.
    const mappedKeys = new Set([
      'pennypath_active_profile',
      'pennypath_envelopes',
      'pennypath_goals',
      'pennypath_obligations',
      'pennypath_reminders',
      'pennypath_transactions',
      'pennypath_lesson_progress',
      'pennypath_risk_profiles',
      'pennypath_user_rules',
    ]);
    const extras: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rawData)) {
      if (mappedKeys.has(key) || NON_EXPORTABLE_KEYS.has(key)) continue;
      if (key.startsWith(`pennypath_${mode}_budget_plan_`)) continue;
      extras[key] = value;
    }

    return {
      app: 'PennyPath',
      version: '1.0.0',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      activeProfile: activeProfile as PennyPathBackupData['activeProfile'],
      envelopes,
      goals,
      reminders,
      obligations,
      transactions,
      budgetPlans,
      lessonProgress,
      riskProfiles,
      userRules,
      extras,
      meta: {
        totalTransactions: transactions.length,
        totalEnvelopes: envelopes.length,
        totalGoals: goals.length,
        totalReminders: reminders.length,
        totalObligations: obligations.length,
        appVersion: '1.0.0',
      },
    };
  }

  /**
   * Triggers download of backup JSON file in browser environment
   */
  public async downloadBackupFile(): Promise<void> {
    const backup = await this.exportAll();
    const jsonStr = JSON.stringify(backup, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pennypath_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Preview an import file before applying it
   */
  public previewImport(jsonInput: string): ImportPreview {
    return validateBackupJson(jsonInput);
  }

  /**
   * Import validated backup:
   * 1. Validates strict schema & file size (<= 2 MB)
   * 2. Auto-snapshots current state for Undo
   * 3. Restores the backup over the current data
   */
  public async importAll(
    input: string | PennyPathBackupData
  ): Promise<{ success: boolean; preview: ImportPreview }> {
    const jsonString = typeof input === 'string' ? input : JSON.stringify(input);
    const preview = this.previewImport(jsonString);

    if (!preview.isValid || !preview.data) {
      return { success: false, preview };
    }

    // Destructive action: Auto-snapshot first for 1-click Undo
    await this.createSnapshot();

    const data = preview.data;
    const mode = data.activeProfile?.mode || 'earner';

    if (data.activeProfile) {
      await this.save('pennypath_active_profile', data.activeProfile);
      await this.save(`pennypath_${mode}_profile`, data.activeProfile);
    }
    if (data.envelopes) {
      await this.save(`pennypath_${mode}_envelopes`, data.envelopes);
    }
    if (data.goals) {
      await this.save(`pennypath_${mode}_goals`, data.goals);
    }
    if (data.reminders) {
      await this.save(`pennypath_${mode}_reminders`, data.reminders);
    }
    if (data.obligations) {
      await this.save(`pennypath_${mode}_obligations`, data.obligations);
    }
    if (data.transactions) {
      await this.save(`pennypath_${mode}_transactions`, data.transactions);
      await this.save('pennypath_transactions', data.transactions);
    }
    if (data.budgetPlans) {
      for (const bp of data.budgetPlans) {
        await this.save(`pennypath_${mode}_budget_plan_${bp.month}`, bp);
      }
    }
    if (data.lessonProgress) {
      await this.save('pennypath_lesson_progress', data.lessonProgress);
    }
    if (data.riskProfiles) {
      await this.save('pennypath_risk_profiles', data.riskProfiles);
    }
    if (data.userRules) {
      await this.save('pennypath_user_rules', data.userRules);
    }
    if (data.extras) {
      for (const [key, value] of Object.entries(data.extras)) {
        if (NON_EXPORTABLE_KEYS.has(key)) continue;
        await this.save(key, value);
      }
    }

    await this.save('schema_version', Math.min(data.schemaVersion || 1, CURRENT_SCHEMA_VERSION));
    this.notifyListeners();

    return { success: true, preview };
  }

  /**
   * Wipe all financial data (with auto-snapshot for undo)
   */
  public async wipe(createSnapshotFirst = true): Promise<void> {
    if (createSnapshotFirst) {
      await this.createSnapshot();
    }

    this.inMemoryStore.clear();

    try {
      const db = await this.initDb();
      if (db && !this.isInMemory) {
        await db.clear(STORE_NAME);
      }
    } catch (err) {
      console.warn('[PennyPath Storage] Wipe error in IndexedDB:', err);
    }

    this.notifyListeners();
  }
}

export const storage = new PennyPathStorage();
