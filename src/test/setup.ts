import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Freeze system time to the Pennypath reference pitch demo date (2026-10-20)
vi.setSystemTime(new Date('2026-10-20T10:30:00+05:30'));

// Mock canvas-confetti to prevent jsdom canvas path issues
vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

if (typeof window !== 'undefined') {
  // Mock window.matchMedia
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

  // Polyfill URL.createObjectURL and revokeObjectURL for jsdom downloads
  if (!window.URL.createObjectURL) {
    window.URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
  }
  if (!window.URL.revokeObjectURL) {
    window.URL.revokeObjectURL = vi.fn();
  }
}
