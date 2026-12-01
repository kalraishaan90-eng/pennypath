// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import enLocale from '../i18n/locales/en.json';
import hiLocale from '../i18n/locales/hi.json';
import i18n from '../i18n';
import { formatINR } from '../engine/currency';
import { getContrastRatio } from '../utils/contrast';
import { computeHomeDashboard } from '../engine/homeEngine';
import { computeCategoryBreakdown, computeSpendingPace } from '../engine/insightsEngine';
import { repository } from '../repository';
import { storage } from '../storage';
import { AppProvider } from '../context/AppContext';
import { NetworkOfflineBanner } from '../components/common/NetworkOfflineBanner';
import { StorageInMemoryBanner } from '../components/common/StorageInMemoryBanner';
import { BackupRestoreModal } from '../components/storage/BackupRestoreModal';
import { HomeDashboard } from '../components/home/HomeDashboard';
import { GoalsScreen } from '../components/GoalsScreen';
import { RemindersScreen } from '../components/RemindersScreen';
import { InsightsScreen } from '../components/insights/InsightsScreen';
import { TransactionsPage } from '../pages/TransactionsPage';
import type { Transaction, UserProfile } from '../types';
import type { BudgetEnvelope } from '../engine/budget';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flattenKeys(v as Record<string, unknown>, key));
    } else {
      out[key] = v;
    }
  }
  return out;
}

const renderWithProviders = (ui: React.ReactElement) =>
  render(
    <MemoryRouter>
      <AppProvider>{ui}</AppProvider>
    </MemoryRouter>
  );

