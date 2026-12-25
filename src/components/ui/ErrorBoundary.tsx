import React, { Component, type ReactNode, type ErrorInfo } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  render() {
    const { hasError, error } = this.state;
    const { children } = this.props;

    if (hasError) {
      return (
        <div className="p-8 text-center font-sans bg-slate-50 dark:bg-slate-950 min-h-screen flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded-2xl flex items-center justify-center mb-5 text-2xl" aria-hidden="true">
            <FaExclamationTriangle />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Terjadi Kesalahan Aplikasi
          </h1>
          <p className="text-slate-600 dark:text-slate-300 mb-6 max-w-md mx-auto leading-relaxed text-sm">
            Mohon maaf, terjadi masalah teknis saat memuat aplikasi. Silakan muat ulang halaman ini.
          </p>
          {import.meta.env.DEV && error?.message && (
            <div className="w-full max-w-lg mx-auto mb-6">
              <pre className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 p-4 rounded-xl text-left overflow-auto text-xs border border-slate-200 dark:border-slate-700 max-h-40">
                {error.message}
              </pre>
            </div>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-teal-700 text-white min-h-11 px-7 rounded-xl font-semibold hover:bg-teal-800 transition-colors"
          >
            Muat Ulang Halaman
          </button>
        </div>
      );
    }
    return children;
  }
}
