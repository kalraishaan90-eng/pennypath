import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Download, RotateCcw } from 'lucide-react';
import { Button } from '../../ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  exportSuccess: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  private originalOnError: typeof window.onerror = null;
  private originalOnUnhandledRejection: ((ev: PromiseRejectionEvent) => any) | null = null;

  public state: State = {
    hasError: false,
    exportSuccess: false,
  };

  public static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Suppress console or internal leak in production; error captured safely
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught error:', error, errorInfo);
    }
  }

  public componentDidMount() {
    this.originalOnError = window.onerror;
    this.originalOnUnhandledRejection = window.onunhandledrejection;

    window.onerror = () => {
      this.setState({ hasError: true });
      return true; // Suppress default browser error dialog
    };

    window.onunhandledrejection = (event: PromiseRejectionEvent) => {
      this.setState({ hasError: true });
      event.preventDefault();
    };
  }

  public componentWillUnmount() {
    window.onerror = this.originalOnError;
    window.onunhandledrejection = this.originalOnUnhandledRejection;
  }

  private handleReset = () => {
    this.setState({ hasError: false, exportSuccess: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleExportData = () => {
    try {
      const backup: Record<string, unknown> = {
        app: 'PennyPath Bharat Financial Intelligence',
        exportedAt: new Date().toISOString(),
        data: {},
      };

      const storageData: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('pennypath_')) {
          try {
            storageData[key] = JSON.parse(localStorage.getItem(key) || 'null');
          } catch {
            storageData[key] = localStorage.getItem(key);
          }
        }
      }
      backup.data = storageData;

      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pennypath_emergency_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      this.setState({ exportSuccess: true });
      setTimeout(() => this.setState({ exportSuccess: false }), 4000);
    } catch {
      alert('Unable to export data automatically. Please refresh your browser.');
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paper text-ink p-4 sm:p-8 flex items-center justify-center">
          <div className="w-full max-w-lg bg-paper border-2 border-accent rounded-card shadow-2xl p-6 sm:p-8 space-y-5 text-center">
            {/* Accent Icon */}
            <div className="w-14 h-14 rounded-full bg-accent/15 text-accent mx-auto flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 stroke-[2.2]" />
            </div>

            <div>
              <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                Something went wrong
              </h1>
              <p className="text-sm text-ink/75 mt-2 leading-relaxed">
                PennyPath encountered an unexpected error. Your finances and envelope records remain safely preserved on this device.
              </p>
            </div>

            {this.state.exportSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-800 text-xs font-semibold rounded-btn border border-emerald-200">
                Data export downloaded successfully to your device.
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="primary"
                onClick={this.handleReload}
                leftIcon={<RefreshCw className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Reload
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={this.handleExportData}
                leftIcon={<Download className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Export my data
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={this.handleReset}
                leftIcon={<RotateCcw className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Try Again
              </Button>
            </div>

            <p className="text-xs text-ink/50 pt-3 border-t border-ink/10">
              Zero telemetry transmitted. All financial state remains stored locally on your device.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
