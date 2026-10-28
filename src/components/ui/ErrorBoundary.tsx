import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0C0D10] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#14161B] border border-rose-200 dark:border-rose-900/40 p-6 shadow-elevated text-stone-900 dark:text-stone-100">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold">Something went wrong</h1>
                <p className="text-xs text-stone-500 dark:text-stone-400">An unexpected application error occurred</p>
              </div>
            </div>

            {this.state.error && (
              <pre className="p-3 mb-4 rounded-xl bg-stone-100 dark:bg-stone-900/90 text-[11px] font-mono text-rose-700 dark:text-rose-300 overflow-x-auto max-h-48 whitespace-pre-wrap border border-stone-200 dark:border-stone-800">
                {this.state.error.toString()}
                {this.state.errorInfo?.componentStack}
              </pre>
            )}

            <button
              type="button"
              onClick={this.handleReload}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors shadow-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Ledgerly
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

