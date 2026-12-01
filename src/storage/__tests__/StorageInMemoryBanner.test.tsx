import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StorageInMemoryBanner } from '../../components/common/StorageInMemoryBanner';
import { storage } from '../storage';

describe('StorageInMemoryBanner Component', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders nothing when storage is healthy and not in-memory', () => {
    vi.spyOn(storage, 'getStorageStatus').mockReturnValue({
      isInMemory: false,
      reason: null,
      dbAvailable: true,
      schemaVersion: 1,
      lastSnapshotTimestamp: null,
    });

    const { container } = render(<StorageInMemoryBanner />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a visible, calm banner when in-memory session is active', () => {
    vi.spyOn(storage, 'getStorageStatus').mockReturnValue({
      isInMemory: true,
      reason: 'SecurityError: Storage is blocked in private browsing mode.',
      dbAvailable: false,
      schemaVersion: 1,
      lastSnapshotTimestamp: null,
    });

    render(<StorageInMemoryBanner />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/In-Memory Session Active/i)).toBeInTheDocument();
    expect(screen.getByText(/Device storage is restricted or unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/Export Backup/i)).toBeInTheDocument();
  });

  it('can be dismissed by the user', () => {
    vi.spyOn(storage, 'getStorageStatus').mockReturnValue({
      isInMemory: true,
      reason: 'Storage quota exceeded.',
      dbAvailable: false,
      schemaVersion: 1,
      lastSnapshotTimestamp: null,
    });

    render(<StorageInMemoryBanner />);

    const dismissBtn = screen.getByTitle(/Dismiss/i);
    fireEvent.click(dismissBtn);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('triggers backup export when clicking Export Backup', async () => {
    const downloadSpy = vi.spyOn(storage, 'downloadBackupFile').mockResolvedValue(undefined);
    vi.spyOn(storage, 'getStorageStatus').mockReturnValue({
      isInMemory: true,
      reason: 'IndexedDB blocked.',
      dbAvailable: false,
      schemaVersion: 1,
      lastSnapshotTimestamp: null,
    });

    render(<StorageInMemoryBanner />);

    const exportBtn = screen.getByText(/Export Backup/i);
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledTimes(1);
    });
  });
});
