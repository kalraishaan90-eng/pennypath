/**
 * Schema migrations for on-device data.
 *
 * Each migration transforms the whole persisted snapshot (key -> value) from the
 * previous version to `to`. Migrations must be pure and must never delete a key
 * unless they explicitly move its data somewhere safer.
 *
 * Adding a schema change:
 *   1. Bump CURRENT_SCHEMA_VERSION in ./config.ts
 *   2. Append an entry here with the new `to` version
 *   3. Add a test in ./__tests__/migrations.test.ts
 */

export type KeyValueSnapshot = Record<string, unknown>;

export interface SchemaMigration {
  /** Schema version this migration produces. */
  to: number;
  description: string;
  migrate: (snapshot: KeyValueSnapshot) => KeyValueSnapshot;
}

const DEMO_PROFILE_NAMES = new Set([
  'Arjun Sharma',
  'Meena Patel',
  'Aarav Verma',
  'Rohan Sharma',
  'Rohan',
]);

const SEEDED_GOAL_IDS = new Set([
  'goal-st-1',
  'goal-st-2',
  'goal-hh-1',
  'goal-hh-2',
  'goal-hh-3',
  'goal-er-1',
  'goal-er-2',
  'goal-er-3',
]);

const SEEDED_REMINDER_IDS = new Set([
  'rem-st-1',
  'rem-st-2',
  'rem-st-3',
  'rem-hh-1',
  'rem-hh-2',
  'rem-hh-3',
  'rem-hh-4',
  'rem-er-1',
  'rem-er-2',
  'rem-er-3',
  'rem-er-4',
  'rem-er-bike-emi',
]);

const SEEDED_CONNECTED_ACCOUNT_IDS = new Set([
  'acc-hdfc-01',
  'acc-sbi-02',
  'acc-icici-03',
]);

const SEEDED_UPI_VPAS = new Set([
  'arjun@okaxis',
  'meena@okhdfcbank',
  'aarav@ybl',
]);

const SEEDED_TX_DESCRIPTIONS = new Set([
  'Bike Loan EMI (Bajaj Pulsar)',
  'Bajaj Auto Finance Bike EMI (Auto-debit)',
  'reminders.items.bike_loan_emi',
]);

const SEEDED_OBLIGATION_TITLES = new Set([
  'Bike Loan EMI (Bajaj Pulsar)',
  'PG Rent & Maintenance',
  'High-speed Fiber Broadband',
  'Neighborhood Gym Membership',
  'OTT Bundle (Netflix & Hotstar)',
  'Monthly Ration & Kirana Store',
  'Children School Tuition & Bus',
  'Neighborhood Chit Fund / BC',
  'Electricity & Piped Gas Bill',
  'Family Health & Term Insurance',
  'Hostel Mess & Tiffin Bill',
  '5G Unlimited Mobile Recharge',
  'LeetCode & Cloud Dev Lab Sub',
  'Metro Pass & Two-Wheeler Petrol',
]);

function isDemoProfileRecord(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  const rec = val as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id : '';
  const name = typeof rec.name === 'string' ? rec.name.trim() : '';
  return (
    id.startsWith('demo-') ||
    id.startsWith('usr-demo-') ||
    DEMO_PROFILE_NAMES.has(name)
  );
}

function isDemoBudgetPlanRecord(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  const id = typeof (val as Record<string, unknown>).id === 'string'
    ? ((val as Record<string, unknown>).id as string)
    : '';
  return id.startsWith('bp-demo-') || id.startsWith('bp-arjun-');
}

