import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';

const PROBE_KEY = 'pennypath_reload_probe';

describe('IndexedDB persistence across reloads', () => {
  beforeEach(async () => {
    const { storage } = await import('../storage');
    await storage.whenReady();
    await storage.wipe(false);
    await storage.clearSnapshots();
  });

  it('hydrates persisted records into the synchronous cache on boot', async () => {
    const first = await import('../storage');
    await first.storage.whenReady();

    await first.storage.save(PROBE_KEY, { balance: 42000, holder: 'Arjun Sharma' });
    await first.storage.save('pennypath_earner_envelopes', [
      { id: 'env-1', allocated: 12000, spent: 4200 },
    ]);

    // Simulate a full page reload: fresh module graph, same IndexedDB.
    vi.resetModules();
    const second = await import('../storage');
    await second.storage.whenReady();

    // Synchronous reads (what the repository uses on first render) must see it.
    expect(second.storage.getSync(PROBE_KEY, null)).toEqual({
      balance: 42000,
      holder: 'Arjun Sharma',
    });
    expect(second.storage.getSync('pennypath_earner_envelopes', [])).toEqual([
      { id: 'env-1', allocated: 12000, spent: 4200 },
    ]);

    // And the async read path must agree.
    expect(await second.storage.load(PROBE_KEY)).toEqual({
      balance: 42000,
      holder: 'Arjun Sharma',
    });
  });

  it('keeps financial records out of localStorage even with IndexedDB available', async () => {
    const { storage } = await import('../storage');
    await storage.whenReady();
    await storage.save(PROBE_KEY, { balance: 999 });

    expect(localStorage.getItem(PROBE_KEY)).toBeNull();
  });

  it('leaves a newer saved schema version untouched instead of corrupting it', async () => {
    const { storage } = await import('../storage');
    await storage.whenReady();
    await storage.save('schema_version', 99);
    await storage.save(PROBE_KEY, { untouched: true });

    await storage.migrate();

    expect(await storage.load('schema_version')).toBe(99);
    expect(await storage.load(PROBE_KEY)).toEqual({ untouched: true });
  });
});
