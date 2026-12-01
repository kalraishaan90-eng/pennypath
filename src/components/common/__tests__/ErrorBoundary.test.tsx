import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ErrorBoundary } from '../ErrorBoundary';

const ProblemChild: React.FC<{ shouldThrow?: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('Explosive component failure with secret internal stack trace /app/internal/secret.ts:42');
  }
  return <div>Everything is peaceful</div>;
};

describe('ErrorBoundary & Global Error Shield', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('renders children when no error occurs', () => {
    render(
      <ErrorBoundary>
        <ProblemChild />
      </ErrorBoundary>
    );

    expect(screen.getByText('Everything is peaceful')).toBeInTheDocument();
  });

  it('catches render errors and renders friendly screen with Reload and Export buttons, without stack traces', () => {
    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    // Friendly message
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(
      screen.getByText(/PennyPath encountered an unexpected error. Your finances and envelope records remain safely preserved/i)
    ).toBeInTheDocument();

    // Required Action Buttons
    expect(screen.getByRole('button', { name: /Reload/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export my data/i })).toBeInTheDocument();

    // NO STACK TRACES SHOWN TO USERS
    expect(screen.queryByText(/secret internal stack trace/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/componentStack/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/app\/internal/i)).not.toBeInTheDocument();
  });

  it('triggers emergency data export download when clicking "Export my data"', () => {
    localStorage.setItem('pennypath_test_key', JSON.stringify({ saved: 'safely' }));

    const origCreateElement = document.createElement.bind(document);
    const clickSpy = vi.fn();
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName === 'a') {
        const el = origCreateElement('a');
        el.click = clickSpy;
        return el;
      }
      return origCreateElement(tagName);
    });

    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    const exportBtn = screen.getByRole('button', { name: /Export my data/i });
    fireEvent.click(exportBtn);

    expect(clickSpy).toHaveBeenCalled();
    createElementSpy.mockRestore();
  });
});