function purgeSeededDemoData(snapshot: KeyValueSnapshot): KeyValueSnapshot {
  const next: KeyValueSnapshot = { ...snapshot };
  let hadDemoProfileOrPlan = false;

  for (const [key, val] of Object.entries(next)) {
    if (
      key.startsWith('pp_demo_') ||
      key === 'pennypath_demo_mode' ||
      key === 'pennypath_demo_persona' ||
      key === 'pennypath_pitch_mode'
    ) {
      delete next[key];
      continue;
    }

    if (key === 'pennypath_auth_user' && val && typeof val === 'object') {
      const user = val as Record<string, unknown>;
      const uid = typeof user.id === 'string' ? user.id : '';
      const email = typeof user.email === 'string' ? user.email : '';
      if (uid.startsWith('demo-') || email.endsWith('@pennypath.demo')) {
        hadDemoProfileOrPlan = true;
        delete next[key];
      }
      continue;
    }

    if (
      (key === 'pennypath_active_profile' || /^pennypath_(earner|household|student)_profile$/.test(key)) &&
      isDemoProfileRecord(val)
    ) {
      hadDemoProfileOrPlan = true;
      delete next[key];
      continue;
    }

    if (
      (key === 'pennypath_active_budget_plan' || /^pennypath_((earner|household|student)_)?budget_plan_/.test(key)) &&
      isDemoBudgetPlanRecord(val)
    ) {
      hadDemoProfileOrPlan = true;
      delete next[key];
      continue;
    }
  }

  for (const [key, val] of Object.entries(next)) {
    if (!Array.isArray(val)) continue;

    if (/^pennypath_((earner|household|student)_)?transactions$/.test(key)) {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const tx = item as Record<string, unknown>;
        const id = typeof tx.id === 'string' ? tx.id : '';
        const desc = typeof tx.description === 'string' ? tx.description : '';
        const obId = typeof tx.obligationId === 'string' ? tx.obligationId : '';
        if (/^tx-(arjun|meena|aarav|rohan)-\d+$/.test(id)) return false;
        if (obId.startsWith('ob-demo-')) return false;
        if (SEEDED_TX_DESCRIPTIONS.has(desc)) return false;
        return true;
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
      continue;
    }

    if (/^pennypath_((earner|household|student)_)?obligations$/.test(key)) {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const ob = item as Record<string, unknown>;
        const id = typeof ob.id === 'string' ? ob.id : '';
        const title = typeof ob.title === 'string' ? ob.title : '';
        if (id.startsWith('ob-demo-')) return false;
        if (title === 'Bike Loan EMI (Bajaj Pulsar)') return false;
        if (hadDemoProfileOrPlan && SEEDED_OBLIGATION_TITLES.has(title)) return false;
        return true;
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
      continue;
    }

    if (/^pennypath_((earner|household|student)_)?reminders$/.test(key)) {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const rem = item as Record<string, unknown>;
        const id = typeof rem.id === 'string' ? rem.id : '';
        const obId = typeof rem.obligationId === 'string' ? rem.obligationId : '';
        const titleKey = typeof rem.titleKey === 'string' ? rem.titleKey : '';
        const customTitle = typeof rem.customTitle === 'string' ? rem.customTitle : '';
        if (SEEDED_REMINDER_IDS.has(id)) return false;
        if (obId.startsWith('ob-demo-')) return false;
        if (titleKey === 'reminders.items.bike_loan_emi') return false;
        if (customTitle === 'Bike Loan EMI (Bajaj Pulsar)') return false;
        return true;
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
      continue;
    }

    if (/^pennypath_((earner|household|student)_)?goals$/.test(key)) {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const goal = item as Record<string, unknown>;
        const id = typeof goal.id === 'string' ? goal.id : '';
        if (id.startsWith('goal-demo-') || SEEDED_GOAL_IDS.has(id)) return false;
        return true;
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
      continue;
    }

    if (/^pennypath_((earner|household|student)_)?envelopes$/.test(key)) {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const env = item as Record<string, unknown>;
        const id = typeof env.id === 'string' ? env.id : '';
        if (/^env-(st|hh|er)-\d+$/.test(id)) return false;
        if (hadDemoProfileOrPlan && /^env-(earner|household|student)-\d+$/.test(id)) return false;
        return true;
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
      continue;
    }

    if (key === 'pennypath_connected_accounts_v1') {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const acc = item as Record<string, unknown>;
        const id = typeof acc.id === 'string' ? acc.id : '';
        return acc.isDemo !== true && !SEEDED_CONNECTED_ACCOUNT_IDS.has(id);
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
      continue;
    }

    if (key.startsWith('pennypath_connected_upi_')) {
      const cleaned = val.filter((item) => {
        if (!item || typeof item !== 'object') return false;
        const upi = item as Record<string, unknown>;
        const id = typeof upi.id === 'string' ? upi.id : '';
        const vpa = typeof upi.vpa === 'string' ? upi.vpa : '';
        return !['upi-earner-1', 'upi-household-1', 'upi-student-1'].includes(id) && !SEEDED_UPI_VPAS.has(vpa);
      });
      if (cleaned.length === 0) delete next[key];
      else next[key] = cleaned;
    }
  }

  return next;
}

/**
 * Version 1 is the initial local-first schema.
 * Version 2 strips any legacy seeded/demo records (such as Bike Loan EMI or
 * Arjun/Meena/Aarav sample ledgers) while preserving real user-created data.
 */
export const SCHEMA_MIGRATIONS: SchemaMigration[] = [
  {
    to: 1,
    description: 'Initial local-first schema (IndexedDB keyval store)',
    migrate: (snapshot) => snapshot,
  },
  {
    to: 2,
    description: 'Purge legacy seeded/demo test data while preserving user records',
    migrate: purgeSeededDemoData,
  },
];

export interface MigrationResult {
  snapshot: KeyValueSnapshot;
  version: number;
  applied: number[];
}

/**
 * Applies every migration with `fromVersion < to <= toVersion`, in ascending
 * order. Never mutates the input snapshot. Throws if a step fails, so the caller
 * can leave the stored version untouched (data is never half-migrated).
 */
export function applyMigrations(
  snapshot: KeyValueSnapshot,
  fromVersion: number,
  toVersion: number,
  migrations: SchemaMigration[] = SCHEMA_MIGRATIONS
): MigrationResult {
  let current: KeyValueSnapshot = { ...snapshot };
  let version = fromVersion;
  const applied: number[] = [];

  const ordered = [...migrations].sort((a, b) => a.to - b.to);

  for (const migration of ordered) {
    if (migration.to <= version || migration.to > toVersion) continue;
    const next = migration.migrate(current);
    if (!next || typeof next !== 'object' || Array.isArray(next)) {
      throw new Error(`Migration to v${migration.to} returned an invalid snapshot.`);
    }
    current = next;
    version = migration.to;
    applied.push(migration.to);
  }

  return { snapshot: current, version, applied };
}