describe('Phase 6 — Quality, Accessibility, Localization, PWA & Stress Tests', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
    await repository.deleteAllData?.();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. First-time user renders clean empty states across Home, Goals, Reminders, Insights, Transactions', async () => {
    const u1 = renderWithProviders(<HomeDashboard />);
    await waitFor(() => {
      expect(screen.getByText(/Your money story starts here/i)).toBeInTheDocument();
    });
    u1.unmount();

    const u2 = renderWithProviders(<GoalsScreen />);
    await waitFor(() => {
      expect(screen.getByText(/No savings goals yet/i)).toBeInTheDocument();
    });
    u2.unmount();

    const u3 = renderWithProviders(<RemindersScreen />);
    await waitFor(() => {
      expect(screen.getByText(/No bills or dues yet/i)).toBeInTheDocument();
    });
    u3.unmount();

    const u4 = renderWithProviders(<InsightsScreen />);
    await waitFor(() => {
      expect(screen.getByText(/No insights yet/i)).toBeInTheDocument();
    });
    u4.unmount();

    const u5 = renderWithProviders(<TransactionsPage />);
    await waitFor(() => {
      expect(screen.getByText(/No transactions found/i)).toBeInTheDocument();
    });
    u5.unmount();
  });

  it('2. Storage blocked activates in-memory banner and avoids crashing', () => {
    const statusSpy = vi.spyOn(storage, 'getStorageStatus').mockReturnValue({
      isInMemory: true,
      dbAvailable: false,
      reason: 'IndexedDB blocked by private mode',
      schemaVersion: 1,
      lastSnapshotTimestamp: null,
    });
    const subSpy = vi.spyOn(storage, 'subscribeStorageStatus').mockImplementation(() => () => {});

    render(<StorageInMemoryBanner />);
    expect(screen.getByRole('alert')).toHaveTextContent(/In-Memory Session Active/i);
    expect(screen.getByRole('button', { name: /Export Backup/i })).toBeInTheDocument();

    statusSpy.mockRestore();
    subSpy.mockRestore();
  });

  it('3. Huge data (1000 expenses) computes engine & renders TransactionsPage cleanly with pagination', async () => {
    const profile: UserProfile = {
      id: 'huge-user',
      name: 'Stress Test',
      mode: 'earner',
      monthlyIncome: 85000,
      language: 'en',
      onboarded: true,
    };
    const envelopes: BudgetEnvelope[] = [
      { id: 'env-food', categoryKey: 'budget.cat.food_groceries', icon: 'Utensils', type: 'need', allocated: 15000, spent: 12000 },
      { id: 'env-commute', categoryKey: 'budget.cat.commute', icon: 'Bus', type: 'need', allocated: 5000, spent: 3000 },
      { id: 'env-shop', categoryKey: 'budget.cat.gadgets_shopping', icon: 'ShoppingBag', type: 'want', allocated: 10000, spent: 8000 },
    ];
    const txs: Transaction[] = Array.from({ length: 1000 }, (_, i) => {
      const day = String((i % 28) + 1).padStart(2, '0');
      const cat = i % 3 === 0 ? 'budget.cat.food_groceries' : i % 3 === 1 ? 'budget.cat.commute' : 'budget.cat.gadgets_shopping';
      return {
        id: `tx-huge-${i}`,
        date: `2026-12-${day}`,
        amount: 50 + (i % 450),
        type: 'expense',
        categoryKey: cat,
        description: `Expense item #${i}`,
        paymentMode: 'upi',
        source: 'manual',
      };
    });

    // Engine performance check on 1,000 expenses
    const start = performance.now();
    const dash = computeHomeDashboard(profile, envelopes, [], new Date('2026-12-15T00:00:00'), '2026-12');
    const breakdown = computeCategoryBreakdown(txs, '2026-12', envelopes);
    const pace = computeSpendingPace(txs, '2026-12', 30000, new Date('2026-12-15T00:00:00'));
    const elapsedMs = performance.now() - start;

    expect(dash.hero.dailySafeToSpend).toBeGreaterThanOrEqual(0);
    expect(breakdown.items.length).toBeGreaterThan(0);
    expect(pace.dataPoints.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(1000);

    vi.spyOn(repository, 'getProfile').mockResolvedValue(profile);
    vi.spyOn(repository, 'getEnvelopes').mockResolvedValue(envelopes);
    vi.spyOn(repository, 'getTransactions').mockResolvedValue(txs);

    renderWithProviders(<TransactionsPage />);
    await waitFor(() => {
      expect(screen.getByText(/of 1000 transactions/i)).toBeInTheDocument();
    });
  });

  it('4. Invalid import file is rejected cleanly without corrupting existing data', async () => {
    const corruptCases = [
      '{bad json',
      '{}',
      JSON.stringify({ app: 'OtherApp', data: {} }),
      JSON.stringify({ app: 'PennyPath', schemaVersion: 1, data: { pp_profile: 'not-an-object' } }),
    ];

    for (const payload of corruptCases) {
      const preview = storage.previewImport(payload);
      expect(preview.isValid).toBe(false);
      expect(preview.error).toBeTruthy();
    }

    renderWithProviders(<BackupRestoreModal isOpen={true} onClose={vi.fn()} />);
    const fileInput = screen.getByLabelText(/Choose JSON backup file/i) as HTMLInputElement;
    const badFile = new File(['not-json'], 'bad.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Please select a valid .json backup file/i)).toBeInTheDocument();
    });
  });

  it('5. Airplane mode shows offline status banner and recovers on reconnect', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });
    render(<NetworkOfflineBanner />);
    expect(screen.getByRole('status')).toHaveTextContent(/Offline Mode/i);

    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    fireEvent(window, new Event('online'));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Back online/i);
    });
  });

  it('6. Hindi and English i18n have 100% key parity and Indian currency formatting', () => {
    const enFlat = flattenKeys(enLocale as Record<string, unknown>);
    const hiFlat = flattenKeys(hiLocale as Record<string, unknown>);
    const enKeys = Object.keys(enFlat);
    const hiKeys = Object.keys(hiFlat);

    expect(enKeys.filter((k) => !(k in hiFlat))).toEqual([]);
    expect(hiKeys.filter((k) => !(k in enFlat))).toEqual([]);
    expect(formatINR(1234567)).toBe('₹12,34,567');
    expect(formatINR(50000)).toBe('₹50,000');
  });

  it('7. Accessibility: WCAG AA contrast >= 4.5:1 for all palette pairings & aria-live on Safe-to-Spend', async () => {
    expect(getContrastRatio('#0F414A', '#EFE8DF')).toBeGreaterThanOrEqual(4.5); // ink on paper
    expect(getContrastRatio('#7F0303', '#EFE8DF')).toBeGreaterThanOrEqual(4.5); // maroon on paper
    expect(getContrastRatio('#7F0303', '#D8BA98')).toBeGreaterThanOrEqual(4.5); // maroon on tan
    expect(getContrastRatio('#0F414A', '#96C0CE')).toBeGreaterThanOrEqual(4.5); // ink on light-blue
    expect(getContrastRatio('#96C0CE', '#0F414A')).toBeGreaterThanOrEqual(4.5); // light-blue on ink
    expect(getContrastRatio('#7C4D0E', '#EFE8DF')).toBeGreaterThanOrEqual(4.5); // fair badge on paper

    await repository.seedPersona('arjun');
    renderWithProviders(<HomeDashboard />);
    await waitFor(() => {
      expect(screen.getByText(/Safe to spend today/i)).toBeInTheDocument();
    });
    const liveRegions = document.querySelectorAll('[aria-live="polite"]');
    expect(liveRegions.length).toBeGreaterThanOrEqual(1);
  });

  it('8. Meta & PWA configuration: index.html and robots.txt satisfy Phase 6 requirements', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<title>');
    expect(html).toContain('name="description"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('rel="icon"');
    expect(html).toContain('name="robots" content="index, follow"');
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('name="theme-color" content="#0F414A"');

    const robots = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
    expect(robots).toContain('Allow: /');
  });
});
